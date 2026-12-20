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

function encodePng64(pixels) {
  const width = 64;
  const height = 64;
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

  return encodePng64(pixels);
}

/**
 * Ensures an offline account's custom PNG skin (or preset skin) appears directly
 * inside singleplayer and offline worlds by packaging a lightweight override resource pack.
 */
function syncAccountSkinPack({ account, instanceDir }) {
  if (!account || !instanceDir) return { applied: false };

  const hasCustomPng = Boolean(account.customSkinPath && fs.existsSync(account.customSkinPath));
  const isLocal = account.type !== 'microsoft';

  if (!hasCustomPng && !isLocal) {
    // Official Microsoft skin without local override: do not mask Mojang's official server skin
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

  // Cover all Minecraft 1.19.3–26.x default player skins (wide + slim) and legacy 1.8–1.19 paths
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
  buildPresetSkinPngBuffer
};
