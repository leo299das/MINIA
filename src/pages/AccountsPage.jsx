import React, { useState } from 'react';
import { UserPlus, Trash2, CheckCircle2, ImagePlus, Shield } from 'lucide-react';
import SkinAvatar from '../components/SkinAvatar';

const SKIN_PRESETS = [
  { id: 'steve', label: 'Steve' },
  { id: 'alex', label: 'Alex' },
  { id: 'creeper', label: 'Creeper' },
  { id: 'enderman', label: 'Enderman' },
  { id: 'knight', label: 'Knight' }
];

export default function AccountsPage({
  state,
  activeAccount,
  onRefreshState,
  notify
}) {
  const [username, setUsername] = useState('');
  const [skinPreset, setSkinPreset] = useState('steve');
  const [customSkinPath, setCustomSkinPath] = useState('');

  const handlePickSkin = async () => {
    const file = await window.maniaAPI.pickSkinFile();
    if (file) setCustomSkinPath(file);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const next = await window.maniaAPI.addAccount({ username, skinPreset, customSkinPath });
      onRefreshState(next);
      setUsername('');
      setCustomSkinPath('');
      notify(`Created local account "${username}"!`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleSelect = async (id) => {
    const next = await window.maniaAPI.setActiveAccount(id);
    onRefreshState(next);
    notify('Switched active local account.', 'info');
  };

  const handleDelete = async (id) => {
    try {
      const next = await window.maniaAPI.deleteAccount(id);
      onRefreshState(next);
      notify('Account removed.', 'info');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleUpdateSkinPreset = async (acc, preset) => {
    const next = await window.maniaAPI.updateAccount(acc.id, { skinPreset: preset, customSkinPath: '' });
    onRefreshState(next);
  };

  const handleUploadSkinForExisting = async (acc) => {
    const file = await window.maniaAPI.pickSkinFile();
    if (!file) return;
    const next = await window.maniaAPI.updateAccount(acc.id, { customSkinPath: file });
    onRefreshState(next);
    notify(`Updated skin for ${acc.username}`, 'success');
  };

  return (
    <div className="animate-page" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div>
        <h2 className="page-title">Local Accounts</h2>
        <p className="page-subtitle">
          Create &amp; switch offline Java Edition accounts with deterministic UUIDs and custom skin avatars.
        </p>
      </div>

      {/* Add Account Form */}
      <form
        onSubmit={handleCreate}
        className="glass-card"
        style={{ padding: 20, borderColor: 'var(--border-glow)', display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
          <UserPlus size={17} style={{ color: 'var(--accent-bright)' }} /> Create Local Offline Account
        </div>

        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <SkinAvatar preset={skinPreset} customSkinPath={customSkinPath} size={64} />

          <div style={{ flex: 1, minWidth: 220, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              className="input-dark"
              placeholder="Minecraft Username (2-16 chars, e.g. MiniaPro)"
              maxLength={16}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {SKIN_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSkinPreset(p.id);
                    setCustomSkinPath('');
                  }}
                  className={skinPreset === p.id && !customSkinPath ? 'btn-accent' : 'btn-secondary'}
                  style={{ padding: '5px 10px', fontSize: 12 }}
                >
                  {p.label}
                </button>
              ))}
              <button type="button" className="btn-secondary" style={{ padding: '5px 10px', fontSize: 12 }} onClick={handlePickSkin}>
                <ImagePlus size={13} /> {customSkinPath ? 'Custom PNG Loaded' : 'Upload Skin PNG'}
              </button>
            </div>
          </div>

          <button type="submit" className="btn-mc-play" style={{ padding: '12px 22px', fontSize: 13 }}>
            <span className="font-pixel">ADD ACCOUNT</span>
          </button>
        </div>
      </form>

      {/* Accounts List */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 14 }}>
        {state.accounts.map((acc) => {
          const isActive = acc.id === activeAccount?.id;
          return (
            <div
              key={acc.id}
              onClick={() => handleSelect(acc.id)}
              className="glass-card glass-card-interactive"
              style={{
                padding: 16,
                cursor: 'pointer',
                borderColor: isActive ? 'var(--accent)' : 'var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <SkinAvatar preset={acc.skinPreset} customSkinPath={acc.customSkinPath} size={50} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <span style={{ fontWeight: 700, fontSize: 16, color: '#fff' }}>{acc.username}</span>
                    {isActive && (
                      <span className="badge badge-accent">
                        <CheckCircle2 size={11} /> Active
                      </span>
                    )}
                  </div>
                  <div className="font-mono" style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    UUID: {acc.uuid}
                  </div>
                </div>
              </div>

              <div
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}
                onClick={(e) => e.stopPropagation()}
              >
                <div style={{ display: 'flex', gap: 4 }}>
                  {SKIN_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      className="btn-secondary"
                      style={{
                        padding: '3px 7px',
                        fontSize: 11,
                        borderColor: acc.skinPreset === p.id && !acc.customSkinPath ? 'var(--accent)' : undefined
                      }}
                      onClick={() => handleUpdateSkinPreset(acc, p.id)}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="btn-secondary"
                    style={{ padding: '4px 8px', fontSize: 11 }}
                    onClick={() => handleUploadSkinForExisting(acc)}
                    title="Upload Skin PNG"
                  >
                    <ImagePlus size={12} />
                  </button>
                  {state.accounts.length > 1 && (
                    <button
                      className="btn-secondary"
                      style={{ padding: '4px 8px', fontSize: 11, color: '#fca5a5' }}
                      onClick={() => handleDelete(acc.id)}
                      title="Delete account"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="glass-card" style={{ padding: 14, display: 'flex', alignItems: 'center', gap: 10, fontSize: 12.5, color: 'var(--text-muted)' }}>
        <Shield size={16} style={{ color: 'var(--accent-bright)', flexShrink: 0 }} />
        <span>
          Local accounts work offline in singleplayer and on cracked/offline-mode multiplayer servers (`online-mode=false`).
        </span>
      </div>
    </div>
  );
}
