// La página: campamento, bosque del año, Kaikyo, repisa del stack y muros de niebla.
// Las alturas y posiciones van en pixel de 2; los textos, en px.
import { Buf, bay, clamp, hash, mix, ramp } from "./pixel.js";
import { Sheet } from "./sheet.js";

const SITE = "https://alanvdev.vercel.app";
const NAME = "Jorge Alan Retamoza";
const FACTS = ["software engineer at Hyper Digital,", "from sonora, mx"];
const SAY = [
  ["Ah, a visitor. My human is jorge alan retamoza,", "a software engineer from sonora, mx. He is typing. Again."],
  ["He is building Kaikyo, a manga reader with four reading modes.", "I suggested a fifth. He did not listen."],
  ["He likes manga, music, series and elden ring.", "His favorite character is Sanji. Not me. I have noticed."],
];
const WORK = { href: `${SITE}/built/kaikyo`, say: ["now building", "Kaikyo", "a manga reader with four reading modes"] };
const STACK = [
  { k: "tome", name: "languages", tools: ["java", "typescript", "python"] },
  { k: "lantern", name: "backend", tools: ["spring", "node", "hono"] },
  { k: "quill", name: "frontend", tools: ["react", "next.js", "tailwind"] },
  { k: "key", name: "data", tools: ["postgresql", "supabase"] },
];
const EXITS = [["the site", SITE], ["built", `${SITE}/built`], ["linkedin", "https://www.linkedin.com/in/jorge-ret/"], ["email", "mailto:jorgeretamoza.dev@gmail.com"]];

const SIZE = {
  desktop: { W: 414, scene: 170, box: 62, strip: 52, ground: 14, row: 24, shelf: 104, exit: 78, gap: 13, top: 140, bottom: 76, weeks: 52 },
  mobile: { W: 180, scene: 158, box: 78, strip: 62, ground: 25, row: 34, shelf: 92, exit: 62, gap: 12, top: 74, weeks: 26 },
};

// Tsuki: blanca, orejas cortas café, mancha café en el ojo, nariz y patitas café.
const BODY = ["...wwwwwwwwww...", "..wwbebwwwwww...", "..wwbbbwwwwwww..", ".bwwwwwwwwwwwww.", "..wwwwwwwwwwwwww", "...wwwwwwwwwwwww", "....wwwwwwwwwwws", "....wwwswwwwwwss", "....ww.wwwwwwwss", "...bbb.wwbbbwwss"];
const SIT = [
  ["................", ".....bb..bb.....", "....bddb.bdb....", "....bddb.bdb....", "....bddbbbdb....", ".....bdb.bbw....", "....wwwwwwww....", ...BODY],
  ["................", ".....bb.........", "....bddb..bbb...", "....bddb.bddb...", "....bddbbbdb....", ".....bdb.bbw....", "....wwwwwwww....", ...BODY],
];
const HOP = [".........bb.bb..", ".........bdbdb..", "..........bdbdb.", "..........wwwww.", "...wwwwwwwwwbebw", "..wwwwwwwwwwbbww", "swwwwwwwwwwwwwwb", "swwwwwwwwwwwwww.", ".wwwwwwwwwwwww..", "wwww......www...", "bb..........bb.."];
const EARS = [0, 0, 0, 1, 0, 0, 0, 0, 1, 1];
const paint = (s, b, rows, x, y, k = 1, flip = false) => {
  const { T, bg, deep } = s.p, tone = { w: T[2], s: T[1], b: T[3], d: deep, e: bg };
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (tone[ch]) for (let v = 0; v < k; v++) for (let u = 0; u < k; u++) b.put(x + (flip ? 15 - i : i) * k + u, y + j * k + v, tone[ch]); }));
  return b;
};
const outline = (s, b) => {
  const was = b.d.slice(), on = (i, j) => i >= 0 && j >= 0 && i < b.W && j < b.H && was[j * b.W + i];
  for (let j = 0; j < b.H; j++) for (let i = 0; i < b.W; i++) if (!on(i, j) && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1))) b.put(i, j, s.p.bg);
  return b;
};

const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mid = { anchor: "middle" };

// Las ruinas de noche. Cada estrella es un día con commits.
const night = (s) => {
  const W = 414, H = 206, G = 166, fx = 207, { T, bg, low, dim } = s.p, sky = [bg, low, T[0], T[1]];
  for (let y = 0; y < G; y++) for (let x = 0; x < W; x++) s.base.put(x, y, ramp(sky, 0.92 * step(30, G + 10, y) * (0.5 + 0.5 * Math.exp(-(((x - fx) / 150) ** 2))), x, y));
  const days = s.days.filter((d) => d.n), max = Math.max(1, ...days.map((d) => d.n)), stars = new Map();
  days.forEach((d, i) => {
    const x = 8 + Math.floor(hash(i, 1, 7) * (W - 16)), y = 6 + Math.floor(hash(i, 2, 7) ** 1.35 * 98), v = d.n / max;
    stars.set(y * W + x, [i, v]); s.base.put(x, y, T[v > 0.3 ? 2 : 1]);
    if (v > 0.45) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) s.base.put(x + a, y + b, T[v > 0.7 ? 2 : 1]);
  });
  s.shimmer(0, 0, W, 120, (x, y, n) => { const q = stars.get(y * W + x); return q && hash(q[0], n, 5) < 0.3 ? T[q[1] > 0.3 ? 4 : 0] : 0; }, 8, 420);
  const wall = (x) => 64 + 22 * hash(Math.floor(x / 9), 3, 4) + 10 * hash(Math.floor(x / 3), 5, 4) + 0.0016 * (x - 250) ** 2;
  const solid = (x, y) => {
    if (x < 74 || x > 352 || y < wall(x) || y >= G) return false;
    const n = Math.floor((x - 74) / 46), u = (x - 74 - n * 46 - 23) / 16, big = n === 3 ? 1.12 : 1;
    if (Math.abs(u) < big && y > 122 - 40 * big * (1 - Math.abs(u / big) ** 1.7) ** 0.85) return (n !== 3 && y > 108 && y < 111) || (Math.abs(u) < 0.07 && y < 140 && n % 2 === 1);
    return true;
  };
  for (let y = 40; y < G; y++) for (let x = 70; x < 356; x++) if (solid(x, y)) {
    const lit = clamp(1 - Math.hypot(x - fx, (y - G) * 1.1) / 150) ** 1.4, side = !solid(x < fx ? x + 1 : x - 1, y), brick = (y % 9 === 0 || (x + (Math.floor(y / 9) % 2) * 7) % 14 === 0) && hash(x >> 2, y >> 2, 8) > 0.35;
    s.base.put(x, y, side && lit > bay(x, y) * 0.9 ? T[3] : !solid(x, y - 1) ? T[0] : bay(x, y) < lit * 0.5 && !brick ? low : bg);
  }
  for (const [cx, h] of [[20, 128], [48, 96], [70, 70], [0, 100], [392, 134], [364, 90], [413, 104], [340, 60]]) for (let y = 0; y < h; y++) { const r = y * 0.24 * (0.6 + 0.55 * ((y % 13) / 13)) + hash(y, cx, 6) * 2; for (let x = -Math.round(r); x <= r; x++) s.base.put(cx + x, G + 6 - h + y, bg); }
  for (let y = G; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot((x - fx) / 2.3, (y - G - 4) * 1.5) / 62; s.base.put(x, y, d < 1 && bay(x, y) < (1 - d) ** 1.5 * 0.75 ? (d < 0.3 ? T[3] : dim) : bay(x, y) < 0.1 ? low : bg); }
  s.bonfire(fx, G + 8, 60);
  const sx = fx + 3, top = G - 74;
  for (let y = top; y < G + 6; y++) { const X = sx + Math.round(((G + 6 - y) / 80) * 9), hilt = y < top + 14; for (let k = 0; k < (hilt ? 2 : 3); k++) s.orn.put(X + k, y, hilt ? T[k ? 0 : 3] : T[[4, 2, 1][k]]); }
  for (let k = -9; k <= 9; k++) for (const v of [0, 1]) s.orn.put(sx + 9 + k, top + 14 + v + Math.round(k * 0.12), Math.abs(k) > 7 ? T[4] : T[v ? 0 : 3]);
  s.diamond(sx + 10, top - 2, 3);
  s.over.push({ x: 124, y: G - 20, w: 32, h: 34, ms: 420, frames: EARS.map((n) => paint(s, new Buf(32, 34), SIT[n], 0, 0, 2, true)) });
  for (let x = 122; x < 156; x++) for (let y = G + 13; y < G + 17; y++) if (bay(x, y) < 0.7) s.base.put(x, y, bg);
};

const dialog = (s, B, H, m, melt) => {
  const W = s.W, { T, bg } = s.p, x = m ? 56 : 38, nw = Math.round(s.width("a", "the rabbit", 26) / 2) + 24;
  for (let y = B; y < H; y++) for (let i = 0; i < W; i++) s.orn.put(i, y, bg);
  for (let i = m ? 6 : 14; i < W - (m ? 6 : 14); i++) { if (i > x - 10 && i < x - 10 + nw) continue; s.orn.put(i, B, T[Math.min(i, W - i) / W < 0.16 ? 1 : 3]); if (i % 2) s.orn.put(i, B + 2, T[0]); }
  s.text("a", "the rabbit", x * 2, B * 2 + 9, 26, T[4]);
  s.diamond(x - 7, B); s.diamond(x - 12 + nw, B);
  const size = m ? 20 : 24, lead = m ? 26 : 34, left = m ? 26 : x * 2;
  // Se centra en lo que se ve: el borde deshecho se come unos 10 px de abajo.
  const cap = size * 0.64, seen = (H - B) * 2 - (melt ? 10 : 0);
  s.pages(SAY.map((p) => { const l = m ? s.wrap("g", p.join(" "), size, W * 2 - 52) : p, first = Math.round(B * 2 + (seen + cap - (l.length - 1) * lead) / 2); return l.map((t, i) => s.word("g", t, left, first + i * lead, size)); }), 7.5, B);
  s.over.push({ x: W - (m ? 22 : 36), y: H - (m ? 15 : 18), w: 9, h: 9, ms: 420, frames: [0, 1, 2, 1].map((d) => { const b = new Buf(9, 9); for (let j = 0; j < 5; j++) for (let i = j; i < 9 - j; i++) b.put(i, j + d, T[4]); return b; }) });
};

// El año como bosque: un árbol por semana, más alto con más commits; en oro, las cinco mejores.
const forest = (k, H, ground, count) => {
  const W = k.W, { T, bg, low } = k.p, w = [], G = H - ground;
  for (let i = k.days.length; i > 0 && w.length < count; i -= 7) w.unshift(k.days.slice(Math.max(0, i - 7), i).reduce((a, d) => a + d.n, 0));
  const top = Math.max(1, ...w), best = [...w].sort((a, b) => b - a)[4], gap = (W - 20) / w.length, tall = H - ground + 14;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) k.base.put(x, y, y < G ? ramp([bg, low, T[0]], 0.85 * step(H * 0.15, G, y) * (0.4 + 0.6 * step(0, 1, x / W)), x, y) : bay(x, y) < 0.16 ? T[0] : bg);
  w.forEach((n, i) => {
    const cx = Math.round(10 + gap * (i + 0.5)), h = n ? Math.round(6 + tall * 0.5 * (n / top) ** 0.62) : 0, lit = n >= best;
    if (!n) { k.base.put(cx - 1, G - 1, T[0]); k.base.put(cx + 1, G - 1, T[0]); return; }
    for (let y = 0; y < h; y++) { const r = (y / h) * Math.min(gap * 0.95, 3 + h * 0.16) * (0.55 + 0.6 * ((y % 8) / 8)); for (let x = -Math.round(r); x <= Math.round(r); x++) k.base.put(cx + x, G - h + y, x < -r * 0.2 && bay(cx + x, y) < 0.75 ? T[lit ? 4 : 1] : lit ? T[3] : bay(cx + x, y) < 0.45 ? T[0] : low); }
    for (let y = 0; y < 3; y++) k.base.put(cx, G + y, T[0]);
  });
};

const shelf = (k, y, h, items) => {
  const W = k.W, { T, bg, low } = k.p, cw = W / items.length, art = h - 61, stone = y + art + 5;
  items.forEach((r, i) => k.relic(r.k, Math.round((i + 0.5) * cw - art / 2), y + 4, art, r.k === "lantern" ? 0.8 : 0));
  for (let j = stone; j < y + h; j++) for (let x = 0; x < W; x++) { const d = j - stone, chip = 2 + 2 * hash(Math.floor(x / 5), 1, 3); k.orn.put(x, j, d < 1 ? T[1] : d < chip ? T[0] : d < chip + 1 ? bg : bay(x, j) < 0.2 + 0.12 * hash(x >> 3, j >> 2, 5) ? low : bg); }
  items.forEach((r, i) => { const cx = (i + 0.5) * cw * 2; k.text("a", r.name, cx, stone * 2 + 30, 26, T[4], { ...mid, halo: 4 }); r.tools.forEach((t, q) => k.text("g", t, cx, stone * 2 + 51 + q * 20, 18.5, k.p.text, { ...mid, halo: 3 })); });
};

const fog = (k, H, m) => {
  const W = k.W, { T, bg, low } = k.p, cw = W / 4, floor = H - (m ? 17 : 19), F = 10, tau = Math.PI * 2;
  const gate = (x, y) => { const n = clamp(Math.floor(x / cw), 0, 3), u = (x - (n + 0.5) * cw) / (cw * 0.3), top = floor * 0.62 - floor * 0.5 * (1 - Math.min(1, Math.abs(u)) ** 1.7) ** 0.85; return Math.abs(u) < 1 && y > top && y < floor ? [u, (y - top) / (floor - top), n] : null; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (y >= floor) { const n = clamp(Math.floor(x / cw), 0, 3), d = Math.hypot((x - (n + 0.5) * cw) / (cw * 0.52), ((y - floor) / (H - floor)) * 0.95); k.base.put(x, y, bay(x, y) < 0.62 * clamp(1 - d) ? T[0] : bay(x, y) < 0.07 ? low : bg); continue; }
    if (gate(x, y)) continue;
    const edge = [[1, 0], [-1, 0], [0, 1], [2, 0], [-2, 0], [0, 2]].findIndex(([a, b]) => gate(x + a, y + b)), brick = y % 8 === 0 || (x + (Math.floor(y / 8) % 2) * 9) % 18 === 0, wall = 2 + 9 * hash(Math.floor(x / 11), 2, 6) + 4 * hash(Math.floor(x / 4), 5, 6);
    k.base.put(x, y, y < wall ? (bay(x, y) < 0.12 ? low : bg) : edge >= 0 ? T[edge < 3 ? 2 : 0] : brick ? (hash(x >> 3, y >> 3, 2) > 0.5 ? T[0] : bg) : bay(x, y) < 0.3 ? low : bg);
  }
  const tones = [0.86, 0.66, 0.42, 0.18, 0].map((v) => mix(T[2], bg, v));
  k.over.push({ x: 0, y: 0, w: W, h: floor, ms: 170, frames: Array.from({ length: F }, (_, f) => {
    const b = new Buf(W, floor), p = (f / F) * tau;
    for (let y = 0; y < floor; y++) for (let x = 0; x < W; x++) {
      const q = gate(x, y); if (!q) continue;
      const [u, v, n] = q, a = x / 9 + n * 1.7, curl = Math.sin(a + 2.2 * Math.sin(y / 7 + n) - p) * 0.5 + Math.sin(a * 0.55 - y / 3.5 + p) * 0.3 + Math.sin(y / 2.6 + a * 1.4 - 2 * p) * 0.2;
      b.put(x, y, ramp(tones, clamp(0.5 + 0.42 * curl + 0.22 * Math.exp(-((u / 0.55) ** 2)) - 0.3 * (1 - v) ** 2 + 0.12 * v), x, y));
    }
    return b;
  }) });
  EXITS.forEach(([name], i) => k.text("a", name, (i + 0.5) * cw * 2, H * 2 - 11, m ? 19 : 23, T[4], { ...mid, halo: 5 }));
  return floor;
};

export const page = async (assets, days, { mobile = false, melt = true, ink = "leyndell", motion = true, logo = "no" } = {}) => {
  const m = mobile, Z = SIZE[m ? "mobile" : "desktop"], W = Z.W, s = new Sheet(assets, days, { ink, motion }, W), { T } = s.p, total = days.reduce((a, d) => a + d.n, 0).toLocaleString("en-US");
  const joints = [];
  let y = 0;
  const box = (k, h) => { s.place(k, 0, y, { h, melt }); const at = y; y += h; joints.push(y); y += Z.gap; return at; };

  { // Campamento
    // Sin la firma al centro, el nombre sube y la escena se acorta lo mismo.
    const side = logo === "izquierda" || logo === "derecha", up = logo === "centro" ? 0 : m ? (side ? 8 : 20) : 22;
    const k = s.child(), a = s.child(414), scene = Z.scene - up, h = scene + Z.box;
    night(a); k.place(a, 0, 0, { sx: (414 - W) >> 1, sy: 184 - scene, w: W, h: scene + 1 }); k.mask = undefined;
    if (logo === "centro") k.signature(W / 2 - 29, 6, 58, 37);
    // En la esquina, chica y en el hueco que dejan las ramas.
    if (side) { const w = m ? 26 : 36, lh = m ? 17 : 24, x = m ? 16 : 26; k.signature(logo === "izquierda" ? x : W - x - w, m ? 13 : 22, w, lh); }
    k.text("a", NAME, W, (m ? 114 : 118) - up * 2, m ? 35 : 44, k.p.text, { ...mid, halo: 7 });
    (m ? FACTS : [FACTS.join(" ")]).forEach((t, i) => k.text("g", t.replace(/,$/, m ? "" : ","), W, (m ? 138 : 146) - up * 2 + i * 23, m ? 19 : 20, k.p.text, { ...mid, halo: 7 }));
    dialog(k, scene, h, m, melt);
    const at = box(k, h); s.link(0, at, W, h + Z.gap, SITE, `${NAME}, ${FACTS.join(" ")}. The rabbit says: ${SAY.flat().join(" ")}`);
  }
  { // Bosque y Kaikyo, en la misma caja
    const k = s.child(), h = Z.strip, lines = [`${total} contributions in the last year`, "one tree a week"];
    forest(k, h, Z.ground, Z.weeks);
    (m ? lines : [lines.join(", ")]).forEach((t, i, all) => k.text("g", t, W, h * 2 - 11 - (all.length - 1 - i) * 21, 18, T[4], { ...mid, halo: 6 }));
    const top = h + 1, [now, name, what] = WORK.say;
    for (let i = m ? 16 : 28; i < W - (m ? 16 : 28); i++) if (i % 3 === 0) k.orn.put(i, top, T[1]);
    k.diamond(W / 2, top);
    const parts = [["g", now, 19, k.p.soft], ["a", name, 27, T[4]], ...(m ? [] : [["g", what, 19, k.p.soft]])], ws = parts.map(([f, t, z]) => k.width(f, t, z));
    let x = W - (ws.reduce((a, v) => a + v, 0) + 12 * (parts.length - 1)) / 2;
    parts.forEach(([f, t, z, c], i) => { k.text(f, t, x, top * 2 + 32, z, c, { halo: 4 }); x += ws[i] + 12; });
    if (m) k.text("g", what, W, top * 2 + 55, 18, k.p.soft, { ...mid, halo: 4 });
    const at = box(k, h + 1 + Z.row);
    s.link(0, at, W, h, "https://github.com/alanvdev", lines.join(", ")); s.link(0, at + h, W, 1 + Z.row + Z.gap, WORK.href, `${now} ${name}, ${what}`);
  }
  { // Repisa
    const k = s.child(), rows = m ? [STACK.slice(0, 2), STACK.slice(2)] : [STACK];
    rows.forEach((r, i) => shelf(k, i * Z.shelf, Z.shelf, r));
    const h = Z.shelf * rows.length, at = box(k, h);
    s.link(0, at, W, h + Z.gap, `${SITE}/built`, STACK.map((r) => `${r.name}: ${r.tools.join(", ")}`).join(". "));
  }
  { // Niebla
    const k = s.child(), h = Z.exit, floor = fog(k, h, m), at = box(k, h);
    joints.pop(); y -= Z.gap;
    let x = 0; EXITS.forEach(([name, href], i) => { const w = Math.floor((W / 4) * (i + 1)) - x; s.link(x, at, w, h, href, name); x += w; });
    const jump = [1, 2, 3].map((q) => outline(s, paint(s, new Buf(16, 17), HOP, 0, 6 - (q % 3) * 2))), rest = EARS.map((q) => outline(s, paint(s, new Buf(16, 17), SIT[q], 0, 0, 1, true)));
    await s.stroll({ y: at + floor + (m ? 4 : 7) - 17, from: -18, stop: Math.round(W / 2) - 8, to: W + 4, hops: jump, rest });
    const names = s.words.filter((t) => t.y > (at + 8) * 2), clear = (X, Y) => !names.some((t) => { const l = (t.x - t.w / 2) / 2 - 4, r = (t.x + t.w / 2) / 2 + 4; return Y > (t.y - t.size) / 2 && (X < W / 2 ? l < W / 2 && X > l : r > W / 2 && X < r); });
    s.corner(Z.top, 0, 0, 0, 0); s.corner(Z.top, W - 1, 0, 1, 0); // En celular los nombres llegan a la orilla y no dejan lugar para ramas.
    if (!m) { s.corner(Z.bottom, 0, y - 1, 0, 1, clear); s.corner(Z.bottom, W - 1, y - 1, 1, 1, clear); }
  }
  // Una rama con nudos une cada lugar con el siguiente.
  for (const j of joints) {
    for (let q = 0; q < Z.gap; q++) {
      const x = Math.round(W / 2 + Math.sin(q / 3.1) * 1.4), b = s.pulse[Math.floor((q / Z.gap) * 8)];
      s.orn.put(x, j + q, T[3]); b.put(x, j + q, T[4]);
      if (q % 6 === 3) for (let v = 1; v < 5; v++) { const X = x + (q % 12 === 3 ? v : -v), Y = j + q - (v >> 1); s.orn.put(X, Y, T[v > 2 ? 2 : 3]); b.put(X, Y, T[4]); }
    }
    for (const [Y, b] of [[j - 1, 0], [j + Z.gap, 7]]) { s.diamond(W / 2, Y, 3); s.diamond(W / 2, Y, 3, s.pulse[b], T[4]); }
  }
  // La luz baja: ramas de arriba, nudos en orden y ramas de abajo.
  const tops = [...new Set(s.slices.map((q) => q.y))];
  s.finish(y);
  const slices = [];
  for (const q of s.slices) slices.push({ ...q, svg: await s.svg({ ...q, wait: 0.8 + tops.indexOf(q.y) * 0.85 }) });
  return { W, H: y, slices };
};
