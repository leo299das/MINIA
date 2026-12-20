import React, { useEffect, useState } from 'react';
import {
  Palette,
  Coffee,
  FolderOpen,
  Download,
  RefreshCw,
  Sparkles,
  Loader2
} from 'lucide-react';

const THEMES = [
  { id: 'overworld', name: 'Overworld Emerald', color: '#22c55e' },
  { id: 'nether', name: 'Nether Crimson', color: '#f97316' },
  { id: 'end', name: 'The End Amethyst', color: '#a855f7' },
  { id: 'deepdark', name: 'Deep Dark Sculk', color: '#06b6d4' }
];

const BACKGROUNDS = [
  { id: 'minemc-2.jpg', label: 'MineMC Center Hub' },
  { id: 'minemc-5.jpg', label: 'MineMC Panoramic' },
  { id: 'minemc-1.jpg', label: 'MineMC Garden' },
  { id: 'minemc-3.jpg', label: 'MineMC Aerial' },
  { id: 'minemc-4.jpg', label: 'MineMC Skyline' },
  { id: 'none', label: 'Solid Dark' }
];

export default function SettingsPage({ state, onUpdateSettings, notify }) {
  const [runtimes, setRuntimes] = useState([]);
  const [loadingJava, setLoadingJava] = useState(false);
  const [javaProgress, setJavaProgress] = useState(null);

  const scanJava = async () => {
    setLoadingJava(true);
    try {
      const list = await window.maniaAPI.detectJavaRuntimes();
      setRuntimes(list);
    } finally {
      setLoadingJava(false);
    }
  };

  useEffect(() => {
    scanJava();
    const unsub = window.maniaAPI.onJavaProgress((p) => setJavaProgress(p));
    return () => unsub?.();
  }, []);

  const handleInstallJava = async (major) => {
    setJavaProgress({ stage: `Starting Java ${major} download...`, percent: 5 });
    try {
      const res = await window.maniaAPI.installTemurinJava(major);
      setRuntimes(res.runtimes);
      notify(`Installed Eclipse Temurin Java ${major}!`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setJavaProgress(null);
    }
  };

  const handleBrowseJava = async () => {
    const info = await window.maniaAPI.pickJavaExecutable();
    if (info) {
      await onUpdateSettings({ defaultJavaPath: info.path });
      notify(`Default Java set to ${info.rawVersion}`, 'success');
      scanJava();
    } else {
      notify('Could not inspect selected executable.', 'error');
    }
  };

  const handlePickGameDir = async () => {
    const dir = await window.maniaAPI.pickDirectory();
    if (dir) {
      await onUpdateSettings({ gameDir: dir });
      notify(`Game directory updated to ${dir}`, 'success');
    }
  };

  return (
    <div className="animate-page" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div>
        <h2 className="page-title">Settings &amp; Java</h2>
        <p className="page-subtitle">
          Customize launcher wallpaper, accent theme, Java runtimes, and storage locations.
        </p>
      </div>

      {/* Background & Biome Theme */}
      <div className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
          <Palette size={17} style={{ color: 'var(--accent-bright)' }} /> Background Wallpaper &amp; Accent Color
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
          {BACKGROUNDS.map((bg) => {
            const active = (state.settings.backgroundImage || 'minemc-2.jpg') === bg.id;
            return (
              <button
                key={bg.id}
                onClick={() => onUpdateSettings({ backgroundImage: bg.id })}
                className="glass-card"
                style={{
                  overflow: 'hidden',
                  cursor: 'pointer',
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  textAlign: 'left',
                  padding: 0
                }}
              >
                <div
                  style={{
                    height: 68,
                    background: bg.id === 'none' ? '#0b1017' : `url("./backgrounds/${bg.id}") center/cover no-repeat`
                  }}
                />
                <div style={{ padding: '6px 9px', fontSize: 11.5, fontWeight: 600, color: active ? 'var(--accent-bright)' : '#e2e8f0' }}>
                  {bg.label}
                </div>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
          {THEMES.map((t) => {
            const active = state.settings.theme === t.id;
            return (
              <button
                key={t.id}
                onClick={() => onUpdateSettings({ theme: t.id })}
                className="glass-card glass-card-interactive"
                style={{
                  padding: '12px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  cursor: 'pointer',
                  borderColor: active ? t.color : 'var(--border-subtle)'
                }}
              >
                <span
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: 5,
                    background: t.color,
                    boxShadow: `0 0 12px ${t.color}`
                  }}
                />
                <span style={{ fontWeight: 600, fontSize: 13, color: '#fff' }}>{t.name}</span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', paddingTop: 4 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={state.settings.particlesEnabled}
              onChange={(e) => onUpdateSettings({ particlesEnabled: e.target.checked })}
            />
            <Sparkles size={14} style={{ color: 'var(--accent-bright)' }} /> Animated Ambient Particles
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={state.settings.animationsEnabled}
              onChange={(e) => onUpdateSettings({ animationsEnabled: e.target.checked })}
            />
            Smooth UI Transitions
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={state.settings.closeOnLaunch}
              onChange={(e) => onUpdateSettings({ closeOnLaunch: e.target.checked })}
            />
            Hide Launcher While Playing
          </label>
        </div>
      </div>

      {/* Java Runtimes */}
      <div className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
            <Coffee size={17} style={{ color: 'var(--accent-bright)' }} /> Java Runtimes (Auto-Matched per MC Version)
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn-secondary" onClick={scanJava}>
              <RefreshCw size={13} /> Rescan
            </button>
            <button className="btn-secondary" onClick={handleBrowseJava}>
              Browse java.exe
            </button>
            <button className="btn-accent" onClick={() => handleInstallJava(8)} title="Recommended for MC 1.8 - 1.16">
              <Download size={13} /> Install Java 8
            </button>
            <button className="btn-accent" onClick={() => handleInstallJava(21)} title="Recommended for MC 1.20.5 - 1.21">
              <Download size={13} /> Install Java 21
            </button>
            <button className="btn-accent" onClick={() => handleInstallJava(25)} title="Required for MC 26.3+ & MINIA Native">
              <Download size={13} /> Install Java 25
            </button>
          </div>
        </div>

        {javaProgress && (
          <div style={{ padding: 10, borderRadius: 10, background: 'rgba(255,255,255,0.04)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
              <span>{javaProgress.stage}</span>
              <span className="font-mono">{javaProgress.percent}%</span>
            </div>
            <div style={{ height: 6, borderRadius: 99, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
              <div style={{ width: `${javaProgress.percent}%`, height: '100%', background: 'var(--accent-bright)' }} />
            </div>
          </div>
        )}

        {loadingJava ? (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--text-muted)' }}>
            <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Scanning Java runtimes...
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
              <span style={{ color: 'var(--text-muted)' }}>
                Override Path: <span className="font-mono" style={{ color: '#fff' }}>{state.settings.defaultJavaPath || 'Auto-Detect Best Java'}</span>
              </span>
              {state.settings.defaultJavaPath && (
                <button
                  className="btn-secondary"
                  style={{ padding: '4px 10px', fontSize: 11.5 }}
                  onClick={() => onUpdateSettings({ defaultJavaPath: '' })}
                >
                  Reset to Auto
                </button>
              )}
            </div>

            {runtimes.map((rt) => (
              <div
                key={rt.path}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '9px 12px',
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.03)',
                  border: `1px solid ${state.settings.defaultJavaPath === rt.path ? 'var(--accent)' : 'var(--border-subtle)'}`
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                    Java {rt.major} ({rt.rawVersion}) {rt.is64Bit ? '64-Bit' : '32-Bit'}
                  </div>
                  <div className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {rt.path}
                  </div>
                </div>
                <button
                  className={state.settings.defaultJavaPath === rt.path ? 'btn-accent' : 'btn-secondary'}
                  style={{ padding: '5px 10px', fontSize: 12 }}
                  onClick={() => onUpdateSettings({ defaultJavaPath: rt.path })}
                >
                  {state.settings.defaultJavaPath === rt.path ? 'Selected' : 'Use Default'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Storage & Downloads */}
      <div className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
          <FolderOpen size={17} style={{ color: 'var(--accent-bright)' }} /> Game Data Directory
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <input className="input-dark font-mono" style={{ flex: 1 }} value={state.settings.gameDir} readOnly />
          <button className="btn-secondary" onClick={handlePickGameDir}>Change Folder</button>
          <button className="btn-secondary" onClick={() => window.maniaAPI.openPathInExplorer(state.settings.gameDir)}>
            Open Folder
          </button>
        </div>
      </div>
    </div>
  );
}
