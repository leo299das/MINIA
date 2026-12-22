const FAMPAY_UPI_ID = 'hussaindarakshaan@fam';
const FAMPAY_PAYEE_NAME = 'MINIA x MineMC Store';

const SERVER_RANKS = [
  {
    id: 'rank-vip',
    name: 'VIP Rank',
    icon: '🛡️',
    priceInr: 100,
    priceUsd: 1.29,
    duration: '30 Days',
    tier: 'Entry Tier',
    color: '#38bdf8',
    image: './assets/ranks/vip.jpg',
    popular: false,
    perks: [
      'Diamond Protection V Armor Set',
      'Commands: /ec • /sethome 2',
      'VIP Kit — Tools, Food & Resources',
      'Highlighted VIP Chat Prefix & Priority Queue'
    ],
    commands: ['/ec', '/sethome 2', '/kit vip']
  },
  {
    id: 'rank-mvp',
    name: 'MVP Rank',
    icon: '💎',
    priceInr: 199,
    priceUsd: 2.49,
    duration: '30 Days',
    tier: 'Popular Tier',
    color: '#00d2ff',
    image: './assets/ranks/mvp.jpg',
    popular: true,
    perks: [
      'Diamond Protection VII Armor Set',
      'Commands: /anvil • /repair all • /sethome 5',
      'MVP Kit — Advanced Gear & Cyan Prefix',
      'Includes all VIP perks'
    ],
    commands: ['/anvil', '/repair all', '/sethome 5', '/kit mvp']
  },
  {
    id: 'rank-elite',
    name: 'ELITE Rank',
    icon: '👑',
    priceInr: 254,
    priceUsd: 3.19,
    duration: '30 Days',
    tier: 'Advanced Tier',
    color: '#10b981',
    image: './assets/ranks/elite.jpg',
    popular: false,
    perks: [
      'Netherite Protection IX Armor Set',
      'Commands: /crafting • /smithingtable • /heal • /sethome 8',
      'Elite Kit & Keep XP on Death Feature',
      'Emerald Green Chat Prefix'
    ],
    commands: ['/crafting', '/heal', '/sethome 8', '/kit elite']
  },
  {
    id: 'rank-immortal',
    name: 'IMMORTAL Rank',
    icon: '🔥',
    priceInr: 450,
    priceUsd: 5.49,
    duration: '30 Days',
    tier: 'Master Tier',
    color: '#f97316',
    image: './assets/ranks/immortal.jpg',
    popular: false,
    perks: [
      'Netherite Protection XIV Armor Set',
      'OP Netherite Kit — Custom Max Weapons',
      'Commands: /nick • /xp • /sethome all • /pv 1-5',
      '5 Personal Private Vaults & Fiery Prefix'
    ],
    commands: ['/nick', '/xp', '/pv 1-5', '/kit immortal']
  },
  {
    id: 'rank-deadliest',
    name: 'DEADLIEST Rank',
    icon: '☠️',
    priceInr: 650,
    priceUsd: 7.99,
    duration: '30 Days',
    tier: 'Overpowered Tier',
    color: '#ef4444',
    image: './assets/ranks/deadliest.jpg',
    popular: false,
    perks: [
      'Netherite Protection XXVII God Armor Set',
      'Sharpness XVII Sword + Density XII Wind Burst XII Mace',
      'God Apples & Totems OP Kit',
      'Unlimited Homes & /fly Unlocked'
    ],
    commands: ['/sethome unlimited', '/fly', '/pv max', '/kit deadliest']
  },
  {
    id: 'rank-god_of_hell',
    name: 'GOD OF HELL',
    icon: '🔥👑',
    priceInr: 1400,
    priceUsd: 16.99,
    duration: 'Supreme Rank',
    tier: 'Mythic Supreme Tier',
    color: '#ff2a2a',
    image: './assets/ranks/god-of-hell.jpg',
    popular: true,
    perks: [
      '2,500 In-Game Coins + Supreme Glowing Tag',
      'Immortal Supreme Kit & Priority Queue Level 4',
      'Auction House: 20 Slots + 6 Custom Homes',
      '/enderchest, /tpahere, /ptime, /hat, /rename RGB'
    ],
    commands: ['/enderchest', '/tpahere', '/ptime', '/hat', '/rename']
  },
  {
    id: 'rank-doom_god',
    name: 'DOOM GOD',
    icon: '⚡',
    priceInr: 2000,
    priceUsd: 24.99,
    duration: 'Ultimate Rank',
    tier: 'Ultimate Premium Tier',
    color: '#34d399',
    image: './assets/ranks/doom-god.jpg',
    popular: true,
    perks: [
      'Protection 60 Netherite Armor (Emerald + Silence Trim)',
      'Sharpness 40 Sword/Axe/Spear + Efficiency 40 Tools',
      'Overpowered Mace + Unbreaking 40 Elytra + Totems',
      'Exclusive Green & Cyan Prefix + /fly, /enchant, /repair'
    ],
    commands: ['/fly', '/enchant', '/repair', '/craft', '/anvil']
  }
];

const STORE_ITEMS = [
  {
    id: 'emerald-cape',
    cat: 'cloak',
    name: 'MINIA Emerald Cloak',
    subtitle: 'Included Starter Cloak',
    rarity: 'Starter',
    priceInr: 0,
    priceUsd: 0,
    color: '#10b981',
    accent: '#34d399',
    image: './assets/market/emerald-cloak.jpg',
    desc: 'Real in-game 64x32 Emerald Cape visible on your back & to all MINIA Launcher players.'
  },
  {
    id: 'minemc-cape',
    cat: 'cloak',
    name: 'MineMC Partner Cape',
    subtitle: 'Season 5 Frost Edition',
    rarity: 'Partner',
    priceInr: 79,
    priceUsd: 0.99,
    color: '#38bdf8',
    accent: '#60a5fa',
    image: './assets/market/minemc-partner.jpg',
    desc: 'Icy crystal cape rendered live in-game on play.minemc.sbs & all MINIA clients + 50 Coins.'
  },
  {
    id: 'minia-pvp-crimson',
    cat: 'pack',
    name: 'MINIA BloodPvP 16x Pack',
    subtitle: 'Competitive Texture Bundle',
    rarity: 'Popular',
    priceInr: 99,
    priceUsd: 1.19,
    color: '#ef4444',
    accent: '#f87171',
    image: './assets/market/minia-pvp-crimson.jpg',
    desc: 'Crimson low-fire flames, short PvP blades, outlined ores & thin 1px crosshair + 50 Bonus Coins.'
  },
  {
    id: 'royal-crown',
    cat: 'hat',
    name: 'MINIA Champion Crown',
    subtitle: 'Floating Golden Crown',
    rarity: 'Rare',
    priceInr: 129,
    priceUsd: 1.49,
    color: '#f59e0b',
    accent: '#fde047',
    image: './assets/market/royal-crown.jpg',
    desc: 'Royal Golden Crest Cape in-game (multiplayer synced) + 3D Crown in Wardrobe + 50 Coins.'
  },
  {
    id: 'void-cloak',
    cat: 'cloak',
    name: 'Ender Void Rift Cloak',
    subtitle: 'Animated Amethyst Trail',
    rarity: 'Epic',
    priceInr: 149,
    priceUsd: 1.79,
    color: '#a855f7',
    accent: '#e879f9',
    image: './assets/market/void-rift.jpg',
    desc: 'Violet Ender cape synced live in-game on your back for all MINIA players + 50 Bonus Coins.'
  },
  {
    id: 'crimson-cape',
    cat: 'cloak',
    name: 'Nether Flame Cloak',
    subtitle: 'Blaze Ember Glow',
    rarity: 'Epic',
    priceInr: 149,
    priceUsd: 1.79,
    color: '#ef4444',
    accent: '#fb923c',
    image: './assets/market/crimson-flame.jpg',
    desc: 'Forged crimson cape visible in-game across singleplayer & multiplayer servers + 50 Bonus Coins.'
  },
  {
    id: 'aether-wings',
    cat: 'cloak',
    name: 'Aether Emerald Wings',
    subtitle: 'Mythic 3D Back Wings',
    rarity: 'Mythic',
    priceInr: 249,
    priceUsd: 2.99,
    color: '#22c55e',
    accent: '#2dd4bf',
    image: './assets/market/aether-wings.jpg',
    desc: 'Cyan-emerald Aether Cape rendered live in-game + 3D wings in Wardrobe + 50 Bonus Coins.'
  },
  {
    id: 'minia-supporter-bundle',
    cat: 'bundle',
    name: 'MINIA Founder All-Access',
    subtitle: 'Every Cloak + Wings + Crown + Packs',
    rarity: 'Best Value',
    priceInr: 499,
    priceUsd: 5.99,
    color: '#fbbf24',
    accent: '#10b981',
    image: './assets/market/minia-founder-bundle.jpg',
    desc: 'Instant unlock for ALL in-game multiplayer capes, BloodPvP 16x Pack & 500 Bonus Coins!'
  }
];

const COMMUNITY_DATA = {
  topDonator: {
    name: 'R1P_LEGEND',
    title: 'Biggest Rank Purchaser • Crown Patron #1',
    avatar: 'https://mc-heads.net/avatar/R1P_LEGEND/128',
    desc: 'Recognized as the biggest rank buyer and key supporter of the Mine MC realm. Thank you for your legendary commitment!'
  },
  supporters: [
    { rank: 1, name: 'PIRATE 989', badge: 'Legendary Supporter' },
    { rank: 2, name: '_『ɪᴛs』ᴘᴀᴠᴀɴ⁰⁸⁰⁹', badge: 'Elite Supporter' },
    { rank: 3, name: 'X_SORON5401', badge: 'Elite Supporter' },
    { rank: 4, name: 'beaconx7', badge: 'Prime Supporter' },
    { rank: 5, name: 'x4nprem', badge: 'Prime Supporter' },
    { rank: 6, name: 'XolticPlayz', badge: 'Dedicated Supporter' },
    { rank: 7, name: 'ryuk17016', badge: 'Dedicated Supporter' },
    { rank: 8, name: 'OP_YASH_16', badge: 'Valued Supporter' },
    { rank: 9, name: 'Rohan_D', badge: 'Valued Supporter' },
    { rank: 10, name: 'Proman01', badge: 'Valued Supporter' },
    { rank: 11, name: '.Arjunop603', badge: 'Honored Supporter' },
    { rank: 12, name: 'vidhaan_playz', badge: 'Honored Supporter' },
    { rank: 13, name: 'LUFFY BHAI', badge: 'Honored Supporter' },
    { rank: 14, name: 'mayur.m.p_62025', badge: 'Honored Supporter' }
  ],
  ogBors: [
    { name: '_『ɪᴛs』ᴘᴀᴠᴀɴ⁰⁸⁰⁹', title: 'OG Pioneer' },
    { name: 'krishnashortlive', title: 'OG Veteran' },
    { name: 'SolnexusX', title: 'OG Legend' },
    { name: 'rackeldevs', title: 'OG Veteran' },
    { name: 'MR KILLER', title: 'OG Slayer' },
    { name: 'pixuuu', title: 'OG Architect' }
  ],
  staff: [
    {
      name: 'MINE_X_299',
      role: 'Owner & Creator (MINE X aka DARAKSHAAN)',
      badge: 'Owner',
      color: '#ef4444',
      avatar: './assets/minex-avatar.webp',
      discord: 'minex2990',
      desc: 'Creator of MINIA Launcher (Windows Only) & Founder of Mine MC.'
    },
    {
      name: 'krishnashortlive',
      role: 'Server Administrator',
      badge: 'Admin',
      color: '#38bdf8',
      avatar: 'https://mc-heads.net/avatar/krishnashortlive/128',
      discord: 'krishnashortlive',
      desc: 'Oversees daily server operations, player disputes, and community events.'
    },
    {
      name: 'X_soron5401',
      role: 'Lead Builder',
      badge: 'Builder',
      color: '#10b981',
      avatar: 'https://mc-heads.net/avatar/.harshal_208x/128',
      discord: 'harshal_208x',
      desc: 'Master architect behind Mine MC spawns, warps, and PvP arenas.'
    },
    {
      name: 'itspavan1912',
      role: 'Lead Builder',
      badge: 'Builder',
      color: '#10b981',
      avatar: 'https://mc-heads.net/avatar/.itspavan1912/128',
      discord: 'itspavan1912',
      desc: 'Master architect behind Mine MC spawns, warps, and event builds.'
    }
  ],
  rules: [
    { num: 1, title: 'Respect Everyone', severity: 'High', color: '#f59e0b', desc: 'Toxicity, harassment, bullying, and racism are strictly prohibited in-game & on Discord.' },
    { num: 2, title: 'No Hacking / Cheating', severity: 'Critical', color: '#ef4444', desc: 'X-Ray, KillAura, Fly, Baritone, and Auto-Clickers (>15 CPS) lead to an immediate permanent ban.' },
    { num: 3, title: 'No Bug Abuse', severity: 'Critical', color: '#ef4444', desc: 'Report dupes or glitches to staff via Discord ticket immediately instead of exploiting them.' },
    { num: 4, title: 'No Spamming', severity: 'Medium', color: '#38bdf8', desc: 'Avoid chat flooding, excessive caps, automated messages, or unsolicited staff pings.' },
    { num: 5, title: 'No Advertising', severity: 'High', color: '#f59e0b', desc: 'Do not advertise external Minecraft IPs, Discord invites, or channels without Owner permission.' },
    { num: 6, title: 'Respect Staff Decisions', severity: 'Medium', color: '#38bdf8', desc: 'Open a formal ticket on Discord rather than arguing with staff in public chat.' },
    { num: 7, title: 'Fair Giveaways', severity: 'Medium', color: '#38bdf8', desc: 'No alt accounts or fake entries in server giveaways or community events.' },
    { num: 8, title: 'Account Safety', severity: 'High', color: '#f59e0b', desc: 'Never share your password or OTP. Staff will NEVER ask for account credentials.' },
    { num: 9, title: 'Punishment Progression', severity: 'Info', color: '#a855f7', desc: 'Warning → Mute → Kick → Temp Ban → Permanent Ban (severe cheats bypass directly to perm ban).' },
    { num: 10, title: 'Have Fun & Play Fair!', severity: 'Friendly', color: '#10b981', desc: 'Build, explore, trade, and keep Mine MC welcoming for Java & Bedrock players.' }
  ]
};

const PREVIEW_HTML = {
  wardrobe: `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap">
      <div style="flex:1;min-width:190px">
        <span class="pill" style="font-size:11px;margin-bottom:8px">Millida-Style Skin &amp; Nametag Sync</span>
        <h3 style="font-size:19px;margin-bottom:6px">Search Any Player Skin + 3D Wardrobe</h3>
        <p style="font-size:13px;color:#cbd5e1;line-height:1.5">Search any Minecraft nametag (or upload a custom .PNG) — every MINIA Launcher player sees your skin &amp; cape live in multiplayer.</p>
      </div>
      <img src="./assets/market/minia-founder-bundle.jpg" alt="MINIA 3D Wardrobe" style="width:155px;height:112px;object-fit:cover;border-radius:12px;border:1px solid rgba(52,211,153,0.45)" />
    </div>`,
  capes: `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap">
      <div style="flex:1;min-width:190px">
        <span class="pill" style="font-size:11px;margin-bottom:8px">64×32 CustomSkinAPI Capes</span>
        <h3 style="font-size:19px;margin-bottom:6px">Real In-Game Multiplayer Capes</h3>
        <p style="font-size:13px;color:#cbd5e1;line-height:1.5">Unlock Emerald, MineMC Partner, Ender Void, Crimson Flame &amp; Aether Capes visible directly on your back in-game.</p>
      </div>
      <img src="./assets/market/aether-wings.jpg" alt="MINIA In-Game Capes" style="width:155px;height:112px;object-fit:cover;border-radius:12px;border:1px solid rgba(45,212,191,0.45)" />
    </div>`,
  pvppack: `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap">
      <div style="flex:1;min-width:190px">
        <span class="pill" style="font-size:11px;margin-bottom:8px">Built-in PvP Resource Pack</span>
        <h3 style="font-size:19px;margin-bottom:6px">MINIA PvP &amp; BloodPvP 16x</h3>
        <p style="font-size:13px;color:#cbd5e1;line-height:1.5">Low Fire, Short Swords, Outlined Ores, Borderless Glass &amp; 1-click auto-enable without downloading anything manually.</p>
      </div>
      <img src="./assets/market/minia-pvp-crimson.jpg" alt="MINIA PvP Pack" style="width:155px;height:112px;object-fit:cover;border-radius:12px;border:1px solid rgba(239,68,68,0.45)" />
    </div>`,
  fps: `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap">
      <div style="flex:1;min-width:190px">
        <span class="pill" style="font-size:11px;margin-bottom:8px">Zero-Lag Pipeline</span>
        <h3 style="font-size:19px;margin-bottom:6px">Java Sodium + MINIA Rust Engine</h3>
        <p style="font-size:13px;color:#cbd5e1;line-height:1.5">Automatic duplicate-mod cleanup, singleplayer simulation tuning, Sodium + Lithium + ZGC flags, plus Rust 26.3 Vulkan engine.</p>
      </div>
      <img src="./assets/market/minemc-partner.jpg" alt="MINIA FPS Engine" style="width:155px;height:112px;object-fit:cover;border-radius:12px;border:1px solid rgba(56,189,248,0.45)" />
    </div>`
};

let activeCategory = 'all';
let activeCommTab = 'supporters';
let currency = 'INR';
let cart = [];

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

function formatPrice(item) {
  if (item.priceInr === 0) return 'FREE';
  return currency === 'INR' ? `₹${item.priceInr}` : `$${item.priceUsd.toFixed(2)}`;
}

function addItemToCart(found) {
  if (!found) return;
  if (!cart.some((c) => c.id === found.id)) {
    cart.push(found);
    updateCartUI();
    showToast(`Added "${found.name}" to cart!`);
  } else {
    showToast(`"${found.name}" is already in your cart.`);
  }
  document.getElementById('cart-drawer').classList.add('open');
}

function renderRanks() {
  const grid = document.getElementById('ranks-grid');
  if (!grid) return;
  grid.innerHTML = SERVER_RANKS.map(
    (r) => `
    <div class="card market-card rank-card" style="border-color:${r.color}55">
      <div>
        <div class="market-art-wrap" style="border-color:${r.color}44">
          <img src="${esc(r.image)}" alt="${esc(r.name)}" class="market-art-img" loading="lazy" />
          <div class="market-art-overlay">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
              <span class="rarity-tag" style="border-color:${r.color}aa">${esc(r.tier)}</span>
              <span class="rarity-tag font-mono" style="color:${r.color}">${esc(r.duration)}</span>
            </div>
            <strong style="font-size:19px;font-weight:900;color:#fff;text-shadow:0 2px 12px rgba(0,0,0,0.95)">${esc(r.name)}</strong>
          </div>
        </div>
        <div class="market-body">
          <ul class="rank-perks" style="margin-top:2px">
            ${r.perks.map((p) => `<li>${esc(p)}</li>`).join('')}
          </ul>
          <div class="cmd-pills">
            ${r.commands.map((c) => `<span class="cmd-pill">${esc(c)}</span>`).join('')}
          </div>
        </div>
      </div>
      <div class="market-foot">
        <div>
          <strong style="font-size:20px;color:#fff">${formatPrice(r)}</strong>
          <div style="font-size:11px;color:#fbbf24">FamPay / UPI Instant</div>
        </div>
        <button type="button" class="btn-primary" data-add-rank="${esc(r.id)}" style="padding:8px 16px;font-size:12.5px">
          Buy Rank
        </button>
      </div>
    </div>`
  ).join('');

  grid.querySelectorAll('[data-add-rank]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-add-rank');
      addItemToCart(SERVER_RANKS.find((x) => x.id === id));
    });
  });
}

function renderMarket() {
  const grid = document.getElementById('market-grid');
  if (!grid) return;
  const list = STORE_ITEMS.filter((i) => activeCategory === 'all' || i.cat === activeCategory);
  grid.innerHTML = list
    .map(
      (item) => `
      <div class="card market-card" style="border-color:${item.color}44">
        <div>
          <div class="market-art-wrap" style="border-color:${item.color}44">
            <img src="${esc(item.image)}" alt="${esc(item.name)}" class="market-art-img" loading="lazy" />
            <div class="market-art-overlay">
              <span class="rarity-tag" style="border-color:${item.color}aa">${esc(item.rarity)}</span>
              <strong style="font-size:17px;color:#fff;text-shadow:0 2px 10px rgba(0,0,0,0.9)">${esc(item.name)}</strong>
            </div>
          </div>
          <div class="market-body">
            <div style="font-size:11.5px;font-weight:800;color:${item.accent};text-transform:uppercase;letter-spacing:0.04em">
              ${esc(item.subtitle)}
            </div>
            <p style="font-size:13px;color:#cbd5e1;margin-top:6px;min-height:42px;line-height:1.45">${esc(item.desc)}</p>
          </div>
        </div>
        <div class="market-foot">
          <div>
            <strong style="font-size:18px;color:#fff">${formatPrice(item)}</strong>
            ${item.priceInr > 0 ? `<div style="font-size:11px;color:#fbbf24">Instant Gift Delivery</div>` : `<div style="font-size:11px;color:#34d399">Starter Unlock</div>`}
          </div>
          ${
            item.priceInr === 0
              ? `<a href="#download" class="btn-secondary" style="padding:8px 14px;font-size:12.5px">Included Free</a>`
              : `<button type="button" class="btn-primary" data-add-cart="${esc(item.id)}" style="padding:8px 15px;font-size:12.5px">Buy Now</button>`
          }
        </div>
      </div>`
    )
    .join('');

  grid.querySelectorAll('[data-add-cart]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-add-cart');
      addItemToCart(STORE_ITEMS.find((i) => i.id === id));
    });
  });
}

function renderCommunity() {
  const panel = document.getElementById('community-panel');
  if (!panel) return;

  if (activeCommTab === 'supporters') {
    const td = COMMUNITY_DATA.topDonator;
    panel.innerHTML = `
      <div class="card spotlight-card">
        <img src="${esc(td.avatar)}" alt="${esc(td.name)}" class="avatar-frame" />
        <div style="flex:1;min-width:220px">
          <span class="pill" style="background:rgba(251,191,36,0.18);border-color:rgba(251,191,36,0.6);color:#fde68a;margin-bottom:6px">
            👑 ${esc(td.title)}
          </span>
          <h3 style="font-size:24px;font-weight:900;color:#fff">${esc(td.name)}</h3>
          <p style="font-size:13.5px;color:#cbd5e1;margin-top:4px">${esc(td.desc)}</p>
        </div>
      </div>

      <h3 style="font-size:17px;margin-bottom:12px;color:#fff">Top 14 Server Supporters</h3>
      <div class="grid-4" style="margin-bottom:24px">
        ${COMMUNITY_DATA.supporters
          .map(
            (s) => `
          <div class="supporter-chip">
            <div>
              <strong style="font-size:13.5px;color:#fff">#${s.rank} ${esc(s.name)}</strong>
              <div style="font-size:11px;color:var(--accent-bright)">${esc(s.badge)}</div>
            </div>
            <span style="font-size:16px">🏆</span>
          </div>`
          )
          .join('')}
      </div>

      <h3 style="font-size:17px;margin-bottom:12px;color:#fff">OG BORS Veterans</h3>
      <div class="grid-3">
        ${COMMUNITY_DATA.ogBors
          .map(
            (o) => `
          <div class="supporter-chip">
            <div>
              <strong style="font-size:14px;color:#fff">${esc(o.name)}</strong>
              <div style="font-size:11.5px;color:#7dd3fc">${esc(o.title)}</div>
            </div>
            <span class="cmd-pill">OG</span>
          </div>`
          )
          .join('')}
      </div>`;
    return;
  }

  if (activeCommTab === 'staff') {
    panel.innerHTML = `
      <div class="grid-2">
        ${COMMUNITY_DATA.staff
          .map(
            (st) => `
          <div class="card" style="display:flex;align-items:center;gap:16px;border-color:${st.color}44">
            <img src="${esc(st.avatar)}" alt="${esc(st.name)}" class="avatar-frame" style="border-color:${st.color}" />
            <div>
              <span class="rank-badge" style="background:${st.color}22;border-color:${st.color}66;color:#fff;margin-bottom:6px">
                ${esc(st.badge)}
              </span>
              <h3 style="font-size:18px;font-weight:900;color:#fff">${esc(st.name)}</h3>
              <div style="font-size:12px;font-weight:700;color:${st.color}">${esc(st.role)} • Discord: <span class="font-mono">${esc(st.discord)}</span></div>
              <p style="font-size:12.5px;color:#cbd5e1;margin-top:5px">${esc(st.desc)}</p>
            </div>
          </div>`
          )
          .join('')}
      </div>`;
    return;
  }

  panel.innerHTML = `
    <div class="grid-2">
      ${COMMUNITY_DATA.rules
        .map(
          (r) => `
        <div class="card" style="padding:16px 18px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:6px">
            <strong style="font-size:15px;color:#fff">#${r.num} ${esc(r.title)}</strong>
            <span class="severity-tag" style="background:${r.color}22;border:1px solid ${r.color}66;color:#fff">${esc(r.severity)}</span>
          </div>
          <p style="font-size:13px;color:#cbd5e1">${esc(r.desc)}</p>
        </div>`
        )
        .join('')}
    </div>`;
}

function updateCartUI() {
  const countEl = document.getElementById('cart-count');
  const itemsEl = document.getElementById('cart-items');
  const totalEl = document.getElementById('cart-total');
  if (countEl) countEl.textContent = String(cart.length);

  if (itemsEl) {
    itemsEl.innerHTML = cart.length
      ? cart
          .map(
            (item) => `
        <div class="cart-item">
          <div>
            <strong style="font-size:14px">${esc(item.name)}</strong>
            <div style="font-size:12px;color:var(--muted)">${formatPrice(item)}</div>
          </div>
          <button type="button" class="btn-secondary" data-remove-cart="${esc(item.id)}" style="padding:5px 10px;font-size:11.5px;color:#fca5a5">
            Remove
          </button>
        </div>`
          )
          .join('')
      : `<div style="padding:20px;text-align:center;color:var(--muted);font-size:13px">Your cart is empty. Pick a Mine MC Server Rank or MINIA Market item!</div>`;

    itemsEl.querySelectorAll('[data-remove-cart]').forEach((b) => {
      b.addEventListener('click', () => {
        const rid = b.getAttribute('data-remove-cart');
        cart = cart.filter((c) => c.id !== rid);
        updateCartUI();
      });
    });
  }

  if (totalEl) {
    const sum = cart.reduce((acc, i) => acc + (currency === 'INR' ? i.priceInr : i.priceUsd), 0);
    totalEl.textContent = currency === 'INR' ? `₹${sum}` : `$${sum.toFixed(2)}`;
  }

  const totalInr = cart.reduce((acc, i) => acc + Number(i.priceInr || 0), 0);
  const fampayBox = document.getElementById('fampay-box');
  const qrImg = document.getElementById('fampay-qr-img');
  const deepLink = document.getElementById('fampay-deeplink');
  if (fampayBox && qrImg && deepLink) {
    if (totalInr > 0) {
      const ignRaw = (document.getElementById('buyer-ign')?.value || 'Player').trim();
      const upiUri = `upi://pay?pa=${encodeURIComponent(FAMPAY_UPI_ID)}&pn=${encodeURIComponent(FAMPAY_PAYEE_NAME)}&am=${totalInr}&cu=INR&tn=${encodeURIComponent('MINIA ' + ignRaw)}`;
      qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=175x175&margin=8&data=${encodeURIComponent(upiUri)}`;
      deepLink.href = upiUri;
      deepLink.textContent = `Pay ₹${totalInr} via FamPay / UPI App`;
      fampayBox.style.display = 'flex';
    } else {
      fampayBox.style.display = 'none';
    }
  }
}

function initCanvasBg() {
  const canvas = document.getElementById('bg-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let w = 0;
  let h = 0;
  let t = 0;
  const cubes = Array.from({ length: 34 }, (_, i) => ({
    x: ((i * 61) % 100) / 100,
    y: ((i * 37) % 100) / 100,
    s: 3 + (i % 4) * 2,
    v: 0.00016 + (i % 5) * 0.00007
  }));

  const resize = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w;
    canvas.height = h;
  };
  resize();
  window.addEventListener('resize', resize);

  const frame = () => {
    ctx.fillStyle = '#05080f';
    ctx.fillRect(0, 0, w, h);

    const g1 = ctx.createRadialGradient(w * 0.2, h * 0.18, 20, w * 0.2, h * 0.18, w * 0.52);
    g1.addColorStop(0, 'rgba(16, 185, 129, 0.14)');
    g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    const g2 = ctx.createRadialGradient(w * 0.85, h * 0.55, 20, w * 0.85, h * 0.55, w * 0.48);
    g2.addColorStop(0, 'rgba(56, 189, 248, 0.11)');
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);

    for (const c of cubes) {
      c.y -= c.v;
      if (c.y < -0.05) c.y = 1.05;
      ctx.save();
      ctx.translate(c.x * w, c.y * h);
      ctx.rotate(t + c.s);
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.22)';
      ctx.strokeRect(-c.s, -c.s, c.s * 2, c.s * 2);
      ctx.restore();
    }
    t += 0.008;
    requestAnimationFrame(frame);
  };
  frame();
}

async function loadPublicCatalogAndAnnouncements() {
  try {
    const res = await fetch('/api/public/catalog');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.items)) {
        for (const srvItem of data.items) {
          const local = STORE_ITEMS.find((i) => i.id === srvItem.id);
          if (local && typeof srvItem.priceInr === 'number') {
            local.priceInr = srvItem.priceInr;
          }
        }
        renderMarket();
        updateCartUI();
      }
    }
  } catch {
    // Running statically without API backend
  }

  try {
    const res = await fetch('/api/public/announcements');
    if (res.ok) {
      const data = await res.json();
      const first = Array.isArray(data.announcements) ? data.announcements[0] : null;
      const bar = document.getElementById('live-announcements');
      const content = document.getElementById('announcement-content');
      if (first && bar && content) {
        content.innerHTML = `<span class="pill" style="padding:2px 8px;font-size:10.5px">${esc(first.badge || 'NOTICE')}</span> <strong>${esc(first.title)}:</strong> <span>${esc(first.message)}</span>`;
        bar.style.display = 'block';
      }
    }
  } catch {
    // Ignore when static
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initCanvasBg();
  renderRanks();
  renderMarket();
  renderCommunity();
  updateCartUI();
  loadPublicCatalogAndAnnouncements();

  const stage = document.getElementById('preview-stage');
  if (stage) stage.innerHTML = PREVIEW_HTML.wardrobe;
  document.querySelectorAll('#preview-tabs .preview-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#preview-tabs .preview-tab').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const key = btn.getAttribute('data-tab');
      if (stage && PREVIEW_HTML[key]) stage.innerHTML = PREVIEW_HTML[key];
    });
  });

  document.querySelectorAll('#market-filters .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#market-filters .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeCategory = btn.getAttribute('data-cat');
      renderMarket();
    });
  });

  document.querySelectorAll('#community-tabs .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#community-tabs .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeCommTab = btn.getAttribute('data-comm');
      renderCommunity();
    });
  });

  document.querySelectorAll('#currency-switch .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#currency-switch .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      currency = btn.getAttribute('data-curr');
      renderRanks();
      renderMarket();
      updateCartUI();
    });
  });

  const drawer = document.getElementById('cart-drawer');
  document.getElementById('open-cart-btn')?.addEventListener('click', () => drawer.classList.add('open'));
  document.getElementById('close-cart-btn')?.addEventListener('click', () => drawer.classList.remove('open'));
  drawer?.addEventListener('click', (e) => {
    if (e.target === drawer) drawer.classList.remove('open');
  });

  document.getElementById('buyer-ign')?.addEventListener('input', () => updateCartUI());

  document.getElementById('checkout-btn')?.addEventListener('click', async () => {
    if (!cart.length) {
      showToast('Add a rank or cosmetic item to your cart first!');
      return;
    }
    const ign = document.getElementById('buyer-ign')?.value.trim();
    const emailInput = document.getElementById('buyer-email')?.value.trim();
    const email = emailInput || `${ign.toLowerCase()}@fampay.minemc.sbs`;
    const utr = document.getElementById('buyer-utr')?.value.trim() || '';
    if (!/^[A-Za-z0-9_]{2,16}$/.test(ign || '')) {
      showToast('Enter a valid Minecraft IGN (2-16 characters).');
      return;
    }
    if (!utr || utr.length < 6) {
      showToast('Pay via FamPay QR above & enter your UPI Ref / UTR number!');
      return;
    }

    const receipt = document.getElementById('checkout-receipt');
    const summary = cart.map((i) => i.name).join(', ');
    let orderId = '';
    let totalInr = cart.reduce((s, i) => s + i.priceInr, 0);

    try {
      const res = await fetch('/api/public/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ign, email, utr, itemIds: cart.map((i) => i.id) })
      });
      if (res.ok) {
        const data = await res.json();
        orderId = data.orderId;
        totalInr = data.totalInr;
      } else {
        const errData = await res.json().catch(() => ({}));
        if (errData.error) {
          showToast(errData.error);
          return;
        }
      }
    } catch {
      // Static fallback
    }

    if (receipt) {
      receipt.style.display = 'block';
      receipt.innerHTML = `
        <strong>${orderId ? `Order ${esc(orderId)} Submitted — Waiting for Confirmation` : 'Order Queued!'}</strong><br/>
        Player: <strong>${esc(ign)}</strong> • Total: <strong>₹${totalInr}</strong> (UTR: <span class="font-mono">${esc(utr)}</span>)<br/>
        Items: ${esc(summary)}<br/>
        Once the owner verifies your FamPay payment in the Admin Console, your order flips to <strong>Confirmed</strong>!
        ${orderId ? `<br/><button type="button" class="btn-secondary" id="receipt-check-btn" data-order-id="${esc(orderId)}" style="margin-top:8px;padding:6px 12px;font-size:12px">Refresh Payment Status</button>` : ''}
      `;
      document.getElementById('receipt-check-btn')?.addEventListener('click', () => {
        const inp = document.getElementById('status-lookup-input');
        if (inp) inp.value = orderId;
        checkOrderStatus(orderId);
      });
    }
    showToast(orderId ? `Order ${orderId} submitted for owner check!` : 'Order summary prepared!');
  });

  async function checkOrderStatus(rawQuery) {
    const q = String(rawQuery || '').trim();
    const outEl = document.getElementById('status-lookup-result');
    if (!q || !outEl) return;
    outEl.style.display = 'block';
    outEl.innerHTML = '<span style="color:#94a3b8">Checking payment status...</span>';
    const param = q.toUpperCase().startsWith('ORD-')
      ? `orderId=${encodeURIComponent(q.toUpperCase())}`
      : `ign=${encodeURIComponent(q)}`;
    try {
      const res = await fetch(`/api/public/orders/status?${param}`);
      const data = await res.json();
      if (!res.ok) {
        outEl.innerHTML = `<span style="color:#fca5a5">${esc(data.error || 'Could not check status.')}</span>`;
        return;
      }
      const list = Array.isArray(data.orders) ? data.orders : [];
      if (!list.length) {
        outEl.innerHTML = '<span style="color:#94a3b8">No matching orders found yet.</span>';
        return;
      }
      outEl.innerHTML = list
        .map((o) => {
          const badge =
            o.status === 'confirmed'
              ? '<strong style="color:#34d399">✅ Payment Confirmed!</strong>'
              : o.status === 'rejected'
              ? `<strong style="color:#fca5a5">❌ ${esc(o.statusNote || 'Payment not received')}</strong>`
              : '<strong style="color:#fde68a">⏳ Pending Owner FamPay Check</strong>';
          const keysHtml = o.deliveredKeys?.length
            ? `<div class="font-mono" style="margin-top:4px;color:#34d399;word-break:break-all">Unlock Key(s): ${o.deliveredKeys.map(esc).join(' | ')}</div>`
            : '';
          return `<div style="padding:8px 10px;border-radius:10px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.09);margin-top:6px">
            <strong>${esc(o.orderId)}</strong> (${esc(o.ign)}) • ₹${o.totalInr} • ${badge}
            <div style="color:#cbd5e1;font-size:12px">Items: ${o.items.map((i) => esc(i.name)).join(', ')}</div>
            ${keysHtml}
          </div>`;
        })
        .join('');
    } catch {
      outEl.innerHTML = '<span style="color:#fca5a5">Could not reach order server right now.</span>';
    }
  }

  document.getElementById('status-lookup-btn')?.addEventListener('click', () => {
    checkOrderStatus(document.getElementById('status-lookup-input')?.value);
  });

  document.querySelectorAll('[data-copy-ip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ip = btn.getAttribute('data-copy-ip') || 'play.minemc.sbs';
      navigator.clipboard?.writeText(ip).then(() => showToast(`Copied server IP: ${ip}`)).catch(() => showToast(ip));
    });
  });

  document.querySelectorAll('[data-copy-upi]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const upi = btn.getAttribute('data-copy-upi') || FAMPAY_UPI_ID;
      navigator.clipboard?.writeText(upi).then(() => showToast(`Copied FamPay UPI ID: ${upi}`)).catch(() => showToast(upi));
    });
  });

  fetch('https://api.mcsrvstat.us/2/play.minemc.sbs')
    .then((r) => r.json())
    .then((data) => {
      const el = document.getElementById('minemc-live-status');
      const heroCount = document.getElementById('hero-player-count');
      if (data?.online && data?.players) {
        if (el) {
          el.innerHTML = `<strong style="color:#34d399">${data.players.online}/${data.players.max} online right now</strong> • Integrated inside MINIA Launcher with 1-click Join.`;
        }
        if (heroCount) {
          heroCount.textContent = `${data.players.online}/${data.players.max} Players`;
        }
      }
    })
    .catch(() => {});

  // Mobile bottom navigation active highlight (click + scroll spy)
  const mbnItems = Array.from(document.querySelectorAll('.mobile-bottom-nav .mbn-item'));
  if (mbnItems.length) {
    const setActiveMbn = (id) => {
      mbnItems.forEach((el) => el.classList.toggle('active', el.getAttribute('data-mbn') === id));
    };
    mbnItems.forEach((el) => {
      el.addEventListener('click', () => setActiveMbn(el.getAttribute('data-mbn')));
    });
    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              setActiveMbn(entry.target.id);
              break;
            }
          }
        },
        { rootMargin: '-35% 0px -50% 0px' }
      );
      ['hero', 'ranks', 'reviews', 'donate', 'downloads'].forEach((id) => {
        const sec = document.getElementById(id);
        if (sec) obs.observe(sec);
      });
    }
  }

  // Player Reviews System
  const DEFAULT_STARTER_REVIEWS = [
    {
      id: 'REV-INIT1',
      ign: 'R1P_LEGEND',
      title: 'Smoothest 20 TPS SMP & Fast Client',
      comment: 'Zero lag spikes on play.minemc.sbs and MINIA Launcher boosted my FPS cleanly with all PvP mods ready.',
      target: 'both',
      rating: 5,
      createdAt: Date.now() - 86400000 * 3
    },
    {
      id: 'REV-INIT2',
      ign: 'KushalPlayz',
      title: 'Love the Custom Capes & Nametag Skins',
      comment: 'Searching any skin by nametag and seeing my cape in-game with friends feels super clean.',
      target: 'launcher',
      rating: 5,
      createdAt: Date.now() - 86400000 * 2
    },
    {
      id: 'REV-INIT3',
      ign: 'Mr_DraxOP',
      title: 'Great Ranks & Active Staff',
      comment: 'Crossplay Java + Bedrock works awesome with my phone friends on port 25548.',
      target: 'server',
      rating: 5,
      createdAt: Date.now() - 86400000
    }
  ];

  let activeReviewFilter = 'all';
  let selectedStars = 5;
  let allReviews = [...DEFAULT_STARTER_REVIEWS];

  function paintStars(count) {
    document.querySelectorAll('#review-star-picker .star-btn').forEach((btn) => {
      const val = Number(btn.getAttribute('data-star'));
      btn.classList.toggle('active', val <= count);
    });
  }

  function renderReviews() {
    const listEl = document.getElementById('reviews-list');
    const scoreEl = document.getElementById('review-avg-score');
    const starsEl = document.getElementById('review-avg-stars');
    const labelEl = document.getElementById('review-total-label');
    if (!listEl) return;

    const avg = allReviews.length
      ? (allReviews.reduce((s, r) => s + Number(r.rating || 5), 0) / allReviews.length).toFixed(1)
      : '5.0';
    if (scoreEl) scoreEl.textContent = avg;
    if (starsEl) starsEl.textContent = '★'.repeat(Math.round(Number(avg))) + '☆'.repeat(5 - Math.round(Number(avg)));
    if (labelEl) labelEl.textContent = `${allReviews.length} player review${allReviews.length === 1 ? '' : 's'} across MINIA & Mine MC`;

    const shown = activeReviewFilter === 'all' ? allReviews : allReviews.filter((r) => r.target === activeReviewFilter || r.target === 'both');
    listEl.innerHTML = shown.length
      ? shown
          .map((r) => {
            const targetTag = r.target === 'launcher' ? 'MINIA Launcher' : r.target === 'server' ? 'MineMC Server' : 'Launcher + Server';
            const stars = '★'.repeat(Math.max(1, Math.min(5, Number(r.rating || 5))));
            return `
              <div class="card review-card">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                  <strong style="font-size:14.5px;color:#fff">${esc(r.ign)}</strong>
                  <span class="pill" style="font-size:10px;padding:2px 8px">${esc(targetTag)}</span>
                </div>
                <div style="color:#fbbf24;font-size:14px;letter-spacing:1px">${stars}</div>
                <div style="font-size:14px;font-weight:800;color:#e2e8f0">${esc(r.title)}</div>
                <p style="font-size:12.5px;color:#cbd5e1;line-height:1.5">${esc(r.comment)}</p>
              </div>`;
          })
          .join('')
      : '<div class="card" style="padding:20px;color:var(--muted)">No reviews in this category yet — be the first to write one!</div>';
  }

  async function loadReviews() {
    try {
      const res = await fetch('/api/public/reviews');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.reviews) && data.reviews.length) {
          allReviews = data.reviews;
        }
      }
    } catch {
      // Static fallback
    }
    renderReviews();
  }

  document.querySelectorAll('#review-star-picker .star-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedStars = Number(btn.getAttribute('data-star')) || 5;
      paintStars(selectedStars);
    });
  });

  document.querySelectorAll('#review-filter-tabs .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#review-filter-tabs .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeReviewFilter = btn.getAttribute('data-rev-filter') || 'all';
      renderReviews();
    });
  });

  document.getElementById('review-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ign = document.getElementById('rev-ign')?.value.trim() || '';
    const title = document.getElementById('rev-title')?.value.trim() || '';
    const comment = document.getElementById('rev-comment')?.value.trim() || '';
    const target = document.getElementById('rev-target')?.value || 'both';
    try {
      const res = await fetch('/api/public/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ign, title, comment, target, rating: selectedStars })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.review) {
          allReviews = [data.review, ...allReviews.filter((r) => !String(r.id).startsWith('REV-INIT'))];
          renderReviews();
          document.getElementById('review-form')?.reset();
          selectedStars = 5;
          paintStars(5);
          showToast('Thank you! Your review is now live.');
          return;
        }
      } else {
        const err = await res.json().catch(() => ({}));
        if (err.error) {
          showToast(err.error);
          return;
        }
      }
    } catch {
      // Static local preview fallback
    }
    if (ign.length >= 2 && comment.length >= 6) {
      allReviews = [{ id: 'REV-LOCAL-' + Date.now(), ign, title: title || 'Player Review', comment, target, rating: selectedStars, createdAt: Date.now() }, ...allReviews];
      renderReviews();
      document.getElementById('review-form')?.reset();
      showToast('Review added!');
    }
  });

  // Donations Section (FamPay UPI + Live Confirmed Supporters Wall)
  function updateDonateQr() {
    const amtInput = document.getElementById('don-amount');
    const amount = Math.max(10, Math.round(Number(amtInput?.value) || 100));
    const ign = (document.getElementById('don-ign')?.value || 'Supporter').trim();
    const upiUri = `upi://pay?pa=${encodeURIComponent(FAMPAY_UPI_ID)}&pn=${encodeURIComponent(FAMPAY_PAYEE_NAME)}&am=${amount}&cu=INR&tn=${encodeURIComponent('Donate MINIA ' + ign)}`;
    const qrImg = document.getElementById('don-qr-img');
    const link = document.getElementById('don-deeplink');
    if (qrImg) qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=170x170&margin=8&data=${encodeURIComponent(upiUri)}`;
    if (link) {
      link.href = upiUri;
      link.textContent = `Donate ₹${amount} via FamPay / UPI App`;
    }
  }

  document.querySelectorAll('#donate-presets .donate-preset').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#donate-presets .donate-preset').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const amt = btn.getAttribute('data-don-amt') || '100';
      const inp = document.getElementById('don-amount');
      if (inp) inp.value = amt;
      updateDonateQr();
    });
  });

  document.getElementById('don-amount')?.addEventListener('input', () => {
    document.querySelectorAll('#donate-presets .donate-preset').forEach((b) => b.classList.remove('active'));
    updateDonateQr();
  });
  document.getElementById('don-ign')?.addEventListener('input', updateDonateQr);

  async function loadDonations() {
    const wall = document.getElementById('donors-wall');
    const totalEl = document.getElementById('donate-total-raised');
    let list = [];
    let total = 0;
    try {
      const res = await fetch('/api/public/donations');
      if (res.ok) {
        const data = await res.json();
        list = Array.isArray(data.donations) ? data.donations : [];
        total = Number(data.totalRaisedInr || 0);
      }
    } catch {
      // Static fallback
    }
    if (totalEl) totalEl.textContent = total > 0 ? `₹${total}` : 'Supporter Powered';
    if (wall) {
      wall.innerHTML = list.length
        ? list
            .map(
              (d) => `
            <div class="supporter-chip">
              <div>
                <strong style="font-size:13.5px;color:#fff">✅ ${esc(d.ign)}</strong>
                ${d.note ? `<div style="font-size:11.5px;color:#cbd5e1;margin-top:2px">"${esc(d.note)}"</div>` : ''}
              </div>
              <span class="font-mono" style="font-weight:800;color:#34d399;font-size:13px">₹${d.amountInr}</span>
            </div>`
            )
            .join('')
        : '<div class="supporter-chip"><div><strong style="font-size:13px;color:#fff">Be our next Confirmed Donor!</strong><div style="font-size:11.5px;color:var(--muted)">Donations verified via FamPay appear live right here.</div></div><span>❤️</span></div>';
    }
  }

  document.getElementById('donate-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ign = document.getElementById('don-ign')?.value.trim() || '';
    const amountInr = Math.round(Number(document.getElementById('don-amount')?.value) || 0);
    const utr = document.getElementById('don-utr')?.value.trim() || '';
    const note = document.getElementById('don-note')?.value.trim() || '';
    const cause = document.getElementById('don-cause')?.value || 'both';
    const receipt = document.getElementById('donate-receipt');

    try {
      const res = await fetch('/api/public/donations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ign, amountInr, utr, note, cause })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Could not submit donation.');
        return;
      }
      if (receipt) {
        receipt.style.display = 'block';
        receipt.innerHTML = `<strong>Donation ${esc(data.donationId)} Recorded!</strong><br/>Thank you <strong>${esc(ign)}</strong> for supporting MINIA &amp; MineMC with <strong>₹${amountInr}</strong>. Once confirmed in FamPay, your name appears on the Supporters Wall!`;
      }
      document.getElementById('donate-form')?.reset();
      updateDonateQr();
      showToast(`Thank you ${ign}! Support recorded for verification.`);
    } catch {
      showToast('Donation server unreachable right now.');
    }
  });

  paintStars(5);
  loadReviews();
  updateDonateQr();
  loadDonations();
});
