const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');
const { FPS_BOOST_MODS } = require('./fpsOptimizer');
const { fastDownloadFile } = require('./fastDownloader');

const FASTCLIENT_BUNDLE_MODS = [
  { slug: 'fabric-api', name: 'Fabric API', role: 'Core Fabric library' },
  { slug: 'sodium', name: 'Sodium', role: 'High-FPS rendering engine' },
  { slug: 'sodium-extra', name: 'Sodium Extra', role: 'Extra FPS animations & particles control' },
  { slug: 'reeses-sodium-options', name: "Reese's Sodium Options", role: 'Modern scrollable Video Settings' },
  { slug: 'lithium', name: 'Lithium', role: 'Tick & physics performance' },
  { slug: 'ferrite-core', name: 'FerriteCore', role: 'Lowers memory footprint' },
  { slug: 'immediatelyfast', name: 'ImmediatelyFast', role: 'Fast HUD & text batching' },
  { slug: 'entityculling', name: 'EntityCulling', role: 'Skips occluded entities' },
  { slug: 'dynamic-fps', name: 'Dynamic FPS', role: 'Reduces background CPU/GPU power' },
  { slug: 'iris', name: 'Iris Shaders', role: 'Shader pack support' },
  { slug: 'modmenu', name: 'Mod Menu', role: 'In-game client mod & HUD menu' },
  { slug: 'simple-voice-chat', name: 'Simple Voice Chat', role: 'In-game proximity voice chat (V)' },
  { slug: 'in-game-account-switcher', name: 'In-Game Account Switcher', role: 'Switch Microsoft & Offline accounts in-game' },
  { slug: 'resourcify', name: 'Resourcify', role: 'Browse & download any Resource Pack / Shader in-game' },
  { slug: 'betterhudfabric', name: 'BetterHUD', role: 'FPS, Coords, Potions, Armor & Ping HUD' },
  { slug: 'toggle-sprint-display', name: 'Toggle Sprint HUD', role: 'Lightweight ToggleSprint indicator' },
  { slug: 'ukus-armor-hud', name: "Uku's Armor HUD", role: 'Clean PvP Armor & durability HUD' },
  { slug: 'zoomify', name: 'Zoomify', role: 'Smooth keybind zoom (C)' },
  { slug: 'appleskin', name: 'AppleSkin', role: 'Saturation & hunger HUD' },
  { slug: 'xaeros-minimap', name: "Xaero's Minimap", role: 'Corner minimap & waypoints' },
  { slug: 'continuity', name: 'Continuity', role: 'Connected glass & block textures' },
  { slug: 'customskinloader', name: 'CustomSkinLoader (MINIA Sync)', role: 'Multiplayer MINIA Skins & Capes across all servers' }
];

const MODRINTH_API = 'https://api.modrinth.com/v2';
const HEADERS = {
  'User-Agent': 'MINIALauncher/1.0.0 (minecraft-launcher)'
};

async function searchModrinth({
  query = '',
  projectType = 'mod', // mod | shader | resourcepack
  mcVersion = '',
  loader = '',
  category = '',
  sort = 'downloads',
  limit = 24,
  offset = 0
}) {
  const facets = [[`project_type:${projectType}`]];
  if (mcVersion) {
    facets.push([`versions:${mcVersion}`]);
  }
  if (loader && projectType === 'mod' && loader !== 'vanilla') {
    facets.push([`categories:${loader}`]);
  }
  if (category) {
    facets.push([`categories:${category}`]);
  }

  const params = new URLSearchParams({
    query: query.trim(),
    facets: JSON.stringify(facets),
    index: sort,
    limit: String(limit),
    offset: String(offset)
  });

  const res = await fetch(`${MODRINTH_API}/search?${params.toString()}`, { headers: HEADERS });
  if (!res.ok) {
    throw new Error(`Modrinth search failed: HTTP ${res.status}`);
  }
  return await res.json();
}

async function getProjectDetails(projectIdOrSlug) {
  const res = await fetch(`${MODRINTH_API}/project/${encodeURIComponent(projectIdOrSlug)}`, {
    headers: HEADERS
  });
  if (!res.ok) throw new Error(`Modrinth project fetch failed: HTTP ${res.status}`);
  return await res.json();
}

async function getProjectVersions(projectIdOrSlug, { mcVersion = '', loader = '' } = {}) {
  const params = new URLSearchParams();
  if (mcVersion) params.set('game_versions', JSON.stringify([mcVersion]));
  if (loader && loader !== 'vanilla') params.set('loaders', JSON.stringify([loader]));

  const qs = params.toString();
  const url = `${MODRINTH_API}/project/${encodeURIComponent(projectIdOrSlug)}/version${qs ? `?${qs}` : ''}`;
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`Modrinth versions fetch failed: HTTP ${res.status}`);
  return await res.json();
}

function getTargetSubdir(projectType) {
  if (projectType === 'shader') return 'shaderpacks';
  if (projectType === 'resourcepack') return 'resourcepacks';
  return 'mods';
}

async function downloadModFile(fileUrl, destPath, expectedSize = 0) {
  await fastDownloadFile(fileUrl, destPath, {
    expectedSize,
    fastCheck: true,
    allowParallel: true,
    headers: HEADERS
  });
  return destPath;
}

/**
 * Installs a Modrinth project (and required dependencies for mods) directly into the instance directory.
 */
async function installModrinthProject({
  projectId,
  projectType = 'mod',
  mcVersion,
  loader = 'fabric',
  instanceDir,
  versionId = '',
  visited = new Set(),
  onStatus
}) {
  if (visited.has(projectId)) return [];
  visited.add(projectId);

  const installedResults = [];
  let chosenVersion = null;

  if (versionId) {
    const res = await fetch(`${MODRINTH_API}/version/${encodeURIComponent(versionId)}`, { headers: HEADERS });
    if (res.ok) chosenVersion = await res.json();
  }

  if (!chosenVersion) {
    const versions = await getProjectVersions(projectId, {
      mcVersion,
      loader: projectType === 'mod' ? loader : ''
    });
    if (!versions.length) {
      // Fallback: try without loader filter for shaders/resourcepacks, or throw clear error
      if (projectType !== 'mod') {
        const anyVersions = await getProjectVersions(projectId, {});
        chosenVersion = anyVersions[0] || null;
      }
      if (!chosenVersion) {
        throw new Error(`No compatible ${loader || ''} version found for Minecraft ${mcVersion}.`);
      }
    } else {
      chosenVersion = versions.find((v) => v.version_type === 'release') || versions[0];
    }
  }

  const primaryFile = chosenVersion.files.find((f) => f.primary) || chosenVersion.files[0];
  if (!primaryFile) {
    throw new Error('No downloadable file found for this Modrinth version.');
  }

  const targetDir = path.join(instanceDir, getTargetSubdir(projectType));
  const destPath = path.join(targetDir, primaryFile.filename);

  onStatus?.(`Downloading ${primaryFile.filename}...`);
  await downloadModFile(primaryFile.url, destPath, primaryFile.size || 0);
  installedResults.push({
    projectId,
    filename: primaryFile.filename,
    versionNumber: chosenVersion.version_number,
    destPath
  });

  // Resolve required dependencies (only for mods)
  if (projectType === 'mod' && Array.isArray(chosenVersion.dependencies)) {
    for (const dep of chosenVersion.dependencies) {
      if (dep.dependency_type === 'required' && dep.project_id && !visited.has(dep.project_id)) {
        try {
          const depItems = await installModrinthProject({
            projectId: dep.project_id,
            projectType: 'mod',
            mcVersion,
            loader,
            instanceDir,
            visited,
            onStatus
          });
          installedResults.push(...depItems);
        } catch {
          // Non-fatal if an optional/bundled dep cannot resolve
        }
      }
    }
  }

  return installedResults;
}

/**
 * Installs the curated Mania FPS Boost Pack for a Fabric profile.
 */
async function installFpsBoostPack({ mcVersion, loader = 'fabric', instanceDir, slugs, onProgress }) {
  if (loader === 'vanilla') {
    throw new Error('FPS Boost mods require Fabric or Quilt loader. Switch your profile loader to Fabric first.');
  }
  const targetSlugs = Array.isArray(slugs) && slugs.length
    ? slugs
    : FPS_BOOST_MODS.map((m) => m.slug);

  const visited = new Set();
  const installed = [];
  const skipped = [];
  let idx = 0;
  let completed = 0;

  async function worker() {
    while (true) {
      const current = idx++;
      if (current >= targetSlugs.length) break;
      const slug = targetSlugs[current];
      onProgress?.({
        current: completed,
        total: targetSlugs.length,
        slug,
        message: `Installing ${slug} for ${mcVersion}...`
      });
      try {
        const proj = await getProjectDetails(slug);
        const items = await installModrinthProject({
          projectId: proj.id,
          projectType: 'mod',
          mcVersion,
          loader,
          instanceDir,
          visited
        });
        installed.push(...items);
      } catch (err) {
        skipped.push({ slug, reason: err.message });
      } finally {
        completed++;
        onProgress?.({
          current: completed,
          total: targetSlugs.length,
          slug,
          message: `Completed ${slug} (${completed}/${targetSlugs.length})`
        });
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(6, targetSlugs.length) }, () => worker()));
  return { installed, skipped };
}

function safeJoin(rootDir, relPath) {
  const normalized = path.normalize(relPath).replace(/^([/\\])+/, '');
  const resolved = path.resolve(rootDir, normalized);
  const rootResolved = path.resolve(rootDir);
  if (!resolved.startsWith(rootResolved + path.sep) && resolved !== rootResolved) {
    throw new Error(`Unsafe path in modpack: ${relPath}`);
  }
  return resolved;
}

/**
 * Installs a Modrinth `.mrpack` modpack into `instanceDir` and returns detected MC version + loader.
 */
async function installMrpackModpack({ projectId, mcVersion = '', instanceDir, onProgress }) {
  onProgress?.({ stage: 'Fetching modpack version info...', percent: 5 });
  let versions = await getProjectVersions(projectId, mcVersion ? { mcVersion } : {});
  if (!versions.length) {
    versions = await getProjectVersions(projectId, {});
  }
  if (!versions.length) {
    throw new Error('No downloadable modpack versions found on Modrinth.');
  }

  const chosen = versions.find((v) => v.version_type === 'release') || versions[0];
  const primaryFile = chosen.files.find((f) => f.primary || f.filename.endsWith('.mrpack')) || chosen.files[0];
  if (!primaryFile) throw new Error('Modpack archive missing.');

  fs.mkdirSync(instanceDir, { recursive: true });
  const mrpackPath = path.join(instanceDir, primaryFile.filename);
  onProgress?.({ stage: `Downloading ${primaryFile.filename}...`, percent: 15 });
  await downloadModFile(primaryFile.url, mrpackPath);

  const zip = new AdmZip(mrpackPath);
  const indexEntry = zip.getEntry('modrinth.index.json');
  if (!indexEntry) {
    throw new Error('Invalid .mrpack archive: missing modrinth.index.json');
  }
  const indexJson = JSON.parse(indexEntry.getData().toString('utf8'));
  const deps = indexJson.dependencies || {};
  const packMcVersion = deps.minecraft || mcVersion || '1.20.4';
  const packLoader = deps['fabric-loader']
    ? 'fabric'
    : deps['quilt-loader']
    ? 'quilt'
    : 'vanilla';
  const packLoaderVersion = deps['fabric-loader'] || deps['quilt-loader'] || '';

  const files = (indexJson.files || []).filter(
    (f) => !f.env || f.env.client !== 'unsupported'
  );

  let completed = 0;
  const total = files.length;
  let idx = 0;

  async function worker() {
    while (true) {
      const i = idx++;
      if (i >= total) break;
      const item = files[i];
      const url = item.downloads?.[0];
      if (!url || !item.path) {
        completed++;
        continue;
      }
      const dest = safeJoin(instanceDir, item.path);
      await downloadModFile(url, dest, item.fileSize || 0);
      completed++;
      const pct = 20 + Math.round((completed / Math.max(1, total)) * 65);
      onProgress?.({
        stage: `Downloading modpack files (${completed}/${total})...`,
        percent: pct
      });
    }
  }

  await Promise.all(Array.from({ length: Math.min(16, Math.max(1, total)) }, () => worker()));

  // Extract overrides/ and client-overrides/
  onProgress?.({ stage: 'Applying modpack overrides...', percent: 90 });
  for (const entry of zip.getEntries()) {
    if (entry.isDirectory) continue;
    let rel = null;
    if (entry.entryName.startsWith('overrides/')) {
      rel = entry.entryName.slice('overrides/'.length);
    } else if (entry.entryName.startsWith('client-overrides/')) {
      rel = entry.entryName.slice('client-overrides/'.length);
    }
    if (!rel) continue;
    const outPath = safeJoin(instanceDir, rel);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, entry.getData());
  }

  try {
    fs.unlinkSync(mrpackPath);
  } catch {
    // ignore
  }

  onProgress?.({ stage: 'Modpack installed!', percent: 100 });
  return {
    name: indexJson.name || 'Modpack',
    versionId: indexJson.versionId || chosen.version_number,
    mcVersion: packMcVersion,
    loader: packLoader,
    loaderVersion: packLoaderVersion,
    filesCount: total
  };
}

module.exports = {
  FASTCLIENT_BUNDLE_MODS,
  searchModrinth,
  getProjectDetails,
  getProjectVersions,
  installModrinthProject,
  installFpsBoostPack,
  installMrpackModpack
};
