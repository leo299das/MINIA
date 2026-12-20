const crypto = require('crypto');

const MARKET_ITEMS = [
  {
    id: 'emerald-cape',
    type: 'cloak',
    name: 'MINIA Emerald Cloak',
    subtitle: 'Included Starter Cloak',
    priceUsd: 0,
    priceCoins: 0,
    rarity: 'Starter',
    color: '#10b981',
    accent: '#34d399',
    description: 'Signature MINIA emerald prism cloak rendered on your 3D character and synced to your profile.'
  },
  {
    id: 'minemc-cape',
    type: 'cloak',
    name: 'MineMC Partner Cape',
    subtitle: 'Season 5 Partner Edition',
    priceUsd: 1.99,
    priceCoins: 100,
    rarity: 'Partner',
    color: '#38bdf8',
    accent: '#60a5fa',
    description: 'Official MineMC Network icy crystal cloak for play.minemc.sbs champions.'
  },
  {
    id: 'void-cloak',
    type: 'cloak',
    name: 'Ender Void Rift Cloak',
    subtitle: 'Animated Amethyst Trail',
    priceUsd: 3.99,
    priceCoins: 250,
    rarity: 'Epic',
    color: '#a855f7',
    accent: '#e879f9',
    description: 'Deep End violet cloak with glowing rift trim and matching void crown.'
  },
  {
    id: 'crimson-cape',
    type: 'cloak',
    name: 'Nether Flame Cloak',
    subtitle: 'Blaze Ember Glow',
    priceUsd: 3.99,
    priceCoins: 250,
    rarity: 'Epic',
    color: '#ef4444',
    accent: '#fb923c',
    description: 'Forged crimson cloak with ember edge highlights and matching PvP aura.'
  },
  {
    id: 'aether-wings',
    type: 'back',
    name: 'Aether Emerald Wings',
    subtitle: '3D Animated Back Wings',
    priceUsd: 5.99,
    priceCoins: 400,
    rarity: 'Mythic',
    color: '#22c55e',
    accent: '#2dd4bf',
    description: 'Luminous voxel crystal wings that hover softly behind your 3D Minecraft skin.'
  },
  {
    id: 'royal-crown',
    type: 'hat',
    name: 'MINIA Champion Crown',
    subtitle: 'Floating Golden Crown',
    priceUsd: 2.99,
    priceCoins: 180,
    rarity: 'Rare',
    color: '#f59e0b',
    accent: '#fde047',
    description: 'Golden blocky PvP champion crown perched above your character head.'
  },
  {
    id: 'minia-pvp-crimson',
    type: 'pack',
    name: 'MINIA BloodPvP 16x Pack',
    subtitle: 'Competitive Texture Bundle',
    priceUsd: 2.49,
    priceCoins: 120,
    rarity: 'Rare',
    color: '#ef4444',
    accent: '#f87171',
    description: 'Crimson low-fire flames, short PvP blades, outlined ores & zero-obstruct crosshair.'
  },
  {
    id: 'minia-supporter-bundle',
    type: 'bundle',
    name: 'MINIA Founder All-Access',
    subtitle: 'All Cloaks + Wings + Packs + Supporter Tag',
    priceUsd: 9.99,
    priceCoins: 900,
    rarity: 'Legendary',
    color: '#fbbf24',
    accent: '#10b981',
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
    description: 'Unlocks every MINIA cosmetic cloak, crown, wings, and PvP CleanPack variant plus Founder status.'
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
 * Verifies an Ed25519-signed license key (`MINIA1.<base64urlPayload>.<base64urlSignature>`)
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
    const item = MARKET_ITEMS.find((i) => i.id === payload.itemId);
    if (!item) return null;
    return { code, item, payload };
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
