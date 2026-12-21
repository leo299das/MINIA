import React, { useEffect, useState } from 'react';
import {
  Server,
  Globe,
  Camera,
  Terminal,
  Plus,
  RefreshCw,
  Trash2,
  Play,
  Archive,
  FolderOpen,
  AlertTriangle,
  ExternalLink
} from 'lucide-react';

function ScreenshotCard({ item, onOpen }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    window.maniaAPI.readFileDataUrl(item.path).then(setSrc).catch(() => {});
  }, [item.path]);

  return (
    <div
      className="glass-card glass-card-interactive"
      style={{ overflow: 'hidden', cursor: 'pointer' }}
      onClick={() => onOpen(src, item)}
    >
      <div style={{ height: 140, background: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {src ? (
          <img src={src} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <Camera size={24} style={{ color: 'var(--text-muted)' }} />
        )}
      </div>
      <div style={{ padding: '8px 10px' }}>
        <div className="font-mono" style={{ fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {item.name}
        </div>
      </div>
    </div>
  );
}

export default function ExtrasPage({
  state,
  activeProfile,
  logs,
  crashHints,
  onLaunch,
  onRefreshState,
  onClearLogs,
  notify
}) {
  const [tab, setTab] = useState('servers'); // servers | worlds | screenshots | console
  const [pings, setPings] = useState({});
  const [srvName, setSrvName] = useState('');
  const [srvAddr, setSrvAddr] = useState('');
  const [worlds, setWorlds] = useState([]);
  const [screenshots, setScreenshots] = useState([]);
  const [lightbox, setLightbox] = useState(null);
  const [logFilter, setLogFilter] = useState('');

  const pingAllServers = async (servers = state.servers) => {
    for (const srv of servers) {
      setPings((p) => ({ ...p, [srv.id]: { loading: true } }));
      const res = await window.maniaAPI.pingServer(srv.address, srv.port);
      setPings((p) => ({ ...p, [srv.id]: res }));
    }
  };

  const loadWorlds = async () => {
    if (!activeProfile) return;
    const w = await window.maniaAPI.listWorlds(activeProfile.id);
    setWorlds(w);
  };

  const loadScreenshots = async () => {
    if (!activeProfile) return;
    const s = await window.maniaAPI.listScreenshots(activeProfile.id);
    setScreenshots(s);
  };

  useEffect(() => {
    if (tab === 'servers') pingAllServers();
    if (tab === 'worlds') loadWorlds();
    if (tab === 'screenshots') loadScreenshots();
  }, [tab, activeProfile?.id]);

  const handleAddServer = async (e) => {
    e.preventDefault();
    try {
      const [host, portStr] = srvAddr.trim().split(':');
      await window.maniaAPI.addServer({
        name: srvName.trim() || host,
        address: host,
        port: Number(portStr) || 25565
      });
      const fresh = await window.maniaAPI.getState();
      onRefreshState(fresh);
      setSrvName('');
      setSrvAddr('');
      pingAllServers(fresh.servers);
      notify('Added server to radar.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteServer = async (id) => {
    await window.maniaAPI.deleteServer(id);
    const fresh = await window.maniaAPI.getState();
    onRefreshState(fresh);
  };

  const handleBackupWorld = async (worldName) => {
    try {
      const res = await window.maniaAPI.backupWorld(activeProfile.id, worldName);
      notify(`Backed up "${worldName}" -> ${res.filename}`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const filteredLogs = logFilter.trim()
    ? logs.filter((l) => l.toLowerCase().includes(logFilter.toLowerCase()))
    : logs;

  return (
    <div className="animate-page" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 className="page-title">Servers &amp; Tools</h2>
          <p className="page-subtitle">
            Server Radar with Direct Connect, World ZIP Backups, Screenshot Gallery &amp; Live Crash Analyzer.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {[
            { id: 'servers', label: 'Servers', icon: Server },
            { id: 'worlds', label: 'Worlds & Backups', icon: Globe },
            { id: 'screenshots', label: 'Screenshots', icon: Camera },
            { id: 'console', label: 'Console & Logs', icon: Terminal }
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                className={tab === t.id ? 'btn-accent' : 'btn-secondary'}
                onClick={() => setTab(t.id)}
              >
                <Icon size={14} /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* SERVERS TAB */}
      {tab === 'servers' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            className="glass-card"
            style={{
              padding: '14px 18px',
              borderColor: 'rgba(88, 101, 242, 0.42)',
              background: 'linear-gradient(125deg, rgba(15, 23, 42, 0.9), rgba(88, 101, 242, 0.14))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
              flexWrap: 'wrap'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <img
                src="./avelix-logo.webp"
                alt="Avelix Cloud"
                width={42}
                height={42}
                style={{
                  borderRadius: 10,
                  background: '#05080f',
                  border: '1px solid rgba(255,255,255,0.2)',
                  objectFit: 'contain',
                  padding: 3
                }}
              />
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontWeight: 800, fontSize: 15, color: '#fff' }}>Avelix Cloud</span>
                  <span className="badge" style={{ fontSize: 10, borderColor: 'rgba(88, 101, 242, 0.45)', color: '#c7d2fe' }}>
                    PAID HOSTING PARTNER
                  </span>
                </div>
                <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 2 }}>
                  Need your own 24/7 Minecraft server? Order reliable paid hosting directly on the Avelix Cloud Discord server.
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => window.maniaAPI.openExternalUrl('https://discord.gg/dyWkmE8rgM')}
              className="btn-accent"
              style={{ borderColor: 'rgba(88, 101, 242, 0.6)', background: 'rgba(88, 101, 242, 0.22)', color: '#e0e7ff' }}
            >
              <ExternalLink size={14} /> Join Avelix Cloud Discord
            </button>
          </div>

          <form onSubmit={handleAddServer} className="glass-card" style={{ padding: 14, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <input
              className="input-dark"
              style={{ flex: 1, minWidth: 160 }}
              placeholder="Server Name (e.g. My SMP)"
              value={srvName}
              onChange={(e) => setSrvName(e.target.value)}
            />
            <input
              className="input-dark font-mono"
              style={{ flex: 1.4, minWidth: 200 }}
              placeholder="Address (e.g. play.example.net or 127.0.0.1:25565)"
              value={srvAddr}
              onChange={(e) => setSrvAddr(e.target.value)}
              required
            />
            <button type="submit" className="btn-accent">
              <Plus size={14} /> Add Server
            </button>
            <button type="button" className="btn-secondary" onClick={() => pingAllServers()}>
              <RefreshCw size={14} /> Ping All
            </button>
          </form>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: 12 }}>
            {state.servers.map((srv) => {
              const status = pings[srv.id];
              const isPartner = Boolean(srv.partner || String(srv.address).toLowerCase() === 'play.minemc.sbs');
              return (
                <div
                  key={srv.id}
                  className="glass-card"
                  style={{
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    borderColor: isPartner ? 'var(--border-glow)' : undefined
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      {(isPartner || status?.favicon) && (
                        <img
                          src={status?.favicon || './minemc-logo.png'}
                          alt={srv.name}
                          width={34}
                          height={34}
                          style={{
                            borderRadius: 8,
                            background: 'rgba(6,10,18,0.75)',
                            border: '1px solid rgba(255,255,255,0.2)',
                            imageRendering: 'pixelated'
                          }}
                        />
                      )}
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                          <span style={{ fontWeight: 700, fontSize: 15 }}>{srv.name}</span>
                          {isPartner && <span className="badge badge-accent" style={{ fontSize: 10 }}>PARTNER</span>}
                        </div>
                        <div className="font-mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {srv.address}:{srv.port}
                        </div>
                      </div>
                    </div>
                    {status?.loading ? (
                      <span className="badge">Pinging...</span>
                    ) : status?.online ? (
                      <span className="badge badge-accent">{status.latency} ms</span>
                    ) : (
                      <span className="badge" style={{ color: '#f87171' }}>Offline</span>
                    )}
                  </div>

                  {status?.online && (
                    <div style={{ fontSize: 12, color: '#cbd5e1' }}>
                      <div>{status.motd || 'Minecraft Server'}</div>
                      <div style={{ color: 'var(--accent-bright)', marginTop: 3 }}>
                        Players: {status.playersOnline}/{status.playersMax} • {status.version}
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
                    <button
                      className="btn-accent"
                      style={{ flex: 1, justifyContent: 'center' }}
                      onClick={() => onLaunch(srv)}
                    >
                      <Play size={13} /> Direct Join
                    </button>
                    <button
                      className="btn-secondary"
                      style={{ color: '#fca5a5' }}
                      onClick={() => handleDeleteServer(srv.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* WORLDS TAB */}
      {tab === 'worlds' && (
        <div className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 700 }}>Saved Worlds ({activeProfile?.name})</span>
            <button
              className="btn-secondary"
              onClick={() => window.maniaAPI.openContentFolder(activeProfile.id, 'saves')}
            >
              <FolderOpen size={14} /> Open Saves Folder
            </button>
          </div>
          {worlds.length === 0 ? (
            <div style={{ padding: 34, textAlign: 'center', color: 'var(--text-muted)' }}>
              No singleplayer worlds found in this profile yet.
            </div>
          ) : (
            worlds.map((w) => (
              <div
                key={w.name}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid var(--border-subtle)'
                }}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>{w.name}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    {(w.sizeBytes / 1048576).toFixed(2)} MB • Updated {new Date(w.modifiedAt).toLocaleString()}
                  </div>
                </div>
                <button className="btn-accent" onClick={() => handleBackupWorld(w.name)}>
                  <Archive size={14} /> Backup ZIP
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* SCREENSHOTS TAB */}
      {tab === 'screenshots' && (
        <div className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 700 }}>Screenshots ({screenshots.length})</span>
            <button
              className="btn-secondary"
              onClick={() => window.maniaAPI.openContentFolder(activeProfile.id, 'screenshots')}
            >
              <FolderOpen size={14} /> Open Screenshots Folder
            </button>
          </div>
          {screenshots.length === 0 ? (
            <div style={{ padding: 34, textAlign: 'center', color: 'var(--text-muted)' }}>
              Press F2 in-game to capture screenshots — they will appear here automatically.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 12 }}>
              {screenshots.map((s) => (
                <ScreenshotCard key={s.name} item={s} onOpen={(src, item) => setLightbox({ src, item })} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* CONSOLE TAB */}
      {tab === 'console' && (
        <div className="glass-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <input
              className="input-dark"
              placeholder="Filter logs (e.g. FPS, Sodium, ERROR)..."
              value={logFilter}
              onChange={(e) => setLogFilter(e.target.value)}
            />
            <button className="btn-secondary" onClick={onClearLogs}>Clear</button>
          </div>

          {crashHints.length > 0 && (
            <div style={{ padding: 12, borderRadius: 10, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)' }}>
              {crashHints.map((h, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, fontSize: 12.5 }}>
                  <AlertTriangle size={15} style={{ color: '#fbbf24', flexShrink: 0 }} />
                  <div><strong>{h.title}:</strong> {h.detail}</div>
                </div>
              ))}
            </div>
          )}

          <div
            className="font-mono"
            style={{
              height: 360,
              overflowY: 'auto',
              padding: 12,
              borderRadius: 10,
              background: 'rgba(4,7,11,0.85)',
              fontSize: 11.5,
              lineHeight: 1.5,
              userSelect: 'text'
            }}
          >
            {filteredLogs.length === 0 ? (
              <span style={{ color: 'var(--text-muted)' }}>No game logs yet. Launch Minecraft to inspect live JVM output.</span>
            ) : (
              filteredLogs.map((l, idx) => <div key={idx}>{l}</div>)
            )}
          </div>
        </div>
      )}

      {/* Screenshot Lightbox */}
      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 75,
            background: 'rgba(0,0,0,0.85)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 30
          }}
        >
          <img
            src={lightbox.src}
            alt={lightbox.item.name}
            style={{ maxWidth: '90%', maxHeight: '85%', borderRadius: 12, boxShadow: '0 20px 60px rgba(0,0,0,0.8)' }}
          />
        </div>
      )}
    </div>
  );
}
