import React, { useState } from 'react';
import {
  Play,
  Copy,
  Server,
  Zap,
  Smartphone,
  ChevronRight,
  Layers,
  Cpu
} from 'lucide-react';
import { LOW_END_TIERS } from '../core/lowEndOptimizer';

const QUICK_VERSIONS = ['26.3', '26.4', '1.20.4', '1.16.5', '1.12.2', '1.11.2', '1.8.9'];

export default function MobileHomePage({
  state,
  activeProfile,
  deviceInfo,
  onSelectProfile,
  onUpdateProfile,
  onLaunch,
  onNavigate,
  notify
}) {
  const [showVersions, setShowVersions] = useState(false);

  const isRust = activeProfile?.edition === 'rust' || activeProfile?.edition === 'native' || activeProfile?.loader === 'minia-rust' || activeProfile?.loader === 'minia-native';
  const tier = LOW_END_TIERS[state.settings.lowEndTier] || LOW_END_TIERS.balanced;
  const partner = state.servers.find((s) => s.partner) || {
    name: 'MineMC Network',
    address: 'play.minemc.sbs',
    port: 25565
  };

  const switchEdition = (edition) => {
    const found = state.profiles.find((p) =>
      edition === 'rust'
        ? p.edition === 'rust' || p.edition === 'native' || p.loader === 'minia-rust' || p.loader === 'minia-native'
        : p.edition !== 'rust' && p.edition !== 'native' && p.loader !== 'minia-rust' && p.loader !== 'minia-native'
    );
    if (found) {
      onSelectProfile(found.id);
      notify(`Switched to ${edition === 'rust' ? 'MINIA Rust Edition' : 'Java Edition'}`, 'success');
    }
  };

  const handleCopyIp = () => {
    navigator.clipboard?.writeText(partner.address);
    notify(`Copied IP: ${partner.address}`, 'success');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
      {/* Hero Launch Card */}
      <div className="m-hero" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="m-segmented">
          <button
            className={`m-segmented-btn ${!isRust ? 'active' : ''}`}
            onClick={() => switchEdition('java')}
          >
            Java Edition
          </button>
          <button
            className={`m-segmented-btn ${isRust ? 'active' : ''}`}
            onClick={() => switchEdition('rust')}
          >
            Rust Edition
          </button>
        </div>

        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            <span className="pill-m pill-m-accent">
              {isRust ? 'RUST VULKAN' : (activeProfile?.loader || 'fabric').toUpperCase()}
            </span>
            <span className="pill-m font-mono">{activeProfile?.version}</span>
            <span className="pill-m">{activeProfile?.ramMB} MB RAM</span>
          </div>
          <h1 className="m-section-title" style={{ fontSize: 21 }}>{activeProfile?.name}</h1>
          <p className="m-section-sub" style={{ lineHeight: 1.45, marginTop: 4 }}>
            {isRust
              ? 'MINIA high-FPS Rust Vulkan mobile pipeline tuned with low-overhead shaders and dynamic resolution.'
              : 'Mobile Java Edition tuned for low-end Mali & Adreno GPUs with Fabric FPS stack support.'}
          </p>
        </div>

        <button className="btn-play-mobile" onClick={() => onLaunch(null)}>
          <Play size={17} fill="#03160c" />
          <span>Launch {isRust ? 'Rust Edition' : 'Java Edition'}</span>
        </button>
      </div>

      {/* Partner Server Card: play.minemc.sbs */}
      <div className="m-card m-card-accent" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span className="pill-m pill-m-accent">
            <Server size={11} /> Partner Network
          </span>
          <span className="font-mono" style={{ fontSize: 12, color: 'var(--accent-bright)', fontWeight: 600 }}>
            {partner.address}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 15.5, color: '#fff' }}>{partner.name}</div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Cross-Engine • Java &amp; Rust Edition</div>
          </div>
          <div style={{ display: 'flex', gap: 7 }}>
            <button className="btn-m" onClick={handleCopyIp} title="Copy Server IP">
              <Copy size={13} /> Copy
            </button>
            <button className="btn-m btn-m-accent" onClick={() => onLaunch(partner)}>
              <Play size={13} /> Join
            </button>
          </div>
        </div>
      </div>

      {/* Instance & Version Selector */}
      <div className="m-card" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 7 }}>
            <Layers size={15} style={{ color: 'var(--accent-bright)' }} /> Instance &amp; Version
          </span>
          <button
            className="btn-m"
            style={{ padding: '5px 10px', fontSize: 11.5 }}
            onClick={() => setShowVersions(!showVersions)}
          >
            {showVersions ? 'Hide Versions' : 'Pick Version'}
          </button>
        </div>

        <select
          className="input-m"
          value={activeProfile?.id || ''}
          onChange={(e) => onSelectProfile(e.target.value)}
        >
          {state.profiles.map((p) => (
            <option key={p.id} value={p.id} style={{ background: '#0d131d' }}>
              {p.name} ({p.version} • {p.edition === 'rust' || p.edition === 'native' ? 'Rust' : p.loader})
            </option>
          ))}
        </select>

        {showVersions && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {QUICK_VERSIONS.map((v) => (
              <button
                key={v}
                className={activeProfile?.version === v ? 'btn-m btn-m-accent' : 'btn-m'}
                style={{ padding: '6px 11px', fontSize: 12 }}
                onClick={() => {
                  onUpdateProfile({ ...activeProfile, version: v });
                  setShowVersions(false);
                  notify(`Version updated to ${v}`, 'success');
                }}
              >
                {v}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Hardware & Low-End Status */}
      <div className="m-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--muted)' }}>
            <Smartphone size={14} style={{ color: 'var(--accent-bright)' }} />
            Memory: <strong style={{ color: '#fff' }}>{((deviceInfo?.totalRamMB || 3072) / 1024).toFixed(1)} GB</strong>
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--muted)' }}>
            <Cpu size={14} style={{ color: 'var(--accent-bright)' }} />
            Preset: <strong style={{ color: 'var(--accent-bright)' }}>{tier.name.split(' ')[0]}</strong>
          </span>
        </div>

        <button
          className="btn-m btn-m-accent"
          style={{ width: '100%', justifyContent: 'space-between', padding: '10px 13px' }}
          onClick={() => onNavigate('fps')}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <Zap size={14} /> Low-End Performance &amp; Potato Tuner
          </span>
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}
