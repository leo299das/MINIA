import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Search,
  Download,
  FolderOpen,
  Trash2,
  Power,
  Upload,
  Sparkles,
  Package,
  Boxes,
  Image as ImageIcon,
  Sun,
  Loader2,
  Check
} from 'lucide-react';

const MOD_CATEGORIES = [
  { id: '', label: 'All Categories' },
  { id: 'optimization', label: 'FPS & Optimization' },
  { id: 'utility', label: 'Utility & QoL' },
  { id: 'adventure', label: 'Adventure' },
  { id: 'worldgen', label: 'World Gen' },
  { id: 'decoration', label: 'Decoration' }
];

const PACK_TABS = [
  { id: 'mod', label: 'Mods', icon: Package },
  { id: 'modpack', label: 'Modpacks', icon: Boxes },
  { id: 'resourcepack', label: 'Resource Packs', icon: ImageIcon },
  { id: 'shader', label: 'Shaders', icon: Sun },
  { id: 'installed', label: 'Installed', icon: FolderOpen }
];

export default function ModsPage({ activeProfile, onRefreshState, notify }) {
  const [activeTab, setActiveTab] = useState('mod'); // mod | modpack | resourcepack | shader | installed
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('optimization');
  const [sort, setSort] = useState('downloads');
  const [filterByProfile, setFilterByProfile] = useState(true);

  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [installingId, setInstallingId] = useState(null);
  const [mrpackProgress, setMrpackProgress] = useState(null);
  const [installedIds, setInstalledIds] = useState(new Set());

  const [installedSubdir, setInstalledSubdir] = useState('mods');
  const [installedList, setInstalledList] = useState([]);
  const searchCacheRef = useRef(new Map());

  const isRustProfile =
    activeProfile?.edition === 'rust' ||
    activeProfile?.edition === 'native' ||
    activeProfile?.loader === 'minia-rust' ||
    activeProfile?.loader === 'minia-native' ||
    activeProfile?.loader === 'horizon';

  useEffect(() => {
    const unsub = window.maniaAPI.onMrpackProgress((p) => setMrpackProgress(p));
    return () => unsub?.();
  }, []);

  const refreshInstalled = useCallback(async () => {
    if (!activeProfile) return;
    try {
      const list = await window.maniaAPI.listInstalledContent(activeProfile.id, installedSubdir);
      setInstalledList(list);
    } catch (err) {
      notify(err.message, 'error');
    }
  }, [activeProfile, installedSubdir, notify]);

  const runSearch = useCallback(async (force = false) => {
    if (!activeProfile || activeTab === 'installed') return;
    const mcVersion = filterByProfile ? activeProfile.version : '';
    const loader =
      filterByProfile && (activeTab === 'mod' || activeTab === 'modpack') && !isRustProfile
        ? activeProfile.loader
        : '';
    const cat = activeTab === 'mod' ? category : '';
    const cacheKey = `${activeTab}|${query.trim()}|${mcVersion}|${loader}|${cat}|${sort}`;

    if (!force && searchCacheRef.current.has(cacheKey)) {
      setResults(searchCacheRef.current.get(cacheKey));
      return;
    }

    setLoading(true);
    try {
      const res = await window.maniaAPI.searchModrinth({
        query,
        projectType: activeTab,
        mcVersion,
        loader,
        category: cat,
        sort,
        limit: 24
      });
      const hits = res.hits || [];
      searchCacheRef.current.set(cacheKey, hits);
      setResults(hits);
    } catch (err) {
      notify(`Modrinth error: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [activeProfile, activeTab, query, filterByProfile, category, sort, isRustProfile, notify]);

  useEffect(() => {
    if (activeTab === 'installed') {
      refreshInstalled();
    } else {
      runSearch();
    }
  }, [activeTab, category, sort, filterByProfile, installedSubdir, activeProfile?.id]);

  const handleInstall = async (hit) => {
    if (activeTab === 'mod' && activeProfile.loader === 'vanilla') {
      notify('Switch your profile loader to Fabric or Quilt on Home/Versions to install Java mods!', 'error');
      return;
    }

    setInstallingId(hit.project_id);
    try {
      if (activeTab === 'modpack') {
        setMrpackProgress({ stage: `Installing ${hit.title}...`, percent: 5 });
        const { result, state } = await window.maniaAPI.installModpack({
          projectId: hit.project_id,
          title: hit.title,
          profileId: activeProfile.id,
          createNewProfile: true
        });
        onRefreshState?.(state);
        setInstalledIds((prev) => new Set([...prev, hit.project_id]));
        notify(
          `Created "${hit.title}" profile (${result.mcVersion} • ${result.loader}, ${result.filesCount} files)!`,
          'success'
        );
      } else {
        const installed = await window.maniaAPI.installModrinth({
          projectId: hit.project_id,
          projectType: activeTab,
          profileId: activeProfile.id
        });
        setInstalledIds((prev) => new Set([...prev, hit.project_id]));
        const names = installed.map((i) => i.filename).join(', ');
        notify(`Installed ${hit.title} (${names})`, 'success');
      }
      refreshInstalled();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setInstallingId(null);
      setMrpackProgress(null);
    }
  };

  const handleToggleItem = async (filename) => {
    try {
      await window.maniaAPI.toggleContentItem(activeProfile.id, installedSubdir, filename);
      refreshInstalled();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteItem = async (filename) => {
    try {
      await window.maniaAPI.deleteContentItem(activeProfile.id, installedSubdir, filename);
      notify(`Removed ${filename}`, 'info');
      refreshInstalled();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleImport = async () => {
    try {
      const imported = await window.maniaAPI.importContentFiles(activeProfile.id, installedSubdir);
      if (imported.length) {
        notify(`Imported ${imported.length} file(s)`, 'success');
        refreshInstalled();
      }
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="animate-page" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header + Dedicated Option Tabs */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 700 }}>Mods, Modpacks, Resource Packs &amp; Shaders</h2>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 3 }}>
            Target Profile: <strong style={{ color: '#fff' }}>{activeProfile?.name}</strong> ({activeProfile?.version} •{' '}
            {isRustProfile ? 'MINIA RUST' : activeProfile?.loader?.toUpperCase()})
          </p>
        </div>
      </div>

      {/* 5 Clean Option Tabs */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {PACK_TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              className={active ? 'btn-accent' : 'btn-secondary'}
              onClick={() => setActiveTab(t.id)}
              style={{ padding: '9px 15px' }}
            >
              <Icon size={15} />
              <span>{t.label}</span>
              {t.id === 'installed' && <span>({installedList.length})</span>}
            </button>
          );
        })}
      </div>

      {/* Modpack Progress Bar */}
      {mrpackProgress && (
        <div className="glass-card" style={{ padding: 14, borderColor: 'var(--border-glow)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 6 }}>
            <span>{mrpackProgress.stage}</span>
            <span className="font-mono" style={{ color: 'var(--accent-bright)' }}>{mrpackProgress.percent}%</span>
          </div>
          <div style={{ height: 6, borderRadius: 99, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
            <div style={{ width: `${mrpackProgress.percent}%`, height: '100%', background: 'var(--accent-bright)', transition: 'width 0.2s ease' }} />
          </div>
        </div>
      )}

      {activeTab !== 'installed' ? (
        <>
          {/* Filter Bar */}
          <div className="glass-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
                <Search
                  size={15}
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
                />
                <input
                  className="input-dark"
                  style={{ paddingLeft: 36 }}
                  placeholder={
                    activeTab === 'modpack'
                      ? 'Search Fabulously Optimized, Simply Optimized, Cobblemon...'
                      : activeTab === 'resourcepack'
                      ? 'Search Faithful, Fresh Animations, Low Fire...'
                      : activeTab === 'shader'
                      ? 'Search Complementary, BSL, MakeUp Ultra Fast...'
                      : 'Search Sodium, Iris, Lithium, Zoomify...'
                  }
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && runSearch(true)}
                />
              </div>

              {activeTab === 'mod' && (
                <select
                  className="input-dark"
                  style={{ width: 175 }}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {MOD_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id} style={{ background: '#0e141d' }}>
                      {c.label}
                    </option>
                  ))}
                </select>
              )}

              <select
                className="input-dark"
                style={{ width: 155 }}
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="downloads" style={{ background: '#0e141d' }}>Most Downloaded</option>
                <option value="relevance" style={{ background: '#0e141d' }}>Relevance</option>
                <option value="updated" style={{ background: '#0e141d' }}>Recently Updated</option>
              </select>

              <button className="btn-accent" onClick={() => runSearch(true)}>
                Search
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5, flexWrap: 'wrap', gap: 8 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', color: 'var(--text-muted)' }}>
                <input
                  type="checkbox"
                  checked={filterByProfile}
                  onChange={(e) => setFilterByProfile(e.target.checked)}
                />
                <span>
                  Match profile version (<strong style={{ color: '#fff' }}>{activeProfile?.version}</strong>
                  {(activeTab === 'mod' || activeTab === 'modpack') && !isRustProfile ? ` • ${activeProfile?.loader}` : ''})
                </span>
              </label>

              {activeTab === 'modpack' && (
                <span style={{ color: 'var(--accent-bright)' }}>
                  Installing a Modpack automatically creates a ready-to-play isolated profile.
                </span>
              )}
              {isRustProfile && activeTab === 'mod' && (
                <span style={{ color: '#fbbf24' }}>
                  MINIA Rust Edition uses native `.hmod` packages (import via Installed tab) or switch to a Java profile for `.jar` mods.
                </span>
              )}
            </div>
          </div>

          {/* Results Grid */}
          {loading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 60, gap: 10 }}>
              <Loader2 size={20} style={{ color: 'var(--accent-bright)' }} />
              <span>Searching Modrinth...</span>
            </div>
          ) : results.length === 0 ? (
            <div className="glass-card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
              No matching results found. Try unchecking "Match profile version" or changing search terms.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(305px, 1fr))', gap: 14 }}>
              {results.map((hit) => {
                const isInstalling = installingId === hit.project_id;
                const isDone = installedIds.has(hit.project_id);
                return (
                  <div
                    key={hit.project_id}
                    className="glass-card glass-card-interactive"
                    style={{ padding: 15, display: 'flex', flexDirection: 'column', gap: 11 }}
                  >
                    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                      <img
                        src={hit.icon_url || ''}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        style={{
                          width: 46,
                          height: 46,
                          borderRadius: 10,
                          objectFit: 'cover',
                          background: 'rgba(255,255,255,0.06)',
                          flexShrink: 0
                        }}
                      />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: 15, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {hit.title}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          by {hit.author} • {(hit.downloads || 0).toLocaleString()} downloads
                        </div>
                      </div>
                    </div>

                    <p
                      style={{
                        fontSize: 12.5,
                        color: '#cbd5e1',
                        lineHeight: 1.45,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        flex: 1
                      }}
                    >
                      {hit.description}
                    </p>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        {(hit.display_categories || []).slice(0, 2).map((cat) => (
                          <span key={cat} className="badge" style={{ fontSize: 10 }}>
                            {cat}
                          </span>
                        ))}
                      </div>

                      <button
                        className={isDone ? 'btn-secondary' : 'btn-accent'}
                        disabled={isInstalling}
                        onClick={() => handleInstall(hit)}
                      >
                        {isInstalling ? (
                          <span>Installing...</span>
                        ) : isDone ? (
                          <>
                            <Check size={14} style={{ color: 'var(--accent-bright)' }} /> Installed
                          </>
                        ) : (
                          <>
                            <Download size={14} /> {activeTab === 'modpack' ? 'Install Pack' : 'Install'}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Installed Content Tab */
        <div className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              {[
                { id: 'mods', label: 'Mods (.jar / .hmod)' },
                { id: 'resourcepacks', label: 'Resource Packs' },
                { id: 'shaderpacks', label: 'Shaders' }
              ].map((s) => (
                <button
                  key={s.id}
                  className={installedSubdir === s.id ? 'btn-accent' : 'btn-secondary'}
                  onClick={() => setInstalledSubdir(s.id)}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn-secondary" onClick={handleImport}>
                <Upload size={14} /> Import File
              </button>
              <button
                className="btn-secondary"
                onClick={() => window.maniaAPI.openContentFolder(activeProfile.id, installedSubdir)}
              >
                <FolderOpen size={14} /> Open Folder
              </button>
            </div>
          </div>

          {installedList.length === 0 ? (
            <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
              No files in <span className="font-mono">{installedSubdir}/</span> yet. Download from Modrinth or import `.jar`, `.hmod`, or `.zip` files!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {installedList.map((item) => (
                <div
                  key={item.filename}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    borderRadius: 10,
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid var(--border-subtle)',
                    opacity: item.enabled ? 1 : 0.55
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Sparkles size={14} style={{ color: item.enabled ? 'var(--accent-bright)' : '#64748b' }} />
                      <span style={{ fontWeight: 600, fontSize: 14 }}>{item.displayName}</span>
                      {item.version && <span className="badge">{item.version}</span>}
                      {!item.enabled && <span className="badge">Disabled</span>}
                    </div>
                    <div className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      {item.filename} • {(item.sizeBytes / 1024).toFixed(0)} KB
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      className="btn-secondary"
                      onClick={() => handleToggleItem(item.filename)}
                    >
                      <Power size={14} style={{ color: item.enabled ? 'var(--accent-bright)' : '#94a3b8' }} />
                      {item.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                    <button
                      className="btn-secondary"
                      onClick={() => handleDeleteItem(item.filename)}
                      style={{ color: '#fca5a5' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
