import React, { useEffect, useState } from 'react';
import {
  Play,
  Square,
  Zap,
  Package,
  Layers,
  Terminal,
  Cpu,
  HardDrive,
  ChevronRight,
  CheckCircle2,
  Server,
  Copy,
  RefreshCw,
  Sliders
} from 'lucide-react';
import SkinAvatar from '../components/SkinAvatar';

const QUICK_VERSIONS = ['26.4', '1.21.4', '1.20.4', '1.16.5', '1.12.2', '1.11.2', '1.8.9'];

export default function HomePage({
  state,
  activeProfile,
  activeAccount,
  gameState,
  onLaunch,
  onKillGame,
  onOpenConsole,
  onNavigate,
  onUpsertProfile,
  onSelectProfile,
  notify
}) {
  const [fpsStatus, setFpsStatus] = useState(null);
  const [quickVersionOpen, setQuickVersionOpen] = useState(false);
  const [partnerPing, setPartnerPing] = useState(null);

  const partnerServer =
    state.servers.find((s) => s.partner || String(s.address).toLowerCase() === 'play.minemc.sbs') || {
      id: 'srv-partner-minemc',
      name: 'MineMC Network',
      address: 'play.minemc.sbs',
      port: 25565,
      partner: true
    };

  const refreshPartnerPing = () => {
    setPartnerPing({ loading: true });
    window.maniaAPI
      .pingServer(partnerServer.address, partnerServer.port || 25565)
      .then(setPartnerPing)
      .catch(() => setPartnerPing({ online: false }));
  };

  useEffect(() => {
    if (!activeProfile) return;
    window.maniaAPI.getOptimizationStatus(activeProfile.id).then(setFpsStatus).catch(() => {});
  }, [activeProfile]);

  useEffect(() => {
    refreshPartnerPing();
  }, [partnerServer.address]);

  const handleQuickVersionChange = async (version) => {
    setQuickVersionOpen(false);
    try {
      await onUpsertProfile({
        ...activeProfile,
        version,
        loaderVersion: ''
      });
      notify(`Switched "${activeProfile.name}" to Minecraft ${version}`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleQuickLoaderChange = async (loader) => {
    try {
      await onUpsertProfile({
        ...activeProfile,
        loader,
        loaderVersion: ''
      });
      notify(`Loader set to ${loader.toUpperCase()}`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const copyPartnerIp = () => {
    navigator.clipboard?.writeText(partnerServer.address);
    notify(`Copied server IP: ${partnerServer.address}`, 'success');
  };

  const boostScore = (() => {
    let score = 20;
    if (activeProfile?.edition === 'native' || activeProfile?.edition === 'rust') return 100;
    if (activeProfile?.loader === 'fabric' || activeProfile?.loader === 'quilt') score += 20;
    if (activeProfile?.jvmPreset === 'mania-ultra' || activeProfile?.jvmPreset === 'zgc-lowlatency') score += 20;
    if (fpsStatus?.optionsOptimized) score += 20;
    if ((fpsStatus?.detectedBoostMods?.length || 0) >= 2) score += 20;
    else if ((fpsStatus?.detectedBoostMods?.length || 0) >= 1) score += 10;
    return Math.min(100, score);
  })();

  const isRunning = gameState?.running;
  const isRust =
    activeProfile?.edition === 'rust' ||
    activeProfile?.edition === 'native' ||
    activeProfile?.loader === 'minia-rust' ||
    activeProfile?.loader === 'minia-native' ||
    activeProfile?.loader === 'horizon';

  const switchEdition = async (targetEdition) => {
    const match = state.profiles.find((p) => {
      const pRust =
        p.edition === 'rust' ||
        p.edition === 'native' ||
        p.loader === 'minia-rust' ||
        p.loader === 'minia-native' ||
        p.loader === 'horizon';
      return targetEdition === 'rust' ? pRust : !pRust;
    });
    if (match) {
      await onSelectProfile(match.id);
      notify(`Switched to ${targetEdition === 'rust' ? 'MINIA Rust Edition' : 'Java Edition'}`, 'info');
    }
  };

  return (
    <div className="animate-page" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Hero Launch Stage */}
      <div
        className="glass-card"
        style={{
          padding: '28px 30px',
          background: 'rgba(13, 17, 24, 0.72)',
          borderColor: 'rgba(255, 255, 255, 0.1)'
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 24,
            flexWrap: 'wrap'
          }}
        >
          <div style={{ flex: 1, minWidth: 300 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
              <div className="segmented">
                <button
                  className={`segmented-btn ${!isRust ? 'active' : ''}`}
                  onClick={() => switchEdition('java')}
                >
                  Java Edition
                </button>
                <button
                  className={`segmented-btn ${isRust ? 'active' : ''}`}
                  onClick={() => switchEdition('rust')}
                >
                  Rust Edition
                </button>
              </div>

              <span className="badge font-mono">
                {isRust ? 'Rust Vulkan 26.3' : `${(activeProfile?.loader || 'fabric').toUpperCase()} ${activeProfile?.version}`}
              </span>
              {activeProfile?.fpsOptimized && (
                <span className="badge badge-accent">
                  <Zap size={11} /> FPS Optimized
                </span>
              )}
            </div>

            <h1 style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-0.025em', color: '#fff', marginBottom: 6 }}>
              {activeProfile?.name || 'MINIA Java FPS'}
            </h1>

            <p style={{ fontSize: 13.5, color: '#cbd5e1', maxWidth: 500, lineHeight: 1.55 }}>
              {isRust
                ? 'Native Rust Vulkan/DX12 engine rebranded for MINIA with built-in dynamic lights, minimap, and HUD overlays.'
                : 'High-FPS Java Edition engine supporting every version from 1.11.2 & 1.20.4 up to 26.4 with Modrinth mods & modpacks.'}
            </p>

            {/* Primary Launch Controls */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 22, flexWrap: 'wrap' }}>
              {!isRunning ? (
                <button className="btn-mc-play" onClick={() => onLaunch()}>
                  <Play size={17} fill="#031509" />
                  <span>Launch Game</span>
                </button>
              ) : (
                <>
                  <button
                    className="btn-mc-play"
                    onClick={onOpenConsole}
                    style={{ background: 'linear-gradient(135deg, #38bdf8, #0284c7)', color: '#04121e' }}
                  >
                    <Terminal size={17} />
                    <span>Open Console</span>
                  </button>
                  <button
                    className="btn-secondary"
                    onClick={onKillGame}
                    style={{ borderColor: 'rgba(239,68,68,0.4)', color: '#fca5a5', padding: '12px 16px' }}
                  >
                    <Square size={14} /> Stop
                  </button>
                </>
              )}

              <button className="btn-secondary" style={{ padding: '12px 16px' }} onClick={() => onNavigate('mods')}>
                <Package size={15} style={{ color: 'var(--accent-bright)' }} /> Mods &amp; Packs
              </button>
              <button className="btn-secondary" style={{ padding: '12px 16px' }} onClick={() => onNavigate('client')}>
                <Sliders size={15} style={{ color: 'var(--accent-bright)' }} /> Client &amp; HUD
              </button>
            </div>
          </div>

          {/* Partner Server Card */}
          <div
            className="glass-card"
            style={{
              width: 300,
              padding: 18,
              background: 'rgba(11, 15, 22, 0.88)',
              borderColor: 'var(--border-glow)',
              display: 'flex',
              flexDirection: 'column',
              gap: 11
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span className="badge badge-accent" style={{ fontSize: 10.5 }}>
                <Server size={11} /> Partner Server
              </span>
              <button
                className="win-btn"
                style={{ width: 26, height: 26 }}
                onClick={refreshPartnerPing}
                title="Refresh status"
              >
                <RefreshCw size={12} />
              </button>
            </div>

            <div>
              <div style={{ fontWeight: 700, fontSize: 16, color: '#fff' }}>MineMC Network</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                <span className="font-mono" style={{ fontSize: 12.5, color: 'var(--accent-bright)' }}>
                  {partnerServer.address}
                </span>
                <button
                  onClick={copyPartnerIp}
                  className="win-btn"
                  style={{ width: 22, height: 22 }}
                  title="Copy IP"
                >
                  <Copy size={12} />
                </button>
              </div>
            </div>

            <div style={{ fontSize: 12, color: '#cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              {partnerPing?.loading ? (
                <span style={{ color: 'var(--text-muted)' }}>Pinging server...</span>
              ) : partnerPing?.online ? (
                <>
                  <span>
                    <strong style={{ color: 'var(--accent-bright)' }}>{partnerPing.playersOnline}</strong>
                    /{partnerPing.playersMax} online
                  </span>
                  <span className="font-mono" style={{ color: 'var(--accent-bright)' }}>{partnerPing.latency} ms</span>
                </>
              ) : (
                <span style={{ color: 'var(--text-muted)' }}>Direct Connect Ready</span>
              )}
            </div>

            <button
              className="btn-accent"
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => onLaunch(partnerServer)}
            >
              <Play size={13} /> Join MineMC
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Clean Control Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16 }}>
        {/* Instance & Version */}
        <div className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 14.5 }}>
              <Layers size={16} style={{ color: 'var(--accent-bright)' }} /> Instance &amp; Version
            </div>
            <button
              className="btn-secondary"
              style={{ padding: '4px 10px', fontSize: 12 }}
              onClick={() => onNavigate('versions')}
            >
              All Versions <ChevronRight size={13} />
            </button>
          </div>

          <div>
            <label style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Active Profile</label>
            <select
              className="input-dark"
              value={activeProfile?.id || ''}
              onChange={(e) => onSelectProfile(e.target.value)}
            >
              {state.profiles.map((p) => (
                <option key={p.id} value={p.id} style={{ background: '#0e141d' }}>
                  {p.name} ({p.version})
                </option>
              ))}
            </select>
          </div>

          {!isRust && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                  Version
                </label>
                <button
                  className="input-dark"
                  onClick={() => setQuickVersionOpen(!quickVersionOpen)}
                  style={{ textAlign: 'left', cursor: 'pointer', display: 'flex', justifyContent: 'space-between' }}
                >
                  <span className="font-mono">{activeProfile?.version}</span>
                  <span style={{ color: 'var(--accent-bright)', fontSize: 11 }}>Edit</span>
                </button>
              </div>
              <div>
                <label style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                  Loader
                </label>
                <select
                  className="input-dark"
                  value={activeProfile?.loader || 'fabric'}
                  onChange={(e) => handleQuickLoaderChange(e.target.value)}
                >
                  <option value="fabric" style={{ background: '#0e141d' }}>Fabric</option>
                  <option value="quilt" style={{ background: '#0e141d' }}>Quilt</option>
                  <option value="vanilla" style={{ background: '#0e141d' }}>Vanilla</option>
                </select>
              </div>
            </div>
          )}

          {quickVersionOpen && !isRust && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingTop: 2 }}>
              {QUICK_VERSIONS.map((v) => (
                <button
                  key={v}
                  onClick={() => handleQuickVersionChange(v)}
                  className={activeProfile?.version === v ? 'btn-accent' : 'btn-secondary'}
                  style={{ padding: '5px 10px', fontSize: 12 }}
                >
                  {v}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Performance Readiness */}
        <div className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 14.5 }}>
              <Zap size={16} style={{ color: 'var(--accent-bright)' }} /> FPS Optimization
            </div>
            <span className="font-mono" style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent-bright)' }}>
              {boostScore}%
            </span>
          </div>

          <div style={{ height: 6, borderRadius: 99, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
            <div
              style={{
                width: `${boostScore}%`,
                height: '100%',
                background: 'var(--accent)',
                transition: 'width 0.3s ease'
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12.5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)' }}>
              <Cpu size={14} style={{ color: 'var(--accent-bright)' }} />
              <span>RAM: <strong style={{ color: '#fff' }}>{activeProfile?.ramMB} MB</strong></span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)' }}>
              <HardDrive size={14} style={{ color: 'var(--accent-bright)' }} />
              <span>Mods: <strong style={{ color: '#fff' }}>{fpsStatus?.installedModsCount ?? 0}</strong></span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)' }}>
              <CheckCircle2 size={14} style={{ color: fpsStatus?.optionsOptimized ? 'var(--accent-bright)' : '#64748b' }} />
              <span>Video Tweaks: <strong style={{ color: '#fff' }}>{fpsStatus?.optionsOptimized ? 'On' : 'Off'}</strong></span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)' }}>
              <Zap size={14} style={{ color: 'var(--accent-bright)' }} />
              <span>Engine: <strong style={{ color: '#fff' }}>{isRust ? 'Rust' : 'JVM'}</strong></span>
            </div>
          </div>

          <button className="btn-accent" style={{ marginTop: 'auto', justifyContent: 'center' }} onClick={() => onNavigate('fps')}>
            <Zap size={14} /> Open FPS Boost Lab
          </button>
        </div>

        {/* Account & Quick Access */}
        <div className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <SkinAvatar
                preset={activeAccount?.skinPreset}
                customSkinPath={activeAccount?.customSkinPath}
                size={36}
              />
              <div>
                <div style={{ fontWeight: 700, fontSize: 14, color: '#fff' }}>{activeAccount?.username}</div>
                <div style={{ fontSize: 11.5, color: 'var(--accent-bright)' }}>Local Offline Account</div>
              </div>
            </div>
            <button className="btn-secondary" style={{ padding: '5px 10px', fontSize: 12 }} onClick={() => onNavigate('accounts')}>
              Switch
            </button>
          </div>

          <button
            className="btn-secondary glass-card-interactive"
            style={{ justifyContent: 'space-between', padding: '10px 12px' }}
            onClick={() => onNavigate('mods')}
          >
            <span>Mods, Modpacks, Shaders &amp; Packs</span>
            <ChevronRight size={15} />
          </button>

          <button
            className="btn-secondary glass-card-interactive"
            style={{ justifyContent: 'space-between', padding: '10px 12px' }}
            onClick={() => onNavigate('extras')}
          >
            <span>Servers, World Backups &amp; Console</span>
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
