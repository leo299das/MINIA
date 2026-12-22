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
  Check,
  ArrowRightLeft,
  Info
} from 'lucide-react';

const MOD_CATEGORIES = [
  { id: '', label: 'All Categories' },
  { id: 'optimization', label: 'FPS & Optimization' },
  { id: 'utility', label: 'Utility & QoL' },
  { id: 'adventure', label: 'Adventure' },
  { id: 'equipment', label: 'Combat & Equipment' },
  { id: 'magic', label: 'Magic' },
  { id: 'technology', label: 'Technology' },
  { id: 'storage', label: 'Storage' },
  { id: 'mobs', label: 'Mobs' },
  { id: 'worldgen', label: 'World Gen' },
  { id: 'decoration', label: 'Decoration' }
];

const RP_CATEGORIES = [
  { id: '', label: 'All Packs' },
  { id: 'combat', label: 'PvP & Combat' },
  { id: '16x', label: '16x Clean Packs' },
  { id: 'simplistic', label: 'Simplistic / FPS' },
  { id: 'tweaks', label: 'Low Fire & Clear UI' },
  { id: 'vanilla-like', label: 'Vanilla+' }
];

const SHADER_CATEGORIES = [
  { id: '', label: 'All Shaders' },
  { id: 'atmosphere', label: 'Atmosphere' },
  { id: 'bloom', label: 'Bloom & Fantasy' },
  { id: 'realistic', label: 'Realistic' },
  { id: 'vanilla-like', label: 'Lightweight' }
];

const PACK_TABS = [
  { id: 'mod', label: 'Mods', icon: Package },
  { id: 'modpack', label: 'Modpacks', icon: Boxes },
  { id: 'resourcepack', label: 'Resource Packs', icon: ImageIcon },
  { id: 'shader', label: 'Shaders', icon: Sun },
  { id: 'installed', label: 'Installed', icon: FolderOpen }
];

function isProfileRust(p) {
  if (!p) return false;
  return (
    p.edition === 'rust' ||
    p.edition === 'native' ||
    p.loader === 'minia-rust' ||
    p.loader === 'minia-native' ||
    p.loader === 'horizon'
  );
}

export default function ModsPage({
  state,
  activeProfile,
  onSelectProfile,
  onRefreshState,
  notify
}) {
  const [activeTab, setActiveTab] = useState('mod'); // mod | modpack | resourcepack | shader | installed
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('downloads');
  const [filterByProfile, setFilterByProfile] = useState(true);

  const [results, setResults] = useState([]);
  const [totalHits, setTotalHits] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [installingId, setInstallingId] = useState(null);
  const [installedIds, setInstalledIds] = useState({});
  const [mrpackProgress, setMrpackProgress] = useState(null);
  const [routedProfileNotice, setRoutedProfileNotice] = useState(null);

  const [installedSubdir, setInstalledSubdir] = useState('mods');
  const [installedList, setInstalledList] = useState([]);
  const [pvpStatus, setPvpStatus] = useState(null);
  const [installingPvpId, setInstallingPvpId] = useState(null);
  const searchDebounceRef = useRef(null);

  const isRustProfile = isProfileRust(activeProfile);
  const javaFallbackProfile =
    (state?.profiles || []).find((p) => !isProfileRust(p) && p.loader && p.loader !== 'vanilla') ||
    (state?.profiles || []).find((p) => !isProfileRust(p)) ||
    null;

  const isJavaContentTab = activeTab === 'mod' || activeTab === 'modpack';
  const effectiveTargetProfile =
    isRustProfile && isJavaContentTab && javaFallbackProfile ? javaFallbackProfile : activeProfile;
  const routingToJava = Boolean(isRustProfile && isJavaContentTab && javaFallbackProfile);

  useEffect(() => {
    const unsub = window.maniaAPI.onMrpackProgress((p) => setMrpackProgress(p));
    return () => unsub?.();
  }, []);

  const loadInstalled = useCallback(async () => {
    if (!activeProfile) return;
    try {
      const list = await window.maniaAPI.listInstalledContent(activeProfile.id, installedSubdir);
      setInstalledList(list || []);
    } catch {
      setInstalledList([]);
    }
  }, [activeProfile?.id, installedSubdir]);

  useEffect(() => {
    if (activeTab === 'installed') {
      loadInstalled();
    }
    if (activeTab === 'resourcepack' && activeProfile?.id) {
      window.maniaAPI.getPvpPackStatus(activeProfile.id).then(setPvpStatus).catch(() => {});
    }
  }, [activeTab, activeProfile?.id, loadInstalled]);

  const handleInstallMiniaPvp = async (variant) => {
    if (!activeProfile) return;
    setInstallingPvpId(variant.id);
    try {
      await window.maniaAPI.installMiniaPvpPack(activeProfile.id, variant.id, true);
      const next = await window.maniaAPI.getPvpPackStatus(activeProfile.id);
      setPvpStatus(next);
      notify(`Installed & enabled ${variant.name} on "${activeProfile.name}"!`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setInstallingPvpId(null);
    }
  };

  const handleToggleMiniaPvp = async (variant) => {
    if (!activeProfile) return;
    const next = await window.maniaAPI.toggleMiniaPvpPack(activeProfile.id, variant.id, !variant.enabled);
    setPvpStatus(next);
    notify(`${variant.enabled ? 'Disabled' : 'Enabled'} ${variant.name}`, 'info');
  };

  const doSearch = useCallback(async (offset = 0, append = false) => {
    if (activeTab === 'installed') return;
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const targetProf = effectiveTargetProfile;
      const shouldFilter = filterByProfile && targetProf && !isProfileRust(targetProf);
      const res = await window.maniaAPI.searchModrinth({
        query: query.trim(),
        projectType: activeTab,
        mcVersion: shouldFilter ? targetProf.version : '',
        loader:
          shouldFilter && (activeTab === 'mod' || activeTab === 'modpack')
            ? targetProf.loader || 'fabric'
            : '',
        category: category,
        sort,
        limit: 24,
        offset
      });
      const hits = res?.hits || [];
      setTotalHits(res?.total_hits || hits.length);
      setResults((prev) => (append ? [...prev, ...hits] : hits));
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [activeTab, query, filterByProfile, effectiveTargetProfile, category, sort, notify]);

  useEffect(() => {
    if (activeTab === 'installed') return;
    clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      doSearch(0, false);
    }, 240);
    return () => clearTimeout(searchDebounceRef.current);
  }, [activeTab, query, category, sort, filterByProfile, effectiveTargetProfile?.id, doSearch]);

  const handleInstall = async (hit) => {
    const target = effectiveTargetProfile;
    if (!target) return;

    if (isRustProfile && isJavaContentTab && !javaFallbackProfile) {
      notify('Create a Java Fabric profile in Versions first to install .jar mods.', 'error');
      return;
    }

    setInstallingId(hit.project_id);
    try {
      if (activeTab === 'modpack') {
        const { result, state: nextState } = await window.maniaAPI.installModpack({
          projectId: hit.project_id,
          title: hit.title,
          profileId: target.id,
          createNewProfile: true
        });
        onRefreshState?.(nextState);
        notify(`Installed modpack "${hit.title}" (${result.installedFiles} files)!`, 'success');
      } else {
        const installed = await window.maniaAPI.installModrinth({
          projectId: hit.project_id,
          projectType: activeTab,
          profileId: target.id
        });
        setInstalledIds((prev) => ({ ...prev, [hit.project_id]: true }));
        if (routingToJava) {
          setRoutedProfileNotice({
            title: hit.title,
            profileId: target.id,
            profileName: target.name
          });
          notify(
            `Installed "${hit.title}" (${installed.filename}) into Java profile "${target.name}".`,
            'success'
          );
        } else {
          notify(`Installed "${hit.title}" -> ${installed.filename}`, 'success');
        }
      }
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setInstallingId(null);
      setMrpackProgress(null);
    }
  };

  const handleToggleItem = async (filename) => {
    if (!activeProfile) return;
    await window.maniaAPI.toggleContentItem(activeProfile.id, installedSubdir, filename);
    await loadInstalled();
  };

  const handleDeleteItem = async (filename) => {
    if (!activeProfile) return;
    await window.maniaAPI.deleteContentItem(activeProfile.id, installedSubdir, filename);
    await loadInstalled();
    notify(`Removed ${filename}`, 'info');
  };

  const handleImport = async () => {
    if (!activeProfile) return;
    try {
      const imported = await window.maniaAPI.importContentFiles(activeProfile.id, installedSubdir);
      if (imported?.length) {
        notify(`Imported ${imported.length} file(s) into ${installedSubdir}/`, 'success');
        await loadInstalled();
      }
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleSwitchToProfile = async (profileId) => {
    if (!onSelectProfile || !profileId) return;
    await onSelectProfile(profileId);
    setRoutedProfileNotice(null);
    notify('Switched active profile! Click Launch on Home to play.', 'success');
  };

  return (
    <div className="animate-page" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Modrinth Content Hub Header */}
      <div
        className="glass-card"
        style={{
          padding: '18px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          flexWrap: 'wrap'
        }}
      >
        <div>
          <div style={{ fontWeight: 800, fontSize: 17, color: '#f8fafc' }}>
            Modrinth Workshop &amp; Content Manager
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
            Active: <strong style={{ color: '#e2e8f0' }}>{activeProfile?.name}</strong> (
            {activeProfile?.version} •{' '}
            {isRustProfile ? 'MINIA RUST' : (activeProfile?.loader || 'vanilla').toUpperCase()})
          </div>
        </div>

        <div className="segmented" style={{ flexWrap: 'wrap' }}>
          {PACK_TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                type="button"
                key={t.id}
                onClick={() => {
                  setActiveTab(t.id);
                  setCategory('');
                }}
                className={`segmented-btn ${active ? 'active' : ''}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <Icon size={13.5} /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Seamless Rust + Java Mod Bridge Banner */}
      {isRustProfile && activeTab !== 'installed' && (
        <div
          className="glass-card"
          style={{
            padding: '13px 16px',
            borderColor: isJavaContentTab ? 'var(--border-glow)' : 'var(--border-subtle)',
            background: isJavaContentTab
              ? 'color-mix(in srgb, var(--accent) 9%, rgba(12, 16, 24, 0.88))'
              : 'rgba(12, 16, 24, 0.85)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            flexWrap: 'wrap'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12.5, color: '#cbd5e1' }}>
            <Info size={16} style={{ color: 'var(--accent-bright)', flexShrink: 0 }} />
            {isJavaContentTab ? (
              <span>
                <strong>Rust + Java Bridge:</strong> Native <span className="font-mono">minia-rust.exe</span> runs{' '}
                <span className="font-mono">.hmod</span>/WASM &amp; built-in performance modules, while Java{' '}
                <span className="font-mono">.jar</span> mods &amp; <span className="font-mono">.mrpack</span> packs
                install directly to{' '}
                <strong style={{ color: 'var(--accent-bright)' }}>
                  {javaFallbackProfile ? `${javaFallbackProfile.name} (${javaFallbackProfile.version})` : 'your Java profile'}
                </strong>
                .
              </span>
            ) : (
              <span>
                <strong>Native Compatible:</strong> Modrinth{' '}
                {activeTab === 'shader' ? 'Shaders' : 'Resource Packs'} install straight into your active{' '}
                <strong style={{ color: 'var(--accent-bright)' }}>MINIA Rust Edition</strong> profile.
              </span>
            )}
          </div>

          {isJavaContentTab && javaFallbackProfile && (
            <button
              type="button"
              className="btn-accent"
              style={{ padding: '7px 13px', fontSize: 12 }}
              onClick={() => handleSwitchToProfile(javaFallbackProfile.id)}
            >
              <ArrowRightLeft size={13} /> Switch to {javaFallbackProfile.name}
            </button>
          )}
        </div>
      )}

      {routedProfileNotice && (
        <div
          className="glass-card"
          style={{
            padding: '11px 16px',
            borderColor: 'var(--border-glow)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap'
          }}
        >
          <span style={{ fontSize: 12.5, color: '#e2e8f0' }}>
            Installed <strong style={{ color: 'var(--accent-bright)' }}>{routedProfileNotice.title}</strong> into{' '}
            <strong>{routedProfileNotice.profileName}</strong>.
          </span>
          <button
            type="button"
            className="btn-accent"
            style={{ padding: '6px 12px', fontSize: 12 }}
            onClick={() => handleSwitchToProfile(routedProfileNotice.profileId)}
          >
            <ArrowRightLeft size={13} /> Switch &amp; Play Java Edition
          </button>
        </div>
      )}

      {mrpackProgress && (
        <div className="glass-card" style={{ padding: '12px 16px', borderColor: 'var(--border-glow)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 6 }}>
            <span style={{ color: 'var(--accent-bright)', fontWeight: 600 }}>{mrpackProgress.message}</span>
            <span className="font-mono">{mrpackProgress.percent || 0}%</span>
          </div>
          <div style={{ height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
            <div
              style={{
                width: `${mrpackProgress.percent || 0}%`,
                height: '100%',
                background: 'var(--accent-bright)',
                transition: 'width 0.2s ease'
              }}
            />
          </div>
        </div>
      )}

      {activeTab === 'resourcepack' && pvpStatus?.variants?.length > 0 && (
        <div
          className="glass-card"
          style={{
            padding: 16,
            borderColor: 'var(--border-glow)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 15, color: '#fff' }}>
              <Sparkles size={16} style={{ color: 'var(--accent-bright)' }} /> Official MINIA Custom PvP Resource Packs
            </div>
            <span className="badge badge-accent">Low Fire • Outlined Ores • Short Swords • Clear Glass</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
            {pvpStatus.variants.map((v) => {
              const unlocked = state?.market?.unlockedItems || [];
              const locked = v.id === 'minia-pvp-crimson' && !unlocked.includes(v.id);
              return (
                <div
                  key={v.id}
                  style={{
                    padding: 12,
                    borderRadius: 12,
                    background: 'rgba(8, 12, 20, 0.78)',
                    border: v.enabled ? '1px solid var(--accent-bright)' : '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 8
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: '#fff' }}>{v.name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>{v.description}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {locked ? (
                      <span className="badge" style={{ color: '#fbbf24' }}>Unlock in MINIA Market</span>
                    ) : v.installed ? (
                      <>
                        <button
                          type="button"
                          className={v.enabled ? 'btn-accent' : 'btn-secondary'}
                          style={{ flex: 1, justifyContent: 'center', padding: '6px 10px', fontSize: 12 }}
                          onClick={() => handleToggleMiniaPvp(v)}
                        >
                          {v.enabled ? 'Enabled in Game ✓' : 'Enable in Game'}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={installingPvpId === v.id}
                        className="btn-accent"
                        style={{ flex: 1, justifyContent: 'center', padding: '6px 10px', fontSize: 12 }}
                        onClick={() => handleInstallMiniaPvp(v)}
                      >
                        {installingPvpId === v.id ? 'Generating Pack...' : 'Install & Activate'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab !== 'installed' ? (
        <>
          {/* Search & Filters */}
          <div
            className="glass-card"
            style={{
              padding: 14,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap'
            }}
          >
            <div style={{ position: 'relative', flex: '1 1 240px' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)'
                }}
              />
              <input
                className="input-dark"
                style={{ paddingLeft: 36 }}
                placeholder={`Search Modrinth ${activeTab}s (e.g. Sodium, Iris, BSL, Faithful)...`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <select
              className="input-dark"
              style={{ width: 175 }}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {(activeTab === 'resourcepack'
                ? RP_CATEGORIES
                : activeTab === 'shader'
                  ? SHADER_CATEGORIES
                  : MOD_CATEGORIES
              ).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              className="input-dark"
              style={{ width: 155 }}
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="downloads">Most Downloaded</option>
              <option value="relevance">Relevance</option>
              <option value="newest">Recently Updated</option>
            </select>

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                fontSize: 12,
                color: '#cbd5e1',
                padding: '7px 11px',
                borderRadius: 10,
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid var(--border-subtle)',
                cursor: 'pointer'
              }}
            >
              <input
                type="checkbox"
                checked={filterByProfile}
                onChange={(e) => setFilterByProfile(e.target.checked)}
                style={{ accentColor: 'var(--accent)' }}
              />
              Match {effectiveTargetProfile?.version || '1.20.4'}
              {isJavaContentTab && effectiveTargetProfile && !isProfileRust(effectiveTargetProfile)
                ? ` • ${effectiveTargetProfile.loader}`
                : ''}
            </label>
          </div>

          {/* Results Grid */}
          {loading ? (
            <div className="glass-card" style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
              <Loader2 size={22} className="animate-spin" style={{ margin: '0 auto 10px', color: 'var(--accent-bright)' }} />
              Searching Modrinth...
            </div>
          ) : results.length === 0 ? (
            <div className="glass-card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
              <div>
                No {activeTab}s matched {filterByProfile && effectiveTargetProfile ? `Minecraft ${effectiveTargetProfile.version}` : 'your search'}.
              </div>
              {filterByProfile && (
                <button
                  type="button"
                  className="btn-accent"
                  onClick={() => {
                    setFilterByProfile(false);
                    setCategory('');
                  }}
                >
                  Show All Minecraft Versions &amp; Categories
                </button>
              )}
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-muted)', padding: '0 4px' }}>
                <span>
                  Showing <strong style={{ color: '#e2e8f0' }}>{results.length}</strong> of{' '}
                  <strong style={{ color: '#e2e8f0' }}>{totalHits.toLocaleString()}</strong> results
                </span>
                {filterByProfile && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ padding: '4px 10px', fontSize: 11.5 }}
                    onClick={() => setFilterByProfile(false)}
                  >
                    Show All Versions
                  </button>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 14 }}>
              {results.map((hit) => {
                const isInstalling = installingId === hit.project_id;
                const isDone = Boolean(installedIds[hit.project_id]);
                const showBanner = activeTab === 'shader' || activeTab === 'resourcepack';
                const bannerUrl = hit.featured_gallery || hit.gallery?.[0] || '';
                return (
                  <div
                    key={hit.project_id}
                    className="glass-card glass-card-interactive"
                    style={{
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column'
                    }}
                  >
                    {showBanner && (
                      <div
                        style={{
                          height: 112,
                          position: 'relative',
                          background: bannerUrl
                            ? `url("${bannerUrl}") center/cover no-repeat`
                            : 'linear-gradient(135deg, rgba(16,185,129,0.22), rgba(14,20,31,0.92))',
                          borderBottom: '1px solid var(--border-subtle)'
                        }}
                      >
                        <div
                          style={{
                            position: 'absolute',
                            inset: 0,
                            background: 'linear-gradient(180deg, transparent 25%, rgba(7,10,16,0.88) 100%)'
                          }}
                        />
                        {isDone && (
                          <span
                            className="badge badge-accent"
                            style={{ position: 'absolute', top: 10, right: 10 }}
                          >
                            <Check size={11} /> Installed
                          </span>
                        )}
                      </div>
                    )}

                    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 11, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <img
                          src={hit.icon_url || ''}
                          alt=""
                          style={{
                            width: 46,
                            height: 46,
                            borderRadius: 11,
                            objectFit: 'cover',
                            background: 'rgba(255,255,255,0.06)',
                            flexShrink: 0
                          }}
                        />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              fontWeight: 700,
                              fontSize: 15,
                              color: '#fff',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap'
                            }}
                          >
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
                          type="button"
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
                            <Download size={14} />{' '}
                            {activeTab === 'modpack'
                              ? 'Install Pack'
                              : routingToJava
                                ? 'Install to Java'
                                : 'Install'}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
                );
              })}
              </div>

              {results.length < totalHits && (
                <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 6 }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={loadingMore}
                    onClick={() => doSearch(results.length, true)}
                    style={{ padding: '10px 24px', fontSize: 13 }}
                  >
                    {loadingMore ? (
                      <>
                        <Loader2 size={14} className="animate-spin" /> Loading More...
                      </>
                    ) : (
                      `Load More (${(totalHits - results.length).toLocaleString()} remaining)`
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </>
      ) : (
        /* Installed Content Tab */
        <div className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div className="segmented">
              {[
                { id: 'mods', label: 'Mods (.jar / .hmod)' },
                { id: 'resourcepacks', label: 'Resource Packs' },
                { id: 'shaderpacks', label: 'Shaders' }
              ].map((s) => (
                <button
                  type="button"
                  key={s.id}
                  className={`segmented-btn ${installedSubdir === s.id ? 'active' : ''}`}
                  onClick={() => setInstalledSubdir(s.id)}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-secondary" onClick={handleImport}>
                <Upload size={14} /> Import File
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => window.maniaAPI.openContentFolder(activeProfile.id, installedSubdir)}
              >
                <FolderOpen size={14} /> Open Folder
              </button>
            </div>
          </div>

          {installedList.length === 0 ? (
            <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
              No files in <span className="font-mono">{installedSubdir}/</span> yet. Download from Modrinth or import{' '}
              <code>.jar</code>, <code>.hmod</code>, or <code>.zip</code> files!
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
                    borderRadius: 12,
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
                      type="button"
                      className="btn-secondary"
                      onClick={() => handleToggleItem(item.filename)}
                    >
                      <Power size={14} style={{ color: item.enabled ? 'var(--accent-bright)' : '#94a3b8' }} />
                      {item.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                    <button
                      type="button"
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
