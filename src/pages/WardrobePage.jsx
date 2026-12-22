import React, { useEffect, useState } from 'react';
import {
  UserSquare2,
  ImagePlus,
  Sparkles,
  Check,
  Lock,
  RotateCcw,
  ShoppingBag,
  ShieldCheck,
  Sun,
  Search,
  Loader2,
  Trash2
} from 'lucide-react';
import Character3D from '../components/Character3D';

const CLOAKS = [
  { id: 'none', name: 'No Cloak', color: '#64748b', image: '' },
  { id: 'emerald-cape', name: 'MINIA Emerald Cloak', color: '#10b981', image: './market/emerald-cloak.jpg' },
  { id: 'minemc-cape', name: 'MineMC Partner Cape', color: '#38bdf8', image: './market/minemc-partner.jpg' },
  { id: 'void-cloak', name: 'Ender Void Rift', color: '#a855f7', image: './market/void-rift.jpg' },
  { id: 'crimson-cape', name: 'Nether Flame Cloak', color: '#ef4444', image: './market/crimson-flame.jpg' },
  { id: 'aether-wings', name: 'Aether Wings Cloak', color: '#2dd4bf', image: './market/aether-wings.jpg' }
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
  const [searchTag, setSearchTag] = useState('');
  const [searchingSkin, setSearchingSkin] = useState(false);
  const [recentTags, setRecentTags] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('minia_recent_skins') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const isMsa = activeAccount?.type === 'microsoft';

  const handlePickSkin = async () => {
    const file = await window.maniaAPI.pickSkinFile();
    if (!file || !activeAccount) return;
    const next = await window.maniaAPI.updateAccount(activeAccount.id, { customSkinPath: file });
    onRefreshState(next);
    notify(`Applied custom PNG skin to ${activeAccount.username}!`, 'success');
  };

  const handleSearchNametag = async (eOrName) => {
    if (eOrName?.preventDefault) eOrName.preventDefault();
    const target = typeof eOrName === 'string' ? eOrName : searchTag.trim();
    if (!target || !activeAccount) return;
    setSearchingSkin(true);
    try {
      const res = await window.maniaAPI.fetchPlayerSkinByName(target);
      if (res?.state) onRefreshState(res.state);
      const nextTags = [res.username, ...recentTags.filter((t) => t.toLowerCase() !== res.username.toLowerCase())].slice(0, 8);
      setRecentTags(nextTags);
      localStorage.setItem('minia_recent_skins', JSON.stringify(nextTags));
      setSearchTag('');
      notify(`Loaded official "${res.username}" skin & synced in-game!`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSearchingSkin(false);
    }
  };

  const handleBaseModel = async (preset) => {
    if (!activeAccount) return;
    const next = await window.maniaAPI.updateAccount(activeAccount.id, {
      skinPreset: preset,
      customSkinPath: ''
    });
    onRefreshState(next);
    notify(`Reset skin to ${preset === 'alex' ? 'Alex Slim' : 'Steve Classic'}.`, 'info');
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
    notify('Equipped cloak & synced to MINIA Network!', 'success');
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
            Search any Minecraft nametag skin or upload a PNG — skins &amp; capes sync live in-game across MINIA players.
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

        {/* Right: Nametag Search + Cloak + Crown Controls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Skin Manager with Nametag Search */}
          <div className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 15 }}>
                <UserSquare2 size={17} style={{ color: 'var(--accent-bright)' }} /> Character Skin Lookup
              </div>
              <button type="button" className="btn-secondary" style={{ padding: '7px 12px', fontSize: 12 }} onClick={handlePickSkin}>
                <ImagePlus size={14} /> Upload .PNG File
              </button>
            </div>

            {/* Nametag Search Bar */}
            <form onSubmit={handleSearchNametag} style={{ display: 'flex', gap: 8 }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <Search
                  size={14}
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
                />
                <input
                  className="input-dark"
                  style={{ paddingLeft: 34 }}
                  placeholder="Search any Minecraft nametag (e.g. Technoblade, Dream, Notch)..."
                  value={searchTag}
                  onChange={(e) => setSearchTag(e.target.value)}
                  maxLength={16}
                />
              </div>
              <button type="submit" className="btn-accent" disabled={searchingSkin}>
                {searchingSkin ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
                {searchingSkin ? 'Searching...' : 'Get Skin'}
              </button>
            </form>

            {recentTags.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Recent:</span>
                {recentTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className="btn-secondary"
                    style={{ padding: '4px 10px', fontSize: 11.5 }}
                    onClick={() => handleSearchNametag(tag)}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={!activeAccount?.customSkinPath && (activeAccount?.skinPreset || 'steve') === 'steve' ? 'btn-accent' : 'btn-secondary'}
                style={{ padding: '6px 12px', fontSize: 12 }}
                onClick={() => handleBaseModel('steve')}
              >
                Steve (Classic Arms)
              </button>
              <button
                type="button"
                className={!activeAccount?.customSkinPath && activeAccount?.skinPreset === 'alex' ? 'btn-accent' : 'btn-secondary'}
                style={{ padding: '6px 12px', fontSize: 12 }}
                onClick={() => handleBaseModel('alex')}
              >
                Alex (Slim Arms)
              </button>
              {activeAccount?.customSkinPath && (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ padding: '6px 12px', fontSize: 12, color: '#fca5a5' }}
                  onClick={() => handleBaseModel('steve')}
                >
                  <Trash2 size={12} /> Clear Skin
                </button>
              )}
            </div>
          </div>

          {/* Cloaks & Capes with Real Artwork Thumbnails */}
          <div className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontWeight: 800, fontSize: 15, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={16} style={{ color: 'var(--accent-bright)' }} /> In-Game Cloaks &amp; Capes
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))', gap: 9 }}>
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
                      padding: '8px 10px',
                      borderColor: equipped ? c.color : undefined,
                      background: equipped ? `${c.color}22` : undefined,
                      opacity: owned ? 1 : 0.72
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8, overflow: 'hidden' }}>
                      {c.image ? (
                        <img
                          src={c.image}
                          alt=""
                          width={24}
                          height={24}
                          style={{ borderRadius: 6, objectFit: 'cover', border: `1px solid ${c.color}88`, flexShrink: 0 }}
                        />
                      ) : (
                        <span
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: 6,
                            background: 'rgba(100,116,139,0.2)',
                            border: '1px solid rgba(100,116,139,0.5)',
                            flexShrink: 0
                          }}
                        />
                      )}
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

          {/* Crowns + Aura */}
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
