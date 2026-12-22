const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const AdmZip = require('adm-zip');

const PVP_PACK_VARIANTS = {
  'minia-pvp-emerald': {
    id: 'minia-pvp-emerald',
    name: 'MINIA PvP CleanPack (16x)',
    filename: 'MINIA-PvP-CleanPack.zip',
    primary: [16, 185, 129, 255],
    accent: [52, 211, 153, 255],
    blade: [34, 211, 238, 255],
    tag: 'PvP + Low Fire',
    description: 'Low Fire, Clear Borderless Glass, Outlined Ores, Short PvP Swords & Zero Pumpkin Blur'
  },
  'minia-feather-crisp': {
    id: 'minia-feather-crisp',
    name: 'MINIA CrispPvP (16x)',
    filename: 'MINIA-CrispPvP-16x.zip',
    primary: [248, 250, 252, 255],
    accent: [56, 189, 248, 255],
    blade: [96, 165, 250, 255],
    tag: 'Crisp UI + Crosshair',
    description: 'Feather-inspired clean 1px PvP crosshair, frameless glass, outlined ores & crisp blades'
  },
  'minia-fast-fps': {
    id: 'minia-fast-fps',
    name: 'MINIA FastPvP Turbo (Clean 16x)',
    filename: 'MINIA-FastPvP-Turbo.zip',
    primary: [34, 197, 94, 255],
    accent: [134, 239, 172, 255],
    blade: [14, 165, 233, 255],
    tag: 'Max FPS PvP',
    description: 'FastClient-inspired ultra-clean simplified blocks, low fire & streamlined PvP HUD crosshair'
  },
  'minia-pvp-crimson': {
    id: 'minia-pvp-crimson',
    name: 'MINIA BloodPvP Pack (16x)',
    filename: 'MINIA-BloodPvP-Pack.zip',
    primary: [239, 68, 68, 255],
    accent: [251, 146, 60, 255],
    blade: [248, 113, 113, 255],
    tag: 'Crimson Market Pack',
    description: 'Crimson Low Fire, High-Contrast PvP Ores, Short Crimson Blades & Clean Crosshair'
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

function encodeRgbaPng(width, height, drawPixel) {
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = drawPixel(x, y, width, height);
      const p = rowStart + 1 + x * 4;
      raw[p] = r;
      raw[p + 1] = g;
      raw[p + 2] = b;
      raw[p + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0))
  ]);
}

function createLowFirePng(primary, accent) {
  // 16x16 low-profile flame occupying bottom 5px only (classic PvP Low Fire)
  return encodeRgbaPng(16, 16, (x, y) => {
    if (y < 10) return [0, 0, 0, 0];
    const wave = (x + y) % 3 === 0;
    if (y === 10 && x % 2 === 0) return [0, 0, 0, 0];
    if (y <= 12) return wave ? accent : primary;
    return [255, 235, 160, 235];
  });
}

function createClearGlassPng(accent) {
  // Clear borderless PvP glass with ultra-thin corner ticks
  return encodeRgbaPng(16, 16, (x, y) => {
    const border = x === 0 || y === 0 || x === 15 || y === 15;
    if (border) return [accent[0], accent[1], accent[2], 145];
    if ((x === 3 && y === 3) || (x === 4 && y === 2)) return [255, 255, 255, 95];
    return [220, 245, 255, 14];
  });
}

function createOutlinedOrePng(oreColor) {
  return encodeRgbaPng(16, 16, (x, y) => {
    const isOuterEdge = x === 0 || y === 0 || x === 15 || y === 15;
    if (isOuterEdge) return oreColor;
    const isVein =
      (x >= 3 && x <= 5 && y >= 3 && y <= 5) ||
      (x >= 9 && x <= 12 && y >= 4 && y <= 7) ||
      (x >= 4 && x <= 7 && y >= 10 && y <= 12) ||
      (x >= 10 && x <= 12 && y >= 10 && y <= 12);
    if (isVein) return oreColor;
    const noise = ((x * 13 + y * 7) % 12) - 6;
    return [108 + noise, 112 + noise, 118 + noise, 255];
  });
}

function createShortSwordPng(bladeColor, hiltColor) {
  // Short clean 16x16 PvP sword (stops before top-right corner so view stays clear)
  return encodeRgbaPng(16, 16, (x, y) => {
    // Handle (bottom-left)
    if ((x === 2 && y === 13) || (x === 3 && y === 12) || (x === 1 && y === 14)) {
      return [110, 74, 42, 255];
    }
    // Crossguard
    if ((x === 3 && y === 10) || (x === 4 && y === 11) || (x === 5 && y === 12) || (x === 4 && y === 10)) {
      return hiltColor;
    }
    // Short diagonal blade (length 6)
    const dx = x - 5;
    const dy = 10 - y;
    if (dx >= 0 && dx <= 6 && Math.abs(dx - dy) <= 1 && x + y <= 21) {
      if (dx === dy) return [240, 252, 255, 255];
      return bladeColor;
    }
    return [0, 0, 0, 0];
  });
}

function createPackIconPng(primary, accent) {
  return encodeRgbaPng(64, 64, (x, y) => {
    const border = x < 4 || x >= 60 || y < 4 || y >= 60;
    if (border) return primary;
    const inner = x >= 14 && x < 50 && y >= 14 && y < 50;
    if (inner && ((Math.floor(x / 6) + Math.floor(y / 6)) % 2 === 0)) {
      return accent;
    }
    return [10, 16, 26, 255];
  });
}

function updateOptionsTxtResourcePack(instanceDir, filename, enable) {
  const optionsPath = path.join(instanceDir, 'options.txt');
  let lines = [];
  if (fs.existsSync(optionsPath)) {
    lines = fs.readFileSync(optionsPath, 'utf8').split(/\r?\n/);
  }

  const entry = `file/${filename}`;
  let found = false;
  const updated = lines.map((line) => {
    if (!line.startsWith('resourcePacks:')) return line;
    found = true;
    const rawArr = line.slice('resourcePacks:'.length).trim();
    let list = ['vanilla'];
    try {
      const parsed = JSON.parse(rawArr);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      // fallback
    }
    list = list.filter((p) => p !== entry);
    if (enable) {
      list.push(entry);
    }
    return `resourcePacks:${JSON.stringify(list)}`;
  });

  if (!found && enable) {
    updated.push(`resourcePacks:${JSON.stringify(['vanilla', entry])}`);
  }

  fs.mkdirSync(instanceDir, { recursive: true });
  fs.writeFileSync(optionsPath, updated.filter((l, i, arr) => i < arr.length - 1 || l !== '').join('\n') + '\n', 'utf8');
}

function isPvpPackEnabledInOptions(instanceDir, filename) {
  const optionsPath = path.join(instanceDir, 'options.txt');
  if (!fs.existsSync(optionsPath)) return false;
  const content = fs.readFileSync(optionsPath, 'utf8');
  return content.includes(`file/${filename}`);
}

function createDarkUiButtonPng(primary, highlighted = false, disabled = false) {
  return encodeRgbaPng(200, 20, (x, y, w, h) => {
    const outer = x === 0 || y === 0 || x === w - 1 || y === h - 1;
    const innerEdge = x === 1 || y === 1 || x === w - 2 || y === h - 2;
    const sheen = Math.round((1 - y / h) * 14);
    if (disabled) {
      if (outer) return [42, 50, 66, 175];
      return [11, 15, 23, 165];
    }
    if (highlighted) {
      if (outer) return [primary[0], primary[1], primary[2], 255];
      if (innerEdge) return [primary[0], primary[1], primary[2], 130];
      return [18 + sheen, 30 + sheen, 46 + sheen, 235];
    }
    if (outer) return [64, 82, 108, 220];
    if (innerEdge) return [255, 255, 255, 24];
    return [9 + Math.floor(sheen * 0.5), 13 + Math.floor(sheen * 0.6), 22 + sheen, 222];
  });
}

function createDarkHotbarPng(primary) {
  return encodeRgbaPng(182, 22, (x, y, w, h) => {
    const outer = x === 0 || y === 0 || x === w - 1 || y === h - 1;
    const slotDivider = x > 0 && x < w - 1 && x % 20 === 0;
    if (outer) return [primary[0], primary[1], primary[2], 150];
    if (slotDivider) return [255, 255, 255, 28];
    return [8, 12, 20, 195];
  });
}

function createHotbarSelectionPng(primary, accent) {
  return encodeRgbaPng(24, 24, (x, y, w, h) => {
    const outer = x <= 1 || y <= 1 || x >= w - 2 || y >= h - 2;
    if (outer) return [accent[0], accent[1], accent[2], 255];
    if (x === 2 || y === 2 || x === w - 3 || y === h - 3) return [primary[0], primary[1], primary[2], 160];
    return [0, 0, 0, 0];
  });
}

const PIXEL_FONT_5X7 = {
  M: ['10001', '11011', '10101', '10001', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000']
};

function createEditionBannerPng(accent) {
  const text = 'MINIA CLIENT';
  const charScale = 5;
  const charAdvance = 6 * charScale;
  const totalWidth = text.length * charAdvance - charScale;
  const startX = Math.floor((512 - totalWidth) / 2);
  const startY = Math.floor((64 - 7 * charScale) / 2);

  return encodeRgbaPng(512, 64, (x, y) => {
    const rx = x - startX;
    const ry = y - startY;
    if (rx < 0 || ry < 0 || ry >= 7 * charScale) return [0, 0, 0, 0];
    const chIdx = Math.floor(rx / charAdvance);
    const localX = Math.floor((rx % charAdvance) / charScale);
    const localY = Math.floor(ry / charScale);
    if (chIdx >= text.length || localX >= 5) return [0, 0, 0, 0];
    const glyph = PIXEL_FONT_5X7[text[chIdx]];
    if (!glyph || glyph[localY][localX] !== '1') return [0, 0, 0, 0];
    return chIdx < 5 ? accent : [241, 245, 249, 255];
  });
}

function createMiniaSplashPng(primary, accent) {
  const text = 'MINIA CLIENT';
  const charScale = 6;
  const charAdvance = 6 * charScale;
  const totalWidth = text.length * charAdvance - charScale;
  const startX = Math.floor((512 - totalWidth) / 2);
  const startY = 216;
  const barY = startY + 7 * charScale + 18;

  return encodeRgbaPng(512, 512, (x, y) => {
    // Accent underline bar under MINIA CLIENT splash logo
    if (y >= barY && y < barY + 6 && x >= startX && x < startX + totalWidth) {
      return x < startX + Math.floor(totalWidth * 0.45) ? primary : accent;
    }
    const rx = x - startX;
    const ry = y - startY;
    if (rx < 0 || ry < 0 || ry >= 7 * charScale) return [0, 0, 0, 0];
    const chIdx = Math.floor(rx / charAdvance);
    const localX = Math.floor((rx % charAdvance) / charScale);
    const localY = Math.floor(ry / charScale);
    if (chIdx >= text.length || localX >= 5) return [0, 0, 0, 0];
    const glyph = PIXEL_FONT_5X7[text[chIdx]];
    if (!glyph || glyph[localY][localX] !== '1') return [0, 0, 0, 0];
    return chIdx < 5 ? accent : [248, 250, 252, 255];
  });
}

function createDarkPanoramaPng(primary, accent, faceIdx) {
  const size = 256;
  return encodeRgbaPng(size, size, (x, y) => {
    // face 4 = top sky zenith, face 5 = bottom floor, faces 0..3 = seamless horizon sides
    if (faceIdx === 5) {
      return [5, 8, 15, 255];
    }
    if (faceIdx === 4) {
      const dist = Math.hypot(x - 128, y - 128) / 180;
      const aurora = Math.max(0, 1 - dist);
      return [
        Math.round(5 + primary[0] * aurora * 0.14),
        Math.round(9 + primary[1] * aurora * 0.18),
        Math.round(18 + primary[2] * aurora * 0.2),
        255
      ];
    }

    const u = (x / size) * Math.PI * 2 + faceIdx * (Math.PI * 0.5);
    const v = y / size;

    // Stepped voxel mountain silhouette along the lower horizon
    const ridgeHeight =
      0.68 -
      Math.floor((Math.sin(u * 2.0) * 0.09 + Math.cos(u * 3.0 + 1.1) * 0.05) * 24) / 24;
    const farRidge =
      0.56 -
      Math.floor((Math.cos(u * 1.0 + 0.4) * 0.07 + Math.sin(u * 4.0) * 0.03) * 20) / 20;

    if (v >= ridgeHeight) {
      // Near dark mountain silhouette with faint edge rim
      const isEdge = v < ridgeHeight + 0.012;
      return isEdge
        ? [Math.round(primary[0] * 0.3), Math.round(primary[1] * 0.35), Math.round(primary[2] * 0.38), 255]
        : [6, 9, 16, 255];
    }
    if (v >= farRidge) {
      return [11, 17, 29, 255];
    }

    // Smooth atmospheric twilight sky with subtle aurora wave (no ugly repeating dots!)
    const horizonGlow = Math.exp(-Math.pow((v - 0.52) * 3.8, 2));
    const auroraRibbon = Math.exp(-Math.pow((v - (0.3 + Math.sin(u * 2.0) * 0.06)) * 8.5, 2));
    const r = Math.min(255, Math.round(5 + horizonGlow * primary[0] * 0.22 + auroraRibbon * accent[0] * 0.2));
    const g = Math.min(255, Math.round(8 + horizonGlow * primary[1] * 0.26 + auroraRibbon * accent[1] * 0.26));
    const b = Math.min(255, Math.round(16 + horizonGlow * primary[2] * 0.3 + auroraRibbon * accent[2] * 0.24));
    return [r, g, b, 255];
  });
}

function installMiniaPvpPack(instanceDir, variantId = 'minia-pvp-emerald', enableNow = true) {
  const variant = PVP_PACK_VARIANTS[variantId] || PVP_PACK_VARIANTS['minia-pvp-emerald'];
  const rpDir = path.join(instanceDir, 'resourcepacks');
  fs.mkdirSync(rpDir, { recursive: true });
  const zipPath = path.join(rpDir, variant.filename);

  const zip = new AdmZip();
  const mcmeta = {
    pack: {
      pack_format: 34,
      supported_formats: { min_inclusive: 15, max_inclusive: 64 },
      description: `§a§l${variant.name} §7— Clean PvP • Low Fire • Outlined Ores`
    }
  };

  zip.addFile('pack.mcmeta', Buffer.from(JSON.stringify(mcmeta, null, 2), 'utf8'));
  zip.addFile('pack.png', createPackIconPng(variant.primary, variant.accent));

  // Low Fire & Soul Fire
  const lowFire = createLowFirePng(variant.primary, variant.accent);
  zip.addFile('assets/minecraft/textures/block/fire_0.png', lowFire);
  zip.addFile('assets/minecraft/textures/block/fire_1.png', lowFire);
  zip.addFile('assets/minecraft/textures/block/soul_fire_0.png', createLowFirePng(variant.blade, variant.accent));
  zip.addFile('assets/minecraft/textures/block/soul_fire_1.png', createLowFirePng(variant.blade, variant.accent));

  // Clear Borderless Glass
  zip.addFile('assets/minecraft/textures/block/glass.png', createClearGlassPng(variant.accent));

  // Outlined Ores
  zip.addFile('assets/minecraft/textures/block/diamond_ore.png', createOutlinedOrePng([56, 224, 240, 255]));
  zip.addFile('assets/minecraft/textures/block/deepslate_diamond_ore.png', createOutlinedOrePng([56, 224, 240, 255]));
  zip.addFile('assets/minecraft/textures/block/gold_ore.png', createOutlinedOrePng([250, 204, 21, 255]));
  zip.addFile('assets/minecraft/textures/block/iron_ore.png', createOutlinedOrePng([226, 200, 175, 255]));
  zip.addFile('assets/minecraft/textures/block/emerald_ore.png', createOutlinedOrePng([34, 197, 94, 255]));

  // Short Clean PvP Swords
  zip.addFile('assets/minecraft/textures/item/diamond_sword.png', createShortSwordPng(variant.blade, variant.primary));
  zip.addFile('assets/minecraft/textures/item/netherite_sword.png', createShortSwordPng([95, 88, 106, 255], variant.primary));
  zip.addFile('assets/minecraft/textures/item/iron_sword.png', createShortSwordPng([226, 232, 240, 255], variant.primary));

  // Dark Translucent Feather/Dawn-Style Menu Buttons + Nine-Slice Metadata
  const buttonMcmeta = JSON.stringify(
    { gui: { scaling: { type: 'nine_slice', width: 200, height: 20, border: 3 } } },
    null,
    4
  );
  zip.addFile('assets/minecraft/textures/gui/sprites/widget/button.png', createDarkUiButtonPng(variant.primary, false, false));
  zip.addFile('assets/minecraft/textures/gui/sprites/widget/button.png.mcmeta', Buffer.from(buttonMcmeta, 'utf8'));
  zip.addFile('assets/minecraft/textures/gui/sprites/widget/button_highlighted.png', createDarkUiButtonPng(variant.accent, true, false));
  zip.addFile('assets/minecraft/textures/gui/sprites/widget/button_highlighted.png.mcmeta', Buffer.from(buttonMcmeta, 'utf8'));
  zip.addFile('assets/minecraft/textures/gui/sprites/widget/button_disabled.png', createDarkUiButtonPng(variant.primary, false, true));
  zip.addFile('assets/minecraft/textures/gui/sprites/widget/button_disabled.png.mcmeta', Buffer.from(buttonMcmeta, 'utf8'));

  // Dark PvP Hotbar + Glowing Selection + Custom MINIA Client Edition Banner + MINIA Splash + Dark Twilight Panorama + Splashes
  zip.addFile('assets/minecraft/textures/gui/sprites/hud/hotbar.png', createDarkHotbarPng(variant.primary));
  zip.addFile('assets/minecraft/textures/gui/sprites/hud/hotbar_selection.png', createHotbarSelectionPng(variant.primary, variant.accent));
  zip.addFile('assets/minecraft/textures/gui/title/edition.png', createEditionBannerPng(variant.accent));
  zip.addFile('assets/minecraft/textures/gui/title/mojangstudios.png', createMiniaSplashPng(variant.primary, variant.accent));
  zip.addFile(
    'assets/minecraft/texts/splashes.txt',
    Buffer.from(
      [
        'MINIA Client • High FPS!',
        'play.minemc.sbs',
        'Low Fire • Clean PvP!',
        'Java + Rust Powered!'
      ].join('\n'),
      'utf8'
    )
  );
  for (let p = 0; p < 6; p++) {
    zip.addFile(`assets/minecraft/textures/gui/title/background/panorama_${p}.png`, createDarkPanoramaPng(variant.primary, variant.accent, p));
  }

  // Remove obstructive pumpkin blur & add crisp 1px PvP crosshair
  zip.addFile('assets/minecraft/textures/misc/pumpkinblur.png', encodeRgbaPng(16, 16, () => [0, 0, 0, 0]));
  zip.addFile(
    'assets/minecraft/textures/gui/sprites/hud/crosshair.png',
    encodeRgbaPng(15, 15, (x, y) => {
      const center = x === 7 && y === 7;
      const horiz = y === 7 && x >= 3 && x <= 11 && Math.abs(x - 7) >= 2;
      const vert = x === 7 && y >= 3 && y <= 11 && Math.abs(y - 7) >= 2;
      if (center || horiz || vert) return [255, 255, 255, 235];
      return [0, 0, 0, 0];
    })
  );

  zip.writeZip(zipPath);

  if (enableNow) {
    updateOptionsTxtResourcePack(instanceDir, variant.filename, true);
  }

  return {
    variant,
    filename: variant.filename,
    zipPath,
    enabled: enableNow
  };
}

function getPvpPackStatus(instanceDir) {
  const rpDir = path.join(instanceDir, 'resourcepacks');
  const installedVariants = Object.values(PVP_PACK_VARIANTS).map((v) => {
    const filePath = path.join(rpDir, v.filename);
    const installed = fs.existsSync(filePath);
    const enabled = installed && isPvpPackEnabledInOptions(instanceDir, v.filename);
    return {
      ...v,
      installed,
      enabled
    };
  });
  return {
    variants: installedVariants,
    anyInstalled: installedVariants.some((v) => v.installed),
    anyEnabled: installedVariants.some((v) => v.enabled)
  };
}

module.exports = {
  PVP_PACK_VARIANTS,
  installMiniaPvpPack,
  updateOptionsTxtResourcePack,
  getPvpPackStatus
};
