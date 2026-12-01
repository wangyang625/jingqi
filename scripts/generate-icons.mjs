// 使用 Node 内置 zlib 生成合法的 PWA PNG 图标（无外部原生依赖）
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve('public/icons');
fs.mkdirSync(outDir, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function createPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const radius = size * 0.42;

  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // 滤波器类型 None
    for (let x = 0; x < size; x += 1) {
      const idx = rowStart + 1 + x * 4;
      const t = (x + y) / (size * 2);

      // 背景暖樱粉渐变
      let r = Math.round(247 + (201 - 247) * t);
      let g = Math.round(161 + (89 - 161) * t);
      let b = Math.round(179 + (117 - 179) * t);
      const a = 255;

      // 月牙图形判定：主圆减去偏移内圆
      const dx1 = x - cx * 0.94;
      const dy1 = y - cy;
      const inOuter = dx1 * dx1 + dy1 * dy1 <= radius * radius * 0.56;

      const dx2 = x - cx * 1.14;
      const dy2 = y - cy * 0.92;
      const inInner = dx2 * dx2 + dy2 * dy2 <= radius * radius * 0.42;

      // 小爱心点缀
      const hx = (x - cx * 1.16) / (size * 0.14);
      const hy = -(y - cy * 1.06) / (size * 0.14);
      const heartVal = Math.pow(hx * hx + hy * hy - 1, 3) - hx * hx * Math.pow(hy, 3);
      const inHeart = heartVal <= 0;

      if ((inOuter && !inInner) || inHeart) {
        r = 255;
        g = 247;
        b = 249;
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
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

  const compressed = zlib.deflateSync(raw, { level: 6 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

fs.writeFileSync(path.join(outDir, 'icon-192.png'), createPng(192));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), createPng(512));
console.log('Generated icon-192.png and icon-512.png successfully.');
