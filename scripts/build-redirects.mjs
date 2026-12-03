// Resuelve el mapa de migración OXATIS → destinos reales del sitio (corre en
// `prebuild`, o sea en cada deploy). Escribe data/redirects/oxatis-map.json, que
// lee proxy.ts.
//
// Por qué en build y no una sola vez: el destino depende de qué páginas existen HOY.
//   · Ficha de producto: si el SKU está publicado en Shopify (canal Headless, se
//     consulta aquí con SHOPIFY_STOREFRONT_API_TOKEN) o es del piloto
//     (preview/producto-<sku>.html), la URL vieja va a /producto/<slug>. Si no, va
//     al listado de su familia; en cuanto se publique, el siguiente deploy cambia
//     el 301 solo. Sin token (desarrollo local) todas van al listado.
//   · Familia (macro/sub1/sub2): se recorta al nivel más profundo que ya tenga
//     página (tipo → subcategoría → macro), así nunca apunta a un 404.
//   · Listas de precios (data/listas-precios.json): a su URL permanente
//     /listas-de-precios/<slug>.pdf, que sirve la edición vigente.
//   · Otros PDFs (data/redirects/pdfs-legacy.json): a su URL de Shopify Files
//     cuando se captura; si no, al listado de su familia.
//
// Entradas: data/redirects/{oxatis-auto,oxatis-manual,pdfs-legacy,palabras-clave}.json,
// data/listas-precios.json, preview/*.html, lib/filtrosPlp.ts.

import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const DIR = join(ROOT, "data", "redirects");
const leer = (ruta) => JSON.parse(readFileSync(ruta, "utf8"));

const LISTAS = "/marcas#listas-de-precios";

// --- Páginas que existen hoy --------------------------------------------------
const preview = readdirSync(join(ROOT, "preview"));
// Fichas: SKU (mayúsculas) → slug de su ficha. Las del piloto (preview) y, si hay
// token, todas las piezas publicadas en el canal Headless de Shopify.
const fichas = new Map(
  preview
    .filter((f) => f.startsWith("producto-") && f.endsWith(".html"))
    .map((f) => f.slice("producto-".length, -".html".length))
    .map((slug) => [slug.toUpperCase(), slug])
);

/** Igual que slugDeSku() de lib/shopify/catalogoVivo.ts (la ruta de la ficha). */
const slugDeSku = (sku) =>
  sku
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9.-]+/g, "-");

/**
 * SKUs publicados en Shopify → slug de su ficha. La ficha toma el slug de la PRIMERA
 * variante (normalizar() en catalogoVivo.ts); las demás variantes (colores, gas)
 * apuntan a esa misma ficha, así el 301 llega en un solo salto.
 * Sin token (desarrollo local) o si Shopify no contesta, se queda solo con el piloto:
 * el build nunca falla por esto.
 */
async function fichasDeShopify() {
  try {
    process.loadEnvFile?.(join(ROOT, ".env.local"));
  } catch {
    // Sin .env.local: se usan las variables del entorno (Vercel).
  }
  const dominio = process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN;
  const token = process.env.SHOPIFY_STOREFRONT_API_TOKEN;
  const version = process.env.SHOPIFY_STOREFRONT_API_VERSION ?? "2026-07";
  if (!dominio || !token) {
    console.warn("[redirects] Sin token de Storefront: las fichas viejas van al listado de su familia.");
    return new Map();
  }
  const query = `query($after: String) { products(first: 250, after: $after) {
    pageInfo { hasNextPage endCursor }
    nodes { variants(first: 25) { nodes { sku } } } } }`;
  const porSku = new Map();
  let after = null;
  try {
    for (let pagina = 0; pagina < 200; pagina++) {
      const res = await fetch(`https://${dominio}/api/${version}/graphql.json`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Shopify-Storefront-Access-Token": token },
        body: JSON.stringify({ query, variables: { after } }),
        signal: AbortSignal.timeout(20000),
      });
      const json = await res.json();
      if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors ?? res.status));
      for (const p of json.data.products.nodes) {
        const skus = p.variants.nodes.map((v) => v.sku).filter(Boolean);
        if (!skus.length) continue;
        const slug = slugDeSku(skus[0]);
        for (const s of skus) {
          porSku.set(s.toUpperCase(), slug);
          porSku.set(slugDeSku(s).toUpperCase(), slug);
        }
      }
      const { hasNextPage, endCursor } = json.data.products.pageInfo;
      if (!hasNextPage) break;
      after = endCursor;
    }
  } catch (error) {
    console.warn(`[redirects] Shopify no contestó (${error.message}): fichas viejas al listado de su familia.`);
    return new Map();
  }
  return porSku;
}
for (const [sku, slug] of await fichasDeShopify()) if (!fichas.has(sku)) fichas.set(sku, slug);
const macros = new Set(
  preview
    .filter((f) => f.startsWith("categoria-") && f.endsWith(".html"))
    .map((f) => f.slice("categoria-".length, -".html".length))
);
const subcats = new Set(
  preview
    .filter((f) => f.startsWith("subcategoria-") && f.endsWith(".html"))
    .map((f) => f.slice("subcategoria-".length, -".html".length).replace("--", "/"))
);
// Páginas de tipo (Subcategoría 2): claves de FILTROS_PLP, igual que su generateStaticParams.
const tipos = new Set(
  [...readFileSync(join(ROOT, "lib", "filtrosPlp.ts"), "utf8").matchAll(/^\s*"([a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+)":\s*\[/gm)].map(
    (m) => m[1]
  )
);

/** Familia de la taxonomía → la página existente más profunda (o null). */
function resolverFamilia(familia, filtro) {
  if (!familia) return null;
  if (familia.startsWith("/")) return familia;
  const [a, b, c] = familia.split("/");
  if (c && tipos.has(`${a}/${b}/${c}`))
    return `/productos/${a}/${b}/${c}${filtro ? `?f=${filtro}` : ""}`;
  if (b && subcats.has(`${a}/${b}`)) return `/productos/${a}/${b}`;
  if (macros.has(a)) return `/productos/${a}`;
  return null;
}

// --- Construcción del mapa ----------------------------------------------------
const mapa = {};
const stats = { ficha: 0, listado: 0, manual: 0, pdf: 0, pdfPendiente: 0, sinPagina: [] };

const auto = leer(join(DIR, "oxatis-auto.json"));
for (const [ruta, e] of Object.entries(auto)) {
  const ficha = e.s && (fichas.get(e.s.toUpperCase()) ?? fichas.get(slugDeSku(e.s).toUpperCase()));
  if (ficha) {
    mapa[ruta] = `/producto/${ficha}`;
    stats.ficha++;
    continue;
  }
  const destino = resolverFamilia(e.t, e.f) ?? e.u ?? null;
  if (destino) {
    mapa[ruta] = destino;
    stats.listado++;
  } else stats.sinPagina.push(ruta);
}

const norm = (p) => p.toLowerCase().replace(/\/+$/, "");

for (const [ruta, e] of Object.entries(leer(join(DIR, "pdfs-legacy.json")).pdfs)) {
  mapa[ruta] = e.url || resolverFamilia(e.t) || LISTAS;
  e.url ? stats.pdf++ : stats.pdfPendiente++;
}

// Listas de precios: toda URL vieja (de cualquier año) va a la URL permanente de
// su lista, /listas-de-precios/<slug>.pdf, tenga o no PDF todavía. Esa ruta sirve
// el PDF vigente (rewrite en next.config.js), así que una edición nueva solo cambia
// 'url' y estos 301 no se tocan. Van después de pdfs-legacy: si un PDF viejo se
// asignó a una lista, la lista gana.
const listas = leer(join(ROOT, "data", "listas-precios.json")).marcas.flatMap((m) => m.documentos);
const errores = [];
const slugs = new Set();
const legacyVisto = new Map();
for (const d of listas) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.slug ?? "")) errores.push(`slug inválido: "${d.slug}" (${d.titulo})`);
  if (slugs.has(d.slug)) errores.push(`slug repetido: ${d.slug}`);
  slugs.add(d.slug);
  if (d.estado === "listo" && !d.url) errores.push(`${d.slug}: estado "listo" sin url`);
  for (const p of d.legacy) {
    const r = norm(p);
    if (legacyVisto.has(r)) errores.push(`${p} está en dos listas: ${legacyVisto.get(r)} y ${d.slug}`);
    legacyVisto.set(r, d.slug);
    mapa[r] = `/listas-de-precios/${d.slug}.pdf`;
    d.url ? stats.pdf++ : stats.pdfPendiente++;
  }
}
if (errores.length) {
  console.error(`[redirects] data/listas-precios.json tiene errores:\n  ${errores.join("\n  ")}`);
  process.exit(1);
}

// Lo manual gana a todo lo demás.
for (const [ruta, destino] of Object.entries(leer(join(DIR, "oxatis-manual.json")).rutas)) {
  mapa[ruta] = destino;
  stats.manual++;
}

// Palabras clave ya resueltas, para URLs viejas que no están en el inventario.
const claves = leer(join(DIR, "palabras-clave.json"))
  .claves.map(([clave, familia, filtro]) => [clave, resolverFamilia(familia, filtro)])
  .filter(([, destino]) => destino);

// Destinos deduplicados: el mapa guarda índices (≈4k rutas → pocos cientos de destinos).
const destinos = [...new Set([...Object.values(mapa), ...claves.map(([, d]) => d)])].sort();
const idx = new Map(destinos.map((d, i) => [d, i]));
const salida = {
  generado: new Date().toISOString(),
  destinos,
  rutas: Object.fromEntries(Object.entries(mapa).map(([r, d]) => [r, idx.get(d)])),
  claves: claves.map(([c, d]) => [c, idx.get(d)]),
};
writeFileSync(join(DIR, "oxatis-map.json"), JSON.stringify(salida));

console.log(
  `[redirects] ${Object.keys(mapa).length} rutas · ficha ${stats.ficha} · listado ${stats.listado} · ` +
    `manual ${stats.manual} · pdf ${stats.pdf} (pendientes ${stats.pdfPendiente}) · ` +
    `sin página ${stats.sinPagina.length} · SKUs con ficha ${fichas.size}`
);
