// Pinta el README con los commits de hoy y deja todo en dist/.
// node generator/build.mjs            imágenes con ruta relativa, para revisar en local o en una rama
// BASE=https://... node generator/build.mjs   la dirección donde viven las imágenes publicadas
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { page } from "./page.js";

const HERE = dirname(fileURLToPath(import.meta.url)), OUT = resolve(HERE, "../dist"), BASE = process.env.BASE ?? ".", USER = "alanvdev";

const calendar = async () => {
  const r = await fetch(`https://github.com/users/${USER}/contributions`, { headers: { "User-Agent": "Mozilla/5.0", "X-Requested-With": "XMLHttpRequest" } });
  if (!r.ok) throw new Error(`GitHub respondió ${r.status}`);
  const html = await r.text();
  const counts = new Map([...html.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)].map((m) => [m[1], Number(/^([\d,]+)/.exec(m[2].trim())?.[1].replace(/,/g, "") ?? 0)]));
  const days = [...html.matchAll(/<td([^>]*data-date="[^"]+"[^>]*)>/g)].map(([, a]) => ({ date: /data-date="([^"]+)"/.exec(a)[1], n: counts.get(/id="([^"]+)"/.exec(a)?.[1]) ?? 0 })).sort((a, b) => a.date.localeCompare(b.date));
  // Si GitHub cambia su página, mejor fallar que publicar un bosque vacío: se queda la versión de ayer.
  if (days.length < 300 || !days.some((d) => d.n)) throw new Error("el calendario llegó incompleto; no se publica nada");
  return days;
};

const assets = JSON.parse(readFileSync(resolve(HERE, "assets.json"), "utf8")), days = await calendar();
// En GitHub oscuro el borde se deshace en trama; sobre blanco eso se ve sucio y va recto.
const KINDS = { "": {}, "-m": { mobile: true }, "-light": { melt: false }, "-light-m": { melt: false, mobile: true } }, all = {};
for (const [k, o] of Object.entries(KINDS)) all[k] = await page(assets, days, o);
const wide = all[""], phone = all["-m"];
if (Object.values(all).some((p) => p.slices.length !== wide.slices.length)) throw new Error("todas las versiones deben tener las mismas piezas");

mkdirSync(OUT, { recursive: true });
const names = ["camp", "woods", "kaikyo", "stack", "fog-1", "fog-2", "fog-3", "fog-4"], esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
for (const [i, n] of names.entries()) for (const [k, p] of Object.entries(all)) writeFileSync(resolve(OUT, `${n}${k}.svg`), p.slices[i].svg);

// Los anchos van en porcentaje para que en celular todo se encoja junto. 846 px es el ancho del README en un perfil.
const FULL = 846;
let row = null, md = '<p align="center">';
wide.slices.forEach((s, i) => {
  if (row !== null && s.y !== row) md += "<br>";
  row = s.y;
  const from = (media, k) => `<source media="${media}" srcset="${BASE}/${names[i]}${k}.svg">`, light = "(prefers-color-scheme: light)", small = "(max-width: 920px)";
  md += `<a href="${s.href}"><picture>${from(`${small} and ${light}`, "-light-m")}${from(small, "-m")}${from(light, "-light")}<img src="${BASE}/${names[i]}.svg" alt="${esc(s.alt)}" width="${((s.w * 200) / FULL).toFixed(3)}%" align="top"></picture></a>`;
});
writeFileSync(resolve(OUT, "readme.md"), `${md}</p>\n`);
// Vista previa local: las tres maneras en que se puede ver, lado a lado.
const show = (k, bg, width, title) => { const p = all[k]; let y = null; return `<section style="width:${width + 48}px"><h2>${title}</h2><div style="background:${bg};width:${width}px">${p.slices.map((s, i) => { const br = y !== null && s.y !== y ? "<br>" : ""; y = s.y; return `${br}<a href="${s.href}" target="_blank"><img src="${names[i]}${k}.svg" width="${(s.w / p.W) * width}" align="top"></a>`; }).join("")}</div></section>`; };
writeFileSync(resolve(OUT, "preview.html"), `<!doctype html><html lang="es"><meta charset="utf-8"><title>README final</title><style>body{margin:0;padding:24px;background:#1b1c17;color:#d6d2bf;font:16px/1.5 system-ui;display:flex;gap:32px;align-items:flex-start;width:max-content}h2{margin:0 0 12px;font-size:18px;font-weight:500}div{padding:24px;border:1px solid #3d444d;border-radius:6px}</style>${show("", "#0d1117", 828, "GitHub oscuro")}${show("-light", "#ffffff", 828, "GitHub claro")}${show("-m", "#0d1117", 360, "Celular")}</html>`);
const kb = (p) => Math.round(p.slices.reduce((a, s) => a + s.svg.length, 0) / 1024);
console.log(`dist/: escritorio ${wide.H * 2} px, ${kb(wide)} KB; celular ${phone.H * 2} px, ${kb(phone)} KB; ${days.reduce((a, d) => a + d.n, 0)} contribuciones`);
