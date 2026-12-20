/**
 * Configure your real payment checkout link / UPI / Tebex URL below so
 * buyers completing orders on www.minemc.sbs/#market pay directly to you.
 */
const STORE_PAYMENT_CONFIG = {
  brandName: 'MINIA Launcher Store',
  checkoutUrl: '', // Optional: e.g. 'https://buy.stripe.com/...' or 'https://minemc.tebex.io'
  upiId: '', // Optional: e.g. 'yourname@okaxis'
  supportDiscord: 'https://discord.gg/minemc'
};

const STORE_ITEMS = [
  {
    id: 'minemc-cape',
    cat: 'cloak',
    name: 'MineMC Partner Cape',
    subtitle: 'Season 5 Partner Edition',
    rarity: 'Partner',
    priceUsd: 1.99,
    priceInr: 149,
    color: '#38bdf8',
    accent: '#60a5fa',
    desc: 'Icy crystal cape featuring official MineMC Partner styling on your 3D character.'
  },
  {
    id: 'void-cloak',
    cat: 'cloak',
    name: 'Ender Void Rift Cloak',
    subtitle: 'Amethyst Rift Edge',
    rarity: 'Epic',
    priceUsd: 3.99,
    priceInr: 299,
    color: '#a855f7',
    accent: '#e879f9',
    desc: 'Violet Ender cloak rendered with flowing motion in your MINIA 3D Wardrobe.'
  },
  {
    id: 'crimson-cape',
    cat: 'cloak',
    name: 'Nether Flame Cloak',
    subtitle: 'Blaze Ember Trim',
    rarity: 'Epic',
    priceUsd: 3.99,
    priceInr: 299,
    color: '#ef4444',
    accent: '#fb923c',
    desc: 'Glowing crimson cloak paired with PvP flame particle accents.'
  },
  {
    id: 'aether-wings',
    cat: 'cloak',
    name: 'Aether Emerald Wings',
    subtitle: 'Mythic 3D Back Cosmetic',
    rarity: 'Mythic',
    priceUsd: 5.99,
    priceInr: 449,
    color: '#10b981',
    accent: '#2dd4bf',
    desc: 'Luminous emerald crystal wings hovering softly behind your character.'
  },
  {
    id: 'royal-crown',
    cat: 'hat',
    name: 'MINIA Champion Crown',
    subtitle: 'Floating Golden Crown',
    rarity: 'Rare',
    priceUsd: 2.99,
    priceInr: 229,
    color: '#f59e0b',
    accent: '#fde047',
    desc: 'Golden voxel crown displayed above your Minecraft character head.'
  },
  {
    id: 'minia-pvp-crimson',
    cat: 'pack',
    name: 'MINIA BloodPvP 16x Pack',
    subtitle: 'Custom PvP Resource Pack',
    rarity: 'Rare',
    priceUsd: 2.49,
    priceInr: 179,
    color: '#ef4444',
    accent: '#f87171',
    desc: 'Crimson low-fire flames, short PvP blades, outlined ores & frameless glass.'
  },
  {
    id: 'minia-supporter-bundle',
    cat: 'bundle',
    name: 'MINIA Founder All-Access',
    subtitle: 'Every Cloak + Wings + PvP Pack',
    rarity: 'Legendary',
    priceUsd: 9.99,
    priceInr: 799,
    color: '#fbbf24',
    accent: '#10b981',
    desc: 'Instant unlock for all cloaks, wings, crowns, BloodPvP 16x pack & Founder badge.'
  }
];

const PREVIEW_HTML = {
  wardrobe: `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap">
      <div style="flex:1;min-width:190px">
        <span class="pill" style="font-size:11px;margin-bottom:8px">Live 3D Character</span>
        <h3 style="font-size:19px;margin-bottom:6px">Interactive 3D Skin &amp; Cloak Preview</h3>
        <p style="font-size:13px;color:#cbd5e1">Drag your Minecraft character 360° right on Home, upload any custom .PNG skin, or pull your live Mojang skin via Microsoft Sign-In.</p>
      </div>
      <div style="width:110px;height:130px;border-radius:14px;background:rgba(16,185,129,0.14);border:1px solid rgba(16,185,129,0.45);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px">
        <div style="width:36px;height:36px;background:#d2996c;border:2px solid #4a2c16;border-radius:6px"></div>
        <div style="width:40px;height:44px;background:linear-gradient(180deg,#0284c7,#10b981);border-radius:6px"></div>
        <span style="font-size:10px;color:#34d399;font-weight:800">360° 3D MODEL</span>
      </div>
    </div>`,
  pvppack: `
    <span class="pill" style="font-size:11px;margin-bottom:8px">Built-in PvP Resource Pack</span>
    <h3 style="font-size:19px;margin-bottom:6px">MINIA PvP CleanPack (16x)</h3>
    <p style="font-size:13px;color:#cbd5e1;margin-bottom:10px">1-click install &amp; auto-enable directly from your Home card:</p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12px">
      <div style="padding:8px 10px;border-radius:9px;background:rgba(255,255,255,0.05)">✦ Low Fire Flames</div>
      <div style="padding:8px 10px;border-radius:9px;background:rgba(255,255,255,0.05)">✦ Outlined PvP Ores</div>
      <div style="padding:8px 10px;border-radius:9px;background:rgba(255,255,255,0.05)">✦ Short Clean Swords</div>
      <div style="padding:8px 10px;border-radius:9px;background:rgba(255,255,255,0.05)">✦ Clear Borderless Glass</div>
    </div>`,
  auth: `
    <span class="pill" style="font-size:11px;margin-bottom:8px;border-color:rgba(56,189,248,0.5);color:#7dd3fc">Xbox Live + Offline</span>
    <h3 style="font-size:19px;margin-bottom:6px">Microsoft Premium Sign-In Ready</h3>
    <p style="font-size:13px;color:#cbd5e1">Connect official Microsoft accounts inside MINIA Launcher with automatic token refresh, real Mojang UUIDs, and verified skins — alongside unlimited local offline accounts.</p>`,
  fps: `
    <span class="pill" style="font-size:11px;margin-bottom:8px">Zero-Lag Pipeline</span>
    <h3 style="font-size:19px;margin-bottom:6px">Dual Engine FPS Boost Lab</h3>
    <p style="font-size:13px;color:#cbd5e1">Run Java Edition with 1-click Sodium, Lithium &amp; ZGC tuning — or launch MINIA Rust Engine (26.3 Vulkan) with built-in Dynamic Lights, Keystrokes, Waypoints &amp; Minimap.</p>`
};

let activeCategory = 'all';
let currency = 'USD';
let cart = [];

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

function formatPrice(item) {
  return currency === 'INR' ? `₹${item.priceInr}` : `$${item.priceUsd.toFixed(2)}`;
}

function renderMarket() {
  const grid = document.getElementById('market-grid');
  if (!grid) return;
  const list = STORE_ITEMS.filter((i) => activeCategory === 'all' || i.cat === activeCategory);
  grid.innerHTML = list
    .map(
      (item) => `
      <div class="card">
        <div class="market-banner" style="background:radial-gradient(circle at 25% 25%, ${item.accent}44, ${item.color}22 65%, rgba(6,10,18,0.92)); border:1px solid ${item.color}55">
          <span class="rarity-tag">${item.rarity}</span>
          <strong style="font-size:16px;color:#fff">${item.name}</strong>
        </div>
        <div style="font-size:12px;font-weight:700;color:${item.accent}">${item.subtitle}</div>
        <p style="font-size:13px;color:#cbd5e1;margin-top:5px;min-height:42px">${item.desc}</p>
        <div class="market-foot">
          <strong style="font-size:17px;color:#fff">${formatPrice(item)}</strong>
          <button type="button" class="btn-primary" data-add-cart="${item.id}" style="padding:8px 14px;font-size:12.5px">
            Add to Cart
          </button>
        </div>
      </div>`
    )
    .join('');

  grid.querySelectorAll('[data-add-cart]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-add-cart');
      const found = STORE_ITEMS.find((i) => i.id === id);
      if (!found) return;
      if (!cart.some((c) => c.id === id)) {
        cart.push(found);
        updateCartUI();
        showToast(`Added "${found.name}" to cart!`);
      } else {
        showToast(`"${found.name}" is already in your cart.`);
      }
      document.getElementById('cart-drawer').classList.add('open');
    });
  });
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
            <strong style="font-size:14px">${item.name}</strong>
            <div style="font-size:12px;color:var(--muted)">${formatPrice(item)}</div>
          </div>
          <button type="button" class="btn-secondary" data-remove-cart="${item.id}" style="padding:5px 10px;font-size:11.5px;color:#fca5a5">
            Remove
          </button>
        </div>`
          )
          .join('')
      : `<div style="padding:20px;text-align:center;color:var(--muted);font-size:13px">Your cart is empty. Add any MINIA Cloak, Crown, or PvP Bundle!</div>`;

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

document.addEventListener('DOMContentLoaded', () => {
  initCanvasBg();
  renderMarket();
  updateCartUI();

  // Preview switcher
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

  // Market filters
  document.querySelectorAll('#market-filters .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#market-filters .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeCategory = btn.getAttribute('data-cat');
      renderMarket();
    });
  });

  document.querySelectorAll('#currency-switch .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#currency-switch .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      currency = btn.getAttribute('data-curr');
      renderMarket();
      updateCartUI();
    });
  });

  // Cart Drawer
  const drawer = document.getElementById('cart-drawer');
  document.getElementById('open-cart-btn')?.addEventListener('click', () => drawer.classList.add('open'));
  document.getElementById('close-cart-btn')?.addEventListener('click', () => drawer.classList.remove('open'));
  drawer?.addEventListener('click', (e) => {
    if (e.target === drawer) drawer.classList.remove('open');
  });

  // Checkout Action
  document.getElementById('checkout-btn')?.addEventListener('click', () => {
    if (!cart.length) {
      showToast('Add an item to your cart first!');
      return;
    }
    const ign = document.getElementById('buyer-ign')?.value.trim();
    const email = document.getElementById('buyer-email')?.value.trim();
    if (!ign || !email) {
      showToast('Enter your Minecraft username and email.');
      return;
    }
    const receipt = document.getElementById('checkout-receipt');
    const summary = cart.map((i) => i.name).join(', ');
    if (STORE_PAYMENT_CONFIG.checkoutUrl) {
      window.open(STORE_PAYMENT_CONFIG.checkoutUrl, '_blank', 'noopener');
    }
    if (receipt) {
      receipt.style.display = 'block';
      receipt.innerHTML = `
        <strong>Order Queued for ${ign}</strong><br/>
        Items: ${summary}<br/>
        ${STORE_PAYMENT_CONFIG.upiId ? `Pay via UPI: <span class="font-mono">${STORE_PAYMENT_CONFIG.upiId}</span><br/>` : ''}
        After payment verification, your <strong>MINIA Order Key</strong> is delivered to <strong>${email}</strong> — paste it inside <strong>MINIA Launcher → Market → Redeem</strong> to unlock your items + 50 bonus Coins!
      `;
    }
    showToast('Order summary prepared!');
  });

  // Copy IP
  document.querySelectorAll('[data-copy-ip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ip = btn.getAttribute('data-copy-ip') || 'play.minemc.sbs';
      navigator.clipboard?.writeText(ip).then(() => showToast(`Copied server IP: ${ip}`)).catch(() => showToast(ip));
    });
  });

  // Live MineMC player count on website
  fetch('https://api.mcsrvstat.us/2/play.minemc.sbs')
    .then((r) => r.json())
    .then((data) => {
      const el = document.getElementById('minemc-live-status');
      if (el && data?.online && data?.players) {
        el.innerHTML = `<strong style="color:#34d399">${data.players.online}/${data.players.max} online right now</strong> • Integrated inside MINIA Launcher with 1-click Join.`;
      }
    })
    .catch(() => {});
});
