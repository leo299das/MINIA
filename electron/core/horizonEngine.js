const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { spawn, execFile, execFileSync } = require('child_process');
const AdmZip = require('adm-zip');
const { fastDownloadFile, runFastPool } = require('./fastDownloader');
const { getMojangVersionJson, checkRules, mavenToRelativePath } = require('./mojangEngine');
const { ensureCompatibleJava } = require('./javaManager');

const HORIZON_NIGHTLY_API = 'https://api.github.com/repos/horizon-rust/horizon/releases/tags/nightly';

function sanitizeEngineMessage(text) {
  return String(text || '')
    .replace(/Horizon Nightly/gi, 'MINIA Rust Build')
    .replace(/Horizon Launcher/gi, 'MINIA Launcher')
    .replace(/Horizon renderer:/gi, 'MINIA Gfx Engine:')
    .replace(/Rust based minecraft client/gi, 'MINIA Rust Edition (Vulkan)')
    .replace(/horizon-prepare/gi, 'minia-prepare')
    .replace(/horizon-client/gi, 'minia-rust')
    .replace(/\bHorizon\b/g, 'MINIA');
}

function getPeRdataBounds(buf) {
  if (!buf || buf.length < 0x100 || buf[0] !== 0x4d || buf[1] !== 0x5a) {
    return null;
  }
  const pe = buf.readUInt32LE(0x3c);
  if (pe + 24 >= buf.length || buf.subarray(pe, pe + 4).toString('ascii') !== 'PE\0\0') {
    return null;
  }
  const numSec = buf.readUInt16LE(pe + 6);
  const optSize = buf.readUInt16LE(pe + 20);
  let off = pe + 24 + optSize;
  for (let i = 0; i < numSec && off + 40 <= buf.length; i++) {
    const name = buf.subarray(off, off + 8).toString('utf8').replace(/\0/g, '');
    if (name === '.rdata') {
      const rawSize = buf.readUInt32LE(off + 16);
      const rawPtr = buf.readUInt32LE(off + 20);
      if (rawPtr > 0 && rawPtr + rawSize <= buf.length) {
        return { start: rawPtr, end: rawPtr + rawSize };
      }
    }
    off += 40;
  }
  return null;
}

function pngCrc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(pngCrc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function buildExactSizeMinia64Png(targetBytes) {
  if (!Number.isInteger(targetBytes) || targetBytes < 280) return null;
  // 64x64 indexed PNG with 4 palette colors: 0=transparent, 1=#090f18 bg, 2=#10b981 emerald, 3=#38bdf8 cyan
  const raw = Buffer.alloc(64 * 65);
  for (let y = 0; y < 64; y++) {
    const row = y * 65;
    raw[row] = 0;
    for (let x = 0; x < 64; x++) {
      const dx = Math.max(0, Math.abs(x - 31.5) - 21);
      const dy = Math.max(0, Math.abs(y - 31.5) - 21);
      const inSquircle = dx * dx + dy * dy <= 90;
      let idx = inSquircle ? 1 : 0;
      if (inSquircle) {
        const ax = Math.floor(x / 2) - 8;
        const ay = Math.floor(y / 2) - 8;
        if (ax >= 1 && ax <= 14 && ay >= 2 && ay <= 13) {
          const leftPillar = ax <= 3;
          const rightPillar = ax >= 12;
          const leftDiag = ay >= 2 && ay <= 9 && Math.abs((ax - 3) - (ay - 2)) <= 1 && ax <= 8;
          const rightDiag = ay >= 2 && ay <= 9 && Math.abs((12 - ax) - (ay - 2)) <= 1 && ax >= 7;
          if (leftPillar || leftDiag) idx = 3;
          else if (rightPillar || rightDiag) idx = 2;
        }
      }
      raw[row + 1 + x] = idx;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(64, 0);
  ihdr.writeUInt32BE(64, 4);
  ihdr[8] = 8;
  ihdr[9] = 3;

  const plte = Buffer.from([
    0, 0, 0,
    9, 15, 24,
    16, 185, 129,
    56, 189, 248
  ]);
  const trns = Buffer.from([0, 255, 255, 255]);
  const idat = zlib.deflateSync(raw, { level: 9 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const iend = makePngChunk('IEND', Buffer.alloc(0));
  const head = Buffer.concat([sig, makePngChunk('IHDR', ihdr), makePngChunk('PLTE', plte), makePngChunk('tRNS', trns), makePngChunk('IDAT', idat)]);
  const diff = targetBytes - head.length - iend.length;
  if (diff < 12) return null;
  const textPayload = Buffer.from('m\0' + ' '.repeat(diff - 14), 'ascii');
  const out = Buffer.concat([head, makePngChunk('tEXt', textPayload), iend]);
  return out.length === targetBytes ? out : null;
}

/**
 * Rebrands user-visible display strings inside the `.rdata` PE section using
 * exact equal-byte-length replacements so Rust `&'static str` slice offsets and
 * executable integrity stay untouched.
 */
function rebrandRustExecutable(srcExePath, dstExePath) {
  if (!srcExePath || !fs.existsSync(srcExePath)) {
    return { patched: false, reason: 'missing-source' };
  }
  const raw = fs.readFileSync(srcExePath);
  const bounds = getPeRdataBounds(raw);
  if (!bounds) {
    if (srcExePath !== dstExePath) {
      fs.copyFileSync(srcExePath, dstExePath);
    }
    return { patched: false, reason: 'not-pe' };
  }

  const buf = Buffer.from(raw);
  let pngPatched = 0;

  // Replace the embedded 64x64 Horizon squircle PNG (right next to playhorizon.dev/download) with MINIA logo PNG of identical byte length
  try {
    const marker = Buffer.from('https://playhorizon.dev/download', 'ascii');
    const markerPos = buf.indexOf(marker, bounds.start);
    if (markerPos > bounds.start + 64 && markerPos < bounds.end) {
      const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const pngPos = buf.lastIndexOf(pngSig, markerPos);
      if (pngPos >= bounds.start && markerPos - pngPos <= 2048) {
        const iendPos = buf.indexOf(Buffer.from('IEND', 'ascii'), pngPos);
        if (iendPos !== -1 && iendPos + 8 <= markerPos) {
          const exactLen = iendPos + 8 - pngPos;
          const miniaLogo = buildExactSizeMinia64Png(exactLen);
          if (miniaLogo && miniaLogo.length === exactLen) {
            miniaLogo.copy(buf, pngPos);
            pngPatched = 1;
          }
        }
      }
    }
  } catch {
    // non-fatal
  }

  const rules = [
    ['Rust based minecraft client', 'MINIA Rust Edition (Vulkan)'],
    ['Geist SemiBoldHorizonGeist Mono', 'Geist SemiBold MINIA Geist Mono'],
    ['title_artworkHorizonwindow.create', 'title_artwork MINIA window.create'],
    ['HorizonNative', ' MINIA Native'],
    ['HorizonLudovic', ' MINIA Ludovic'],
    ['\x09/horizon)', '\x09/minia-r)'],
    ['Horizon \u2014 Minecraft', ' MINIA  \u2014 Minecraft'],
    ['I Horizon I', 'I  MINIA  I'],
    ['Horizon renderer:', 'MINIA Gfx Engine:'],
    ['Horizon graphics', 'MINIA   graphics'],
    ['Horizon Settings', 'MINIA   Settings'],
    ['Horizon Launcher', 'MINIA   Launcher'],
    ['Horizon launcher', 'MINIA   launcher'],
    ['Horizon client', 'MINIA   client'],
    ['Horizon Extras', 'MINIA   Extras'],
    ['Horizon terrain', 'MINIA   terrain'],
    ['Horizon passes', 'MINIA   passes'],
    ['Horizon device', 'MINIA   device'],
    ['Horizon GPU', 'MINIA   GPU'],
    ['Close Horizon to pause it', 'Close  MINIA  to pause it'],
    ['Horizon (play with friends)', 'MINIA   (play with friends)'],
    ['\x08Horizon ', '\x08MINIA - '],
    ['\x07Horizon', '\x07 MINIA '],
    ['Horizon: ', 'MINIA  : '],
    ['"Horizon"', '" MINIA "'],
    ["Horizon's", "MINIA's  "],
    ['Horizon\u2019s', 'MINIA\u2019s  '],
    ['in Horizon', 'in MINIA  '],
    ['as Horizon', 'as MINIA  '],
    ['for Horizon', 'for MINIA  '],
    ['with Horizon', 'with MINIA  '],
    ['from Horizon', 'from MINIA  '],
    ['running Horizon', 'running MINIA  '],
    ['playhorizon.dev', 'www.minemc.sbs '],
    ['github.com/horizon-rust', 'github.com/leo299das   '],
    ['Horizon,', 'MINIA  ,'],
    ['Horizon.', 'MINIA  .'],
    ['Horizon ', 'MINIA   '],
    ['Horizon\0', ' MINIA \0']
  ];

  let replacements = pngPatched;
  for (const [from, to] of rules) {
    const fromBuf = Buffer.from(from, 'utf8');
    const toBuf = Buffer.from(to, 'utf8');
    if (fromBuf.length !== toBuf.length) {
      throw new Error(`Rebrand byte length mismatch: "${from}" (${fromBuf.length}) vs "${to}" (${toBuf.length})`);
    }
    let pos = bounds.start;
    while ((pos = buf.indexOf(fromBuf, pos)) !== -1 && pos + fromBuf.length <= bounds.end) {
      toBuf.copy(buf, pos);
      replacements++;
      pos += fromBuf.length;
    }
  }

  // Splash title directly precedes the splash subtitle in .rdata
  const subKey = Buffer.from('MINIA Rust Edition (Vulkan)', 'utf8');
  let subPos = bounds.start;
  while ((subPos = buf.indexOf(subKey, subPos)) !== -1 && subPos + subKey.length <= bounds.end) {
    if (subPos >= 7 && buf.subarray(subPos - 7, subPos).toString('utf8') === 'Horizon') {
      buf.write(' MINIA ', subPos - 7, 'utf8');
      replacements++;
    }
    subPos += subKey.length;
  }

  fs.writeFileSync(dstExePath, buf);

  // Replace embedded PE icon resource (.rsrc) so Windows Taskbar & Explorer display MINIA logo instead of Horizon
  let iconPatched = false;
  try {
    const { icoPath, rceditPath } = findBrandTools();
    if (icoPath && rceditPath) {
      execFileSync(
        rceditPath,
        [
          dstExePath,
          '--set-icon',
          icoPath,
          '--set-version-string',
          'ProductName',
          'MINIA Rust Edition',
          '--set-version-string',
          'FileDescription',
          'MINIA Rust Edition'
        ],
        { windowsHide: true, timeout: 15000 }
      );
      iconPatched = true;
    }
  } catch {
    // non-fatal; runtime Win32 WM_SETICON fallback still applies
  }

  return { patched: true, iconPatched, replacements, outputPath: dstExePath };
}

function findBrandTools() {
  const icoCandidates = [
    path.join(__dirname, '..', '..', 'build', 'icon.ico'),
    process.resourcesPath ? path.join(process.resourcesPath, 'icon.ico') : ''
  ].filter(Boolean);
  const rceditCandidates = [
    path.join(__dirname, '..', '..', 'node_modules', 'electron-winstaller', 'vendor', 'rcedit.exe'),
    process.resourcesPath ? path.join(process.resourcesPath, 'rcedit.exe') : ''
  ].filter(Boolean);
  return {
    icoPath: icoCandidates.find((p) => fs.existsSync(p)) || null,
    rceditPath: rceditCandidates.find((p) => fs.existsSync(p)) || null
  };
}

function findHorizonExecutables(horizonDir) {
  if (!fs.existsSync(horizonDir)) {
    return { exePath: null, rawExePath: null, prepareExePath: null, rootDir: null };
  }

  const searchDirs = [horizonDir];
  try {
    const entries = fs.readdirSync(horizonDir, { withFileTypes: true });
    for (const e of entries) {
      if (e.isDirectory()) {
        searchDirs.push(path.join(horizonDir, e.name));
      }
    }
  } catch {
    // ignore
  }

  for (const dir of searchDirs) {
    const miniaPath = path.join(dir, 'minia-rust.exe');
    const rawCandidates = [
      path.join(dir, 'horizon-client.exe'),
      path.join(dir, 'horizon.exe')
    ];
    const rawExePath = rawCandidates.find((p) => fs.existsSync(p)) || null;
    const exePath = fs.existsSync(miniaPath) ? miniaPath : rawExePath;
    if (exePath) {
      const prepareCandidate = path.join(dir, 'horizon-prepare.exe');
      return {
        exePath,
        rawExePath,
        prepareExePath: fs.existsSync(prepareCandidate) ? prepareCandidate : null,
        rootDir: dir
      };
    }
  }

  return { exePath: null, rawExePath: null, prepareExePath: null, rootDir: null };
}

function getHorizonStatus(horizonDir) {
  const { exePath, rawExePath, prepareExePath, rootDir } = findHorizonExecutables(horizonDir);
  const metaPath = path.join(horizonDir, 'horizon-meta.json');
  let meta = null;
  if (fs.existsSync(metaPath)) {
    try {
      meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    } catch {
      meta = null;
    }
  }
  return {
    installed: Boolean(exePath),
    exePath,
    rawExePath,
    prepareExePath,
    rootDir,
    version: meta?.tag || (exePath ? 'minia-26.3' : null),
    installedAt: meta?.installedAt || null
  };
}

async function getHorizonReleaseInfo() {
  const res = await fetch(HORIZON_NIGHTLY_API, {
    headers: { 'User-Agent': 'MINIALauncher/1.0.0' }
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch MINIA Rust engine metadata: HTTP ${res.status}`);
  }
  const data = await res.json();
  const assetName = process.arch === 'arm64' ? 'horizon-windows-arm64.zip' : 'horizon-windows-x64.zip';
  const asset = (data.assets || []).find((a) => a.name === assetName);
  const shaAsset = (data.assets || []).find((a) => a.name === 'SHA256SUMS');
  return {
    tag: data.tag_name || 'nightly',
    publishedAt: data.published_at,
    assetName,
    downloadUrl: asset?.browser_download_url || null,
    sizeBytes: asset?.size || 0,
    shaUrl: shaAsset?.browser_download_url || null
  };
}

const REBRAND_VERSION = '8';

function ensureRebrandedBinary(horizonDir) {
  const found = findHorizonExecutables(horizonDir);
  if (!found.rootDir || !found.rawExePath) return found;
  const miniaExePath = path.join(found.rootDir, 'minia-rust.exe');
  const verPath = path.join(found.rootDir, 'minia-rust.ver');
  const rawStat = fs.statSync(found.rawExePath);
  const currentVer = fs.existsSync(verPath) ? fs.readFileSync(verPath, 'utf8').trim() : '';
  const needsPatch =
    !fs.existsSync(miniaExePath) ||
    currentVer !== REBRAND_VERSION ||
    fs.statSync(miniaExePath).mtimeMs < rawStat.mtimeMs;
  if (needsPatch) {
    rebrandRustExecutable(found.rawExePath, miniaExePath);
    try {
      fs.writeFileSync(verPath, REBRAND_VERSION, 'utf8');
    } catch {
      // ignore
    }
  }
  return findHorizonExecutables(horizonDir);
}

async function installHorizonRust(horizonDir, onProgress) {
  fs.mkdirSync(horizonDir, { recursive: true });
  onProgress?.({ stage: 'Fetching MINIA Rust Edition metadata...', percent: 5 });
  const info = await getHorizonReleaseInfo();
  if (!info.downloadUrl) {
    throw new Error(`No Windows binary (${info.assetName}) found for MINIA Rust Edition.`);
  }

  let expectedSha = '';
  if (info.shaUrl) {
    try {
      const shaRes = await fetch(info.shaUrl, { headers: { 'User-Agent': 'MINIALauncher/1.0.0' } });
      if (shaRes.ok) {
        const text = await shaRes.text();
        const line = text.split(/\r?\n/).find((l) => l.includes(info.assetName));
        if (line) expectedSha = line.trim().split(/\s+/)[0];
      }
    } catch {
      // optional checksum check
    }
  }

  onProgress?.({ stage: 'Downloading MINIA Rust Edition (multi-stream)...', percent: 12 });
  const zipPath = path.join(horizonDir, info.assetName);
  await fastDownloadFile(info.downloadUrl, zipPath, {
    expectedSha256: expectedSha || undefined,
    expectedSize: info.sizeBytes || undefined,
    onProgress: (p) => {
      const mb = ((p.receivedBytes || 0) / 1048576).toFixed(1);
      onProgress?.({
        stage: `Downloading MINIA Rust Edition (${mb} MB)...`,
        percent: 12 + Math.round((p.percent || 0) * 0.65)
      });
    }
  });

  onProgress?.({ stage: 'Extracting MINIA Rust Edition...', percent: 80 });
  const zip = new AdmZip(zipPath);
  zip.extractAllTo(horizonDir, true);
  try {
    fs.unlinkSync(zipPath);
  } catch {
    // ignore cleanup errors
  }

  onProgress?.({ stage: 'Applying MINIA branding to Rust runtime...', percent: 94 });
  ensureRebrandedBinary(horizonDir);

  fs.writeFileSync(
    path.join(horizonDir, 'horizon-meta.json'),
    JSON.stringify({ tag: info.tag, publishedAt: info.publishedAt, installedAt: new Date().toISOString() }, null, 2),
    'utf8'
  );
  onProgress?.({ stage: 'MINIA Rust Edition ready!', percent: 100 });
  return getHorizonStatus(horizonDir);
}

function checkPreparedResources(prepareExePath, rootDir, resourcesDir) {
  return new Promise((resolve) => {
    execFile(
      prepareExePath,
      ['--check', '--root', rootDir, '--output', resourcesDir],
      { cwd: rootDir, timeout: 15000 },
      (err) => resolve(!err)
    );
  });
}

function fileSha1(filePath) {
  if (!fs.existsSync(filePath)) return '';
  return require('crypto').createHash('sha1').update(fs.readFileSync(filePath)).digest('hex').toLowerCase();
}

function readResearchLock(rootDir) {
  try {
    const lockPath = path.join(rootDir, 'research-lock.json');
    if (fs.existsSync(lockPath)) {
      return JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    }
  } catch {
    // ignore
  }
  return null;
}

async function ensureMojangFilesForRust({ rootDir, sharedDir, versionId = '26.3', onProgress, onLog }) {
  onProgress?.({ stage: `Checking Mojang ${versionId} manifest & game files...`, percent: 10 });
  const versionDir = path.join(sharedDir, 'versions', versionId);
  fs.mkdirSync(versionDir, { recursive: true });
  const versionJsonPath = path.join(versionDir, `${versionId}.json`);
  const clientJarPath = path.join(versionDir, `${versionId}.jar`);
  const serverJarPath = path.join(versionDir, `${versionId}-server.jar`);

  const lock = readResearchLock(rootDir);
  const pinnedSha1 = (lock?.minecraft?.version === versionId && lock.minecraft.manifest_sha1)
    ? lock.minecraft.manifest_sha1
    : (versionId === '26.3' ? '11f1aefe473eefba0af62e3286c33b692807b2eb' : '');
  const acceptedShas = new Set([
    ...(pinnedSha1 ? [pinnedSha1.toLowerCase()] : []),
    ...((lock?.minecraft?.accepted_manifest_sha1 || []).map((s) => String(s).toLowerCase()))
  ]);

  let versionJson;
  const currentSha = fileSha1(versionJsonPath);
  if (pinnedSha1 && (!currentSha || (acceptedShas.size && !acceptedShas.has(currentSha)))) {
    const pinnedUrl = `https://piston-meta.mojang.com/v1/packages/${pinnedSha1}/${versionId}.json`;
    onLog?.(`[MINIA Rust] Fetching verified raw Mojang ${versionId}.json (${pinnedSha1.slice(0, 8)})...`);
    await fastDownloadFile(pinnedUrl, versionJsonPath, {
      expectedSha1: pinnedSha1,
      fastCheck: false,
      allowParallel: false
    });
  }

  versionJson = fs.existsSync(versionJsonPath)
    ? JSON.parse(fs.readFileSync(versionJsonPath, 'utf8'))
    : await getMojangVersionJson(versionId, sharedDir);

  const jobs = [];
  if (versionJson.downloads?.client?.url) {
    jobs.push({
      url: versionJson.downloads.client.url,
      dest: clientJarPath,
      sha1: versionJson.downloads.client.sha1,
      size: versionJson.downloads.client.size || 0
    });
  }
  if (versionJson.downloads?.server?.url) {
    jobs.push({
      url: versionJson.downloads.server.url,
      dest: serverJarPath,
      sha1: versionJson.downloads.server.sha1,
      size: versionJson.downloads.server.size || 0
    });
  }

  for (const lib of versionJson.libraries || []) {
    if (!checkRules(lib.rules)) continue;
    const art = lib.downloads?.artifact;
    if (art?.url) {
      const rel = art.path || mavenToRelativePath(lib.name);
      if (rel) {
        jobs.push({
          url: art.url,
          dest: path.join(sharedDir, 'libraries', rel),
          sha1: art.sha1 || '',
          size: art.size || 0
        });
      }
    }
  }

  const assetIndexId = versionJson.assetIndex?.id || versionJson.assets || versionId;
  const assetIndexPath = path.join(sharedDir, 'assets', 'indexes', `${assetIndexId}.json`);
  if (versionJson.assetIndex?.url) {
    const acceptedAssetShas = new Set([
      ...(versionJson.assetIndex.sha1 ? [versionJson.assetIndex.sha1.toLowerCase()] : []),
      ...((lock?.minecraft?.accepted_asset_index_sha1 || []).map((s) => String(s).toLowerCase()))
    ]);
    const curAssetSha = fileSha1(assetIndexPath);
    const needRawIndex = !curAssetSha || (acceptedAssetShas.size && !acceptedAssetShas.has(curAssetSha));
    await fastDownloadFile(versionJson.assetIndex.url, assetIndexPath, {
      expectedSha1: versionJson.assetIndex.sha1,
      expectedSize: versionJson.assetIndex.size || 0,
      fastCheck: !needRawIndex,
      allowParallel: false
    });
  }

  if (fs.existsSync(assetIndexPath)) {
    const assetData = JSON.parse(fs.readFileSync(assetIndexPath, 'utf8'));
    for (const obj of Object.values(assetData.objects || {})) {
      const prefix = obj.hash.slice(0, 2);
      jobs.push({
        url: `https://resources.download.minecraft.net/${prefix}/${obj.hash}`,
        dest: path.join(sharedDir, 'assets', 'objects', prefix, obj.hash),
        sha1: obj.hash,
        size: obj.size || 0
      });
    }
  }

  onLog?.(`[MINIA Rust] Syncing ${jobs.length} Mojang ${versionId} files...`);
  await runFastPool(jobs, 36, (done, total, speedMBps) => {
    if (done === total || done % 250 === 0) {
      const spd = speedMBps > 0 ? ` • ${speedMBps} MB/s` : '';
      onProgress?.({
        stage: `Syncing Minecraft ${versionId} resources (${done}/${total})${spd}...`,
        percent: 15 + Math.round((done / Math.max(1, total)) * 45)
      });
    }
  });

  return {
    versionJsonPath,
    clientJarPath,
    serverJarPath: fs.existsSync(serverJarPath) ? serverJarPath : '',
    librariesDir: path.join(sharedDir, 'libraries'),
    assetsDir: path.join(sharedDir, 'assets'),
    requiredJavaMajor: versionJson.javaVersion?.majorVersion || 25
  };
}

async function ensureHorizonResourcesPrepared({
  rootDir,
  prepareExePath,
  sharedDir,
  runtimes,
  runtimesDir,
  versionId = '26.3',
  onProgress,
  onLog
}) {
  const resourcesDir = path.join(rootDir, '.local', 'minia-rust', versionId);
  const legacyResourcesDir = path.join(rootDir, '.local', 'horizon-client', versionId);
  const activeResourcesDir = fs.existsSync(legacyResourcesDir) && !fs.existsSync(resourcesDir)
    ? legacyResourcesDir
    : resourcesDir;

  if (!prepareExePath || !fs.existsSync(prepareExePath)) {
    return activeResourcesDir;
  }

  const ready = await checkPreparedResources(prepareExePath, rootDir, activeResourcesDir);
  if (ready) {
    return activeResourcesDir;
  }

  onLog?.(`[MINIA Rust] Running one-time resource prep for Minecraft ${versionId}...`);
  const mojangFiles = await ensureMojangFilesForRust({ rootDir, sharedDir, versionId, onProgress, onLog });

  onProgress?.({ stage: `Checking Java ${mojangFiles.requiredJavaMajor} for resource prep...`, percent: 62 });
  const javaRuntime = await ensureCompatibleJava(
    runtimes,
    mojangFiles.requiredJavaMajor,
    runtimesDir,
    {
      exactOnly: true,
      onProgress: (p) => onProgress?.({ stage: p.stage, percent: 62 + Math.round((p.percent || 0) * 0.12) }),
      onLog
    }
  );
  const javaHome = path.dirname(path.dirname(javaRuntime.path));
  onProgress?.({ stage: `Building MINIA Rust ${versionId} resource cache...`, percent: 74 });

  fs.mkdirSync(activeResourcesDir, { recursive: true });
  const args = [
    '--prepare',
    '--complete',
    '--root',
    rootDir,
    '--output',
    activeResourcesDir,
    '--version-json',
    mojangFiles.versionJsonPath,
    '--client-jar',
    mojangFiles.clientJarPath,
    '--libraries-dir',
    mojangFiles.librariesDir,
    '--assets-dir',
    mojangFiles.assetsDir,
    '--java-home',
    javaHome,
    '--progress',
    'json'
  ];
  if (mojangFiles.serverJarPath) {
    args.push('--server-jar', mojangFiles.serverJarPath);
  }

  await new Promise((resolve, reject) => {
    const prep = spawn(prepareExePath, args, {
      cwd: rootDir,
      windowsHide: true,
      env: { ...process.env, JAVA_HOME: javaHome }
    });

    let lastErr = '';
    const handleLine = (rawLine, isErr = false) => {
      const line = rawLine.trim();
      if (!line) return;
      if (line.startsWith('{')) {
        try {
          const obj = JSON.parse(line);
          if (obj.message) onLog?.(`[MINIA Prep] ${sanitizeEngineMessage(obj.message)}`);
          if (typeof obj.fraction === 'number') {
            onProgress?.({
              stage: `Preparing MINIA Rust ${versionId} resources...`,
              percent: 76 + Math.round(obj.fraction * 22)
            });
          }
          if (obj.error) lastErr = sanitizeEngineMessage(obj.error);
          return;
        } catch {
          // fall through
        }
      }
      const clean = sanitizeEngineMessage(line);
      if (isErr) lastErr = clean;
      onLog?.(`[MINIA Prep] ${clean}`);
    };

    prep.stdout.on('data', (d) => d.toString().split(/\r?\n/).forEach((l) => handleLine(l, false)));
    prep.stderr.on('data', (d) => d.toString().split(/\r?\n/).forEach((l) => handleLine(l, true)));
    prep.on('error', reject);
    prep.on('exit', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`MINIA resource preparation exited with code ${code}${lastErr ? `: ${lastErr}` : ''}`));
      }
    });
  });

  return activeResourcesDir;
}

function syncHorizonConfig(instanceDir, clientFeatures = {}) {
  fs.mkdirSync(instanceDir, { recursive: true });
  const cfgPath = path.join(instanceDir, 'minia-client.cfg');
  const lines = [
    '# Auto-generated by MINIA Launcher (Rust Edition + Client HUD)',
    `resolution_scale:${Number(clientFeatures.resolutionScale) || 100}`,
    `graphics_api:${clientFeatures.graphicsApi || 'auto'}`,
    `hdr:${Boolean(clientFeatures.hdrEnabled)}`,
    `fullbright:${Boolean(clientFeatures.fullbright)}`,
    `dynamic_lights:${Boolean(clientFeatures.dynamicLights)}`,
    `hide_block_break_particles:${Boolean(clientFeatures.hideBlockBreakParticles)}`,
    `zoom_key:${Boolean(clientFeatures.quickZoom)}`,
    `minimap:${Boolean(clientFeatures.minimap)}`,
    `waypoints:${Boolean(clientFeatures.waypoints)}`,
    `better_chat:${Boolean(clientFeatures.betterChat)}`,
    `mouse_tweaks:${Boolean(clientFeatures.mouseTweaks)}`,
    `inventory_sort:${Boolean(clientFeatures.inventorySort)}`,
    `auto_reconnect:${Boolean(clientFeatures.autoReconnect)}`,
    `own_nametag:${Boolean(clientFeatures.ownNameTag)}`,
    `hud_fps:${Boolean(clientFeatures.hudFps)}`,
    `hud_coords:${Boolean(clientFeatures.hudCoords)}`,
    `hud_ping:${Boolean(clientFeatures.hudPing)}`,
    `hud_cps:${Boolean(clientFeatures.hudCps)}`,
    `hud_keystrokes:${Boolean(clientFeatures.hudKeystrokes)}`,
    `hud_armor:${Boolean(clientFeatures.hudArmor)}`,
    `hud_potions:${Boolean(clientFeatures.hudPotions)}`,
    `hud_reach:${Boolean(clientFeatures.hudReach)}`,
    `custom_crosshair:${Boolean(clientFeatures.customCrosshair)}`,
    `clear_water:${Boolean(clientFeatures.clearWater)}`,
    `clear_lava:${Boolean(clientFeatures.clearLava)}`,
    `fixed_time:${clientFeatures.fixedTime || 'off'}`,
    `cosmetic_hat:${clientFeatures.cosmeticHat || 'none'}`,
    `cosmetic_back:${clientFeatures.cosmeticBack || 'emerald-cape'}`,
    `cosmetic_pet:${clientFeatures.cosmeticPet || 'none'}`,
    `cosmetic_aura:${clientFeatures.cosmeticAura || 'none'}`,
    `cosmetics_visible:${clientFeatures.cosmeticsVisible !== false}`,
    `fast_launch:${clientFeatures.fastLaunch !== false}`
  ];
  fs.writeFileSync(cfgPath, lines.join('\n') + '\n', 'utf8');
  return cfgPath;
}

function brandRustWindow(pid, horizonDir, titleText = 'MINIA Rust Edition (26.3)') {
  if (process.platform !== 'win32' || !pid) return null;
  try {
    const { icoPath: srcIco } = findBrandTools();
    const dstIco = path.join(horizonDir, 'minia.ico');
    if (srcIco && fs.existsSync(srcIco)) {
      fs.copyFileSync(srcIco, dstIco);
    }
    const icoPath = fs.existsSync(dstIco) ? dstIco.replace(/'/g, "''") : '';
    const safeTitle = String(titleText).replace(/'/g, "''");
    const psScript = `
$pidTarget = ${Number(pid)}
Add-Type -AssemblyName System.Drawing -ErrorAction SilentlyContinue
$code = @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public class MiniaWinBrand {
  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr LoadImageW(IntPtr hInst, string name, uint type, int cx, int cy, uint load);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern bool SetWindowTextW(IntPtr hWnd, string text);
  [DllImport("user32.dll", CharSet=CharSet.Auto)] public static extern IntPtr SendMessageW(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll", EntryPoint="SetClassLongPtrW")] public static extern IntPtr SetClassLongPtr64(IntPtr hWnd, int nIndex, IntPtr dwNewLong);
  public static List<IntPtr> GetPidWindows(uint targetPid) {
    var list = new List<IntPtr>();
    EnumWindows((hwnd, lp) => {
      uint pid = 0;
      GetWindowThreadProcessId(hwnd, out pid);
      if (pid == targetPid) list.Add(hwnd);
      return true;
    }, IntPtr.Zero);
    return list;
  }
}
"@
Add-Type -TypeDefinition $code -ErrorAction SilentlyContinue
$icoSm = [IntPtr]::Zero
$icoLg = [IntPtr]::Zero
if ('${icoPath}' -ne '' -and (Test-Path '${icoPath}')) {
  try {
    $dSm = New-Object System.Drawing.Icon('${icoPath}', 16, 16)
    $dLg = New-Object System.Drawing.Icon('${icoPath}', 32, 32)
    $icoSm = $dSm.Handle
    $icoLg = $dLg.Handle
  } catch {
    $icoSm = [MiniaWinBrand]::LoadImageW([IntPtr]::Zero, '${icoPath}', 1, 16, 16, 0x0010)
    $icoLg = [MiniaWinBrand]::LoadImageW([IntPtr]::Zero, '${icoPath}', 1, 32, 32, 0x0010)
  }
}
while ($true) {
  $proc = Get-Process -Id $pidTarget -ErrorAction SilentlyContinue
  if (-not $proc -or $proc.HasExited) { break }
  $wins = [MiniaWinBrand]::GetPidWindows([uint32]$pidTarget)
  foreach ($hwnd in $wins) {
    [MiniaWinBrand]::SetWindowTextW($hwnd, '${safeTitle}') | Out-Null
    if ($icoSm -ne [IntPtr]::Zero) {
      [MiniaWinBrand]::SendMessageW($hwnd, 0x0080, [IntPtr]0, $icoSm) | Out-Null
      if ([IntPtr]::Size -eq 8) { [MiniaWinBrand]::SetClassLongPtr64($hwnd, -34, $icoSm) | Out-Null }
    }
    if ($icoLg -ne [IntPtr]::Zero) {
      [MiniaWinBrand]::SendMessageW($hwnd, 0x0080, [IntPtr]1, $icoLg) | Out-Null
      if ([IntPtr]::Size -eq 8) { [MiniaWinBrand]::SetClassLongPtr64($hwnd, -14, $icoLg) | Out-Null }
    }
  }
  Start-Sleep -Milliseconds 200
}
`;
    const encoded = Buffer.from(psScript, 'utf16le').toString('base64');
    return spawn('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-EncodedCommand', encoded], {
      stdio: 'ignore',
      windowsHide: true
    });
  } catch {
    return null;
  }
}

function buildRustSessionPayload(account) {
  if (!account || account.type !== 'microsoft' || !account.accessToken || !account.uuid) {
    return null;
  }
  return {
    name: account.username,
    uuid: String(account.uuid).replace(/-/g, ''),
    access_token: account.accessToken,
    user_type: 'msa',
    xuid: String(account.xuid || '0')
  };
}

async function launchHorizonRust({
  horizonDir,
  profile,
  account,
  instanceDir,
  sharedDir,
  runtimes = [],
  runtimesDir,
  clientFeatures,
  quickPlayServer,
  onProgress,
  onLog,
  onExit
}) {
  let found = ensureRebrandedBinary(horizonDir);
  if (!found.exePath) {
    await installHorizonRust(horizonDir, onProgress);
    found = ensureRebrandedBinary(horizonDir);
  }
  if (!found.exePath) {
    throw new Error('MINIA Rust executable could not be found after installation.');
  }

  fs.mkdirSync(instanceDir, { recursive: true });
  syncHorizonConfig(instanceDir, clientFeatures);

  const versionId = profile.version || '26.3';
  const resourcesDir = await ensureHorizonResourcesPrepared({
    rootDir: found.rootDir || horizonDir,
    prepareExePath: found.prepareExePath,
    sharedDir,
    runtimes,
    runtimesDir,
    versionId,
    onProgress,
    onLog
  });

  onProgress?.({ stage: 'Launching MINIA Rust Edition...', percent: 100 });
  const args = [
    '--resources',
    resourcesDir,
    '--width',
    String(profile.width || 1280),
    '--height',
    String(profile.height || 720),
    '--name',
    account.username,
    '--game-dir',
    instanceDir,
    '--home',
    path.join(instanceDir, 'minia-home')
  ];
  const sessionPayload = buildRustSessionPayload(account);
  let sessionFilePath = null;
  if (sessionPayload) {
    sessionFilePath = path.join(instanceDir, '.minia-msa-session.json');
    fs.writeFileSync(sessionFilePath, JSON.stringify(sessionPayload), 'utf8');
    args.push('--session-file', sessionFilePath);
    onLog?.(`[MINIA Auth] Passing verified Microsoft session for ${account.username} to MINIA Rust`);
  }

  if (profile.fullscreen) {
    args.push('--fullscreen');
  }
  if (quickPlayServer?.address) {
    args.push('--quickPlayMultiplayer', `${quickPlayServer.address}:${quickPlayServer.port || 25565}`);
  }

  const env = { ...process.env };
  if (clientFeatures?.graphicsApi && clientFeatures.graphicsApi !== 'auto') {
    env.HORIZON_GRAPHICS_API = clientFeatures.graphicsApi;
  }
  if (clientFeatures?.hdrEnabled) {
    env.HORIZON_HDR_OUTPUT = 'on';
  }

  onLog?.(`[MINIA Rust] Starting MINIA Rust Client (${path.basename(found.exePath)})`);
  onLog?.(`[MINIA Rust] Instance: ${instanceDir} | Player: ${account.username}`);

  const startedAt = Date.now();
  const child = spawn(found.exePath, args, {
    cwd: found.rootDir || path.dirname(found.exePath),
    env,
    windowsHide: false
  });
  const brandHelper = brandRustWindow(child.pid, horizonDir, `MINIA Rust Edition (${versionId})`);

  child.stdout?.on('data', (d) => {
    d.toString().split(/\r?\n/).forEach((l) => l && onLog?.(sanitizeEngineMessage(l)));
  });
  child.stderr?.on('data', (d) => {
    d.toString().split(/\r?\n/).forEach((l) => l && onLog?.(sanitizeEngineMessage(l)));
  });
  child.on('exit', (code, signal) => {
    try { brandHelper?.kill(); } catch {}
    if (sessionFilePath) {
      try { if (fs.existsSync(sessionFilePath)) fs.unlinkSync(sessionFilePath); } catch {}
    }
    onExit?.({
      code,
      signal,
      durationMin: Math.max(1, Math.round((Date.now() - startedAt) / 60000))
    });
  });

  return child;
}

module.exports = {
  sanitizeEngineMessage,
  rebrandRustExecutable,
  findHorizonExecutables,
  getHorizonStatus,
  getHorizonReleaseInfo,
  installHorizonRust,
  checkPreparedResources,
  ensureHorizonResourcesPrepared,
  syncHorizonConfig,
  buildRustSessionPayload,
  launchHorizonRust
};
