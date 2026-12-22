const fs = require('fs');
const path = require('path');

/**
 * Curated high-impact FPS boost mods available via Modrinth (Fabric).
 */
const FPS_BOOST_MODS = [
  { slug: 'fabric-api', name: 'Fabric API', role: 'Required core library for Fabric mods', essential: true },
  { slug: 'sodium', name: 'Sodium', role: 'Modern OpenGL rendering engine (+150-300% FPS)', essential: true },
  { slug: 'lithium', name: 'Lithium', role: 'General game logic & physics server/client optimizer', essential: true },
  { slug: 'ferrite-core', name: 'FerriteCore', role: 'Cuts Minecraft RAM usage by 30-50%', essential: true },
  { slug: 'immediatelyfast', name: 'ImmediatelyFast', role: 'Speeds up HUD, text, entities & GUI rendering', essential: false },
  { slug: 'entityculling', name: 'EntityCulling', role: 'Skips rendering hidden entities & block entities', essential: false },
  { slug: 'dynamic-fps', name: 'Dynamic FPS', role: 'Reduces CPU/GPU usage when game is unfocused', essential: false },
  { slug: 'reeses-sodium-options', name: "Reese's Sodium Options", role: 'Clean scrollable Sodium video settings UI', essential: false }
];

const JVM_PRESETS = {
  'mania-ultra': {
    id: 'mania-ultra',
    name: 'MINIA Ultra Boost (G1GC)',
    badge: 'Recommended',
    description: 'Low-stutter Aikar/MINIA tuned G1GC flags designed to eliminate chunk-loading lag spikes.',
    getFlags: (javaMajor) => {
      const flags = [
        '-XX:+UseG1GC',
        '-XX:+ParallelRefProcEnabled',
        '-XX:MaxGCPauseMillis=50',
        '-XX:+UnlockExperimentalVMOptions',
        '-XX:+DisableExplicitGC',
        '-XX:+AlwaysPreTouch',
        '-XX:G1NewSizePercent=30',
        '-XX:G1MaxNewSizePercent=40',
        '-XX:G1HeapRegionSize=8M',
        '-XX:G1ReservePercent=20',
        '-XX:G1HeapWastePercent=5',
        '-XX:G1MixedGCCountTarget=4',
        '-XX:InitiatingHeapOccupancyPercent=15',
        '-XX:G1MixedGCLiveThresholdPercent=90',
        '-XX:G1RSetUpdatingPauseTimePercent=5',
        '-XX:SurvivorRatio=32',
        '-XX:+PerfDisableSharedMem',
        '-XX:MaxTenuringThreshold=1'
      ];
      if (javaMajor >= 17) {
        flags.push('-XX:+UseStringDeduplication');
      }
      return flags;
    }
  },
  'zgc-lowlatency': {
    id: 'zgc-lowlatency',
    name: 'ZGC Ultra Low-Latency',
    badge: 'Java 21+',
    description: 'Sub-millisecond GC pauses using Generational ZGC (requires Java 21 or newer; falls back to G1GC on older Java).',
    getFlags: (javaMajor) => {
      if (javaMajor >= 23) {
        return ['-XX:+UseZGC', '-XX:+AlwaysPreTouch', '-XX:+DisableExplicitGC'];
      }
      if (javaMajor >= 21) {
        return ['-XX:+UseZGC', '-XX:+ZGenerational', '-XX:+AlwaysPreTouch', '-XX:+DisableExplicitGC'];
      }
      return JVM_PRESETS['mania-ultra'].getFlags(javaMajor);
    }
  },
  balanced: {
    id: 'balanced',
    name: 'Balanced Performance',
    badge: 'Stable',
    description: 'Light G1GC tuning suitable for older Minecraft versions (1.8 - 1.16) and lower-end CPUs.',
    getFlags: () => [
      '-XX:+UseG1GC',
      '-XX:MaxGCPauseMillis=80',
      '-XX:+UnlockExperimentalVMOptions',
      '-XX:+DisableExplicitGC'
    ]
  },
  vanilla: {
    id: 'vanilla',
    name: 'Vanilla Default',
    badge: 'Stock',
    description: 'Minimal JVM flags with no extra garbage collection overrides.',
    getFlags: () => []
  }
};

function buildJvmFlags(presetId, ramMB, javaMajor, customJvmArgs = '') {
  const safeRam = Math.max(512, Math.min(32768, Number(ramMB) || 2048));
  const minRam = Math.max(512, Math.min(safeRam, Math.round(safeRam * 0.5 / 256) * 256 || 512));
  const preset = JVM_PRESETS[presetId] || JVM_PRESETS['mania-ultra'];
  const baseFlags = [
    `-Xms${minRam}M`,
    `-Xmx${safeRam}M`,
    ...preset.getFlags(javaMajor || 21)
  ];

  if (customJvmArgs && customJvmArgs.trim()) {
    const extra = customJvmArgs.trim().match(/(?:[^\s"]+|"[^"]*")+/g) || [];
    for (const token of extra) {
      baseFlags.push(token.replace(/^"|"$/g, ''));
    }
  }
  return baseFlags;
}

/**
 * Applies FPS-optimized settings to an instance's `options.txt` while backing up the original.
 */
function applyOptionsTxtOptimization(instanceDir, level = 'competitive') {
  fs.mkdirSync(instanceDir, { recursive: true });
  const optionsPath = path.join(instanceDir, 'options.txt');
  const backupPath = path.join(instanceDir, 'options.txt.mania-backup');

  const existingMap = new Map();
  const orderedKeys = [];

  if (fs.existsSync(optionsPath)) {
    if (!fs.existsSync(backupPath)) {
      fs.copyFileSync(optionsPath, backupPath);
    }
    const lines = fs.readFileSync(optionsPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      if (!line.trim()) continue;
      const idx = line.indexOf(':');
      if (idx !== -1) {
        const key = line.slice(0, idx);
        const val = line.slice(idx + 1);
        if (!existingMap.has(key)) orderedKeys.push(key);
        existingMap.set(key, val);
      }
    }
  }

  const presets = {
    ultra: {
      renderDistance: '8',
      simulationDistance: '4',
      graphicsMode: '0',
      ao: 'false',
      particles: '2',
      clouds: 'false',
      enableVsync: 'false',
      maxFps: '260',
      entityShadows: 'false',
      mipmapLevels: '1',
      biomeBlendRadius: '0',
      entityDistanceScaling: '0.65',
      fancyGraphics: 'false'
    },
    competitive: {
      renderDistance: '10',
      simulationDistance: '5',
      graphicsMode: '0',
      ao: 'true',
      particles: '1',
      clouds: 'false',
      enableVsync: 'false',
      maxFps: '260',
      entityShadows: 'false',
      mipmapLevels: '2',
      biomeBlendRadius: '1',
      entityDistanceScaling: '0.8',
      fancyGraphics: 'false'
    }
  };

  const patch = presets[level] || presets.competitive;
  for (const [k, v] of Object.entries(patch)) {
    if (!existingMap.has(k)) orderedKeys.push(k);
    existingMap.set(k, v);
  }

  const output = orderedKeys.map((k) => `${k}:${existingMap.get(k)}`).join('\n') + '\n';
  fs.writeFileSync(optionsPath, output, 'utf8');

  return {
    optionsPath,
    backupCreated: fs.existsSync(backupPath),
    applied: patch
  };
}

function restoreOptionsTxtBackup(instanceDir) {
  const optionsPath = path.join(instanceDir, 'options.txt');
  const backupPath = path.join(instanceDir, 'options.txt.mania-backup');
  if (!fs.existsSync(backupPath)) {
    throw new Error('No MINIA options.txt backup found for this profile.');
  }
  fs.copyFileSync(backupPath, optionsPath);
  return true;
}

function getOptimizationStatus(instanceDir) {
  const optionsPath = path.join(instanceDir, 'options.txt');
  const modsDir = path.join(instanceDir, 'mods');
  let optionsOptimized = false;
  let installedMods = [];

  if (fs.existsSync(optionsPath)) {
    const content = fs.readFileSync(optionsPath, 'utf8');
    optionsOptimized = content.includes('enableVsync:false') && content.includes('entityShadows:false');
  }
  if (fs.existsSync(modsDir)) {
    installedMods = fs.readdirSync(modsDir).filter((f) => f.endsWith('.jar'));
  }

  const lowerMods = installedMods.map((m) => m.toLowerCase());
  const detectedBoostMods = FPS_BOOST_MODS.filter((m) =>
    lowerMods.some((f) => f.includes(m.slug.replace(/-/g, '')) || f.includes(m.slug))
  ).map((m) => m.slug);

  return {
    optionsOptimized,
    hasBackup: fs.existsSync(path.join(instanceDir, 'options.txt.mania-backup')),
    installedModsCount: installedMods.length,
    detectedBoostMods
  };
}

function deduplicateModsFolder(modsDir) {
  if (!modsDir || !fs.existsSync(modsDir)) return [];
  const jars = fs.readdirSync(modsDir).filter((f) => f.toLowerCase().endsWith('.jar'));
  const groups = new Map();

  const normalizeKey = (filename) =>
    filename
      .replace(/\.jar$/i, '')
      .replace(/([-_+](fabric|mc|forge|neoforge|quilt|all|universal|v?\d+\.\d+).*)$/i, '')
      .toLowerCase();

  for (const file of jars) {
    const key = normalizeKey(file);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(file);
  }

  const disabled = [];
  for (const [, files] of groups.entries()) {
    if (files.length <= 1) continue;
    // Keep highest version via natural numeric sort descending
    files.sort((a, b) => b.localeCompare(a, undefined, { numeric: true, sensitivity: 'base' }));
    for (let i = 1; i < files.length; i++) {
      const src = path.join(modsDir, files[i]);
      const dst = `${src}.disabled`;
      try {
        if (fs.existsSync(dst)) fs.unlinkSync(dst);
        fs.renameSync(src, dst);
        disabled.push(files[i]);
      } catch {
        // Ignore locked jar while Minecraft is still open
      }
    }
  }
  return disabled;
}

function syncSodiumOptions(instanceDir) {
  const cfgDir = path.join(instanceDir, 'config');
  fs.mkdirSync(cfgDir, { recursive: true });
  const sodiumPath = path.join(cfgDir, 'sodium-options.json');
  let cur = {};
  if (fs.existsSync(sodiumPath)) {
    try {
      cur = JSON.parse(fs.readFileSync(sodiumPath, 'utf8'));
    } catch {
      cur = {};
    }
  }
  const merged = {
    ...cur,
    quality: {
      ...(cur.quality || {}),
      weather_quality: 'FAST',
      leaves_quality: 'FAST',
      enable_vignette: false
    },
    performance: {
      ...(cur.performance || {}),
      chunk_builder_threads: 3,
      chunk_build_defer_mode: 'ALWAYS',
      animate_only_visible_textures: true,
      use_entity_culling: true,
      use_fog_occlusion: true,
      use_block_face_culling: true,
      use_no_error_g_l_context: true
    }
  };
  fs.writeFileSync(sodiumPath, JSON.stringify(merged, null, 2), 'utf8');
  return sodiumPath;
}

function syncCleanHudConfig(instanceDir, clientFeatures = {}) {
  const cfgDir = path.join(instanceDir, 'config');
  fs.mkdirSync(cfgDir, { recursive: true });
  const hudPath = path.join(cfgDir, 'betterhud.properties');
  const showFps = clientFeatures.hudFps !== false;
  const showPing = clientFeatures.hudPing !== false;
  const showCoords = clientFeatures.hudCoords !== false;

  // Sleek translucent dark glass (#80060A12 -> -2147087854) + crisp Emerald (#34D399 -> -13315175) & Ice (#E2E8F0 -> -1906448)
  const bg = '-2147087854';
  const emerald = '-13315175';
  const crispWhite = '-1906448';

  const lines = [
    '# MINIA Clean PvP HUD Preset',
    `FPS.Enabled=${showFps}`,
    'FPS.Orientation=top-left',
    'FPS.Scale=0.85',
    `FPS.Text\\ Color=${emerald}`,
    `FPS.Background\\ Color=${bg}`,
    'FPS.Custom\\ Position=false',
    `Ping.Enabled=${showPing}`,
    'Ping.Orientation=top-left',
    'Ping.Scale=0.85',
    `Ping.Text\\ Color=${crispWhite}`,
    `Ping.Background\\ Color=${bg}`,
    'Ping.Custom\\ Position=false',
    `Coordinates.Enabled=${showCoords}`,
    'Coordinates.Orientation=top-left',
    'Coordinates.Scale=0.85',
    'Coordinates.Decimal=false',
    `Coordinates.Text\\ Color=${crispWhite}`,
    `Coordinates.Background\\ Color=${bg}`,
    'Coordinates.Custom\\ Position=false',
    'Biome.Enabled=false',
    'Facing.Enabled=false',
    'Momentum.Enabled=false',
    'Time.Enabled=false'
  ];
  fs.writeFileSync(hudPath, lines.join('\n') + '\n', 'utf8');
  return hudPath;
}

module.exports = {
  FPS_BOOST_MODS,
  JVM_PRESETS,
  buildJvmFlags,
  applyOptionsTxtOptimization,
  restoreOptionsTxtBackup,
  getOptimizationStatus,
  deduplicateModsFolder,
  syncSodiumOptions,
  syncCleanHudConfig
};
