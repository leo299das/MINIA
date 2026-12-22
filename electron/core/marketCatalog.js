const crypto = require('crypto');

const MARKET_ITEMS = [
  {
    id: 'emerald-cape',
    type: 'cloak',
    name: 'MINIA Emerald Cloak',
    subtitle: 'Included Starter Cloak',
    priceInr: 0,
    priceCoins: 0,
    rarity: 'Starter',
    color: '#10b981',
    accent: '#34d399',
    image: './market/emerald-cloak.jpg',
    description: 'Real in-game 64x32 Emerald cape visible on your back & to all MINIA players via Skin/Cape Sync.'
  },
  {
    id: 'minemc-cape',
    type: 'cloak',
    name: 'MineMC Partner Cape',
    subtitle: 'Season 5 Frost Edition',
    priceInr: 79,
    priceCoins: 100,
    rarity: 'Partner',
    color: '#38bdf8',
    accent: '#60a5fa',
    image: './market/minemc-partner.jpg',
    description: 'Official MineMC icy crystal cape rendered live in-game on play.minemc.sbs & all MINIA clients.'
  },
  {
    id: 'void-cloak',
    type: 'cloak',
    name: 'Ender Void Rift Cloak',
    subtitle: 'Animated Amethyst Trail',
    priceInr: 149,
    priceCoins: 250,
    rarity: 'Epic',
    color: '#a855f7',
    accent: '#e879f9',
    image: './market/void-rift.jpg',
    description: 'Deep End violet cape rendered live in-game on your back via MINIA Multiplayer Sync.'
  },
  {
    id: 'crimson-cape',
    type: 'cloak',
    name: 'Nether Flame Cloak',
    subtitle: 'Blaze Ember Glow',
    priceInr: 149,
    priceCoins: 250,
    rarity: 'Epic',
    color: '#ef4444',
    accent: '#fb923c',
    image: './market/crimson-flame.jpg',
    description: 'Forged crimson flame cape visible in-game & in multiplayer to all MINIA users.'
  },
  {
    id: 'aether-wings',
    type: 'back',
    name: 'Aether Emerald Wings',
    subtitle: '3D Animated Back Wings',
    priceInr: 249,
    priceCoins: 400,
    rarity: 'Mythic',
    color: '#22c55e',
    accent: '#2dd4bf',
    image: './market/aether-wings.jpg',
    description: 'Cyan-emerald Aether crest cape rendered in-game + 3D wings inside your Wardrobe.'
  },
  {
    id: 'royal-crown',
    type: 'hat',
    name: 'MINIA Champion Crown',
    subtitle: 'Floating Golden Crown',
    priceInr: 129,
    priceCoins: 180,
    rarity: 'Rare',
    color: '#f59e0b',
    accent: '#fde047',
    image: './market/royal-crown.jpg',
    description: 'Royal Golden crest cape synced in-game + floating golden crown in your 3D Wardrobe.'
  },
  {
    id: 'minia-pvp-crimson',
    type: 'pack',
    name: 'MINIA BloodPvP 16x Pack',
    subtitle: 'Competitive Texture Bundle',
    priceInr: 99,
    priceCoins: 120,
    rarity: 'Rare',
    color: '#ef4444',
    accent: '#f87171',
    image: './market/minia-pvp-crimson.jpg',
    description: 'Crimson low-fire flames, short PvP blades, outlined ores & thin 1px crosshair.'
  },
  {
    id: 'minia-supporter-bundle',
    type: 'bundle',
    name: 'MINIA Founder All-Access',
    subtitle: 'All Cloaks + Wings + Crown + Packs',
    priceInr: 499,
    priceCoins: 900,
    rarity: 'Legendary',
    color: '#fbbf24',
    accent: '#10b981',
    image: './market/minia-founder-bundle.jpg',
    unlocks: [
      'minemc-cape',
      'void-cloak',
      'crimson-cape',
      'aether-wings',
      'royal-crown',
      'minia-pvp-crimson',
      'minia-feather-crisp',
      'minia-fast-fps'
    ],
    description: 'Instant unlock for EVERY in-game multiplayer cape, BloodPvP 16x Pack & 500 Bonus Coins.'
  }
];

const DEFAULT_UNLOCKED = ['emerald-cape', 'minia-pvp-emerald', 'minia-feather-crisp', 'minia-fast-fps'];

// Ed25519 PUBLIC key only — signing private key lives exclusively on the private Admin backend server.
const MARKET_PUBLIC_KEY_PEM = [
  '-----BEGIN PUBLIC KEY-----',
  'MCowBQYDK2VwAyEAACNcKWdrlg5UPkqGtltbpjl+9iQwI8gqADD7zDy0Zso=',
  '-----END PUBLIC KEY-----'
].join('\n');

/**
 * Verifies an Ed25519-signed license/gift key (`MINIA1.<base64urlPayload>.<base64urlSignature>`)
 * issued by the private backend Admin Panel without storing any signing secret in the launcher.
 */
function verifyOrderCode(rawCode, publicKeyPem = MARKET_PUBLIC_KEY_PEM) {
  const code = String(rawCode || '').trim();
  const parts = code.split('.');
  if (parts.length !== 3 || parts[0] !== 'MINIA1') return null;
  const [, payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  try {
    const ok = crypto.verify(
      null,
      Buffer.from(payloadB64, 'utf8'),
      publicKeyPem,
      Buffer.from(sigB64, 'base64url')
    );
    if (!ok) return null;
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    const item = payload.itemId ? MARKET_ITEMS.find((i) => i.id === payload.itemId) : null;
    const grantCoins = Number(payload.grantCoins || 0);
    if (!item && grantCoins <= 0) return null;
    return { code, item, grantCoins, payload };
  } catch {
    return null;
  }
}

module.exports = {
  MARKET_ITEMS,
  DEFAULT_UNLOCKED,
  MARKET_PUBLIC_KEY_PEM,
  verifyOrderCode
};
