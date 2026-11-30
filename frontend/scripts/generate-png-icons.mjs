import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// CRC-32 table implementation
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c;
}

function calculateCrc(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);

  const crcInput = Buffer.concat([typeBuf, data]);
  const crc = calculateCrc(crcInput);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc, 0);

  return Buffer.concat([lenBuf, crcInput, crcBuf]);
}

function generatePng(width, height, renderPixel) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  // IHDR
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8; // 8 bits per channel
  ihdrData[9] = 6; // RGBA
  ihdrData[10] = 0; // deflate
  ihdrData[11] = 0; // standard filter
  ihdrData[12] = 0; // non-interlaced
  const ihdrChunk = createChunk('IHDR', ihdrData);

  // Scanlines with filter byte 0 at start of each line
  const rawData = Buffer.alloc((width * 4 + 1) * height);
  let offset = 0;

  for (let y = 0; y < height; y++) {
    rawData[offset++] = 0; // filter byte
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = renderPixel(x, y, width, height);
      rawData[offset++] = Math.max(0, Math.min(255, Math.round(r)));
      rawData[offset++] = Math.max(0, Math.min(255, Math.round(g)));
      rawData[offset++] = Math.max(0, Math.min(255, Math.round(b)));
      rawData[offset++] = Math.max(0, Math.min(255, Math.round(a)));
    }
  }

  const compressed = zlib.deflateSync(rawData, { level: 9 });
  const idatChunk = createChunk('IDAT', compressed);
  const iendChunk = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([sig, ihdrChunk, idatChunk, iendChunk]);
}

// Distance helper
function dist(x1, y1, x2, y2) {
  return Math.sqrt((x1 - x2) ** 2 + (y1 - y2) ** 2);
}

// Check inside rounded rect
function inRoundedRect(x, y, rx, ry, rw, rh, rad) {
  if (x < rx || x > rx + rw || y < ry || y > ry + rh) return false;
  if (x >= rx + rad && x <= rx + rw - rad) return true;
  if (y >= ry + rad && y <= ry + rh - rad) return true;
  if (x < rx + rad && y < ry + rad) return dist(x, y, rx + rad, ry + rad) <= rad;
  if (x > rx + rw - rad && y < ry + rad) return dist(x, y, rx + rw - rad, ry + rad) <= rad;
  if (x < rx + rad && y > ry + rh - rad) return dist(x, y, rx + rad, ry + rh - rad) <= rad;
  if (x > rx + rw - rad && y > ry + rh - rad) return dist(x, y, rx + rw - rad, ry + rh - rad) <= rad;
  return false;
}

// Check inside shield shape normalized to [0,1]
function inShield(nx, ny) {
  if (ny < 0.18 || ny > 0.88) return false;
  const cx = 0.5;
  const dx = Math.abs(nx - cx);
  let maxW;
  if (ny < 0.45) {
    maxW = 0.36;
  } else {
    // Taper to point at (0.5, 0.88)
    const factor = (0.88 - ny) / 0.43;
    maxW = 0.36 * Math.sqrt(Math.max(0, factor));
  }
  return dx <= maxW;
}

// Admin pixel renderer (Indigo / Violet / Gold Authority)
function renderAdmin(x, y, w, h) {
  const nx = x / w;
  const ny = y / h;
  const pad = 0.04;
  const rad = 0.18;

  if (!inRoundedRect(nx, ny, pad, pad, 1 - 2 * pad, 1 - 2 * pad, rad)) {
    return [0, 0, 0, 0];
  }

  // Base Dark Indigo Gradient
  let r = 11 + ny * 20;
  let g = 15 + ny * 15;
  let b = 35 + ny * 45;
  let a = 255;

  // Outer border highlight
  const cx = 0.5, cy = 0.5;
  const dCenter = dist(nx, ny, cx, cy);

  // Outer Hexagon ring
  if (Math.abs(dCenter - 0.42) < 0.012) {
    return [99, 102, 241, 240];
  }

  // Shield
  if (inShield(nx, ny)) {
    // Shield fill
    const shieldDepth = (ny - 0.18) / 0.7;
    r = 79 - shieldDepth * 30;
    g = 70 + shieldDepth * 20;
    b = 229 - shieldDepth * 40;

    // Inner shield core
    if (inShield(nx, ny + 0.03) && ny > 0.24 && ny < 0.82 && Math.abs(nx - 0.5) < 0.28) {
      r = 15;
      g = 23;
      b = 42;
    }

    // Authority Star in Center
    const dStar = dist(nx, ny, 0.5, 0.48);
    if (dStar < 0.08) {
      return [255, 255, 255, 255];
    }

    // Admin Nodes
    if (dist(nx, ny, 0.5, 0.68) < 0.035) return [56, 189, 248, 255];
    if (dist(nx, ny, 0.4, 0.62) < 0.025) return [129, 140, 248, 255];
    if (dist(nx, ny, 0.6, 0.62) < 0.025) return [129, 140, 248, 255];

    // Gold Crown Bar
    if (ny >= 0.32 && ny <= 0.36 && Math.abs(nx - 0.5) <= 0.20) {
      return [251, 191, 36, 255];
    }
  }

  return [r, g, b, a];
}

// Security pixel renderer (Tactical Red / Amber / Radar)
function renderSecurity(x, y, w, h) {
  const nx = x / w;
  const ny = y / h;
  const pad = 0.04;
  const rad = 0.18;

  if (!inRoundedRect(nx, ny, pad, pad, 1 - 2 * pad, 1 - 2 * pad, rad)) {
    return [0, 0, 0, 0];
  }

  // Deep Crimson / Charcoal Gradient
  let r = 24 + ny * 25;
  let g = 4 + ny * 6;
  let b = 4 + ny * 6;
  let a = 255;

  const cx = 0.5, cy = 0.5;
  const dCenter = dist(nx, ny, cx, cy);

  // Radar rings
  if (Math.abs(dCenter - 0.38) < 0.008) return [239, 68, 68, 160];
  if (Math.abs(dCenter - 0.28) < 0.008) return [245, 158, 11, 180];
  if (Math.abs(dCenter - 0.18) < 0.006) return [239, 68, 68, 200];

  // Shield
  if (inShield(nx, ny)) {
    const shieldDepth = (ny - 0.18) / 0.7;
    r = 220 - shieldDepth * 60;
    g = 38 - shieldDepth * 15;
    b = 38 - shieldDepth * 15;

    // Dark core
    if (inShield(nx, ny + 0.03) && ny > 0.24 && ny < 0.82 && Math.abs(nx - 0.5) < 0.28) {
      r = 30;
      g = 8;
      b = 8;
    }

    // Emergency Flashing Beacon
    const dBeacon = dist(nx, ny, 0.5, 0.44);
    if (dBeacon < 0.09) {
      return [245, 158, 11, 255]; // Amber strobe
    }

    // Center Lightning Pulse
    if (ny >= 0.40 && ny <= 0.68) {
      const boltX = 0.5 + (ny - 0.54) * 0.25;
      if (Math.abs(nx - boltX) < 0.04) {
        return [254, 240, 138, 255]; // Yellow lightning
      }
    }
  }

  return [r, g, b, a];
}

// Student pixel renderer (Emerald / Teal / Lifesaver SOS)
function renderStudent(x, y, w, h) {
  const nx = x / w;
  const ny = y / h;
  const pad = 0.04;
  const rad = 0.18;

  if (!inRoundedRect(nx, ny, pad, pad, 1 - 2 * pad, 1 - 2 * pad, rad)) {
    return [0, 0, 0, 0];
  }

  // Deep Emerald Teal Gradient
  let r = 2 + ny * 6;
  let g = 35 + ny * 35;
  let b = 28 + ny * 25;
  let a = 255;

  const cx = 0.5, cy = 0.5;
  const dCenter = dist(nx, ny, cx, cy);

  // Compass ring
  if (Math.abs(dCenter - 0.38) < 0.008) return [16, 185, 129, 180];
  if (Math.abs(dCenter - 0.28) < 0.008) return [56, 189, 248, 180];

  // Shield
  if (inShield(nx, ny)) {
    const shieldDepth = (ny - 0.18) / 0.7;
    r = 16 - shieldDepth * 8;
    g = 185 - shieldDepth * 60;
    b = 129 - shieldDepth * 40;

    // Dark core
    if (inShield(nx, ny + 0.03) && ny > 0.24 && ny < 0.82 && Math.abs(nx - 0.5) < 0.28) {
      r = 4;
      g = 36;
      b = 30;
    }

    // Lifesaver Ring
    const dRing = dist(nx, ny, 0.5, 0.48);
    if (Math.abs(dRing - 0.12) < 0.025) {
      return [56, 189, 248, 255]; // Cyan ring
    }

    // Red Emergency Button in Center
    if (dRing < 0.08) {
      return [239, 68, 68, 255]; // Urgent Red SOS button
    }
  }

  return [r, g, b, a];
}

// Master Unified pixel renderer
function renderMaster(x, y, w, h) {
  const nx = x / w;
  const ny = y / h;
  const pad = 0.04;
  const rad = 0.18;

  if (!inRoundedRect(nx, ny, pad, pad, 1 - 2 * pad, 1 - 2 * pad, rad)) {
    return [0, 0, 0, 0];
  }

  let r = 15 + ny * 15;
  let g = 23 + ny * 20;
  let b = 42 + ny * 35;
  let a = 255;

  if (inShield(nx, ny)) {
    r = 79;
    g = 70;
    b = 229;

    if (inShield(nx, ny + 0.03) && ny > 0.24 && ny < 0.82 && Math.abs(nx - 0.5) < 0.28) {
      r = 15;
      g = 23;
      b = 42;
    }

    // Red beacon
    if (dist(nx, ny, 0.5, 0.46) < 0.09) {
      return [239, 68, 68, 255];
    }
    // Star
    if (dist(nx, ny, 0.5, 0.46) < 0.04) {
      return [255, 255, 255, 255];
    }
  }

  return [r, g, b, a];
}

const outDir = path.resolve('public', 'icons');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

const iconConfigs = [
  { name: 'admin-icon', renderer: renderAdmin },
  { name: 'security-icon', renderer: renderSecurity },
  { name: 'student-icon', renderer: renderStudent },
  { name: 'icon', renderer: renderMaster },
];

console.log('Generating high-resolution PWA icons (180x180, 192x192, 512x512)...');

for (const icon of iconConfigs) {
  // 180x180 Apple Touch Icon
  const buf180 = generatePng(180, 180, icon.renderer);
  const appleName = icon.name === 'icon' ? 'apple-touch-icon' : `${icon.name.replace('-icon', '')}-apple-touch-icon`;
  const p180 = path.join(outDir, `${appleName}-180.png`);
  fs.writeFileSync(p180, buf180);
  console.log(`✓ Created ${p180} (${buf180.length} bytes)`);

  if (icon.name === 'icon') {
    fs.writeFileSync(path.resolve('public', 'apple-touch-icon.png'), buf180);
  }

  // 192x192 Standard
  const buf192 = generatePng(192, 192, icon.renderer);
  const p192 = path.join(outDir, `${icon.name}-192.png`);
  fs.writeFileSync(p192, buf192);
  console.log(`✓ Created ${p192} (${buf192.length} bytes)`);

  // 512x512 Standard
  const buf512 = generatePng(512, 512, icon.renderer);
  const p512 = path.join(outDir, `${icon.name}-512.png`);
  fs.writeFileSync(p512, buf512);
  console.log(`✓ Created ${p512} (${buf512.length} bytes)`);

  // Maskable 512x512
  const pMaskable = path.join(outDir, `${icon.name}-maskable.png`);
  fs.writeFileSync(pMaskable, buf512);
  console.log(`✓ Created ${pMaskable} (${buf512.length} bytes)`);
}

console.log('All custom PWA icons generated successfully!');
