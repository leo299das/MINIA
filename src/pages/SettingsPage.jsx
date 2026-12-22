import React, { useEffect, useState } from 'react';
import {
  Palette,
  Image,
  Upload,
  Trash2,
  Sliders,
  Sparkles,
  Cpu,
  Download,
  FolderOpen,
  RefreshCw,
  Check,
  RotateCcw,
  Loader2
} from 'lucide-react';

const SCENE_PRESETS = [
  {
    id: 'voxel-aurora',
    name: 'Voxel Aurora',
    desc: 'Animated stepped terrain + emerald mist',
    preview: 'linear-gradient(135deg, #052e22 0%, #07131e 55%, #0b3c49 100%)'
  },
  {
    id: 'cyber-grid',
    name: 'Cyber Horizon Grid',
    desc: '3D neon wireframe perspective floor',
    preview: 'linear-gradient(135deg, #0c1445 0%, #1c0f38 55%, #063455 100%)'
  },
  {
    id: 'nether-ember',
    name: 'Nether Ember',
    desc: 'Volcanic terrain & rising magma sparks',
    preview: 'linear-gradient(135deg, #3b0a0a 0%, #190709 55%, #662409 100%)'
  },
  {
    id: 'end-crystal',
    name: 'End Crystal Drift',
    desc: 'Amethyst ridges + orbiting void energy',
    preview: 'linear-gradient(135deg, #270b47 0%, #11071f 55%, #4d1246 100%)'
  },
  {
    id: 'sculk-pulse',
    name: 'Sculk Sonar Pulse',
    desc: 'Deep Dark sonar waves & cyan spores',
    preview: 'linear-gradient(135deg, #042230 0%, #040d14 55%, #073832 100%)'
  },
  {
    id: 'dark-obsidian',
    name: 'Minimal Obsidian',
    desc: 'Clean matte dark gaming surface',
    preview: 'linear-gradient(135deg, #0b0f17 0%, #06090f 100%)'
  }
];

const THEMES = [
  { id: 'overworld', name: 'Overworld Emerald', color: '#10b981', accentBg: 'rgba(16, 185, 129, 0.16)' },
  { id: 'nether', name: 'Crimson Nether', color: '#f97316', accentBg: 'rgba(249, 115, 22, 0.16)' },
  { id: 'end', name: 'End Amethyst', color: '#a855f7', accentBg: 'rgba(168, 85, 247, 0.16)' },
  { id: 'deepdark', name: 'Sculk Cyan', color: '#06b6d4', accentBg: 'rgba(6, 182, 212, 0.16)' }
];

export default function SettingsPage({ state, customBgDataUrl, onUpdateSettings, notify }) {
  const s = state.settings || {};
  const [runtimes, setRuntimes] = useState([]);
  const [detectingJava, setDetectingJava] = useState(false);
  const [installingMajor, setInstallingMajor] = useState(null);
  const [javaProgress, setJavaProgress] = useState(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateResult, setUpdateResult] = useState(null);

  const bgType = s.backgroundType || 'preset';
  const bgPreset = s.backgroundPreset || 'voxel-aurora';
  const bgBlur = s.backgroundBlur ?? 0;
  const bgOpacity = s.backgroundOpacity ?? 90;
  const customHex = s.accentColor || '';

  const scanJava = async () => {
    setDetectingJava(true);
    try {
      const list = await window.maniaAPI.detectJavaRuntimes();
      setRuntimes(list || []);
    } finally {
      setDetectingJava(false);
    }
  };

  useEffect(() => {
    scanJava();
    const unsub = window.maniaAPI.onJavaProgress((p) => setJavaProgress(p));
    return () => unsub?.();
  }, []);

  const handleInstallJava = async (major) => {
    setInstallingMajor(major);
    setJavaProgress({ stage: `Installing Temurin Java ${major}...`, percent: 5 });
    try {
      const res = await window.maniaAPI.installTemurinJava(major);
      setRuntimes(res.runtimes || []);
      await onUpdateSettings({ defaultJavaPath: res.installed.path });
      notify(`Installed Java ${major} and set as default!`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setInstallingMajor(null);
      setJavaProgress(null);
    }
  };

  const handlePickJava = async () => {
    try {
      const info = await window.maniaAPI.pickJavaExecutable();
      if (!info) return;
      await onUpdateSettings({ defaultJavaPath: info.path });
      await scanJava();
      notify(`Selected Java ${info.major || info.version}`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handlePickGameDir = async () => {
    const dir = await window.maniaAPI.pickDirectory();
    if (!dir) return;
    await onUpdateSettings({ gameDir: dir });
    notify(`Updated game data directory -> ${dir}`, 'success');
  };

  const handlePickCustomBg = async () => {
    try {
      const res = await window.maniaAPI.pickBackgroundImage();
      if (!res?.path) return;
      await onUpdateSettings({
        backgroundType: 'custom',
        customBackgroundPath: res.path,
        backgroundImage: 'none'
      });
      notify('Applied custom wallpaper!', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleClearCustomBg = async () => {
    await onUpdateSettings({
      backgroundType: 'preset',
      customBackgroundPath: '',
      backgroundImage: 'none'
    });
    notify('Restored animated scene backdrop.', 'info');
  };

  const currentThemeColor =
    customHex || (THEMES.find((t) => t.id === (s.theme || 'overworld'))?.color || '#10b981');

  return (
    <div className="animate-page" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h2 className="page-title">Themes, Scenes &amp; Settings</h2>
        <p className="page-subtitle">
          Customize your interactive animated background, custom wallpaper, accent colors, and Java runtime.
        </p>
      </div>

      {/* Customizable Animated Scenes & Wallpaper */}
      <div className="glass-card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 16 }}>
              <Image size={18} style={{ color: 'var(--accent-bright)' }} /> Interactive Background &amp; Wallpaper
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 3 }}>
              Pick a live animated Minecraft-themed scene, upload your own image, or switch to minimal obsidian.
            </div>
          </div>

          <div className="segmented">
            <button
              type="button"
              className={`segmented-btn ${bgType === 'preset' ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ backgroundType: 'preset', backgroundImage: 'none' })}
            >
              Live Scenes
            </button>
            <button
              type="button"
              className={`segmented-btn ${bgType === 'custom' ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ backgroundType: 'custom', backgroundImage: 'none' })}
            >
              Custom Image
            </button>
            <button
              type="button"
              className={`segmented-btn ${bgType === 'solid' ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ backgroundType: 'solid', backgroundImage: 'none' })}
            >
              Solid Dark
            </button>
          </div>
        </div>

        {bgType === 'preset' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12 }}>
            {SCENE_PRESETS.map((preset) => {
              const active = bgPreset === preset.id;
              return (
                <button
                  type="button"
                  key={preset.id}
                  onClick={() =>
                    onUpdateSettings({
                      backgroundType: 'preset',
                      backgroundPreset: preset.id,
                      backgroundImage: 'none'
                    })
                  }
                  style={{
                    textAlign: 'left',
                    padding: 0,
                    borderRadius: 14,
                    overflow: 'hidden',
                    border: active ? '2px solid var(--accent-bright)' : '1px solid var(--border-subtle)',
                    background: 'rgba(10, 14, 22, 0.88)',
                    cursor: 'pointer'
                  }}
                >
                  <div
                    style={{
                      height: 68,
                      position: 'relative',
                      background: preset.preview,
                      borderBottom: '1px solid rgba(255,255,255,0.08)'
                    }}
                  >
                    {active && (
                      <span
                        className="badge badge-accent"
                        style={{ position: 'absolute', top: 8, right: 8, padding: '2px 7px', fontSize: 10 }}
                      >
                        <Check size={10} /> Active
                      </span>
                    )}
                  </div>
                  <div style={{ padding: '9px 11px' }}>
                    <div style={{ fontWeight: 700, fontSize: 12.5, color: '#f8fafc' }}>{preset.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{preset.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {bgType === 'custom' && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              flexWrap: 'wrap',
              padding: 16,
              borderRadius: 14,
              background: 'rgba(255,255,255,0.03)',
              border: '1px dashed var(--border-strong)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                style={{
                  width: 118,
                  height: 68,
                  borderRadius: 10,
                  overflow: 'hidden',
                  border: '1px solid var(--border-subtle)',
                  background: '#080b11',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                {customBgDataUrl ? (
                  <img src={customBgDataUrl} alt="Custom wallpaper" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <Image size={22} style={{ color: 'var(--text-muted)' }} />
                )}
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5, color: '#f8fafc' }}>
                  {s.customBackgroundPath ? 'Custom Wallpaper Loaded' : 'No Custom Wallpaper Selected'}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>
                  Supports PNG, JPG, JPEG &amp; WEBP. Saved locally inside your MINIA data folder.
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button type="button" className="btn-accent" onClick={handlePickCustomBg}>
                <Upload size={14} /> Upload Image...
              </button>
              {s.customBackgroundPath && (
                <button type="button" className="btn-secondary" onClick={handleClearCustomBg}>
                  <Trash2 size={14} /> Clear
                </button>
              )}
            </div>
          </div>
        )}

        {bgType === 'solid' && (
          <div
            style={{
              padding: '14px 16px',
              borderRadius: 12,
              background: '#070a10',
              border: '1px solid var(--border-subtle)',
              fontSize: 12.5,
              color: '#94a3b8'
            }}
          >
            Minimal Obsidian Dark mode active for clean contrast and lowest GPU usage.
          </div>
        )}

        {bgType !== 'solid' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 16,
              paddingTop: 6
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                <span style={{ color: 'var(--text-muted)' }}>Backdrop Blur</span>
                <span className="font-mono" style={{ color: 'var(--accent-bright)', fontWeight: 700 }}>
                  {bgBlur}px
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={24}
                step={1}
                value={bgBlur}
                onChange={(e) => onUpdateSettings({ backgroundBlur: Number(e.target.value) })}
                style={{ width: '100%', accentColor: 'var(--accent)' }}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                <span style={{ color: 'var(--text-muted)' }}>Scene Brightness / Intensity</span>
                <span className="font-mono" style={{ color: 'var(--accent-bright)', fontWeight: 700 }}>
                  {bgOpacity}%
                </span>
              </div>
              <input
                type="range"
                min={15}
                max={100}
                step={5}
                value={bgOpacity}
                onChange={(e) => onUpdateSettings({ backgroundOpacity: Number(e.target.value) })}
                style={{ width: '100%', accentColor: 'var(--accent)' }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Theme & Custom Accent Color + Visual Toggles */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 16 }}>
        <div className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
              <Palette size={17} style={{ color: 'var(--accent-bright)' }} /> Accent Color
            </div>
            {customHex && (
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '4px 10px', fontSize: 11.5 }}
                onClick={() => onUpdateSettings({ accentColor: '' })}
              >
                <RotateCcw size={12} /> Reset Custom
              </button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {THEMES.map((t) => {
              const active = !customHex && (s.theme || 'overworld') === t.id;
              return (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => onUpdateSettings({ theme: t.id, accentColor: '' })}
                  className="btn-secondary"
                  style={{
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderColor: active ? t.color : undefined,
                    background: active ? t.accentBg : undefined
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 999,
                        background: t.color,
                        boxShadow: `0 0 10px ${t.color}`
                      }}
                    />
                    <span style={{ fontSize: 12.5 }}>{t.name}</span>
                  </span>
                  {active && <Check size={13} style={{ color: t.color }} />}
                </button>
              );
            })}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '10px 12px',
              borderRadius: 12,
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--border-subtle)'
            }}
          >
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: '#f8fafc' }}>Custom Accent Hex</div>
              <div className="font-mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                {currentThemeColor.toUpperCase()}
              </div>
            </div>
            <input
              type="color"
              value={currentThemeColor}
              onChange={(e) => onUpdateSettings({ accentColor: e.target.value })}
              style={{
                width: 42,
                height: 30,
                border: '1px solid var(--border-strong)',
                borderRadius: 8,
                background: 'transparent',
                cursor: 'pointer',
                padding: 2
              }}
              title="Pick any custom accent color"
            />
          </div>
        </div>

        <div className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
            <Sliders size={17} style={{ color: 'var(--accent-bright)' }} /> Launcher Behavior
          </div>

          {[
            {
              key: 'backgroundMotion',
              title: 'Live Animated Backdrop',
              desc: 'Smooth terrain wave, voxel sparks, and mouse parallax',
              defaultTrue: true
            },
            {
              key: 'animationsEnabled',
              title: 'UI Hover & Page Motion',
              desc: 'Smooth button sweeps and card hover transitions',
              defaultTrue: true
            },
            {
              key: 'closeOnLaunch',
              title: 'Minimize While Playing',
              desc: 'Hide launcher window once Minecraft starts to free RAM',
              defaultTrue: false
            }
          ].map((item) => {
            const checked = item.defaultTrue ? s[item.key] !== false : Boolean(s[item.key]);
            return (
              <label
                key={item.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border-subtle)',
                  cursor: 'pointer'
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{item.title}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{item.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onUpdateSettings({ [item.key]: !checked })}
                  style={{ width: 17, height: 17, accentColor: 'var(--accent)' }}
                />
              </label>
            );
          })}
        </div>
      </div>

      {/* Java Runtimes & Storage */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 16 }}>
        <div className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
              <Cpu size={17} style={{ color: 'var(--accent-bright)' }} /> Java Runtimes
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn-secondary" style={{ padding: '5px 10px', fontSize: 12 }} onClick={scanJava}>
                <RefreshCw size={12} className={detectingJava ? 'animate-spin' : ''} /> Scan
              </button>
              <button type="button" className="btn-secondary" style={{ padding: '5px 10px', fontSize: 12 }} onClick={handlePickJava}>
                Browse...
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {[8, 21, 25].map((major) => (
              <button
                type="button"
                key={major}
                disabled={installingMajor !== null}
                className="btn-secondary"
                style={{ fontSize: 12, padding: '7px 11px' }}
                onClick={() => handleInstallJava(major)}
              >
                {installingMajor === major ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                Install Temurin Java {major}
              </button>
            ))}
          </div>

          {javaProgress && (
            <div style={{ fontSize: 12, color: 'var(--accent-bright)' }}>
              {javaProgress.stage} ({javaProgress.percent || 0}%)
            </div>
          )}

          <select
            className="input-dark"
            value={s.defaultJavaPath || ''}
            onChange={(e) => onUpdateSettings({ defaultJavaPath: e.target.value })}
          >
            <option value="">Auto-detect best Java for Minecraft version</option>
            {runtimes.map((r) => (
              <option key={r.path} value={r.path}>
                Java {r.major || r.version} — {r.path}
              </option>
            ))}
          </select>
        </div>

        <div className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
            <Sparkles size={17} style={{ color: 'var(--accent-bright)' }} /> Game Data Directory
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Shared assets, installed mods, worlds, custom backdrops, and Minecraft instances are stored here.
          </div>
          <input className="input-dark font-mono" value={s.gameDir || ''} readOnly style={{ fontSize: 12 }} />
          <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
            <button type="button" className="btn-secondary" onClick={handlePickGameDir}>
              Change Folder...
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => window.maniaAPI.openPathInExplorer(s.gameDir)}
            >
              <FolderOpen size={14} /> Open Folder
            </button>
          </div>
        </div>
      </div>

      {/* Creator & Platform Credit */}
      <div
        className="glass-card"
        style={{
          padding: '16px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          borderColor: 'rgba(251, 191, 36, 0.35)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img
            src="./minex-avatar.webp"
            alt="MINE X aka DARAKSHAAN"
            width={44}
            height={44}
            style={{ borderRadius: 12, objectFit: 'cover', border: '2px solid rgba(251, 191, 36, 0.65)' }}
          />
          <div>
            <div style={{ fontWeight: 800, fontSize: 14.5, color: '#fff' }}>
              Made by MINE X <span style={{ color: '#fde68a' }}>aka DARAKSHAAN</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              MINIA Launcher v1.0.0 • Official Partner Server: play.minemc.sbs
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '7px 12px', fontSize: 12 }}
            disabled={checkingUpdate}
            onClick={async () => {
              setCheckingUpdate(true);
              try {
                const res = await window.maniaAPI.checkLauncherUpdate();
                setUpdateResult(res);
                notify(
                  res.updateAvailable
                    ? `MINIA Launcher v${res.latestVersion} is ready to install!`
                    : `MINIA Launcher v${res.currentVersion} is up to date!`,
                  res.updateAvailable ? 'success' : 'info'
                );
              } catch (err) {
                notify(err.message, 'error');
              } finally {
                setCheckingUpdate(false);
              }
            }}
          >
            {checkingUpdate ? 'Checking...' : 'Check for Updates'}
          </button>
          {updateResult?.updateAvailable && (
            <button
              type="button"
              className="btn-accent"
              style={{ padding: '7px 12px', fontSize: 12 }}
              onClick={() => window.maniaAPI.installLauncherUpdate().catch((e) => notify(e.message, 'error'))}
            >
              Update to v{updateResult.latestVersion}
            </button>
          )}
          <span className="badge" style={{ borderColor: 'rgba(56, 189, 248, 0.5)', color: '#7dd3fc' }}>
            Windows 10 / 11 Only
          </span>
        </div>
      </div>
    </div>
  );
}
