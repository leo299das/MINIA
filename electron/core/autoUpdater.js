const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');
const { fastDownloadFile } = require('./fastDownloader');

const GITHUB_LATEST_API = 'https://api.github.com/repos/leo299das/MINIA/releases/latest';
const ALLOWED_DOWNLOAD_HOST_RE = /^([a-z0-9-]+\.)*(github\.com|githubusercontent\.com|minemc\.sbs)$/i;

function normalizeVersion(v) {
  return String(v || '0.0.0')
    .trim()
    .replace(/^v/i, '')
    .split('-')[0];
}

function compareSemver(a, b) {
  const pa = normalizeVersion(a).split('.').map((n) => parseInt(n, 10) || 0);
  const pb = normalizeVersion(b).split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

function isTrustedUpdateUrl(urlStr) {
  try {
    const u = new URL(String(urlStr || ''));
    return u.protocol === 'https:' && ALLOWED_DOWNLOAD_HOST_RE.test(u.hostname);
  } catch {
    return false;
  }
}

async function checkForLauncherUpdate({ currentVersion = '1.0.0', publicApiBase = 'https://www.minemc.sbs' } = {}) {
  const base = publicApiBase.replace(/\/+$/, '');
  const fetchJson = async (url) => {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'MINIALauncher-Updater/1.0' },
        signal: controller.signal
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    } finally {
      clearTimeout(t);
    }
  };

  // 1. Check Owner Admin Rollout feed (/api/public/version) first
  const siteInfo = await fetchJson(`${base}/api/public/version`);
  if (siteInfo?.latestVersion && isTrustedUpdateUrl(siteInfo.downloadUrl)) {
    const remoteVer = normalizeVersion(siteInfo.latestVersion);
    if (compareSemver(remoteVer, currentVersion) > 0) {
      return {
        updateAvailable: true,
        currentVersion: normalizeVersion(currentVersion),
        latestVersion: remoteVer,
        downloadUrl: siteInfo.downloadUrl,
        releaseNotes: siteInfo.releaseNotes || 'New MINIA Launcher update ready.',
        source: 'minemc.sbs'
      };
    }
  }

  // 2. Fallback to GitHub Releases (leo299das/MINIA)
  const gh = await fetchJson(GITHUB_LATEST_API);
  if (gh?.tag_name) {
    const remoteVer = normalizeVersion(gh.tag_name);
    const setupAsset = (gh.assets || []).find(
      (a) => /setup.*\.exe$/i.test(a.name) && isTrustedUpdateUrl(a.browser_download_url)
    );
    if (compareSemver(remoteVer, currentVersion) > 0 && setupAsset) {
      return {
        updateAvailable: true,
        currentVersion: normalizeVersion(currentVersion),
        latestVersion: remoteVer,
        downloadUrl: setupAsset.browser_download_url,
        sizeBytes: setupAsset.size || 0,
        releaseNotes: String(gh.body || '').slice(0, 300) || `MINIA Launcher v${remoteVer} is available.`,
        source: 'github'
      };
    }
  }

  return {
    updateAvailable: false,
    currentVersion: normalizeVersion(currentVersion),
    latestVersion: normalizeVersion(currentVersion)
  };
}

async function downloadAndLaunchUpdate({ downloadUrl, latestVersion, onProgress }) {
  if (!isTrustedUpdateUrl(downloadUrl)) {
    throw new Error('Untrusted update download URL blocked.');
  }
  const cleanVer = normalizeVersion(latestVersion).replace(/[^0-9.]/g, '') || 'latest';
  const destPath = path.join(os.tmpdir(), `MINIA-Launcher-Setup-${cleanVer}.exe`);
  if (fs.existsSync(destPath)) {
    try { fs.unlinkSync(destPath); } catch {}
  }

  onProgress?.({ stage: 'downloading', percent: 5 });
  await fastDownloadFile(downloadUrl, destPath, {
    allowParallel: true,
    fastCheck: false,
    headers: { 'User-Agent': 'MINIALauncher-Updater/1.0' },
    onProgress: (p) => {
      const pct = p?.totalBytes ? Math.min(99, Math.round((p.downloadedBytes / p.totalBytes) * 100)) : 50;
      onProgress?.({ stage: 'downloading', percent: pct });
    }
  });

  // Verify Windows PE header ('MZ') so HTML error pages never get launched
  const fd = fs.openSync(destPath, 'r');
  const magic = Buffer.alloc(2);
  fs.readSync(fd, magic, 0, 2, 0);
  fs.closeSync(fd);
  if (magic[0] !== 0x4d || magic[1] !== 0x5a) {
    try { fs.unlinkSync(destPath); } catch {}
    throw new Error('Downloaded update file is not a valid Windows .exe installer.');
  }

  onProgress?.({ stage: 'installing', percent: 100 });
  const child = spawn(destPath, [], {
    detached: true,
    stdio: 'ignore'
  });
  child.unref();
  return { installerPath: destPath };
}

module.exports = {
  normalizeVersion,
  compareSemver,
  isTrustedUpdateUrl,
  checkForLauncherUpdate,
  downloadAndLaunchUpdate
};
