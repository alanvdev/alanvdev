const BAYER = [0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21].map((v) => (v + 0.5) / 64);
export const bay = (x, y) => BAYER[((y & 7) << 3) + (x & 7)];
export const hash = (x, y, s) => {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const hex = (h) => (0xff000000 | parseInt(h.slice(1), 16)) >>> 0;
export const css = (c) => `#${(c & 0xffffff).toString(16).padStart(6, "0")}`;
export const mix = (a, b, t) => {
  const ch = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (0xff000000 | (ch(16) << 16) | (ch(8) << 8) | ch(0)) >>> 0;
};
export const ramp = (arr, v, x, y) => {
  const s = clamp(v, 0, 0.9999) * (arr.length - 1), i = Math.floor(s);
  return arr[i + (s - i > bay(x, y) ? 1 : 0)];
};

export class Buf {
  constructor(W, H) { this.W = W; this.H = H; this.d = new Uint32Array(W * H); }
  put(x, y, c) { x = Math.round(x); y = Math.round(y); if (c && x >= 0 && y >= 0 && x < this.W && y < this.H) this.d[y * this.W + x] = c; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.W && y < this.H ? this.d[y * this.W + x] : 0; }
  crop(x0, y0, w, h) {
    const o = new Buf(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o.d[y * w + x] = this.get(x0 + x, y0 + y);
    return o;
  }
  get empty() { return !this.d.some((v) => v); }
}

const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const plane = (src) => ({ w: src.w, h: src.h, d: bytes(src.d) });

export const sample = (src, w, h, { zoom = 1, fx = 0.5, fy = 0.5 } = {}) => {
  const s = Math.max(w / src.w, h / src.h) * zoom, ox = (src.w - w / s) * fx, oy = (src.h - h / s) * fy, out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = clamp(Math.floor(ox + x / s), 0, src.w - 1), x1 = clamp(Math.ceil(ox + (x + 1) / s), x0 + 1, src.w);
    const y0 = clamp(Math.floor(oy + y / s), 0, src.h - 1), y1 = clamp(Math.ceil(oy + (y + 1) / s), y0 + 1, src.h);
    let a = 0;
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) a += src.d[j * src.w + i];
    out[y * w + x] = a / ((x1 - x0) * (y1 - y0) * 255);
  }
  return out;
};

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const chunk = (type, data) => {
  const o = new Uint8Array(data.length + 12), v = new DataView(o.buffer);
  v.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) o[4 + i] = type.charCodeAt(i);
  o.set(data, 8);
  let c = 0xffffffff;
  for (let i = 4; i < data.length + 8; i++) c = CRC[(c ^ o[i]) & 255] ^ (c >>> 8);
  v.setUint32(data.length + 8, (c ^ 0xffffffff) >>> 0);
  return o;
};
const deflate = async (raw) => new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
const base64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768)); return btoa(s); };

export const png = async (buf) => {
  const pal = new Map([[0, 0]]);
  for (const c of buf.d) if (!pal.has(c)) pal.set(c, pal.size);
  if (pal.size > 256) throw new Error(`paleta de ${pal.size} colores`);
  const bits = pal.size <= 2 ? 1 : pal.size <= 4 ? 2 : pal.size <= 16 ? 4 : 8, row = Math.ceil((buf.W * bits) / 8) + 1, raw = new Uint8Array(row * buf.H);
  for (let y = 0; y < buf.H; y++) for (let x = 0; x < buf.W; x++) {
    const b = x * bits;
    raw[y * row + 1 + (b >> 3)] |= pal.get(buf.d[y * buf.W + x]) << (8 - bits - (b & 7));
  }
  const head = new Uint8Array(13), v = new DataView(head.buffer);
  v.setUint32(0, buf.W); v.setUint32(4, buf.H); head[8] = bits; head[9] = 3;
  const plte = new Uint8Array(pal.size * 3);
  [...pal.keys()].forEach((c, i) => { plte[i * 3] = c >> 16; plte[i * 3 + 1] = c >> 8; plte[i * 3 + 2] = c; });
  const parts = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk("IHDR", head), chunk("PLTE", plte), chunk("tRNS", Uint8Array.of(0)), chunk("IDAT", await deflate(raw)), chunk("IEND", new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return `data:image/png;base64,${base64(out)}`;
};
