// Una hoja es el README entero, pintado en pixel de 2 y rebanado en un SVG por enlace.
import { Buf, bay, clamp, css, hash, hex, mix, png, ramp, sample } from "./pixel.js";

const INKS = {
  leyndell: ["#4f5245", "#979481", "#d6d2bf", "#b39c63", "#e6d29a"],
  otono: ["#3e2e23", "#6e4529", "#d2c8b5", "#dc983c", "#f4d17c"],
  brasa: ["#4a4441", "#938b85", "#dcd5cd", "#c4553a", "#f2a272"],
};
const palette = (ink) => {
  const T = INKS[ink].map(hex), bg = hex("#0b0c0a"), low = hex("#302b1c");
  return { T, bg, low, text: hex("#d6d2bf"), soft: hex("#a39b88"), deep: mix(T[3], T[0], 0.6), dim: mix(T[3], T[0], 0.4), image: [bg, low, T[0], T[1], T[2]] };
};

const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const plane = (p) => {
  const d = bytes(p.d);
  return { w: p.w, h: p.h, d: p.bits ? Uint8Array.from({ length: p.w * p.h }, (_, i) => ((d[i >> 3] >> (7 - (i & 7))) & 1) * 255) : d };
};
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const BINS = 8;

export class Sheet {
  constructor(assets, days, opts, W) {
    this.a = assets; this.days = days; this.o = opts; this.W = W; this.p = palette(opts.ink);
    this.base = new Buf(W, 900); this.orn = new Buf(W, 900); this.pulse = Array.from({ length: BINS }, () => new Buf(W, 900));
    this.over = []; this.words = []; this.slices = []; this.raw = [];
  }
  child(W = this.W) { return new Sheet(this.a, this.days, this.o, W); }
  plane(k) { this.a.ready ??= {}; return (this.a.ready[k] ??= plane(this.a.planes[k])); }

  // Pega otra hoja como contenedor, con el borde deshecho en trama.
  place(kid, x, y, { sx = 0, sy = 0, w = kid.W, h, melt = false }) {
    this.mask ??= new Uint8Array(this.W * this.base.H);
    const ok = (i, j) => { if (i < 0 || j < 0 || i >= w || j >= h) return false; const d = Math.min(i, j, w - 1 - i, h - 1 - j); return !melt || d >= 9 || bay(x + i, y + j) <= (d + 0.5) / 9; };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (!ok(i, j)) continue;
      this.mask[(y + j) * this.W + x + i] = 1;
      this.base.put(x + i, y + j, kid.base.get(i + sx, j + sy) || this.p.bg);
      this.orn.put(x + i, y + j, kid.orn.get(i + sx, j + sy));
    }
    for (const o of kid.over) {
      for (const f of o.frames) for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) if (!ok(o.x + i - sx, o.y + j - sy)) f.d[j * o.w + i] = 0;
      this.over.push({ ...o, x: o.x - sx + x, y: o.y - sy + y });
    }
    const dx = (x - sx) * 2, dy = (y - sy) * 2;
    for (const t of kid.words) this.words.push({ ...t, x: t.x + dx, y: t.y + dy });
    for (const r of kid.raw) this.raw.push({ ...r, y: r.y + y - sy, body: (live, ox, oy) => `<g transform="translate(${dx} ${dy})">${r.body(live, ox, oy)}</g>` });
  }

  width(font, s, size) { return [...s].reduce((a, ch) => a + (this.a.fonts[font].adv[ch] ?? 0.5) * size, 0); }
  word(font, s, x, y, size, fill = this.p.text, opt = {}) { return { font, s, x, y, size, fill: css(fill), w: this.width(font, s, size), ...opt }; }
  text(...args) { this.words.push(this.word(...args)); }
  wrap(font, s, size, max) {
    const out = [""];
    for (const w of s.split(" ")) { const t = `${out.at(-1)} ${w}`.trim(); if (this.width(font, t, size) <= max || !out.at(-1)) out[out.length - 1] = t; else out.push(w); }
    return out;
  }
  link(x, y, w, h, href, alt) { this.slices.push({ x, y, w, h, href, alt }); }
  diamond(cx, cy, r = 2, to = this.orn, c = this.p.T[3]) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.abs(i) + Math.abs(j) <= r) to.put(cx + i, cy + j, i || j ? c : this.p.T[4]); }

  shimmer(x, y, w, h, color, n, ms) {
    const frames = Array.from({ length: n }, (_, f) => { const b = new Buf(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = color(i, j, f); if (c && c !== this.base.get(x + i, y + j)) b.put(i, j, c); } return b; });
    this.over.push({ under: true, x, y, w, h, frames, ms });
  }

  corner(S, x, y, fx, fy, keep = () => true) {
    const { deep, dim, T } = this.p, v = sample(this.plane("branches"), S, S);
    for (let i = 0; i < S * S; i++) {
      const a = i % S, b = (i / S) | 0, dk = Math.max(a, b) / (S - 1), X = x + (fx ? -a : a), Y = y + (fy ? -b : b);
      if (v[i] >= 200 / 255 || (dk < 0.3 && bay(a, b) > 0.28 + dk * 2.4) || !keep(X, Y)) continue;
      this.orn.put(X, Y, bay(X, Y) < dk * 0.85 ? dim : deep);
      if (bay(Y, X) < 0.8) this.pulse[Math.min(BINS - 1, Math.floor(dk * BINS))].put(X, Y, T[4]);
    }
  }

  // Una reliquia pintada, con resplandor. El farol además parpadea.
  relic(name, x, y, w, flicker = 0) {
    const { T, dim, image } = this.p, L = sample(this.plane(name), w, w), C = sample(this.plane(`${name}Warm`), w, w), c0 = Math.round(w / 2), r = Math.round(w * 0.62);
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j) / r, X = x + c0 + i, Y = y + c0 + j; if (d < 1 && !this.base.get(X, Y) && bay(X, Y) < 0.55 * (1 - d) ** 2) this.base.put(X, Y, dim); }
    const color = (i, j, f) => {
      const l = L[j * w + i], warm = clamp(C[j * w + i] * 2.6) * clamp(l * 2.4) * (1 + f);
      if (l < 0.035) return 0;
      if (warm > 0.12) { const q = warm * 2, t = Math.floor(q) + (q % 1 > bay(i + 5, j + 3) ? 1 : 0); if (t > 0) return T[t > 1 ? 4 : 3]; }
      return ramp(image, clamp(l ** 0.62 * 1.15), i, j);
    };
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) this.base.put(x + i, y + j, color(i, j, 0));
    if (flicker) this.shimmer(x, y, w, w, (i, j, n) => color(i, j, [0.3, -0.25, 0.15, 0.4, -0.35, 0.05, -0.15, 0.25][n] * flicker), 8, 140);
  }

  // La firma en relieve, que gira despacio.
  signature(x, y, W, H) {
    const s = this.plane("firma"), { T, deep } = this.p, fw = Math.min(W * 0.88, (H * 0.88 * s.w) / s.h), fh = (fw * s.h) / s.w, mw = Math.round(fw), mh = Math.round(fh);
    const m = sample(s, mw, mh), top = (H - fh) / 2 - H * 0.03, left = (W - fw) / 2, D = Math.max(2, Math.round(Math.min(W, H) * 0.11)), pts = [];
    for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) if (m[j * mw + i] > 0.42) pts.push([i + left, j + top, j / mh]);
    const frame = (yaw) => {
      const b = new Buf(W, H), cy = Math.cos(yaw), sy = Math.sin(yaw);
      for (let k = D; k >= 0; k--) for (const [px0, py, v] of pts) {
        const px = px0 - W / 2 + 0.5, X = Math.round(W / 2 + px * cy - k * sy * 0.9 - 0.5), Y = Math.round(py + k * 0.55);
        b.put(X, Y, k ? ramp([deep, T[0], T[1]], 0.55 + 0.35 * sy * Math.sign(px || 1) - (k / D) * 0.35, X, Y) : ramp([T[3], T[3], T[4]], 1 - v * 0.85 + 0.15 * cy, X, Y));
      }
      return b;
    };
    this.over.push({ x, y, w: W, h: H, ms: 250, frames: Array.from({ length: 32 }, (_, f) => frame(0.55 * Math.sin((f / 32) * Math.PI * 2 + 0.7))) });
  }

  bonfire(cx, base, W) {
    const { T, dim } = this.p, F = 1.7, V = 68, A = 19, w = 60, h = 92;
    for (let i = 0; i < W; i++) {
      const x = cx - (W >> 1) + i, light = Math.max(0, 1 - (Math.abs(x - cx) / (W / 2)) * 1.5);
      this.orn.put(x, base + 3, bay(x, base) < 0.5 + light ? (light > 0.3 ? T[3] : T[1]) : T[0]);
      for (let y = base - 34; y < base + 3; y++) { const d = Math.hypot((x - cx) / 1.4, (y - base) * 2.2) / 60; if (d < 1 && bay(x, y) < (1 - d) ** 2 * 0.5) this.base.put(x, y, dim); }
    }
    for (let k = -22; k <= 22; k++) for (const d of [0, 1, 2]) { this.orn.put(cx + k, base + d - Math.round(Math.abs(k) * 0.3), k % 4 ? T[1] : T[2]); this.orn.put(cx + k, base + d - 4 + Math.round(Math.abs(k) * 0.3), k % 3 ? T[0] : T[1]); }
    for (const [dx, dy] of [[-16, 2], [-12, 3], [12, 3], [16, 2], [-7, 3], [7, 3], [0, 3]]) this.diamond(cx + Math.round(dx * F), base + dy, 2, this.orn, hash(dx, 1, 1) > 0.5 ? T[1] : T[2]);
    const frames = Array.from({ length: 12 }, (_, f) => {
      const b = new Buf(w, h), t = f * 90.7, y0 = h - 1;
      for (let dx = -A; dx <= A; dx++) {
        const tall = 58 * (1 - Math.abs(dx) / (A + 1)) ** 1.3 * (0.72 + 0.38 * hash(dx, f, 3));
        for (let k = 0; k < tall; k++) { const r = k / tall; if (bay(cx + dx, base - k) > 1.05 - r * 0.6) continue; b.put(30 + dx + (k > tall * 0.6 ? Math.round(Math.sin(t / 180 + dx) * 1.4) : 0), y0 - k, r < 0.35 ? T[4] : r < 0.75 || hash(dx, k + f, 5) > 0.5 ? T[3] : T[2]); }
      }
      for (let k = 0; k < 14; k++) { const v = Math.floor(t / 16 + k * 29) % V, x = 30 + Math.round(Math.sin(t / 300 + k * 1.7) * (3 + v / 5)); if (bay(x, v) < 1 - v / V) b.put(x, y0 - 15 - v, v < 20 ? T[4] : T[3]); }
      return b;
    });
    this.over.push({ x: cx - 30, y: base - h, w, h, frames, ms: 90.7 });
  }

  // Páginas que se turnan; cada línea se escribe sola. Sin movimiento queda la primera.
  pages(list, seconds, y) {
    const total = list.length * seconds, on = 100 / list.length, z = (v) => `${v.toFixed(2)}%`;
    let rules = "";
    list.forEach((lines, n) => {
      const a = n * on, b = a + on * 0.94, speed = (on * 0.55) / lines.reduce((s, l) => s + l.s.length, 0);
      rules += `.g${n}{animation:g${n} ${total}s linear infinite}@keyframes g${n}{${n ? `0%,${z(a - 0.01)}{opacity:0}` : ""}${z(a)},${z(b)}{opacity:1}${z(b + on * 0.05)},100%{opacity:0}}`;
      let at = a;
      lines.forEach((l, i) => { const end = at + l.s.length * speed; rules += `.g${n}l${i}{animation:g${n}l${i} ${total}s linear infinite}@keyframes g${n}l${i}{0%,${z(at)}{clip-path:inset(-20% 100% -40% 0);animation-timing-function:steps(${l.s.length})}${z(end)},100%{clip-path:inset(-20% -2% -40% 0)}}`; at = end; });
    });
    this.raw.push({ y, css: rules, body: (live, ox, oy) => list.slice(0, live ? undefined : 1).map((lines, n) => `<g class="g${n}"${n ? ' opacity="0"' : ""}>${lines.map((l, i) => `<g class="g${n}l${i}">${this.draw(l, ox, oy)}</g>`).join("")}</g>`).join("") });
  }

  // Llega a saltos, se sienta un rato moviendo la oreja y sigue su camino.
  async stroll({ y, from, stop, to, hops, rest }) {
    const join = (list) => { const b = new Buf(16 * list.length, 17); list.forEach((f, n) => { for (let j = 0; j < 17; j++) for (let i = 0; i < 16; i++) b.put(n * 16 + i, j, f.get(i, j)); }); return b; };
    const run = await png(join(hops)), sit = await png(join(rest)), one = await png(rest[0]), n = rest.length, m = hops.length;
    this.raw.push({
      y,
      css: `.sw{animation:sw 20s linear infinite}@keyframes sw{0%{transform:translateX(${from * 2}px)}28%,74%{transform:translateX(${stop * 2}px)}100%{transform:translateX(${to * 2}px)}}.sr{animation:sr 20s steps(1) infinite}@keyframes sr{0%,74%{opacity:1}28%{opacity:0}}.ss{animation:ss 20s steps(1) infinite}@keyframes ss{0%,74%{opacity:0}28%{opacity:1}}.sh{animation:sh .42s steps(${m}) infinite}@keyframes sh{to{transform:translateX(-${m * 32}px)}}.se{animation:se ${(n * 0.36).toFixed(2)}s steps(${n}) infinite}@keyframes se{to{transform:translateX(-${n * 32}px)}}`,
      // El grupo .still solo se ve sin movimiento: ahí la coneja queda sentada en su lugar.
      body: (live, ox, oy) => (live ? `<g class="walk" transform="translate(${-ox} ${y * 2 - oy})"><g class="sw"><svg class="sr" width="32" height="34"><image class="sh" width="${m * 32}" height="34" href="${run}"/></svg><svg class="ss" width="32" height="34"><image class="se" width="${n * 32}" height="34" href="${sit}"/></svg></g></g>` : "") + `<image class="still" x="${stop * 2 - ox}" y="${y * 2 - oy}" width="32" height="34" href="${one}"/>`,
    });
  }

  finish(H) {
    const { W, base, orn, p } = this;
    for (let i = 0; i < W * H; i++) if (!this.mask[i]) base.d[i] = 0; else if (!base.d[i]) base.d[i] = p.bg;
    for (const o of this.over) if (o.under) for (const f of o.frames) for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) if (!base.get(o.x + i, o.y + j) || orn.get(o.x + i, o.y + j)) f.d[j * o.w + i] = 0;
    for (let i = 0; i < W * H; i++) if (orn.d[i]) base.d[i] = orn.d[i];
  }

  // Las letras son trazos: una fuente incrustada a veces no alcanza a pintarse dentro de un <img>.
  draw(t, ox = 0, oy = 0) {
    const f = this.a.fonts[t.font], k = t.size / f.em, left = t.x - ox - (t.anchor === "middle" ? t.w / 2 : 0);
    let at = 0, d = "";
    for (const ch of t.s) { if (f.path[ch]) d += `<path d="${f.path[ch]}"${at ? ` transform="translate(${Math.round(at)})"` : ""}/>`; at += (f.adv[ch] ?? 0.5) * f.em; }
    const pose = `transform="translate(${left.toFixed(1)} ${t.y - oy}) scale(${k.toFixed(5)} ${(-k).toFixed(5)})"`;
    return (t.halo ? `<g ${pose} fill="none" stroke="${css(this.p.bg)}" stroke-width="${Math.round(t.halo / k)}" stroke-linejoin="round">${d}</g>` : "") + `<g ${pose} fill="${t.fill}">${d}</g>`;
  }

  async svg({ x, y, w, h, alt, wait }) {
    const live = this.o.motion;
    let body = `<image width="${w * 2}" height="${h * 2}" href="${await png(this.base.crop(x, y, w, h))}"/>`, anim = "", n = 0;
    for (const o of this.over) {
      const x0 = Math.max(x, o.x), y0 = Math.max(y, o.y), ow = Math.min(x + w, o.x + o.w) - x0, oh = Math.min(y + h, o.y + o.h) - y0;
      if (ow <= 0 || oh <= 0) continue;
      const cut = (live ? o.frames : o.frames.slice(0, o.under ? 0 : 1)).map((f) => f.crop(x0 - o.x, y0 - o.y, ow, oh));
      if (cut.every((f) => f.empty)) continue;
      const strip = new Buf(ow * cut.length, oh), id = `l${n++}`;
      cut.forEach((f, q) => { for (let j = 0; j < oh; j++) for (let i = 0; i < ow; i++) strip.d[j * strip.W + q * ow + i] = f.d[j * ow + i]; });
      if (live) anim += `.${id}{animation:${id} ${((o.ms * cut.length) / 1000).toFixed(2)}s steps(${cut.length}) infinite}@keyframes ${id}{to{transform:translateX(-${strip.W * 2}px)}}`;
      body += `<svg x="${(x0 - x) * 2}" y="${(y0 - y) * 2}" width="${ow * 2}" height="${oh * 2}"><image class="${id}" width="${strip.W * 2}" height="${oh * 2}" href="${await png(strip)}"/></svg>`;
    }
    if (live) for (let b = 0; b < BINS; b++) {
      const c = this.pulse[b].crop(x, y, w, h);
      if (c.empty) continue;
      if (!anim.includes("@keyframes p{")) anim += ".p{opacity:0;animation:p 10s infinite}@keyframes p{0%,26%,100%{opacity:0}5%{opacity:1}}";
      body += `<image class="p" style="animation-delay:${(wait + b * 0.15).toFixed(2)}s" width="${w * 2}" height="${h * 2}" href="${await png(c)}"/>`;
    }
    for (const t of this.words) { const l = t.x - (t.anchor === "middle" ? t.w / 2 : 0); if (l < (x + w) * 2 && l + t.w > x * 2 && t.y > y * 2 && t.y - t.size * 0.6 < (y + h) * 2) body += this.draw(t, x * 2, y * 2); }
    for (const r of this.raw) if (r.y >= y && r.y < y + h) { body += r.body(live, x * 2, y * 2); if (live) anim += r.css; }
    const still = live ? ".still{display:none}@media (prefers-reduced-motion:reduce){*{animation:none!important}.walk{display:none}.still{display:inline}}" : "";
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w * 2} ${h * 2}" role="img" aria-label="${esc(alt)}"><style>image{image-rendering:pixelated}${anim}${still}</style>${body}</svg>`;
  }
}
