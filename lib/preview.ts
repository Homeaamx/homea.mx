// Carga e integra las páginas estáticas del preview (preview/*.html) dentro del
// front-end Next.js, reutilizando su markup tal cual (máxima fidelidad).
// - Extrae nav/footer (chrome compartido) y el contenido principal de cada página.
// - Reescribe rutas de assets a /assets y enlaces .html a rutas limpias.
// - Quita el <script src="v2.js"> (se carga una sola vez, global) — el JSON inline
//   (#hero-data) se conserva para que v2.js lo lea.

import { readdirSync, readFileSync } from "fs";
import { join } from "path";

import { SITE_NAME } from "@/lib/site";

const PREVIEW_DIR = join(process.cwd(), "preview");

// Prefijo de las páginas de categoría del preview (categoria-<slug>.html).
const CATEGORIA_PREFIX = "categoria-";
// Prefijo de las páginas de subcategoría nivel 1
// (subcategoria-<categoria>--<subcategoria>.html → /productos/<categoria>/<subcategoria>).
const SUBCATEGORIA_PREFIX = "subcategoria-";
const SUBCATEGORIA_SEP = "--";
// Prefijo de las fichas de producto del preview (producto-<slug>.html).
const PRODUCTO_PREFIX = "producto-";
// Prefijo de las páginas de marca (marca-<slug>.html → /marcas/<slug>). No existe
// tal archivo en preview/: la página la genera app/marcas/[marca]/page.tsx desde
// data/marcas.json. El nombre solo sirve para enlazarla desde el HTML del preview
// (los tiles de marcas.html y el mega-menú de home.html).
const MARCA_PREFIX = "marca-";

// Mapeo de páginas del preview → rutas del sitio.
const LINK_MAP: Record<string, string> = {
  "home.html": "/",
  "marcas.html": "/marcas",
  "producto.html": "/producto",
  "b2b.html": "/proyectos",
  "nosotros.html": "/nosotros",
  "contacto.html": "/contacto",
  "herramientas.html": "/herramientas",
  "garantias-instalacion.html": "/garantias-instalacion",
  "preguntas-frecuentes.html": "/preguntas-frecuentes",
  "envios-y-entregas.html": "/envios-y-entregas",
  "servicio-post-venta.html": "/servicio-post-venta",
  "cambios-devoluciones-y-cancelaciones.html": "/cambios-devoluciones-y-cancelaciones",
  "guias.html": "/guias",
  "ofertas.html": "/ofertas",
  "wishlist.html": "/wishlist",
  "mi-proyecto.html": "/mi-proyecto",
  // No hay índice /productos todavía → cae a la home.
  "coleccion.html": "/",
};

function readPreview(file: string): string {
  return readFileSync(join(PREVIEW_DIR, file), "utf8");
}

/** Un archivo .html del preview → su ruta en el sitio. */
function mapTarget(file: string): string {
  if (file.startsWith(SUBCATEGORIA_PREFIX)) {
    // 2 segmentos → Subcategoría 1; 3 → Subcategoría 2 con página propia
    // (subcategoria-cocina-y-bar--refrigeracion--refrigeradores.html →
    //  /productos/cocina-y-bar/refrigeracion/refrigeradores).
    const segmentos = file
      .slice(SUBCATEGORIA_PREFIX.length)
      .split(SUBCATEGORIA_SEP);
    return `/productos/${segmentos.join("/")}`;
  }
  if (file.startsWith(CATEGORIA_PREFIX))
    return `/productos/${file.slice(CATEGORIA_PREFIX.length)}`;
  if (file.startsWith(PRODUCTO_PREFIX))
    return `/producto/${file.slice(PRODUCTO_PREFIX.length)}`;
  if (file.startsWith(MARCA_PREFIX))
    return `/marcas/${file.slice(MARCA_PREFIX.length)}`;
  return LINK_MAP[`${file}.html`] ?? "#";
}

/** Rutas relativas de assets → absolutas desde /public. */
function rewriteAssets(s: string): string {
  return s.replace(/([="'(\s])assets\//g, "$1/assets/");
}

// Todos los <script> (con atributos y cuerpo capturados). Global → resetear lastIndex.
const RE_SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;

/** ¿El <script> es JS ejecutable? (sin type, o type js/module). Los application/json
 *  (p. ej. #hero-data, JSON-LD) NO lo son y deben quedarse en el HTML. */
function isExecutableJs(attrs: string): boolean {
  const m = attrs.match(/\btype\s*=\s*["']([^"']*)["']/i);
  if (!m) return true;
  const t = m[1].trim().toLowerCase();
  return (
    t === "" ||
    t === "text/javascript" ||
    t === "application/javascript" ||
    t === "module"
  );
}

/** Reescribe enlaces internos (.html → ruta) y rutas de assets (→ /assets).
 *  Quita los <script> de JS ejecutable (externos e inline): v2.js se carga global
 *  y el JS inline de página se re-inyecta vía next/script (ver getScripts). Los
 *  scripts de datos (application/json / ld+json) se conservan. */
function rewrite(html: string): string {
  // Enlaces internos *.html → rutas limpias (conserva ?query y #fragmento).
  html = html.replace(
    /href="([a-z0-9-]+)\.html(\?[^"#]*)?(#[^"]*)?"/gi,
    (_m, file: string, query = "", frag = "") =>
      `href="${mapTarget(file)}${query || ""}${frag || ""}"`
  );
  html = rewriteAssets(html);
  // Los scripts de datos se conservan, pero con sus enlaces "*.html" reescritos:
  // el JSON del hero (#hero-data) trae p. ej. "btnPUrl":"ofertas.html", que sin
  // esto caía en /ofertas.html → redirect.
  html = html.replace(RE_SCRIPT, (m, attrs: string) =>
    isExecutableJs(attrs)
      ? ""
      : m.replace(/"([a-z0-9-]+)\.html(#[^"]*)?"/gi, (_m, file: string, frag = "") =>
          `"${mapTarget(file)}${frag || ""}"`
        )
  );
  return html;
}

function bodyInner(html: string): string {
  const afterOpen = html.split(/<body[^>]*>/i)[1] ?? html;
  return afterOpen.split(/<\/body>/i)[0] ?? afterOpen;
}

const RE_NAV = /<div class="ubar">[\s\S]*?<\/nav>/i;
const RE_FOOTER = /<footer class="site-footer">[\s\S]*?<\/footer>/i;
const RE_WAFLOAT = /<a class="wa-float"[\s\S]*?<\/a>/i;

/** Nav + footer compartidos (extraídos del home; idénticos en todo el preview). */
export function getChrome(): { nav: string; footer: string } {
  const body = bodyInner(readPreview("home.html"));
  const nav = body.match(RE_NAV)?.[0] ?? "";
  const footer = body.match(RE_FOOTER)?.[0] ?? "";
  return { nav: rewrite(nav), footer: rewrite(footer) };
}

/** Contenido principal de una página del preview (sin nav, footer, wa-float ni scripts). */
export function getMain(file: string): string {
  let body = bodyInner(readPreview(file));
  body = body.replace(RE_NAV, "");
  body = body.replace(RE_FOOTER, "");
  body = body.replace(RE_WAFLOAT, "");
  return rewrite(body);
}

/** CSS de página: contenido de los <style> del <head> (assets reescritos).
 *  getMain sólo devuelve el <body>, así que este CSS hay que inyectarlo aparte. */
export function getStyles(file: string): string {
  const html = readPreview(file);
  const parts: string[] = [];
  const re = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) parts.push(m[1]);
  return rewriteAssets(parts.join("\n"));
}

/** JS inline de página: cuerpos de los <script> ejecutables sin src, concatenados.
 *  Se re-inyecta vía next/script porque dangerouslySetInnerHTML no ejecuta scripts.
 *  Reescribe los enlaces *.html embebidos en el JS (p. ej. hrefs de spotlights). */
export function getScripts(file: string): string {
  const html = readPreview(file);
  const parts: string[] = [];
  RE_SCRIPT.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = RE_SCRIPT.exec(html))) {
    const [, attrs, body] = m;
    if (/\bsrc\s*=/i.test(attrs)) continue; // externos (v2.js) → global en el layout
    if (!isExecutableJs(attrs)) continue; // datos (JSON/LD) → quedan en el HTML
    parts.push(body);
  }
  const js = parts.join("\n;\n");
  // Enlaces *.html embebidos en cadenas JS → rutas del sitio.
  return js.replace(/\b([a-z0-9-]+)\.html/gi, (_m, f: string) => mapTarget(f));
}

// El <title> del preview lleva la marca ("HOMEA — Cocina y Bar · Catálogo") porque
// el HTML también se abre suelto; en el sitio la marca la pone la plantilla del
// layout ("%s · HOMEA"). Se quita aquí para que no salga dos veces.
const RE_MARCA_TITULO = new RegExp(
  `^${SITE_NAME}\\s*[—–·|-]\\s*|\\s*[—–·|-]\\s*${SITE_NAME}$`,
  "g"
);

const ENTIDADES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

/** Texto HTML → texto plano. La metadata de Next vuelve a escapar lo que recibe:
 *  sin esto "Asadores &amp; Hornos" salía como "&amp;amp;" en el <title>. */
function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] !== "#") return ENTIDADES[e.toLowerCase()] ?? m;
    const cp = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return Number.isFinite(cp) ? String.fromCodePoint(cp) : m;
  });
}

/** Título del <title> de una página del preview (para metadata), sin la marca:
 *  la añade la plantilla de título de app/layout.tsx. */
export function getTitle(file: string): string | undefined {
  const m = readPreview(file).match(/<title>([^<]*)<\/title>/i);
  if (!m) return undefined;
  return decodeEntities(m[1]).trim().replace(RE_MARCA_TITULO, "").trim() || undefined;
}

/** <meta name="description"> de una página del preview (para metadata), si la trae. */
export function getDescription(file: string): string | undefined {
  const m = readPreview(file).match(/<meta\s+name="description"\s+content="([^"]*)"/i);
  return m ? decodeEntities(m[1]).trim() || undefined : undefined;
}

/** Nombres de los tiles del riel de una página del preview (<a class="subcat">). */
export function getTilesRiel(file: string): string[] {
  return [...getMain(file).matchAll(/<a class="subcat"[^>]*>[\s\S]*?<span class="lbl">([^<]+)<\/span>/g)].map((m) =>
    decodeEntities(m[1]).trim(),
  );
}

/** Texto del <h1> de una página del preview. */
export function getH1(file: string): string | undefined {
  const m = getMain(file).match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  return m ? decodeEntities(m[1].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim() || undefined : undefined;
}

/** Slugs de las páginas de categoría del preview (categoria-<slug>.html → <slug>). */
export function categoriaSlugs(): string[] {
  return readdirSync(PREVIEW_DIR)
    .filter((f) => f.startsWith(CATEGORIA_PREFIX) && f.endsWith(".html"))
    .map((f) => f.slice(CATEGORIA_PREFIX.length, -".html".length));
}

/** Nombre de archivo del preview para una slug de categoría. */
export function categoriaFile(slug: string): string {
  return `${CATEGORIA_PREFIX}${slug}.html`;
}

/** Pares {categoria, subcategoria} de las páginas de subcategoría nivel 1
 *  (subcategoria-<categoria>--<subcategoria>.html). */
export function subcategoriaParams(): {
  categoria: string;
  subcategoria: string;
}[] {
  return readdirSync(PREVIEW_DIR)
    .filter((f) => f.startsWith(SUBCATEGORIA_PREFIX) && f.endsWith(".html"))
    .map((f) => {
      const [categoria, subcategoria] = f
        .slice(SUBCATEGORIA_PREFIX.length, -".html".length)
        .split(SUBCATEGORIA_SEP);
      return { categoria, subcategoria };
    })
    .filter((p) => Boolean(p.categoria && p.subcategoria));
}

/** Nombre de archivo del preview para una página de subcategoría nivel 1. */
export function subcategoriaFile(
  categoria: string,
  subcategoria: string
): string {
  return `${SUBCATEGORIA_PREFIX}${categoria}${SUBCATEGORIA_SEP}${subcategoria}.html`;
}

/** Slugs de las fichas de producto del preview (producto-<slug>.html → <slug>). */
export function productoSlugs(): string[] {
  return readdirSync(PREVIEW_DIR)
    .filter((f) => f.startsWith(PRODUCTO_PREFIX) && f.endsWith(".html"))
    .map((f) => f.slice(PRODUCTO_PREFIX.length, -".html".length));
}

/** Nombre de archivo del preview para una slug de producto. */
export function productoFile(slug: string): string {
  return `${PRODUCTO_PREFIX}${slug}.html`;
}
