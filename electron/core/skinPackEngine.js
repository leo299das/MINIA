const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const AdmZip = require('adm-zip');
const { updateOptionsTxtResourcePack } = require('./pvpPackEngine');

const SKIN_PACK_FILENAME = 'MINIA-CustomSkin.zip';

const DEFAULT_MOJANG_SKINS = [
  'steve',
  'alex',
  'ari',
  'efe',
  'kai',
  'makena',
  'noor',
  'sunny',
  'zuri'
];

const PRESET_SKIN_COLORS = {
  steve: {
    skin: [210, 153, 108, 255],
    hair: [74, 44, 22, 255],
    eyes: [59, 76, 202, 255],
    shirt: [2, 132, 199, 255],
    pants: [49, 46, 129, 255],
    shoes: [51, 65, 85, 255]
  },
  alex: {
    skin: [234, 184, 143, 255],
    hair: [217, 119, 6, 255],
    eyes: [21, 128, 61, 255],
    shirt: [22, 163, 74, 255],
    pants: [87, 83, 78, 255],
    shoes: [41, 37, 36, 255]
  },
  creeper: {
    skin: [34, 197, 94, 255],
    hair: [21, 128, 61, 255],
    eyes: [9, 13, 18, 255],
    shirt: [22, 163, 74, 255],
    pants: [20, 83, 45, 255],
    shoes: [5, 46, 22, 255]
  },
  enderman: {
    skin: [17, 24, 39, 255],
    hair: [3, 7, 18, 255],
    eyes: [232, 121, 249, 255],
    shirt: [15, 23, 42, 255],
    pants: [2, 6, 23, 255],
    shoes: [2, 6, 23, 255]
  },
  knight: {
    skin: [203, 213, 225, 255],
    hair: [71, 85, 105, 255],
    eyes: [56, 189, 248, 255],
    shirt: [100, 116, 139, 255],
    pants: [51, 65, 85, 255],
    shoes: [30, 41, 59, 255]
  }
};

const CAPE_PALETTES = {
  'emerald-cape': {
    bgTop: [6, 95, 70, 255],
    bgBot: [4, 47, 46, 255],
    border: [52, 211, 153, 255],
    emblem: [167, 243, 208, 255]
  },
  'minemc-cape': {
    bgTop: [3, 105, 161, 255],
    bgBot: [12, 74, 110, 255],
    border: [56, 189, 248, 255],
    emblem: [224, 242, 254, 255]
  },
  'void-cloak': {
    bgTop: [88, 28, 135, 255],
    bgBot: [24, 10, 49, 255],
    border: [192, 132, 252, 255],
    emblem: [240, 171, 252, 255]
  },
  'crimson-cape': {
    bgTop: [153, 27, 27, 255],
    bgBot: [69, 10, 10, 255],
    border: [251, 146, 60, 255],
    emblem: [254, 215, 170, 255]
  },
  'aether-wings': {
    bgTop: [15, 118, 110, 255],
    bgBot: [6, 78, 59, 255],
    border: [45, 212, 191, 255],
    emblem: [204, 251, 241, 255]
  },
  'royal-crown': {
    bgTop: [146, 64, 14, 255],
    bgBot: [69, 26, 3, 255],
    border: [251, 191, 36, 255],
    emblem: [254, 240, 138, 255]
  },
  'minia-supporter-bundle': {
    bgTop: [20, 83, 45, 255],
    bgBot: [15, 23, 42, 255],
    border: [250, 204, 21, 255],
    emblem: [52, 211, 153, 255]
  }
};

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodeRgbaPng(width, height, pixels) {
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const p = rowStart + 1 + x * 4;
      raw[p] = pixels[idx];
      raw[p + 1] = pixels[idx + 1];
      raw[p + 2] = pixels[idx + 2];
      raw[p + 3] = pixels[idx + 3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, makeChunk('IHDR', ihdr), makeChunk('IDAT', zlib.deflateSync(raw)), makeChunk('IEND', Buffer.alloc(0))]);
}

function buildPresetSkinPngBuffer(preset = 'steve') {
  const pal = PRESET_SKIN_COLORS[preset] || PRESET_SKIN_COLORS.steve;
  const pixels = new Uint8Array(64 * 64 * 4);

  const fill = (rx, ry, rw, rh, rgba) => {
    for (let y = ry; y < ry + rh; y++) {
      for (let x = rx; x < rx + rw; x++) {
        if (x < 0 || x >= 64 || y < 0 || y >= 64) continue;
        const i = (y * 64 + x) * 4;
        pixels[i] = rgba[0];
        pixels[i + 1] = rgba[1];
        pixels[i + 2] = rgba[2];
        pixels[i + 3] = rgba[3];
      }
    }
  };

  // Head
  fill(0, 0, 32, 16, pal.skin);
  fill(8, 0, 8, 8, pal.hair);
  fill(24, 8, 8, 8, pal.hair);
  fill(8, 8, 8, 2, pal.hair);
  fill(0, 8, 8, 3, pal.hair);
  fill(16, 8, 8, 3, pal.hair);
  if (preset === 'creeper') {
    fill(9, 10, 2, 2, pal.eyes);
    fill(13, 10, 2, 2, pal.eyes);
    fill(11, 12, 2, 2, pal.eyes);
    fill(10, 13, 1, 3, pal.eyes);
    fill(13, 13, 1, 3, pal.eyes);
  } else {
    fill(9, 11, 2, 1, [255, 255, 255, 255]);
    fill(13, 11, 2, 1, [255, 255, 255, 255]);
    fill(10, 11, 1, 1, pal.eyes);
    fill(13, 11, 1, 1, pal.eyes);
    fill(11, 14, 2, 1, [124, 74, 38, 255]);
  }

  // Torso
  fill(16, 16, 24, 16, pal.shirt);
  // Arms
  fill(40, 16, 16, 8, pal.shirt);
  fill(32, 48, 16, 8, pal.shirt);
  fill(40, 24, 16, 8, pal.skin);
  fill(32, 56, 16, 8, pal.skin);
  // Legs
  fill(0, 16, 16, 13, pal.pants);
  fill(16, 48, 16, 13, pal.pants);
  fill(0, 29, 16, 3, pal.shoes);
  fill(16, 61, 16, 3, pal.shoes);

  return encodeRgbaPng(64, 64, pixels);
}

/**
 * Generates an official Minecraft 64x32 Cape PNG texture buffer for in-game rendering via CustomSkinLoader.
 */
function buildCapePngBuffer(capeId) {
  const pal = CAPE_PALETTES[capeId];
  if (!pal) return null;

  const width = 64;
  const height = 32;
  const pixels = new Uint8Array(width * height * 4);
  const put = (x, y, rgba) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const i = (y * width + x) * 4;
    pixels[i] = rgba[0];
    pixels[i + 1] = rgba[1];
    pixels[i + 2] = rgba[2];
    pixels[i + 3] = rgba[3];
  };

  // Fill entire cape front & back UV area (x: 0..22, y: 0..17) with sleek metallic border + bottom chevron trim
  for (let y = 0; y <= 17; y++) {
    const mix = y / 17;
    const grad = [
      Math.round(pal.bgTop[0] + (pal.bgBot[0] - pal.bgTop[0]) * mix),
      Math.round(pal.bgTop[1] + (pal.bgBot[1] - pal.bgTop[1]) * mix),
      Math.round(pal.bgTop[2] + (pal.bgBot[2] - pal.bgTop[2]) * mix),
      255
    ];
    for (let x = 0; x <= 22; x++) {
      const isEdge = x === 1 || x === 10 || x === 12 || x === 21 || y === 1 || y === 16;
      put(x, y, isEdge ? pal.border : grad);
    }
  }

  // Sleek stylized wing/V-chevron emblem (avoids clunky block cross look)
  for (const ox of [1, 12]) {
    put(ox + 2, 5, pal.emblem); put(ox + 7, 5, pal.emblem);
    put(ox + 3, 6, pal.emblem); put(ox + 6, 6, pal.emblem);
    put(ox + 4, 7, pal.emblem); put(ox + 5, 7, pal.emblem);
    put(ox + 3, 9, pal.border); put(ox + 6, 9, pal.border);
    put(ox + 4, 10, pal.emblem); put(ox + 5, 10, pal.emblem);
    put(ox + 4, 13, pal.border); put(ox + 5, 13, pal.border);
  }

  return encodeRgbaPng(width, height, pixels);
}

function getAccountSkinPngBuffer(account) {
  if (!account) return null;
  if (account.customSkinPath && fs.existsSync(account.customSkinPath)) {
    return fs.readFileSync(account.customSkinPath);
  }
  if (account.type === 'microsoft') {
    return null; // Keep official Mojang skin unless user uploaded a custom override
  }
  return buildPresetSkinPngBuffer(account.skinPreset || 'steve');
}

/**
 * Configures CustomSkinLoader so every MINIA player sees custom skins & MINIA capes
 * on Singleplayer AND Multiplayer servers (just like Millida Launcher).
 */
function writeCustomSkinLoaderConfig(instanceDir, publicApiBase = 'https://www.minemc.sbs') {
  if (!instanceDir) return null;
  const cslDir = path.join(instanceDir, 'CustomSkinLoader');
  fs.mkdirSync(cslDir, { recursive: true });
  const root = `${publicApiBase.replace(/\/+$/, '')}/api/public/csl/`;
  const cfgPath = path.join(cslDir, 'CustomSkinLoader.json');
  const cfg = {
    enable: true,
    enableDynamicSkull: true,
    enableTransparentSkin: true,
    enableCape: true,
    forceLoadAllTextures: true,
    loadlist: [
      {
        name: 'MINIA Network',
        type: 'CustomSkinAPI',
        root
      },
      {
        name: 'Mojang',
        type: 'MojangAPI'
      }
    ]
  };
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
  return cfgPath;
}

/**
 * Ensures an offline account's custom PNG skin (or preset skin) appears directly
 * inside singleplayer and offline worlds even without mods (e.g., Vanilla or Rust),
 * alongside CustomSkinLoader for full multiplayer sync on Fabric.
 */
function syncAccountSkinPack({ account, instanceDir }) {
  if (!account || !instanceDir) return { applied: false };

  const hasCustomPng = Boolean(account.customSkinPath && fs.existsSync(account.customSkinPath));
  const isLocal = account.type !== 'microsoft';

  if (!hasCustomPng && !isLocal) {
    updateOptionsTxtResourcePack(instanceDir, SKIN_PACK_FILENAME, false);
    return { applied: false, reason: 'microsoft-online-skin' };
  }

  const skinBuffer = hasCustomPng
    ? fs.readFileSync(account.customSkinPath)
    : buildPresetSkinPngBuffer(account.skinPreset || 'steve');

  const rpDir = path.join(instanceDir, 'resourcepacks');
  fs.mkdirSync(rpDir, { recursive: true });
  const zipPath = path.join(rpDir, SKIN_PACK_FILENAME);

  const zip = new AdmZip();
  const mcmeta = {
    pack: {
      pack_format: 34,
      supported_formats: { min_inclusive: 4, max_inclusive: 99 },
      description: `MINIA Player Skin (${account.username || 'Player'})`
    }
  };
  zip.addFile('pack.mcmeta', Buffer.from(JSON.stringify(mcmeta, null, 2), 'utf8'));

  for (const name of DEFAULT_MOJANG_SKINS) {
    zip.addFile(`assets/minecraft/textures/entity/player/wide/${name}.png`, skinBuffer);
    zip.addFile(`assets/minecraft/textures/entity/player/slim/${name}.png`, skinBuffer);
  }
  zip.addFile('assets/minecraft/textures/entity/steve.png', skinBuffer);
  zip.addFile('assets/minecraft/textures/entity/alex.png', skinBuffer);

  zip.writeZip(zipPath);
  updateOptionsTxtResourcePack(instanceDir, SKIN_PACK_FILENAME, true);

  return {
    applied: true,
    filename: SKIN_PACK_FILENAME,
    zipPath,
    source: hasCustomPng ? 'custom-png' : `preset:${account.skinPreset || 'steve'}`
  };
}

module.exports = {
  SKIN_PACK_FILENAME,
  syncAccountSkinPack,
  buildPresetSkinPngBuffer,
  buildCapePngBuffer,
  getAccountSkinPngBuffer,
  writeCustomSkinLoaderConfig
};
