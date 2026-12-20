import React, { useEffect, useState, useRef } from 'react';
import {
  Search,
  Download,
  Package,
  Boxes,
  Image as ImageIcon,
  Sun,
  Check,
  Trash2
} from 'lucide-react';
import { searchModrinthMobile, getModrinthProjectFile, triggerFileDownload } from '../core/mobileApi';
import { isNativeAndroid, downloadToDeviceNative } from '../core/nativeBridge';

const TABS = [
  { id: 'mod', label: 'Mods', icon: Package },
  { id: 'modpack', label: 'Modpacks', icon: Boxes },
  { id: 'resourcepack', label: 'Packs', icon: ImageIcon },
  { id: 'shader', label: 'Shaders', icon: Sun },
  { id: 'installed', label: 'Saved', icon: Check }
];

export default function MobileModsPage({
  state,
  activeProfile,
  onAddInstalledItem,
  onRemoveInstalledItem,
  notify
}) {
  const [tab, setTab] = useState('mod');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);
  const [matchVersion, setMatchVersion] = useState(true);
  const cacheRef = useRef(new Map());

  const isRust = activeProfile?.edition === 'rust' || activeProfile?.edition === 'native' || activeProfile?.loader === 'minia-rust';

  const runSearch = async (force = false) => {
    if (tab === 'installed') return;
    const mcVer = matchVersion ? activeProfile?.version : '';
    const loader = matchVersion && !isRust ? activeProfile?.loader : '';
    const key = `${tab}|${query.trim()}|${mcVer}|${loader}`;
    if (!force && cacheRef.current.has(key)) {
      setResults(cacheRef.current.get(key));
      return;
    }

    setLoading(true);
    try {
      const res = await searchModrinthMobile({
        query,
        projectType: tab,
        mcVersion: mcVer,
        loader,
        category: tab === 'mod' ? 'optimization' : '',
        limit: 18
      });
      const hits = res.hits || [];
      cacheRef.current.set(key, hits);
      setResults(hits);
    } catch (err) {
      notify(`Modrinth error: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSearch();
  }, [tab, matchVersion, activeProfile?.id]);

  const handleInstall = async (hit) => {
    setDownloadingId(hit.project_id);
    try {
      const file = await getModrinthProjectFile(hit.project_id, {
        mcVersion: matchVersion ? activeProfile?.version : '',
        loader: !isRust ? activeProfile?.loader : ''
      });
      const subdir =
        tab === 'shader' ? 'shaderpacks' : tab === 'resourcepack' ? 'resourcepacks' : tab === 'modpack' ? 'modpacks' : 'mods';

      if (isNativeAndroid()) {
        await downloadToDeviceNative({
          url: file.url,
          filename: file.filename,
          subdir,
          profileId: activeProfile?.id
        });
      } else {
        triggerFileDownload(file.url, file.filename);
      }

      onAddInstalledItem({
        id: hit.project_id,
        title: hit.title,
        type: tab,
        filename: file.filename,
        version: file.versionNumber,
        profileId: activeProfile.id
      });
      notify(`Saved ${file.filename} to ${subdir}/`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  const savedItems = state.installedItems || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ padding: '0 2px' }}>
        <div className="m-section-title">Content Browser</div>
        <div className="m-section-sub">Download verified Mods, Modpacks, Packs &amp; Shaders</div>
      </div>

      {/* 5 Clean Mobile Tabs */}
      <div className="m-segmented" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)' }}>
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              className={`m-segmented-btn ${active ? 'active' : ''}`}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '7px 3px', fontSize: 10.5, gap: 3 }}
              onClick={() => setTab(t.id)}
            >
              <Icon size={13} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab !== 'installed' ? (
        <>
          <div className="m-card" style={{ display: 'flex', flexDirection: 'column', gap: 9, padding: 12 }}>
            <div style={{ display: 'flex', gap: 7 }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
                <input
                  className="input-m"
                  style={{ paddingLeft: 32, paddingTop: 9, paddingBottom: 9 }}
                  placeholder={`Search ${tab}s...`}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && runSearch(true)}
                />
              </div>
              <button className="btn-m btn-m-accent" onClick={() => runSearch(true)}>Go</button>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 11.5, color: 'var(--muted)' }}>
              <input type="checkbox" checked={matchVersion} onChange={(e) => setMatchVersion(e.target.checked)} />
              <span>Match {activeProfile?.version} ({isRust ? 'MINIA Rust' : activeProfile?.loader})</span>
            </label>
          </div>

          {loading ? (
            <div className="m-card" style={{ textAlign: 'center', padding: 28, color: 'var(--muted)' }}>
              Searching Modrinth...
            </div>
          ) : results.length === 0 ? (
            <div className="m-card" style={{ textAlign: 'center', padding: 28, color: 'var(--muted)' }}>
              No results for {activeProfile?.version}. Uncheck &quot;Match&quot; to search all versions.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {results.map((hit) => {
                const busy = downloadingId === hit.project_id;
                return (
                  <div key={hit.project_id} className="m-card" style={{ display: 'flex', gap: 11, alignItems: 'center', padding: 12 }}>
                    <img
                      src={hit.icon_url || ''}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      style={{ width: 42, height: 42, borderRadius: 10, objectFit: 'cover', background: 'rgba(255,255,255,0.06)', flexShrink: 0 }}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: 14, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {hit.title}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {hit.description}
                      </div>
                      <div style={{ fontSize: 10.5, color: 'var(--accent-bright)', marginTop: 2, fontWeight: 600 }}>
                        {(hit.downloads || 0).toLocaleString()} downloads
                      </div>
                    </div>
                    <button
                      className="btn-m btn-m-accent"
                      style={{ padding: '7px 11px', fontSize: 11.5, flexShrink: 0 }}
                      disabled={busy}
                      onClick={() => handleInstall(hit)}
                    >
                      <Download size={13} /> {busy ? '...' : 'Get'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="m-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>Saved Content ({savedItems.length})</div>
          {savedItems.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', color: 'var(--muted)', fontSize: 12.5 }}>
              Downloaded mods, modpacks, resource packs, and shaders appear here.
            </div>
          ) : (
            savedItems.map((item) => (
              <div
                key={`${item.id}-${item.filename}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '9px 11px',
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border)'
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{item.title}</div>
                  <div className="font-mono" style={{ fontSize: 10.5, color: 'var(--muted)' }}>
                    {item.type} • {item.filename}
                  </div>
                </div>
                <button className="btn-m" style={{ padding: 6, color: '#fca5a5' }} onClick={() => onRemoveInstalledItem(item.id)}>
                  <Trash2 size={13} />
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
