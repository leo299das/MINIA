import React, { useEffect, useRef, useState } from 'react';

const PRESET_FACES = {
  steve: { skin: '#d2996c', hair: '#4a2c16', eyes: '#3b4cca', mouth: '#8d5524', hat: '#4a2c16' },
  alex: { skin: '#eab88f', hair: '#d97706', eyes: '#15803d', mouth: '#b45309', hat: '#b45309' },
  creeper: { skin: '#22c55e', hair: '#16a34a', eyes: '#090d12', mouth: '#090d12', hat: '#15803d' },
  enderman: { skin: '#111827', hair: '#030712', eyes: '#d946ef', mouth: '#1f2937', hat: '#030712' },
  knight: { skin: '#cbd5e1', hair: '#64748b', eyes: '#38bdf8', mouth: '#334155', hat: '#475569' }
};

export default function SkinAvatar({
  preset = 'steve',
  customSkinPath = '',
  skinUrl = '',
  size = 40,
  className = ''
}) {
  const canvasRef = useRef(null);
  const [skinDataUrl, setSkinDataUrl] = useState(null);

  useEffect(() => {
    let active = true;
    if (customSkinPath && window.maniaAPI?.readFileDataUrl) {
      window.maniaAPI
        .readFileDataUrl(customSkinPath)
        .then((url) => {
          if (active) setSkinDataUrl(url);
        })
        .catch(() => {
          if (active) setSkinDataUrl(null);
        });
    } else if (skinUrl) {
      setSkinDataUrl(skinUrl);
    } else {
      setSkinDataUrl(null);
    }
    return () => {
      active = false;
    };
  }, [customSkinPath, skinUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const drawPreset = () => {
      const pal = PRESET_FACES[preset] || PRESET_FACES.steve;
      const px = 8;
      ctx.fillStyle = pal.skin;
      ctx.fillRect(0, 0, 64, 64);

      ctx.fillStyle = pal.hair;
      ctx.fillRect(0, 0, 64, 16);
      if (preset !== 'creeper' && preset !== 'enderman') {
        ctx.fillRect(0, 16, 8, 8);
        ctx.fillRect(56, 16, 8, 8);
      }

      if (preset === 'creeper') {
        ctx.fillStyle = pal.eyes;
        ctx.fillRect(1 * px, 2 * px, 2 * px, 2 * px);
        ctx.fillRect(5 * px, 2 * px, 2 * px, 2 * px);
        ctx.fillRect(3 * px, 4 * px, 2 * px, 2 * px);
        ctx.fillRect(2 * px, 5 * px, 1 * px, 3 * px);
        ctx.fillRect(5 * px, 5 * px, 1 * px, 3 * px);
        ctx.fillRect(3 * px, 5 * px, 2 * px, 2 * px);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(1 * px, 4 * px, 2 * px, 1 * px);
        ctx.fillRect(5 * px, 4 * px, 2 * px, 1 * px);
        ctx.fillStyle = pal.eyes;
        ctx.fillRect(2 * px, 4 * px, 1 * px, 1 * px);
        ctx.fillRect(5 * px, 4 * px, 1 * px, 1 * px);
        ctx.fillStyle = pal.mouth;
        ctx.fillRect(3 * px, 6 * px, 2 * px, 1 * px);
      }
    };

    if (skinDataUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.clearRect(0, 0, 64, 64);
        ctx.drawImage(img, 8, 8, 8, 8, 0, 0, 64, 64);
        ctx.drawImage(img, 40, 8, 8, 8, 0, 0, 64, 64);
      };
      img.onerror = drawPreset;
      img.src = skinDataUrl;
      return;
    }

    drawPreset();
  }, [preset, skinDataUrl]);

  return (
    <canvas
      ref={canvasRef}
      width={64}
      height={64}
      className={className}
      style={{
        width: size,
        height: size,
        borderRadius: Math.max(8, Math.round(size * 0.2)),
        imageRendering: 'pixelated',
        border: '1px solid rgba(255,255,255,0.18)',
        boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
        flexShrink: 0
      }}
    />
  );
}
