import { registerPlugin, Capacitor } from '@capacitor/core';

const MiniaBridge = registerPlugin('MiniaBridge');

export function isNativeAndroid() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function getAndroidHardwareInfo() {
  if (!isNativeAndroid()) {
    const nav = typeof navigator !== 'undefined' ? navigator : {};
    return {
      native: false,
      totalRamMB: Math.round((nav.deviceMemory || 3) * 1024),
      abi: 'arm64-v8a',
      sdkInt: 34,
      model: 'Mobile Device',
      storagePath: 'Browser Storage (MINIA PWA)'
    };
  }
  return await MiniaBridge.getDeviceStats();
}

export async function writeMobileConfigsNative({ profileId, optionsTxt, clientConfigTxt, instanceMetaJson, serversTxt }) {
  if (!isNativeAndroid()) {
    return { savedNative: false, path: `browser://MINIA/instances/${profileId}` };
  }
  return await MiniaBridge.writeInstanceConfigs({
    profileId,
    optionsTxt,
    clientConfigTxt,
    instanceMetaJson,
    serversTxt: serversTxt || ''
  });
}

export async function prepareMobileInstanceNative({ profileId, versionId, edition, versionJson, clientJarUrl }) {
  if (!isNativeAndroid()) {
    return { prepared: true, path: `browser://MINIA/instances/${profileId}`, downloadedClient: false };
  }
  return await MiniaBridge.prepareInstance({
    profileId,
    versionId,
    edition,
    versionJson: versionJson || '',
    clientJarUrl: clientJarUrl || ''
  });
}

export async function listMobileInstanceFilesNative(profileId) {
  if (!isNativeAndroid()) return { files: [] };
  return await MiniaBridge.listInstanceFiles({ profileId });
}

export async function launchMobileEngineNative({ edition, profile, account, serverAddress }) {
  if (!isNativeAndroid()) {
    return {
      launched: true,
      mode: 'minia-web-session',
      edition,
      profileName: profile?.name || 'MINIA Profile',
      username: account?.username || 'MiniaMobile',
      serverAddress: serverAddress || 'play.minemc.sbs'
    };
  }
  return await MiniaBridge.launchEngine({
    edition,
    profileId: profile?.id || 'default',
    profileName: profile?.name || 'MINIA Profile',
    version: profile?.version || '1.20.4',
    ramMB: Number(profile?.ramMB || 1024),
    renderer: profile?.renderer || 'gl4es',
    username: account?.username || 'MiniaMobile',
    uuid: account?.uuid || '',
    serverAddress: serverAddress || 'play.minemc.sbs'
  });
}

export async function downloadToDeviceNative({ url, filename, subdir, profileId }) {
  if (!isNativeAndroid()) return { downloaded: false };
  return await MiniaBridge.downloadFile({ url, filename, subdir, profileId: profileId || 'default' });
}
