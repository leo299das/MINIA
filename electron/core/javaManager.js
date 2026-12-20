const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const AdmZip = require('adm-zip');
const { fastDownloadFile } = require('./fastDownloader');

/**
 * Queries a java executable for its major version and vendor details.
 */
function inspectJavaBinary(javaExe) {
  return new Promise((resolve) => {
    if (!javaExe || !fs.existsSync(javaExe)) {
      resolve(null);
      return;
    }
    execFile(javaExe, ['-version'], { timeout: 4000 }, (err, stdout, stderr) => {
      const output = `${stderr || ''}\n${stdout || ''}`.trim();
      if (err && !output) {
        resolve(null);
        return;
      }
      const versionMatch = output.match(/version\s+"([^"]+)"/);
      const rawVersion = versionMatch ? versionMatch[1] : 'unknown';
      let major = 0;
      if (rawVersion.startsWith('1.')) {
        major = parseInt(rawVersion.split('.')[1], 10) || 8;
      } else {
        major = parseInt(rawVersion.split('.')[0], 10) || 0;
      }
      const is64Bit = /64-Bit/i.test(output);
      const vendorLine = output.split(/\r?\n/)[1] || '';
      resolve({
        path: javaExe,
        rawVersion,
        major,
        is64Bit,
        vendor: vendorLine.trim() || 'Java Runtime'
      });
    });
  });
}

/**
 * Scans common Windows directories and PATH for installed Java runtimes.
 */
async function detectJavaRuntimes(maniaRuntimesDir) {
  const candidates = new Set();

  if (process.env.JAVA_HOME) {
    candidates.add(path.join(process.env.JAVA_HOME, 'bin', 'java.exe'));
  }

  // Check PATH
  const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of pathDirs) {
    const exe = path.join(dir, 'java.exe');
    if (fs.existsSync(exe)) candidates.add(exe);
  }

  // Scan common vendor directories
  const searchRoots = [
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Java'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Eclipse Adoptium'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'AdoptOpenJDK'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Microsoft'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Zulu'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'BellSoft'),
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Minecraft Launcher', 'runtime'),
    path.join(os.homedir(), 'AppData', 'Local', 'Packages', 'Microsoft.4297127D64EC6_8wekyb3d8bbwe', 'LocalCache', 'Local', 'runtime'),
    maniaRuntimesDir
  ].filter(Boolean);

  for (const root of searchRoots) {
    if (!fs.existsSync(root)) continue;
    try {
      const entries = fs.readdirSync(root, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const direct = path.join(root, entry.name, 'bin', 'java.exe');
        if (fs.existsSync(direct)) candidates.add(direct);
        // Nested runtime layout (Mojang / Adoptium)
        const subDir = path.join(root, entry.name);
        try {
          const subEntries = fs.readdirSync(subDir, { withFileTypes: true });
          for (const sub of subEntries) {
            if (!sub.isDirectory()) continue;
            const nested = path.join(subDir, sub.name, 'bin', 'java.exe');
            if (fs.existsSync(nested)) candidates.add(nested);
            const deepNested = path.join(subDir, sub.name, entry.name, 'bin', 'java.exe');
            if (fs.existsSync(deepNested)) candidates.add(deepNested);
          }
        } catch {
          // ignore
        }
      }
    } catch {
      // ignore permission errors
    }
  }

  const results = [];
  const seenResolved = new Set();
  for (const candidate of candidates) {
    try {
      const real = fs.realpathSync(candidate);
      if (seenResolved.has(real.toLowerCase())) continue;
      seenResolved.add(real.toLowerCase());
      const info = await inspectJavaBinary(real);
      if (info) results.push(info);
    } catch {
      // ignore
    }
  }

  results.sort((a, b) => b.major - a.major);
  return results;
}

/**
 * Picks the best Java runtime for a required Minecraft Java major version.
 */
function pickBestJavaForVersion(runtimes, requiredMajor = 21) {
  if (!runtimes || !runtimes.length) return null;
  // Exact match first
  const exact = runtimes.find((r) => r.major === requiredMajor && r.is64Bit);
  if (exact) return exact;
  // For old MC (<= 1.16.5 -> Java 8), prefer 8..17 if available, else newest
  if (requiredMajor <= 8) {
    const legacy = runtimes.find((r) => r.major >= 8 && r.major <= 17 && r.is64Bit);
    if (legacy) return legacy;
  }
  // For modern MC (>= 17 or 21), prefer >= requiredMajor
  const compatible = runtimes
    .filter((r) => r.major >= requiredMajor && r.is64Bit)
    .sort((a, b) => a.major - b.major);
  if (compatible.length) return compatible[0];
  return runtimes[0];
}

/**
 * Downloads Eclipse Temurin JRE (8, 17, 21, or 25) via Adoptium API into runtimesDir.
 */
async function installTemurinJava(majorVersion, runtimesDir, onProgress) {
  const major = Number(majorVersion);
  if (![8, 17, 21, 25].includes(major)) {
    throw new Error('Supported auto-install Java versions are 8, 17, 21, and 25.');
  }
  const targetDir = path.join(runtimesDir, `temurin-${major}`);
  fs.mkdirSync(runtimesDir, { recursive: true });

  const arch = process.arch === 'arm64' ? 'aarch64' : 'x64';
  const apiUrl = `https://api.adoptium.net/v3/binary/latest/${major}/ga/windows/${arch}/jre/hotspot/normal/eclipse?project=jdk`;

  onProgress?.({ stage: `Downloading Java ${major} (Temurin JRE)...`, percent: 10 });
  const zipPath = path.join(runtimesDir, `temurin-${major}.zip`);
  await fastDownloadFile(apiUrl, zipPath, {
    fastCheck: false,
    allowParallel: true,
    onProgress: (p) => {
      const pct = Math.min(82, 10 + Math.round((p.percent / 100) * 72));
      onProgress?.({
        stage: `Downloading Java ${major} (${(p.receivedBytes / 1048576).toFixed(1)} MB • ${p.speedMBps} MB/s)...`,
        percent: pct
      });
    }
  });

  onProgress?.({ stage: `Extracting Java ${major}...`, percent: 85 });
  if (fs.existsSync(targetDir)) {
    fs.rmSync(targetDir, { recursive: true, force: true });
  }
  fs.mkdirSync(targetDir, { recursive: true });

  const zip = new AdmZip(zipPath);
  zip.extractAllTo(targetDir, true);
  fs.unlinkSync(zipPath);

  // Locate java.exe inside extracted directory
  const entries = fs.readdirSync(targetDir, { withFileTypes: true });
  let javaExe = path.join(targetDir, 'bin', 'java.exe');
  if (!fs.existsSync(javaExe)) {
    for (const e of entries) {
      if (e.isDirectory()) {
        const candidate = path.join(targetDir, e.name, 'bin', 'java.exe');
        if (fs.existsSync(candidate)) {
          javaExe = candidate;
          break;
        }
      }
    }
  }

  onProgress?.({ stage: `Java ${major} ready!`, percent: 100 });
  return await inspectJavaBinary(javaExe);
}

/**
 * Ensures a compatible Java runtime (>= requiredMajor) is available; auto-downloads Temurin JRE if missing.
 */
async function ensureCompatibleJava(runtimes, requiredMajor, runtimesDir, { exactOnly = false, onProgress, onLog } = {}) {
  const list = Array.isArray(runtimes) ? runtimes : [];
  const existing = exactOnly
    ? list.find((r) => r.major === requiredMajor && r.is64Bit) || list.find((r) => r.major === requiredMajor)
    : pickBestJavaForVersion(list, requiredMajor);

  const satisfies = existing && (
    exactOnly
      ? existing.major === requiredMajor
      : requiredMajor <= 8
      ? existing.major >= 8
      : existing.major >= requiredMajor
  );

  if (satisfies) {
    return existing;
  }

  const installMajor = requiredMajor >= 25 ? 25 : requiredMajor >= 21 ? 21 : requiredMajor >= 17 ? 17 : 8;
  onLog?.(`[MINIA] Java ${requiredMajor} not found on this PC — automatically installing Eclipse Temurin Java ${installMajor}...`);
  const installed = await installTemurinJava(installMajor, runtimesDir, onProgress);
  if (!installed) {
    throw new Error(`Failed to install Java ${installMajor} runtime.`);
  }
  list.unshift(installed);
  return installed;
}

module.exports = {
  inspectJavaBinary,
  detectJavaRuntimes,
  pickBestJavaForVersion,
  installTemurinJava,
  ensureCompatibleJava
};
