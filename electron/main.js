const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');

const { LauncherStore } = require('./core/store');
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
  getOptimizationStatus
} = require('./core/fpsOptimizer');
const { pingMinecraftServer } = require('./core/serverPinger');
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
    minWidth: 1060,
    minHeight: 680,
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
  ipcMain.handle('store:updateSettings', (_, patch) => store.updateSettings(patch));
  ipcMain.handle('store:updateClientFeatures', (_, patch) => store.updateClientFeatures(patch));
  ipcMain.handle('system:getStats', () => getSystemStats());

  // Accounts
  ipcMain.handle('accounts:add', (_, payload) => {
    store.addAccount(payload);
    return store.getState();
  });
  ipcMain.handle('accounts:update', (_, { id, patch }) => {
    store.updateAccount(id, patch);
    return store.getState();
  });
  ipcMain.handle('accounts:delete', (_, id) => store.deleteAccount(id));
  ipcMain.handle('accounts:setActive', (_, id) => store.setActiveAccount(id));

  ipcMain.handle('dialog:pickSkinFile', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Minecraft Skin PNG',
      filters: [{ name: 'PNG Skin Image', extensions: ['png'] }],
      properties: ['openFile']
    });
    return res.canceled ? null : res.filePaths[0];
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
    const account = state.accounts.find((a) => a.id === state.activeAccountId) || state.accounts[0];
    const instanceDir = store.getProfileGameDir(profile);
    const sharedDir = store.getSharedGameDir();

    if (!cachedRuntimes.length) {
      const runtimesDir = path.join(getManiaDataRoot(), 'runtimes');
      cachedRuntimes = await detectJavaRuntimes(runtimesDir);
    }

    gameLogs = [];
    sendToUI('mc:state', { running: true, profileId: profile.id, starting: true });

    try {
      const handleProcessExit = ({ code, signal, durationMin }) => {
        activeGameProcess = null;
        activeGameProfileId = null;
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
    return await installFpsBoostPack({
      mcVersion: profile.version,
      loader:
        !profile.loader || profile.loader === 'vanilla' || profile.loader === 'horizon' || profile.loader === 'minia-native'
          ? 'fabric'
          : profile.loader,
      instanceDir,
      slugs: FASTCLIENT_BUNDLE_MODS.map((m) => m.slug),
      onProgress: (p) => sendToUI('fps:progress', p)
    });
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
    const instanceDir = store.getProfileGameDir(profile);
    return await installFpsBoostPack({
      mcVersion: profile.version,
      loader: profile.loader || 'fabric',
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
}

app.whenReady().then(async () => {
  app.setAppUserModelId('com.minialauncher.app');
  const dataRoot = getManiaDataRoot();
  store = new LauncherStore(dataRoot);
  cachedRuntimes = await detectJavaRuntimes(path.join(dataRoot, 'runtimes'));
  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
