import React, { useEffect, useRef } from 'react';

const THEME_PALETTES = {
  overworld: ['#4ade80', '#22c55e', '#a3e635', '#34d399'],
  nether: ['#fb923c', '#f97316', '#ef4444', '#fbbf24'],
  end: ['#c084fc', '#a855f7', '#e879f9', '#38bdf8'],
  deepdark: ['#22d3ee', '#06b6d4', '#38bdf8', '#0ea5e9']
};

export default function ParticleCanvas({ theme = 'overworld', enabled = true }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let animId;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const onResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const colors = THEME_PALETTES[theme] || THEME_PALETTES.overworld;
    const count = 38;
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: 3 + Math.random() * 6,
      vx: (Math.random() - 0.5) * 0.35,
      vy: theme === 'nether' ? -(0.35 + Math.random() * 0.65) : -(0.15 + Math.random() * 0.4),
      alpha: 0.15 + Math.random() * 0.45,
      color: colors[Math.floor(Math.random() * colors.length)],
      square: Math.random() > 0.35,
      pulse: Math.random() * Math.PI * 2
    }));

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.pulse += 0.03;

        if (p.y < -20) {
          p.y = height + 20;
          p.x = Math.random() * width;
        }
        if (p.x < -20) p.x = width + 20;
        if (p.x > width + 20) p.x = -20;

        const glowAlpha = p.alpha * (0.7 + 0.3 * Math.sin(p.pulse));
        ctx.save();
        ctx.globalAlpha = glowAlpha;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;

        if (p.square) {
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
    };
  }, [theme, enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 1
      }}
    />
  );
}
