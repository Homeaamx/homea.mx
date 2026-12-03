// Verifica la migración OXATIS → sitio nuevo contra un servidor corriendo
// (docs/PLAN-REDIRECTS-MIGRACION.md §7): cada URL vieja (sitemap de OXATIS +
// páginas de GSC) debe responder 301 y su destino 200, en un solo salto, o 410
// si es una línea que ya no se vende.
//
//   npm run build && node node_modules/next/dist/bin/next start -p 3107
//   node scripts/verificar-redirects.mjs http://localhost:3107
//
// También sirve contra Vercel (https://homeawebsite.vercel.app) o, el día del
// corte, contra https://www.homea.mx. Las fichas se arman en su primera visita
// (ISR), así que la primera corrida tarda más. Imprime los fallos ordenados por
// clics de GSC; sale con código 1 si alguna URL con clics no llega a 200.

import { readFileSync } from "node:fs";
import { join } from "node:path";

const BASE = (process.argv[2] || "http://localhost:3107").replace(/\/$/, "");
const ROOT = process.cwd();

const urls = new Set();
const clics = {};
const ruta = (u) => u.replace(/&amp;/g, "&").replace(/^https?:\/\/[^/]+/, "") || "/";
for (const u of readFileSync(join(ROOT, "seo-data", "urls-oxatis.txt"), "utf8").split(/\s+/)) if (u) urls.add(ruta(u));
for (const linea of readFileSync(join(ROOT, "seo-data", "gsc-export-2026-06-04", "Pages.csv"), "utf8").trim().split("\n").slice(1)) {
  const [u, c] = linea.split(",");
  const r = ruta(u);
  urls.add(r);
  clics[r] = (clics[r] || 0) + Number(c);
}

async function enParalelo(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) await fn(items[i++]); }));
}

// 1) La URL vieja: 301 (o la home, que se queda en /).
const res = [];
await enParalelo([...urls], 16, async (u) => {
  try {
    const r = await fetch(BASE + u, { redirect: "manual" });
    res.push({ u, s: r.status, loc: r.headers.get("location"), c: clics[u] || 0 });
  } catch (e) {
    res.push({ u, s: `ERR ${e.message}`, c: clics[u] || 0 });
  }
});

// 2) Cada destino distinto, una vez.
const destino = new Map();
const destinos = [...new Set(res.filter((x) => x.loc).map((x) => x.loc.split("#")[0]))];
await enParalelo(destinos, 6, async (d) => {
  try {
    const url = d.startsWith("http") ? d : BASE + d;
    const r = await fetch(url, { redirect: "manual", method: url.includes("cdn.shopify.com") ? "HEAD" : "GET", signal: AbortSignal.timeout(60000) });
    destino.set(d, r.status === 200 ? 200 : `${r.status}${r.headers.get("location") ? ` → ${r.headers.get("location")}` : ""}`);
  } catch (e) {
    destino.set(d, `ERR ${e.message}`);
  }
});

// 410: línea que HOMEA ya no vende (scripts/build-redirects.mjs, LINEAS_BAJA). No es fallo.
const baja = res.filter((x) => x.s === 410);
const ok = (x) => x.s === 410 || ((x.s === 301 || x.s === 308) ? destino.get(x.loc.split("#")[0]) === 200 : x.s === 200 && new URL(BASE + x.u).pathname === "/");
const fallos = res.filter((x) => !ok(x)).sort((a, b) => b.c - a.c);
const conClics = fallos.filter((x) => x.c > 0);

console.log(`${res.length} URLs viejas · ${destinos.length} destinos · ${res.length - fallos.length} OK (${baja.length} dadas de baja con 410, ${baja.reduce((n, x) => n + x.c, 0)} clics) · ${fallos.length} fallan (${conClics.length} con clics de GSC)`);
for (const x of fallos.slice(0, 60))
  console.log(`  ${String(x.c).padStart(5)} clics  ${x.s}  ${x.u.slice(0, 110)}${x.loc ? `  →  ${x.loc}  (${destino.get(x.loc.split("#")[0])})` : ""}`);
process.exit(conClics.length ? 1 : 0);
