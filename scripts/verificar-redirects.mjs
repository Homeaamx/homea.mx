// verificar-redirects.mjs — comprueba que cada URL vieja de OXATIS llegue a una
// página viva del sitio nuevo, en un solo salto.
//
// Entradas (del repo):
//   · seo-data/urls-oxatis.txt                       sitemap de OXATIS (3,358 URLs)
//   · seo-data/sitemap-oxatis.xml                    alternas /Mobile/
//   · seo-data/gsc-export-2026-06-04/Pages.csv       páginas con clics (para ponderar)
//   · casos borde fijos (CASOS, abajo)
//
// Para cada URL sigue los redirects a mano (hasta 5) contra --base y anota:
// saltos, estado final, destino final y tipo de destino (ficha, listado, home…).
//
// Uso:
//   node scripts/verificar-redirects.mjs --base https://homeawebsite.vercel.app [--out dir] [--sin-moviles]
//
// Sale con código 1 si alguna URL con clics termina en error o tarda más de un salto.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : d;
};
const BASE = (opt("base", "http://localhost:3000") || "").replace(/\/$/, "");
const OUT = opt("out", join(process.cwd(), "redirects-reporte"));
const CONCURRENCIA = Number(opt("concurrencia", "8"));
const SIN_MOVILES = args.includes("--sin-moviles");
const ROOT = process.cwd();

// --- URLs a probar ------------------------------------------------------------
const aRuta = (u) => {
  const url = new URL(u.replace(/&amp;/g, "&"));
  return url.pathname + url.search;
};

const clics = new Map();
for (const linea of readFileSync(join(ROOT, "seo-data/gsc-export-2026-06-04/Pages.csv"), "utf8").split("\n").slice(1)) {
  const m = linea.match(/^(https?:\/\/[^,]+),(\d+),(\d+)/);
  if (m) clics.set(aRuta(m[1]), { clics: +m[2], impresiones: +m[3] });
}

const rutas = new Map(); // ruta → origen
const agregar = (ruta, origen) => {
  if (!rutas.has(ruta)) rutas.set(ruta, origen);
};
for (const u of readFileSync(join(ROOT, "seo-data/urls-oxatis.txt"), "utf8").split("\n")) {
  if (u.trim()) agregar(aRuta(u.trim()), "sitemap");
}
for (const ruta of clics.keys()) agregar(ruta, "gsc");
if (!SIN_MOVILES) {
  const xml = readFileSync(join(ROOT, "seo-data/sitemap-oxatis.xml"), "utf8");
  for (const m of xml.matchAll(/href="(https?:\/\/[^"]*\/Mobile\/[^"]*)"/gi)) agregar(aRuta(m[1]), "movil");
}

// Casos borde: barra final, mayúsculas raras, query, PDFs sensibles.
const CASOS = [
  "/refrigeradores-pareja-panelables-c102x3177452/",
  "/REFRIGERADORES-PAREJA-PANELABLES-C102X3177452",
  "/refrigeradores-pareja-panelables-c102x3177452?PGFLngID=2&utm_source=x",
  "/Mobile/refrigeradores-pareja-panelables-c102x3177452",
  "/mObIlE/refrigeradores-pareja-panelables-c102x3177452",
  "/fIles/119914/BUENFIN2024MABE.pdf",
  "/Files/119914/BUENFIN2024MABE.pdf",
  "/Files/119914/BUENFIN2024IOMABEPROFILERev12.pdf",
  "/Files/119914/212842689810471.pdf",
  "/files/119914/212842689810471.pdf",
  "/PBCPPlayer.asp?ID=2437566",
  "/pbcpplayer.asp?id=2437566",
  "/?PGFLngID=2",
  "/un-producto-que-no-existe-c102x999999999",
];
for (const c of CASOS) agregar(c, "caso");

// --- Seguir redirects ---------------------------------------------------------
async function seguir(ruta) {
  let url = BASE + ruta;
  const cadena = [];
  for (let i = 0; i < 6; i++) {
    let res;
    try {
      res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(30000) });
    } catch (e) {
      return { cadena, estado: "ERR", final: url, error: String(e.cause?.code || e.name) };
    }
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      res.body?.cancel();
      cadena.push(res.status);
      if (!loc) return { cadena, estado: res.status, final: url };
      url = new URL(loc, url).toString();
      if (!url.startsWith(BASE)) return { cadena, estado: "EXTERNO", final: url };
      continue;
    }
    res.body?.cancel();
    return { cadena, estado: res.status, final: url };
  }
  return { cadena, estado: "BUCLE", final: url };
}

const tipoDe = (final) => {
  const p = final.startsWith(BASE) ? new URL(final).pathname : final;
  if (p === "/") return "home";
  if (p.startsWith("/producto/")) return "ficha";
  if (p.startsWith("/productos/")) return "listado";
  if (p.startsWith("/marcas")) return "marca";
  if (p.startsWith("/ofertas")) return "ofertas";
  if (p.startsWith("/guias")) return "guia";
  if (p.startsWith("/listas-de-precios/")) return "lista-precios";
  if (/\.pdf$/i.test(p)) return "pdf";
  if (!final.startsWith(BASE)) return "externo";
  return "otra";
};

const lista = [...rutas.entries()];
const resultados = new Array(lista.length);
let hechos = 0;
async function trabajador() {
  while (true) {
    const i = hechos++;
    if (i >= lista.length) return;
    const [ruta, origen] = lista[i];
    const r = await seguir(ruta);
    const g = clics.get(ruta) ?? { clics: 0, impresiones: 0 };
    resultados[i] = {
      ruta,
      origen,
      clics: g.clics,
      impresiones: g.impresiones,
      saltos: r.cadena.length,
      cadena: r.cadena.join(">"),
      estado: r.estado,
      final: r.final.replace(BASE, ""),
      tipo: tipoDe(r.final),
      error: r.error ?? "",
    };
    if (i % 250 === 0) process.stderr.write(`  ${i}/${lista.length}\n`);
  }
}
console.error(`Probando ${lista.length} URLs contra ${BASE} (concurrencia ${CONCURRENCIA})…`);
await Promise.all(Array.from({ length: CONCURRENCIA }, trabajador));

// --- Reporte ------------------------------------------------------------------
mkdirSync(OUT, { recursive: true });
const csv = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const cols = ["ruta", "origen", "clics", "impresiones", "saltos", "cadena", "estado", "final", "tipo", "error"];
writeFileSync(
  join(OUT, "redirects-resultado.csv"),
  [cols.join(","), ...resultados.map((r) => cols.map((c) => csv(r[c])).join(","))].join("\n") + "\n"
);

const ok = (r) => r.estado === 200 && r.saltos === 1;
const cuenta = (f) => resultados.filter(f).length;
const sumaClics = (f) => resultados.filter(f).reduce((s, r) => s + r.clics, 0);
const porTipo = {};
for (const r of resultados) porTipo[r.tipo] = (porTipo[r.tipo] ?? 0) + 1;
const resumen = {
  base: BASE,
  fecha: new Date().toISOString(),
  urls: resultados.length,
  ok_un_salto_200: cuenta(ok),
  dos_o_mas_saltos: cuenta((r) => r.saltos > 1),
  sin_redirect: cuenta((r) => r.saltos === 0),
  error_final: cuenta((r) => r.estado !== 200),
  clics_totales: sumaClics(() => true),
  clics_ok: sumaClics(ok),
  clics_con_problema: sumaClics((r) => !ok(r)),
  destinos_por_tipo: porTipo,
  peores_por_clics: resultados
    .filter((r) => !ok(r) && r.clics > 0)
    .sort((a, b) => b.clics - a.clics)
    .slice(0, 30)
    .map(({ ruta, clics, cadena, estado, final }) => ({ ruta, clics, cadena, estado, final })),
  casos_borde: resultados
    .filter((r) => r.origen === "caso")
    .map(({ ruta, cadena, estado, final }) => ({ ruta, cadena, estado, final })),
};
writeFileSync(join(OUT, "redirects-resumen.json"), JSON.stringify(resumen, null, 2) + "\n");
console.log(JSON.stringify({ ...resumen, peores_por_clics: resumen.peores_por_clics.slice(0, 10) }, null, 2));

process.exit(resultados.some((r) => r.clics > 0 && !ok(r)) ? 1 : 0);
