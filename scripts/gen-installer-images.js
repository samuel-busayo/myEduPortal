/**
 * Generates the two NSIS installer branding images:
 *   - installer-header.bmp  : 150x57  (top banner shown during install steps)
 *   - installer-sidebar.bmp : 164x314 (sidebar shown on welcome/finish pages)
 *
 * Both are BMP files (24-bit) as required by NSIS / Tauri.
 * No npm dependencies — uses only Node.js built-ins.
 */

const fs   = require("fs");
const path = require("path");
const zlib = require("zlib");

// ── PNG parser (same minimal impl) ──────────────────────────────────────────
function readU32BE(b,o){return((b[o]<<24)|(b[o+1]<<16)|(b[o+2]<<8)|b[o+3])>>>0;}
function crc32(buf){let c=0xffffffff;const t=crc32.t||(crc32.t=(()=>{const a=new Uint32Array(256);for(let i=0;i<256;i++){let n=i;for(let j=0;j<8;j++)n=n&1?0xedb88320^(n>>>1):n>>>1;a[i]=n;}return a;})());for(let i=0;i<buf.length;i++)c=t[(c^buf[i])&0xff]^(c>>>8);return(c^0xffffffff)>>>0;}

function parsePNG(buf) {
  let pos=8;const chunks=[];
  while(pos<buf.length){const len=readU32BE(buf,pos);pos+=4;const type=buf.slice(pos,pos+4).toString();pos+=4;const data=buf.slice(pos,pos+len);pos+=len+4;chunks.push({type,data});}
  const ih=chunks.find(c=>c.type==="IHDR").data;
  const W=readU32BE(ih,0),H=readU32BE(ih,4),ct=ih[9],ch=ct===6?4:ct===2?3:1,st=W*ch;
  const raw=zlib.inflateSync(Buffer.concat(chunks.filter(c=>c.type==="IDAT").map(c=>c.data)));
  const px=new Uint8Array(W*H*4);
  let rp=0,prev=new Uint8Array(st);
  for(let y=0;y<H;y++){
    const f=raw[rp++],row=new Uint8Array(st);
    for(let x=0;x<st;x++)row[x]=raw[rp++];
    for(let x=0;x<st;x++){const l=x>=ch?row[x-ch]:0,u=prev[x],ul=x>=ch?prev[x-ch]:0;
      if(f===1)row[x]=(row[x]+l)&0xff;else if(f===2)row[x]=(row[x]+u)&0xff;else if(f===3)row[x]=(row[x]+((l+u)>>1))&0xff;
      else if(f===4){const p=l+u-ul,pa=Math.abs(p-l),pb=Math.abs(p-u),pc=Math.abs(p-ul);row[x]=(row[x]+(pa<=pb&&pa<=pc?l:pb<=pc?u:ul))&0xff;}}
    prev=row;
    for(let x=0;x<W;x++){const pi=(y*W+x)*4,ri=x*ch;px[pi]=row[ri];px[pi+1]=ch>1?row[ri+1]:row[ri];px[pi+2]=ch>2?row[ri+2]:row[ri];px[pi+3]=ch===4?row[ri+3]:255;}
  }
  return {W,H,px};
}

function resize(src,sw,sh,dw,dh){
  const dst=new Uint8Array(dw*dh*4);
  for(let y=0;y<dh;y++){const sy=Math.floor(y*sh/dh);for(let x=0;x<dw;x++){const sx=Math.floor(x*sw/dw),di=(y*dw+x)*4,si=(sy*sw+sx)*4;dst[di]=src[si];dst[di+1]=src[si+1];dst[di+2]=src[si+2];dst[di+3]=src[si+3];}}
  return dst;
}

function padToSquare(px,w,h){
  const s=Math.max(w,h),out=new Uint8Array(s*s*4),ox=Math.floor((s-w)/2),oy=Math.floor((s-h)/2);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const si=(y*w+x)*4,di=((oy+y)*s+(ox+x))*4;out[di]=px[si];out[di+1]=px[si+1];out[di+2]=px[si+2];out[di+3]=px[si+3];}
  return{px:out,s};
}

// ── BMP encoder (24-bit, no alpha — NSIS requirement) ───────────────────────
function writeBMP(pixels, W, H, bgR, bgG, bgB) {
  // Row size must be padded to 4 bytes
  const rowBytes = W * 3;
  const padding  = (4 - (rowBytes % 4)) % 4;
  const rowStride = rowBytes + padding;
  const imageSize = rowStride * H;
  const fileSize  = 14 + 40 + imageSize;

  const buf = Buffer.alloc(fileSize, 0);

  // BMP File Header (14 bytes)
  buf[0]=0x42;buf[1]=0x4D;               // 'BM'
  buf.writeUInt32LE(fileSize, 2);
  buf.writeUInt32LE(54, 10);             // pixel data offset

  // DIB Header / BITMAPINFOHEADER (40 bytes)
  buf.writeUInt32LE(40, 14);             // header size
  buf.writeInt32LE(W, 18);
  buf.writeInt32LE(-H, 22);             // negative = top-down
  buf.writeUInt16LE(1, 26);             // planes
  buf.writeUInt16LE(24, 28);            // bits per pixel
  buf.writeUInt32LE(0, 30);             // BI_RGB
  buf.writeUInt32LE(imageSize, 34);

  // Pixel data
  let offset = 54;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const pi = (y * W + x) * 4;
      const a  = pixels[pi + 3] / 255;
      // Composite onto background colour
      const r = Math.round(pixels[pi]     * a + bgR * (1 - a));
      const g = Math.round(pixels[pi + 1] * a + bgG * (1 - a));
      const b = Math.round(pixels[pi + 2] * a + bgB * (1 - a));
      buf[offset++] = b;
      buf[offset++] = g;
      buf[offset++] = r;
    }
    offset += padding;
  }
  return buf;
}

// ── Draw helpers ─────────────────────────────────────────────────────────────
function fillRect(pixels, W, r, g, b, x0, y0, x1, y1) {
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = (y * W + x) * 4;
      pixels[i]=r; pixels[i+1]=g; pixels[i+2]=b; pixels[i+3]=255;
    }
}

function blitLogo(canvas, cW, logoPixels, lW, lH, destX, destY, scale) {
  const w = Math.round(lW * scale), h = Math.round(lH * scale);
  const resized = resize(logoPixels, lW, lH, w, h);
  for (let y = 0; y < h; y++) {
    const cy = destY + y; if (cy < 0 || cy >= canvas.length / cW / 4) continue;
    for (let x = 0; x < w; x++) {
      const cx = destX + x; if (cx < 0 || cx >= cW) continue;
      const li = (y * w + x) * 4;
      const ci = (cy * cW + cx) * 4;
      const a  = resized[li + 3] / 255;
      canvas[ci]   = Math.round(resized[li]     * a + canvas[ci]   * (1 - a));
      canvas[ci+1] = Math.round(resized[li + 1] * a + canvas[ci+1] * (1 - a));
      canvas[ci+2] = Math.round(resized[li + 2] * a + canvas[ci+2] * (1 - a));
      canvas[ci+3] = 255;
    }
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────
const LOGO_SRC = "C:/Users/user/myportal/apps/web/public/Myeduportal-logo.png";
const OUT_DIR  = "C:/Users/user/myportal/apps/cbt-app/src-tauri/icons";

const { W: lW, H: lH, px: logoPx } = parsePNG(fs.readFileSync(LOGO_SRC));
const { px: sqPx, s: sqS } = padToSquare(logoPx, lW, lH);

// Brand colours  (MyEduPortal navy + gold)
const NAVY = [0x1a, 0x3a, 0x6b];   // #1A3A6B
const GOLD = [0xb8, 0x96, 0x22];   // #B89622
const WHITE = [255, 255, 255];

// ── 1. Header image  150 × 57 ─────────────────────────────────────────────
{
  const W=150, H=57;
  const canvas = new Uint8Array(W * H * 4);
  // Background: navy left gradient effect (simplified as solid + stripe)
  fillRect(canvas, W, ...NAVY, 0, 0, W, H);
  // Gold accent stripe on left
  fillRect(canvas, W, ...GOLD, 0, 0, 4, H);
  // White right area
  fillRect(canvas, W, ...WHITE, 80, 0, W, H);
  // Logo on left side (inside navy)
  const scale = 40 / sqS;
  blitLogo(canvas, W, sqPx, sqS, sqS, 10, Math.round((H - sqS * scale) / 2), scale);

  const bmp = writeBMP(canvas, W, H, 255, 255, 255);
  fs.writeFileSync(`${OUT_DIR}/installer-header.bmp`, bmp);
  console.log("✓ installer-header.bmp (150×57)");
}

// ── 2. Sidebar image  164 × 314 ───────────────────────────────────────────
{
  const W=164, H=314;
  const canvas = new Uint8Array(W * H * 4);
  // Full navy background
  fillRect(canvas, W, ...NAVY, 0, 0, W, H);
  // Gold bottom accent bar
  fillRect(canvas, W, ...GOLD, 0, H - 6, W, H);
  // Gold top accent bar
  fillRect(canvas, W, ...GOLD, 0, 0, W, 5);
  // Subtle gold diagonal stripe
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if ((x + y) % 40 === 0) {
        const i = (y * W + x) * 4;
        canvas[i]   = Math.min(255, canvas[i]   + 20);
        canvas[i+1] = Math.min(255, canvas[i+1] + 15);
        canvas[i+2] = Math.min(255, canvas[i+2] + 5);
        canvas[i+3] = 255;
      }
    }
  // Logo centred, large
  const logoH = 110;
  const scale = logoH / sqS;
  const lX = Math.round((W - sqS * scale) / 2);
  const lY = 60;
  blitLogo(canvas, W, sqPx, sqS, sqS, lX, lY, scale);

  const bmp = writeBMP(canvas, W, H, 26, 58, 107);
  fs.writeFileSync(`${OUT_DIR}/installer-sidebar.bmp`, bmp);
  console.log("✓ installer-sidebar.bmp (164×314)");
}

console.log("\nInstaller branding images ready!");
