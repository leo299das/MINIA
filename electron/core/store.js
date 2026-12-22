const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');
const { MARKET_ITEMS, DEFAULT_UNLOCKED, verifyOrderCode } = require('./marketCatalog');

/**
 * Generates a deterministic Mojang-compatible offline UUIDv3 for a local username.
 * Matches Minecraft's `UUID.nameUUIDFromBytes(("OfflinePlayer:" + username).getBytes(UTF_8))`.
 */
function generateOfflineUUID(username) {
  const hash = crypto.createHash('md5').update(`OfflinePlayer:${username}`, 'utf8').digest();
  hash[6] = (hash[6] & 0x0f) | 0x30; // version 3
  hash[8] = (hash[8] & 0x3f) | 0x80; // variant IETF
  const hex = hash.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

class LauncherStore {
  constructor(baseDir) {
    this.baseDir = baseDir;
    this.configFile = path.join(baseDir, 'mania-config.json');
    this.ensureDir(baseDir);
    this.data = this.load();
  }

  ensureDir(dir) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  getDefaultData() {
    const totalRamMB = Math.round(os.totalmem() / (1024 * 1024));
    const defaultRam = Math.min(4096, Math.max(2048, Math.floor((totalRamMB * 0.4) / 256) * 256));
    const defaultUser = 'Steve';

    return {
      settings: {
        gameDir: path.join(this.baseDir, 'gamedata'),
        theme: 'overworld', // overworld | nether | end | deepdark | custom
        accentColor: '', // optional custom hex override e.g. #10b981
        backgroundType: 'preset', // preset | custom | solid
        backgroundPreset: 'voxel-aurora', // voxel-aurora | cyber-grid | nether-ember | end-crystal | sculk-pulse | dark-obsidian
        customBackgroundPath: '',
        backgroundBlur: 0,
        backgroundOpacity: 90,
        backgroundMotion: true,
        backgroundImage: 'none', // deprecated MineMC default removed
        particlesEnabled: false,
        animationsEnabled: true,
        closeOnLaunch: false,
        showSnapshots: false,
        showHistorical: false,
        defaultJavaPath: '',
        concurrentDownloads: 36,
        language: 'en',
        discordRpcEnabled: true,
        discordClientId: ''
      },
      clientFeatures: {
        // Horizon Graphics & Engine
        resolutionScale: 100,
        graphicsApi: 'auto',
        hdrEnabled: false,
        fullbright: false,
        dynamicLights: true,
        hideBlockBreakParticles: false,
        // Horizon Extras & QoL
        quickZoom: true,
        minimap: true,
        waypoints: true,
        betterChat: true,
        mouseTweaks: true,
        inventorySort: true,
        autoReconnect: true,
        ownNameTag: false,
        // Horizon PvP & HUD Widgets
        hudFps: true,
        hudCoords: true,
        hudPing: true,
        hudCps: false,
        hudKeystrokes: false,
        hudArmor: true,
        hudPotions: true,
        hudReach: false,
        customCrosshair: false,
        clearWater: false,
        clearLava: false,
        fixedTime: 'off',
        // Cosmetics & Wardrobe (Horizon + FastClient)
        cosmeticHat: 'none',
        cosmeticBack: 'emerald-cape',
        cosmeticPet: 'none',
        cosmeticAura: 'none',
        cosmeticsVisible: true,
        // FastClient Optimization
        fastLaunch: true,
        zeroBloatMode: true
      },
      accounts: [
        {
          id: 'acc-default',
          username: defaultUser,
          uuid: generateOfflineUUID(defaultUser),
          type: 'local',
          skinPreset: 'steve',
          customSkinPath: '',
          createdAt: Date.now()
        }
      ],
      activeAccountId: 'acc-default',
      market: {
        coins: 150,
        unlockedItems: [...DEFAULT_UNLOCKED],
        redeemedCodes: []
      },
      profiles: [
        {
          id: 'prof-fps-latest',
          name: 'MINIA Java FPS (Latest)',
          edition: 'java',
          version: '26.4',
          loader: 'fabric',
          loaderVersion: '',
          ramMB: defaultRam,
          jvmPreset: 'mania-ultra',
          customJvmArgs: '',
          javaPath: '',
          width: 1280,
          height: 720,
          fullscreen: false,
          icon: 'emerald',
          gameDir: '',
          fpsOptimized: true,
          lastPlayed: null,
          playTimeMinutes: 0
        },
        {
          id: 'prof-rust-horizon',
          name: 'MINIA Rust Edition (26.3)',
          edition: 'rust',
          version: '26.3',
          loader: 'minia-rust',
          loaderVersion: '1.0',
          ramMB: defaultRam,
          jvmPreset: 'vanilla',
          customJvmArgs: '',
          javaPath: '',
          width: 1280,
          height: 720,
          fullscreen: false,
          icon: 'nether',
          gameDir: '',
          fpsOptimized: true,
          lastPlayed: null,
          playTimeMinutes: 0
        },
        {
          id: 'prof-120',
          name: '1.20.4 Performance',
          edition: 'java',
          version: '1.20.4',
          loader: 'fabric',
          loaderVersion: '',
          ramMB: defaultRam,
          jvmPreset: 'mania-ultra',
          customJvmArgs: '',
          javaPath: '',
          width: 1280,
          height: 720,
          fullscreen: false,
          icon: 'diamond',
          gameDir: '',
          fpsOptimized: true,
          lastPlayed: null,
          playTimeMinutes: 0
        },
        {
          id: 'prof-111',
          name: '1.11.2 Classic',
          edition: 'java',
          version: '1.11.2',
          loader: 'vanilla',
          loaderVersion: '',
          ramMB: Math.min(2048, defaultRam),
          jvmPreset: 'balanced',
          customJvmArgs: '',
          javaPath: '',
          width: 1280,
          height: 720,
          fullscreen: false,
          icon: 'grass',
          gameDir: '',
          fpsOptimized: false,
          lastPlayed: null,
          playTimeMinutes: 0
        }
      ],
      activeProfileId: 'prof-fps-latest',
      servers: [
        { id: 'srv-partner-minemc', name: 'MineMC Network', address: 'play.minemc.sbs', port: 25565, partner: true },
        { id: 'srv-1', name: 'Hypixel Network', address: 'mc.hypixel.net', port: 25565 },
        { id: 'srv-2', name: 'Localhost Server', address: '127.0.0.1', port: 25565 }
      ]
    };
  }

  load() {
    try {
      if (fs.existsSync(this.configFile)) {
        const raw = fs.readFileSync(this.configFile, 'utf8');
        const parsed = JSON.parse(raw);
        const defaults = this.getDefaultData();
        const existingServers = Array.isArray(parsed.servers) ? parsed.servers : defaults.servers;
        const hasPartner = existingServers.some(
          (s) => String(s.address || '').toLowerCase() === 'play.minemc.sbs'
        );
        const mergedServers = hasPartner
          ? existingServers.map((s) =>
              String(s.address || '').toLowerCase() === 'play.minemc.sbs' ? { ...s, partner: true } : s
            )
          : [defaults.servers[0], ...existingServers];

        const existingProfiles = Array.isArray(parsed.profiles) && parsed.profiles.length
          ? parsed.profiles.map((p) => {
              const isRustProfile =
                p.id === 'prof-rust-horizon' ||
                p.edition === 'rust' ||
                p.edition === 'native' ||
                p.edition === 'turbo' ||
                p.loader === 'horizon' ||
                p.loader === 'minia-native' ||
                p.loader === 'minia-rust';
              if (isRustProfile) {
                return {
                  ...p,
                  edition: 'rust',
                  name: 'MINIA Rust Edition (26.3)',
                  version: '26.3',
                  loader: 'minia-rust',
                  loaderVersion: '1.0',
                  jvmPreset: 'vanilla',
                  fpsOptimized: true
                };
              }
              return { ...p, edition: 'java' };
            })
          : defaults.profiles;
        const hasRustProfile = existingProfiles.some((p) => p.edition === 'rust');
        const mergedProfiles = hasRustProfile
          ? existingProfiles
          : [...existingProfiles, defaults.profiles.find((p) => p.edition === 'rust')].filter(Boolean);

        const mergedSettings = { ...defaults.settings, ...(parsed.settings || {}) };
        if (/^minemc-/i.test(String(mergedSettings.backgroundImage || ''))) {
          mergedSettings.backgroundImage = 'none';
          if (!parsed.settings?.backgroundType) {
            mergedSettings.backgroundType = 'preset';
            mergedSettings.backgroundPreset = mergedSettings.backgroundPreset || 'voxel-aurora';
          }
        }

        return {
          ...defaults,
          ...parsed,
          settings: mergedSettings,
          clientFeatures: { ...defaults.clientFeatures, ...(parsed.clientFeatures || {}) },
          accounts: Array.isArray(parsed.accounts) && parsed.accounts.length ? parsed.accounts : defaults.accounts,
          market: {
            coins: typeof parsed.market?.coins === 'number' ? parsed.market.coins : defaults.market.coins,
            unlockedItems: Array.from(
              new Set([...DEFAULT_UNLOCKED, ...(Array.isArray(parsed.market?.unlockedItems) ? parsed.market.unlockedItems : [])])
            ),
            redeemedCodes: Array.isArray(parsed.market?.redeemedCodes) ? parsed.market.redeemedCodes : []
          },
          profiles: mergedProfiles,
          servers: mergedServers
        };
      }
    } catch (err) {
      console.error('Failed to load config, using defaults:', err);
    }
    const def = this.getDefaultData();
    this.saveData(def);
    return def;
  }

  saveData(data = this.data) {
    this.data = data;
    this.ensureDir(path.dirname(this.configFile));
    fs.writeFileSync(this.configFile, JSON.stringify(this.data, null, 2), 'utf8');
    return this.data;
  }

  getState() {
    return this.data;
  }

  updateSettings(patch) {
    this.data.settings = { ...this.data.settings, ...patch };
    return this.saveData();
  }

  updateClientFeatures(patch) {
    this.data.clientFeatures = { ...this.data.clientFeatures, ...patch };
    return this.saveData();
  }

  getProfileGameDir(profile) {
    if (profile && profile.gameDir && profile.gameDir.trim()) {
      this.ensureDir(profile.gameDir);
      return profile.gameDir;
    }
    const baseGameDir = this.data.settings.gameDir;
    const safeId = (profile?.id || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
    const dir = path.join(baseGameDir, 'instances', safeId);
    this.ensureDir(dir);
    return dir;
  }

  getSharedGameDir() {
    const dir = path.join(this.data.settings.gameDir, 'shared');
    this.ensureDir(dir);
    return dir;
  }

  // Accounts
  addAccount({ username, skinPreset = 'steve', customSkinPath = '' }) {
    const cleanName = String(username || '').trim().slice(0, 16);
    if (!cleanName || !/^[a-zA-Z0-9_]{2,16}$/.test(cleanName)) {
      throw new Error('Username must be 2-16 characters (letters, numbers, underscore).');
    }
    const existing = this.data.accounts.find(
      (a) => a.username.toLowerCase() === cleanName.toLowerCase()
    );
    if (existing) {
      throw new Error(`Account "${cleanName}" already exists.`);
    }
    const account = {
      id: `acc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      username: cleanName,
      uuid: generateOfflineUUID(cleanName),
      type: 'local',
      skinPreset,
      customSkinPath,
      createdAt: Date.now()
    };
    this.data.accounts.push(account);
    this.data.activeAccountId = account.id;
    this.saveData();
    return account;
  }

  upsertMicrosoftAccount({ username, uuid, accessToken, refreshToken, expiresAt, xuid = '0', skinUrl = '' }) {
    const cleanName = String(username || '').trim().slice(0, 16);
    const dashedUuid = String(uuid || '').trim();
    if (!cleanName || !dashedUuid) {
      throw new Error('Microsoft account missing username or UUID.');
    }
    const accountId = `msa-${dashedUuid.replace(/-/g, '')}`;
    const idx = this.data.accounts.findIndex(
      (a) => a.id === accountId || (a.type === 'microsoft' && a.uuid === dashedUuid)
    );
    const record = {
      id: accountId,
      username: cleanName,
      uuid: dashedUuid,
      type: 'microsoft',
      accessToken,
      refreshToken: refreshToken || '',
      expiresAt: expiresAt || Date.now() + 86400000,
      xuid: String(xuid || '0'),
      skinUrl: skinUrl || '',
      skinPreset: 'steve',
      customSkinPath: '',
      createdAt: idx !== -1 ? this.data.accounts[idx].createdAt : Date.now(),
      lastSignedInAt: Date.now()
    };
    if (idx !== -1) {
      this.data.accounts[idx] = { ...this.data.accounts[idx], ...record };
    } else {
      this.data.accounts.push(record);
    }
    this.data.activeAccountId = accountId;
    this.saveData();
    return record;
  }

  updateAccount(id, patch) {
    const idx = this.data.accounts.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error('Account not found.');
    const current = this.data.accounts[idx];
    const nextUsername = patch.username ? String(patch.username).trim().slice(0, 16) : current.username;
    if (!/^[a-zA-Z0-9_]{2,16}$/.test(nextUsername)) {
      throw new Error('Username must be 2-16 characters (letters, numbers, underscore).');
    }
    this.data.accounts[idx] = {
      ...current,
      ...patch,
      username: nextUsername,
      uuid:
        current.type === 'microsoft'
          ? current.uuid
          : patch.username
            ? generateOfflineUUID(nextUsername)
            : current.uuid
    };
    this.saveData();
    return this.data.accounts[idx];
  }

  deleteAccount(id) {
    if (this.data.accounts.length <= 1) {
      throw new Error('At least one local account is required.');
    }
    this.data.accounts = this.data.accounts.filter((a) => a.id !== id);
    if (this.data.activeAccountId === id) {
      this.data.activeAccountId = this.data.accounts[0].id;
    }
    this.saveData();
    return this.data;
  }

  setActiveAccount(id) {
    if (!this.data.accounts.some((a) => a.id === id)) {
      throw new Error('Account not found.');
    }
    this.data.activeAccountId = id;
    this.saveData();
    return this.data;
  }

  purchaseMarketItemWithCoins(itemId) {
    const item = MARKET_ITEMS.find((i) => i.id === itemId);
    if (!item) throw new Error('Marketplace item not found.');
    const mkt = this.data.market || { coins: 150, unlockedItems: [...DEFAULT_UNLOCKED], redeemedCodes: [] };
    if (mkt.unlockedItems.includes(item.id)) {
      throw new Error(`You already own "${item.name}".`);
    }
    if ((mkt.coins || 0) < item.priceCoins) {
      throw new Error(`Not enough MINIA Coins (need ${item.priceCoins}, you have ${mkt.coins || 0}). Purchase on the Store or redeem an order code!`);
    }
    const grants = [item.id, ...(item.unlocks || [])];
    mkt.coins = (mkt.coins || 0) - item.priceCoins;
    mkt.unlockedItems = Array.from(new Set([...mkt.unlockedItems, ...grants]));
    this.data.market = mkt;
    this.saveData();
    return { item, state: this.data };
  }

  redeemMarketOrderCode(rawCode) {
    const verified = verifyOrderCode(rawCode);
    if (!verified) {
      throw new Error('Invalid MINIA Market order or gift key. Check the code from your receipt.');
    }
    const mkt = this.data.market || { coins: 150, unlockedItems: [...DEFAULT_UNLOCKED], redeemedCodes: [] };
    if (mkt.redeemedCodes.includes(verified.code)) {
      throw new Error('This order key has already been redeemed.');
    }
    const grants = verified.item ? [verified.item.id, ...(verified.item.unlocks || [])] : [];
    mkt.unlockedItems = Array.from(new Set([...mkt.unlockedItems, ...grants]));
    mkt.redeemedCodes = [...mkt.redeemedCodes, verified.code];
    const bonusCoins = verified.grantCoins > 0 ? Number(verified.grantCoins) : 50;
    mkt.coins = (mkt.coins || 0) + bonusCoins;
    this.data.market = mkt;
    this.saveData();
    return {
      item: verified.item || { id: 'minia-coins', name: `${bonusCoins} MINIA Coins` },
      bonusCoins,
      state: this.data
    };
  }

  // Profiles
  upsertProfile(profile) {
    const totalRamMB = Math.round(os.totalmem() / (1024 * 1024));
    const defaultRam = Math.min(4096, Math.max(2048, Math.floor((totalRamMB * 0.4) / 256) * 256));
    if (profile.id) {
      const idx = this.data.profiles.findIndex((p) => p.id === profile.id);
      if (idx !== -1) {
        this.data.profiles[idx] = { ...this.data.profiles[idx], ...profile };
        this.saveData();
        return this.data.profiles[idx];
      }
    }
    const created = {
      id: `prof-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: profile.name || `Minecraft ${profile.version || '26.4'}`,
      edition: profile.edition || (profile.loader === 'horizon' ? 'rust' : 'java'),
      version: profile.version || '26.4',
      loader: profile.loader || 'fabric',
      loaderVersion: profile.loaderVersion || '',
      ramMB: profile.ramMB || defaultRam,
      jvmPreset: profile.jvmPreset || 'mania-ultra',
      customJvmArgs: profile.customJvmArgs || '',
      javaPath: profile.javaPath || '',
      width: profile.width || 1280,
      height: profile.height || 720,
      fullscreen: Boolean(profile.fullscreen),
      icon: profile.icon || 'emerald',
      gameDir: profile.gameDir || '',
      fpsOptimized: profile.fpsOptimized !== undefined ? Boolean(profile.fpsOptimized) : true,
      lastPlayed: null,
      playTimeMinutes: 0
    };
    this.data.profiles.unshift(created);
    this.data.activeProfileId = created.id;
    this.saveData();
    return created;
  }

  deleteProfile(id) {
    if (this.data.profiles.length <= 1) {
      throw new Error('Cannot delete the last remaining profile.');
    }
    this.data.profiles = this.data.profiles.filter((p) => p.id !== id);
    if (this.data.activeProfileId === id) {
      this.data.activeProfileId = this.data.profiles[0].id;
    }
    this.saveData();
    return this.data;
  }

  setActiveProfile(id) {
    if (!this.data.profiles.some((p) => p.id === id)) {
      throw new Error('Profile not found.');
    }
    this.data.activeProfileId = id;
    this.saveData();
    return this.data;
  }

  // Servers
  addServer(server) {
    const item = {
      id: `srv-${Date.now()}`,
      name: (server.name || server.address || 'Minecraft Server').trim(),
      address: (server.address || '').trim(),
      port: Number(server.port) || 25565
    };
    if (!item.address) throw new Error('Server address is required.');
    this.data.servers.push(item);
    this.saveData();
    return item;
  }

  deleteServer(id) {
    this.data.servers = this.data.servers.filter((s) => s.id !== id);
    this.saveData();
    return this.data.servers;
  }
}

module.exports = { LauncherStore, generateOfflineUUID };
