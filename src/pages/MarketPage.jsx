import React, { useEffect, useState } from 'react';
import {
  ShoppingBag,
  Coins,
  CheckCircle2,
  KeyRound,
  ExternalLink,
  Gift,
  Eye,
  Shirt,
  IndianRupee
} from 'lucide-react';

export default function MarketPage({ state, onRefreshState, onUpdateClientFeatures, onNavigate, notify }) {
  const [catalog, setCatalog] = useState([]);
  const [filter, setFilter] = useState('all'); // all | cloak | hat | pack | bundle
  const [orderCode, setOrderCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [claimingGifts, setClaimingGifts] = useState(false);

  const coins = state.market?.coins ?? 150;
  const unlocked = state.market?.unlockedItems || [];
  const activeAccount = (state.accounts || []).find((a) => a.id === state.activeAccountId);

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
      notify(`Unlocked "${item.name}"! Equipped in your 3D Wardrobe.`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handlePreviewIn3D = async (item) => {
    if (item.type === 'cloak' || item.type === 'back') {
      await onUpdateClientFeatures({ cosmeticBack: item.id });
    } else if (item.type === 'hat') {
      await onUpdateClientFeatures({ cosmeticHat: item.id });
    } else if (item.type === 'bundle') {
      await onUpdateClientFeatures({ cosmeticBack: 'aether-wings', cosmeticHat: 'royal-crown' });
    }
    onNavigate('wardrobe');
  };

  const handleClaimGifts = async () => {
    setClaimingGifts(true);
    try {
      const res = await window.maniaAPI.claimOwnerGifts(activeAccount?.username);
      if (res?.state) onRefreshState(res.state);
      if (res?.claimed?.length > 0) {
        const names = res.claimed.map((c) => `${c.name}${c.bonusCoins ? ` (+${c.bonusCoins}c)` : ''}`).join(', ');
        notify(`Claimed Owner Gift: ${names}!`, 'success');
      } else {
        notify(`No new gifts waiting for "${activeAccount?.username || 'Player'}".`, 'info');
      }
    } catch {
      notify('Could not reach www.minemc.sbs gift server right now. Check connection or paste a key below.', 'info');
    } finally {
      setClaimingGifts(false);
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
      notify(`Redeemed "${res.item.name}" (+${res.bonusCoins} MINIA Coins)!`, 'success');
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
            Affordable Indian Rupee (₹) store bundles &amp; instant Coin unlocks — preview every item in 3D before unlocking.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="coins-pill">
            <Coins size={15} />
            <span className="font-mono">{coins} Coins</span>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={handleClaimGifts}
            disabled={claimingGifts}
            title="Check for items or Coins gifted by Owner Admin"
          >
            <Gift size={14} style={{ color: '#fbbf24' }} /> {claimingGifts ? 'Checking...' : 'Claim Admin Gifts'}
          </button>
          <button type="button" className="btn-secondary" onClick={() => onNavigate('wardrobe')}>
            <Shirt size={14} /> 3D Wardrobe
          </button>
          <button type="button" className="btn-accent" onClick={handleOpenStore}>
            <ExternalLink size={14} /> Buy with ₹ INR on Store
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
            <div style={{ fontWeight: 700, fontSize: 13.5, color: '#fff' }}>Have a MINIA Store Order or Gift Key?</div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              Purchases on www.minemc.sbs/#market or Owner gifts give an instant <span className="font-mono">MINIA1...</span> unlock key + Coins.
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
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
        {filtered.map((item) => {
          const isOwned = unlocked.includes(item.id);
          return (
            <div
              key={item.id}
              className="glass-card glass-card-interactive"
              style={{
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                borderColor: isOwned ? 'var(--border-glow)' : `${item.color}44`
              }}
            >
              <div>
                {/* Artwork Banner */}
                <div
                  style={{
                    position: 'relative',
                    height: 152,
                    background: `radial-gradient(circle at 30% 25%, ${item.accent}38, rgba(7,10,16,0.95))`,
                    overflow: 'hidden',
                    borderBottom: `1px solid ${item.color}40`
                  }}
                >
                  {item.image && (
                    <img
                      src={item.image}
                      alt={item.name}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        display: 'block',
                        transition: 'transform 0.35s ease'
                      }}
                    />
                  )}
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      background: 'linear-gradient(180deg, rgba(5,8,15,0.12) 0%, rgba(5,8,15,0.82) 100%)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      padding: 12
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span
                        className="badge"
                        style={{
                          background: 'rgba(5, 8, 15, 0.72)',
                          borderColor: `${item.color}99`,
                          color: '#fff',
                          fontSize: 10.5,
                          backdropFilter: 'blur(6px)'
                        }}
                      >
                        {item.rarity}
                      </span>
                      {item.type !== 'pack' && (
                        <button
                          type="button"
                          onClick={() => handlePreviewIn3D(item)}
                          title="Preview in 3D Wardrobe"
                          style={{
                            padding: '4px 9px',
                            borderRadius: 99,
                            background: 'rgba(5,8,15,0.72)',
                            border: '1px solid rgba(255,255,255,0.2)',
                            color: '#e2e8f0',
                            fontSize: 10.5,
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                            cursor: 'pointer'
                          }}
                        >
                          <Eye size={11} /> 3D View
                        </button>
                      )}
                    </div>
                    <div style={{ fontWeight: 900, fontSize: 16, color: '#fff', textShadow: '0 2px 10px rgba(0,0,0,0.9)' }}>
                      {item.name}
                    </div>
                  </div>
                </div>

                {/* Details */}
                <div style={{ padding: '14px 16px 8px' }}>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: item.accent, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    {item.subtitle}
                  </div>
                  <p style={{ fontSize: 12.5, color: '#cbd5e1', marginTop: 6, lineHeight: 1.48 }}>
                    {item.description}
                  </p>
                </div>
              </div>

              {/* Footer */}
              <div
                style={{
                  padding: '10px 16px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8
                }}
              >
                <div>
                  <div style={{ fontWeight: 900, fontSize: 16.5, color: '#fff', display: 'flex', alignItems: 'center', gap: 2 }}>
                    {item.priceInr === 0 ? 'FREE' : (
                      <>
                        <IndianRupee size={14} style={{ color: 'var(--accent-bright)' }} />
                        <span>{item.priceInr}</span>
                      </>
                    )}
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
                    onClick={() => handlePreviewIn3D(item)}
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
                      title="Buy with UPI / INR on www.minemc.sbs"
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
