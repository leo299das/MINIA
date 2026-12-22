import React, { useEffect, useRef, useState } from 'react';
import { SkinViewer, IdleAnimation, WalkingAnimation } from 'skinview3d';

const PRESET_COLORS = {
  steve: {
    skin: '#d2996c',
    hair: '#4a2c16',
    eyes: '#3b4cca',
    shirt: '#0284c7',
    pants: '#312e81',
    shoes: '#334155'
  },
  alex: {
    skin: '#eab88f',
    hair: '#d97706',
    eyes: '#15803d',
    shirt: '#16a34a',
    pants: '#57534e',
    shoes: '#292524'
  },
  creeper: {
    skin: '#22c55e',
    hair: '#15803d',
    eyes: '#090d12',
    shirt: '#16a34a',
    pants: '#14532d',
    shoes: '#052e16'
  },
  enderman: {
    skin: '#111827',
    hair: '#030712',
    eyes: '#e879f9',
    shirt: '#0f172a',
    pants: '#020617',
    shoes: '#020617'
  },
  knight: {
    skin: '#cbd5e1',
    hair: '#475569',
    eyes: '#38bdf8',
    shirt: '#64748b',
    pants: '#334155',
    shoes: '#1e293b'
  }
};

function buildPresetSkinDataUrl(preset) {
  const pal = PRESET_COLORS[preset] || PRESET_COLORS.steve;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // Head
  ctx.fillStyle = pal.skin;
  ctx.fillRect(0, 0, 32, 16);
  ctx.fillStyle = pal.hair;
  ctx.fillRect(8, 0, 8, 8);
  ctx.fillRect(24, 8, 8, 8);
  ctx.fillRect(8, 8, 8, 2);
  ctx.fillRect(0, 8, 8, 3);
  ctx.fillRect(16, 8, 8, 3);
  if (preset === 'creeper') {
    ctx.fillStyle = '#090d12';
    ctx.fillRect(9, 10, 2, 2);
    ctx.fillRect(13, 10, 2, 2);
    ctx.fillRect(11, 12, 2, 2);
    ctx.fillRect(10, 13, 1, 3);
    ctx.fillRect(13, 13, 1, 3);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(9, 11, 2, 1);
    ctx.fillRect(13, 11, 2, 1);
    ctx.fillStyle = pal.eyes;
    ctx.fillRect(10, 11, 1, 1);
    ctx.fillRect(13, 11, 1, 1);
    ctx.fillStyle = '#7c4a26';
    ctx.fillRect(11, 14, 2, 1);
  }

  // Torso
  ctx.fillStyle = pal.shirt;
  ctx.fillRect(16, 16, 24, 16);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(20, 20, 8, 2);

  // Arms
  ctx.fillStyle = pal.shirt;
  ctx.fillRect(40, 16, 16, 8);
  ctx.fillRect(32, 48, 16, 8);
  ctx.fillStyle = pal.skin;
  ctx.fillRect(40, 24, 16, 8);
  ctx.fillRect(32, 56, 16, 8);

  // Legs
  ctx.fillStyle = pal.pants;
  ctx.fillRect(0, 16, 16, 13);
  ctx.fillRect(16, 48, 16, 13);
  ctx.fillStyle = pal.shoes;
  ctx.fillRect(0, 29, 16, 3);
  ctx.fillRect(16, 61, 16, 3);

  return c.toDataURL('image/png');
}

const CAPE_PALETTES = {
  'emerald-cape': { bg: '#052e22', border: '#10b981', emblem: '#34d399' },
  'minemc-cape': { bg: '#082f49', border: '#38bdf8', emblem: '#e0f2fe' },
  'void-cloak': { bg: '#2e1065', border: '#a855f7', emblem: '#f0abfc' },
  'crimson-cape': { bg: '#450a0a', border: '#ef4444', emblem: '#fb923c' },
  'aether-wings': { bg: '#042f2e', border: '#2dd4bf', emblem: '#99f6e4' },
  'fast-cape': { bg: '#052e16', border: '#22c55e', emblem: '#86efac' }
};

function buildCapeDataUrl(cloakId) {
  if (!cloakId || cloakId === 'none') return null;
  const pal = CAPE_PALETTES[cloakId] || CAPE_PALETTES['emerald-cape'];
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 32;
  const ctx = c.getContext('2d');
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, 64, 32);

  // Cape front (1,1,10,16) + back (12,1,10,16) with smooth shaded gradient & V-chevron emblem
  for (const ox of [1, 12]) {
    const grad = ctx.createLinearGradient(0, 1, 0, 17);
    grad.addColorStop(0, pal.border);
    grad.addColorStop(0.55, pal.bg);
    grad.addColorStop(1, '#040812');
    ctx.fillStyle = pal.border;
    ctx.fillRect(ox, 1, 10, 16);
    ctx.fillStyle = grad;
    ctx.fillRect(ox + 1, 2, 8, 14);
    ctx.fillStyle = pal.emblem;
    ctx.fillRect(ox + 2, 5, 1, 1); ctx.fillRect(ox + 7, 5, 1, 1);
    ctx.fillRect(ox + 3, 6, 1, 1); ctx.fillRect(ox + 6, 6, 1, 1);
    ctx.fillRect(ox + 4, 7, 2, 1);
    ctx.fillRect(ox + 4, 10, 2, 1);
    ctx.fillStyle = pal.border;
    ctx.fillRect(ox + 2, 14, 6, 1);
  }
  return c.toDataURL('image/png');
}

export default function Character3D({
  preset = 'steve',
  customSkinPath = '',
  skinUrl = '',
  cloak = 'emerald-cape',
  hat = 'none',
  aura = 'none',
  width = 220,
  height = 280,
  interactive = true,
  animate = true,
  walkMode = false
}) {
  const canvasRef = useRef(null);
  const viewerRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);

  // Initialize SkinViewer once on mount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let viewer = null;
    try {
      viewer = new SkinViewer({
        canvas,
        width,
        height,
        fov: 42,
        zoom: 0.86,
        enableControls: interactive
      });
      if (viewer.controls) {
        viewer.controls.enableZoom = false;
        viewer.controls.enablePan = false;
      }
      // Position at crisp front-3/4 angle facing the user
      viewer.playerObject.rotation.y = 0.38;
      viewer.globalLight.intensity = 2.6;
      viewer.cameraLight.intensity = 1.1;
      viewerRef.current = viewer;
    } catch {
      setWebglFailed(true);
    }

    return () => {
      if (viewer) {
        try {
          viewer.dispose();
        } catch {
          // ignore
        }
      }
      viewerRef.current = null;
    };
  }, [interactive]);

  // Resize handler
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    viewer.setSize(width, height);
  }, [width, height]);

  // Animation state
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    if (!animate) {
      viewer.animation = null;
      return;
    }
    const anim = walkMode ? new WalkingAnimation() : new IdleAnimation();
    anim.speed = walkMode ? 0.85 : 0.75;
    viewer.animation = anim;
  }, [animate, walkMode]);

  // Skin texture loading
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    let active = true;

    const loadSrc = (src) => {
      if (!active || !viewerRef.current) return;
      viewerRef.current.loadSkin(src, { model: preset === 'alex' ? 'slim' : 'auto-detect' }).catch(() => {
        if (active && viewerRef.current) {
          viewerRef.current.loadSkin(buildPresetSkinDataUrl(preset)).catch(() => {});
        }
      });
    };

    if (customSkinPath && window.maniaAPI?.readFileDataUrl) {
      window.maniaAPI
        .readFileDataUrl(customSkinPath)
        .then((url) => {
          loadSrc(url || buildPresetSkinDataUrl(preset));
        })
        .catch(() => {
          loadSrc(buildPresetSkinDataUrl(preset));
        });
    } else if (skinUrl) {
      loadSrc(skinUrl);
    } else {
      loadSrc(buildPresetSkinDataUrl(preset));
    }

    return () => {
      active = false;
    };
  }, [preset, customSkinPath, skinUrl]);

  // Cape / Wings loading
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const capeUrl = buildCapeDataUrl(cloak);
    if (!capeUrl) {
      viewer.resetCape();
      return;
    }
    const backEquipment = cloak === 'aether-wings' ? 'elytra' : 'cape';
    viewer.loadCape(capeUrl, { backEquipment }).catch(() => {});
  }, [cloak]);

  if (webglFailed) {
    return (
      <div
        style={{
          width,
          height,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-muted)',
          fontSize: 12
        }}
      >
        3D Preview Unavailable
      </div>
    );
  }

  const auraShadow =
    aura === 'emerald'
      ? 'drop-shadow(0 0 18px rgba(16, 185, 129, 0.52))'
      : aura === 'crimson'
        ? 'drop-shadow(0 0 18px rgba(239, 68, 68, 0.52))'
        : 'drop-shadow(0 14px 20px rgba(0, 0, 0, 0.55))';

  return (
    <div style={{ position: 'relative', width, height, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {hat && hat !== 'none' && (
        <div
          style={{
            position: 'absolute',
            top: 8,
            zIndex: 4,
            padding: '2px 9px',
            borderRadius: 999,
            fontSize: 10,
            fontWeight: 800,
            background: hat === 'emerald-crown' ? 'rgba(16,185,129,0.22)' : 'rgba(251,191,36,0.24)',
            border: hat === 'emerald-crown' ? '1px solid #34d399' : '1px solid #fde047',
            color: hat === 'emerald-crown' ? '#6ee7b7' : '#fef08a',
            pointerEvents: 'none'
          }}
        >
          {hat === 'emerald-crown' ? '✦ EMERALD CROWN' : '♛ CHAMPION CROWN'}
        </div>
      )}
      <canvas
        ref={canvasRef}
        style={{
          width,
          height,
          cursor: interactive ? 'grab' : 'default',
          filter: auraShadow,
          display: 'block'
        }}
        title={interactive ? 'Drag to rotate 360°' : undefined}
      />
    </div>
  );
}
