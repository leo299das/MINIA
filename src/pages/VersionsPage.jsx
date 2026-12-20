import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Plus,
  RefreshCw,
  Trash2,
  Check,
  Layers,
  Loader2,
  SlidersHorizontal
} from 'lucide-react';
import VoxelBlock from '../components/VoxelBlock';

const BLOCK_ICONS = ['emerald', 'diamond', 'grass', 'nether', 'ender'];

export default function VersionsPage({
  state,
  activeProfile,
  onSelectProfile,
  onUpsertProfile,
  onDeleteProfile,
  notify
}) {
  const [manifest, setManifest] = useState(null);
  const [loadingManifest, setLoadingManifest] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('release');

  const [newProfileOpen, setNewProfileOpen] = useState(false);
  const [draftEdition, setDraftEdition] = useState('java');
  const [draftName, setDraftName] = useState('');
  const [draftVersion, setDraftVersion] = useState('26.4');
  const [draftLoader, setDraftLoader] = useState('fabric');
  const [draftIcon, setDraftIcon] = useState('emerald');

  const [editWidth, setEditWidth] = useState(activeProfile?.width || 1280);
  const [editHeight, setEditHeight] = useState(activeProfile?.height || 720);
  const [editFullscreen, setEditFullscreen] = useState(Boolean(activeProfile?.fullscreen));
  const [editJvmArgs, setEditJvmArgs] = useState(activeProfile?.customJvmArgs || '');

  useEffect(() => {
    setEditWidth(activeProfile?.width || 1280);
    setEditHeight(activeProfile?.height || 720);
    setEditFullscreen(Boolean(activeProfile?.fullscreen));
    setEditJvmArgs(activeProfile?.customJvmArgs || '');
  }, [activeProfile?.id]);

  const loadManifest = async (force = false) => {
    setLoadingManifest(true);
    try {
      const m = await window.maniaAPI.getVersionManifest(force);
      setManifest(m);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoadingManifest(false);
    }
  };

  useEffect(() => {
    loadManifest(false);
  }, []);

  const filteredVersions = useMemo(() => {
    const list = manifest?.versions || [];
    const q = search.trim().toLowerCase();
    return list
      .filter((v) => {
        if (typeFilter === 'release' && v.type !== 'release') return false;
        if (typeFilter === 'snapshot' && v.type !== 'snapshot') return false;
        if (typeFilter === 'historical' && v.type !== 'old_alpha' && v.type !== 'old_beta') return false;
        if (q && !v.id.toLowerCase().includes(q)) return false;
        return true;
      })
      .slice(0, 120);
  }, [manifest, search, typeFilter]);

  const handleUseVersionOnActive = async (versionId) => {
    await onUpsertProfile({
      ...activeProfile,
      version: versionId,
      loaderVersion: ''
    });
    notify(`Profile "${activeProfile.name}" updated to Minecraft ${versionId}`, 'success');
  };

  const handleCreateProfile = async (e) => {
    e.preventDefault();
    try {
      const isRust = draftEdition === 'rust';
      await onUpsertProfile({
        name: draftName.trim() || (isRust ? 'MINIA Rust Edition (26.3)' : `Minecraft ${draftVersion} (${draftLoader})`),
        edition: draftEdition,
        version: isRust ? '26.3' : draftVersion,
        loader: isRust ? 'minia-rust' : draftLoader,
        icon: draftIcon
      });
      setNewProfileOpen(false);
      setDraftName('');
      notify(`Created ${isRust ? 'MINIA Rust Edition' : 'Java Edition'} profile!`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleSaveProfileTweaks = async () => {
    await onUpsertProfile({
      ...activeProfile,
      width: Number(editWidth) || 1280,
      height: Number(editHeight) || 720,
      fullscreen: editFullscreen,
      customJvmArgs: editJvmArgs
    });
    notify('Saved profile resolution & JVM arguments.', 'success');
  };

  return (
    <div className="animate-page" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 className="page-title">Versions &amp; Profiles</h2>
          <p className="page-subtitle">
            Choose any Minecraft version ({manifest?.versions?.length || '900+'} official releases &amp; snapshots) or create isolated instances.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn-secondary" onClick={() => loadManifest(true)}>
            <RefreshCw size={14} /> Refresh List
          </button>
          <button
            className="btn-accent"
            onClick={() => {
              setDraftVersion(activeProfile?.version || '26.4');
              setNewProfileOpen(!newProfileOpen);
            }}
          >
            <Plus size={15} /> New Profile
          </button>
        </div>
      </div>

      {newProfileOpen && (
        <form
          onSubmit={handleCreateProfile}
          className="glass-card animate-page"
          style={{ padding: 18, borderColor: 'var(--border-glow)', display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div style={{ fontWeight: 700, fontSize: 15 }}>Create Isolated Instance Profile</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
            <div>
              <label style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Engine</label>
              <select
                className="input-dark"
                value={draftEdition}
                onChange={(e) => {
                  const ed = e.target.value;
                  setDraftEdition(ed);
                  if (ed === 'rust') {
                    setDraftVersion('26.3');
                    setDraftLoader('minia-rust');
                  } else {
                    setDraftLoader('fabric');
                  }
                }}
              >
                <option value="java" style={{ background: '#0e141d' }}>Java Edition</option>
                <option value="rust" style={{ background: '#0e141d' }}>MINIA Rust Edition (26.3)</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Profile Name</label>
              <input
                className="input-dark"
                placeholder="e.g. Survival 1.20.4"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
              />
            </div>
            <div>
              <label style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Minecraft Version</label>
              <input
                className="input-dark font-mono"
                value={draftEdition === 'rust' ? '26.3' : draftVersion}
                onChange={(e) => setDraftVersion(e.target.value)}
                disabled={draftEdition === 'rust'}
                placeholder="e.g. 26.4, 1.20.4, 1.11.2"
                required
              />
            </div>
            <div>
              <label style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Loader</label>
              <select
                className="input-dark"
                value={draftEdition === 'rust' ? 'minia-rust' : draftLoader}
                disabled={draftEdition === 'rust'}
                onChange={(e) => setDraftLoader(e.target.value)}
              >
                {draftEdition === 'rust' ? (
                  <option value="minia-rust" style={{ background: '#0e141d' }}>MINIA Rust (.hmod)</option>
                ) : (
                  <>
                    <option value="fabric" style={{ background: '#0e141d' }}>Fabric (Best for FPS)</option>
                    <option value="quilt" style={{ background: '#0e141d' }}>Quilt</option>
                    <option value="vanilla" style={{ background: '#0e141d' }}>Vanilla</option>
                  </>
                )}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Block Icon</label>
              <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                {BLOCK_ICONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setDraftIcon(ic)}
                    style={{
                      padding: 4,
                      borderRadius: 8,
                      border: draftIcon === ic ? '2px solid var(--accent-bright)' : '1px solid var(--border-subtle)',
                      background: 'rgba(255,255,255,0.04)',
                      cursor: 'pointer'
                    }}
                  >
                    <VoxelBlock variant={ic} size={24} />
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn-secondary" onClick={() => setNewProfileOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-accent">
              Create Profile
            </button>
          </div>
        </form>
      )}

      {/* Existing Profiles Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
        {state.profiles.map((prof) => {
          const isActive = prof.id === activeProfile?.id;
          const isRust = prof.edition === 'rust' || prof.loader === 'minia-rust' || prof.loader === 'minia-native' || prof.loader === 'horizon';
          return (
            <div
              key={prof.id}
              onClick={() => onSelectProfile(prof.id)}
              className="glass-card glass-card-interactive"
              style={{
                padding: 14,
                cursor: 'pointer',
                borderColor: isActive ? 'var(--accent)' : 'var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                gap: 12
              }}
            >
              <VoxelBlock variant={prof.icon || 'emerald'} size={40} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 14, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {prof.name}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  <span className="font-mono" style={{ color: 'var(--accent-bright)' }}>{prof.version}</span> •{' '}
                  {isRust ? 'MINIA Rust' : `Java • ${prof.loader}`}
                </div>
              </div>
              {state.profiles.length > 1 && (
                <button
                  className="win-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteProfile(prof.id);
                  }}
                  title="Delete profile"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Active Profile Resolution Tweaks */}
      <div className="glass-card" style={{ padding: 16, display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, width: '100%', fontWeight: 700, fontSize: 14 }}>
          <SlidersHorizontal size={15} style={{ color: 'var(--accent-bright)' }} />
          Active Profile Settings ({activeProfile?.name})
        </div>
        <div style={{ width: 100 }}>
          <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>Width</label>
          <input className="input-dark font-mono" type="number" value={editWidth} onChange={(e) => setEditWidth(e.target.value)} />
        </div>
        <div style={{ width: 100 }}>
          <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>Height</label>
          <input className="input-dark font-mono" type="number" value={editHeight} onChange={(e) => setEditHeight(e.target.value)} />
        </div>
        <div style={{ flex: 1, minWidth: 200 }}>
          <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>Custom JVM Args (optional)</label>
          <input
            className="input-dark font-mono"
            placeholder="-Dminecraft.api.env=prod"
            value={editJvmArgs}
            onChange={(e) => setEditJvmArgs(e.target.value)}
          />
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, paddingBottom: 10, cursor: 'pointer' }}>
          <input type="checkbox" checked={editFullscreen} onChange={(e) => setEditFullscreen(e.target.checked)} />
          Fullscreen
        </label>
        <button className="btn-accent" onClick={handleSaveProfileTweaks}>
          Save Profile
        </button>
      </div>

      {/* Version Explorer */}
      <div className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
            <Layers size={16} style={{ color: 'var(--accent-bright)' }} />
            Mojang Version Explorer
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative', width: 220 }}>
              <Search
                size={14}
                style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
              />
              <input
                className="input-dark"
                style={{ paddingLeft: 32, paddingTop: 7, paddingBottom: 7 }}
                placeholder="Search 26.4, 1.20, 1.11..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {[
              { id: 'release', label: 'Releases' },
              { id: 'snapshot', label: 'Snapshots' },
              { id: 'historical', label: 'Alpha / Beta' },
              { id: 'all', label: 'All' }
            ].map((t) => (
              <button
                key={t.id}
                className={typeFilter === t.id ? 'btn-accent' : 'btn-secondary'}
                style={{ padding: '7px 11px', fontSize: 12 }}
                onClick={() => setTypeFilter(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {loadingManifest ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 40, gap: 10 }}>
            <Loader2 size={20} style={{ color: 'var(--accent-bright)' }} />
            <span>Loading versions...</span>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', gap: 10, maxHeight: 360, overflowY: 'auto', paddingRight: 4 }}>
            {filteredVersions.map((ver) => {
              const isSelected = activeProfile?.version === ver.id;
              return (
                <div
                  key={ver.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: isSelected
                      ? 'color-mix(in srgb, var(--accent) 16%, rgba(255,255,255,0.04))'
                      : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${isSelected ? 'var(--accent)' : 'var(--border-subtle)'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className="font-mono" style={{ fontWeight: 700, fontSize: 13.5, color: '#fff' }}>
                      {ver.id}
                    </span>
                    <span className="badge" style={{ fontSize: 10 }}>{ver.type}</span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {new Date(ver.releaseTime).toLocaleDateString()}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      className={isSelected ? 'btn-accent' : 'btn-secondary'}
                      style={{ flex: 1, justifyContent: 'center', padding: '5px 8px', fontSize: 11.5 }}
                      onClick={() => handleUseVersionOnActive(ver.id)}
                    >
                      {isSelected ? <><Check size={12} /> Selected</> : 'Use Version'}
                    </button>
                    <button
                      className="btn-secondary"
                      style={{ padding: '5px 8px', fontSize: 11.5 }}
                      title="Create new profile with this version"
                      onClick={() => {
                        setDraftEdition('java');
                        setDraftVersion(ver.id);
                        setDraftName(`Minecraft ${ver.id}`);
                        setNewProfileOpen(true);
                      }}
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
