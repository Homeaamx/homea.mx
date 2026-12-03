// Resuelve el mapa de migración OXATIS → destinos reales del sitio (corre en
// `prebuild`, o sea en cada deploy). Escribe data/redirects/oxatis-map.json, que
// lee proxy.ts.
//
// Por qué en build y no una sola vez: el destino depende de qué páginas existen HOY.
//   · Ficha de producto: si el modelo está publicado en Shopify (canal Headless),
//     la URL vieja va a su ficha /producto/<slug>. Se consulta la Storefront API
//     en cada build (2026-12-02): una marca recién publicada cambia sus 301 de
//     listado a ficha en el siguiente deploy, sin tocar el mapa. El modelo sale del
//     SKU que build-oxatis-map.py encontró en el maestro o, si no, de buscar en el
//     slug viejo cualquier SKU publicado. Sin red (o con --sin-shopify, que usa
//     `predev`) se usa la última foto, data/redirects/fichas-oxatis.json.
//   · Modelo no publicado: a su modelo nuevo o al similar publicado más cercano
//     (data/redirects/oxatis-similares.json, mientras ese SKU siga publicado); sin
//     similar, a la página de su marca. Marcas "solo PDF" (Baños, Vapor…): a la
//     página de su marca, que es donde vive su catálogo.
//   · Líneas que ya no se venden (jardín, muebles, pasto artificial…): 410 Gone.
//   · Familia (macro/sub1/sub2): se recorta al nivel más profundo que ya tenga
//     página (tipo → subcategoría → macro), así nunca apunta a un 404. Si el tipo
//     no tiene página propia pero sí tile en el riel de su subcategoría, el
//     destino lleva `?tipo=<tile>` (el filtro se aplica en el cliente; el canónico
//     sigue siendo la subcategoría).
//   · Listas de precios (data/listas-precios.json): a su URL permanente
//     /listas-de-precios/<slug>.pdf, que sirve la edición vigente.
//   · Otros PDFs (data/redirects/pdfs-legacy.json): a su URL de Shopify Files
//     cuando se captura; si no, al listado de su familia.
//
// Entradas: data/redirects/{oxatis-auto,oxatis-similares,oxatis-manual,pdfs-legacy,palabras-clave}.json,
// data/listas-precios.json, data/marcas.json, preview/*.html, lib/filtrosPlp.ts y
// la Storefront API de Shopify (productos publicados).

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const DIR = join(ROOT, "data", "redirects");
const leer = (ruta) => JSON.parse(readFileSync(ruta, "utf8"));
const SIN_SHOPIFY = process.argv.includes("--sin-shopify");

const LISTAS = "/marcas#listas-de-precios";
// Destino especial: proxy.ts responde 410 Gone (línea dada de baja) en vez de 301.
const BAJA = "410";
// Familias de la taxonomía vieja que ya no se venden (ver más abajo).
const LINEAS_BAJA = new Set(["exterior"]);

// --- Páginas que existen hoy --------------------------------------------------
const preview = readdirSync(join(ROOT, "preview"));
const fichas = new Set(
  preview
    .filter((f) => f.startsWith("producto-") && f.endsWith(".html"))
    .map((f) => f.slice("producto-".length, -".html".length))
);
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

// Tiles del riel de cada página (href="?tipo=<slug>"): filtran en la misma página.
// Solo los de su propio <main>; el mega-menú trae los de todas.
const tilesDe = (archivo) =>
  new Set([...readFileSync(join(ROOT, "preview", archivo), "utf8").matchAll(/href="\?tipo=([a-z0-9-]+)"/g)].map((m) => m[1]));
const tilesSub = new Map([...subcats].map((s) => [s, tilesDe(`subcategoria-${s.replace("/", "--")}.html`)]));
const tilesMacro = new Map([...macros].map((m) => [m, tilesDe(`categoria-${m}.html`)]));
// Slug de la taxonomía vieja → slug del tile cuando no coinciden.
const TILE_ALIAS = {
  griferia: "monomandos",
  "accesorios-banos": "accesorios-de-banos",
  lavasecadoras: "lavasecadoras-2-en-1",
  exprimidores: "exprimidor-de-citricos",
};
const conTile = (ruta, tiles, slug) => {
  const t = TILE_ALIAS[slug] ?? slug;
  return slug && tiles?.has(t) ? `${ruta}?tipo=${t}` : ruta;
};

/** Familia de la taxonomía → la página existente más profunda (o null). */
function resolverFamilia(familia, filtro) {
  if (!familia) return null;
  if (familia.startsWith("/")) return familia;
  const [a, b, c] = familia.split("/");
  if (c && tipos.has(`${a}/${b}/${c}`))
    return `/productos/${a}/${b}/${c}${filtro ? `?f=${filtro}` : ""}`;
  if (b && subcats.has(`${a}/${b}`)) return conTile(`/productos/${a}/${b}`, tilesSub.get(`${a}/${b}`), c);
  if (macros.has(a)) return conTile(`/productos/${a}`, tilesMacro.get(a), b);
  return null;
}

// --- Marcas -------------------------------------------------------------------
const normSku = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const marcas = leer(join(ROOT, "data", "marcas.json")).marcas;
const marcaPorClave = new Map();
for (const m of marcas) for (const k of [m.slug, m.nombre]) if (normSku(k).length >= 3) marcaPorClave.set(normSku(k), m);

/** Marca nombrada en el slug viejo ("…-marca-subzero-modelo-…"); la de después de
 *  "marca" gana, si no la primera que aparezca (ventanas de 1–3 palabras). */
function marcaDeSlug(toks) {
  const i = toks.indexOf("marca");
  const desde = i >= 0 ? [i + 1, 0] : [0];
  for (const ini of desde)
    for (let a = ini; a < toks.length; a++)
      for (let largo = 3; largo >= 1; largo--) {
        const m = marcaPorClave.get(toks.slice(a, a + largo).join(""));
        if (m) return m;
      }
  return null;
}

// --- Fichas publicadas en Shopify --------------------------------------------
/** Mismo slug que la ficha (slugDeSku en lib/shopify/catalogoVivo.ts). */
const slugDeSku = (sku) =>
  sku.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9.-]+/g, "-");
/** Lo que acepta la ruta /producto/[slug] (slugValido): lo demás daría 404. */
const slugValido = (slug) => /^[a-z0-9][a-z0-9.-]{2,39}$/.test(slug);

function variablesDeEntorno() {
  const env = { ...process.env };
  const local = join(ROOT, ".env.local");
  if (existsSync(local))
    for (const linea of readFileSync(local, "utf8").split("\n")) {
      const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !env[m[1]]) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  return env;
}

/** normSku de cada variante publicada → { slug de la ficha, marca (Vendor) }. */
async function skusPublicados() {
  const env = variablesDeEntorno();
  const dominio = env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN;
  const token = env.SHOPIFY_STOREFRONT_API_TOKEN;
  if (!dominio || !token) throw new Error("sin token de Storefront");
  const version = env.SHOPIFY_STOREFRONT_API_VERSION || "2026-07";
  const consulta = `query($after: String) { products(first: 250, after: $after) {
    pageInfo { hasNextPage endCursor } nodes { vendor variants(first: 250) { nodes { sku } } } } }`;
  const skus = new Map();
  let after = null;
  do {
    const r = await fetch(`https://${dominio}/api/${version}/graphql.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Shopify-Storefront-Access-Token": token },
      body: JSON.stringify({ query: consulta, variables: { after } }),
      signal: AbortSignal.timeout(30000),
    });
    const j = await r.json();
    if (!r.ok || j.errors || !j.data) throw new Error(`Shopify: ${JSON.stringify(j.errors ?? r.status)}`);
    for (const p of j.data.products.nodes) {
      const vs = p.variants.nodes.map((v) => v.sku).filter(Boolean);
      if (!vs.length) continue;
      // La ficha es la de la primera variante; el SKU de un color lleva a ella.
      const slug = slugDeSku(vs[0]);
      if (!slugValido(slug)) continue;
      for (const v of vs) if (!skus.has(normSku(v))) skus.set(normSku(v), { slug, marca: normSku(p.vendor) });
    }
    after = j.data.products.pageInfo.hasNextPage ? j.data.products.pageInfo.endCursor : null;
  } while (after);
  if (skus.size < 100) throw new Error(`Shopify devolvió solo ${skus.size} SKUs`);
  return skus;
}

/** Misma búsqueda que build-oxatis-map.py (buscar_sku), contra lo publicado. Se
 *  prueba también con la bisagra a una letra: OXATIS escribía "cl3650r-s-t-rh" y
 *  Shopify tiene "CL3650R/S/T/R" (Sub-Zero, 2026-11-10). */
function buscarSku(toks, skus) {
  const a = buscarSkuEn(toks, skus);
  const bisagra = toks.map((t) => (t === "rh" ? "r" : t === "lh" ? "l" : t));
  const b = bisagra.some((t, i) => t !== toks[i]) ? buscarSkuEn(bisagra, skus) : null;
  return b && (!a || b.length > a.length) ? b : a;
}

function buscarSkuEn(toks, skus) {
  const k = toks.indexOf("modelo") + 1;
  if (k > 0)
    for (let j = Math.min(k + 5, toks.length); j > k; j--) {
      const n = toks.slice(k, j).join("");
      if (skus.has(n)) return n;
    }
  let mejor = null;
  for (let i = 0; i < toks.length; i++)
    for (let j = i + 1; j <= Math.min(i + 5, toks.length); j++) {
      const n = toks.slice(i, j).join("");
      // Claves cortas o sin letra+dígito chocan con palabras del slug ("acero", "36").
      if (n.length >= 5 && /[a-z]/.test(n) && /\d/.test(n) && skus.has(n) && (!mejor || n.length > mejor.length)) mejor = n;
    }
  return mejor;
}

/** Palabras del slug viejo (mismo recorte que build-oxatis-map.py). */
function tokens(ruta) {
  let slug = ruta.replace(/^\//, "");
  if (slug.startsWith("es/product/")) slug = slug.slice("es/product/".length);
  return slug.replace(/-c\d+x\d+$/, "").split(/[_-]+/).filter(Boolean);
}

// --- Construcción del mapa ----------------------------------------------------
const mapa = {};
const stats = { ficha: 0, similar: 0, marca: 0, baja: 0, otraMarca: [], listado: 0, manual: 0, pdf: 0, pdfPendiente: 0, sinPagina: [] };

const auto = leer(join(DIR, "oxatis-auto.json"));

// Ruta vieja → ficha publicada. La foto (fichas-oxatis.json) se reescribe solo si
// cambió, ordenada y sin fecha, para que git solo la marque cuando hay algo nuevo.
const FOTO = join(DIR, "fichas-oxatis.json");
let aFicha;
let origenFichas = "Shopify";
let publicados = null; // normSku publicados (null sin red: se confía en la foto)
try {
  if (SIN_SHOPIFY) throw new Error("--sin-shopify");
  const skus = await skusPublicados();
  publicados = skus;
  aFicha = {};
  for (const [ruta, e] of Object.entries(auto)) {
    // Gana la coincidencia más larga: la pareja "FPRU19F8WF-FPFU19F8WF" sobre el
    // refrigerador solo, cuando el slug trae los dos modelos.
    const hallado = buscarSku(tokens(ruta), skus);
    let n = e.s && skus.has(e.s) && (!hallado || e.s.length >= hallado.length) ? e.s : hallado;
    // OXATIS truncaba el slug ("…-modelos-fpru19f8wf-f-c2x…"): en una pareja/combo,
    // si está publicada la pareja que empieza con ese modelo, va a la pareja.
    const toks = tokens(ruta);
    if (n && (toks.includes("pareja") || toks.includes("combo")) && toks[0] !== "trim") {
      const pareja = [...skus.keys()].find((k) => k.startsWith(n) && k.length >= n.length + 6);
      if (pareja) n = pareja;
    }
    // Clave corta o solo números ("598", "3719"): si el slug nombra una marca, el
    // modelo hallado tiene que ser de esa marca. Las claves largas no se revisan:
    // el grupo Mabe publica GE/IO Mabe con otro Vendor y el modelo sí es el mismo.
    const marca = n && (n.length < 6 || !/[a-z]/.test(n)) && marcaDeSlug(toks);
    if (marca && ![normSku(marca.nombre), normSku(marca.slug)].includes(skus.get(n).marca)) {
      stats.otraMarca.push(`${ruta} → ${skus.get(n).slug}`);
      continue;
    }
    if (n) aFicha[ruta] = skus.get(n).slug;
  }
  const nuevo = JSON.stringify(
    { _nota: "GENERADO por scripts/build-redirects.mjs: URL vieja de OXATIS → ficha publicada en Shopify. Respaldo para builds sin red.", fichas: Object.fromEntries(Object.entries(aFicha).sort()) },
    null,
    1,
  ) + "\n";
  if (!existsSync(FOTO) || readFileSync(FOTO, "utf8") !== nuevo) writeFileSync(FOTO, nuevo);
} catch (error) {
  origenFichas = `foto (${error.message})`;
  aFicha = existsSync(FOTO) ? leer(FOTO).fichas : {};
  if (!SIN_SHOPIFY) console.warn(`[redirects] ⚠ Sin catálogo de Shopify: ${error.message}. Se usa ${FOTO}.`);
}

// Modelo viejo sin ficha → su modelo nuevo o el similar publicado (misma marca,
// tipo, ancho y combustible); sin similar, la página de su marca (Carla,
// 2026-12-02). Lista revisable en docs/REDIRECTS-SUCESORES-Y-SIMILARES.csv.
const similares = leer(join(DIR, "oxatis-similares.json")).rutas;

for (const [ruta, e] of Object.entries(auto)) {
  const ficha = aFicha[ruta] ?? (e.s && fichas.has(e.s) ? e.s : null);
  if (ficha) {
    mapa[ruta] = `/producto/${ficha}`;
    stats.ficha++;
    continue;
  }
  const sim = similares[ruta];
  if (sim?.slug && (!publicados || publicados.get(normSku(sim.sku))?.slug === sim.slug)) {
    mapa[ruta] = `/producto/${sim.slug}`;
    stats.similar++;
    continue;
  }
  if (sim?.marca) {
    mapa[ruta] = `/marcas/${sim.marca}`;
    stats.marca++;
    continue;
  }
  // Líneas que HOMEA ya no vende (jardín: pasto y plantas artificiales, muebles,
  // macetas, lámparas, nebulización…; en la taxonomía vieja son la familia
  // "exterior" a secas): 410 Gone, sin redirect. Carla, 2026-12-02: "ya no
  // vendemos nada de eso, elimínalo, no queremos que nos escriban por productos
  // que ya no vendemos".
  if (e.t && LINEAS_BAJA.has(e.t) && !e.s) {
    mapa[ruta] = BAJA;
    stats.baja++;
    continue;
  }
  // Modelo sin ficha de una marca "solo PDF": su página de marca. Las campañas
  // ("buen-fin-2025-wolf") se quedan en /ofertas aunque nombren una marca (Carla,
  // 2026-12-02: lo de ofertas o descuentos va a la página de ofertas).
  const marca = e.s && marcaDeSlug(tokens(ruta));
  if (marca && marca.canal === "pdf") {
    mapa[ruta] = `/marcas/${marca.slug}`;
    stats.marca++;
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
  .claves.map(([clave, familia, filtro]) => [clave, LINEAS_BAJA.has(familia) ? BAJA : resolverFamilia(familia, filtro)])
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
  `[redirects] ${Object.keys(mapa).length} rutas · ficha ${stats.ficha} (${origenFichas}) · sucesor/similar ${stats.similar} · marca ${stats.marca} · baja 410 ${stats.baja} · listado ${stats.listado} · ` +
    `manual ${stats.manual} · pdf ${stats.pdf} (pendientes ${stats.pdfPendiente}) · ` +
    `sin página ${stats.sinPagina.length} · fichas del preview ${fichas.size}`
);
if (stats.otraMarca.length)
  console.log(`[redirects] ${stats.otraMarca.length} modelos hallados de otra marca (van a su listado):\n  ${stats.otraMarca.slice(0, 15).join("\n  ")}`);
