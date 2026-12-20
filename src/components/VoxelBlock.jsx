import React from 'react';

const BLOCK_STYLES = {
  emerald: { top: '#6ee7b7', left: '#10b981', right: '#047857', accent: '#a7f3d0' },
  diamond: { top: '#67e8f9', left: '#06b6d4', right: '#0e7490', accent: '#cffafe' },
  grass: { top: '#4ade80', left: '#854d0e', right: '#713f12', accent: '#22c55e' },
  nether: { top: '#fb923c', left: '#dc2626', right: '#7f1d1d', accent: '#fde047' },
  ender: { top: '#d8b4fe', left: '#9333ea', right: '#581c87', accent: '#f3e8ff' }
};

export default function VoxelBlock({ variant = 'emerald', size = 48, className = '' }) {
  const pal = BLOCK_STYLES[variant] || BLOCK_STYLES.emerald;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      style={{ filter: `drop-shadow(0 8px 16px rgba(0,0,0,0.45))` }}
    >
      {/* Top face */}
      <polygon points="32,6 58,20 32,34 6,20" fill={pal.top} />
      {/* Left face */}
      <polygon points="6,20 32,34 32,58 6,44" fill={pal.left} />
      {/* Right face */}
      <polygon points="58,20 32,34 32,58 58,44" fill={pal.right} />
      {/* Grass lip or ore pixels */}
      {variant === 'grass' ? (
        <>
          <polygon points="6,20 32,34 32,40 6,26" fill="#22c55e" />
          <polygon points="58,20 32,34 32,40 58,26" fill="#16a34a" />
        </>
      ) : (
        <>
          <rect x="16" y="34" width="5" height="5" fill={pal.accent} opacity="0.85" />
          <rect x="42" y="32" width="5" height="5" fill={pal.accent} opacity="0.7" />
          <rect x="28" y="16" width="6" height="4" fill={pal.accent} opacity="0.65" />
        </>
      )}
      {/* Crisp isometric edges */}
      <polyline
        points="32,6 58,20 58,44 32,58 6,44 6,20 32,6"
        fill="none"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="1.5"
      />
    </svg>
  );
}
