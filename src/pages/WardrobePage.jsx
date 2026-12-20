import React, { useEffect, useState } from 'react';
import {
  Shirt,
  ImagePlus,
  Sparkles,
  Check,
  Lock,
  RotateCcw,
  ShoppingBag,
  ShieldCheck,
  Sun
} from 'lucide-react';
import Character3D from '../components/Character3D';

const SKIN_PRESETS = [
  { id: 'steve', label: 'Steve Classic' },
  { id: 'alex', label: 'Alex Slim' },
  { id: 'creeper', label: 'Emerald Creeper' },
  { id: 'enderman', label: 'Void Enderman' },
  { id: 'knight', label: 'Iron Knight' }
];

const CLOAKS = [
  { id: 'none', name: 'No Cloak', color: '#64748b' },
  { id: 'emerald-cape', name: 'MINIA Emerald Cloak', color: '#10b981' },
  { id: 'minemc-cape', name: 'MineMC Partner Cape', color: '#38bdf8' },
  { id: 'void-cloak', name: 'Ender Void Rift', color: '#a855f7' },
  { id: 'crimson-cape', name: 'Nether Flame Cloak', color: '#ef4444' },
  { id: 'aether-wings', name: 'Aether Wings Cloak', color: '#2dd4bf' }
];

const HATS = [
  { id: 'none', name: 'None' },
  { id: 'royal-crown', name: 'Champion Gold Crown' },
  { id: 'emerald-crown', name: 'MINIA Emerald Crown' }
];

const AURAS = [
  { id: 'none', name: 'None' },
  { id: 'emerald', name: 'Emerald Orbit Glow' },
  { id: 'crimson', name: 'Crimson PvP Aura' }
];

export default function WardrobePage({
  state,
  activeAccount,
  onUpdateClientFeatures,
  onRefreshState,
  onNavigate,
  notify
}) {
  const cf = state.clientFeatures || {};
  const unlocked = state.market?.unlockedItems || ['emerald-cape'];
  const [animateChar, setAnimateChar] = useState(true);
  const [pvpPacks, setPvpPacks] = useState(null);

  const isMsa = activeAccount?.type === 'microsoft';

  const handlePickSkin = async () => {
    const file = await window.maniaAPI.pickSkinFile();
    if (!file || !activeAccount) return;
    const next = await window.maniaAPI.updateAccount(activeAccount.id, { customSkinPath: file });
    onRefreshState(next);
    notify(`Applied custom PNG skin to ${activeAccount.username}!`, 'success');
  };

  const handlePresetSkin = async (preset) => {
    if (!activeAccount) return;
    const next = await window.maniaAPI.updateAccount(activeAccount.id, {
      skinPreset: preset,
      customSkinPath: ''
    });
    onRefreshState(next);
    notify(`Switched skin to ${preset}!`, 'info');
  };

  const activeProfile =
    (state.profiles || []).find((p) => p.id === state.activeProfileId) || state.profiles?.[0];

  useEffect(() => {
    if (!activeProfile?.id) return;
    window.maniaAPI.getPvpPackStatus(activeProfile.id).then(setPvpPacks).catch(() => {});
  }, [activeProfile?.id]);

  const equipCloak = (id) => {
    if (id !== 'none' && !unlocked.includes(id)) {
      notify('Unlock this cosmetic in the MINIA Market first!', 'info');
      onNavigate('market');
      return;
    }
    onUpdateClientFeatures({ cosmeticBack: id });
    notify('Equipped cloak on your 3D character!', 'success');
  };

  const equipHat = (id) => {
    if (id === 'royal-crown' && !unlocked.includes('royal-crown')) {
      notify('Unlock Champion Crown in the MINIA Market!', 'info');
      onNavigate('market');
      return;
    }
    onUpdateClientFeatures({ cosmeticHat: id });
  };

  return (
    <div className="animate-page" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 className="page-title">3D Skin Wardrobe &amp; Cosmetics</h2>
          <p className="page-subtitle">
            Drag to rotate your Minecraft character 360°, customize PNG skins, and equip cloaks &amp; crowns.
          </p>
        </div>

        <button type="button" className="btn-accent" onClick={() => onNavigate('market')}>
          <ShoppingBag size={15} /> Open MINIA Market
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(290px, 0.95fr) minmax(0, 1.45fr)', gap: 16 }}>
        {/* Left: Live 3D Character Stage */}
        <div
          className="minia-pedestal"
          style={{
            minHeight: 410,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 20
          }}
        >
          <div
            style={{
              position: 'relative',
              zIndex: 2,
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <span className={isMsa ? 'badge badge-msa' : 'badge'}>
              {isMsa ? <ShieldCheck size={11} /> : null}
              {activeAccount?.username || 'Steve'}
            </span>

            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '5px 10px', fontSize: 11.5 }}
              onClick={() => setAnimateChar((v) => !v)}
            >
              <RotateCcw size={12} /> {animateChar ? 'Motion: ON' : 'Motion: OFF'}
            </button>
          </div>

          <div style={{ position: 'relative', zIndex: 2 }}>
            <Character3D
              preset={activeAccount?.skinPreset}
              customSkinPath={activeAccount?.customSkinPath}
              skinUrl={activeAccount?.skinUrl}
              cloak={cf.cosmeticBack || 'emerald-cape'}
              hat={cf.cosmeticHat || 'none'}
              aura={cf.cosmeticAura || 'none'}
              width={250}
              height={295}
              animate={animateChar}
              interactive
            />
          </div>

          <div
            style={{
              position: 'relative',
              zIndex: 2,
              fontSize: 11.5,
              color: '#cbd5e1',
              background: 'rgba(6, 10, 18, 0.78)',
              padding: '6px 12px',
              borderRadius: 999,
              border: '1px solid rgba(255,255,255,0.12)'
            }}
          >
            Drag character to spin 360° • Double-click to reset view
          </div>
        </div>

        {/* Right: Skin + Cloak + Crown Controls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Skin Manager */}
          <div className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 15 }}>
                <Shirt size={16} style={{ color: 'var(--accent-bright)' }} /> Character Skin
              </div>
              <button type="button" className="btn-accent" style={{ padding: '7px 12px', fontSize: 12 }} onClick={handlePickSkin}>
                <ImagePlus size={14} /> Upload Custom .PNG Skin
              </button>
            </div>

            {isMsa && !activeAccount?.customSkinPath && (
              <div style={{ fontSize: 12, color: '#7dd3fc' }}>
                Currently displaying your live official Mojang skin ({activeAccount.username}). You can still test local presets or upload a custom PNG preview.
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {SKIN_PRESETS.map((p) => {
                const active = !activeAccount?.customSkinPath && activeAccount?.skinPreset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={active ? 'btn-accent' : 'btn-secondary'}
                    style={{ padding: '7px 12px', fontSize: 12.5 }}
                    onClick={() => handlePresetSkin(p.id)}
                  >
                    {p.label}
                  </button>
                );
              })}
              {activeAccount?.customSkinPath && (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ padding: '7px 12px', fontSize: 12.5 }}
                  onClick={() => handlePresetSkin(activeAccount?.skinPreset || 'steve')}
                >
                  Clear Custom PNG
                </button>
              )}
            </div>
          </div>

          {/* Cloaks & Capes */}
          <div className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontWeight: 800, fontSize: 15, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={16} style={{ color: 'var(--accent-bright)' }} /> Cloaks &amp; Wings
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 9 }}>
              {CLOAKS.map((c) => {
                const owned = c.id === 'none' || unlocked.includes(c.id);
                const equipped = (cf.cosmeticBack || 'emerald-cape') === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => equipCloak(c.id)}
                    className="btn-secondary"
                    style={{
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      borderColor: equipped ? c.color : undefined,
                      background: equipped ? `${c.color}22` : undefined,
                      opacity: owned ? 1 : 0.72
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8, overflow: 'hidden' }}>
                      <span
                        style={{
                          width: 11,
                          height: 11,
                          borderRadius: 3,
                          background: c.color,
                          flexShrink: 0
                        }}
                      />
                      <span style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {c.name}
                      </span>
                    </span>
                    {equipped ? (
                      <Check size={13} style={{ color: c.color, flexShrink: 0 }} />
                    ) : !owned ? (
                      <Lock size={12} style={{ color: '#fbbf24', flexShrink: 0 }} />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Crowns + Aura + Active PvP Pack quick badge */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="glass-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontWeight: 700, fontSize: 13.5 }}>Headpiece &amp; Crown</div>
              {HATS.map((h) => {
                const active = (cf.cosmeticHat || 'none') === h.id;
                const locked = h.id === 'royal-crown' && !unlocked.includes('royal-crown');
                return (
                  <button
                    key={h.id}
                    type="button"
                    className={active ? 'btn-accent' : 'btn-secondary'}
                    style={{ justifyContent: 'space-between', padding: '7px 11px', fontSize: 12 }}
                    onClick={() => equipHat(h.id)}
                  >
                    <span>{h.name}</span>
                    {locked ? <Lock size={12} style={{ color: '#fbbf24' }} /> : active ? <Check size={12} /> : null}
                  </button>
                );
              })}
            </div>

            <div className="glass-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontWeight: 700, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Sun size={14} style={{ color: 'var(--accent-bright)' }} /> Glow Aura
              </div>
              {AURAS.map((a) => {
                const active = (cf.cosmeticAura || 'none') === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    className={active ? 'btn-accent' : 'btn-secondary'}
                    style={{ justifyContent: 'space-between', padding: '7px 11px', fontSize: 12 }}
                    onClick={() => onUpdateClientFeatures({ cosmeticAura: a.id })}
                  >
                    <span>{a.name}</span>
                    {active && <Check size={12} />}
                  </button>
                );
              })}
              {pvpPacks?.anyEnabled && (
                <div style={{ fontSize: 11, color: 'var(--accent-bright)', marginTop: 'auto' }}>
                  MINIA PvP Pack Active on {activeProfile?.name}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
