// buscar.ts — buscador de la lupa contra el catálogo PUBLICADO en Shopify.
//
// Sustituye al índice local (data/catalogo-index.json) como fuente del
// overlay: cada tecla consulta `search` de la Storefront API (canal Headless),
// así que aparece exactamente lo que está activo en Shopify — sin regenerar
// ningún índice al cargar una marca nueva. El contrato de salida
// (`ResultadoBusqueda`, `Pagina`) es el mismo que consumía el overlay, por lo que
// components/BuscadorOverlay.tsx no cambia.
//
// Plan B: si falta el token (entorno local sin .env) se usa el índice del CSV,
// como antes; si Shopify falla por red o token, se responde vacío (nunca
// productos en borrador ni precios viejos).

import "server-only";

import {
  buscar as buscarIndice,
  sugerir as sugerirIndice,
  POR_PAGINA,
  type Pagina,
  type ResultadoBusqueda,
} from "@/lib/catalogo";
import {
  buscarDestinos,
  coincide,
  esDeGuias,
  palabrasDe,
  vocabulario,
  vocabularioMarcas,
  type Destino,
} from "@/lib/buscarDestinos";
import { compacto, corregir, unirMarca } from "@/lib/tolerancia";
import { indiceGuias } from "@/lib/guiasIndice";
import { imagenDeDestino } from "@/lib/imagenDestino";
import { IMAGEN_RESPALDO } from "@/lib/imagenRespaldo";
import { todasLasMarcas } from "@/lib/marcas";
import { obtenerTipoCambio, type TipoCambio } from "@/lib/tipoCambio";

import { buscarVivo, precioPublico, type ProductoVivo } from "./catalogoVivo";
import { ErrorShopify } from "./cliente";
import { esAccesorio } from "./coleccionesWeb";
import { esImagenTecnica, nombreYSerie } from "./htmlCatalogo";

/** Se traen de una vez hasta 6 páginas: el overlay pagina en memoria. */
const MAX_RESULTADOS = POR_PAGINA * 6;

/* Vista del overlay (Carla, 2026-10-23): sin scroll y sin saturar. Si la
   búsqueda trae categorías, la primera página enseña 3 tarjetas de categoría y
   4 piezas; si no, 6 piezas. Las páginas siguientes, siempre 6. */
const MAX_TARJETAS = 3;
const PIEZAS_CON_TARJETAS = 4;
const PIEZAS_POR_PAGINA = 6;

/** Orden de las tarjetas: la marca que empieza por lo escrito, luego subcategorías y tipos,
 *  luego la categoría grande, las demás marcas y al final Guías. */
function tarjetas(q: string, destinos: Destino[]): Destino[] {
  const junto = compacto(q);
  const rango = (d: Destino) => {
    if (d.clase === "Marca" && (compacto(d.titulo) === junto || (junto.length >= 3 && compacto(d.titulo).startsWith(junto)))) return 0;
    if (esDeGuias(d)) return 4;
    if (d.clase === "Tipo" || (d.clase === "Categoría" && d.detalle !== "Ver la categoría en la tienda")) return 1;
    if (d.clase === "Categoría") return 2;
    return 3;
  };
  return destinos
    .map((d, i) => ({ d, i, r: rango(d) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .slice(0, MAX_TARJETAS)
    .map(({ d }) => ({ ...d, imagen: imagenDeDestino(d.href) }));
}

/** Página `n` de las piezas: la primera más corta cuando hay tarjetas. */
function paginar<T>(lista: T[], pagina: number, conTarjetas: boolean) {
  const primera = conTarjetas ? PIEZAS_CON_TARJETAS : PIEZAS_POR_PAGINA;
  const paginas = lista.length <= primera ? 1 : 1 + Math.ceil((lista.length - primera) / PIEZAS_POR_PAGINA);
  const actual = Math.min(Math.max(1, Math.trunc(pagina) || 1), paginas);
  const tam = actual === 1 ? primera : PIEZAS_POR_PAGINA;
  const desde = actual === 1 ? 0 : primera + (actual - 2) * PIEZAS_POR_PAGINA;
  return { paginas, actual, porPagina: tam, items: lista.slice(desde, desde + tam) };
}

export interface RespuestaBusqueda extends Pagina {
  /** SOLO el tramo que falta para completar lo tecleado ("gagg" → "enau"). */
  sugerencia: string | null;
  porPagina: number;
  /** Lo que se entendió cuando lo tecleado traía un error ("brilking" → "Broil King"). */
  correccion: string | null;
  /** Categorías, tipos y marcas que responden a la búsqueda (van arriba de las piezas). */
  destinos: Destino[];
}

const vacia = (destinos: Destino[] = []): RespuestaBusqueda => ({
  resultados: [],
  total: 0,
  pagina: 1,
  paginas: 1,
  porPagina: POR_PAGINA,
  sugerencia: null,
  correccion: null,
  destinos,
});

/**
 * Solo las piezas que de verdad responden a lo tecleado: título, marca, SKU,
 * tipo o valores de filtro. Shopify devuelve parecidos sin relación ("maytag"
 * → piezas Gaggenau); esos se descartan (Carla, 2026-10-21).
 */
function pertinentes(productos: ProductoVivo[], consulta: string, exacta = false): ProductoVivo[] {
  const tokens = palabrasDe(consulta);
  if (!tokens.length) return [];
  return productos.filter((p) =>
    coincide(tokens, [p.titulo, p.marca, p.sku, p.tipo, ...Object.values(p.filtros).flat()].join(" "), false, exacta),
  );
}

const dinero = (n: number) =>
  new Intl.NumberFormat("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

/** Minúsculas y sin acentos PRESERVANDO longitud (se corta por índice). */
function plano(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/** Miniatura del CDN de Shopify al tamaño que pinta el overlay (128 px, 2x). El
 *  overlay la pide directo al CDN de Shopify, sin el optimizador de Vercel. */
function miniatura(p: ProductoVivo): string {
  const img = p.imagenes.find((im) => !esImagenTecnica(im)) ?? p.imagenes[0];
  if (!img) return IMAGEN_RESPALDO.url;
  return `${img.url}${img.url.includes("?") ? "&" : "?"}width=256`;
}

function resultado(p: ProductoVivo, tc: TipoCambio): ResultadoBusqueda {
  const precio = precioPublico(p, tc);
  const { nombre, serie } = nombreYSerie(p.titulo);
  return {
    sku: p.sku,
    nombre,
    marca: p.marca,
    serie,
    imagen: miniatura(p),
    // Toda pieza publicada tiene ficha (app/producto/[slug], ISR bajo demanda).
    ficha: `/producto/${p.slug}`,
    precio: dinero(precio.venta),
    moneda: precio.moneda,
    enStock: p.enStock,
  };
}

/**
 * Shopify ya ordena por relevancia; aquí solo se corrige lo que un vendedor
 * esperaría: el SKU exacto manda ("BOP250612" es ESE modelo), luego los que
 * empiezan por lo tecleado, y los accesorios después de los equipos cuando el
 * título del equipo empieza igual ("horno" → hornos antes que charolas para hornos).
 */
function nivel(p: ProductoVivo, q: string): number {
  const sku = plano(p.sku);
  const nombre = plano(nombreYSerie(p.titulo).nombre);
  if (sku === q) return 0;
  if (sku.startsWith(q)) return 1;
  if (nombre.startsWith(q)) return 2;
  return esAccesorio(p) ? 4 : 3;
}

function ordenar(productos: ProductoVivo[], consulta: string): ProductoVivo[] {
  const q = plano(consulta.trim());
  return productos
    .map((p, i) => ({ p, i, n: nivel(p, q) }))
    .sort((a, b) => a.n - b.n || a.i - b.i)
    .map((x) => x.p);
}

/* ---------- Autocompletado en línea (ghost text) ------------------------- */

const STOPWORDS = new Set(["de", "del", "con", "y", "o", "a", "en", "para", "la", "el", "los", "las", "por", "sin"]);
const MAX_PALABRAS = 4;

/**
 * Misma idea que el diccionario de scripts/build-search-index.mjs, pero
 * calculado al vuelo sobre los resultados de ESTA consulta: marcas, SKUs y
 * n-gramas desde el inicio del nombre ("Refrigerador Empotrable con…"). Como
 * `search` ya completa la última palabra (`prefix: LAST`), los resultados de
 * "refri" son refrigeradores y la frase que los abre completa lo tecleado.
 */
function sugerirDe(consulta: string, productos: ProductoVivo[]): string | null {
  const escrito = consulta.trimStart();
  if (escrito.trim().length < 2 || !productos.length) return null;
  const clave = plano(escrito);

  const frases = new Map<string, { t: string; p: number }>();
  const sumar = (frase: string, peso: number) => {
    const limpia = frase.trim().replace(/\s+/g, " ");
    if (limpia.length < 3) return;
    const k = plano(limpia);
    const previo = frases.get(k);
    if (previo) previo.p += peso;
    else frases.set(k, { t: limpia, p: peso });
  };
  const vocab = new Map<string, { t: string; p: number }>();

  for (const p of productos) {
    const peso = esAccesorio(p) ? 1 : 4;
    sumar(p.marca, 3);
    sumar(p.sku, 1);
    const { nombre } = nombreYSerie(p.titulo);
    const palabras = nombre.split(/\s+/).filter(Boolean);
    for (let n = 1; n <= Math.min(MAX_PALABRAS, palabras.length); n++) {
      // Una sugerencia no debe terminar en preposición: "horno de" no ayuda.
      if (STOPWORDS.has(plano(palabras[n - 1]))) continue;
      sumar(palabras.slice(0, n).join(" "), peso);
    }
    for (const palabra of nombre.split(/[^\p{L}\p{N}]+/u)) {
      if (palabra.length < 4 || STOPWORDS.has(plano(palabra))) continue;
      const k = plano(palabra);
      const previo = vocab.get(k);
      if (previo) previo.p += peso;
      else vocab.set(k, { t: palabra, p: peso });
    }
  }

  const mejor = (
    candidatos: Map<string, { t: string; p: number }>,
    prefijo: string,
    largo: number,
  ): string | null => {
    const lista = [...candidatos.entries()]
      .filter(([k]) => k.startsWith(prefijo) && k.length > largo)
      .sort((a, b) => b[1].p - a[1].p || a[0].length - b[0].length);
    return lista.length ? lista[0][1].t.slice(largo) : null;
  };

  // 1. Frase completa del catálogo ("refri" → "gerador").
  const frase = mejor(frases, clave, escrito.length);
  if (frase) return frase;

  // 2. Última palabra suelta ("horno de va" → "por"): el título real es
  //    "Horno Combi-Vapor", así que como frase nunca empataría.
  const corte = escrito.lastIndexOf(" ");
  if (corte < 0) return null;
  const ultima = escrito.slice(corte + 1);
  if (ultima.length < 2) return null;
  return mejor(vocab, plano(ultima), ultima.length);
}

/** "gagg" → "Gaggenau": la marca del sitio cuyo nombre empieza por lo tecleado. */
function marcaDesdePrefijo(q: string): string | null {
  const clave = plano(q);
  if (clave.length < 2) return null;
  const marca = todasLasMarcas().find(
    (m) => plano(m.nombre).startsWith(clave) && plano(m.nombre) !== clave,
  );
  return marca ? marca.nombre : null;
}

/* ---------- Motor tolerante (lupa y fichas) ------------------------------- */

interface Hallazgo {
  productos: ProductoVivo[];
  /** Consulta con la que se encontraron (ya con el nombre real de la marca). */
  consulta: string;
  /** Tramo por completar cuando lo tecleado es el inicio de una marca. */
  falta: string | null;
  correccion: string | null;
}

/**
 * Lo tecleado → piezas, con tolerancia (Carla, 2026-12-31). En orden:
 * 1. la marca escrita junta, separada o a medias ("subzero", "kitchen aid"),
 * 2. la consulta tal cual, sin perdonar errores,
 * 3. el inicio de una marca ("gagg"), 4. un modelo sin guiones ("DF30450SP"),
 * 5. la consulta corregida ("brilking" → Broil King) y se avisa,
 * 6. lo parecido que haya devuelto Shopify.
 */
async function hallar(escrito: string, conPdfs: boolean): Promise<Hallazgo> {
  const unida = unirMarca(escrito, vocabularioMarcas());
  const q = unida?.consulta ?? escrito.trim();
  const traer = async (texto: string) => (await buscarVivo(texto, MAX_RESULTADOS, conPdfs)).productos;

  const crudos = await traer(q);
  const exactos = pertinentes(crudos, q, true);
  if (exactos.length) return { productos: exactos, consulta: q, falta: unida?.falta ?? null, correccion: null };

  // `prefix: LAST` completa títulos, no marcas: "gagg" da 0. Solo cuenta si la
  // marca ya tiene piezas: un ghost hacia 0 resultados no ayuda.
  const marca = marcaDesdePrefijo(q);
  if (marca) {
    const piezas = pertinentes(await traer(marca), marca, true);
    if (piezas.length) {
      return { productos: piezas, consulta: marca, falta: marca.slice(escrito.trimStart().length) || null, correccion: null };
    }
  }

  const porModelo = await porModeloCompacto(q, conPdfs);
  if (porModelo.length) return { productos: porModelo, consulta: q, falta: null, correccion: null };

  const corregida = corregir(q, vocabulario());
  if (corregida) {
    const piezas = pertinentes(await traer(corregida), corregida, true);
    // Sin piezas también sirve si lleva a una marca en PDF o a una categoría.
    if (piezas.length || buscarDestinos(corregida).length) {
      return { productos: piezas, consulta: corregida, falta: null, correccion: corregida };
    }
  }
  return { productos: pertinentes(crudos, q), consulta: q, falta: null, correccion: null };
}

/* ---------- Respaldo: Guías ---------------------------------------------- */

const MAX_GUIAS = 6;

/**
 * La tienda manda (Carla, 2026-10-21): solo cuando ninguna pieza ni categoría
 * de la tienda responde se busca en el contenido de Guías — guías del blog,
 * tipos y fichas con su texto ("decibeles" → Guía de lavavajillas).
 */
async function conRespaldoGuias(q: string, destinos: Destino[], hayPiezas: boolean): Promise<Destino[]> {
  if (hayPiezas || destinos.some((d) => !esDeGuias(d))) return destinos;
  const tokens = palabrasDe(q);
  if (!tokens.length) return destinos;
  let indice;
  try {
    indice = await indiceGuias();
  } catch {
    return destinos;
  }
  const vistos = new Set(destinos.map((d) => d.href));
  const guias = indice
    .filter((e) => !vistos.has(e.href) && coincide(tokens, `${e.titulo} ${e.visible} ${e.extendido}`))
    // Primero lo que responde en el título, luego en el texto visible.
    .map((e, i) => ({ e, i, nivel: coincide(tokens, e.titulo) ? 0 : coincide(tokens, e.visible) ? 1 : 2 }))
    .sort((a, b) => a.nivel - b.nivel || a.i - b.i)
    .slice(0, Math.max(0, MAX_GUIAS - destinos.length))
    .map(({ e }) => ({
      clase: e.extendido.length > 2000 ? "Guía" : "Guías",
      titulo: e.titulo,
      detalle: e.tag,
      href: e.hrefDetalle && !coincide(tokens, `${e.titulo} ${e.visible}`) ? e.hrefDetalle : e.href,
    }));
  return [...destinos, ...guias];
}

/* ---------- Entrada ------------------------------------------------------- */

export async function buscarCatalogo(consulta: string, pagina = 1): Promise<RespuestaBusqueda> {
  const q = consulta.trim();
  if (q.length < 2) return vacia();

  try {
    const [hallado, tc] = await Promise.all([hallar(consulta, false), obtenerTipoCambio()]);
    const ordenados = ordenar(hallado.productos, hallado.consulta);
    const total = ordenados.length;
    const lugares = tarjetas(
      hallado.consulta,
      await conRespaldoGuias(hallado.consulta, buscarDestinos(hallado.consulta), total > 0),
    );
    const { paginas, actual, porPagina, items } = paginar(ordenados, pagina, lugares.length > 0);
    return {
      total,
      pagina: actual,
      paginas,
      porPagina,
      resultados: items.map((p) => resultado(p, tc)),
      sugerencia: hallado.correccion ? null : (hallado.falta ?? sugerirDe(consulta, ordenados)),
      correccion: hallado.correccion,
      destinos: lugares,
    };
  } catch (error) {
    const destinos = buscarDestinos(unirMarca(q, vocabularioMarcas())?.consulta ?? q);
    if (error instanceof ErrorShopify && error.clase === "sin-configurar") {
      // Sin token (desarrollo sin .env.local): el índice del CSV, como antes.
      const r = buscarIndice(q, pagina);
      return {
        ...r,
        porPagina: POR_PAGINA,
        sugerencia: sugerirIndice(consulta),
        correccion: null,
        destinos: tarjetas(q, await conRespaldoGuias(q, destinos, r.total > 0)),
      };
    }
    console.warn(`[buscar] Shopify no contestó la búsqueda "${q}":`, (error as Error).message);
    return vacia(tarjetas(q, await conRespaldoGuias(q, destinos, false)));
  }
}

/* ---------- Buscador de fichas técnicas (/herramientas#fichas) ----------- */

/** Fila del desplegable de fichas: la pieza y sus PDFs, si los tiene. */
export interface ResultadoFicha {
  sku: string;
  nombre: string;
  marca: string;
  serie: string | null;
  imagen: string;
  /** Página del producto (por si no hay PDF o quiere ver más). */
  producto: string;
  /** PDF de la ficha técnica (`homea.fichas_tecnicas`), el primero. */
  ficha: string | null;
  /** PDF de la guía de instalación (`homea.instrucciones_instalacion`), el primero. */
  instalacion: string | null;
}

export interface RespuestaFichas {
  resultados: ResultadoFicha[];
  /** SOLO el tramo que falta para completar lo tecleado (ghost). */
  sugerencia: string | null;
  /** Lo que se entendió cuando lo tecleado traía un error. */
  correccion: string | null;
}

const MAX_FICHAS = 8;

/**
 * Modelos escritos sin guiones ni diagonales ("DF30450SP" → "DF30450/S/P"):
 * Shopify parte el SKU en sus separadores y no los encuentra. Si lo tecleado
 * parece un modelo (lleva números), se busca por su arranque ("DF30450", luego
 * "DF-30", "DF 30" y "DF") y se queda lo que, sin separadores, empieza igual.
 */
async function porModeloCompacto(q: string, conPdfs: boolean): Promise<ProductoVivo[]> {
  const clave = compacto(q);
  if (clave.length < 4 || clave.length > 24 || !/\d/.test(clave)) return [];
  const letras = clave.match(/^[a-z]+/)?.[0];
  const cifras = clave.match(/^[a-z]+(\d+)/)?.[1];
  const intentos = [
    ...new Set([clave.match(/^[a-z]+\d+/)?.[0], letras && cifras ? `${letras}-${cifras.slice(0, 2)}` : undefined, letras && cifras ? `${letras} ${cifras.slice(0, 2)}` : undefined, letras]),
  ].filter(
    (t): t is string => !!t && t.length >= 2 && t !== clave,
  );
  for (const t of intentos) {
    const { productos } = await buscarVivo(t, MAX_RESULTADOS, conPdfs);
    const piezas = productos.filter((p) => compacto(p.sku).startsWith(clave));
    if (piezas.length) return piezas;
  }
  return [];
}

/**
 * Buscador de fichas técnicas de /herramientas (Carla, 2026-12-01): el mismo
 * motor que la lupa (search de la Storefront API, solo lo publicado), pero cada
 * fila trae directo el PDF de la ficha y el de la guía de instalación para que
 * el usuario los abra sin pasar por la página del producto. Mismo ranking (SKU
 * exacto → prefijo de SKU → nombre → equipos → accesorios); a igual nivel, las
 * piezas que sí tienen PDF suben.
 */
export async function buscarFichas(consulta: string): Promise<RespuestaFichas> {
  const q = consulta.trim();
  if (q.length < 2) return { resultados: [], sugerencia: null, correccion: null };
  try {
    const { productos, consulta: entendida, falta, correccion } = await hallar(consulta, true);
    const clave = plano(entendida);
    const ordenados = productos
      .map((p, i) => ({ p, i, n: nivel(p, clave) * 2 + (p.fichas.length || p.instalacion.length ? 0 : 1) }))
      .sort((a, b) => a.n - b.n || a.i - b.i)
      .map((x) => x.p);
    return {
      resultados: ordenados.slice(0, MAX_FICHAS).map((p) => {
        const { nombre, serie } = nombreYSerie(p.titulo);
        return {
          sku: p.sku,
          nombre,
          marca: p.marca,
          serie,
          imagen: miniatura(p),
          producto: `/producto/${p.slug}`,
          ficha: p.fichas[0]?.url ?? null,
          instalacion: p.instalacion[0]?.url ?? null,
        };
      }),
      sugerencia: correccion ? null : (falta ?? sugerirDe(consulta, ordenados)),
      correccion,
    };
  } catch (error) {
    console.warn(`[fichas] Shopify no contestó la búsqueda "${q}":`, (error as Error).message);
    return { resultados: [], sugerencia: null, correccion: null };
  }
}
