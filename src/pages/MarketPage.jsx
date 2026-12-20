import React, { useEffect, useState } from 'react';
import {
  ShoppingBag,
  Coins,
  CheckCircle2,
  KeyRound,
  ExternalLink,
  Sparkles,
  Shirt
} from 'lucide-react';

export default function MarketPage({ state, onRefreshState, onUpdateClientFeatures, onNavigate, notify }) {
  const [catalog, setCatalog] = useState([]);
  const [filter, setFilter] = useState('all'); // all | cloak | hat | pack | bundle
  const [orderCode, setOrderCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);

  const coins = state.market?.coins ?? 150;
  const unlocked = state.market?.unlockedItems || [];

  useEffect(() => {
    window.maniaAPI.getMarketCatalog().then(setCatalog).catch(() => {});
  }, []);

  const filtered = catalog.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'cloak') return item.type === 'cloak' || item.type === 'back';
    return item.type === filter;
  });

  const handleBuyCoins = async (item) => {
    try {
      const res = await window.maniaAPI.purchaseMarketCoins(item.id);
      onRefreshState(res.state);
      if (item.type === 'cloak' || item.type === 'back') {
        await onUpdateClientFeatures({ cosmeticBack: item.id });
      } else if (item.type === 'hat') {
        await onUpdateClientFeatures({ cosmeticHat: item.id });
      }
      notify(`Unlocked "${item.name}"! Check your 3D Wardrobe.`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleRedeem = async (e) => {
    e.preventDefault();
    if (!orderCode.trim()) return;
    setRedeeming(true);
    try {
      const res = await window.maniaAPI.redeemMarketCode(orderCode);
      onRefreshState(res.state);
      setOrderCode('');
      notify(`Redeemed "${res.item.name}" (+${res.bonusCoins} bonus MINIA Coins)!`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setRedeeming(false);
    }
  };

  const handleOpenStore = () => {
    window.maniaAPI.openExternalUrl('https://www.minemc.sbs/#market');
  };

  return (
    <div className="animate-page" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header + Coins + Store Link */}
      <div
        className="glass-card"
        style={{
          padding: '18px 22px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 14
        }}
      >
        <div>
          <h2 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <ShoppingBag size={22} style={{ color: 'var(--accent-bright)' }} /> MINIA Cosmetics &amp; PvP Market
          </h2>
          <p className="page-subtitle">
            Unlock cloaks, 3D wings, champion crowns, and competitive PvP texture packs for your MINIA profile.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="coins-pill">
            <Coins size={15} />
            <span className="font-mono">{coins} Coins</span>
          </div>
          <button type="button" className="btn-secondary" onClick={() => onNavigate('wardrobe')}>
            <Shirt size={14} /> 3D Wardrobe
          </button>
          <button type="button" className="btn-accent" onClick={handleOpenStore}>
            <ExternalLink size={14} /> Buy Bundles on Store
          </button>
        </div>
      </div>

      {/* Redeem Purchase Key Banner */}
      <form
        onSubmit={handleRedeem}
        className="glass-card"
        style={{
          padding: '14px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          borderColor: 'var(--border-glow)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <KeyRound size={17} style={{ color: 'var(--accent-bright)' }} />
          <div>
            <div style={{ fontWeight: 700, fontSize: 13.5, color: '#fff' }}>Have a MINIA Store Order Key?</div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              Purchases on www.minemc.sbs/#market issue an instant unlock key + 50 bonus Coins.
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flex: '1 1 280px', maxWidth: 420 }}>
          <input
            className="input-dark font-mono"
            placeholder="MINIA1.xxxxx.yyyyy"
            value={orderCode}
            onChange={(e) => setOrderCode(e.target.value)}
          />
          <button type="submit" className="btn-accent" disabled={redeeming}>
            {redeeming ? 'Verifying...' : 'Redeem'}
          </button>
        </div>
      </form>

      {/* Filter Tabs */}
      <div className="segmented" style={{ alignSelf: 'flex-start' }}>
        {[
          { id: 'all', label: 'All Items' },
          { id: 'cloak', label: 'Cloaks & Wings' },
          { id: 'hat', label: 'Crowns' },
          { id: 'pack', label: 'PvP Packs' },
          { id: 'bundle', label: 'Bundles' }
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={`segmented-btn ${filter === t.id ? 'active' : ''}`}
            onClick={() => setFilter(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Market Items Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: 14 }}>
        {filtered.map((item) => {
          const isOwned = unlocked.includes(item.id);
          return (
            <div
              key={item.id}
              className="glass-card glass-card-interactive"
              style={{
                padding: 18,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 14,
                borderColor: isOwned ? 'var(--border-glow)' : undefined
              }}
            >
              <div>
                <div
                  style={{
                    height: 92,
                    borderRadius: 13,
                    marginBottom: 14,
                    background: `radial-gradient(circle at 30% 25%, ${item.accent}44, ${item.color}22 65%, rgba(7,10,16,0.92))`,
                    border: `1px solid ${item.color}55`,
                    padding: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span
                      className="badge"
                      style={{
                        background: `${item.color}28`,
                        borderColor: `${item.color}80`,
                        color: '#fff',
                        fontSize: 10.5
                      }}
                    >
                      {item.rarity}
                    </span>
                    <Sparkles size={16} style={{ color: item.accent }} />
                  </div>
                  <div style={{ fontWeight: 800, fontSize: 15.5, color: '#fff' }}>{item.name}</div>
                </div>

                <div style={{ fontSize: 11.5, fontWeight: 700, color: item.accent }}>{item.subtitle}</div>
                <p style={{ fontSize: 12.5, color: '#cbd5e1', marginTop: 5, lineHeight: 1.45 }}>
                  {item.description}
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 15, color: '#fff' }}>
                    {item.priceUsd === 0 ? 'FREE' : `$${item.priceUsd.toFixed(2)}`}
                  </div>
                  {item.priceCoins > 0 && (
                    <div className="font-mono" style={{ fontSize: 11, color: '#fbbf24' }}>
                      or {item.priceCoins} Coins
                    </div>
                  )}
                </div>

                {isOwned ? (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => onNavigate('wardrobe')}
                  >
                    <CheckCircle2 size={14} style={{ color: 'var(--accent-bright)' }} /> Owned • Equip
                  </button>
                ) : (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn-accent"
                      onClick={() => handleBuyCoins(item)}
                    >
                      Unlock ({item.priceCoins}c)
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ padding: '8px 10px' }}
                      onClick={handleOpenStore}
                      title="Purchase online on Store"
                    >
                      <ExternalLink size={13} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
