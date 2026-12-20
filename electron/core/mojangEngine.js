const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');
const AdmZip = require('adm-zip');
const { fastDownloadFile, runFastPool } = require('./fastDownloader');
const { fetchLoaderProfileJson, mergeVersionJsons } = require('./loaderEngine');
const { buildJvmFlags } = require('./fpsOptimizer');
const { inspectJavaBinary, pickBestJavaForVersion, ensureCompatibleJava } = require('./javaManager');

const MANIFEST_URL = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';

/**
 * Evaluates Mojang `rules` arrays for Windows + launcher features.
 */
function checkRules(rules, features = {}) {
  if (!Array.isArray(rules) || rules.length === 0) return true;
  let allowed = false;
  const arch = os.arch() === 'x64' ? 'x86_64' : os.arch();
  const winVer = os.release();

  for (const rule of rules) {
    let matches = true;

    if (rule.os) {
      if (rule.os.name && rule.os.name !== 'windows') matches = false;
      if (rule.os.arch && rule.os.arch !== arch && !(rule.os.arch === 'x86' && arch === 'ia32')) {
        matches = false;
      }
      if (rule.os.version) {
        try {
          if (!new RegExp(rule.os.version).test(winVer)) matches = false;
        } catch {
          // ignore invalid regex
        }
      }
    }

    if (rule.features) {
      for (const [k, v] of Object.entries(rule.features)) {
        if (Boolean(features[k]) !== Boolean(v)) {
          matches = false;
          break;
        }
      }
    }

    if (matches) {
      allowed = rule.action === 'allow';
    }
  }
  return allowed;
}

/**
 * Converts a Maven coordinate (group:artifact:version[:classifier][@ext]) to a relative path.
 */
function mavenToRelativePath(name) {
  let ext = 'jar';
  let clean = name;
  const atIdx = clean.indexOf('@');
  if (atIdx !== -1) {
    ext = clean.slice(atIdx + 1);
    clean = clean.slice(0, atIdx);
  }
  const parts = clean.split(':');
  const groupPath = parts[0].replace(/\./g, '/');
  const artifact = parts[1];
  const version = parts[2];
  const classifier = parts[3] ? `-${parts[3]}` : '';
  return `${groupPath}/${artifact}/${version}/${artifact}-${version}${classifier}.${ext}`;
}

/**
 * Fetches Mojang's official version_manifest_v2.json (with local disk cache).
 */
async function getVersionManifest(sharedDir, forceRefresh = false) {
  const cachePath = path.join(sharedDir, 'version_manifest_v2.json');
  if (!forceRefresh && fs.existsSync(cachePath)) {
    const stat = fs.statSync(cachePath);
    if (Date.now() - stat.mtimeMs < 1000 * 60 * 15) {
      return JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    }
  }
  try {
    const res = await fetch(MANIFEST_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    fs.mkdirSync(sharedDir, { recursive: true });
    fs.writeFileSync(cachePath, JSON.stringify(data), 'utf8');
    return data;
  } catch (err) {
    if (fs.existsSync(cachePath)) {
      return JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    }
    throw new Error(`Could not load Minecraft version manifest: ${err.message}`);
  }
}

/**
 * Resolves and caches a specific Mojang version JSON.
 */
async function getMojangVersionJson(mcVersion, sharedDir) {
  const versionJsonPath = path.join(sharedDir, 'versions', mcVersion, `${mcVersion}.json`);
  if (fs.existsSync(versionJsonPath)) {
    return JSON.parse(fs.readFileSync(versionJsonPath, 'utf8'));
  }

  const manifest = await getVersionManifest(sharedDir);
  const entry = manifest.versions.find((v) => v.id === mcVersion);
  if (!entry) {
    throw new Error(`Minecraft version "${mcVersion}" was not found in Mojang's manifest.`);
  }
  const res = await fetch(entry.url);
  if (!res.ok) throw new Error(`Failed to fetch version JSON for ${mcVersion}: HTTP ${res.status}`);
  const rawText = await res.text();
  const json = JSON.parse(rawText);
  fs.mkdirSync(path.dirname(versionJsonPath), { recursive: true });
  fs.writeFileSync(versionJsonPath, rawText, 'utf8');
  return json;
}

/**
 * Resolves the complete merged version JSON (Vanilla or Fabric/Quilt).
 */
async function resolveEffectiveVersionJson(profile, sharedDir) {
  const vanillaJson = await getMojangVersionJson(profile.version, sharedDir);
  if (!profile.loader || profile.loader === 'vanilla') {
    return { effectiveJson: vanillaJson, vanillaJson };
  }
  const { json: loaderJson, resolvedLoaderVer } = await fetchLoaderProfileJson(
    profile.loader,
    profile.version,
    profile.loaderVersion,
    sharedDir
  );
  const merged = mergeVersionJsons(vanillaJson, loaderJson);
  merged._resolvedLoaderVersion = resolvedLoaderVer;
  return { effectiveJson: merged, vanillaJson };
}

/**
 * Prepares all game files (client JAR, libraries, natives, assets, logging) and launches Java.
 */
async function launchMinecraft({
  profile,
  account,
  instanceDir,
  sharedDir,
  runtimes,
  runtimesDir,
  settings,
  fastLaunch = true,
  quickPlayServer = null,
  onProgress,
  onLog,
  onExit
}) {
  const concurrency = Math.max(16, Math.min(48, Number(settings.concurrentDownloads) || 36));

  onProgress?.({ stage: `Resolving ${profile.version} (${profile.loader || 'vanilla'})...`, percent: 4 });
  const { effectiveJson, vanillaJson } = await resolveEffectiveVersionJson(profile, sharedDir);

  // Determine Java runtime
  const requiredJavaMajor = effectiveJson.javaVersion?.majorVersion || (
    parseInt((profile.version.split('.')[1] || '21'), 10) >= 17 || parseInt(profile.version.split('.')[0], 10) >= 26
      ? 21
      : 8
  );

  let selectedJava = null;
  const configuredPath = profile.javaPath || settings.defaultJavaPath;
  if (configuredPath) {
    selectedJava = await inspectJavaBinary(configuredPath);
  }
  if (!selectedJava || (requiredJavaMajor > 8 && selectedJava.major < requiredJavaMajor)) {
    const resolvedRuntimesDir = runtimesDir || path.join(path.dirname(sharedDir), '..', 'runtimes');
    selectedJava = await ensureCompatibleJava(runtimes, requiredJavaMajor, resolvedRuntimesDir, {
      onProgress: (p) => onProgress?.({ stage: p.stage, percent: Math.min(10, 4 + Math.round(((p.percent || 0) / 100) * 6)) }),
      onLog
    });
  }
  if (!selectedJava) {
    selectedJava = pickBestJavaForVersion(runtimes, requiredJavaMajor);
  }
  if (!selectedJava) {
    throw new Error('No Java runtime detected. Go to Settings to install or select Java.');
  }

  onLog?.(`[MINIA] Using Java ${selectedJava.rawVersion} (${selectedJava.path}) | Required: Java ${requiredJavaMajor}+`);

  // 1. Download Client JAR (with multi-connection parallel ranges when needed)
  const clientJarPath = path.join(sharedDir, 'versions', profile.version, `${profile.version}.jar`);
  const clientDownload = vanillaJson.downloads?.client;
  if (!clientDownload?.url) {
    throw new Error(`Client JAR download info missing for ${profile.version}`);
  }
  onProgress?.({ stage: `Checking Minecraft ${profile.version} client...`, percent: 10 });
  await fastDownloadFile(clientDownload.url, clientJarPath, {
    expectedSha1: clientDownload.sha1,
    expectedSize: clientDownload.size || 0,
    fastCheck: true,
    allowParallel: true,
    onProgress: (p) => {
      onProgress?.({
        stage: `Downloading client (${p.speedMBps} MB/s)...`,
        percent: 10 + Math.round((p.percent / 100) * 12)
      });
    }
  });

  // 2. Collect Libraries & Natives
  const librariesDir = path.join(sharedDir, 'libraries');
  const nativesDir = path.join(sharedDir, 'natives', profile.version);
  fs.mkdirSync(nativesDir, { recursive: true });

  const libDownloadTasks = [];
  const classpathEntries = [];
  const seenClasspath = new Set();
  const nativeJarsToExtract = [];

  for (const lib of effectiveJson.libraries || []) {
    if (!checkRules(lib.rules)) continue;

    // Modern & Vanilla artifact
    if (lib.downloads?.artifact) {
      const relPath = lib.downloads.artifact.path || mavenToRelativePath(lib.name);
      const dest = path.join(librariesDir, relPath);
      libDownloadTasks.push({
        url: lib.downloads.artifact.url,
        dest,
        sha1: lib.downloads.artifact.sha1,
        size: lib.downloads.artifact.size || 0
      });
      if (!seenClasspath.has(dest)) {
        seenClasspath.add(dest);
        classpathEntries.push(dest);
      }
    } else if (lib.name && lib.url) {
      const relPath = mavenToRelativePath(lib.name);
      const dest = path.join(librariesDir, relPath);
      const baseUrl = lib.url.endsWith('/') ? lib.url : `${lib.url}/`;
      libDownloadTasks.push({
        url: `${baseUrl}${relPath}`,
        dest,
        sha1: '',
        size: 0
      });
      if (!seenClasspath.has(dest)) {
        seenClasspath.add(dest);
        classpathEntries.push(dest);
      }
    } else if (lib.name && !lib.downloads) {
      const relPath = mavenToRelativePath(lib.name);
      const dest = path.join(librariesDir, relPath);
      libDownloadTasks.push({
        url: `https://repo1.maven.org/maven2/${relPath}`,
        dest,
        sha1: '',
        size: 0
      });
      if (!seenClasspath.has(dest)) {
        seenClasspath.add(dest);
        classpathEntries.push(dest);
      }
    }

    if (lib.natives?.windows) {
      const archToken = os.arch() === 'ia32' ? '32' : '64';
      const classifierKey = lib.natives.windows.replace('${arch}', archToken);
      const nativeArtifact = lib.downloads?.classifiers?.[classifierKey];
      if (nativeArtifact?.url) {
        const relPath = nativeArtifact.path || mavenToRelativePath(`${lib.name}:${classifierKey}`);
        const dest = path.join(librariesDir, relPath);
        libDownloadTasks.push({
          url: nativeArtifact.url,
          dest,
          sha1: nativeArtifact.sha1,
          size: nativeArtifact.size || 0
        });
        nativeJarsToExtract.push({ jarPath: dest, exclude: lib.extract?.exclude || ['META-INF/'] });
      }
    }
  }

  onProgress?.({ stage: `Checking ${libDownloadTasks.length} libraries...`, percent: 22 });
  await runFastPool(libDownloadTasks, concurrency, (done, total, speedMBps) => {
    if (done % 4 === 0 || done === total) {
      const pct = 22 + Math.round((done / Math.max(1, total)) * 28);
      const speedLabel = speedMBps > 0 ? ` • ${speedMBps} MB/s` : '';
      onProgress?.({ stage: `Libraries (${done}/${total})${speedLabel}`, percent: pct });
    }
  });

  // Extract legacy natives only once per version
  const nativesMarker = path.join(nativesDir, '.extracted');
  if (nativeJarsToExtract.length > 0 && !fs.existsSync(nativesMarker)) {
    onProgress?.({ stage: 'Extracting native libraries...', percent: 52 });
    for (const item of nativeJarsToExtract) {
      try {
        const zip = new AdmZip(item.jarPath);
        for (const entry of zip.getEntries()) {
          if (entry.isDirectory) continue;
          const entryName = entry.entryName;
          if (item.exclude.some((ex) => entryName.startsWith(ex))) continue;
          const targetOut = path.join(nativesDir, path.basename(entryName));
          fs.writeFileSync(targetOut, entry.getData());
        }
      } catch (err) {
        onLog?.(`[MINIA Warn] Native extract warning (${path.basename(item.jarPath)}): ${err.message}`);
      }
    }
    fs.writeFileSync(nativesMarker, String(Date.now()), 'utf8');
  }

  // 3. Download Asset Index & Assets (skip full 4,000-file scan when Fast Launch verified marker is present)
  const assetsDir = path.join(sharedDir, 'assets');
  const indexesDir = path.join(assetsDir, 'indexes');
  const objectsDir = path.join(assetsDir, 'objects');
  const assetIndexInfo = vanillaJson.assetIndex;

  if (assetIndexInfo?.url) {
    const indexPath = path.join(indexesDir, `${assetIndexInfo.id}.json`);
    const verifiedMarker = path.join(indexesDir, `${assetIndexInfo.id}.verified`);

    if (fastLaunch && fs.existsSync(indexPath) && fs.existsSync(verifiedMarker)) {
      onProgress?.({ stage: `Fast Launch: Assets verified (${assetIndexInfo.id})`, percent: 92 });
    } else {
      onProgress?.({ stage: `Fetching asset index (${assetIndexInfo.id})...`, percent: 55 });
      await fastDownloadFile(assetIndexInfo.url, indexPath, {
        expectedSha1: assetIndexInfo.sha1,
        expectedSize: assetIndexInfo.size || 0,
        fastCheck: true,
        allowParallel: false
      });

      const indexJson = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
      const objects = Object.entries(indexJson.objects || {});
      const assetTasks = [];

      for (const [assetName, meta] of objects) {
        const hash = meta.hash;
        const prefix = hash.slice(0, 2);
        const dest = path.join(objectsDir, prefix, hash);
        assetTasks.push({
          url: `https://resources.download.minecraft.net/${prefix}/${hash}`,
          dest,
          sha1: hash,
          size: meta.size || 0,
          assetName
        });
      }

      onProgress?.({ stage: `Syncing ${assetTasks.length} game assets...`, percent: 58 });
      await runFastPool(assetTasks, concurrency, (done, total, speedMBps) => {
        if (done % 40 === 0 || done === total) {
          const pct = 58 + Math.round((done / Math.max(1, total)) * 34);
          const speedLabel = speedMBps > 0 ? ` • ${speedMBps} MB/s` : '';
          onProgress?.({ stage: `Assets (${done}/${total})${speedLabel}`, percent: pct });
        }
      });
      fs.writeFileSync(verifiedMarker, String(Date.now()), 'utf8');
    }
  }

  // Add client JAR to classpath
  classpathEntries.push(clientJarPath);

  // Build argument variables
  const features = {
    is_demo_user: false,
    has_custom_resolution: Boolean(profile.width && profile.height),
    has_quick_plays_support: Boolean(quickPlayServer),
    is_quick_play_multiplayer: Boolean(quickPlayServer)
  };

  const tokenVars = {
    '${auth_player_name}': account.username,
    '${version_name}': effectiveJson.id || profile.version,
    '${game_directory}': instanceDir,
    '${assets_root}': assetsDir,
    '${assets_index_name}': assetIndexInfo?.id || effectiveJson.assets || 'legacy',
    '${auth_uuid}': account.uuid.replace(/-/g, ''),
    '${auth_access_token}': account.type === 'microsoft' ? account.accessToken || '0' : '0',
    '${clientid}': 'minia-launcher',
    '${auth_xuid}': account.type === 'microsoft' ? account.xuid || '0' : '0',
    '${user_type}': account.type === 'microsoft' ? 'msa' : 'legacy',
    '${version_type}': `MINIA/${effectiveJson.type || 'release'}`,
    '${user_properties}': '{}',
    '${natives_directory}': nativesDir,
    '${launcher_name}': 'MINIALauncher',
    '${launcher_version}': '1.0.0',
    '${classpath}': classpathEntries.join(path.delimiter),
    '${resolution_width}': String(profile.width || 1280),
    '${resolution_height}': String(profile.height || 720),
    '${quickPlayPath}': '',
    '${quickPlaySingleplayer}': '',
    '${quickPlayMultiplayer}': quickPlayServer ? `${quickPlayServer.address}:${quickPlayServer.port || 25565}` : '',
    '${quickPlayRealms}': ''
  };

  const replaceVars = (str) => {
    let out = String(str);
    for (const [k, v] of Object.entries(tokenVars)) {
      if (out.includes(k)) {
        out = out.split(k).join(v);
      }
    }
    return out;
  };

  // JVM arguments
  const jvmArgs = [];
  jvmArgs.push(...buildJvmFlags(profile.jvmPreset, profile.ramMB, selectedJava.major, profile.customJvmArgs));

  if (effectiveJson.arguments?.jvm) {
    for (const arg of effectiveJson.arguments.jvm) {
      if (typeof arg === 'string') {
        jvmArgs.push(replaceVars(arg));
      } else if (arg && typeof arg === 'object' && checkRules(arg.rules, features)) {
        const vals = Array.isArray(arg.value) ? arg.value : [arg.value];
        for (const v of vals) jvmArgs.push(replaceVars(v));
      }
    }
  } else {
    jvmArgs.push(`-Djava.library.path=${nativesDir}`);
    jvmArgs.push('-cp', classpathEntries.join(path.delimiter));
  }

  // Ensure -cp is present if arguments.jvm didn't emit it
  if (!jvmArgs.includes('-cp') && !jvmArgs.includes('-classpath')) {
    jvmArgs.push('-cp', classpathEntries.join(path.delimiter));
  }

  // Main class
  const mainClass = effectiveJson.mainClass;

  // Game arguments
  const gameArgs = [];
  if (effectiveJson.arguments?.game) {
    for (const arg of effectiveJson.arguments.game) {
      if (typeof arg === 'string') {
        gameArgs.push(replaceVars(arg));
      } else if (arg && typeof arg === 'object' && checkRules(arg.rules, features)) {
        const vals = Array.isArray(arg.value) ? arg.value : [arg.value];
        for (const v of vals) gameArgs.push(replaceVars(v));
      }
    }
  } else if (effectiveJson.minecraftArguments) {
    const rawTokens = effectiveJson.minecraftArguments.split(/\s+/).filter(Boolean);
    for (const tok of rawTokens) {
      gameArgs.push(replaceVars(tok));
    }
    if (profile.width && profile.height) {
      gameArgs.push('--width', String(profile.width), '--height', String(profile.height));
    }
    if (quickPlayServer) {
      gameArgs.push('--server', quickPlayServer.address, '--port', String(quickPlayServer.port || 25565));
    }
  }

  if (profile.fullscreen && !gameArgs.includes('--fullscreen')) {
    gameArgs.push('--fullscreen');
  }

  const fullArgs = [...jvmArgs, mainClass, ...gameArgs];

  onProgress?.({ stage: 'Launching Minecraft...', percent: 100 });
  onLog?.(`[MINIA] Spawning ${profile.version} (${profile.loader || 'vanilla'}) as ${account.username}`);
  onLog?.(`[MINIA] Game Directory: ${instanceDir}`);

  fs.mkdirSync(instanceDir, { recursive: true });
  const child = spawn(selectedJava.path, fullArgs, {
    cwd: instanceDir,
    detached: false,
    stdio: ['ignore', 'pipe', 'pipe']
  });

  child.stdout.on('data', (chunk) => {
    const lines = chunk.toString('utf8').split(/\r?\n/).filter(Boolean);
    for (const line of lines) onLog?.(line);
  });

  child.stderr.on('data', (chunk) => {
    const lines = chunk.toString('utf8').split(/\r?\n/).filter(Boolean);
    for (const line of lines) onLog?.(`[ERR] ${line}`);
  });

  const startedAt = Date.now();
  child.on('exit', (code, signal) => {
    const durationMin = Math.max(0, Math.round((Date.now() - startedAt) / 60000));
    onExit?.({ code, signal, durationMin });
  });

  return child;
}

module.exports = {
  getVersionManifest,
  getMojangVersionJson,
  resolveEffectiveVersionJson,
  launchMinecraft,
  checkRules,
  mavenToRelativePath
};
