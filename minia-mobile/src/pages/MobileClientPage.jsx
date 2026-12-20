import React from 'react';
import { Gamepad2, Sliders, Crosshair, Sparkles, FileText } from 'lucide-react';
import { generateMobileClientConfig } from '../core/lowEndOptimizer';
import { downloadTextFile } from '../core/mobileApi';

export default function MobileClientPage({ state, onUpdateClientFeatures, notify }) {
  const cf = state.clientFeatures || {};

  const toggle = (key) => onUpdateClientFeatures({ [key]: !cf[key] });
  const setVal = (key, val) => onUpdateClientFeatures({ [key]: val });

  const handleExportClientCfg = () => {
    const content = generateMobileClientConfig(cf, state.settings.lowEndTier);
    downloadTextFile('minia-client.cfg', content);
    notify('Exported minia-client.cfg!', 'success');
  };

  const ToggleRow = ({ label, propKey }) => {
    const on = Boolean(cf[propKey]);
    return (
      <button
        onClick={() => toggle(propKey)}
        className="btn-m"
        style={{
          justifyContent: 'space-between',
          padding: '9px 11px',
          borderColor: on ? 'var(--accent)' : 'var(--border)',
          background: on ? 'rgba(16, 185, 129, 0.14)' : 'rgba(255,255,255,0.025)'
        }}
      >
        <span style={{ fontSize: 12.5 }}>{label}</span>
        <span className={`pill-m ${on ? 'pill-m-accent' : ''}`} style={{ fontSize: 10 }}>
          {on ? 'ON' : 'OFF'}
        </span>
      </button>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
      <div style={{ padding: '0 2px' }}>
        <div className="m-section-title">MINIA Client &amp; Controls</div>
        <div className="m-section-sub">Touch layout, dynamic resolution &amp; built-in PvP HUD</div>
      </div>

      {/* Mobile Touch Controls */}
      <div className="m-card m-card-accent" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontWeight: 700, fontSize: 14.5, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Gamepad2 size={16} style={{ color: 'var(--accent-bright)' }} /> Touch Layout &amp; Gamepad
        </div>

        <div>
          <label style={{ fontSize: 11.5, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Control Scheme</label>
          <select
            className="input-m"
            value={cf.touchScheme || 'dynamic-joystick'}
            onChange={(e) => setVal('touchScheme', e.target.value)}
          >
            <option value="dynamic-joystick" style={{ background: '#0d131d' }}>Dynamic Joystick (Best for PvP)</option>
            <option value="dpad" style={{ background: '#0d131d' }}>Classic D-Pad</option>
            <option value="split" style={{ background: '#0d131d' }}>Pocket Split Controls</option>
          </select>
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
            <span>Button Scale</span>
            <span className="font-mono" style={{ color: 'var(--accent-bright)' }}>{cf.touchScale || 100}%</span>
          </div>
          <input
            type="range"
            min={70}
            max={140}
            step={5}
            value={cf.touchScale || 100}
            onChange={(e) => setVal('touchScale', Number(e.target.value))}
            style={{ width: '100%' }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <ToggleRow label="Haptic Feedback" propKey="touchHaptics" />
          <ToggleRow label="Controller Support" propKey="controllerSupport" />
        </div>
      </div>

      {/* MINIA Graphics & Dynamic Resolution */}
      <div className="m-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Sliders size={15} style={{ color: 'var(--accent-bright)' }} /> MINIA Graphics Pipeline
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
            <span>Dynamic Resolution Scale (FPS Boost)</span>
            <span className="font-mono" style={{ color: 'var(--accent-bright)' }}>{cf.resolutionScale || 65}%</span>
          </div>
          <input
            type="range"
            min={25}
            max={100}
            step={5}
            value={cf.resolutionScale || 65}
            onChange={(e) => setVal('resolutionScale', Number(e.target.value))}
            style={{ width: '100%' }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <ToggleRow label="Fullbright" propKey="fullbright" />
          <ToggleRow label="Dynamic Lights" propKey="dynamicLights" />
          <ToggleRow label="Minimal Particles" propKey="hideBlockBreakParticles" />
          <ToggleRow label="HDR Output" propKey="hdrEnabled" />
        </div>
      </div>

      {/* Built-In PvP & HUD Widgets */}
      <div className="m-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Crosshair size={15} style={{ color: 'var(--accent-bright)' }} /> PvP, HUD &amp; Client Tools
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <ToggleRow label="FPS Counter" propKey="hudFps" />
          <ToggleRow label="Coordinates" propKey="hudCoords" />
          <ToggleRow label="Ping Display" propKey="hudPing" />
          <ToggleRow label="CPS Counter" propKey="hudCps" />
          <ToggleRow label="Keystrokes" propKey="hudKeystrokes" />
          <ToggleRow label="Armor Status" propKey="hudArmor" />
          <ToggleRow label="Corner Minimap" propKey="minimap" />
          <ToggleRow label="Waypoints" propKey="waypoints" />
          <ToggleRow label="Quick Zoom" propKey="quickZoom" />
          <ToggleRow label="Better Chat" propKey="betterChat" />
          <ToggleRow label="Auto-Reconnect" propKey="autoReconnect" />
          <ToggleRow label="Custom Crosshair" propKey="customCrosshair" />
        </div>
      </div>

      {/* Cosmetics + Export */}
      <div className="m-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Sparkles size={15} style={{ color: 'var(--accent-bright)' }} /> Cosmetics &amp; Config
        </div>

        <select
          className="input-m"
          value={cf.cosmeticBack || 'emerald-cape'}
          onChange={(e) => setVal('cosmeticBack', e.target.value)}
        >
          <option value="emerald-cape" style={{ background: '#0d131d' }}>MINIA Emerald Cape</option>
          <option value="minemc-cape" style={{ background: '#0d131d' }}>MineMC Partner Cape</option>
          <option value="dragon-wings" style={{ background: '#0d131d' }}>Dragon Wings</option>
          <option value="none" style={{ background: '#0d131d' }}>None</option>
        </select>

        <button className="btn-m btn-m-accent" onClick={handleExportClientCfg}>
          <FileText size={14} /> Export minia-client.cfg
        </button>
      </div>
    </div>
  );
}
