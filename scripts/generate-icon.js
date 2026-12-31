/**
 * Zero-dependency generator for Haptic's Optical Titanium app icon.
 * Outputs:
 *   - build/icon.png  (256x256 RGBA PNG)
 *   - build/icon.ico  (Windows multi-size PNG-in-ICO: 256, 128, 64, 48, 32, 16)
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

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

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

// Signed distance to rounded box centered at (0,0)
function sdRoundedBox(px, py, bx, by, r) {
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inn = Math.min(Math.max(qx, qy), 0);
  return out + inn - r;
}

function renderIconPng(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));

  // Scale coordinates to [-1, 1]
  const half = 0.88;
  const cornerR = 0.28;
  const pxScale = 2 / size;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter byte: None
    const ny = ((y + 0.5) / size) * 2 - 1;

    for (let x = 0; x < size; x++) {
      const nx = ((x + 0.5) / size) * 2 - 1;
      const d = sdRoundedBox(nx, ny, half, half, cornerR);

      // Antialiased mask for outer squircle
      const alpha = clamp01(0.5 - d / pxScale);
      if (alpha <= 0) continue;

      // Optical Titanium obsidian gradient background
      const gradT = clamp01((ny + 1) * 0.5);
      let r = 10 + gradT * 10;
      let g = 11 + gradT * 11;
      let b = 15 + gradT * 14;

      // Subtle prism atmospheric sheen near top-left and bottom-right
      const iceDist = Math.hypot(nx + 0.45, ny + 0.55);
      const iceGlow = Math.pow(clamp01(1 - iceDist / 1.15), 2.2) * 0.30;
      r += iceGlow * 147;
      g += iceGlow * 197;
      b += iceGlow * 253;

      const violetDist = Math.hypot(nx - 0.50, ny + 0.30);
      const violetGlow = Math.pow(clamp01(1 - violetDist / 1.1), 2.2) * 0.26;
      r += violetGlow * 196;
      g += violetGlow * 181;
      b += violetGlow * 253;

      // Crisp inner hairline border
      const borderBand =
        smoothstep(-pxScale * 1.4, -pxScale * 0.2, d) *
        (1 - smoothstep(-pxScale * 0.1, pxScale * 0.9, d));
      const topHighlight = clamp01(1 - (ny + 0.85) / 1.4);
      const borderMix = borderBand * (0.20 + topHighlight * 0.28);
      r = r * (1 - borderMix) + 235 * borderMix;
      g = g * (1 - borderMix) + 240 * borderMix;
      b = b * (1 - borderMix) + 255 * borderMix;

      // Geometric "H" mark (left bar, right bar, crisp crossbar)
      const hLeft = sdRoundedBox(nx + 0.31, ny, 0.115, 0.44, 0.035);
      const hRight = sdRoundedBox(nx - 0.31, ny, 0.115, 0.44, 0.035);
      const hBar = sdRoundedBox(nx, ny, 0.34, 0.095, 0.03);
      const hDist = Math.min(hLeft, hRight, hBar);
      const hMask = clamp01(0.5 - hDist / pxScale);

      if (hMask > 0) {
        // Metallic white -> ice-silver vertical gradient on H
        const ht = clamp01((ny + 0.44) / 0.88);
        const hr = 252 - ht * 32;
        const hg = 253 - ht * 24;
        const hb = 255 - ht * 6;
        r = r * (1 - hMask) + hr * hMask;
        g = g * (1 - hMask) + hg * hMask;
        b = b * (1 - hMask) + hb * hMask;
      }

      const idx = rowStart + 1 + x * 4;
      raw[idx] = Math.min(255, Math.max(0, Math.round(r)));
      raw[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
      raw[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      raw[idx + 3] = Math.min(255, Math.max(0, Math.round(alpha * 255)));
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const compressed = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function buildIcoFromPngs(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: ICO
  header.writeUInt16LE(entries.length, 4);

  const dirBuffers = [];
  let offset = 6 + entries.length * 16;
  for (const { size, png } of entries) {
    const dir = Buffer.alloc(16);
    dir[0] = size >= 256 ? 0 : size;
    dir[1] = size >= 256 ? 0 : size;
    dir[2] = 0;
    dir[3] = 0;
    dir.writeUInt16LE(1, 4); // planes
    dir.writeUInt16LE(32, 6); // bpp
    dir.writeUInt32LE(png.length, 8);
    dir.writeUInt32LE(offset, 12);
    dirBuffers.push(dir);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirBuffers, ...entries.map((e) => e.png)]);
}

const outDir = path.join(__dirname, '..', 'build');
fs.mkdirSync(outDir, { recursive: true });

const sizes = [256, 128, 64, 48, 32, 16];
const entries = sizes.map((size) => ({ size, png: renderIconPng(size) }));

fs.writeFileSync(path.join(outDir, 'icon.png'), entries[0].png);
fs.writeFileSync(path.join(outDir, 'icon.ico'), buildIcoFromPngs(entries));

console.log('Generated build/icon.png and build/icon.ico successfully.');
