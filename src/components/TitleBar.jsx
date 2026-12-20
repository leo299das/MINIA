import React, { useState } from 'react';
import { Minus, Square, X, Terminal } from 'lucide-react';

export default function TitleBar({ gameState, onOpenConsole }) {
  const [maximized, setMaximized] = useState(false);

  const handleMax = async () => {
    const res = await window.maniaAPI.windowMaximize();
    setMaximized(res);
  };

  return (
    <header className="titlebar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <img
          src="./minia-logo.png"
          alt="MINIA"
          style={{ width: 22, height: 22, borderRadius: 6, objectFit: 'cover' }}
        />
        <span style={{ fontSize: 13.5, fontWeight: 700, color: '#fff', letterSpacing: '0.02em' }}>
          MINIA Launcher
        </span>
        <span className="badge" style={{ fontSize: 10.5, padding: '2px 8px' }}>
          v1.0
        </span>
      </div>

      <div className="titlebar-controls">
        {gameState?.running && (
          <button
            onClick={onOpenConsole}
            className="badge badge-accent"
            style={{ cursor: 'pointer', marginRight: 8, padding: '4px 10px' }}
            title="View live game console"
          >
            <Terminal size={12} />
            <span>Game Running</span>
          </button>
        )}
        <button className="win-btn" onClick={() => window.maniaAPI.windowMinimize()} title="Minimize">
          <Minus size={14} />
        </button>
        <button className="win-btn" onClick={handleMax} title={maximized ? 'Restore' : 'Maximize'}>
          <Square size={12} />
        </button>
        <button className="win-btn close" onClick={() => window.maniaAPI.windowClose()} title="Close">
          <X size={15} />
        </button>
      </div>
    </header>
  );
}
