/**
 * Pad the MyEduPortal logo to a 1024x1024 square (centered, transparent bg)
 * then write it as icon-square.png for tauri icon generation.
 * 
 * Uses only built-in Node.js — no npm packages needed.
 * The PNG is manipulated at raw byte level using the pngjs-like approach.
 *
 * Actually — simplest possible approach: use the Jimp or sharp if available,
 * otherwise use the pure-JS png manipulation below.
 */

const fs   = require("fs");
const path = require("path");
const zlib = require("zlib");

const SRC  = path.resolve("C:/Users/user/myportal/apps/web/public/Myeduportal-logo.png");
const DEST = path.resolve("C:/Users/user/myportal/apps/cbt-app/src-tauri/icons/icon-square.png");

// ---------- minimal PNG reader/writer ----------

function readUint32(buf, offset) {
  return ((buf[offset] << 24) | (buf[offset+1] << 16) | (buf[offset+2] << 8) | buf[offset+3]) >>> 0;
}
function writeUint32(buf, offset, v) {
  buf[offset]   = (v >>> 24) & 0xff;
  buf[offset+1] = (v >>> 16) & 0xff;
  buf[offset+2] = (v >>> 8)  & 0xff;
  buf[offset+3] =  v         & 0xff;
}
function crc32(buf) {
  let c = 0xffffffff;
  const table = crc32.table || (crc32.table = (() => {
    const t = new Uint32Array(256);
    for (let i=0;i<256;i++){let n=i;for(let j=0;j<8;j++) n=n&1?0xedb88320^(n>>>1):n>>>1;t[i]=n;}
    return t;
  })());
  for (let i=0;i<buf.length;i++) c=table[(c^buf[i])&0xff]^(c>>>8);
  return (c^0xffffffff)>>>0;
}

function parsePNG(buf) {
  let pos = 8; // skip magic
  const chunks = [];
  while (pos < buf.length) {
    const len  = readUint32(buf, pos); pos += 4;
    const type = buf.slice(pos, pos+4).toString("ascii"); pos += 4;
    const data = buf.slice(pos, pos+len); pos += len;
    pos += 4; // crc
    chunks.push({ type, data });
  }
  const ihdr = chunks.find(c => c.type === "IHDR").data;
  const width  = readUint32(ihdr, 0);
  const height = readUint32(ihdr, 4);
  const bitDepth  = ihdr[8];
  const colorType = ihdr[9]; // 6 = RGBA
  if (bitDepth !== 8) throw new Error("Only 8-bit PNG supported");

  const idat = Buffer.concat(chunks.filter(c => c.type === "IDAT").map(c => c.data));
  const raw  = zlib.inflateSync(idat);

  // Parse filter bytes → RGBA pixel array
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 0 ? 1 : 4;
  const stride = width * channels;
  const pixels = new Uint8Array(width * height * 4);

  let rawPos = 0;
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[rawPos++];
    const row    = new Uint8Array(stride);
    for (let x = 0; x < stride; x++) row[x] = raw[rawPos++];

    // Reconstruct filter
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? row[x - channels] : 0;
      const up   = prev[x];
      const ul   = x >= channels ? prev[x - channels] : 0;
      if (filter === 0) {}
      else if (filter === 1) row[x] = (row[x] + left) & 0xff;
      else if (filter === 2) row[x] = (row[x] + up)   & 0xff;
      else if (filter === 3) row[x] = (row[x] + ((left + up) >> 1)) & 0xff;
      else if (filter === 4) {
        const p = left + up - ul;
        const pa = Math.abs(p - left), pb = Math.abs(p - up), pc = Math.abs(p - ul);
        row[x] = (row[x] + (pa <= pb && pa <= pc ? left : pb <= pc ? up : ul)) & 0xff;
      }
    }
    prev = row;

    for (let x = 0; x < width; x++) {
      const pi = (y * width + x) * 4;
      const ri = x * channels;
      pixels[pi]   = row[ri];
      pixels[pi+1] = channels > 1 ? row[ri+1] : row[ri];
      pixels[pi+2] = channels > 2 ? row[ri+2] : row[ri];
      pixels[pi+3] = channels === 4 ? row[ri+3] : 255;
    }
  }
  return { width, height, pixels };
}

function encodePNG(pixels, width, height) {
  const magic = Buffer.from([137,80,78,71,13,10,26,10]);

  // IHDR
  const ihdrData = Buffer.alloc(13);
  writeUint32(ihdrData, 0, width);
  writeUint32(ihdrData, 4, height);
  ihdrData[8] = 8; ihdrData[9] = 6; // RGBA

  function chunk(type, data) {
    const typeBuf = Buffer.from(type);
    const crcBuf  = Buffer.concat([typeBuf, data]);
    const out = Buffer.alloc(4 + 4 + data.length + 4);
    writeUint32(out, 0, data.length);
    typeBuf.copy(out, 4);
    data.copy(out, 8);
    writeUint32(out, 8 + data.length, crc32(crcBuf));
    return out;
  }

  // Build raw rows (filter 0)
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 4)] = 0; // filter None
    for (let x = 0; x < width; x++) {
      const pi = (y * width + x) * 4;
      raw[y * (1 + width * 4) + 1 + x * 4 + 0] = pixels[pi];
      raw[y * (1 + width * 4) + 1 + x * 4 + 1] = pixels[pi+1];
      raw[y * (1 + width * 4) + 1 + x * 4 + 2] = pixels[pi+2];
      raw[y * (1 + width * 4) + 1 + x * 4 + 3] = pixels[pi+3];
    }
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  const iend = Buffer.alloc(0);

  return Buffer.concat([magic, chunk("IHDR", ihdrData), chunk("IDAT", idat), chunk("IEND", iend)]);
}

// ---------- resize (nearest-neighbour) ----------
function resize(src, sw, sh, dw, dh) {
  const dst = new Uint8Array(dw * dh * 4);
  for (let y = 0; y < dh; y++) {
    const sy = Math.floor(y * sh / dh);
    for (let x = 0; x < dw; x++) {
      const sx = Math.floor(x * sw / dw);
      const di = (y * dw + x) * 4;
      const si = (sy * sw + sx) * 4;
      dst[di]   = src[si];
      dst[di+1] = src[si+1];
      dst[di+2] = src[si+2];
      dst[di+3] = src[si+3];
    }
  }
  return dst;
}

// ---------- pad to square ----------
function padToSquare(pixels, w, h) {
  const size = Math.max(w, h);
  const out  = new Uint8Array(size * size * 4); // transparent black
  const ox   = Math.floor((size - w) / 2);
  const oy   = Math.floor((size - h) / 2);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const si = (y * w + x) * 4;
      const di = ((oy + y) * size + (ox + x)) * 4;
      out[di]   = pixels[si];
      out[di+1] = pixels[si+1];
      out[di+2] = pixels[si+2];
      out[di+3] = pixels[si+3];
    }
  }
  return { pixels: out, size };
}

// ---------- main ----------
console.log("Reading source PNG:", SRC);
const srcBuf  = fs.readFileSync(SRC);
const { width, height, pixels } = parsePNG(srcBuf);
console.log(`Source dimensions: ${width}x${height}`);

const { pixels: squarePixels, size } = padToSquare(pixels, width, height);
console.log(`Padded to: ${size}x${size}`);

// Generate all sizes needed by Tauri
const sizes = [
  { name: "32x32.png",        w: 32,  h: 32  },
  { name: "128x128.png",      w: 128, h: 128 },
  { name: "128x128@2x.png",   w: 256, h: 256 },
  { name: "icon.png",         w: 512, h: 512 },
  // Windows Square logos
  { name: "Square30x30Logo.png",   w: 30,  h: 30  },
  { name: "Square44x44Logo.png",   w: 44,  h: 44  },
  { name: "Square71x71Logo.png",   w: 71,  h: 71  },
  { name: "Square89x89Logo.png",   w: 89,  h: 89  },
  { name: "Square107x107Logo.png", w: 107, h: 107 },
  { name: "Square142x142Logo.png", w: 142, h: 142 },
  { name: "Square150x150Logo.png", w: 150, h: 150 },
  { name: "Square284x284Logo.png", w: 284, h: 284 },
  { name: "Square310x310Logo.png", w: 310, h: 310 },
  { name: "StoreLogo.png",         w: 50,  h: 50  },
];

const outDir = path.resolve("C:/Users/user/myportal/apps/cbt-app/src-tauri/icons");
fs.mkdirSync(outDir, { recursive: true });

for (const { name, w, h } of sizes) {
  const resized = resize(squarePixels, size, size, w, h);
  const png = encodePNG(resized, w, h);
  const outPath = path.join(outDir, name);
  fs.writeFileSync(outPath, png);
  console.log(`  ✓ ${name} (${w}x${h})`);
}

// Also copy 512x512 source as icon-source to be used for .ico generation
const icon512 = resize(squarePixels, size, size, 512, 512);
fs.writeFileSync(path.join(outDir, "icon-512-src.png"), encodePNG(icon512, 512, 512));
console.log("\nAll PNG icons generated successfully!");
console.log("NOTE: icon.ico and icon.icns still use the existing files.");
console.log("      Run: tauri icon <path> to regenerate them when internet is available.");
