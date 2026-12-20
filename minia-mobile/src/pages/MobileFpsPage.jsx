import React, { useState } from 'react';
import { Zap, Cpu, Download, FileText } from 'lucide-react';
import {
  LOW_END_TIERS,
  MOBILE_RENDERERS,
  MOBILE_FPS_MODS,
  buildMobileJvmArgs,
  generateMobileOptionsTxt
} from '../core/lowEndOptimizer';
import { getModrinthProjectFile, downloadTextFile, triggerFileDownload } from '../core/mobileApi';
import { isNativeAndroid, downloadToDeviceNative } from '../core/nativeBridge';

export default function MobileFpsPage({
  state,
  activeProfile,
  deviceInfo,
  onSelectTier,
  onUpdateProfile,
  notify
}) {
  const [installingSlug, setInstallingSlug] = useState(null);
  const activeTier = state.settings.lowEndTier || 'balanced';

  const handleGetMod = async (slug) => {
    setInstallingSlug(slug);
    try {
      const file = await getModrinthProjectFile(slug, {
        mcVersion: activeProfile?.version || '1.20.4',
        loader: 'fabric'
      });
      if (isNativeAndroid()) {
        await downloadToDeviceNative({
          url: file.url,
          filename: file.filename,
          subdir: 'mods',
          profileId: activeProfile?.id
        });
      } else {
        triggerFileDownload(file.url, file.filename);
      }
      notify(`Saved ${file.filename} to mods/`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setInstallingSlug(null);
    }
  };

  const handleExportOptions = () => {
    const content = generateMobileOptionsTxt(activeTier);
    downloadTextFile('options.txt', content);
    notify('Exported low-end options.txt!', 'success');
  };

  const jvmPreview = buildMobileJvmArgs(activeProfile?.ramMB, activeTier !== 'smooth').join(' ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
      <div style={{ padding: '0 2px' }}>
        <div className="m-section-title">Low-End FPS Optimizer</div>
        <div className="m-section-sub">Engineered for smooth 60+ FPS on 2–4 GB RAM phones</div>
      </div>

      {/* Low-End Phone Tier Selector */}
      <div className="m-card m-card-accent" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontWeight: 700, fontSize: 14.5, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Zap size={16} style={{ color: 'var(--accent-bright)' }} /> Device Performance Presets
          </span>
          <span className="pill-m pill-m-accent">
            {((deviceInfo?.totalRamMB || 3072) / 1024).toFixed(1)} GB RAM
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {Object.values(LOW_END_TIERS).map((tier) => {
            const active = activeTier === tier.id;
            return (
              <button
                key={tier.id}
                onClick={() => {
                  onSelectTier(tier.id);
                  notify(`Applied ${tier.name}`, 'success');
                }}
                className="m-card"
                style={{
                  textAlign: 'left',
                  padding: '11px 13px',
                  cursor: 'pointer',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  background: active ? 'rgba(16, 185, 129, 0.14)' : 'rgba(255,255,255,0.025)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <strong style={{ fontSize: 13.5, color: '#fff' }}>{tier.name}</strong>
                  <span className={`pill-m ${active ? 'pill-m-accent' : ''}`}>{tier.badge}</span>
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)', lineHeight: 1.4 }}>{tier.description}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* RAM & Mobile Renderer */}
      <div className="m-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Cpu size={15} style={{ color: 'var(--accent-bright)' }} /> Memory &amp; Graphics Backend
          </span>
          <span className="font-mono" style={{ fontSize: 13, color: 'var(--accent-bright)', fontWeight: 700 }}>
            {activeProfile?.ramMB} MB
          </span>
        </div>

        <input
          type="range"
          min={384}
          max={3072}
          step={128}
          value={activeProfile?.ramMB || 1024}
          onChange={(e) => onUpdateProfile({ ...activeProfile, ramMB: Number(e.target.value) })}
        />

        <div style={{ fontSize: 12, color: 'var(--muted)' }}>Mobile OpenGL / Vulkan Renderer</div>
        <select
          className="input-m"
          value={activeProfile?.renderer || 'gl4es'}
          onChange={(e) => onUpdateProfile({ ...activeProfile, renderer: e.target.value })}
        >
          {MOBILE_RENDERERS.map((r) => (
            <option key={r.id} value={r.id} style={{ background: '#0d131d' }}>
              {r.name} — {r.note}
            </option>
          ))}
        </select>

        <div className="font-mono" style={{ fontSize: 10, color: 'var(--muted)', background: 'rgba(0,0,0,0.38)', padding: 9, borderRadius: 9, wordBreak: 'break-all', lineHeight: 1.45 }}>
          {jvmPreview}
        </div>

        <button className="btn-m btn-m-accent" onClick={handleExportOptions}>
          <FileText size={14} /> Export Low-End options.txt
        </button>
      </div>

      {/* Essential Low-End FPS Mods */}
      <div className="m-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        <div style={{ fontWeight: 700, fontSize: 14 }}>MINIA Mobile FPS Stack (Fabric)</div>
        {MOBILE_FPS_MODS.map((m) => (
          <div
            key={m.slug}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '9px 11px',
              borderRadius: 10,
              background: 'rgba(255,255,255,0.025)',
              border: '1px solid var(--border)'
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 13 }}>{m.name}</div>
              <div style={{ fontSize: 11, color: 'var(--muted)' }}>{m.role}</div>
            </div>
            <button
              className="btn-m btn-m-accent"
              style={{ padding: '6px 10px', fontSize: 11.5 }}
              disabled={installingSlug === m.slug}
              onClick={() => handleGetMod(m.slug)}
            >
              <Download size={12} /> {installingSlug === m.slug ? '...' : 'Get'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
