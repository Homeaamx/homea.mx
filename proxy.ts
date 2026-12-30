// Redirects 301 de la migración OXATIS → sitio nuevo (Next 16: "proxy", antes middleware).
//
// Solo corre en URLs con forma de OXATIS (ver `config.matcher`); el resto del sitio
// no pasa por aquí. Los redirects fijos de next.config.js se evalúan ANTES que esto,
// así que los ~70 de categoría que ya existen siguen igual.
//
// El mapa (data/redirects/oxatis-map.json) lo genera scripts/build-redirects.mjs en
// cada build: ficha de producto si ya existe, si no el listado de su familia, y PDFs
// a Shopify Files cuando tengan URL. Las líneas que ya no se venden responden 410. Detalle: docs/PLAN-REDIRECTS-MIGRACION.md §7.

import { NextResponse, type NextRequest } from "next/server";

import marcasJson from "@/data/marcas.json";
import mapa from "@/data/redirects/oxatis-map.json";

const { destinos, rutas, claves } = mapa as unknown as {
  destinos: string[];
  rutas: Record<string, number>;
  claves: [string, number][];
};

/** Parámetros de atribución que sobreviven al 301: Google Ads (gclid, gbraid,
 *  wbraid, gad_*), utm_*, Meta (fbclid), Microsoft (msclkid) y el enlazador _gl. */
const RASTREO = /^(gclid|gclsrc|gbraid|wbraid|dclid|gad_[a-z_]+|utm_[a-z_]+|fbclid|msclkid|_gl)$/i;

/** Misma normalización que scripts/build-oxatis-map.py (norm_ruta). */
function normalizar(pathname: string, params: URLSearchParams): string {
  let ruta = pathname.toLowerCase();
  try {
    ruta = decodeURIComponent(ruta);
  } catch {
    // %-encoding inválido: se usa tal cual.
  }
  // Enlaces copiados de resultados de Google: "/tarja-…-c2x37425862&sa=U".
  ruta = ruta.replace(/&[a-z]+=.*$/, "");
  if (ruta.startsWith("/mobile/")) ruta = ruta.slice("/mobile".length);
  if (ruta.length > 1) ruta = ruta.replace(/\/+$/, "");
  if (ruta.endsWith(".asp")) {
    for (const [k, v] of params) {
      const clave = k.toLowerCase();
      if ((clave === "id" || clave === "pageid") && v) return `${ruta}?${clave}=${v.toLowerCase()}`;
    }
  }
  return ruta;
}

/** Fichas/categorías viejas que no están en el inventario: por palabra clave del slug
 *  (la que aparece más al inicio; si empatan, la más larga). */
function porPalabraClave(ruta: string): string | undefined {
  const slug =
    "-" +
    ruta
      .replace(/^\/(es\/product\/)?/, "")
      .replace(/-c\d+x\d+$/, "")
      .replace(/[_-]+/g, "-");
  let mejor: { pos: number; len: number; destino: string } | undefined;
  for (const [clave, i] of claves) {
    const pos = slug.indexOf("-" + clave);
    if (pos < 0) continue;
    if (!mejor || pos < mejor.pos || (pos === mejor.pos && clave.length > mejor.len)) {
      mejor = { pos, len: clave.length, destino: destinos[i] };
    }
  }
  return mejor?.destino;
}

/** Slugs de /marcas/<slug>, los más largos primero ("ge-profile" antes que "ge"). */
const MARCAS = (marcasJson as unknown as { marcas: { slug: string }[] }).marcas
  .map((m) => m.slug)
  .sort((a, b) => b.length - a.length);

/** La marca que aparece en un nombre (slug de ficha o nombre de PDF): primero con
 *  guiones ("-pitt-cooking-"); si no, pegada ("iomabe", "gasmabelavadora") solo
 *  para marcas de 4+ letras, para no confundir siglas cortas. */
function marcaEn(nombre: string): string | undefined {
  const conGuiones = "-" + nombre.replace(/[^a-z0-9]+/g, "-") + "-";
  const pegado = nombre.replace(/[^a-z0-9]+/g, "");
  return (
    MARCAS.find((m) => conGuiones.includes("-" + m + "-")) ??
    Object.keys(ALIAS).find((a) => conGuiones.includes("-" + a + "-"))?.replace(/.+/, (a) => ALIAS[a]) ??
    Object.keys(ALIAS).find((a) => pegado.includes(a))?.replace(/.+/, (a) => ALIAS[a]) ??
    MARCAS.find((m) => m.replace(/-/g, "").length >= 4 && pegado.includes(m.replace(/-/g, "")))
  );
}

/** Cómo aparece la marca en los nombres de OXATIS cuando no coincide con su slug. */
const ALIAS: Record<string, string> = { kele: "kele-master-sinks", profile: "ge-profile" };

/** PDFs viejos que se reconocen por el nombre y no son de una marca vigente
 *  (404 reales vistos en Vercel el 2026-12-30). */
const PDFS: [RegExp, string][] = [
  [/muebles/, "410"],
  [/instalacion/, "/servicio-post-venta"],
  [/minisplit/, "/guias/aire-acondicionado/guia-de-compra/guia-compra-minisplits"],
  [/chimenea|etanol/, "/productos/chimeneas-y-calentadores"],
  [/u-line/, "/productos/cocina-y-bar/refrigeracion"],
  [/asko/, "/productos/cocina-y-bar/lavavajillas"],
  [/grohe/, "/productos/banos"],
];

/** Categorías viejas que quedaron sin familia en el mapa. */
const CATEGORIAS: [RegExp, string][] = [
  [/^\/(jardn|palapas|palmeras)-/, "410"],
  [/^\/(novedades|otros)-c\d/, "/"],
  [/^\/accesorios-y-complementos-c\d/, "/productos/exterior/asadores-y-hornos"],
  [/^\/(profesionales|sin-extraible)-c\d/, "/productos/cocina-y-bar"],
];

/** Respaldo para URLs de OXATIS posteriores al inventario de junio (Search
 *  Console sep–dic 2026, Carla 2026-12-04): landings de promoción → /ofertas
 *  (su regla para promociones), búsquedas → inicio, PDFs y fichas → la página de
 *  su marca cuando el nombre la trae. Lo que no encaja sigue en 404. */
function respaldo(ruta: string): string | undefined {
  const categoria = CATEGORIAS.find(([patron]) => patron.test(ruta));
  if (categoria) return categoria[1];
  if (ruta.startsWith("/pbcpplayer.asp")) return "/ofertas";
  // Carrito y pago de OXATIS (/PBSCPaymentForm.asp?SCReferer=confirm, reportado por un
  // cliente el 2026-12-30) → carrito nuevo. PBSCCatalog y PBSCBrands son el catálogo y
  // las marcas (ya van en el mapa, que se consulta antes).
  if (/^\/pb(sc(?!catalog|brands)|shoppingcart|abscart)[a-z]*\.asp/.test(ruta)) return "/mi-carrito";
  // Cualquier otra página de sistema de OXATIS (búsqueda, cuenta, pedidos, …) → inicio.
  if (/^\/([pm]b[a-z]+|sitemap)\.asp/.test(ruta)) return "/";
  if (ruta.startsWith("/files/") && ruta.endsWith(".pdf")) {
    const nombre = ruta.slice(ruta.lastIndexOf("/") + 1, -4);
    const regla = PDFS.find(([patron]) => patron.test(nombre));
    if (regla) return regla[1];
    const m = marcaEn(nombre);
    // Sin marca en el nombre (casi todos son números) se manda a /marcas:
    // quien abre un PDF viejo de HOMEA buscaba una lista de precios o un catálogo.
    return m ? `/marcas/${m}` : "/marcas";
  }
  if (/-c\d+x\d+$/.test(ruta) || ruta.startsWith("/es/product/")) {
    const m = marcaEn(ruta.replace(/^\/(es\/product\/)?/, "").replace(/-c\d+x\d+$/, ""));
    return m ? `/marcas/${m}` : undefined;
  }
  return undefined;
}

/** Marca del mapa para una línea que HOMEA ya no vende (scripts/build-redirects.mjs). */
const BAJA = "410";

/** 410 Gone: Google la saca del índice más rápido que un 404 y no se manda a
 *  nadie a otra página a preguntar por algo que ya no se vende (Carla, 2026-12-02). */
function lineaDadaDeBaja() {
  const html = `<!doctype html><html lang="es-MX"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Producto descontinuado · HOMEA</title>
<style>
@font-face{font-family:Newsreader;src:url(/fonts/Newsreader-Roman-latin.woff2) format("woff2");font-display:swap}
@font-face{font-family:Montserrat;src:url(/fonts/Montserrat-Roman-latin.woff2) format("woff2");font-weight:100 900;font-display:swap}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F7F3EC;color:#1E1914;font-family:Montserrat,system-ui,sans-serif}
main{max-width:34rem;padding:3rem 1.5rem;text-align:center}
p.eyebrow{font-weight:600;font-size:13px;letter-spacing:.22em;text-transform:uppercase;color:#76603B;margin:0 0 1.25rem}
h1{font-family:Newsreader,Georgia,serif;font-weight:400;font-size:clamp(2rem,5vw,2.75rem);line-height:1.15;margin:0 0 1rem}
p{line-height:1.6;margin:0 0 2rem}
a{display:inline-block;margin:0 .5rem .75rem;padding:.9rem 1.6rem;border:1px solid #1E1914;color:#1E1914;text-decoration:none;font-weight:600;font-size:13px;letter-spacing:.12em;text-transform:uppercase}
a.primario{background:#1E1914;color:#F7F3EC}
</style></head><body><main>
<p class="eyebrow">HOMEA</p>
<h1>Esta línea ya no forma parte de nuestro catálogo</h1>
<p>Dejamos de vender este producto. Te invitamos a conocer nuestros electrodomésticos y equipamiento premium para cocina, exterior y lavandería.</p>
<a class="primario" href="/productos/cocina-y-bar">Ver catálogo</a><a href="/">Ir al inicio</a>
</main></body></html>`;
  return new Response(html, {
    status: 410,
    headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex", "Cache-Control": "public, max-age=3600" },
  });
}

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const ruta = normalizar(pathname, searchParams);

  // /Marcas de OXATIS → /marcas (Carla, 2026-12-29). No va en next.config.js porque ahí
  // las rutas no distinguen mayúsculas y /marcas se redirigiría a sí misma.
  if (/^\/marcas(\/|$)/i.test(pathname)) {
    const minusculas = pathname.toLowerCase();
    if (minusculas === pathname) return NextResponse.next();
    const url = request.nextUrl.clone();
    url.pathname = minusculas;
    return NextResponse.redirect(url, 301);
  }

  let destino = ruta in rutas ? destinos[rutas[ruta]] : undefined;
  if (!destino && (/-c\d+x\d+$/.test(ruta) || ruta.startsWith("/es/product/")))
    destino = porPalabraClave(ruta);
  // Categorías del formato más viejo (/es/list/category/hornos-electricos, /tags/…).
  if (!destino && /^\/(es\/list|tags)\//.test(ruta))
    destino = porPalabraClave("/" + ruta.slice(ruta.lastIndexOf("/") + 1)) ?? "/productos/cocina-y-bar";
  if (!destino) destino = respaldo(ruta);
  // Fotos de producto de OXATIS → la foto vigente del mismo modelo (Google Images).
  if (!destino && /^\/files\/\d+\/img\/.+\.(jpe?g|png|gif|webp)$/.test(ruta)) {
    const archivo = encodeURIComponent(ruta.slice(ruta.lastIndexOf("/") + 1));
    return NextResponse.rewrite(new URL(`/api/foto-oxatis/${archivo}`, request.url));
  }
  if (!destino) return NextResponse.next(); // → 404 normal del sitio
  if (destino === BAJA) return lineaDadaDeBaja();

  // URL limpia: se descarta el query viejo (?PGFLngID=2, ?ID=…); el destino trae
  // su propio ?f= cuando aplica. Lo que NO se descarta son los parámetros de
  // campaña: sin el gclid, Google Ads y GA4 pierden la atribución del clic
  // pagado que cae en una URL vieja (Carla, 2026-12-04).
  const url = destino.startsWith("http") ? new URL(destino) : new URL(destino, request.url);
  for (const [k, v] of searchParams) {
    if (RASTREO.test(k) && !url.searchParams.has(k)) url.searchParams.append(k, v);
  }
  return NextResponse.redirect(url, 301);
}

export const config = {
  matcher: [
    // Fichas y categorías: /<slug>-c102x3177452, /<slug>-c2x19221770, …
    "/:slug((?:.*)-[cC]\\d+[xX]\\d+)",
    "/:slug((?:.*)-[cC]\\d+[xX]\\d+)/",
    // Las mismas con basura de Google pegada: …-c2x37425862&sa=U.
    "/:slug((?:.*)-[cC]\\d+[xX]\\d+&.*)",
    // Fichas del formato más viejo: /es/product/<slug>.
    "/es/product/:rest*",
    // Categorías del formato más viejo.
    "/es/list/:rest*",
    "/tags/:rest*",
    // PDFs viejos y versión móvil de OXATIS.
    "/:dir(files|Files|FILES)/:rest*",
    "/:dir(mobile|Mobile|MOBILE)/:rest*",
    // /Marcas con mayúsculas.
    "/:marcas(Marcas|MARCAS)/:rest*",
    // Páginas .asp / .htm / .html de OXATIS (las .html del preview ya las atrapa next.config).
    "/:pagina((?:.*)\\.(?:asp|ASP|htm|HTM|html|HTML))",
  ],
};
