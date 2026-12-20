import React, { useEffect, useState } from 'react';
import {
  Zap,
  Rocket,
  Cpu,
  Sliders,
  RotateCcw,
  CheckCircle2,
  Loader2,
  ShieldCheck
} from 'lucide-react';

export default function FpsBoostPage({
  activeProfile,
  sysStats,
  onUpsertProfile,
  notify
}) {
  const [config, setConfig] = useState({ boostMods: [], jvmPresets: [] });
  const [status, setStatus] = useState(null);
  const [selectedSlugs, setSelectedSlugs] = useState([]);
  const [installingPack, setInstallingPack] = useState(false);
  const [packProgress, setPackProgress] = useState(null);

  const maxRamMB = Math.max(2048, Math.min(16384, sysStats?.totalRamMB || 8192));

  const loadAll = async () => {
    try {
      const cfg = await window.maniaAPI.getFpsConfig();
      setConfig(cfg);
      setSelectedSlugs(cfg.boostMods.map((m) => m.slug));
      if (activeProfile) {
        const st = await window.maniaAPI.getOptimizationStatus(activeProfile.id);
        setStatus(st);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadAll();
  }, [activeProfile?.id]);

  useEffect(() => {
    const unsub = window.maniaAPI.onFpsProgress((prog) => setPackProgress(prog));
    return () => unsub?.();
  }, []);

  const toggleSlug = (slug) => {
    setSelectedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const handleInstallPack = async () => {
    if (!activeProfile) return;
    if (activeProfile.loader === 'vanilla') {
      notify('Switching loader to Fabric first so FPS mods can run...', 'info');
      await onUpsertProfile({ ...activeProfile, loader: 'fabric', loaderVersion: '' });
    }
    setInstallingPack(true);
    setPackProgress({ current: 0, total: selectedSlugs.length, message: 'Preparing FPS Boost Pack...' });
    try {
      const res = await window.maniaAPI.installFpsBoostPack(activeProfile.id, selectedSlugs);
      notify(
        `Installed ${res.installed.length} FPS mod file(s)!${
          res.skipped.length ? ` (${res.skipped.length} unavailable for ${activeProfile.version})` : ''
        }`,
        'success'
      );
      await onUpsertProfile({ ...activeProfile, loader: activeProfile.loader === 'vanilla' ? 'fabric' : activeProfile.loader, fpsOptimized: true });
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setInstallingPack(false);
      setPackProgress(null);
    }
  };

  const handlePresetChange = async (jvmPreset) => {
    await onUpsertProfile({ ...activeProfile, jvmPreset });
    notify(`JVM preset updated to ${jvmPreset}`, 'success');
  };

  const handleRamChange = async (ramMB) => {
    await onUpsertProfile({ ...activeProfile, ramMB: Number(ramMB) });
  };

  const handleApplyOptions = async (level) => {
    try {
      await window.maniaAPI.applyOptionsBoost(activeProfile.id, level);
      notify(`Applied ${level.toUpperCase()} FPS video settings to options.txt!`, 'success');
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleRestoreOptions = async () => {
    try {
      await window.maniaAPI.restoreOptionsBackup(activeProfile.id);
      notify('Restored original options.txt backup.', 'info');
      loadAll();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="animate-page" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div>
        <h2 className="page-title">FPS Boost Lab</h2>
        <p className="page-subtitle">
          Maximize frame rates and eliminate micro-stutters on{' '}
          <strong style={{ color: '#fff' }}>{activeProfile?.name}</strong> ({activeProfile?.version})
        </p>
      </div>

      {/* 1. One-Click FPS Modpack Installer */}
      <div className="glass-card" style={{ padding: 20, borderColor: 'var(--border-glow)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 16, fontWeight: 700 }}>
              <Rocket size={18} style={{ color: 'var(--accent-bright)' }} />
              One-Click MINIA FPS Boost Modpack (Modrinth)
            </div>
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 3 }}>
              Automatically fetches the newest compatible versions of Sodium, Lithium, FerriteCore &amp; more for Minecraft {activeProfile?.version}.
            </p>
          </div>

          <button
            className="btn-mc-play"
            style={{ padding: '11px 22px', fontSize: 13 }}
            disabled={installingPack || !selectedSlugs.length}
            onClick={handleInstallPack}
          >
            {installingPack ? (
              <>
                <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
                <span>Installing ({packProgress?.current || 0}/{packProgress?.total || selectedSlugs.length})</span>
              </>
            ) : (
              <>
                <Zap size={16} />
                <span className="font-pixel" style={{ fontSize: 12 }}>INSTALL FPS PACK</span>
              </>
            )}
          </button>
        </div>

        {packProgress && (
          <div style={{ marginBottom: 14, fontSize: 12.5, color: 'var(--accent-bright)' }}>
            {packProgress.message}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(245px, 1fr))', gap: 10 }}>
          {config.boostMods.map((mod) => {
            const checked = selectedSlugs.includes(mod.slug);
            const alreadyInstalled = status?.detectedBoostMods?.includes(mod.slug);
            return (
              <label
                key={mod.slug}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: checked ? 'color-mix(in srgb, var(--accent) 10%, rgba(255,255,255,0.03))' : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${checked ? 'var(--border-glow)' : 'var(--border-subtle)'}`,
                  cursor: 'pointer'
                }}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleSlug(mod.slug)}
                  style={{ marginTop: 3 }}
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 13.5 }}>
                    <span>{mod.name}</span>
                    {alreadyInstalled && (
                      <CheckCircle2 size={13} style={{ color: 'var(--accent-bright)' }} title="Installed" />
                    )}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>{mod.role}</div>
                </div>
              </label>
            );
          })}
        </div>
      </div>

      {/* 2. RAM & JVM Presets */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
        <div className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
              <Cpu size={17} style={{ color: 'var(--accent-bright)' }} /> Memory Allocation (RAM)
            </div>
            <span className="font-pixel" style={{ color: 'var(--accent-bright)', fontSize: 15 }}>
              {activeProfile?.ramMB} MB
            </span>
          </div>

          <input
            type="range"
            min={1024}
            max={maxRamMB}
            step={256}
            value={activeProfile?.ramMB || 2048}
            onChange={(e) => handleRamChange(e.target.value)}
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-muted)' }}>
            <span>1024 MB</span>
            <span>Recommended: 2048 - 4096 MB</span>
            <span>{maxRamMB} MB</span>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
            {[2048, 3072, 4096, 6144].filter((v) => v <= maxRamMB).map((ram) => (
              <button
                key={ram}
                className={activeProfile?.ramMB === ram ? 'btn-accent' : 'btn-secondary'}
                style={{ padding: '6px 11px', fontSize: 12 }}
                onClick={() => handleRamChange(ram)}
              >
                {ram / 1024} GB
              </button>
            ))}
          </div>
        </div>

        {/* Video Settings Optimizer */}
        <div className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
              <Sliders size={17} style={{ color: 'var(--accent-bright)' }} /> In-Game Video Optimizer
            </div>
            {status?.optionsOptimized && (
              <span className="badge badge-accent">
                <ShieldCheck size={12} /> Tuned
              </span>
            )}
          </div>

          <p style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
            Safely updates <span className="font-mono">options.txt</span> (disables VSync &amp; entity shadows, optimizes render distance, fast graphics, uncapped FPS). Automatically creates a backup.
          </p>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 'auto' }}>
            <button className="btn-accent" onClick={() => handleApplyOptions('competitive')}>
              <Zap size={14} /> Competitive FPS (10 Chunks)
            </button>
            <button className="btn-secondary" onClick={() => handleApplyOptions('ultra')}>
              Max Potato Boost (8 Chunks)
            </button>
            {status?.hasBackup && (
              <button className="btn-secondary" onClick={handleRestoreOptions}>
                <RotateCcw size={14} /> Restore Backup
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3. JVM Garbage Collector Presets */}
      <div className="glass-card" style={{ padding: 20 }}>
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 12 }}>
          JVM Garbage Collection Engine
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
          {config.jvmPresets.map((preset) => {
            const active = activeProfile?.jvmPreset === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => handlePresetChange(preset.id)}
                className="glass-card glass-card-interactive"
                style={{
                  padding: 14,
                  textAlign: 'left',
                  cursor: 'pointer',
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  background: active
                    ? 'color-mix(in srgb, var(--accent) 14%, rgba(16,22,30,0.8))'
                    : 'rgba(255,255,255,0.03)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontWeight: 700, fontSize: 14, color: '#fff' }}>{preset.name}</span>
                  <span className={`badge ${active ? 'badge-accent' : ''}`}>{preset.badge}</span>
                </div>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.45 }}>
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
