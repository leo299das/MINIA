const fs = require('fs');
const path = require('path');

async function fetchJsonWithRetry(url, retries = 3) {
  let lastErr;
  for (let i = 1; i <= retries; i++) {
    try {
      const res = await fetch(url);
      if (res.status === 404 || res.status === 400) {
        return null;
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return await res.json();
    } catch (err) {
      lastErr = err;
      if (i < retries) await new Promise((r) => setTimeout(r, 350 * i));
    }
  }
  throw lastErr;
}

/**
 * Fetches available Fabric loader versions for a specific Minecraft version.
 */
async function getFabricLoaders(mcVersion) {
  try {
    const data = await fetchJsonWithRetry(
      `https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mcVersion)}`
    );
    if (!Array.isArray(data)) return [];
    return data.map((entry) => ({
      version: entry.loader?.version,
      stable: Boolean(entry.loader?.stable),
      maven: entry.loader?.maven
    })).filter((x) => x.version);
  } catch {
    return [];
  }
}

/**
 * Fetches available Quilt loader versions for a specific Minecraft version.
 */
async function getQuiltLoaders(mcVersion) {
  try {
    const data = await fetchJsonWithRetry(
      `https://meta.quiltmc.org/v3/versions/loader/${encodeURIComponent(mcVersion)}`
    );
    if (!Array.isArray(data)) return [];
    return data.map((entry) => ({
      version: entry.loader?.version,
      stable: !String(entry.loader?.version || '').includes('beta'),
      maven: entry.loader?.maven
    })).filter((x) => x.version);
  } catch {
    return [];
  }
}

/**
 * Fetches and caches the Fabric/Quilt profile JSON for a given MC version and loader version.
 */
async function fetchLoaderProfileJson(loaderType, mcVersion, loaderVersion, cacheDir) {
  let resolvedLoaderVer = loaderVersion;
  const latestCacheFile = path.join(cacheDir, 'versions', `${mcVersion}-${loaderType}-latest.json`);

  // Fast path: reuse cached resolved loader profile if under 24 hours old
  if (!resolvedLoaderVer && fs.existsSync(latestCacheFile)) {
    try {
      const stat = fs.statSync(latestCacheFile);
      if (Date.now() - stat.mtimeMs < 1000 * 60 * 60 * 24) {
        const cached = JSON.parse(fs.readFileSync(latestCacheFile, 'utf8'));
        if (cached?.json && cached?.resolvedLoaderVer) {
          return cached;
        }
      }
    } catch {
      // fall through to fetch
    }
  }

  if (!resolvedLoaderVer) {
    const list = loaderType === 'quilt'
      ? await getQuiltLoaders(mcVersion)
      : await getFabricLoaders(mcVersion);
    if (!list.length) {
      if (fs.existsSync(latestCacheFile)) {
        return JSON.parse(fs.readFileSync(latestCacheFile, 'utf8'));
      }
      throw new Error(`${loaderType.toUpperCase()} does not support Minecraft ${mcVersion} yet.`);
    }
    const stable = list.find((l) => l.stable) || list[0];
    resolvedLoaderVer = stable.version;
  }

  const profileId = `${mcVersion}-${loaderType}-${resolvedLoaderVer}`;
  const cacheFile = path.join(cacheDir, 'versions', profileId, `${profileId}.json`);
  if (fs.existsSync(cacheFile)) {
    const json = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
    fs.mkdirSync(path.dirname(latestCacheFile), { recursive: true });
    fs.writeFileSync(latestCacheFile, JSON.stringify({ json, resolvedLoaderVer }), 'utf8');
    return { json, resolvedLoaderVer };
  }

  const url = loaderType === 'quilt'
    ? `https://meta.quiltmc.org/v3/versions/loader/${encodeURIComponent(mcVersion)}/${encodeURIComponent(resolvedLoaderVer)}/profile/json`
    : `https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mcVersion)}/${encodeURIComponent(resolvedLoaderVer)}/profile/json`;

  try {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} fetching ${loaderType} profile`);
    }
    const json = await res.json();
    fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
    fs.writeFileSync(cacheFile, JSON.stringify(json, null, 2), 'utf8');
    fs.writeFileSync(latestCacheFile, JSON.stringify({ json, resolvedLoaderVer }), 'utf8');
    return { json, resolvedLoaderVer };
  } catch (err) {
    if (fs.existsSync(cacheFile)) {
      return {
        json: JSON.parse(fs.readFileSync(cacheFile, 'utf8')),
        resolvedLoaderVer
      };
    }
    throw err;
  }
}

/**
 * Merges a child loader JSON (Fabric/Quilt) onto a parent Mojang version JSON.
 */
function mergeVersionJsons(parentJson, childJson) {
  const merged = {
    ...parentJson,
    ...childJson,
    id: childJson.id || parentJson.id,
    mainClass: childJson.mainClass || parentJson.mainClass,
    libraries: [
      ...(childJson.libraries || []),
      ...(parentJson.libraries || [])
    ]
  };

  // Merge modern arguments object if present
  if (parentJson.arguments || childJson.arguments) {
    merged.arguments = {
      game: [
        ...(parentJson.arguments?.game || []),
        ...(childJson.arguments?.game || [])
      ],
      jvm: [
        ...(parentJson.arguments?.jvm || []),
        ...(childJson.arguments?.jvm || [])
      ]
    };
  }

  // Keep parent downloads/assetIndex/javaVersion
  merged.downloads = parentJson.downloads;
  merged.assetIndex = parentJson.assetIndex;
  merged.assets = parentJson.assets;
  merged.javaVersion = parentJson.javaVersion;
  merged.logging = parentJson.logging;

  return merged;
}

module.exports = {
  getFabricLoaders,
  getQuiltLoaders,
  fetchLoaderProfileJson,
  mergeVersionJsons
};
