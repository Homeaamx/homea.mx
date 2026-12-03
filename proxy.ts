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

import mapa from "@/data/redirects/oxatis-map.json";

const { destinos, rutas, claves } = mapa as unknown as {
  destinos: string[];
  rutas: Record<string, number>;
  claves: [string, number][];
};

/** Misma normalización que scripts/build-oxatis-map.py (norm_ruta). */
function normalizar(pathname: string, params: URLSearchParams): string {
  let ruta = pathname.toLowerCase();
  try {
    ruta = decodeURIComponent(ruta);
  } catch {
    // %-encoding inválido: se usa tal cual.
  }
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

  let destino = ruta in rutas ? destinos[rutas[ruta]] : undefined;
  if (!destino && (/-c\d+x\d+$/.test(ruta) || ruta.startsWith("/es/product/")))
    destino = porPalabraClave(ruta);
  if (!destino) return NextResponse.next(); // → 404 normal del sitio
  if (destino === BAJA) return lineaDadaDeBaja();

  // URL limpia: se descarta el query viejo (?PGFLngID=2, ?ID=…); el destino trae
  // su propio ?f= cuando aplica.
  const url = destino.startsWith("http") ? new URL(destino) : new URL(destino, request.url);
  return NextResponse.redirect(url, 301);
}

export const config = {
  matcher: [
    // Fichas y categorías: /<slug>-c102x3177452, /<slug>-c2x19221770, …
    "/:slug((?:.*)-[cC]\\d+[xX]\\d+)",
    "/:slug((?:.*)-[cC]\\d+[xX]\\d+)/",
    // Fichas del formato más viejo: /es/product/<slug>.
    "/es/product/:rest*",
    // PDFs viejos y versión móvil de OXATIS.
    "/:dir(files|Files|FILES)/:rest*",
    "/:dir(mobile|Mobile|MOBILE)/:rest*",
    // Páginas .asp / .htm / .html de OXATIS (las .html del preview ya las atrapa next.config).
    "/:pagina((?:.*)\\.(?:asp|ASP|htm|HTM|html|HTML))",
  ],
};
