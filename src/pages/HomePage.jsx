import React, { useEffect, useState } from 'react';
import {
  Play,
  Square,
  Copy,
  RefreshCw,
  Layers,
  ShieldCheck,
  LogIn,
  Coins,
  Shirt,
  ShoppingBag,
  Sparkles,
  ChevronRight,
  Check,
  Zap,
  Loader2,
  Terminal,
  Package,
  Palette,
  ExternalLink,
  Megaphone
} from 'lucide-react';
import Character3D from '../components/Character3D';

function isRustProf(p) {
  if (!p) return false;
  return (
    p.edition === 'rust' ||
    p.edition === 'native' ||
    p.loader === 'minia-rust' ||
    p.loader === 'minia-native' ||
    p.loader === 'horizon'
  );
}

export default function HomePage({
  state,
  activeProfile,
  activeAccount,
  sysStats,
  gameState,
  signingInMsa,
  onLaunch,
  onKillGame,
  onOpenConsole,
  onNavigate,
  onUpsertProfile,
  onSelectProfile,
  onSignInMicrosoft,
  notify
}) {
  const [partnerPing, setPartnerPing] = useState({ loading: true });
  const [pvpPackStatus, setPvpPackStatus] = useState(null);
  const [installingPvp, setInstallingPvp] = useState(false);
  const [walkPose, setWalkPose] = useState(false);
  const [announcements, setAnnouncements] = useState([]);

  useEffect(() => {
    window.maniaAPI.fetchAnnouncements?.().then((list) => {
      if (Array.isArray(list)) setAnnouncements(list);
    }).catch(() => {});
  }, []);

  const partnerServer =
    (state.servers || []).find((s) => s.address === 'play.minemc.sbs') || {
      id: 'minemc-partner',
      name: 'MineMC Network',
      address: 'play.minemc.sbs',
      port: 25565
    };

  const refreshPartnerPing = async () => {
    setPartnerPing({ loading: true });
    try {
      const res = await window.maniaAPI.pingServer(partnerServer.address, partnerServer.port || 25565);
      setPartnerPing(res || { online: false });
    } catch {
      setPartnerPing({ online: false });
    }
  };

  useEffect(() => {
    refreshPartnerPing();
  }, [partnerServer.address, partnerServer.port]);

  useEffect(() => {
    if (!activeProfile?.id) return;
    window.maniaAPI.getPvpPackStatus(activeProfile.id).then(setPvpPackStatus).catch(() => {});
  }, [activeProfile?.id]);

  const copyPartnerIp = () => {
    navigator.clipboard?.writeText(partnerServer.address);
    notify(`Copied ${partnerServer.address}`, 'success');
  };

  const handleQuickInstallPvpPack = async () => {
    if (!activeProfile) return;
    setInstallingPvp(true);
    try {
      await window.maniaAPI.installMiniaPvpPack(activeProfile.id, 'minia-pvp-emerald', true);
      const nextStat = await window.maniaAPI.getPvpPackStatus(activeProfile.id);
      setPvpPackStatus(nextStat);
      notify(`Enabled MINIA PvP CleanPack (16x) on ${activeProfile.name}!`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setInstallingPvp(false);
    }
  };

  const switchEdition = async (target) => {
    const match = (state.profiles || []).find((p) =>
      target === 'rust' ? isRustProf(p) : !isRustProf(p)
    );
    if (match) {
      await onSelectProfile(match.id);
      notify(`Switched to ${target === 'rust' ? 'MINIA Rust Edition' : 'Java Edition'}`, 'info');
    } else {
      onNavigate('versions');
    }
  };

  const isRunning = Boolean(gameState?.running);
  const isRust = isRustProf(activeProfile);
  const isMsa = activeAccount?.type === 'microsoft';
  const cf = state.clientFeatures || {};
  const coins = state.market?.coins ?? 150;
  const activeCloak = cf.cosmeticBack || 'emerald-cape';
  const pvpEnabled = Boolean(pvpPackStatus?.anyEnabled);

  const currentRam = activeProfile?.ramMB || 4096;
  const maxSystemRam = Math.max(4096, Math.min(16384, sysStats?.totalRamMB || 16384));
  const ramSteps = [2048, 4096, 6144, 8192].filter((v) => v <= maxSystemRam);

  const handleRamPreset = async (mb) => {
    if (!activeProfile) return;
    await onUpsertProfile({ ...activeProfile, ramMB: Math.min(maxSystemRam, mb) });
  };

  const quickProfiles = (state.profiles || []).slice(0, 4);

  return (
    <div className="animate-page home-arena-grid">
      {/* COLUMN 1: Tall 3D Character Pedestal (Unique to MINIA) */}
      <div
        className="minia-pedestal"
        style={{
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 10
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', zIndex: 2 }}>
          <span className={isMsa ? 'badge badge-msa' : 'badge'}>
            {isMsa && <ShieldCheck size={11} />}
            {isMsa ? 'Microsoft' : 'Offline Mode'}
          </span>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '4px 9px', fontSize: 11 }}
            onClick={() => setWalkPose((v) => !v)}
          >
            {walkPose ? 'Idle Pose' : 'Walk Pose'}
          </button>
        </div>

        {/* Live WebGL 3D Character */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1, zIndex: 2 }}>
          <Character3D
            preset={activeAccount?.skinPreset}
            customSkinPath={activeAccount?.customSkinPath}
            skinUrl={activeAccount?.skinUrl}
            cloak={activeCloak}
            hat={cf.cosmeticHat || 'none'}
            aura={cf.cosmeticAura || 'none'}
            width={235}
            height={285}
            interactive
            animate
            walkMode={walkPose}
          />
        </div>

        {/* Bottom Player Identity + Wardrobe / Sign-In Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 9, zIndex: 2 }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontWeight: 900, fontSize: 18, color: '#fff' }}>
              {activeAccount?.username || 'Steve'}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Drag character 360° • Custom Skins Active
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
            <button
              type="button"
              className="btn-secondary"
              style={{ justifyContent: 'center', padding: '8px 10px', fontSize: 12 }}
              onClick={() => onNavigate('wardrobe')}
            >
              <Shirt size={13} style={{ color: 'var(--accent-bright)' }} /> Wardrobe
            </button>
            {!isMsa ? (
              <button
                type="button"
                disabled={signingInMsa}
                className="btn-accent"
                style={{ justifyContent: 'center', padding: '8px 10px', fontSize: 12 }}
                onClick={onSignInMicrosoft}
              >
                {signingInMsa ? <Loader2 size={13} className="animate-spin" /> : <LogIn size={13} />}
                Microsoft
              </button>
            ) : (
              <button
                type="button"
                className="btn-secondary"
                style={{ justifyContent: 'center', padding: '8px 10px', fontSize: 12 }}
                onClick={() => onNavigate('accounts')}
              >
                Accounts
              </button>
            )}
          </div>
        </div>
      </div>

      {/* COLUMN 2: Center Launch Deck + Profiles + MINIA PvP Pack */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 13, minWidth: 0 }}>
        {announcements.length > 0 && (
          <div
            className="glass-card"
            style={{
              padding: '10px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              borderColor: 'rgba(16, 185, 129, 0.35)',
              background: 'linear-gradient(90deg, rgba(16, 185, 129, 0.14), rgba(15, 23, 42, 0.72))'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
              <Megaphone size={15} style={{ color: 'var(--accent-bright)', flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <span className="badge badge-accent" style={{ fontSize: 10, marginRight: 7 }}>
                  {announcements[0].badge || 'NOTICE'}
                </span>
                <strong style={{ fontSize: 12.5, color: '#fff' }}>{announcements[0].title}:</strong>{' '}
                <span style={{ fontSize: 12, color: '#cbd5e1' }}>{announcements[0].message}</span>
              </div>
            </div>
          </div>
        )}
        {/* Main Hero Launch Card */}
        <div
          className="gaming-hero"
          style={{
            padding: '20px 22px',
            display: 'flex',
            flexDirection: 'column',
            gap: 15
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, position: 'relative', zIndex: 2 }}>
            <div className="segmented">
              <button
                type="button"
                className={`segmented-btn ${!isRust ? 'active' : ''}`}
                onClick={() => switchEdition('java')}
              >
                Java Edition
              </button>
              <button
                type="button"
                className={`segmented-btn ${isRust ? 'active' : ''}`}
                onClick={() => switchEdition('rust')}
              >
                Rust Engine
              </button>
            </div>

            <div style={{ display: 'flex', gap: 7 }}>
              <span className="badge badge-accent font-mono">
                {isRust ? 'VULKAN 26.3' : `${(activeProfile?.loader || 'vanilla').toUpperCase()} • ${activeProfile?.version || '26.4'}`}
              </span>
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '4px 10px', fontSize: 11.5 }}
                onClick={() => onNavigate('settings')}
                title="Customize Scene & Theme"
              >
                <Palette size={12} /> Theme
              </button>
            </div>
          </div>

          <div style={{ position: 'relative', zIndex: 2 }}>
            <h1 style={{ fontSize: 26, fontWeight: 900, letterSpacing: '-0.02em', color: '#fff', lineHeight: 1.15 }}>
              {activeProfile?.name || 'MINIA Performance'}
            </h1>
            <p style={{ fontSize: 12.5, color: '#cbd5e1', marginTop: 5 }}>
              {isRust
                ? 'Native Rust Vulkan rendering with built-in HUD modules and zero JVM stutter.'
                : 'Ready with tuned JVM GC, Modrinth mods, shaders & custom PvP resource packs.'}
            </p>
          </div>

          {/* RAM Quick Pills + Primary Launch Trigger */}
          <div
            style={{
              position: 'relative',
              zIndex: 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
              paddingTop: 12,
              borderTop: '1px solid rgba(255,255,255,0.09)'
            }}
          >
            <div>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                MEMORY ALLOCATION ({Math.round((currentRam / 1024) * 10) / 10} GB)
              </div>
              <div style={{ display: 'flex', gap: 5 }}>
                {ramSteps.map((mb) => (
                  <button
                    key={mb}
                    type="button"
                    onClick={() => handleRamPreset(mb)}
                    className={currentRam === mb ? 'btn-accent' : 'btn-secondary'}
                    style={{ padding: '5px 10px', fontSize: 11.5 }}
                  >
                    {mb / 1024}G
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '12px 13px', borderRadius: 12 }}
                onClick={onOpenConsole}
                title="Live Game Console"
              >
                <Terminal size={15} />
              </button>

              {isRunning ? (
                <button
                  type="button"
                  onClick={onKillGame}
                  className="btn-danger"
                  style={{ padding: '13px 26px', borderRadius: 13, fontSize: 14 }}
                >
                  <Square size={14} /> Stop Game
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onLaunch(null)}
                  className="btn-mc-play"
                  style={{ padding: '13px 26px', fontSize: 14.5 }}
                >
                  <Play size={16} fill="currentColor" /> PLAY {isRust ? 'RUST' : 'MINECRAFT'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Profiles Switcher Grid */}
        <div className="glass-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 11 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 800, fontSize: 14 }}>
              <Layers size={15} style={{ color: 'var(--accent-bright)' }} /> Switch Profile
            </div>
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '4px 10px', fontSize: 11.5 }}
              onClick={() => onNavigate('versions')}
            >
              All Versions <ChevronRight size={13} />
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 9 }}>
            {quickProfiles.map((prof) => {
              const pRust = isRustProf(prof);
              const selected = prof.id === activeProfile?.id;
              return (
                <button
                  key={prof.id}
                  type="button"
                  onClick={() => onSelectProfile(prof.id)}
                  className="btn-secondary"
                  style={{
                    padding: '10px 12px',
                    justifyContent: 'space-between',
                    textAlign: 'left',
                    borderColor: selected ? 'var(--accent-bright)' : undefined,
                    background: selected ? 'color-mix(in srgb, var(--accent) 16%, rgba(12, 17, 27, 0.9))' : undefined
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 13, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {prof.name}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {pRust ? 'Rust Vulkan' : (prof.loader || 'vanilla').toUpperCase()} • {prof.version}
                    </div>
                  </div>
                  {selected && <Check size={14} style={{ color: 'var(--accent-bright)', flexShrink: 0 }} />}
                </button>
              );
            })}
          </div>
        </div>

        {/* MINIA PvP CleanPack + Quick Mod Shortcuts */}
        <div
          className="glass-card"
          style={{
            padding: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            flexWrap: 'wrap',
            marginTop: 'auto'
          }}
        >
          <div style={{ minWidth: 0, flex: '1 1 200px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 800, fontSize: 14, color: '#fff' }}>
              <Sparkles size={15} style={{ color: 'var(--accent-bright)' }} /> MINIA PvP CleanPack (16x)
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Low fire, short PvP swords, clear borderless glass &amp; outlined ores.
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              disabled={installingPvp}
              onClick={pvpEnabled ? () => onNavigate('mods') : handleQuickInstallPvpPack}
              className={pvpEnabled ? 'btn-secondary' : 'btn-accent'}
              style={{ padding: '8px 13px', fontSize: 12 }}
            >
              {installingPvp ? (
                'Enabling...'
              ) : pvpEnabled ? (
                <>
                  <Check size={13} style={{ color: 'var(--accent-bright)' }} /> Enabled
                </>
              ) : (
                <>
                  <Zap size={13} /> Enable PvP Pack
                </>
              )}
            </button>
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '8px 12px', fontSize: 12 }}
              onClick={() => onNavigate('mods')}
            >
              <Package size={13} /> Mods
            </button>
          </div>
        </div>
      </div>

      {/* COLUMN 3: Right Rail — Official MineMC Partner + Market + FPS */}
      <div className="home-arena-rail-right" style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
        {/* Official Partner Server Card with MineMC Logo */}
        <div
          className="glass-card"
          style={{
            overflow: 'hidden',
            borderColor: 'rgba(56, 189, 248, 0.45)',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          <div
            style={{
              padding: '14px 15px',
              background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 58%, #0f172a 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <img
                src={partnerPing?.favicon || './minemc-logo.png'}
                alt="MineMC Logo"
                width={42}
                height={42}
                style={{
                  borderRadius: 10,
                  background: 'rgba(6, 10, 18, 0.72)',
                  border: '1px solid rgba(255,255,255,0.3)',
                  imageRendering: 'pixelated',
                  objectFit: 'contain'
                }}
              />
              <div>
                <div style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: '0.1em', color: '#bae6fd' }}>
                  PARTNER SERVER
                </div>
                <div style={{ fontSize: 16, fontWeight: 900, color: '#fff' }}>MineMC Network</div>
              </div>
            </div>

            <button
              type="button"
              className="win-btn"
              style={{ background: 'rgba(255,255,255,0.16)', color: '#fff' }}
              onClick={refreshPartnerPing}
              title="Refresh ping"
            >
              <RefreshCw size={12} />
            </button>
          </div>

          <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 11 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 11px',
                borderRadius: 10,
                background: 'rgba(6, 10, 18, 0.72)',
                border: '1px solid var(--border-subtle)'
              }}
            >
              <span className="font-mono" style={{ fontSize: 12, color: '#7dd3fc', fontWeight: 700 }}>
                {partnerServer.address}
              </span>
              <button
                type="button"
                onClick={copyPartnerIp}
                className="btn-secondary"
                style={{ padding: '3px 8px', fontSize: 11 }}
              >
                <Copy size={11} /> Copy
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12 }}>
              {partnerPing?.loading ? (
                <span style={{ color: 'var(--text-muted)' }}>Checking MineMC status...</span>
              ) : partnerPing?.online ? (
                <>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#e2e8f0' }}>
                    <span className="pulse-dot" />
                    <strong style={{ color: 'var(--accent-bright)' }}>{partnerPing.playersOnline}</strong>
                    /{partnerPing.playersMax} online
                  </span>
                  <span className="badge badge-accent font-mono">{partnerPing.latency} ms</span>
                </>
              ) : (
                <span style={{ color: 'var(--text-muted)' }}>Direct Connect Ready</span>
              )}
            </div>

            <button
              type="button"
              disabled={isRunning}
              onClick={() => onLaunch(partnerServer)}
              className="btn-accent"
              style={{ width: '100%', justifyContent: 'center', padding: '10px 14px' }}
            >
              <Play size={14} fill="currentColor" /> Join MineMC Now
            </button>
          </div>
        </div>

        {/* Official Hosting Partner Card — Avelix Cloud */}
        <div
          className="glass-card"
          style={{
            overflow: 'hidden',
            borderColor: 'rgba(148, 163, 184, 0.35)',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          <div
            style={{
              padding: '12px 14px',
              background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.96) 0%, rgba(15, 23, 42, 0.96) 60%, rgba(88, 101, 242, 0.25) 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <img
                src="./avelix-logo.webp"
                alt="Avelix Cloud"
                width={38}
                height={38}
                style={{
                  borderRadius: 10,
                  background: '#05080f',
                  border: '1px solid rgba(255,255,255,0.22)',
                  objectFit: 'contain',
                  padding: 3
                }}
              />
              <div>
                <div style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: '0.1em', color: '#a5b4fc' }}>
                  PAID MINECRAFT HOSTING
                </div>
                <div style={{ fontSize: 15, fontWeight: 900, color: '#fff' }}>Avelix Cloud</div>
              </div>
            </div>
            <span className="badge" style={{ fontSize: 10, borderColor: 'rgba(88, 101, 242, 0.45)', color: '#c7d2fe' }}>
              Partner
            </span>
          </div>

          <div style={{ padding: '11px 14px', display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.4 }}>
              High-TPS paid Minecraft server hosting. Order plans &amp; deploy servers on Avelix Cloud.
            </div>
            <button
              type="button"
              onClick={() => window.maniaAPI.openExternalUrl('https://www.avelixcloud.com/')}
              className="btn-secondary"
              style={{
                width: '100%',
                justifyContent: 'center',
                padding: '9px 12px',
                fontSize: 12.5,
                borderColor: 'rgba(88, 101, 242, 0.55)',
                background: 'rgba(88, 101, 242, 0.16)',
                color: '#e0e7ff'
              }}
            >
              <ExternalLink size={13} /> Visit avelixcloud.com
            </button>
          </div>
        </div>

        {/* MINIA Market Card */}
        <div
          className="glass-card glass-card-interactive"
          onClick={() => onNavigate('market')}
          style={{
            padding: 14,
            cursor: 'pointer',
            borderColor: 'rgba(251, 191, 36, 0.35)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            marginTop: 'auto'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 800, fontSize: 14, color: '#fff' }}>
              <ShoppingBag size={15} style={{ color: '#fbbf24' }} /> MINIA Market
            </div>
            <span className="coins-pill" style={{ padding: '3px 9px', fontSize: 11 }}>
              <Coins size={11} /> {coins}
            </span>
          </div>
          <div style={{ fontSize: 11.5, color: '#cbd5e1', lineHeight: 1.4 }}>
            Exclusive Cloaks, Aether Wings, Crowns &amp; BloodPvP 16x Packs.
          </div>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: '#fbbf24', display: 'flex', alignItems: 'center', gap: 4 }}>
            Explore Storefront <ChevronRight size={13} />
          </div>
        </div>
      </div>
    </div>
  );
}
