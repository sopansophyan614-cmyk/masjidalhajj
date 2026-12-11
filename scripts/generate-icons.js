/**
 * Generator ikon PNG murni menggunakan Node.js (zlib + CRC32) tanpa library eksternal.
 * Menghasilkan ikon PWA bergaya iOS untuk Masjid Al-Hajj (hijau zamrud #0B7A5C, kubah & bulan sabit emas/putih).
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// Tabel CRC32 standar PNG
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const crc = crc32(Buffer.concat([typeBuf, data]));
  crcBuf.writeUInt32BE(crc, 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  // Tambahkan 1 byte filter (0 = None) di awal setiap baris piksel
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function blendPixel(buf, idx, r, g, b, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  const inv = 1 - a;
  buf[idx] = Math.round(buf[idx] * inv + r * a);
  buf[idx + 1] = Math.round(buf[idx + 1] * inv + g * a);
  buf[idx + 2] = Math.round(buf[idx + 2] * inv + b * a);
  buf[idx + 3] = 255;
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const t = (x * 0.35 + y * 0.65) / size;

      // Gradien hijau zamrud khas Masjid Al-Hajj (#0E9F76 -> #075E46)
      const bgR = Math.round(14 * (1 - t) + 7 * t);
      const bgG = Math.round(159 * (1 - t) + 94 * t);
      const bgB = Math.round(118 * (1 - t) + 70 * t);

      rgba[idx] = bgR;
      rgba[idx + 1] = bgG;
      rgba[idx + 2] = bgB;
      rgba[idx + 3] = 255;

      // Koordinat ternormalisasi [-1, 1]
      const nx = (x - cx) / (size * 0.5);
      const ny = (y - cy) / (size * 0.5);

      // Lingkaran cahaya lembut di tengah
      const distCenter = Math.hypot(nx, ny);
      if (distCenter < 0.72) {
        const glow = (1 - distCenter / 0.72) * 0.12;
        blendPixel(rgba, idx, 255, 255, 255, glow);
      }

      // Kubah masjid (putih bersih)
      const domeDist = Math.hypot(nx, (ny - 0.04) / 0.92);
      const inDome = domeDist <= 0.44 && ny <= 0.16;
      const inBase = Math.abs(nx) <= 0.44 && ny >= 0.14 && ny <= 0.36;
      const inPillarLeft = Math.abs(nx + 0.54) <= 0.055 && ny >= -0.08 && ny <= 0.36;
      const inPillarRight = Math.abs(nx - 0.54) <= 0.055 && ny >= -0.08 && ny <= 0.36;
      const inFloor = Math.abs(nx) <= 0.64 && ny >= 0.36 && ny <= 0.43;

      if (inDome || inBase || inPillarLeft || inPillarRight || inFloor) {
        blendPixel(rgba, idx, 255, 255, 255, 0.96);
      }

      // Pintu lengkung di tengah masjid (hijau tua)
      const doorArch = Math.hypot(nx / 0.14, (ny - 0.22) / 0.15) <= 1 && ny <= 0.23;
      const doorBody = Math.abs(nx) <= 0.14 && ny >= 0.22 && ny <= 0.36;
      if (doorArch || doorBody) {
        blendPixel(rgba, idx, 8, 102, 76, 1);
      }

      // Bulan sabit emas di atas kubah (#FBBF24)
      const moonOuter = Math.hypot(nx, ny + 0.50);
      const moonInner = Math.hypot(nx - 0.065, ny + 0.52);
      if (moonOuter <= 0.145 && moonInner >= 0.115) {
        blendPixel(rgba, idx, 251, 191, 36, 1);
      }
    }
  }

  return encodePNG(size, size, rgba);
}

const outDir = path.join(__dirname, '..', 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

const targets = [
  { name: 'icon-192.png', size: 192 },
  { name: 'icon-512.png', size: 512 },
  { name: 'apple-touch-icon.png', size: 180 },
];

for (const target of targets) {
  const outPath = path.join(outDir, target.name);
  fs.writeFileSync(outPath, renderIcon(target.size));
  console.log(`Generated ${outPath} (${target.size}x${target.size})`);
}
