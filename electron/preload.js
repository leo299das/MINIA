const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('maniaAPI', {
  // Window controls
  windowMinimize: () => ipcRenderer.invoke('window:minimize'),
  windowMaximize: () => ipcRenderer.invoke('window:maximize'),
  windowClose: () => ipcRenderer.invoke('window:close'),
  windowIsMaximized: () => ipcRenderer.invoke('window:isMaximized'),

  // State & Settings
  getState: () => ipcRenderer.invoke('store:getState'),
  updateSettings: (patch) => ipcRenderer.invoke('store:updateSettings', patch),
  updateClientFeatures: (patch) => ipcRenderer.invoke('store:updateClientFeatures', patch),
  getSystemStats: () => ipcRenderer.invoke('system:getStats'),

  // Accounts (Local + Microsoft)
  addAccount: (payload) => ipcRenderer.invoke('accounts:add', payload),
  updateAccount: (id, patch) => ipcRenderer.invoke('accounts:update', { id, patch }),
  deleteAccount: (id) => ipcRenderer.invoke('accounts:delete', id),
  setActiveAccount: (id) => ipcRenderer.invoke('accounts:setActive', id),
  signInMicrosoft: () => ipcRenderer.invoke('accounts:signInMicrosoft'),
  signInMicrosoftDevice: () => ipcRenderer.invoke('accounts:signInMicrosoftDevice'),
  cancelMicrosoftDevice: () => ipcRenderer.invoke('accounts:cancelMicrosoftDevice'),
  refreshMicrosoftAccount: (id) => ipcRenderer.invoke('accounts:refreshMicrosoft', id),
  pickSkinFile: () => ipcRenderer.invoke('dialog:pickSkinFile'),
  fetchPlayerSkinByName: (username) => ipcRenderer.invoke('skin:fetchByName', username),
  pickBackgroundImage: () => ipcRenderer.invoke('dialog:pickBackgroundImage'),
  readFileDataUrl: (filePath) => ipcRenderer.invoke('fs:readFileDataUrl', filePath),

  // Profiles & Versions
  upsertProfile: (profile) => ipcRenderer.invoke('profiles:upsert', profile),
  deleteProfile: (id) => ipcRenderer.invoke('profiles:delete', id),
  setActiveProfile: (id) => ipcRenderer.invoke('profiles:setActive', id),
  getVersionManifest: (forceRefresh) => ipcRenderer.invoke('mc:getVersionManifest', forceRefresh),
  getLoaderVersions: (loader, mcVersion) => ipcRenderer.invoke('mc:getLoaderVersions', { loader, mcVersion }),

  // Launch & Game Process
  launchGame: (payload) => ipcRenderer.invoke('mc:launch', payload),
  killGame: () => ipcRenderer.invoke('mc:kill'),
  getRunningStatus: () => ipcRenderer.invoke('mc:getRunningStatus'),
  getLogs: () => ipcRenderer.invoke('mc:getLogs'),
  clearLogs: () => ipcRenderer.invoke('mc:clearLogs'),

  // Modrinth & Installed Content
  searchModrinth: (params) => ipcRenderer.invoke('modrinth:search', params),
  getModrinthProject: (id) => ipcRenderer.invoke('modrinth:getProject', id),
  getModrinthVersions: (id, opts) => ipcRenderer.invoke('modrinth:getVersions', { id, opts }),
  installModrinth: (params) => ipcRenderer.invoke('modrinth:install', params),
  installModpack: (params) => ipcRenderer.invoke('modrinth:installModpack', params),
  listInstalledContent: (profileId, subdir) => ipcRenderer.invoke('content:list', { profileId, subdir }),
  toggleContentItem: (profileId, subdir, filename) => ipcRenderer.invoke('content:toggle', { profileId, subdir, filename }),
  deleteContentItem: (profileId, subdir, filename) => ipcRenderer.invoke('content:delete', { profileId, subdir, filename }),
  importContentFiles: (profileId, subdir) => ipcRenderer.invoke('content:import', { profileId, subdir }),
  openContentFolder: (profileId, subdir) => ipcRenderer.invoke('content:openFolder', { profileId, subdir }),

  // FPS Boost Lab & FastClient
  getFpsConfig: () => ipcRenderer.invoke('fps:getConfig'),
  getOptimizationStatus: (profileId) => ipcRenderer.invoke('fps:getStatus', profileId),
  installFpsBoostPack: (profileId, slugs) => ipcRenderer.invoke('fps:installPack', { profileId, slugs }),
  installFastClientBundle: (profileId) => ipcRenderer.invoke('fps:installFastClient', { profileId }),
  applyOptionsBoost: (profileId, level) => ipcRenderer.invoke('fps:applyOptions', { profileId, level }),
  restoreOptionsBackup: (profileId) => ipcRenderer.invoke('fps:restoreOptions', profileId),

  // Horizon Rust Edition
  getHorizonStatus: () => ipcRenderer.invoke('horizon:status'),
  installHorizonRust: () => ipcRenderer.invoke('horizon:install'),
  syncHorizonConfig: (profileId) => ipcRenderer.invoke('horizon:syncConfig', profileId),

  // Java Runtimes
  detectJavaRuntimes: () => ipcRenderer.invoke('java:detect'),
  installTemurinJava: (major) => ipcRenderer.invoke('java:installTemurin', major),
  pickJavaExecutable: () => ipcRenderer.invoke('dialog:pickJava'),
  pickDirectory: () => ipcRenderer.invoke('dialog:pickDirectory'),

  // External Features (Servers, Worlds, Screenshots)
  addServer: (server) => ipcRenderer.invoke('servers:add', server),
  deleteServer: (id) => ipcRenderer.invoke('servers:delete', id),
  pingServer: (host, port) => ipcRenderer.invoke('servers:ping', { host, port }),
  listScreenshots: (profileId) => ipcRenderer.invoke('extras:listScreenshots', profileId),
  listWorlds: (profileId) => ipcRenderer.invoke('extras:listWorlds', profileId),
  backupWorld: (profileId, worldName) => ipcRenderer.invoke('extras:backupWorld', { profileId, worldName }),
  openPathInExplorer: (targetPath) => ipcRenderer.invoke('fs:openInExplorer', targetPath),

  // MINIA PvP Custom Resource Pack & Market
  getPvpPackStatus: (profileId) => ipcRenderer.invoke('pvpPack:getStatus', profileId),
  installMiniaPvpPack: (profileId, variantId, enableNow = true) =>
    ipcRenderer.invoke('pvpPack:install', { profileId, variantId, enableNow }),
  toggleMiniaPvpPack: (profileId, variantId, enable) =>
    ipcRenderer.invoke('pvpPack:toggle', { profileId, variantId, enable }),
  getMarketCatalog: () => ipcRenderer.invoke('market:catalog'),
  purchaseMarketCoins: (itemId) => ipcRenderer.invoke('market:purchaseCoins', itemId),
  redeemMarketCode: (code) => ipcRenderer.invoke('market:redeemCode', code),
  claimOwnerGifts: (username) => ipcRenderer.invoke('market:claimGifts', username),
  fetchAnnouncements: () => ipcRenderer.invoke('announcements:fetch'),
  openExternalUrl: (url) => ipcRenderer.invoke('shell:openExternal', url),

  // Discord Rich Presence & Auto-Updater
  getDiscordStatus: () => ipcRenderer.invoke('discord:getStatus'),
  reconnectDiscord: () => ipcRenderer.invoke('discord:reconnect'),
  checkLauncherUpdate: () => ipcRenderer.invoke('updater:check'),
  installLauncherUpdate: () => ipcRenderer.invoke('updater:install'),

  // Event Subscriptions
  onUpdaterStatus: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('updater:status', handler);
    return () => ipcRenderer.removeListener('updater:status', handler);
  },
  onMsaDeviceCode: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('msa:deviceCode', handler);
    return () => ipcRenderer.removeListener('msa:deviceCode', handler);
  },
  onLaunchProgress: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('mc:progress', handler);
    return () => ipcRenderer.removeListener('mc:progress', handler);
  },
  onGameLog: (cb) => {
    const handler = (_, line) => cb(line);
    ipcRenderer.on('mc:log', handler);
    return () => ipcRenderer.removeListener('mc:log', handler);
  },
  onGameState: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('mc:state', handler);
    return () => ipcRenderer.removeListener('mc:state', handler);
  },
  onFpsProgress: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('fps:progress', handler);
    return () => ipcRenderer.removeListener('fps:progress', handler);
  },
  onJavaProgress: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('java:progress', handler);
    return () => ipcRenderer.removeListener('java:progress', handler);
  },
  onHorizonProgress: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('horizon:progress', handler);
    return () => ipcRenderer.removeListener('horizon:progress', handler);
  },
  onMrpackProgress: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('mrpack:progress', handler);
    return () => ipcRenderer.removeListener('mrpack:progress', handler);
  }
});
