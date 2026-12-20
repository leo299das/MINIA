import React, { useEffect, useRef } from 'react';

function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [16, 185, 129];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16)
  ];
}

const PRESET_PALETTES = {
  'voxel-aurora': { primary: '#10b981', secondary: '#06b6d4', bgTop: '#050b12', bgBot: '#09151d' },
  'cyber-grid': { primary: '#38bdf8', secondary: '#a855f7', bgTop: '#060714', bgBot: '#0f1029' },
  'nether-ember': { primary: '#f97316', secondary: '#ef4444', bgTop: '#140608', bgBot: '#21090c' },
  'end-crystal': { primary: '#a855f7', secondary: '#ec4899', bgTop: '#090514', bgBot: '#140a24' },
  'sculk-pulse': { primary: '#06b6d4', secondary: '#22c55e', bgTop: '#030b12', bgBot: '#06151c' },
  'dark-obsidian': { primary: '#64748b', secondary: '#334155', bgTop: '#07090e', bgBot: '#0b0e16' }
};

export default function BackdropCanvas({
  preset = 'voxel-aurora',
  accentOverride = '',
  motionEnabled = true,
  particlesEnabled = true
}) {
  const canvasRef = useRef(null);
  const pointerRef = useRef({ x: 0.5, y: 0.5 });

  useEffect(() => {
    const onMove = (e) => {
      pointerRef.current = {
        x: e.clientX / Math.max(1, window.innerWidth),
        y: e.clientY / Math.max(1, window.innerHeight)
      };
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId = null;
    let time = 0;

    const pal = PRESET_PALETTES[preset] || PRESET_PALETTES['voxel-aurora'];
    const [pr, pg, pb] = hexToRgb(accentOverride || pal.primary);
    const [sr, sg, sb] = hexToRgb(pal.secondary);

    const particles = Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      size: 2 + (i % 4) * 2,
      speed: 0.00018 + (i % 5) * 0.00009,
      alpha: 0.14 + (i % 4) * 0.1,
      rot: i * 0.4
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const mx = (pointerRef.current.x - 0.5) * 28;
      const my = (pointerRef.current.y - 0.5) * 20;

      // Base vertical atmospheric gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, pal.bgTop);
      bgGrad.addColorStop(1, pal.bgBot);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Ambient glowing aurora orbs
      const orb1 = ctx.createRadialGradient(
        w * 0.24 + mx,
        h * 0.22 + my,
        10,
        w * 0.24 + mx,
        h * 0.22 + my,
        w * 0.52
      );
      orb1.addColorStop(0, `rgba(${pr}, ${pg}, ${pb}, 0.26)`);
      orb1.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = orb1;
      ctx.fillRect(0, 0, w, h);

      const orb2 = ctx.createRadialGradient(
        w * 0.8 - mx * 0.8,
        h * 0.72 - my * 0.8,
        10,
        w * 0.8 - mx * 0.8,
        h * 0.72 - my * 0.8,
        w * 0.48
      );
      orb2.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, 0.18)`);
      orb2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = orb2;
      ctx.fillRect(0, 0, w, h);

      if (preset === 'cyber-grid') {
        // 3D perspective horizon wireframe floor
        const horizonY = h * 0.52 + my * 0.4;
        ctx.strokeStyle = `rgba(${pr}, ${pg}, ${pb}, 0.22)`;
        ctx.lineWidth = 1;
        for (let i = -14; i <= 14; i++) {
          ctx.beginPath();
          ctx.moveTo(w * 0.5 + i * 24 + mx * 0.5, horizonY);
          ctx.lineTo(w * 0.5 + i * 145 + mx * 1.6, h);
          ctx.stroke();
        }
        const rows = 12;
        const offset = (time * 0.35) % 1;
        for (let r = 0; r < rows; r++) {
          const p = (r + offset) / rows;
          const y = horizonY + Math.pow(p, 1.9) * (h - horizonY);
          ctx.strokeStyle = `rgba(${pr}, ${pg}, ${pb}, ${0.06 + p * 0.24})`;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
      } else if (preset === 'sculk-pulse') {
        // Rippling sonar rings
        const cx = w * 0.62 + mx;
        const cy = h * 0.46 + my;
        for (let i = 0; i < 4; i++) {
          const phase = ((time * 0.22 + i * 0.25) % 1);
          const rad = 40 + phase * Math.max(w, h) * 0.48;
          ctx.strokeStyle = `rgba(${pr}, ${pg}, ${pb}, ${(1 - phase) * 0.26})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (preset !== 'dark-obsidian') {
        // Animated voxel-horizon wave ridges (voxel-aurora / nether-ember / end-crystal)
        for (let layer = 0; layer < 3; layer++) {
          const baseY = h * (0.64 + layer * 0.09) + my * (0.4 + layer * 0.2);
          ctx.beginPath();
          ctx.moveTo(0, h);
          const step = 36;
          for (let x = 0; x <= w + step; x += step) {
            const wave =
              Math.sin(x * 0.0045 + time * (0.6 + layer * 0.2) + layer * 1.8) * (24 - layer * 4) +
              Math.cos(x * 0.009 - time * 0.45) * 10;
            // Stepped voxel look
            const quantized = Math.round((baseY + wave) / 8) * 8;
            ctx.lineTo(x, quantized);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fillStyle =
            layer === 0
              ? `rgba(${pr}, ${pg}, ${pb}, 0.08)`
              : layer === 1
                ? `rgba(${sr}, ${sg}, ${sb}, 0.07)`
                : `rgba(8, 12, 20, 0.55)`;
          ctx.fill();
          ctx.strokeStyle = `rgba(${pr}, ${pg}, ${pb}, ${0.22 - layer * 0.05})`;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      // Floating voxel diamond/square blocks
      if ((particlesEnabled || preset !== 'dark-obsidian') && preset !== 'dark-obsidian') {
        for (const p of particles) {
          if (motionEnabled) {
            p.y -= p.speed;
            if (p.y < -0.05) p.y = 1.05;
          }
          const px = p.x * w + mx * (p.size * 0.14);
          const py = p.y * h + my * (p.size * 0.14);
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(p.rot + time * 0.18);
          ctx.strokeStyle = `rgba(${pr}, ${pg}, ${pb}, ${p.alpha})`;
          ctx.fillStyle = `rgba(${pr}, ${pg}, ${pb}, ${p.alpha * 0.32})`;
          ctx.lineWidth = 1;
          ctx.fillRect(-p.size, -p.size, p.size * 2, p.size * 2);
          ctx.strokeRect(-p.size, -p.size, p.size * 2, p.size * 2);
          ctx.restore();
        }
      }

      if (motionEnabled) {
        time += 0.014;
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [preset, accentOverride, motionEnabled, particlesEnabled]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: '100%',
        height: '100%',
        display: 'block'
      }}
    />
  );
}
