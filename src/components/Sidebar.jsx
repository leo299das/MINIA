import React from 'react';
import {
  Flame,
  Compass,
  Blocks,
  UserSquare2,
  Store,
  Gauge,
  SlidersHorizontal,
  Server,
  Shield,
  Paintbrush2,
  Play
} from 'lucide-react';

const RAIL_TOP = [
  { id: 'home', short: 'Home', label: 'Home Arena', icon: Compass },
  { id: 'versions', short: 'Profiles', label: 'Profiles & Versions', icon: Blocks },
  { id: 'mods', short: 'Mods', label: 'Mods, Packs & PvP Packs', icon: Flame },
  { id: 'wardrobe', short: 'Skins', label: '3D Skin Wardrobe', icon: UserSquare2 },
  { id: 'market', short: 'Market', label: 'MINIA Market', icon: Store },
  { id: 'fps', short: 'FPS', label: 'FPS Boost Lab', icon: Gauge },
  { id: 'features', short: 'HUD', label: 'Client & PvP HUD', icon: SlidersHorizontal }
];

const RAIL_BOTTOM = [
  { id: 'extras', short: 'Servers', label: 'Servers & Worlds', icon: Server },
  { id: 'accounts', short: 'Accounts', label: 'Microsoft & Local Accounts', icon: Shield },
  { id: 'settings', short: 'Theme', label: 'Themes & Settings', icon: Paintbrush2 }
];

export default function Sidebar({ activePage, onNavigate, onQuickLaunch, isRunning }) {
  return (
    <aside className="icon-rail" aria-label="Main navigation">
      <div className="rail-group">
        {RAIL_TOP.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`rail-btn ${active ? 'active' : ''}`}
              aria-label={item.label}
              title={item.label}
            >
              <Icon size={17} strokeWidth={2.2} />
              <span className="rail-label">{item.short}</span>
            </button>
          );
        })}
      </div>

      <div className="rail-group">
        <div style={{ width: 34, height: 1, background: 'rgba(255, 255, 255, 0.1)', margin: '2px 0' }} />
        {RAIL_BOTTOM.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`rail-btn ${active ? 'active' : ''}`}
              aria-label={item.label}
              title={item.label}
            >
              <Icon size={17} strokeWidth={2.2} />
              <span className="rail-label">{item.short}</span>
            </button>
          );
        })}

        {onQuickLaunch && (
          <button
            type="button"
            onClick={onQuickLaunch}
            disabled={isRunning}
            className="rail-btn"
            style={{
              marginTop: 4,
              background: isRunning
                ? 'rgba(239, 68, 68, 0.25)'
                : 'linear-gradient(135deg, var(--accent-bright), var(--accent))',
              color: isRunning ? '#fca5a5' : '#031509',
              boxShadow: '0 6px 18px -4px var(--accent-glow)'
            }}
            aria-label="Quick Launch Active Profile"
            title={isRunning ? 'Game Running' : 'Quick Launch'}
          >
            <Play size={16} fill="currentColor" />
            <span className="rail-label" style={{ color: 'inherit', fontWeight: 800 }}>
              {isRunning ? 'Live' : 'Play'}
            </span>
          </button>
        )}
      </div>
    </aside>
  );
}
