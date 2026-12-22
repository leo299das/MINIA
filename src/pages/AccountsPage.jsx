import React, { useEffect, useState } from 'react';
import {
  UserPlus,
  Trash2,
  CheckCircle2,
  ImagePlus,
  Shield,
  ShieldCheck,
  LogIn,
  RefreshCw,
  Loader2,
  Sparkles,
  ExternalLink,
  KeyRound
} from 'lucide-react';
import SkinAvatar from '../components/SkinAvatar';

const SKIN_PRESETS = [
  { id: 'steve', label: 'Steve' },
  { id: 'alex', label: 'Alex' }
];

export default function AccountsPage({
  state,
  activeAccount,
  signingInMsa,
  onSignInMicrosoft,
  onRefreshState,
  notify
}) {
  const [username, setUsername] = useState('');
  const [skinPreset, setSkinPreset] = useState('steve');
  const [customSkinPath, setCustomSkinPath] = useState('');
  const [refreshingId, setRefreshingId] = useState(null);
  const [msaDevice, setMsaDevice] = useState(null);
  const [msaError, setMsaError] = useState('');

  useEffect(() => {
    const unsub = window.maniaAPI.onMsaDeviceCode?.((dev) => {
      setMsaDevice(dev || null);
    });
    return () => unsub?.();
  }, []);

  const triggerMsaLogin = async (useDeviceCode) => {
    setMsaError('');
    await onSignInMicrosoft({
      useDeviceCode: Boolean(useDeviceCode),
      onError: (msg) => setMsaError(msg || 'Microsoft sign-in failed.')
    });
  };

  const handlePickSkin = async () => {
    const file = await window.maniaAPI.pickSkinFile();
    if (file) setCustomSkinPath(file);
  };

  const handleCreateLocal = async (e) => {
    e.preventDefault();
    try {
      const next = await window.maniaAPI.addAccount({ username, skinPreset, customSkinPath });
      onRefreshState(next);
      setUsername('');
      setCustomSkinPath('');
      notify(`Created offline account "${username}"!`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleSelect = async (id) => {
    const next = await window.maniaAPI.setActiveAccount(id);
    onRefreshState(next);
    notify('Switched active account.', 'info');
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

  const handleRefreshMsa = async (id) => {
    setRefreshingId(id);
    try {
      const next = await window.maniaAPI.refreshMicrosoftAccount(id);
      onRefreshState(next);
      notify('Refreshed Microsoft session & skin!', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setRefreshingId(null);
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
        <h2 className="page-title">Accounts &amp; Microsoft Sign-In</h2>
        <p className="page-subtitle">
          Sign in with your Microsoft Xbox account for premium online servers, or create local offline profiles.
        </p>
      </div>

      {/* Top Split: Microsoft Premium Sign-In + Create Local Offline */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 16 }}>
        {/* Microsoft Sign-In Hero Card */}
        <div
          className="gaming-hero"
          style={{
            padding: 22,
            borderColor: 'rgba(56, 189, 248, 0.4)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 16
          }}
        >
          <div style={{ position: 'relative', zIndex: 2 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span className="badge badge-msa">
                <ShieldCheck size={12} /> Official Microsoft OAuth
              </span>
              <span className="badge">Xbox Live + Java Edition</span>
            </div>

            <div style={{ fontSize: 20, fontWeight: 800, color: '#ffffff' }}>
              Sign In with Microsoft
            </div>
            <p style={{ fontSize: 12.5, color: '#cbd5e1', marginTop: 6, lineHeight: 1.5 }}>
              Connect your official Microsoft account (or Xbox Game Pass) to join premium online-mode servers
              with your real UUID, Mojang skin, and capes.
            </p>
          </div>

          {msaDevice ? (
            <div
              style={{
                position: 'relative',
                zIndex: 2,
                padding: 14,
                borderRadius: 12,
                background: 'rgba(6, 12, 22, 0.9)',
                border: '1px solid rgba(56, 189, 248, 0.55)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8
              }}
            >
              <div style={{ fontSize: 12, color: '#7dd3fc', fontWeight: 700 }}>
                Browser opened! Code copied automatically — enter it at microsoft.com/link:
              </div>
              <div
                className="font-mono"
                style={{
                  fontSize: 24,
                  fontWeight: 900,
                  letterSpacing: '0.18em',
                  color: '#fff',
                  textAlign: 'center',
                  padding: '6px 0'
                }}
              >
                {msaDevice.userCode}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn-accent"
                  style={{ flex: 1, justifyContent: 'center', fontSize: 12 }}
                  onClick={() => window.maniaAPI.openExternalUrl(msaDevice.directUri || msaDevice.verificationUri)}
                >
                  <ExternalLink size={13} /> Open Browser Link
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: 12 }}
                  onClick={() => window.maniaAPI.cancelMicrosoftDevice?.()}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div style={{ position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                type="button"
                disabled={signingInMsa}
                onClick={() => triggerMsaLogin(false)}
                className="btn-mc-play"
                style={{
                  width: '100%',
                  background: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 65%, #0369a1 100%)',
                  color: '#031321',
                  boxShadow: '0 4px 0 #075985, 0 12px 28px -6px rgba(56, 189, 248, 0.42)'
                }}
              >
                {signingInMsa ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Waiting for Microsoft Login...
                  </>
                ) : (
                  <>
                    <LogIn size={16} /> Sign In with Microsoft Account
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={signingInMsa}
                onClick={() => triggerMsaLogin(true)}
                className="btn-secondary"
                style={{
                  width: '100%',
                  justifyContent: 'center',
                  fontSize: 12.5,
                  borderColor: 'rgba(56, 189, 248, 0.45)',
                  color: '#bae6fd'
                }}
              >
                <KeyRound size={14} /> Browser Code Sign-In (Works with 2FA &amp; Passkeys)
              </button>
            </div>
          )}

          {msaError && (
            <div
              style={{
                position: 'relative',
                zIndex: 2,
                padding: '9px 12px',
                borderRadius: 10,
                background: 'rgba(239, 68, 68, 0.14)',
                border: '1px solid rgba(239, 68, 68, 0.45)',
                color: '#fca5a5',
                fontSize: 12
              }}
            >
              {msaError}
            </div>
          )}
        </div>

        {/* Add Offline Account Card */}
        <form
          onSubmit={handleCreateLocal}
          className="glass-card"
          style={{
            padding: 22,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 14
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 16 }}>
              <UserPlus size={17} style={{ color: 'var(--accent-bright)' }} /> Offline Local Account
            </div>
            <span className="badge">Offline Mode</span>
          </div>

          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <SkinAvatar preset={skinPreset} customSkinPath={customSkinPath} size={58} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 9 }}>
              <input
                className="input-dark"
                placeholder="Username (2-16 chars, e.g. MiniaPro)"
                maxLength={16}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn-accent"
                  style={{
                    padding: '6px 13px',
                    fontSize: 12,
                    fontWeight: 800,
                    boxShadow: '0 4px 14px -4px var(--accent-glow)'
                  }}
                  onClick={handlePickSkin}
                >
                  <ImagePlus size={14} /> {customSkinPath ? 'Custom .PNG Ready ✓' : 'Upload Custom .PNG Skin'}
                </button>
                {SKIN_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSkinPreset(p.id);
                      setCustomSkinPath('');
                    }}
                    className={skinPreset === p.id && !customSkinPath ? 'btn-accent' : 'btn-secondary'}
                    style={{ padding: '5px 10px', fontSize: 11.5 }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button type="submit" className="btn-accent" style={{ justifyContent: 'center', padding: '10px 16px' }}>
            <Sparkles size={14} /> Add Local Account
          </button>
        </form>
      </div>

      {/* Saved Accounts Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 14 }}>
        {state.accounts.map((acc) => {
          const isActive = acc.id === activeAccount?.id;
          const isMsa = acc.type === 'microsoft';
          return (
            <div
              key={acc.id}
              onClick={() => handleSelect(acc.id)}
              className="glass-card glass-card-interactive"
              style={{
                padding: 16,
                cursor: 'pointer',
                borderColor: isActive
                  ? isMsa
                    ? '#38bdf8'
                    : 'var(--accent-bright)'
                  : 'var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <SkinAvatar
                  preset={acc.skinPreset}
                  customSkinPath={acc.customSkinPath}
                  skinUrl={acc.skinUrl}
                  size={50}
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 800, fontSize: 16, color: '#fff' }}>{acc.username}</span>
                    {isMsa ? (
                      <span className="badge badge-msa">
                        <ShieldCheck size={10} /> Premium
                      </span>
                    ) : (
                      <span className="badge">Local</span>
                    )}
                    {isActive && (
                      <span className="badge badge-accent">
                        <CheckCircle2 size={11} /> Active
                      </span>
                    )}
                  </div>
                  <div
                    className="font-mono"
                    style={{
                      fontSize: 10.5,
                      color: 'var(--text-muted)',
                      marginTop: 4,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                  >
                    UUID: {acc.uuid}
                  </div>
                </div>
              </div>

              <div
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}
                onClick={(e) => e.stopPropagation()}
              >
                {isMsa ? (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ padding: '4px 10px', fontSize: 11.5 }}
                    disabled={refreshingId === acc.id}
                    onClick={() => handleRefreshMsa(acc.id)}
                  >
                    <RefreshCw size={12} className={refreshingId === acc.id ? 'animate-spin' : ''} />
                    {refreshingId === acc.id ? 'Refreshing...' : 'Refresh Session'}
                  </button>
                ) : (
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {SKIN_PRESETS.map((p) => (
                      <button
                        type="button"
                        key={p.id}
                        className="btn-secondary"
                        style={{
                          padding: '3px 7px',
                          fontSize: 11,
                          borderColor:
                            acc.skinPreset === p.id && !acc.customSkinPath ? 'var(--accent)' : undefined
                        }}
                        onClick={() => handleUpdateSkinPreset(acc, p.id)}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 6 }}>
                  {!isMsa && (
                    <button
                      type="button"
                      className="btn-accent"
                      style={{ padding: '5px 10px', fontSize: 11.5 }}
                      onClick={() => handleUploadSkinForExisting(acc)}
                      title="Upload Custom Skin PNG"
                    >
                      <ImagePlus size={13} /> Skin PNG
                    </button>
                  )}
                  {state.accounts.length > 1 && (
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ padding: '4px 8px', fontSize: 11, color: '#fca5a5' }}
                      onClick={() => handleDelete(acc.id)}
                      title="Remove account"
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

      <div
        className="glass-card"
        style={{ padding: 14, display: 'flex', alignItems: 'center', gap: 10, fontSize: 12.5, color: 'var(--text-muted)' }}
      >
        <Shield size={16} style={{ color: 'var(--accent-bright)', flexShrink: 0 }} />
        <span>
          Microsoft accounts authenticate directly through Microsoft Live, Xbox Live (XSTS), and Minecraft Services with automatic token refresh before launch. Local accounts work offline and on offline-mode servers.
        </span>
      </div>
    </div>
  );
}
