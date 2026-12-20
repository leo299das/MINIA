import React, { useEffect, useState } from 'react';
import {
  Cpu,
  Zap,
  Sparkles,
  Download,
  CheckCircle2,
  Eye,
  Crosshair,
  Sliders,
  ShieldCheck,
  Rocket
} from 'lucide-react';

export default function ClientFeaturesPage({
  state,
  activeProfile,
  onUpdateClientFeatures,
  onSelectProfile,
  notify
}) {
  const [nativeStatus, setNativeStatus] = useState(null);
  const [nativeProgress, setNativeProgress] = useState(null);
  const [installingTurbo, setInstallingTurbo] = useState(false);
  const [turboProgress, setTurboProgress] = useState(null);
  const [turboMods, setTurboMods] = useState([]);

  const cf = state.clientFeatures || {};

  useEffect(() => {
    window.maniaAPI.getHorizonStatus().then(setNativeStatus).catch(() => {});
    window.maniaAPI.getFpsConfig().then((cfg) => setTurboMods(cfg.fastClientMods || [])).catch(() => {});

    const unsubH = window.maniaAPI.onHorizonProgress((p) => setNativeProgress(p));
    const unsubF = window.maniaAPI.onFpsProgress((p) => setTurboProgress(p));
    return () => {
      unsubH?.();
      unsubF?.();
    };
  }, []);

  const toggle = (key) => onUpdateClientFeatures({ [key]: !cf[key] });
  const setVal = (key, value) => onUpdateClientFeatures({ [key]: value });

  const handleInstallNative = async () => {
    setNativeProgress({ stage: 'Installing & branding MINIA Rust Edition...', percent: 5 });
    try {
      const status = await window.maniaAPI.installHorizonRust();
      setNativeStatus(status);
      notify('MINIA Rust Edition installed and rebranded!', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setNativeProgress(null);
    }
  };

  const handleInstallTurboBundle = async () => {
    const isRust =
      activeProfile?.edition === 'rust' ||
      activeProfile?.loader === 'minia-rust' ||
      activeProfile?.loader === 'horizon';
    let targetProfile = activeProfile;
    if (isRust) {
      const javaProf = (state.profiles || []).find(
        (p) => p.edition !== 'rust' && p.loader !== 'minia-rust' && p.loader !== 'horizon' && p.loader !== 'vanilla'
      ) || (state.profiles || []).find((p) => p.edition !== 'rust' && p.loader !== 'minia-rust' && p.loader !== 'horizon');
      if (!javaProf) {
        notify('Create a Java Fabric profile in Versions first to install Java mods.', 'error');
        return;
      }
      await onSelectProfile(javaProf.id);
      targetProfile = javaProf;
      notify(`Switched to ${javaProf.name} to install Java Client Pack...`, 'info');
    }
    setInstallingTurbo(true);
    setTurboProgress({ current: 0, total: turboMods.length, message: 'Installing MINIA Client Pack...' });
    try {
      const res = await window.maniaAPI.installFastClientBundle(targetProfile.id);
      notify(
        `MINIA Client Pack installed on ${targetProfile.name} (${res.installed.length} mod files + Dark PvP UI)!`,
        'success'
      );
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setInstallingTurbo(false);
      setTurboProgress(null);
    }
  };

  const rustProfile = state.profiles.find(
    (p) => p.edition === 'rust' || p.loader === 'minia-rust' || p.loader === 'minia-native' || p.loader === 'horizon'
  );

  const TogglePill = ({ label, propKey, desc }) => {
    const active = Boolean(cf[propKey]);
    return (
      <button
        onClick={() => toggle(propKey)}
        className="glass-card"
        style={{
          padding: '10px 12px',
          textAlign: 'left',
          cursor: 'pointer',
          borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
          background: active
            ? 'color-mix(in srgb, var(--accent) 13%, rgba(12,17,25,0.85))'
            : 'rgba(12,17,25,0.65)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10
        }}
      >
        <div>
          <div style={{ fontSize: 13, fontWeight: 600, color: '#fff' }}>{label}</div>
          {desc && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{desc}</div>}
        </div>
        <span className={`badge ${active ? 'badge-accent' : ''}`} style={{ fontSize: 10, flexShrink: 0 }}>
          {active ? 'ON' : 'OFF'}
        </span>
      </button>
    );
  };

  return (
    <div className="animate-page" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div>
        <h2 className="page-title">MINIA Client &amp; HUD</h2>
        <p className="page-subtitle">
          Configure MINIA Rust Edition (26.3), MINIA Turbo QoL stack, graphics, fair-play PvP HUD widgets, and cosmetics.
        </p>
      </div>

      {/* Top Row: MINIA Rust Edition + MINIA Turbo Stack */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))', gap: 16 }}>
        <div className="glass-card" style={{ padding: 18, borderColor: 'var(--border-glow)', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15.5 }}>
              <Cpu size={17} style={{ color: 'var(--accent-bright)' }} /> MINIA Rust Edition (26.3)
            </div>
            <span className={`badge ${nativeStatus?.installed ? 'badge-accent' : ''}`}>
              {nativeStatus?.installed ? 'Installed' : 'Not Installed'}
            </span>
          </div>

          <p style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
            Native Vulkan/DX12 Rust runtime (`minia-rust.exe`) with built-in multi-draw GPU rendering, minimap &amp; dynamic lights. Note: Java <span className="font-mono">.jar</span> mods (Simple Voice Chat, Sodium, IAS) cannot execute inside the pre-compiled Rust binary — use Java Fabric for full modpacks.
          </p>

          {nativeProgress && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 4 }}>
                <span>{nativeProgress.stage}</span>
                <span className="font-mono">{nativeProgress.percent}%</span>
              </div>
              <div style={{ height: 5, borderRadius: 99, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                <div style={{ width: `${nativeProgress.percent}%`, height: '100%', background: 'var(--accent-bright)' }} />
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, marginTop: 'auto', flexWrap: 'wrap' }}>
            <button className="btn-accent" onClick={handleInstallNative} disabled={Boolean(nativeProgress)}>
              <Download size={14} /> {nativeStatus?.installed ? 'Update Rust Engine' : 'Install MINIA Rust'}
            </button>
            {rustProfile && activeProfile?.id !== rustProfile.id && (
              <button
                className="btn-secondary"
                onClick={() => {
                  onSelectProfile(rustProfile.id);
                  notify('Switched active profile to MINIA Rust Edition!', 'success');
                }}
              >
                Switch to Rust Profile
              </button>
            )}
          </div>
        </div>

        <div className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15.5 }}>
              <Rocket size={17} style={{ color: 'var(--accent-bright)' }} /> MINIA Full Client Modpack (Java)
            </div>
            <span className="badge badge-accent">HUD + Dark UI + PvP</span>
          </div>

          <p style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
            Installs the complete Java Fabric Client Pack: <strong>Simple Voice Chat</strong>, <strong>In-Game Account Switcher</strong>, <strong>Resourcify</strong> (download Resource Packs &amp; Shaders in-game), <strong>Sodium + Extra + Reese&apos;s + Dynamic FPS</strong>, BetterHUD, Armor HUD, ToggleSprint, Zoomify, Minimap + <strong>MINIA Dark UI &amp; PvP Pack</strong>.
          </p>

          {turboProgress && (
            <div style={{ fontSize: 12, color: 'var(--accent-bright)' }}>
              {turboProgress.message} ({turboProgress.current}/{turboProgress.total})
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto' }}>
            <button
              className="btn-accent"
              onClick={handleInstallTurboBundle}
              disabled={installingTurbo}
            >
              <Zap size={14} /> {installingTurbo ? 'Installing Pack & UI...' : 'Install Full Client Pack'}
            </button>
            <button
              className={cf.fastLaunch ? 'btn-accent' : 'btn-secondary'}
              onClick={() => toggle('fastLaunch')}
            >
              <CheckCircle2 size={14} /> Fast Launch: {cf.fastLaunch ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      </div>

      {/* Graphics & Rendering */}
      <div className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
          <Sliders size={16} style={{ color: 'var(--accent-bright)' }} /> MINIA Graphics &amp; Rendering
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 6 }}>
              <span>Dynamic Resolution Scale</span>
              <span className="font-mono" style={{ color: 'var(--accent-bright)' }}>{cf.resolutionScale || 100}%</span>
            </div>
            <input
              type="range"
              min={25}
              max={100}
              step={5}
              value={cf.resolutionScale || 100}
              onChange={(e) => setVal('resolutionScale', Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>

          <div>
            <label style={{ fontSize: 12.5, display: 'block', marginBottom: 5 }}>Graphics API (Native Engine)</label>
            <select
              className="input-dark"
              value={cf.graphicsApi || 'auto'}
              onChange={(e) => setVal('graphicsApi', e.target.value)}
            >
              <option value="auto" style={{ background: '#0e141d' }}>Auto (Recommended)</option>
              <option value="vulkan" style={{ background: '#0e141d' }}>Vulkan</option>
              <option value="dx12" style={{ background: '#0e141d' }}>DirectX 12</option>
              <option value="opengl" style={{ background: '#0e141d' }}>OpenGL ES</option>
            </select>
          </div>

          <div>
            <label style={{ fontSize: 12.5, display: 'block', marginBottom: 5 }}>Fixed Time of Day</label>
            <select
              className="input-dark"
              value={cf.fixedTime || 'off'}
              onChange={(e) => setVal('fixedTime', e.target.value)}
            >
              <option value="off" style={{ background: '#0e141d' }}>Vanilla Cycle</option>
              <option value="day" style={{ background: '#0e141d' }}>Always Day</option>
              <option value="sunset" style={{ background: '#0e141d' }}>Always Sunset</option>
              <option value="night" style={{ background: '#0e141d' }}>Always Night</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
          <TogglePill label="HDR Rendering" propKey="hdrEnabled" desc="Wide color gamut & bright sky" />
          <TogglePill label="Fullbright" propKey="fullbright" desc="Clear visibility in caves" />
          <TogglePill label="Dynamic Lights" propKey="dynamicLights" desc="Held torches & glowing items" />
          <TogglePill label="Hide Break Particles" propKey="hideBlockBreakParticles" desc="Cleaner mining & PvP view" />
        </div>
      </div>

      {/* PvP & HUD Widgets */}
      <div className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
            <Crosshair size={16} style={{ color: 'var(--accent-bright)' }} /> PvP &amp; HUD Overlay Widgets
          </div>
          <span className="badge badge-accent">
            <ShieldCheck size={12} /> Fair-Play Safe
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 9 }}>
          <TogglePill label="FPS Counter" propKey="hudFps" />
          <TogglePill label="Coordinates HUD" propKey="hudCoords" />
          <TogglePill label="Ping Display" propKey="hudPing" />
          <TogglePill label="CPS Counter" propKey="hudCps" />
          <TogglePill label="Keystrokes" propKey="hudKeystrokes" />
          <TogglePill label="Armor Status" propKey="hudArmor" />
          <TogglePill label="Potion Effects" propKey="hudPotions" />
          <TogglePill label="Reach Display" propKey="hudReach" />
          <TogglePill label="Custom Crosshair" propKey="customCrosshair" />
          <TogglePill label="Clear Water" propKey="clearWater" />
          <TogglePill label="Clear Lava" propKey="clearLava" />
        </div>
      </div>

      {/* Quality of Life Extras */}
      <div className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
          <Eye size={16} style={{ color: 'var(--accent-bright)' }} /> Quality of Life Features
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 9 }}>
          <TogglePill label="Quick Zoom (C)" propKey="quickZoom" />
          <TogglePill label="Corner Minimap" propKey="minimap" />
          <TogglePill label="World Waypoints" propKey="waypoints" />
          <TogglePill label="Better Chat" propKey="betterChat" desc="Timestamps & spam stack" />
          <TogglePill label="Mouse Tweaks" propKey="mouseTweaks" />
          <TogglePill label="Inventory Sort" propKey="inventorySort" />
          <TogglePill label="Auto-Reconnect" propKey="autoReconnect" />
          <TogglePill label="Show Own Name Tag" propKey="ownNameTag" />
        </div>
      </div>

      {/* Wardrobe & Cosmetics */}
      <div className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
            <Sparkles size={16} style={{ color: 'var(--accent-bright)' }} /> Cosmetics &amp; Wardrobe
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={cf.cosmeticsVisible !== false}
              onChange={() => toggle('cosmeticsVisible')}
            />
            Show Cosmetics
          </label>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12 }}>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>Hat</label>
            <select className="input-dark" value={cf.cosmeticHat || 'none'} onChange={(e) => setVal('cosmeticHat', e.target.value)}>
              <option value="none" style={{ background: '#0e141d' }}>None</option>
              <option value="crown" style={{ background: '#0e141d' }}>Emerald Crown</option>
              <option value="horns" style={{ background: '#0e141d' }}>Demon Horns</option>
              <option value="tophat" style={{ background: '#0e141d' }}>Top Hat</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>Cape / Back</label>
            <select className="input-dark" value={cf.cosmeticBack || 'emerald-cape'} onChange={(e) => setVal('cosmeticBack', e.target.value)}>
              <option value="none" style={{ background: '#0e141d' }}>None</option>
              <option value="emerald-cape" style={{ background: '#0e141d' }}>MINIA Emerald Cape</option>
              <option value="minemc-cape" style={{ background: '#0e141d' }}>MineMC Partner Cape</option>
              <option value="dragon-wings" style={{ background: '#0e141d' }}>Dragon Wings</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>Shoulder Pet</label>
            <select className="input-dark" value={cf.cosmeticPet || 'none'} onChange={(e) => setVal('cosmeticPet', e.target.value)}>
              <option value="none" style={{ background: '#0e141d' }}>None</option>
              <option value="mini-me" style={{ background: '#0e141d' }}>Mini-Me Companion</option>
              <option value="allay" style={{ background: '#0e141d' }}>Allay</option>
              <option value="parrot" style={{ background: '#0e141d' }}>Parrot</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>Aura</label>
            <select className="input-dark" value={cf.cosmeticAura || 'none'} onChange={(e) => setVal('cosmeticAura', e.target.value)}>
              <option value="none" style={{ background: '#0e141d' }}>None</option>
              <option value="emerald-spark" style={{ background: '#0e141d' }}>Emerald Spark</option>
              <option value="nether-flame" style={{ background: '#0e141d' }}>Nether Flame</option>
              <option value="ender-orbit" style={{ background: '#0e141d' }}>Ender Orbit</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
