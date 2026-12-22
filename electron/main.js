const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const { app, BrowserWindow, ipcMain, dialog, shell, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const { LauncherStore } = require('./core/store');
const {
  signInWithMicrosoft,
  signInWithMicrosoftDeviceFlow,
  refreshMicrosoftSession
} = require('./core/microsoftAuth');
const { detectJavaRuntimes, installTemurinJava, inspectJavaBinary } = require('./core/javaManager');
const { getVersionManifest, launchMinecraft } = require('./core/mojangEngine');
const { getFabricLoaders, getQuiltLoaders } = require('./core/loaderEngine');
const {
  FASTCLIENT_BUNDLE_MODS,
  searchModrinth,
  getProjectDetails,
  getProjectVersions,
  installModrinthProject,
  installFpsBoostPack,
  installMrpackModpack
} = require('./core/modrinthClient');
const {
  getHorizonStatus,
  installHorizonRust,
  syncHorizonConfig,
  launchHorizonRust
} = require('./core/horizonEngine');
const {
  FPS_BOOST_MODS,
  JVM_PRESETS,
  applyOptionsTxtOptimization,
  restoreOptionsTxtBackup,
  getOptimizationStatus,
  deduplicateModsFolder,
  syncSodiumOptions,
  syncCleanHudConfig
} = require('./core/fpsOptimizer');
const { pingMinecraftServer } = require('./core/serverPinger');
const { installMiniaPvpPack, updateOptionsTxtResourcePack, getPvpPackStatus, PVP_PACK_VARIANTS } = require('./core/pvpPackEngine');
const { MARKET_ITEMS } = require('./core/marketCatalog');
const {
  syncAccountSkinPack,
  buildCapePngBuffer,
  getAccountSkinPngBuffer,
  writeCustomSkinLoaderConfig
} = require('./core/skinPackEngine');
const { DiscordRpcClient } = require('./core/discordRpc');
const { checkForLauncherUpdate, downloadAndLaunchUpdate } = require('./core/autoUpdater');

let discordRpc = new DiscordRpcClient();
const {
  listInstalledContent,
  toggleContentItem,
  deleteContentItem,
  importLocalContentFiles,
  listScreenshots,
  listWorlds,
  backupWorldToZip,
  analyzeCrashLogs,
  getSystemStats
} = require('./core/extrasManager');

let mainWindow = null;
let store = null;
let activeGameProcess = null;
let activeGameProfileId = null;
let gameLogs = [];
let cachedRuntimes = [];

const isDev = process.env.MANIA_DEV === '1';

function getManiaDataRoot() {
  return path.join(app.getPath('appData'), '.mania-launcher');
}

const PUBLIC_API_BASE = (process.env.MINIA_PUBLIC_API_URL || 'https://www.minemc.sbs').replace(/\/+$/, '');
const CLIENT_TELEMETRY_ID = crypto.randomUUID();
let heartbeatTimer = null;

async function syncProfileToMiniaCsl(account, clientFeatures, unlockedItems = []) {
  if (process.env.MANIA_SMOKE_TEST === '1' || !account?.username) return;
  const skinBuf = getAccountSkinPngBuffer(account);
  const backId = clientFeatures?.cosmeticBack || 'emerald-cape';
  const hatId = clientFeatures?.cosmeticHat || 'none';
  const activeCapeId =
    backId !== 'none' && unlockedItems.includes(backId)
      ? backId
      : hatId !== 'none' && unlockedItems.includes(hatId)
      ? hatId
      : unlockedItems.includes('emerald-cape')
      ? 'emerald-cape'
      : '';
  const capeBuf = activeCapeId ? buildCapePngBuffer(activeCapeId) : null;
  if (!skinBuf && !capeBuf) return;
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 4500);
  try {
    await fetch(`${PUBLIC_API_BASE}/api/public/csl/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        ign: account.username,
        model: account.skinPreset === 'alex' ? 'slim' : 'default',
        skinPngBase64: skinBuf ? skinBuf.toString('base64') : '',
        capePngBase64: capeBuf ? capeBuf.toString('base64') : ''
      })
    });
  } catch {
    // Graceful fallback if offline
  } finally {
    clearTimeout(t);
  }
}

async function ensureCustomSkinLoaderMod(instanceDir, profile, appendLog) {
  if (!instanceDir || !profile) return;
  const loader = profile.loader || 'vanilla';
  if (loader !== 'fabric' && loader !== 'quilt') return;
  writeCustomSkinLoaderConfig(instanceDir, PUBLIC_API_BASE);
  const modsDir = path.join(instanceDir, 'mods');
  fs.mkdirSync(modsDir, { recursive: true });
  const hasCsl = fs.readdirSync(modsDir).some((f) => /customskinloader/i.test(f));
  if (!hasCsl) {
    try {
      appendLog?.('[MINIA Sync] Installing CustomSkinLoader for multiplayer skins & capes...');
      await installModrinthProject({
        projectId: 'customskinloader',
        projectType: 'mod',
        mcVersion: profile.version,
        loader,
        instanceDir
      });
    } catch {
      // Offline or unsupported snapshot: local resourcepack skin still works!
    }
  }
}

async function sendPresenceHeartbeat(status = 'browsing', extra = {}) {
  if (process.env.MANIA_SMOKE_TEST === '1' || !store) return;
  const st = store.getState();
  const acc = (st.accounts || []).find((a) => a.id === st.activeAccountId);
  const prof = (st.profiles || []).find((p) => p.id === st.activeProfileId);
  if (!acc?.username) return;
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 3500);
  try {
    await fetch(`${PUBLIC_API_BASE}/api/public/presence`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        clientId: CLIENT_TELEMETRY_ID,
        ign: acc.username,
        accountType: acc.type === 'microsoft' ? 'microsoft' : 'offline',
        status,
        edition: prof?.edition === 'rust' || prof?.loader === 'minia-rust' ? 'rust' : 'java',
        version: prof?.version || '',
        server: extra.server || ''
      })
    });
  } catch {
    // Silent fallback when offline
  } finally {
    clearTimeout(t);
  }
}

function sendToUI(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function appendLog(line) {
  gameLogs.push(line);
  if (gameLogs.length > 2000) {
    gameLogs = gameLogs.slice(-1500);
  }
  sendToUI('mc:log', line);
}

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'build', 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 780,
    minWidth: 640,
    minHeight: 520,
    frame: false,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: '#090d12',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      event.preventDefault();
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
    } else if (input.type === 'keyDown' && input.key === 'F5') {
      event.preventDefault();
      mainWindow.webContents.reload();
    }
  });

  mainWindow.once('ready-to-show', () => {
    if (process.env.MANIA_SMOKE_TEST !== '1') {
      mainWindow.show();
    }
  });

  if (process.env.MANIA_SMOKE_TEST === '1') {
    const errors = [];
    mainWindow.webContents.on('console-message', (_, level, message) => {
      if (level >= 3) errors.push(message);
    });
    mainWindow.webContents.on('did-finish-load', async () => {
      try {
        await new Promise((r) => setTimeout(r, 900));
        const ok = await mainWindow.webContents.executeJavaScript(
          'Boolean(window.maniaAPI && document.querySelector(".app-shell"))'
        );
        if (!ok || errors.length) {
          console.error('SMOKE TEST FAILED:', { ok, errors });
          app.exit(1);
          return;
        }
        console.log('ELECTRON UI SMOKE TEST PASSED!');
        app.exit(0);
      } catch (err) {
        console.error('SMOKE TEST ERROR:', err);
        app.exit(1);
      }
    });
  }

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

function getProfileById(profileId) {
  const state = store.getState();
  return state.profiles.find((p) => p.id === (profileId || state.activeProfileId)) || state.profiles[0];
}

function registerIpcHandlers() {
  // Window controls
  ipcMain.handle('window:minimize', () => mainWindow?.minimize());
  ipcMain.handle('window:maximize', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
      return false;
    }
    mainWindow.maximize();
    return true;
  });
  ipcMain.handle('window:close', () => mainWindow?.close());
  ipcMain.handle('window:isMaximized', () => Boolean(mainWindow?.isMaximized()));

  // Store & System
  ipcMain.handle('store:getState', () => store.getState());
  ipcMain.handle('store:updateSettings', (_, patch) => {
    const next = store.updateSettings(patch);
    if ('discordRpcEnabled' in patch || 'discordClientId' in patch) {
      discordRpc.configure({
        enabled: next.settings.discordRpcEnabled !== false,
        clientId: next.settings.discordClientId || process.env.MINIA_DISCORD_CLIENT_ID || ''
      });
    }
    return next;
  });
  ipcMain.handle('store:updateClientFeatures', (_, patch) => {
    const next = store.updateClientFeatures(patch);
    const acc = (next.accounts || []).find((a) => a.id === next.activeAccountId);
    syncProfileToMiniaCsl(acc, next.clientFeatures, next.market?.unlockedItems || []);
    return next;
  });
  ipcMain.handle('system:getStats', () => getSystemStats());

  // Accounts
  ipcMain.handle('accounts:add', (_, payload) => {
    store.addAccount(payload);
    const next = store.getState();
    const acc = (next.accounts || []).find((a) => a.id === next.activeAccountId);
    syncProfileToMiniaCsl(acc, next.clientFeatures, next.market?.unlockedItems || []);
    return next;
  });
  ipcMain.handle('accounts:update', (_, { id, patch }) => {
    store.updateAccount(id, patch);
    const next = store.getState();
    const acc = (next.accounts || []).find((a) => a.id === next.activeAccountId);
    syncProfileToMiniaCsl(acc, next.clientFeatures, next.market?.unlockedItems || []);
    return next;
  });
  ipcMain.handle('accounts:delete', (_, id) => store.deleteAccount(id));
  ipcMain.handle('accounts:setActive', (_, id) => {
    const next = store.setActiveAccount(id);
    const acc = (next.accounts || []).find((a) => a.id === next.activeAccountId);
    syncProfileToMiniaCsl(acc, next.clientFeatures, next.market?.unlockedItems || []);
    return next;
  });

  ipcMain.handle('skin:fetchByName', async (_, rawUsername) => {
    const clean = String(rawUsername || '').trim();
    if (!/^[A-Za-z0-9_]{2,16}$/.test(clean)) {
      throw new Error('Enter a valid Minecraft nametag (2-16 letters, numbers, or underscores).');
    }
    const headers = { 'User-Agent': 'MINIALauncher/1.0.0' };
    let skinPng = null;
    let model = 'default';

    // 1. Official Mojang UUID -> Session Profile -> PNG Texture URL
    try {
      const uRes = await fetch(`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(clean)}`, { headers });
      if (uRes.ok) {
        const uJson = await uRes.json();
        if (uJson?.id) {
          const pRes = await fetch(`https://sessionserver.mojang.com/session/minecraft/profile/${uJson.id}`, { headers });
          if (pRes.ok) {
            const pJson = await pRes.json();
            const texProp = (pJson?.properties || []).find((p) => p.name === 'textures');
            if (texProp?.value) {
              const decoded = JSON.parse(Buffer.from(texProp.value, 'base64').toString('utf8'));
              const skinInfo = decoded?.textures?.SKIN;
              if (skinInfo?.metadata?.model === 'slim') model = 'slim';
              if (skinInfo?.url) {
                const imgRes = await fetch(skinInfo.url, { headers });
                if (imgRes.ok) skinPng = Buffer.from(await imgRes.arrayBuffer());
              }
            }
          }
        }
      }
    } catch {
      // Fallback below
    }

    // 2. Fallback mirror if Mojang endpoint returned 404 or rate-limited
    if (!skinPng) {
      const fallbackRes = await fetch(`https://minotar.net/skin/${encodeURIComponent(clean)}`, { headers });
      if (fallbackRes.ok) {
        const buf = Buffer.from(await fallbackRes.arrayBuffer());
        if (buf.length > 32 && buf[0] === 0x89 && buf[1] === 0x50) {
          skinPng = buf;
        }
      }
    }

    if (!skinPng || skinPng[0] !== 0x89 || skinPng[1] !== 0x50) {
      throw new Error(`No Minecraft skin found for "${clean}". Check the spelling or upload a .PNG.`);
    }

    const skinsDir = path.join(getManiaDataRoot(), 'skins');
    fs.mkdirSync(skinsDir, { recursive: true });
    const destPath = path.join(skinsDir, `${clean.toLowerCase()}.png`);
    fs.writeFileSync(destPath, skinPng);

    const st = store.getState();
    const activeAcc = (st.accounts || []).find((a) => a.id === st.activeAccountId);
    if (activeAcc) {
      store.updateAccount(activeAcc.id, {
        customSkinPath: destPath,
        skinPreset: model === 'slim' ? 'alex' : 'steve'
      });
    }
    const nextState = store.getState();
    const updatedAcc = (nextState.accounts || []).find((a) => a.id === nextState.activeAccountId);
    syncProfileToMiniaCsl(updatedAcc, nextState.clientFeatures, nextState.market?.unlockedItems || []);
    return { username: clean, path: destPath, state: nextState };
  });
  let msaDeviceAbort = null;
  ipcMain.handle('accounts:signInMicrosoft', async () => {
    const authResult = await signInWithMicrosoft(mainWindow);
    store.upsertMicrosoftAccount(authResult);
    const next = store.getState();
    const acc = (next.accounts || []).find((a) => a.id === next.activeAccountId);
    syncProfileToMiniaCsl(acc, next.clientFeatures, next.market?.unlockedItems || []);
    return next;
  });
  ipcMain.handle('accounts:signInMicrosoftDevice', async () => {
    msaDeviceAbort?.abort();
    msaDeviceAbort = new AbortController();
    try {
      const authResult = await signInWithMicrosoftDeviceFlow((dev) => {
        try { clipboard.writeText(dev.userCode); } catch {}
        sendToUI('msa:deviceCode', dev);
        shell.openExternal(dev.directUri).catch(() => {});
      }, msaDeviceAbort.signal);
      store.upsertMicrosoftAccount(authResult);
      const next = store.getState();
      const acc = (next.accounts || []).find((a) => a.id === next.activeAccountId);
      syncProfileToMiniaCsl(acc, next.clientFeatures, next.market?.unlockedItems || []);
      sendToUI('msa:deviceCode', null);
      return next;
    } catch (err) {
      sendToUI('msa:deviceCode', null);
      throw err;
    }
  });
  ipcMain.handle('accounts:cancelMicrosoftDevice', () => {
    msaDeviceAbort?.abort();
    msaDeviceAbort = null;
    sendToUI('msa:deviceCode', null);
    return true;
  });
  ipcMain.handle('accounts:refreshMicrosoft', async (_, id) => {
    const acc = store.getState().accounts.find((a) => a.id === id && a.type === 'microsoft');
    if (!acc) throw new Error('Microsoft account not found.');
    const refreshed = await refreshMicrosoftSession(acc.refreshToken);
    store.upsertMicrosoftAccount(refreshed);
    return store.getState();
  });

  ipcMain.handle('dialog:pickSkinFile', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Minecraft Skin PNG',
      filters: [{ name: 'PNG Skin Image', extensions: ['png'] }],
      properties: ['openFile']
    });
    return res.canceled ? null : res.filePaths[0];
  });

  ipcMain.handle('dialog:pickBackgroundImage', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Custom Launcher Background',
      filters: [{ name: 'Image Files', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
      properties: ['openFile']
    });
    if (res.canceled || !res.filePaths.length) return null;
    const srcPath = res.filePaths[0];
    const bgDir = path.join(getManiaDataRoot(), 'backgrounds');
    fs.mkdirSync(bgDir, { recursive: true });
    const ext = path.extname(srcPath).toLowerCase() || '.png';
    const destPath = path.join(bgDir, `custom-bg-${Date.now()}${ext}`);
    fs.copyFileSync(srcPath, destPath);
    const mime = ext === '.jpg' || ext === '.jpeg' ? 'jpeg' : ext.replace('.', '');
    const dataUrl = `data:image/${mime};base64,${fs.readFileSync(destPath).toString('base64')}`;
    return { path: destPath, dataUrl };
  });

  ipcMain.handle('fs:readFileDataUrl', (_, filePath) => {
    if (!filePath || !fs.existsSync(filePath)) return null;
    const ext = path.extname(filePath).toLowerCase().replace('.', '') || 'png';
    const mime = ext === 'jpg' ? 'jpeg' : ext;
    const data = fs.readFileSync(filePath).toString('base64');
    return `data:image/${mime};base64,${data}`;
  });

  ipcMain.handle('fs:openInExplorer', (_, targetPath) => {
    if (targetPath && fs.existsSync(targetPath)) {
      shell.openPath(targetPath);
      return true;
    }
    return false;
  });

  // Profiles & Versions
  ipcMain.handle('profiles:upsert', (_, profile) => {
    store.upsertProfile(profile);
    return store.getState();
  });
  ipcMain.handle('profiles:delete', (_, id) => store.deleteProfile(id));
  ipcMain.handle('profiles:setActive', (_, id) => store.setActiveProfile(id));

  ipcMain.handle('mc:getVersionManifest', async (_, forceRefresh = false) => {
    return await getVersionManifest(store.getSharedGameDir(), forceRefresh);
  });

  ipcMain.handle('mc:getLoaderVersions', async (_, { loader, mcVersion }) => {
    if (loader === 'fabric') return await getFabricLoaders(mcVersion);
    if (loader === 'quilt') return await getQuiltLoaders(mcVersion);
    return [];
  });

  // Launch & Game Process
  ipcMain.handle('mc:getRunningStatus', () => ({
    running: Boolean(activeGameProcess),
    profileId: activeGameProfileId
  }));

  ipcMain.handle('mc:getLogs', () => ({
    logs: gameLogs,
    hints: analyzeCrashLogs(gameLogs)
  }));

  ipcMain.handle('mc:clearLogs', () => {
    gameLogs = [];
    return true;
  });

  ipcMain.handle('mc:kill', () => {
    if (activeGameProcess) {
      try {
        activeGameProcess.kill();
      } catch {
        // ignore
      }
      activeGameProcess = null;
      activeGameProfileId = null;
      discordRpc.setActivity({
        details: 'In MINIA Launcher',
        state: 'Browsing Mods, 3D Wardrobe & Market'
      });
      sendToUI('mc:state', { running: false, profileId: null, exitCode: -1, hints: [] });
      return true;
    }
    return false;
  });

  ipcMain.handle('mc:launch', async (_, payload = {}) => {
    if (activeGameProcess) {
      throw new Error('Minecraft is already running! Stop the active session first.');
    }

    const state = store.getState();
    const profile = getProfileById(payload.profileId);
    let account = state.accounts.find((a) => a.id === state.activeAccountId) || state.accounts[0];
    const instanceDir = store.getProfileGameDir(profile);
    const sharedDir = store.getSharedGameDir();

    if (!cachedRuntimes.length) {
      const runtimesDir = path.join(getManiaDataRoot(), 'runtimes');
      cachedRuntimes = await detectJavaRuntimes(runtimesDir);
    }

    gameLogs = [];
    sendToUI('mc:state', { running: true, profileId: profile.id, starting: true });

    try {
      if (account?.type === 'microsoft') {
        const expiresAt = Number(account.expiresAt || 0);
        if ((!account.accessToken || Date.now() >= expiresAt - 120000) && account.refreshToken) {
          appendLog(`[MINIA Auth] Refreshing Microsoft session for ${account.username}...`);
          const refreshed = await refreshMicrosoftSession(account.refreshToken);
          account = store.upsertMicrosoftAccount(refreshed);
        }
      }

      // Guard against known 26.x startup crashers, unwanted SimpleTextChat HUD, and duplicate mod JARs
      const modsFolder = path.join(instanceDir, 'mods');
      if (fs.existsSync(modsFolder)) {
        for (const f of fs.readdirSync(modsFolder)) {
          if (/^(feather_legacy|OneConfig|polysprint|polycompose|SimpleTextChat)-.*\.jar$/i.test(f)) {
            const p = path.join(modsFolder, f);
            try {
              fs.renameSync(p, `${p}.disabled`);
              appendLog(`[MINIA Guard] Disabled ${f}`);
            } catch {
              // ignore
            }
          }
        }
        const dupes = deduplicateModsFolder(modsFolder);
        if (dupes.length) {
          appendLog(`[MINIA Guard] Removed ${dupes.length} duplicate older mod(s): ${dupes.join(', ')}`);
        }
      }

      // Auto-tune singleplayer/world FPS + Sodium + sleek Clean BetterHUD preset
      if (profile.fpsOptimized !== false) {
        const optPath = path.join(instanceDir, 'options.txt');
        const curOpts = fs.existsSync(optPath) ? fs.readFileSync(optPath, 'utf8') : '';
        if (!curOpts || /simulationDistance:(?:[6-9]|\d{2})|renderDistance:(?:1[2-9]|[2-9]\d)/.test(curOpts)) {
          applyOptionsTxtOptimization(instanceDir, 'competitive');
          appendLog('[MINIA FPS] Tuned options.txt (Render=10, Simulation=5, Shadows=OFF) for smooth world FPS.');
        }
        syncSodiumOptions(instanceDir);
      }
      syncCleanHudConfig(instanceDir, state.clientFeatures);

      // Keep any enabled MINIA Dark UI & PvP pack synced with latest textures
      const pvpStat = getPvpPackStatus(instanceDir);
      for (const v of pvpStat.variants || []) {
        if (v.enabled) {
          installMiniaPvpPack(instanceDir, v.id, true);
        }
      }

      // Apply local custom PNG or preset skin into resourcepacks so it renders in-world,
      // AND sync Skin + Cloak to MINIA CustomSkinAPI + CustomSkinLoader for multiplayer visibility!
      const skinSync = syncAccountSkinPack({ account, instanceDir });
      if (skinSync.applied) {
        appendLog(`[MINIA Skin] Synced in-world skin pack (${skinSync.source}) -> ${skinSync.filename}`);
      }
      await syncProfileToMiniaCsl(account, state.clientFeatures, state.market?.unlockedItems || []);
      await ensureCustomSkinLoaderMod(instanceDir, profile, appendLog);

      const handleProcessExit = ({ code, signal, durationMin }) => {
        activeGameProcess = null;
        activeGameProfileId = null;
        sendPresenceHeartbeat('browsing');
        discordRpc.setActivity({
          details: 'In MINIA Launcher',
          state: 'Browsing Mods, 3D Wardrobe & Market'
        });
        appendLog(`[MINIA] Process exited (code=${code}, signal=${signal || 'none'})`);
        const hints = code !== 0 ? analyzeCrashLogs(gameLogs) : [];

        const latest = store.getState().profiles.find((p) => p.id === profile.id);
        if (latest) {
          store.upsertProfile({
            ...latest,
            lastPlayed: Date.now(),
            playTimeMinutes: (latest.playTimeMinutes || 0) + durationMin
          });
        }

        sendToUI('mc:state', {
          running: false,
          profileId: profile.id,
          exitCode: code,
          hints,
          state: store.getState()
        });

        if (mainWindow && !mainWindow.isVisible()) {
          mainWindow.show();
        }
      };

      const isRustEdition =
        profile.edition === 'rust' ||
        profile.edition === 'native' ||
        profile.loader === 'minia-rust' ||
        profile.loader === 'minia-native' ||
        profile.loader === 'horizon';

      const runtimesDir = path.join(getManiaDataRoot(), 'runtimes');
      let child;

      if (isRustEdition) {
        const horizonDir = path.join(getManiaDataRoot(), 'horizon');
        child = await launchHorizonRust({
          horizonDir,
          profile,
          account,
          instanceDir,
          sharedDir,
          runtimes: cachedRuntimes,
          runtimesDir,
          settings: state.settings,
          clientFeatures: state.clientFeatures,
          quickPlayServer: payload.quickPlayServer || null,
          onProgress: (prog) => sendToUI('mc:progress', prog),
          onLog: (line) => appendLog(line),
          onExit: handleProcessExit
        });
      } else {
        syncHorizonConfig(instanceDir, state.clientFeatures);
        child = await launchMinecraft({
          profile,
          account,
          instanceDir,
          sharedDir,
          runtimes: cachedRuntimes,
          runtimesDir,
          settings: state.settings,
          fastLaunch: state.clientFeatures?.fastLaunch !== false,
          quickPlayServer: payload.quickPlayServer || null,
          onProgress: (prog) => sendToUI('mc:progress', prog),
          onLog: (line) => appendLog(line),
          onExit: handleProcessExit
        });
      }

      activeGameProcess = child;
      activeGameProfileId = profile.id;
      sendPresenceHeartbeat('playing', { server: payload.quickPlayServer?.address || '' });
      discordRpc.setActivity({
        details: `Minecraft ${profile.version} (${isRustEdition ? 'MINIA Rust' : profile.loader || 'Vanilla'})`,
        state: payload.quickPlayServer
          ? `Playing on ${payload.quickPlayServer.address}`
          : `Playing as ${account.username}`,
        startTimestamp: Math.floor(Date.now() / 1000)
      });
      sendToUI('mc:state', { running: true, profileId: profile.id, starting: false });

      if (state.settings.closeOnLaunch && mainWindow) {
        mainWindow.hide();
      }
      return { started: true, pid: child.pid };
    } catch (err) {
      activeGameProcess = null;
      activeGameProfileId = null;
      appendLog(`[MINIA ERROR] ${err.message}`);
      sendToUI('mc:state', {
        running: false,
        profileId: profile.id,
        exitCode: 1,
        error: err.message,
        hints: analyzeCrashLogs(gameLogs)
      });
      throw err;
    }
  });

  // Modrinth & Installed Content
  ipcMain.handle('modrinth:search', async (_, params) => await searchModrinth(params));
  ipcMain.handle('modrinth:getProject', async (_, id) => await getProjectDetails(id));
  ipcMain.handle('modrinth:getVersions', async (_, { id, opts }) => await getProjectVersions(id, opts));

  ipcMain.handle('modrinth:install', async (_, { projectId, projectType, profileId, versionId }) => {
    const profile = getProfileById(profileId);
    const instanceDir = store.getProfileGameDir(profile);
    return await installModrinthProject({
      projectId,
      projectType: projectType || 'mod',
      mcVersion: profile.version,
      loader: profile.loader || 'fabric',
      instanceDir,
      versionId
    });
  });

  ipcMain.handle('modrinth:installModpack', async (_, { projectId, title, profileId, createNewProfile = true }) => {
    let targetProfile = getProfileById(profileId);
    if (createNewProfile) {
      targetProfile = store.upsertProfile({
        name: title || 'Modrinth Modpack',
        edition: 'java',
        version: targetProfile?.version || '1.20.4',
        loader: 'fabric',
        icon: 'diamond',
        fpsOptimized: true
      });
    }
    const instanceDir = store.getProfileGameDir(targetProfile);
    const result = await installMrpackModpack({
      projectId,
      mcVersion: createNewProfile ? '' : targetProfile.version,
      instanceDir,
      onProgress: (p) => sendToUI('mrpack:progress', p)
    });
    store.upsertProfile({
      ...targetProfile,
      version: result.mcVersion,
      loader: result.loader,
      loaderVersion: result.loaderVersion
    });
    return { result, state: store.getState() };
  });

  ipcMain.handle('content:list', (_, { profileId, subdir }) => {
    const profile = getProfileById(profileId);
    return listInstalledContent(store.getProfileGameDir(profile), subdir || 'mods');
  });

  ipcMain.handle('content:toggle', (_, { profileId, subdir, filename }) => {
    const profile = getProfileById(profileId);
    return toggleContentItem(store.getProfileGameDir(profile), subdir || 'mods', filename);
  });

  ipcMain.handle('content:delete', (_, { profileId, subdir, filename }) => {
    const profile = getProfileById(profileId);
    return deleteContentItem(store.getProfileGameDir(profile), subdir || 'mods', filename);
  });

  ipcMain.handle('content:import', async (_, { profileId, subdir }) => {
    const profile = getProfileById(profileId);
    const exts = subdir === 'mods' ? ['jar', 'hmod'] : ['zip'];
    const res = await dialog.showOpenDialog(mainWindow, {
      title: `Import ${subdir} files`,
      filters: [{ name: 'Minecraft Content', extensions: exts }],
      properties: ['openFile', 'multiSelections']
    });
    if (res.canceled || !res.filePaths.length) return [];
    return importLocalContentFiles(store.getProfileGameDir(profile), subdir || 'mods', res.filePaths);
  });

  ipcMain.handle('content:openFolder', (_, { profileId, subdir }) => {
    const profile = getProfileById(profileId);
    const target = path.join(store.getProfileGameDir(profile), subdir || 'mods');
    fs.mkdirSync(target, { recursive: true });
    shell.openPath(target);
    return true;
  });

  // FPS Boost Lab & FastClient
  ipcMain.handle('fps:getConfig', () => ({
    boostMods: FPS_BOOST_MODS,
    fastClientMods: FASTCLIENT_BUNDLE_MODS,
    jvmPresets: Object.values(JVM_PRESETS).map(({ id, name, badge, description }) => ({
      id,
      name,
      badge,
      description
    }))
  }));

  ipcMain.handle('fps:installFastClient', async (_, { profileId }) => {
    const profile = getProfileById(profileId);
    if (profile.edition === 'rust' || profile.loader === 'minia-rust') {
      throw new Error('MINIA Rust Edition already includes built-in performance & QoL features.');
    }
    const instanceDir = store.getProfileGameDir(profile);
    const modResult = await installFpsBoostPack({
      mcVersion: profile.version,
      loader:
        !profile.loader || profile.loader === 'vanilla' || profile.loader === 'horizon' || profile.loader === 'minia-native'
          ? 'fabric'
          : profile.loader,
      instanceDir,
      slugs: FASTCLIENT_BUNDLE_MODS.map((m) => m.slug),
      onProgress: (p) => sendToUI('fps:progress', p)
    });
    const pvpPack = installMiniaPvpPack(instanceDir, 'minia-pvp-emerald', true);
    return { ...modResult, pvpPack };
  });

  // Horizon Rust Edition
  ipcMain.handle('horizon:status', () => {
    const horizonDir = path.join(getManiaDataRoot(), 'horizon');
    return getHorizonStatus(horizonDir);
  });

  ipcMain.handle('horizon:install', async () => {
    const horizonDir = path.join(getManiaDataRoot(), 'horizon');
    return await installHorizonRust(horizonDir, (p) => sendToUI('horizon:progress', p));
  });

  ipcMain.handle('horizon:syncConfig', (_, profileId) => {
    const profile = getProfileById(profileId);
    const instanceDir = store.getProfileGameDir(profile);
    return syncHorizonConfig(instanceDir, store.getState().clientFeatures);
  });

  ipcMain.handle('fps:getStatus', (_, profileId) => {
    const profile = getProfileById(profileId);
    return getOptimizationStatus(store.getProfileGameDir(profile));
  });

  ipcMain.handle('fps:installPack', async (_, { profileId, slugs }) => {
    const profile = getProfileById(profileId);
    if (profile.edition === 'rust' || profile.loader === 'minia-rust') {
      throw new Error('MINIA Rust Edition includes native GPU rendering; switch to a Java Fabric profile to install .jar FPS mods.');
    }
    const instanceDir = store.getProfileGameDir(profile);
    return await installFpsBoostPack({
      mcVersion: profile.version,
      loader:
        !profile.loader || profile.loader === 'vanilla' || profile.loader === 'horizon' || profile.loader === 'minia-native'
          ? 'fabric'
          : profile.loader,
      instanceDir,
      slugs,
      onProgress: (p) => sendToUI('fps:progress', p)
    });
  });

  ipcMain.handle('fps:applyOptions', (_, { profileId, level }) => {
    const profile = getProfileById(profileId);
    const result = applyOptionsTxtOptimization(store.getProfileGameDir(profile), level);
    store.upsertProfile({ ...profile, fpsOptimized: true });
    return { result, state: store.getState() };
  });

  ipcMain.handle('fps:restoreOptions', (_, profileId) => {
    const profile = getProfileById(profileId);
    restoreOptionsTxtBackup(store.getProfileGameDir(profile));
    return true;
  });

  // Java Runtimes
  ipcMain.handle('java:detect', async () => {
    const runtimesDir = path.join(getManiaDataRoot(), 'runtimes');
    cachedRuntimes = await detectJavaRuntimes(runtimesDir);
    return cachedRuntimes;
  });

  ipcMain.handle('java:installTemurin', async (_, major) => {
    const runtimesDir = path.join(getManiaDataRoot(), 'runtimes');
    const info = await installTemurinJava(major, runtimesDir, (p) => sendToUI('java:progress', p));
    cachedRuntimes = await detectJavaRuntimes(runtimesDir);
    return { installed: info, runtimes: cachedRuntimes };
  });

  ipcMain.handle('dialog:pickJava', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Select java.exe or javaw.exe',
      filters: [{ name: 'Java Executable', extensions: ['exe'] }],
      properties: ['openFile']
    });
    if (res.canceled || !res.filePaths.length) return null;
    return await inspectJavaBinary(res.filePaths[0]);
  });

  ipcMain.handle('dialog:pickDirectory', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Folder',
      properties: ['openDirectory', 'createDirectory']
    });
    return res.canceled ? null : res.filePaths[0];
  });

  // External Features (Servers, Screenshots, Worlds)
  ipcMain.handle('servers:add', (_, server) => store.addServer(server));
  ipcMain.handle('servers:delete', (_, id) => store.deleteServer(id));
  ipcMain.handle('servers:ping', async (_, { host, port }) => await pingMinecraftServer(host, port));

  // MINIA Custom PvP Resource Pack
  ipcMain.handle('pvpPack:getStatus', (_, profileId) => {
    const profile = getProfileById(profileId);
    return getPvpPackStatus(store.getProfileGameDir(profile));
  });
  ipcMain.handle('pvpPack:install', (_, { profileId, variantId, enableNow = true }) => {
    const profile = getProfileById(profileId);
    return installMiniaPvpPack(store.getProfileGameDir(profile), variantId, enableNow);
  });
  ipcMain.handle('pvpPack:toggle', (_, { profileId, variantId, enable }) => {
    const profile = getProfileById(profileId);
    const variant = PVP_PACK_VARIANTS[variantId] || PVP_PACK_VARIANTS['minia-pvp-emerald'];
    updateOptionsTxtResourcePack(store.getProfileGameDir(profile), variant.filename, enable);
    return getPvpPackStatus(store.getProfileGameDir(profile));
  });

  // MINIA Market & Cosmetics
  const publicApiBase = PUBLIC_API_BASE;
  ipcMain.handle('market:catalog', () => MARKET_ITEMS);
  ipcMain.handle('market:purchaseCoins', (_, itemId) => store.purchaseMarketItemWithCoins(itemId));
  ipcMain.handle('market:redeemCode', (_, code) => store.redeemMarketOrderCode(code));
  ipcMain.handle('market:claimGifts', async (_, username) => {
    const activeAcc = store.getState().accounts.find((a) => a.id === store.getState().activeAccountId);
    const ign = String(username || activeAcc?.username || '').trim();
    if (!ign) throw new Error('Select a Minecraft account first.');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(`${publicApiBase}/api/public/gifts?ign=${encodeURIComponent(ign)}`, {
        signal: controller.signal
      });
      if (!res.ok) throw new Error(`Server returned HTTP ${res.status}`);
      const data = await res.json();
      const gifts = Array.isArray(data.gifts) ? data.gifts : [];
      const claimed = [];
      for (const g of gifts) {
        if (!g?.key) continue;
        try {
          const out = store.redeemMarketOrderCode(g.key);
          claimed.push({ name: out.item?.name || 'Gift', bonusCoins: out.bonusCoins, note: g.note || '' });
        } catch {
          // Already redeemed or invalid key -> skip cleanly
        }
      }
      return { claimed, checked: gifts.length, state: store.getState() };
    } finally {
      clearTimeout(timer);
    }
  });
  ipcMain.handle('announcements:fetch', async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch(`${publicApiBase}/api/public/announcements`, {
        signal: controller.signal
      });
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data.announcements) ? data.announcements : [];
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  });
  ipcMain.handle('shell:openExternal', (_, url) => {
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
      shell.openExternal(url);
      return true;
    }
    return false;
  });

  ipcMain.handle('extras:listScreenshots', (_, profileId) => {
    const profile = getProfileById(profileId);
    return listScreenshots(store.getProfileGameDir(profile));
  });

  ipcMain.handle('extras:listWorlds', (_, profileId) => {
    const profile = getProfileById(profileId);
    return listWorlds(store.getProfileGameDir(profile));
  });

  ipcMain.handle('extras:backupWorld', (_, { profileId, worldName }) => {
    const profile = getProfileById(profileId);
    const backupsDir = path.join(store.getState().settings.gameDir, 'backups');
    return backupWorldToZip(store.getProfileGameDir(profile), worldName, backupsDir);
  });

  // Discord Rich Presence
  ipcMain.handle('discord:getStatus', () => discordRpc.getStatus());
  ipcMain.handle('discord:reconnect', () => {
    const s = store.getState().settings;
    return discordRpc.configure({
      enabled: s.discordRpcEnabled !== false,
      clientId: s.discordClientId || process.env.MINIA_DISCORD_CLIENT_ID || ''
    });
  });

  // Auto-Updater
  let cachedUpdateInfo = null;
  ipcMain.handle('updater:check', async () => {
    sendToUI('updater:status', { state: 'checking' });
    const info = await checkForLauncherUpdate({
      currentVersion: app.getVersion(),
      publicApiBase: PUBLIC_API_BASE
    });
    cachedUpdateInfo = info;
    sendToUI('updater:status', info.updateAvailable ? { state: 'available', ...info } : { state: 'up-to-date', ...info });
    return info;
  });

  ipcMain.handle('updater:install', async () => {
    const info = cachedUpdateInfo?.updateAvailable
      ? cachedUpdateInfo
      : await checkForLauncherUpdate({ currentVersion: app.getVersion(), publicApiBase: PUBLIC_API_BASE });
    if (!info?.updateAvailable || !info.downloadUrl) {
      throw new Error('You are already running the latest version.');
    }
    const res = await downloadAndLaunchUpdate({
      downloadUrl: info.downloadUrl,
      latestVersion: info.latestVersion,
      onProgress: (p) => sendToUI('updater:status', { state: p.stage, percent: p.percent, ...info })
    });
    setTimeout(() => app.quit(), 450);
    return res;
  });
}

app.whenReady().then(async () => {
  app.setAppUserModelId('com.minialauncher.app');
  const dataRoot = getManiaDataRoot();
  store = new LauncherStore(dataRoot);
  const s = store.getState().settings;
  discordRpc.configure({
    enabled: s.discordRpcEnabled !== false,
    clientId: s.discordClientId || process.env.MINIA_DISCORD_CLIENT_ID || ''
  });
  cachedRuntimes = await detectJavaRuntimes(path.join(dataRoot, 'runtimes'));
  registerIpcHandlers();
  createWindow();
  sendPresenceHeartbeat('browsing');
  heartbeatTimer = setInterval(() => {
    sendPresenceHeartbeat(activeGameProcess ? 'playing' : 'browsing');
  }, 45000);
  if (process.env.MANIA_SMOKE_TEST !== '1') {
    setTimeout(async () => {
      try {
        const info = await checkForLauncherUpdate({
          currentVersion: app.getVersion(),
          publicApiBase: PUBLIC_API_BASE
        });
        if (info?.updateAvailable) {
          sendToUI('updater:status', { state: 'available', ...info });
        }
      } catch {
        // Silent fallback if offline
      }
    }, 3500);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  if (process.platform !== 'darwin') app.quit();
});
