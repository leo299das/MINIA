import { generateOfflineUUID } from './md5.js';
import { LOW_END_TIERS, detectDeviceCapabilities } from './lowEndOptimizer.js';

const STORAGE_KEY = 'minia_mobile_state_v1';

export function getDefaultMobileState() {
  const caps = detectDeviceCapabilities();
  const tier = LOW_END_TIERS[caps.recommendedTier] || LOW_END_TIERS.balanced;

  return {
    settings: {
      lowEndTier: tier.id,
      backgroundImage: 'minemc-2.jpg',
      reducedMotion: caps.isLowEnd,
      autoOptimizeOnLaunch: true
    },
    clientFeatures: {
      resolutionScale: tier.resolutionScale,
      graphicsApi: 'vulkan',
      hdrEnabled: false,
      fullbright: false,
      dynamicLights: !caps.isLowEnd,
      hideBlockBreakParticles: true,
      quickZoom: true,
      minimap: true,
      waypoints: true,
      betterChat: true,
      autoReconnect: true,
      hudFps: true,
      hudCoords: true,
      hudPing: true,
      hudCps: false,
      hudKeystrokes: false,
      hudArmor: true,
      hudPotions: false,
      customCrosshair: false,
      touchScheme: 'dynamic-joystick', // dynamic-joystick | dpad | split
      touchScale: 100,
      touchOpacity: 75,
      touchHaptics: true,
      controllerSupport: true,
      cosmeticBack: 'emerald-cape',
      fastLaunch: true
    },
    accounts: [
      {
        id: 'acc-mobile-1',
        username: 'MiniaMobile',
        uuid: generateOfflineUUID('MiniaMobile'),
        skinPreset: 'steve',
        customSkinDataUrl: ''
      }
    ],
    activeAccountId: 'acc-mobile-1',
    profiles: [
      {
        id: 'prof-mob-rust',
        name: 'MINIA Rust Edition (26.3)',
        edition: 'rust',
        version: '26.3',
        loader: 'minia-rust',
        ramMB: tier.ramMB,
        renderer: 'vulkan',
        renderDistance: tier.renderDistance
      },
      {
        id: 'prof-mob-java-latest',
        name: 'Java Edition (Low-End FPS)',
        edition: 'java',
        version: '1.20.4',
        loader: 'fabric',
        ramMB: tier.ramMB,
        renderer: tier.javaRenderer,
        renderDistance: tier.renderDistance
      },
      {
        id: 'prof-mob-java-26',
        name: 'Java Edition 26.4',
        edition: 'java',
        version: '26.4',
        loader: 'fabric',
        ramMB: Math.max(1024, tier.ramMB),
        renderer: 'mobileglues',
        renderDistance: tier.renderDistance
      },
      {
        id: 'prof-mob-java-111',
        name: 'Java 1.11.2 Classic',
        edition: 'java',
        version: '1.11.2',
        loader: 'vanilla',
        ramMB: 640,
        renderer: 'gl4es',
        renderDistance: tier.renderDistance
      }
    ],
    activeProfileId: 'prof-mob-rust',
    servers: [
      { id: 'srv-minemc', name: 'MineMC Network', address: 'play.minemc.sbs', port: 25565, partner: true },
      { id: 'srv-local', name: 'LAN World', address: '127.0.0.1', port: 25565, partner: false }
    ],
    installedItems: []
  };
}

export function loadMobileState() {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const def = getDefaultMobileState();
        const servers = Array.isArray(parsed.servers) ? parsed.servers : def.servers;
        const hasPartner = servers.some((s) => String(s.address).toLowerCase() === 'play.minemc.sbs');
        const rawProfiles = Array.isArray(parsed.profiles) ? parsed.profiles : def.profiles;
        const profiles = rawProfiles.map((p) => {
          if (p.edition === 'rust' || p.edition === 'native' || p.loader === 'starling' || p.loader === 'horizon' || p.loader === 'minia-native' || p.loader === 'minia-rust') {
            return {
              ...p,
              id: p.id === 'prof-mob-native' ? 'prof-mob-rust' : p.id,
              name: 'MINIA Rust Edition (26.3)',
              edition: 'rust',
              loader: 'minia-rust'
            };
          }
          return p;
        });
        const activeProfileId =
          parsed.activeProfileId === 'prof-mob-native'
            ? 'prof-mob-rust'
            : parsed.activeProfileId || def.activeProfileId;

        return {
          ...def,
          ...parsed,
          settings: { ...def.settings, ...(parsed.settings || {}) },
          clientFeatures: { ...def.clientFeatures, ...(parsed.clientFeatures || {}) },
          profiles,
          activeProfileId,
          servers: hasPartner ? servers : [def.servers[0], ...servers]
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return getDefaultMobileState();
}

export function saveMobileState(state) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore
  }
  return state;
}
