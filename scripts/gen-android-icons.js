const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

// Use the 512x512 icon from apps/cbt-app/src-tauri/icons/icon.png
const SRC = path.resolve(__dirname, "../apps/cbt-app/src-tauri/icons/icon.png");
const RES_DIR = path.resolve(__dirname, "../apps/cbt-app/src-tauri/gen/android/app/src/main/res");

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
  let pos = 8;
  const chunks = [];
  while (pos < buf.length) {
    const len  = readUint32(buf, pos); pos += 4;
    const type = buf.slice(pos, pos+4).toString("ascii"); pos += 4;
    const data = buf.slice(pos, pos+len); pos += len;
    pos += 4;
    chunks.push({ type, data });
  }
  const ihdr = chunks.find(c => c.type === "IHDR").data;
  const width  = readUint32(ihdr, 0);
  const height = readUint32(ihdr, 4);
  const bitDepth  = ihdr[8];
  if (bitDepth !== 8) throw new Error("Only 8-bit PNG supported");

  const idat = Buffer.concat(chunks.filter(c => c.type === "IDAT").map(c => c.data));
  const raw  = zlib.inflateSync(idat);

  const channels = 4;
  const stride = width * channels;
  const pixels = new Uint8Array(width * height * 4);
  let rawPos = 0;
  let prev = new Uint8Array(stride);

  for (let y = 0; y < height; y++) {
    const filter = raw[rawPos++];
    const row = new Uint8Array(stride);
    for (let x = 0; x < stride; x++) row[x] = raw[rawPos++];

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
      pixels[pi+1] = row[ri+1];
      pixels[pi+2] = row[ri+2];
      pixels[pi+3] = row[ri+3];
    }
  }
  return { width, height, pixels };
}

function encodePNG(pixels, width, height) {
  const magic = Buffer.from([137,80,78,71,13,10,26,10]);
  const ihdrData = Buffer.alloc(13);
  writeUint32(ihdrData, 0, width);
  writeUint32(ihdrData, 4, height);
  ihdrData[8] = 8; ihdrData[9] = 6;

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

  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 4)] = 0;
    for (let x = 0; x < width; x++) {
      const pi = (y * width + x) * 4;
      raw[y * (1 + width * 4) + 1 + x * 4 + 0] = pixels[pi];
      raw[y * (1 + width * 4) + 1 + x * 4 + 1] = pixels[pi+1];
      raw[y * (1 + width * 4) + 1 + x * 4 + 2] = pixels[pi+2];
      raw[y * (1 + width * 4) + 1 + x * 4 + 3] = pixels[pi+3];
    }
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([magic, chunk("IHDR", ihdrData), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

// Bilinear interpolation resize for ultra-crisp downsampling
function resizeBilinear(src, sw, sh, dw, dh) {
  const dst = new Uint8Array(dw * dh * 4);
  const xRatio = (sw - 1) / Math.max(dw - 1, 1);
  const yRatio = (sh - 1) / Math.max(dh - 1, 1);

  for (let y = 0; y < dh; y++) {
    const srcY = y * yRatio;
    const yFloor = Math.floor(srcY);
    const yCeil = Math.min(yFloor + 1, sh - 1);
    const yWeight = srcY - yFloor;

    for (let x = 0; x < dw; x++) {
      const srcX = x * xRatio;
      const xFloor = Math.floor(srcX);
      const xCeil = Math.min(xFloor + 1, sw - 1);
      const xWeight = srcX - xFloor;

      const p00 = (yFloor * sw + xFloor) * 4;
      const p10 = (yFloor * sw + xCeil) * 4;
      const p01 = (yCeil * sw + xFloor) * 4;
      const p11 = (yCeil * sw + xCeil) * 4;

      const di = (y * dw + x) * 4;

      for (let c = 0; c < 4; c++) {
        const top = src[p00 + c] * (1 - xWeight) + src[p10 + c] * xWeight;
        const bottom = src[p01 + c] * (1 - xWeight) + src[p11 + c] * xWeight;
        dst[di + c] = Math.round(top * (1 - yWeight) + bottom * yWeight);
      }
    }
  }
  return dst;
}

// Center logo in a canvas of given size (with padding, e.g. for adaptive foreground)
function createAdaptiveForeground(srcPixels, sw, sh, canvasSize, contentSize) {
  const scaled = resizeBilinear(srcPixels, sw, sh, contentSize, contentSize);
  const out = new Uint8Array(canvasSize * canvasSize * 4); // transparent
  const offset = Math.floor((canvasSize - contentSize) / 2);

  for (let y = 0; y < contentSize; y++) {
    for (let x = 0; x < contentSize; x++) {
      const si = (y * contentSize + x) * 4;
      const di = ((y + offset) * canvasSize + (x + offset)) * 4;
      out[di]     = scaled[si];
      out[di + 1] = scaled[si + 1];
      out[di + 2] = scaled[si + 2];
      out[di + 3] = scaled[si + 3];
    }
  }
  return out;
}

// Circular clipped icon on a clean white circular badge
function createRoundIcon(srcPixels, sw, sh, size) {
  const scaled = resizeBilinear(srcPixels, sw, sh, size, size);
  const out = new Uint8Array(size * size * 4);
  const r = size / 2;
  const rSq = r * r;

  for (let y = 0; y < size; y++) {
    const dy = y - r + 0.5;
    for (let x = 0; x < size; x++) {
      const dx = x - r + 0.5;
      const distSq = dx * dx + dy * dy;
      const di = (y * size + x) * 4;

      if (distSq <= rSq) {
        // Inside circle: white background + composite logo
        const si = (y * size + x) * 4;
        const alpha = scaled[si + 3] / 255;
        // White bg (255, 255, 255)
        out[di]     = Math.round(scaled[si] * alpha + 255 * (1 - alpha));
        out[di + 1] = Math.round(scaled[si + 1] * alpha + 255 * (1 - alpha));
        out[di + 2] = Math.round(scaled[si + 2] * alpha + 255 * (1 - alpha));
        out[di + 3] = 255;
      } else {
        // Outside circle: transparent
        out[di] = out[di+1] = out[di+2] = out[di+3] = 0;
      }
    }
  }
  return out;
}

// Square launcher icon on white background (rounded rect safe)
function createSquareIcon(srcPixels, sw, sh, size) {
  const scaled = resizeBilinear(srcPixels, sw, sh, size, size);
  const out = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const si = i * 4;
    const alpha = scaled[si + 3] / 255;
    out[si]     = Math.round(scaled[si] * alpha + 255 * (1 - alpha));
    out[si + 1] = Math.round(scaled[si + 1] * alpha + 255 * (1 - alpha));
    out[si + 2] = Math.round(scaled[si + 2] * alpha + 255 * (1 - alpha));
    out[si + 3] = 255;
  }
  return out;
}

console.log("Reading source icon from:", SRC);
const srcBuf = fs.readFileSync(SRC);
const { width, height, pixels } = parsePNG(srcBuf);
console.log(`Source icon dimensions: ${width}x${height}`);

const DENSITIES = [
  { dir: "mipmap-mdpi",    launcherSize: 48,  fgCanvas: 108, fgContent: 72 },
  { dir: "mipmap-hdpi",    launcherSize: 72,  fgCanvas: 162, fgContent: 108 },
  { dir: "mipmap-xhdpi",   launcherSize: 96,  fgCanvas: 216, fgContent: 144 },
  { dir: "mipmap-xxhdpi",  launcherSize: 144, fgCanvas: 324, fgContent: 216 },
  { dir: "mipmap-xxxhdpi", launcherSize: 192, fgCanvas: 432, fgContent: 288 },
];

for (const d of DENSITIES) {
  const targetDir = path.join(RES_DIR, d.dir);
  fs.mkdirSync(targetDir, { recursive: true });

  // 1. ic_launcher.png (legacy launcher)
  const launcherPx = createSquareIcon(pixels, width, height, d.launcherSize);
  fs.writeFileSync(path.join(targetDir, "ic_launcher.png"), encodePNG(launcherPx, d.launcherSize, d.launcherSize));

  // 2. ic_launcher_round.png (round icon)
  const roundPx = createRoundIcon(pixels, width, height, d.launcherSize);
  fs.writeFileSync(path.join(targetDir, "ic_launcher_round.png"), encodePNG(roundPx, d.launcherSize, d.launcherSize));

  // 3. ic_launcher_foreground.png (adaptive icon foreground)
  const fgPx = createAdaptiveForeground(pixels, width, height, d.fgCanvas, d.fgContent);
  fs.writeFileSync(path.join(targetDir, "ic_launcher_foreground.png"), encodePNG(fgPx, d.fgCanvas, d.fgCanvas));

  console.log(`✓ Generated ${d.dir} (launcher: ${d.launcherSize}x${d.launcherSize}, fg: ${d.fgCanvas}x${d.fgCanvas})`);
}

// 4. Create mipmap-anydpi-v26 adaptive icon XMLs
const anydpiDir = path.join(RES_DIR, "mipmap-anydpi-v26");
fs.mkdirSync(anydpiDir, { recursive: true });

const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/white"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`;

fs.writeFileSync(path.join(anydpiDir, "ic_launcher.xml"), adaptiveXml);
fs.writeFileSync(path.join(anydpiDir, "ic_launcher_round.xml"), adaptiveXml);
console.log("✓ Created mipmap-anydpi-v26/ic_launcher.xml and ic_launcher_round.xml");

// 5. Remove or replace drawable-v24/ic_launcher_foreground.xml so vector robot does not override PNG
const robotVector = path.join(RES_DIR, "drawable-v24/ic_launcher_foreground.xml");
if (fs.existsSync(robotVector)) {
  fs.unlinkSync(robotVector);
  console.log("✓ Removed old android robot vector (drawable-v24/ic_launcher_foreground.xml)");
}

console.log("\nAll Android icons generated successfully using schmgt logo!");
