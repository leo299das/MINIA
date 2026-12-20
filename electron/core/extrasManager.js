const fs = require('fs');
const path = require('path');
const os = require('os');
const AdmZip = require('adm-zip');

function getDirSize(dirPath) {
  if (!fs.existsSync(dirPath)) return 0;
  let total = 0;
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        total += getDirSize(full);
      } else {
        total += fs.statSync(full).size;
      }
    }
  } catch {
    // ignore
  }
  return total;
}

const modMetaCache = new Map();

function listInstalledContent(instanceDir, subdir = 'mods') {
  const dir = path.join(instanceDir, subdir);
  if (!fs.existsSync(dir)) return [];

  const validExts = subdir === 'mods'
    ? ['.jar', '.jar.disabled', '.hmod', '.hmod.disabled']
    : ['.zip', '.zip.disabled'];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const items = [];

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const lower = entry.name.toLowerCase();
    const matchedExt = validExts.find((ext) => lower.endsWith(ext));
    if (!matchedExt) continue;

    const fullPath = path.join(dir, entry.name);
    const stat = fs.statSync(fullPath);
    const enabled = !lower.endsWith('.disabled');
    const cleanName = entry.name.replace(/\.disabled$/i, '').replace(/\.(jar|hmod|zip)$/i, '');

    let modMeta = null;
    if (subdir === 'mods' && lower.includes('.jar')) {
      const cacheKey = `${fullPath}:${stat.size}:${stat.mtimeMs}`;
      if (modMetaCache.has(cacheKey)) {
        modMeta = modMetaCache.get(cacheKey);
      } else {
        try {
          const zip = new AdmZip(fullPath);
          const fabricJson = zip.getEntry('fabric.mod.json');
          if (fabricJson) {
            const parsed = JSON.parse(fabricJson.getData().toString('utf8'));
            modMeta = {
              id: parsed.id,
              displayName: parsed.name || cleanName,
              version: parsed.version || '',
              description: parsed.description || ''
            };
          }
        } catch {
          // ignore invalid/non-fabric jar metadata
        }
        modMetaCache.set(cacheKey, modMeta);
      }
    }

    items.push({
      filename: entry.name,
      displayName: modMeta?.displayName || cleanName,
      modId: modMeta?.id || '',
      version: modMeta?.version || '',
      description: modMeta?.description || '',
      enabled,
      sizeBytes: stat.size,
      modifiedAt: stat.mtimeMs,
      path: fullPath
    });
  }

  items.sort((a, b) => a.displayName.localeCompare(b.displayName));
  return items;
}

function toggleContentItem(instanceDir, subdir, filename) {
  const dir = path.join(instanceDir, subdir);
  const fullPath = path.join(dir, path.basename(filename));
  if (!fs.existsSync(fullPath)) throw new Error('File not found.');

  let nextName;
  if (fullPath.endsWith('.disabled')) {
    nextName = fullPath.slice(0, -'.disabled'.length);
  } else {
    nextName = `${fullPath}.disabled`;
  }
  fs.renameSync(fullPath, nextName);
  return path.basename(nextName);
}

function deleteContentItem(instanceDir, subdir, filename) {
  const dir = path.join(instanceDir, subdir);
  const fullPath = path.join(dir, path.basename(filename));
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
  return true;
}

function importLocalContentFiles(instanceDir, subdir, filePaths) {
  const targetDir = path.join(instanceDir, subdir);
  fs.mkdirSync(targetDir, { recursive: true });
  const imported = [];
  for (const src of filePaths) {
    if (!fs.existsSync(src)) continue;
    const base = path.basename(src);
    const dest = path.join(targetDir, base);
    fs.copyFileSync(src, dest);
    imported.push(base);
  }
  return imported;
}

function listScreenshots(instanceDir) {
  const dir = path.join(instanceDir, 'screenshots');
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && /\.(png|jpg|jpeg|webp)$/i.test(e.name));

  return files.map((e) => {
    const fullPath = path.join(dir, e.name);
    const stat = fs.statSync(fullPath);
    return {
      name: e.name,
      path: fullPath,
      sizeBytes: stat.size,
      createdAt: stat.mtimeMs
    };
  }).sort((a, b) => b.createdAt - a.createdAt);
}

function listWorlds(instanceDir) {
  const savesDir = path.join(instanceDir, 'saves');
  if (!fs.existsSync(savesDir)) return [];
  const entries = fs.readdirSync(savesDir, { withFileTypes: true }).filter((e) => e.isDirectory());

  return entries.map((e) => {
    const worldPath = path.join(savesDir, e.name);
    const stat = fs.statSync(worldPath);
    const iconPath = path.join(worldPath, 'icon.png');
    return {
      name: e.name,
      path: worldPath,
      sizeBytes: getDirSize(worldPath),
      modifiedAt: stat.mtimeMs,
      hasIcon: fs.existsSync(iconPath),
      iconPath: fs.existsSync(iconPath) ? iconPath : null
    };
  }).sort((a, b) => b.modifiedAt - a.modifiedAt);
}

function backupWorldToZip(instanceDir, worldName, backupsRootDir) {
  const worldPath = path.join(instanceDir, 'saves', path.basename(worldName));
  if (!fs.existsSync(worldPath)) throw new Error('World folder not found.');
  fs.mkdirSync(backupsRootDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outName = `${path.basename(worldName)}-${stamp}.zip`;
  const outZipPath = path.join(backupsRootDir, outName);

  const zip = new AdmZip();
  zip.addLocalFolder(worldPath, path.basename(worldName));
  zip.writeZip(outZipPath);
  return { filename: outName, path: outZipPath, sizeBytes: fs.statSync(outZipPath).size };
}

function analyzeCrashLogs(logs) {
  const joined = Array.isArray(logs) ? logs.join('\n') : String(logs || '');
  const hints = [];

  if (/UnsupportedClassVersionError|compiled by a more recent version of the Java Runtime/i.test(joined)) {
    hints.push({
      severity: 'error',
      title: 'Java Version Too Old',
      detail: 'This Minecraft version or mod requires a newer Java runtime (Java 17 or 21+). Switch Java in Settings.'
    });
  }
  if (/OutOfMemoryError|Java heap space/i.test(joined)) {
    hints.push({
      severity: 'error',
      title: 'Out of Memory (RAM)',
      detail: 'Increase allocated RAM in FPS Boost Lab / Profile settings (e.g. 4096 MB).'
    });
  }
  if (/ModResolutionException|Could not find required mod|requires version/i.test(joined)) {
    hints.push({
      severity: 'error',
      title: 'Missing or Incompatible Mod Dependency',
      detail: 'Check installed mods in the Mods tab. Ensure Fabric API is installed for your Minecraft version.'
    });
  }
  if (/GLFW error|Pixel format not accelerated|WGL/i.test(joined)) {
    hints.push({
      severity: 'warn',
      title: 'OpenGL / GPU Driver Issue',
      detail: 'Update your graphics drivers or try disabling incompatible shader/rendering mods.'
    });
  }
  if (/MixinApplyError|MixinTransformerError/i.test(joined)) {
    hints.push({
      severity: 'warn',
      title: 'Mod Mixin Conflict',
      detail: 'One of your mods is incompatible with this Minecraft version or another mod. Try disabling recently added mods.'
    });
  }
  return hints;
}

function getSystemStats() {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;
  const cpus = os.cpus();
  return {
    totalRamGB: +(totalMem / 1073741824).toFixed(1),
    totalRamMB: Math.round(totalMem / 1048576),
    usedRamGB: +(usedMem / 1073741824).toFixed(1),
    freeRamGB: +(freeMem / 1073741824).toFixed(1),
    ramPercent: Math.round((usedMem / totalMem) * 100),
    cpuModel: cpus[0]?.model?.trim() || 'CPU',
    cpuCores: cpus.length,
    platform: os.platform(),
    arch: os.arch()
  };
}

module.exports = {
  listInstalledContent,
  toggleContentItem,
  deleteContentItem,
  importLocalContentFiles,
  listScreenshots,
  listWorlds,
  backupWorldToZip,
  analyzeCrashLogs,
  getSystemStats
};
