import React, { useState } from 'react';
import { Minus, Square, X, Terminal, Cpu, ShieldCheck, Globe, Coins } from 'lucide-react';
import SkinAvatar from './SkinAvatar';

export default function TitleBar({
  gameState,
  activeAccount,
  sysStats,
  coins = 150,
  onOpenConsole,
  onNavigate
}) {
  const [maximized, setMaximized] = useState(false);

  const handleToggleMax = async () => {
    const next = await window.maniaAPI.windowMaximize();
    setMaximized(next);
  };

  const isMsa = activeAccount?.type === 'microsoft';

  return (
    <div className="titlebar">
      {/* Brand + Partner Chip */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <img
            src="./minia-logo.png"
            alt="MINIA"
            width={24}
            height={24}
            style={{ borderRadius: 6, objectFit: 'cover' }}
          />
          <span style={{ fontWeight: 800, fontSize: 13.5, letterSpacing: '0.06em', color: '#f8fafc' }}>
            MINIA <span style={{ color: 'var(--accent-bright)' }}>LAUNCHER</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('extras')}
          className="badge"
          style={{
            padding: '4px 10px',
            fontSize: 11,
            cursor: 'pointer',
            borderColor: 'var(--border-subtle)',
            WebkitAppRegion: 'no-drag'
          }}
          title="MineMC Official Partner Network"
        >
          <span className="pulse-dot" />
          <Globe size={11} style={{ color: 'var(--accent-bright)' }} />
          <span className="font-mono">play.minemc.sbs</span>
        </button>
      </div>

      {/* Right Status Pills & Window Controls */}
      <div className="titlebar-controls">
        {sysStats?.totalRamMB && (
          <span className="badge font-mono" style={{ fontSize: 11, padding: '4px 9px' }}>
            <Cpu size={11} style={{ color: 'var(--accent-bright)' }} />
            {Math.round(sysStats.totalRamMB / 1024)} GB
          </span>
        )}

        <button
          type="button"
          onClick={() => onNavigate('market')}
          className="coins-pill"
          style={{ padding: '4px 10px', fontSize: 11.5 }}
          title="Open MINIA Market"
        >
          <Coins size={12} />
          <span className="font-mono">{coins}</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('accounts')}
          className="badge"
          style={{
            cursor: 'pointer',
            padding: '3px 10px 3px 5px',
            fontSize: 11.5,
            borderColor: isMsa ? 'rgba(56, 189, 248, 0.45)' : 'var(--border-subtle)',
            background: isMsa ? 'rgba(14, 165, 233, 0.14)' : 'rgba(255,255,255,0.06)'
          }}
          title="Manage Microsoft & Offline accounts"
        >
          <SkinAvatar
            preset={activeAccount?.skinPreset}
            customSkinPath={activeAccount?.customSkinPath}
            skinUrl={activeAccount?.skinUrl}
            size={20}
          />
          <span style={{ fontWeight: 700, color: '#f8fafc' }}>{activeAccount?.username || 'Steve'}</span>
          {isMsa && (
            <ShieldCheck size={12} style={{ color: '#38bdf8' }} title="Microsoft Verified" />
          )}
        </button>

        {gameState?.running && (
          <button
            type="button"
            onClick={onOpenConsole}
            className="badge badge-accent"
            style={{ cursor: 'pointer', padding: '4px 10px' }}
            title="View live game console"
          >
            <Terminal size={11} />
            LIVE
          </button>
        )}

        <button
          type="button"
          className="win-btn"
          onClick={() => window.maniaAPI.windowMinimize()}
          title="Minimize"
        >
          <Minus size={14} />
        </button>
        <button
          type="button"
          className="win-btn"
          onClick={handleToggleMax}
          title={maximized ? 'Restore' : 'Maximize'}
        >
          <Square size={12} />
        </button>
        <button
          type="button"
          className="win-btn close"
          onClick={() => window.maniaAPI.windowClose()}
          title="Close"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
