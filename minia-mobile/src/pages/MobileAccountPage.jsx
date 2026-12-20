import React, { useState } from 'react';
import { UserPlus, Trash2, CheckCircle2, ImagePlus, Server, Palette } from 'lucide-react';
import SkinAvatar from '../components/SkinAvatar';

const SKIN_PRESETS = ['steve', 'alex', 'creeper', 'enderman', 'knight'];
const BACKGROUNDS = [
  { id: 'minemc-2.jpg', label: 'MineMC Hub' },
  { id: 'minemc-5.jpg', label: 'Panoramic' },
  { id: 'minemc-1.jpg', label: 'Garden' },
  { id: 'none', label: 'Solid Dark' }
];

export default function MobileAccountPage({
  state,
  activeAccount,
  onAddAccount,
  onSelectAccount,
  onDeleteAccount,
  onAddServer,
  onDeleteServer,
  onUpdateSettings,
  notify
}) {
  const [username, setUsername] = useState('');
  const [skinPreset, setSkinPreset] = useState('steve');
  const [customSkin, setCustomSkin] = useState('');
  const [srvAddr, setSrvAddr] = useState('');

  const handleSkinUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCustomSkin(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleCreateAccount = (e) => {
    e.preventDefault();
    try {
      onAddAccount({ username, skinPreset, customSkinDataUrl: customSkin });
      setUsername('');
      setCustomSkin('');
      notify(`Created account ${username}!`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleAddServer = (e) => {
    e.preventDefault();
    if (!srvAddr.trim()) return;
    const [host, port] = srvAddr.trim().split(':');
    onAddServer({ name: host, address: host, port: Number(port) || 25565 });
    setSrvAddr('');
    notify(`Added server ${host}`, 'success');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
      <div style={{ padding: '0 2px' }}>
        <div className="m-section-title">Accounts &amp; Servers</div>
        <div className="m-section-sub">Local profiles, skins, multiplayer &amp; backdrop theme</div>
      </div>

      {/* Create Local Account */}
      <form onSubmit={handleCreateAccount} className="m-card m-card-accent" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontWeight: 700, fontSize: 14.5, display: 'flex', alignItems: 'center', gap: 6 }}>
          <UserPlus size={16} style={{ color: 'var(--accent-bright)' }} /> Create Local Account
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <SkinAvatar preset={skinPreset} customSkinDataUrl={customSkin} size={46} />
          <input
            className="input-m"
            placeholder="Username (2-16 chars)"
            maxLength={16}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {SKIN_PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              className={skinPreset === p && !customSkin ? 'btn-m btn-m-accent' : 'btn-m'}
              style={{ padding: '5px 10px', fontSize: 11, textTransform: 'capitalize' }}
              onClick={() => { setSkinPreset(p); setCustomSkin(''); }}
            >
              {p}
            </button>
          ))}
          <label className="btn-m" style={{ padding: '5px 10px', fontSize: 11 }}>
            <ImagePlus size={12} /> Skin PNG
            <input type="file" accept="image/png" hidden onChange={handleSkinUpload} />
          </label>
        </div>

        <button type="submit" className="btn-play-mobile" style={{ padding: '11px' }}>
          Add Account
        </button>
      </form>

      {/* Accounts List */}
      <div className="m-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontWeight: 700, fontSize: 14 }}>Saved Accounts</div>
        {state.accounts.map((acc) => {
          const active = acc.id === activeAccount?.id;
          return (
            <div
              key={acc.id}
              onClick={() => onSelectAccount(acc.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '9px 11px',
                borderRadius: 10,
                border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                background: active ? 'rgba(16, 185, 129, 0.12)' : 'rgba(255,255,255,0.025)',
                cursor: 'pointer'
              }}
            >
              <SkinAvatar preset={acc.skinPreset} customSkinDataUrl={acc.customSkinDataUrl} size={36} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <span>{acc.username}</span>
                  {active && <CheckCircle2 size={13} style={{ color: 'var(--accent-bright)' }} />}
                </div>
                <div className="font-mono" style={{ fontSize: 10, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {acc.uuid}
                </div>
              </div>
              {state.accounts.length > 1 && (
                <button
                  className="btn-m"
                  style={{ padding: 6, color: '#fca5a5' }}
                  onClick={(e) => { e.stopPropagation(); onDeleteAccount(acc.id); }}
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Servers */}
      <div className="m-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Server size={14} style={{ color: 'var(--accent-bright)' }} /> Multiplayer Servers
        </div>
        <form onSubmit={handleAddServer} style={{ display: 'flex', gap: 6 }}>
          <input
            className="input-m font-mono"
            placeholder="Add IP (e.g. play.server.net)"
            value={srvAddr}
            onChange={(e) => setSrvAddr(e.target.value)}
          />
          <button type="submit" className="btn-m btn-m-accent">Add</button>
        </form>
        {state.servers.map((s) => (
          <div
            key={s.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '9px 11px',
              borderRadius: 10,
              background: 'rgba(255,255,255,0.025)',
              border: '1px solid var(--border)'
            }}
          >
            <div>
              <div style={{ fontWeight: 600, fontSize: 13 }}>
                {s.name} {s.partner && <span className="pill-m pill-m-accent" style={{ fontSize: 9 }}>PARTNER</span>}
              </div>
              <div className="font-mono" style={{ fontSize: 11, color: 'var(--muted)' }}>{s.address}:{s.port}</div>
            </div>
            {!s.partner && (
              <button className="btn-m" style={{ padding: 6, color: '#fca5a5' }} onClick={() => onDeleteServer(s.id)}>
                <Trash2 size={12} />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Background Selector */}
      <div className="m-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Palette size={14} style={{ color: 'var(--accent-bright)' }} /> Background Theme
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
          {BACKGROUNDS.map((bg) => (
            <button
              key={bg.id}
              className={state.settings.backgroundImage === bg.id ? 'btn-m btn-m-accent' : 'btn-m'}
              style={{ padding: '7px 4px', fontSize: 11 }}
              onClick={() => onUpdateSettings({ backgroundImage: bg.id })}
            >
              {bg.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
