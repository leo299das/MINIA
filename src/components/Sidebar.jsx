import React from 'react';
import {
  Home,
  Layers,
  Package,
  Shirt,
  ShoppingBag,
  Sparkles,
  Zap,
  Globe,
  UserCheck,
  Palette,
  Play
} from 'lucide-react';

const RAIL_TOP = [
  { id: 'home', label: 'Home Arena', icon: Home },
  { id: 'versions', label: 'Profiles & Versions', icon: Layers },
  { id: 'mods', label: 'Mods, Packs & PvP Packs', icon: Package },
  { id: 'wardrobe', label: '3D Skin Wardrobe', icon: Shirt },
  { id: 'market', label: 'MINIA Market', icon: ShoppingBag },
  { id: 'fps', label: 'FPS Boost Lab', icon: Zap },
  { id: 'features', label: 'Client & PvP HUD', icon: Sparkles }
];

const RAIL_BOTTOM = [
  { id: 'extras', label: 'Servers & Worlds', icon: Globe },
  { id: 'accounts', label: 'Microsoft & Local Accounts', icon: UserCheck },
  { id: 'settings', label: 'Themes & Settings', icon: Palette }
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
            >
              <Icon size={19} />
              <span className="rail-tooltip">{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="rail-group">
        <div style={{ width: 28, height: 1, background: 'rgba(255, 255, 255, 0.1)', marginBottom: 2 }} />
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
            >
              <Icon size={19} />
              <span className="rail-tooltip">{item.label}</span>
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
          >
            <Play size={18} fill="currentColor" />
            <span className="rail-tooltip">{isRunning ? 'Game Running' : 'Quick Launch'}</span>
          </button>
        )}
      </div>
    </aside>
  );
}
