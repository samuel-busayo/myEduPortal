/**
 * Minimal ICO file generator from PNG pixel data.
 * Packages the 16x16, 32x32, 48x48, 256x256 sizes into a single .ico file.
 * No npm dependencies — uses only Node.js built-ins.
 */

const fs   = require("fs");
const path = require("path");
const zlib = require("zlib");

// Reuse the PNG parser and resize from gen-icons.js
function readUint32(buf, o) { return ((buf[o]<<24)|(buf[o+1]<<16)|(buf[o+2]<<8)|buf[o+3])>>>0; }
function writeUint32BE(buf, o, v) { buf[o]=(v>>>24)&0xff;buf[o+1]=(v>>>16)&0xff;buf[o+2]=(v>>>8)&0xff;buf[o+3]=v&0xff; }
function writeUint32LE(buf, o, v) { buf[o]=v&0xff;buf[o+1]=(v>>>8)&0xff;buf[o+2]=(v>>>16)&0xff;buf[o+3]=(v>>>24)&0xff; }
function writeUint16LE(buf, o, v) { buf[o]=v&0xff;buf[o+1]=(v>>>8)&0xff; }

function crc32(buf) {
  let c=0xffffffff;
  const t=crc32.t||(crc32.t=(()=>{const a=new Uint32Array(256);for(let i=0;i<256;i++){let n=i;for(let j=0;j<8;j++)n=n&1?0xedb88320^(n>>>1):n>>>1;a[i]=n;}return a;})());
  for(let i=0;i<buf.length;i++)c=t[(c^buf[i])&0xff]^(c>>>8);
  return (c^0xffffffff)>>>0;
}

function parsePNG(buf) {
  let pos=8; const chunks=[];
  while(pos<buf.length){const len=readUint32(buf,pos);pos+=4;const type=buf.slice(pos,pos+4).toString("ascii");pos+=4;const data=buf.slice(pos,pos+len);pos+=len+4;chunks.push({type,data});}
  const ihdr=chunks.find(c=>c.type==="IHDR").data;
  const width=readUint32(ihdr,0),height=readUint32(ihdr,4);
  const colorType=ihdr[9],channels=colorType===6?4:colorType===2?3:1;
  const stride=width*channels;
  const idat=Buffer.concat(chunks.filter(c=>c.type==="IDAT").map(c=>c.data));
  const raw=zlib.inflateSync(idat);
  const pixels=new Uint8Array(width*height*4);
  let rp=0;let prev=new Uint8Array(stride);
  for(let y=0;y<height;y++){
    const f=raw[rp++];const row=new Uint8Array(stride);
    for(let x=0;x<stride;x++)row[x]=raw[rp++];
    for(let x=0;x<stride;x++){const l=x>=channels?row[x-channels]:0,u=prev[x],ul=x>=channels?prev[x-channels]:0;
      if(f===1)row[x]=(row[x]+l)&0xff;else if(f===2)row[x]=(row[x]+u)&0xff;else if(f===3)row[x]=(row[x]+((l+u)>>1))&0xff;
      else if(f===4){const p=l+u-ul,pa=Math.abs(p-l),pb=Math.abs(p-u),pc=Math.abs(p-ul);row[x]=(row[x]+(pa<=pb&&pa<=pc?l:pb<=pc?u:ul))&0xff;}}
    prev=row;
    for(let x=0;x<width;x++){const pi=(y*width+x)*4,ri=x*channels;pixels[pi]=row[ri];pixels[pi+1]=channels>1?row[ri+1]:row[ri];pixels[pi+2]=channels>2?row[ri+2]:row[ri];pixels[pi+3]=channels===4?row[ri+3]:255;}
  }
  return {width,height,pixels};
}

function resize(src,sw,sh,dw,dh){
  const dst=new Uint8Array(dw*dh*4);
  for(let y=0;y<dh;y++){const sy=Math.floor(y*sh/dh);for(let x=0;x<dw;x++){const sx=Math.floor(x*sw/dw),di=(y*dw+x)*4,si=(sy*sw+sx)*4;dst[di]=src[si];dst[di+1]=src[si+1];dst[di+2]=src[si+2];dst[di+3]=src[si+3];}}
  return dst;
}

function padToSquare(pixels,w,h){
  const size=Math.max(w,h),out=new Uint8Array(size*size*4),ox=Math.floor((size-w)/2),oy=Math.floor((size-h)/2);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const si=(y*w+x)*4,di=((oy+y)*size+(ox+x))*4;out[di]=pixels[si];out[di+1]=pixels[si+1];out[di+2]=pixels[si+2];out[di+3]=pixels[si+3];}
  return {pixels:out,size};
}

// ---------- PNG encoder for embedding in ICO ----------
function encodePNG(pixels, w, h) {
  const magic=Buffer.from([137,80,78,71,13,10,26,10]);
  const ihdrData=Buffer.alloc(13);
  writeUint32BE(ihdrData,0,w);writeUint32BE(ihdrData,4,h);ihdrData[8]=8;ihdrData[9]=6;
  function chunk(type,data){const tb=Buffer.from(type),crc=Buffer.concat([tb,data]);const o=Buffer.alloc(4+4+data.length+4);writeUint32BE(o,0,data.length);tb.copy(o,4);data.copy(o,8);writeUint32BE(o,8+data.length,crc32(crc));return o;}
  const raw=Buffer.alloc(h*(1+w*4));
  for(let y=0;y<h;y++){raw[y*(1+w*4)]=0;for(let x=0;x<w;x++){const pi=(y*w+x)*4,ri=y*(1+w*4)+1+x*4;raw[ri]=pixels[pi];raw[ri+1]=pixels[pi+1];raw[ri+2]=pixels[pi+2];raw[ri+3]=pixels[pi+3];}}
  return Buffer.concat([magic,chunk("IHDR",ihdrData),chunk("IDAT",zlib.deflateSync(raw,{level:9})),chunk("IEND",Buffer.alloc(0))]);
}

// ---------- ICO builder ----------
// ICO uses PNG format for 256x256, BMP for smaller sizes
function pixelsToBMP(pixels, w, h) {
  // BMP inside ICO: BITMAPINFOHEADER + XOR mask + AND mask
  const rowSize = w * 4; // BGRA
  const andRowSize = Math.ceil(w / 8) * 4; // AND mask, padded to DWORD
  const totalSize = 40 + rowSize * h + andRowSize * h;
  const bmp = Buffer.alloc(totalSize, 0);

  // BITMAPINFOHEADER
  writeUint32LE(bmp, 0,  40);           // biSize
  writeUint32LE(bmp, 4,  w);            // biWidth
  writeUint32LE(bmp, 8,  h * 2);        // biHeight (doubled for ICO)
  writeUint16LE(bmp, 12, 1);            // biPlanes
  writeUint16LE(bmp, 14, 32);           // biBitCount
  // rest = 0 (BI_RGB, no compression)
  writeUint32LE(bmp, 20, rowSize * h);  // biSizeImage

  // XOR mask (BGRA, bottom-up)
  let offset = 40;
  for (let y = h - 1; y >= 0; y--) {
    for (let x = 0; x < w; x++) {
      const pi = (y * w + x) * 4;
      bmp[offset++] = pixels[pi + 2]; // B
      bmp[offset++] = pixels[pi + 1]; // G
      bmp[offset++] = pixels[pi];     // R
      bmp[offset++] = pixels[pi + 3]; // A
    }
  }
  // AND mask = all zeroes (already zeroed)

  return bmp;
}

function buildICO(entries) {
  // entries: [{size, pngData OR bmpData, isPNG}]
  const headerSize = 6 + entries.length * 16;
  let dataOffset = headerSize;

  const header = Buffer.alloc(6);
  writeUint16LE(header, 0, 0);               // reserved
  writeUint16LE(header, 2, 1);               // ICO type
  writeUint16LE(header, 4, entries.length);  // count

  const dirEntries = [];
  const dataBlocks = [];

  for (const e of entries) {
    const dir = Buffer.alloc(16);
    const sz = e.size === 256 ? 0 : e.size; // 0 means 256 in ICO spec
    dir[0] = sz; dir[1] = sz;               // width, height
    dir[2] = 0;                             // colorCount (0 = >256)
    dir[3] = 0;                             // reserved
    writeUint16LE(dir, 4,  1);              // planes
    writeUint16LE(dir, 6,  32);             // bitCount
    writeUint32LE(dir, 8,  e.data.length);  // bytesInRes
    writeUint32LE(dir, 12, dataOffset);     // imageOffset
    dataOffset += e.data.length;
    dirEntries.push(dir);
    dataBlocks.push(e.data);
  }

  return Buffer.concat([header, ...dirEntries, ...dataBlocks]);
}

// ---------- main ----------
const SRC     = "C:/Users/user/myportal/apps/web/public/Myeduportal-logo.png";
const OUT_ICO = "C:/Users/user/myportal/apps/cbt-app/src-tauri/icons/icon.ico";

console.log("Generating icon.ico …");
const { width, height, pixels: srcPx } = parsePNG(fs.readFileSync(SRC));
const { pixels: sqPx, size } = padToSquare(srcPx, width, height);

const icoSizes = [16, 32, 48, 256];
const entries = icoSizes.map(s => {
  const px = resize(sqPx, size, size, s, s);
  let data;
  if (s === 256) {
    // Use PNG format for 256×256 (modern ICO spec)
    data = encodePNG(px, s, s);
  } else {
    data = pixelsToBMP(px, s, s);
  }
  console.log(`  ✓ ${s}x${s} (${s === 256 ? "PNG" : "BMP"})`);
  return { size: s, data };
});

fs.writeFileSync(OUT_ICO, buildICO(entries));
console.log("\nicon.ico written to:", OUT_ICO);
