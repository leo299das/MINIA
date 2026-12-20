import React from 'react';
import {
  Play,
  Package,
  Zap,
  Sliders,
  Layers,
  UserCheck,
  Compass,
  Settings,
  Cpu
} from 'lucide-react';
import SkinAvatar from './SkinAvatar';

const NAV_ITEMS = [
  { id: 'home', label: 'Play', icon: Play },
  { id: 'mods', label: 'Mods & Packs', icon: Package },
  { id: 'client', label: 'Client & HUD', icon: Sliders },
  { id: 'fps', label: 'FPS Boost', icon: Zap },
  { id: 'versions', label: 'Versions', icon: Layers },
  { id: 'accounts', label: 'Accounts', icon: UserCheck },
  { id: 'extras', label: 'Servers & Tools', icon: Compass },
  { id: 'settings', label: 'Settings', icon: Settings }
];

export default function Sidebar({ activePage, onNavigate, activeAccount, sysStats }) {
  return (
    <aside className="sidebar">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div
          style={{
            padding: '2px 10px 8px',
            fontSize: 10.5,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            color: '#64748b'
          }}
        >
          Menu
        </div>

        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`nav-item ${active ? 'active' : ''}`}
            >
              <Icon size={16} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {sysStats && (
          <div className="glass-card" style={{ padding: '10px 12px', borderRadius: 11 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--text-muted)' }}>
                <Cpu size={13} style={{ color: 'var(--accent-bright)' }} /> Memory
              </span>
              <span className="font-mono" style={{ fontSize: 11, color: '#e2e8f0' }}>
                {sysStats.usedRamGB}/{sysStats.totalRamGB} GB
              </span>
            </div>
            <div style={{ height: 4, borderRadius: 99, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${sysStats.ramPercent}%`,
                  height: '100%',
                  background: 'var(--accent)'
                }}
              />
            </div>
          </div>
        )}

        {activeAccount && (
          <button
            onClick={() => onNavigate('accounts')}
            className="glass-card glass-card-interactive"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '9px 11px',
              width: '100%',
              cursor: 'pointer',
              textAlign: 'left',
              borderRadius: 11
            }}
          >
            <SkinAvatar
              preset={activeAccount.skinPreset}
              customSkinPath={activeAccount.customSkinPath}
              size={34}
            />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontSize: 13.5,
                  fontWeight: 700,
                  color: '#fff',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
                {activeAccount.username}
              </div>
              <div style={{ fontSize: 11, color: 'var(--accent-bright)' }}>Local Account</div>
            </div>
          </button>
        )}
      </div>
    </aside>
  );
}
