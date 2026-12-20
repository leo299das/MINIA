/**
 * Live API clients for Mojang version manifest, Fabric Meta, and Modrinth v2
 * for MINIA Launcher Mobile.
 */

const MODRINTH_API = 'https://api.modrinth.com/v2';

export async function fetchMojangVersions() {
  const res = await fetch('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
  if (!res.ok) throw new Error(`Mojang manifest HTTP ${res.status}`);
  return await res.json();
}

export async function fetchMojangVersionDetail(versionId) {
  const manifest = await fetchMojangVersions();
  const entry = (manifest.versions || []).find((v) => v.id === versionId);
  if (!entry) throw new Error(`Version ${versionId} not found in Mojang manifest`);
  const res = await fetch(entry.url);
  if (!res.ok) throw new Error(`Mojang version JSON HTTP ${res.status}`);
  const detail = await res.json();
  return {
    id: detail.id,
    type: detail.type,
    mainClass: detail.mainClass,
    javaVersion: detail.javaVersion?.majorVersion || 8,
    clientJarUrl: detail.downloads?.client?.url || '',
    clientJarSize: detail.downloads?.client?.size || 0,
    assetIndexId: detail.assetIndex?.id || '',
    librariesCount: (detail.libraries || []).length,
    rawJson: JSON.stringify(detail)
  };
}

export async function fetchFabricLoaders(mcVersion) {
  const res = await fetch(`https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mcVersion)}`);
  if (!res.ok) return [];
  const list = await res.json();
  return Array.isArray(list) ? list.slice(0, 6).map((x) => x.loader?.version).filter(Boolean) : [];
}

export async function searchModrinthMobile({
  query = '',
  projectType = 'mod', // mod | modpack | resourcepack | shader
  mcVersion = '',
  loader = '',
  category = '',
  sort = 'downloads',
  limit = 20
}) {
  const facets = [[`project_type:${projectType}`]];
  if (mcVersion) facets.push([`versions:${mcVersion}`]);
  if (loader && (projectType === 'mod' || projectType === 'modpack') && loader !== 'vanilla' && loader !== 'minia-native') {
    facets.push([`categories:${loader}`]);
  }
  if (category && projectType === 'mod') {
    facets.push([`categories:${category}`]);
  }

  const params = new URLSearchParams({
    query: query.trim(),
    facets: JSON.stringify(facets),
    index: sort,
    limit: String(limit)
  });

  const res = await fetch(`${MODRINTH_API}/search?${params.toString()}`);
  if (!res.ok) throw new Error(`Modrinth HTTP ${res.status}`);
  return await res.json();
}

export async function getModrinthProjectFile(projectId, { mcVersion = '', loader = '' } = {}) {
  const params = new URLSearchParams();
  if (mcVersion) params.set('game_versions', JSON.stringify([mcVersion]));
  if (loader && loader !== 'vanilla' && loader !== 'minia-native') {
    params.set('loaders', JSON.stringify([loader]));
  }
  const qs = params.toString();
  const res = await fetch(`${MODRINTH_API}/project/${encodeURIComponent(projectId)}/version${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error(`Modrinth versions HTTP ${res.status}`);
  let versions = await res.json();
  if (!versions.length) {
    const fallback = await fetch(`${MODRINTH_API}/project/${encodeURIComponent(projectId)}/version`);
    if (fallback.ok) versions = await fallback.json();
  }
  const chosen = versions.find((v) => v.version_type === 'release') || versions[0];
  if (!chosen) throw new Error('No compatible file found on Modrinth.');
  const file = chosen.files.find((f) => f.primary) || chosen.files[0];
  return {
    versionNumber: chosen.version_number,
    filename: file.filename,
    url: file.url,
    size: file.size || 0
  };
}

/**
 * Triggers standard browser download when running in PWA/mobile browser mode.
 */
export function triggerFileDownload(url, filename) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  triggerFileDownload(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
