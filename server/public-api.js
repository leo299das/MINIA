const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const { MARKET_ITEMS } = require('../electron/core/marketCatalog');

const SERVER_RANKS = [
  { id: 'rank-vip', name: 'MineMC VIP Rank (30 Days)', priceInr: 100 },
  { id: 'rank-mvp', name: 'MineMC MVP Rank (30 Days)', priceInr: 199 },
  { id: 'rank-elite', name: 'MineMC ELITE Rank (30 Days)', priceInr: 254 },
  { id: 'rank-immortal', name: 'MineMC IMMORTAL Rank (30 Days)', priceInr: 450 },
  { id: 'rank-deadliest', name: 'MineMC DEADLIEST Rank (30 Days)', priceInr: 650 },
  { id: 'rank-god_of_hell', name: 'MineMC GOD OF HELL Rank', priceInr: 1400 },
  { id: 'rank-doom_god', name: 'MineMC DOOM GOD Rank', priceInr: 2000 }
];
const ALL_STORE_PRODUCTS = [...MARKET_ITEMS, ...SERVER_RANKS];

const DEFAULT_PORT = Number(process.env.PUBLIC_PORT || 4080);
const DEFAULT_HOST = process.env.PUBLIC_HOST || '127.0.0.1';
const DEFAULT_WEB_ROOT = path.resolve(__dirname, '..', 'website');
const DEFAULT_DATA_DIR = process.env.PUBLIC_DATA_DIR || path.resolve(__dirname, 'data');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.exe': 'application/octet-stream',
  '.apk': 'application/vnd.android.package-archive'
};

const BLOCKED_PATH_RE =
  /(^|\/)(\.|admin|wp-admin|wp-login|phpmyadmin|server-status|actuator|config|vault|keys|backups|cgi-bin)(\/|$)|\.(env|git|sql|enc|pem|key|bak|log|ini|yml|yaml|sh|ps1)$/i;

const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data: https:; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; connect-src 'self' https://api.mcsrvstat.us; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains'
};

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

function readJsonBody(req, maxBytes = 16384) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > maxBytes) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function createRateLimiter(windowMs, maxRequests) {
  const hits = new Map();
  return (key) => {
    const now = Date.now();
    const list = (hits.get(key) || []).filter((ts) => now - ts < windowMs);
    if (list.length >= maxRequests) {
      hits.set(key, list);
      return false;
    }
    list.push(now);
    hits.set(key, list);
    return true;
  };
}

function sendJson(res, status, obj, extraHeaders = {}) {
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(JSON.stringify(obj));
}

function sendNotFound(res) {
  res.writeHead(404, {
    ...SECURITY_HEADERS,
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end('Not Found');
}

function createPublicServer(options = {}) {
  const webRoot = path.resolve(options.webRoot || DEFAULT_WEB_ROOT);
  const dataDir = path.resolve(options.dataDir || DEFAULT_DATA_DIR);
  fs.mkdirSync(dataDir, { recursive: true });

  const readLimiter = createRateLimiter(60 * 1000, 90);
  const orderLimiter = createRateLimiter(10 * 60 * 1000, 8);

  return http.createServer(async (req, res) => {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    let reqPath;
    try {
      reqPath = decodeURIComponent(parsedUrl.pathname);
    } catch {
      return sendNotFound(res);
    }

    const clientIp = String(req.headers['cf-connecting-ip'] || req.socket.remoteAddress || 'unknown')
      .split(',')[0]
      .trim();

    // Stealth 404 for all scanners, dotfiles, private keys, or admin probes
    if (BLOCKED_PATH_RE.test(reqPath) || reqPath.includes('..') || reqPath.includes('\0')) {
      return sendNotFound(res);
    }

    // Public read/write APIs
    if (reqPath.startsWith('/api/public/')) {
      if (!readLimiter(clientIp)) {
        return sendJson(res, 429, { error: 'Too many requests. Try again shortly.' });
      }

      if (req.method === 'GET' && reqPath === '/api/public/health') {
        return sendJson(res, 200, { ok: true, service: 'minia-public' });
      }

      if (req.method === 'GET' && reqPath === '/api/public/announcements') {
        const list = readJsonSafe(path.join(dataDir, 'announcements.json'), []);
        return sendJson(res, 200, {
          announcements: Array.isArray(list) ? list.slice(0, 10) : []
        });
      }

      if (req.method === 'GET' && reqPath === '/api/public/version') {
        const rel = readJsonSafe(path.join(dataDir, 'launcher-release.json'), {
          latestVersion: '1.0.0',
          downloadUrl: 'https://www.minemc.sbs/downloads/MINIA-Launcher-Setup-1.0.0.exe',
          releaseNotes: ''
        });
        return sendJson(res, 200, rel);
      }

      if (req.method === 'GET' && reqPath === '/api/public/catalog') {
        const overrides = readJsonSafe(path.join(dataDir, 'catalog-overrides.json'), {});
        const items = MARKET_ITEMS.map((item) => {
          const ov = overrides[item.id];
          return ov && typeof ov.priceInr === 'number'
            ? { ...item, priceInr: Math.max(0, Math.round(ov.priceInr)) }
            : item;
        });
        return sendJson(res, 200, { currency: 'INR', items });
      }

      if (req.method === 'GET' && reqPath === '/api/public/gifts') {
        const ign = String(parsedUrl.searchParams.get('ign') || '').trim();
        if (!/^[A-Za-z0-9_]{2,16}$/.test(ign)) {
          return sendJson(res, 400, { error: 'Valid Minecraft IGN required.' });
        }
        const ignLower = ign.toLowerCase();
        const all = readJsonSafe(path.join(dataDir, 'gifts.json'), []);
        const matched = (Array.isArray(all) ? all : [])
          .filter((g) => String(g.ignLower || '').toLowerCase() === ignLower && g.key)
          .slice(0, 20)
          .map((g) => ({
            id: g.id,
            ign: g.ign,
            itemName: g.itemName,
            grantCoins: Number(g.grantCoins || 0),
            note: g.note || '',
            key: g.key,
            createdAt: g.createdAt
          }));
        return sendJson(res, 200, { gifts: matched });
      }

      if (req.method === 'POST' && reqPath === '/api/public/orders') {
        if (!orderLimiter(clientIp)) {
          return sendJson(res, 429, { error: 'Order rate limit reached. Wait a few minutes.' });
        }
        try {
          const body = await readJsonBody(req, 8192);
          const ign = String(body.ign || '').trim();
          const email = String(body.email || '').trim().slice(0, 120);
          const utr = String(body.utr || '').trim().slice(0, 64);
          const itemIds = Array.isArray(body.itemIds) ? body.itemIds : [];

          if (!/^[A-Za-z0-9_]{2,16}$/.test(ign)) {
            return sendJson(res, 400, { error: 'Minecraft username must be 2-16 letters, numbers, or underscores.' });
          }
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return sendJson(res, 400, { error: 'Enter a valid email address.' });
          }

          const overrides = readJsonSafe(path.join(dataDir, 'catalog-overrides.json'), {});
          const validItems = itemIds
            .map((id) => ALL_STORE_PRODUCTS.find((m) => m.id === id))
            .filter(Boolean)
            .slice(0, 10);

          if (!validItems.length) {
            return sendJson(res, 400, { error: 'Select at least one valid Market item.' });
          }

          const totalInr = validItems.reduce((sum, m) => {
            const ov = overrides[m.id];
            const price = ov && typeof ov.priceInr === 'number' ? Math.max(0, Math.round(ov.priceInr)) : m.priceInr;
            return sum + price;
          }, 0);

          const orderId = `ORD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
          const order = {
            orderId,
            ign,
            email,
            utr,
            items: validItems.map((i) => ({ id: i.id, name: i.name })),
            totalInr,
            status: 'pending',
            createdAt: Date.now()
          };

          const ordersPath = path.join(dataDir, 'orders.json');
          const existing = readJsonSafe(ordersPath, []);
          writeJsonAtomic(ordersPath, [order, ...(Array.isArray(existing) ? existing : [])].slice(0, 300));

          return sendJson(res, 201, { ok: true, orderId, totalInr, ign, status: 'pending' });
        } catch (err) {
          return sendJson(res, 400, { error: err.message });
        }
      }

      if (req.method === 'GET' && reqPath === '/api/public/orders/status') {
        const orderIdQ = String(parsedUrl.searchParams.get('orderId') || '').trim().toUpperCase();
        const ignQ = String(parsedUrl.searchParams.get('ign') || '').trim().toLowerCase();
        if (!orderIdQ && !/^[a-z0-9_]{2,16}$/.test(ignQ)) {
          return sendJson(res, 400, { error: 'Enter a valid Order ID (ORD-...) or Minecraft IGN.' });
        }
        const orders = readJsonSafe(path.join(dataDir, 'orders.json'), []);
        const matches = (Array.isArray(orders) ? orders : [])
          .filter((o) => (orderIdQ ? String(o.orderId).toUpperCase() === orderIdQ : String(o.ign || '').toLowerCase() === ignQ))
          .slice(0, 10)
          .map((o) => ({
            orderId: o.orderId,
            ign: o.ign,
            items: o.items,
            totalInr: o.totalInr,
            status: o.status === 'delivered' ? 'confirmed' : o.status || 'pending',
            statusNote: o.statusNote || '',
            deliveredKeys: o.status === 'confirmed' || o.status === 'delivered' ? o.deliveredKeys || (o.deliveredKey ? [o.deliveredKey] : []) : [],
            createdAt: o.createdAt,
            confirmedAt: o.confirmedAt || null
          }));
        return sendJson(res, 200, { orders: matches });
      }

      // CustomSkinAPI Protocol for In-Game Multiplayer Skin & Cape Sync (Millida-style)
      if (req.method === 'POST' && reqPath === '/api/public/csl/sync') {
        try {
          const body = await readJsonBody(req, 196608);
          const ign = String(body.ign || '').trim();
          if (!/^[A-Za-z0-9_]{2,16}$/.test(ign)) {
            return sendJson(res, 400, { error: 'Valid Minecraft IGN required.' });
          }
          const model = body.model === 'slim' ? 'slim' : 'default';
          const texturesDir = path.join(dataDir, 'csl', 'textures');
          const profilesDir = path.join(dataDir, 'csl', 'profiles');
          fs.mkdirSync(texturesDir, { recursive: true });
          fs.mkdirSync(profilesDir, { recursive: true });

          const savePngB64 = (b64) => {
            if (!b64 || typeof b64 !== 'string') return '';
            const buf = Buffer.from(b64, 'base64');
            if (buf.length < 24 || buf.length > 98304) return '';
            // Verify exact PNG magic bytes
            if (buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) return '';
            const hash = crypto.createHash('sha256').update(buf).digest('hex');
            const dest = path.join(texturesDir, hash);
            if (!fs.existsSync(dest)) fs.writeFileSync(dest, buf);
            return hash;
          };

          const skinHash = savePngB64(body.skinPngBase64);
          const capeHash = savePngB64(body.capePngBase64);
          if (!skinHash && !capeHash) {
            return sendJson(res, 400, { error: 'At least one valid PNG skin or cape texture required.' });
          }

          const profile = {
            username: ign,
            ...(skinHash ? { skins: { [model]: skinHash } } : {}),
            ...(capeHash ? { cape: capeHash } : {})
          };
          writeJsonAtomic(path.join(profilesDir, `${ign.toLowerCase()}.json`), profile);
          return sendJson(res, 200, { ok: true, profile });
        } catch (err) {
          return sendJson(res, 400, { error: err.message });
        }
      }

      if (req.method === 'GET' && reqPath.startsWith('/api/public/csl/textures/')) {
        const hashRaw = reqPath.slice('/api/public/csl/textures/'.length).replace(/\.png$/i, '');
        if (!/^[a-f0-9]{64}$/.test(hashRaw)) {
          return sendNotFound(res);
        }
        const texFile = path.join(dataDir, 'csl', 'textures', hashRaw);
        if (!fs.existsSync(texFile)) return sendNotFound(res);
        res.writeHead(200, {
          ...SECURITY_HEADERS,
          'Content-Type': 'image/png',
          'Cache-Control': 'public, max-age=604800, immutable'
        });
        fs.createReadStream(texFile).pipe(res);
        return;
      }

      if (req.method === 'GET' && reqPath.startsWith('/api/public/csl/') && reqPath.endsWith('.json')) {
        const ign = reqPath.slice('/api/public/csl/'.length, -5);
        if (!/^[A-Za-z0-9_]{2,16}$/.test(ign)) {
          return sendNotFound(res);
        }
        const profPath = path.join(dataDir, 'csl', 'profiles', `${ign.toLowerCase()}.json`);
        if (!fs.existsSync(profPath)) return sendNotFound(res);
        const profile = readJsonSafe(profPath, null);
        if (!profile) return sendNotFound(res);
        return sendJson(res, 200, profile);
      }

      // Launcher heartbeat: counts active logged-in & playing sessions strictly for Owner Admin Console
      if (req.method === 'POST' && reqPath === '/api/public/presence') {
        try {
          const body = await readJsonBody(req, 2048);
          const clientId = String(body.clientId || '').trim().replace(/[^A-Za-z0-9-]/g, '').slice(0, 48);
          const ign = String(body.ign || 'Player').trim().slice(0, 16);
          if (!clientId || !/^[A-Za-z0-9_]{2,16}$/.test(ign)) {
            return sendJson(res, 400, { error: 'Valid clientId and IGN required.' });
          }
          const accountType = body.accountType === 'microsoft' ? 'microsoft' : 'offline';
          const status = body.status === 'playing' ? 'playing' : 'browsing';
          const edition = body.edition === 'rust' ? 'rust' : 'java';
          const version = String(body.version || '').replace(/[^A-Za-z0-9._+-]/g, '').slice(0, 24);
          const serverAddr = String(body.server || '').replace(/[^A-Za-z0-9.:_-]/g, '').slice(0, 64);

          const presPath = path.join(dataDir, 'presence.json');
          const now = Date.now();
          const dayAgo = now - 24 * 60 * 60 * 1000;
          const prev = readJsonSafe(presPath, {});
          const cleanMap = {};
          for (const [k, v] of Object.entries(prev && typeof prev === 'object' ? prev : {})) {
            if (v && Number(v.lastSeen) >= dayAgo) cleanMap[k] = v;
          }
          cleanMap[clientId] = {
            clientId,
            ign,
            accountType,
            status,
            edition,
            version,
            server: serverAddr,
            lastSeen: now
          };
          writeJsonAtomic(presPath, cleanMap);
          return sendJson(res, 200, { ok: true });
        } catch (err) {
          return sendJson(res, 400, { error: err.message });
        }
      }

      // Public Player Reviews (Launcher & MineMC Server)
      if (req.method === 'GET' && reqPath === '/api/public/reviews') {
        const list = readJsonSafe(path.join(dataDir, 'reviews.json'), []);
        const clean = (Array.isArray(list) ? list : []).slice(0, 60);
        const avg = clean.length
          ? Number((clean.reduce((s, r) => s + Number(r.rating || 5), 0) / clean.length).toFixed(1))
          : 5.0;
        return sendJson(res, 200, { reviews: clean, averageRating: avg, totalCount: clean.length });
      }

      if (req.method === 'POST' && reqPath === '/api/public/reviews') {
        if (!orderLimiter(clientIp)) {
          return sendJson(res, 429, { error: 'Please wait a moment before posting another review.' });
        }
        try {
          const body = await readJsonBody(req, 4096);
          const ign = String(body.ign || '').trim().replace(/[<>]/g, '').slice(0, 20);
          const title = String(body.title || '').trim().replace(/[<>]/g, '').slice(0, 64);
          const comment = String(body.comment || '').trim().replace(/[<>]/g, '').slice(0, 320);
          const target = ['launcher', 'server', 'both'].includes(body.target) ? body.target : 'both';
          const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating) || 5)));

          if (!/^[A-Za-z0-9_ ]{2,20}$/.test(ign)) {
            return sendJson(res, 400, { error: 'Enter your Minecraft username or name (2-20 characters).' });
          }
          if (comment.length < 6) {
            return sendJson(res, 400, { error: 'Write at least a few words about your experience (min 6 chars).' });
          }

          const revPath = path.join(dataDir, 'reviews.json');
          const prev = readJsonSafe(revPath, []);
          const review = {
            id: `REV-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
            ign,
            title: title || (rating >= 4 ? 'Great FPS & Server!' : 'Community Feedback'),
            comment,
            target,
            rating,
            createdAt: Date.now()
          };
          const next = [review, ...(Array.isArray(prev) ? prev : [])].slice(0, 120);
          writeJsonAtomic(revPath, next);
          const avg = Number((next.reduce((s, r) => s + Number(r.rating || 5), 0) / next.length).toFixed(1));
          return sendJson(res, 201, { ok: true, review, averageRating: avg, totalCount: next.length });
        } catch (err) {
          return sendJson(res, 400, { error: err.message });
        }
      }

      // Public Support Donations (FamPay UPI for Launcher + Server)
      if (req.method === 'GET' && reqPath === '/api/public/donations') {
        const list = readJsonSafe(path.join(dataDir, 'donations.json'), []);
        const confirmed = (Array.isArray(list) ? list : [])
          .filter((d) => d.status === 'confirmed')
          .slice(0, 40)
          .map((d) => ({
            donationId: d.donationId,
            ign: d.ign,
            amountInr: Number(d.amountInr || 0),
            cause: d.cause || 'both',
            note: d.note || '',
            createdAt: d.createdAt,
            confirmedAt: d.confirmedAt || d.createdAt
          }));
        const totalRaisedInr = confirmed.reduce((s, d) => s + Number(d.amountInr || 0), 0);
        return sendJson(res, 200, { donations: confirmed, totalRaisedInr, supporterCount: confirmed.length });
      }

      if (req.method === 'POST' && reqPath === '/api/public/donations') {
        if (!orderLimiter(clientIp)) {
          return sendJson(res, 429, { error: 'Donation submission rate limit reached. Wait a few minutes.' });
        }
        try {
          const body = await readJsonBody(req, 4096);
          const ign = String(body.ign || '').trim().replace(/[<>]/g, '').slice(0, 20);
          const amountInr = Math.round(Number(body.amountInr) || 0);
          const utr = String(body.utr || '').trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48);
          const note = String(body.note || '').trim().replace(/[<>]/g, '').slice(0, 140);
          const cause = ['launcher', 'server', 'both'].includes(body.cause) ? body.cause : 'both';

          if (!/^[A-Za-z0-9_ ]{2,20}$/.test(ign)) {
            return sendJson(res, 400, { error: 'Enter your Minecraft IGN or Supporter Name (2-20 characters).' });
          }
          if (amountInr < 10 || amountInr > 100000) {
            return sendJson(res, 400, { error: 'Donation amount must be between ₹10 and ₹1,00,000.' });
          }
          if (utr.length < 6) {
            return sendJson(res, 400, { error: 'Enter the FamPay / UPI Ref (UTR) number after paying.' });
          }

          const donPath = path.join(dataDir, 'donations.json');
          const prev = readJsonSafe(donPath, []);
          const donation = {
            donationId: `DON-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
            ign,
            amountInr,
            cause,
            utr,
            note,
            status: 'pending',
            createdAt: Date.now()
          };
          writeJsonAtomic(donPath, [donation, ...(Array.isArray(prev) ? prev : [])].slice(0, 300));
          return sendJson(res, 201, {
            ok: true,
            donationId: donation.donationId,
            ign,
            amountInr,
            status: 'pending'
          });
        } catch (err) {
          return sendJson(res, 400, { error: err.message });
        }
      }

      return sendNotFound(res);
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return sendNotFound(res);
    }

    // Strict static serving confined strictly to website/
    const relPath = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
    const candidate = path.resolve(webRoot, relPath);
    if (!candidate.startsWith(webRoot + path.sep) && candidate !== path.join(webRoot, 'index.html')) {
      return sendNotFound(res);
    }

    let filePath = candidate;
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(webRoot, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    const isImmutable = /\.(css|js|png|jpg|jpeg|webp|ico|svg)$/i.test(ext);

    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': mime,
      'Cache-Control': isImmutable ? 'public, max-age=604800, immutable' : 'no-cache'
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  });
}

if (require.main === module) {
  const server = createPublicServer();
  server.listen(DEFAULT_PORT, DEFAULT_HOST, () => {
    console.log(`MINIA Public Web & Hardened API listening on http://${DEFAULT_HOST}:${DEFAULT_PORT}`);
  });
}

module.exports = { createPublicServer, SECURITY_HEADERS };
