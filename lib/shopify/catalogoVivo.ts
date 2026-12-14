// catalogoVivo.ts — productos publicados en Shopify (canal Headless), listos para
// pintar tarjetas, filtros y fichas.
//
// Es la otra mitad de `lib/catalogo.ts`: aquel índice local alimenta el buscador
// y las 5 fichas del piloto; esto lee el catálogo REAL con su precio, sus filtros
// (`filtros.*`) y sus imágenes del CDN de Shopify.
//
// Precios (decisión Carla, 2026-10-06):
//   · Shopify guarda pesos SIN IVA: precio = lista − descuento de la marca, y
//     precio de comparación (tachado) = lista. Shopify suma el 16% en el checkout.
//   · La web muestra el precio CON IVA y el tachado. Si el producto es de lista
//     en dólares (`homea.precio_usd`), la cifra principal va en USD, como Artexa,
//     y abajo la equivalencia en pesos al tipo de cambio del día.
//
// Todo se lee con caché de una hora y la etiqueta `catalogo`, para poder
// revalidar al instante cuando entre el webhook de productos (PLAN §3.4 ter).

import "server-only";

import { IVA, usdEscalado } from "@/lib/catalogo";
import { decidirCompra, type Decision } from "@/lib/reglas/reglaMarca";
import type { TipoCambio } from "@/lib/tipoCambio";

import { shopifyFetch } from "./cliente";

export const TAG_CATALOGO = "catalogo";

/** Claves de `filtros.*` que existen en Shopify (las 38 definiciones de 2026-10-06,
 *  + bisagra el 2026-10-07, altura_ada el 2026-10-12 y quemadores / acabado_quemador
 *  el 2026-10-23; color el 2026-11-03, separado del acabado; paquete el 2026-11-09). */
export const CLAVES_FILTRO = [
  "disponibilidad", "garantia", "promocion", "color", "acabado", "ancho", "instalacion", "diseno",
  "funcionamiento", "voltaje", "tipo", "tipo_gas", "uso", "capacidad", "compatible",
  "potencia", "horneado", "material", "extraccion", "fabrica_hielos", "motor",
  "accesorios_incluidos", "altura", "carga", "cubierta", "despachador_agua", "drenaje",
  "hornos", "llenado_agua", "produccion", "profundidad", "puerta", "racks", "ruido",
  "tecnologia", "tina", "tipo_hielo", "variedades_cafe", "zonas", "bisagra",
  "altura_ada", "quemadores", "acabado_quemador", "paquete",
  // Panel (Carla, 2026-11-10): Panelable / Acero inoxidable de fábrica, en refrigeración,
  // Cajones y Lavavajillas; ahí Color ya no lleva esos dos valores.
  "panel",
  // Sub-Zero (Carla, 2026-11-10): solo "Alta altitud"; las demás piezas no llevan valor.
  "altitud",
  // Viking (Carla, 2026-11-17): "Latón cepillado" en las piezas que también se venden con ese herraje.
  "herraje",
  // Tarjas de acero inoxidable (Carla, 2026-12-09): 16 · 18 · 20 · 22 · 24; granito, cuarzo y cerámica sin valor.
  "calibre",
] as const;

const IDENTIFICADORES = [
  ...CLAVES_FILTRO.map((k) => `{namespace: "filtros", key: "${k}"}`),
  `{namespace: "homea", key: "precio_usd"}`,
  `{namespace: "homea", key: "lead"}`,
  `{namespace: "homea", key: "dimensiones"}`,
  // Embalaje (Carla, 2026-10-05: custom.ancho es el ancho del EMPAQUE, no del aparato).
  `{namespace: "custom", key: "ancho"}`,
  `{namespace: "custom", key: "alto"}`,
  `{namespace: "custom", key: "profundidad"}`,
].join(", ");

/*
 * Dos versiones del mismo fragmento (2026-11-17, rendimiento):
 *   - CAMPOS_PRODUCTO (completo): la ficha. Trae la descripción y los PDFs.
 *   - CAMPOS_LISTA (ligero): listados, marcas, stock, buscador y los candidatos a
 *     sugerencia. Sin descripción ni PDFs, que solo pinta la ficha: la respuesta
 *     pesa entre 25 y 55 % menos, cada página queda lejos del tope de 2 MB del Data
 *     Cache de Vercel y la primera visita a una ficha espera menos.
 * Un ProductoVivo que viene de una lista trae `descripcion`, `descripcionHtml`,
 * `fichas` e `instalacion` vacíos: para pintar una ficha hay que pedirlo con
 * productoVivoPorSku (consulta completa).
 *
 * El buscador (2026-12-11, rendimiento) pide además UNA sola variante: de cada
 * pieza solo pinta SKU, precio y existencia, que salen de la primera variante y
 * de los metafields. Con las 100 variantes, "viking" pesaba 687 KB y tardaba
 * 1.35 s; con una, 24 KB y 0.48 s. Las demás consultas no cambian (su texto es
 * la llave del Data Cache: cambiarlo tiraría lo que ya está en caché).
 */
const camposProducto = (completo: boolean, pdfs = completo, variantes = 100) => /* GraphQL */ `
  fragment ProductoVivo on Product {
    id
    handle
    title
    vendor
    productType
    ${completo ? "description\n    descriptionHtml" : ""}
    availableForSale
    images(first: 8) { nodes { url altText width height } }
    variants(first: ${variantes}) {
      nodes {
        id
        sku
        title
        selectedOptions { name value }
        availableForSale
        quantityAvailable
        price { amount currencyCode }
        compareAtPrice { amount currencyCode }
      }
    }
    metafields(identifiers: [${IDENTIFICADORES}]) { namespace key value }
    ${pdfs ? `fichas: metafield(namespace: "homea", key: "fichas_tecnicas") {
      references(first: 10) { nodes { __typename ... on GenericFile { url mimeType } } }
    }
    instalacion: metafield(namespace: "homea", key: "instrucciones_instalacion") {
      references(first: 10) { nodes { __typename ... on GenericFile { url mimeType } } }
    }` : ""}
  }
`;
const CAMPOS_PRODUCTO = camposProducto(true);
const CAMPOS_LISTA = camposProducto(false);
/** Buscador de la lupa: ligero y con una sola variante. */
const CAMPOS_BUSQUEDA = camposProducto(false, false, 1);
/** Buscador de fichas técnicas: ligero, una variante y con PDFs. */
const CAMPOS_BUSQUEDA_PDFS = camposProducto(false, true, 1);

const CONSULTA_COLECCION = /* GraphQL */ `
  ${CAMPOS_LISTA}
  query Coleccion($handle: String!, $despues: String) @inContext(country: MX, language: ES) {
    collection(handle: $handle) {
      title
      products(first: 100, after: $despues, sortKey: BEST_SELLING) {
        pageInfo { hasNextPage endCursor }
        nodes { ...ProductoVivo }
      }
    }
  }
`;

/**
 * Lo de UNA marca dentro de una colección (filtro de Vendor de la Storefront API).
 * Para las sugerencias de la ficha (2026-12-11): de las colecciones de accesorios
 * y equipos cruzados solo se usan piezas de la misma marca, así que no hace falta
 * bajar la colección entera (accesorios de cocción: 12 páginas → 1 en Gaggenau).
 */
const CONSULTA_COLECCION_MARCA = /* GraphQL */ `
  ${CAMPOS_LISTA}
  query ColeccionMarca($handle: String!, $marca: String!, $despues: String) @inContext(country: MX, language: ES) {
    collection(handle: $handle) {
      title
      products(first: 100, after: $despues, sortKey: BEST_SELLING, filters: [{ productVendor: $marca }]) {
        pageInfo { hasNextPage endCursor }
        nodes { ...ProductoVivo }
      }
    }
  }
`;

const CONSULTA_POR_SKU = /* GraphQL */ `
  ${CAMPOS_PRODUCTO}
  query PorSku($consulta: String!) @inContext(country: MX, language: ES) {
    products(first: 10, query: $consulta) { nodes { ...ProductoVivo } }
  }
`;

/** Todo lo publicado de una marca (Vendor de Shopify), paginado de 100 en 100. */
const CONSULTA_POR_MARCA = /* GraphQL */ `
  ${CAMPOS_LISTA}
  query PorMarca($consulta: String!, $despues: String) @inContext(country: MX, language: ES) {
    products(first: 100, after: $despues, query: $consulta, sortKey: BEST_SELLING) {
      pageInfo { hasNextPage endCursor }
      nodes { ...ProductoVivo }
    }
  }
`;

/**
 * Buscador de la lupa. `search` de la Storefront API (verificado 2026-10-13 en
 * el canal Headless: empata título, marca, tipo, etiquetas y SKU; `prefix: LAST`
 * completa la última palabra, así "refri" ya trae refrigeradores).
 * `predictiveSearch` NO devuelve nada en este canal, por eso no se usa.
 */
const CONSULTA_BUSQUEDA = /* GraphQL */ `
  ${CAMPOS_BUSQUEDA}
  query Buscar($consulta: String!, $primeros: Int!) @inContext(country: MX, language: ES) {
    search(query: $consulta, first: $primeros, types: PRODUCT, prefix: LAST, unavailableProducts: SHOW) {
      totalCount
      nodes { ... on Product { ...ProductoVivo } }
    }
  }
`;

/** La misma búsqueda, con la ficha técnica y la guía de instalación (PDFs). */
const CONSULTA_BUSQUEDA_PDFS = /* GraphQL */ `
  ${CAMPOS_BUSQUEDA_PDFS}
  query BuscarFichas($consulta: String!, $primeros: Int!) @inContext(country: MX, language: ES) {
    search(query: $consulta, first: $primeros, types: PRODUCT, prefix: LAST, unavailableProducts: SHOW) {
      totalCount
      nodes { ... on Product { ...ProductoVivo } }
    }
  }
`;

/**
 * Piezas en existencia (/ofertas). `search` con el filtro de Search & Discovery
 * `filtros.disponibilidad = "En stock"` (verificado 2026-10-16: el filtro existe
 * en el canal Headless; "*" empata todo el catálogo publicado).
 */
const CONSULTA_EN_STOCK = /* GraphQL */ `
  ${CAMPOS_LISTA}
  query EnStock($despues: String) @inContext(country: MX, language: ES) {
    search(
      query: "*", first: 250, after: $despues, types: PRODUCT, unavailableProducts: SHOW,
      productFilters: [{ productMetafield: { namespace: "filtros", key: "disponibilidad", value: "En stock" } }]
    ) {
      pageInfo { hasNextPage endCursor }
      nodes { ... on Product { ...ProductoVivo } }
    }
  }
`;

interface MetafieldRaw {
  namespace: string;
  key: string;
  value: string;
}

interface ProductoRaw {
  id: string;
  handle: string;
  title: string;
  vendor: string;
  productType: string;
  description: string;
  descriptionHtml: string;
  availableForSale: boolean;
  images: { nodes: { url: string; altText: string | null; width: number; height: number }[] };
  variants: {
    nodes: {
      id: string;
      sku: string | null;
      title?: string;
      selectedOptions?: { name: string; value: string }[];
      availableForSale: boolean;
      quantityAvailable: number | null;
      price: { amount: string; currencyCode: string };
      compareAtPrice: { amount: string; currencyCode: string } | null;
    }[];
  };
  metafields: (MetafieldRaw | null)[];
  fichas: { references: { nodes: { __typename: string; url?: string; mimeType?: string }[] } } | null;
  instalacion: { references: { nodes: { __typename: string; url?: string; mimeType?: string }[] } } | null;
}

export interface ImagenVivo {
  url: string;
  alt: string;
  ancho: number;
  alto: number;
}

/** Una opción de color de la pieza (Alfresco: acero, Standard Color, Custom Color). */
export interface ColorVivo {
  variantId: string;
  /** SKU de la variante: el modelo base para acero, `<modelo>-SC` / `<modelo>-CC` para los colores. */
  sku: string;
  nombre: string;
  mxn: number;
  mxnLista: number | null;
  usdLista: number | null;
  /**
   * Gas de ESTE color (Viking: cada color/herraje tiene su variante LP y natural,
   * Carla 2026-11-17). Vacío si la pieza no tiene opción de gas.
   */
  gases?: GasVivo[];
}

/**
 * Una opción de gas de la pieza (Blaze: "Gas LP" / "Gas natural"). Mismo precio;
 * el cliente la elige al agregar la pieza a Mi Proyecto (Carla, 2026-11-12).
 */
export interface GasVivo {
  variantId: string;
  /** SKU de la variante: `<modelo>-LP` / `<modelo>-NG`. */
  sku: string;
  nombre: string;
  /** Precio de esta variante (Viking: hay LP que cuesta distinto que el natural). */
  mxn?: number;
  mxnLista?: number | null;
  usdLista?: number | null;
}

/** Nombre de la opción de Shopify que lleva el gas. */
export const OPCION_GAS = "Tipo de gas";

export interface ProductoVivo {
  sku: string;
  /** Ruta de la ficha: el SKU en minúsculas, igual que las 5 fichas del piloto. */
  slug: string;
  handle: string;
  titulo: string;
  marca: string;
  /** Subcategoría 2 (= Tipo de producto en Shopify). */
  tipo: string;
  /**
   * Otros tipos en los que la pieza también se lista en el mismo listado
   * (etiqueta `tambien-en-<colección>` cuando su propio tipo también está en la
   * página; p. ej. el combo Coyote C3-CDWD: Cajones y también Gabinetes, Carla
   * 2026-11-23). Una sola tarjeta que cuenta y filtra en los dos tiles del riel.
   */
  tambienTipos?: string[];
  imagenes: ImagenVivo[];
  variantId: string;
  /** Pesos SIN IVA, tal como cobra Shopify (antes del 16%). */
  mxn: number;
  /** Pesos SIN IVA del precio de comparación (tachado); null si no hay descuento. */
  mxnLista: number | null;
  /** Precio de lista en dólares SIN IVA, si la marca cotiza en USD. */
  usdLista: number | null;
  /** Valores de cada filtro (`filtros.<clave>`), ya como lista. */
  filtros: Record<string, string[]>;
  lead: string | null;
  /** Descripción larga de Shopify (texto plano), para metadatos y JSON-LD. */
  descripcion: string;
  /** La misma descripción con su marcado (párrafos, listas, negritas) para la ficha. */
  descripcionHtml: string;
  /** Dimensiones del aparato (catálogo / ficha técnica): `homea.dimensiones`. */
  dimensiones: { nombre: string; valor: string }[];
  /** Dimensiones del empaque (`custom.ancho/alto/profundidad`, machote de proveedor). */
  empaque: { nombre: string; valor: string }[];
  /** Ficha técnica de producto (`homea.fichas_tecnicas`). */
  fichas: { url: string; nombre: string }[];
  /** Instrucciones de instalación (`homea.instrucciones_instalacion`). */
  instalacion: { url: string; nombre: string }[];
  /** Bajo pedido (sigue vendiendo sin inventario) o En stock. */
  enStock: boolean;
  /** Piezas disponibles en el inventario de Shopify (solo si está En stock y hay dato). */
  piezas: number | null;
  /**
   * Opciones de color con su precio, la base (acero) primero. Vacío si la pieza
   * se vende en un solo acabado. Solo cambia el precio: no hay fotos por color
   * (Carla, 2026-10-28).
   */
  colores: ColorVivo[];
  /** Opciones de gas (LP / natural), vacío si la pieza no las tiene. */
  gases: GasVivo[];
  /** Color de la variante, cuando la pieza se pidió por el SKU de un color (cotización). */
  color?: string;
}

function lista(valor: string): string[] {
  try {
    const v = JSON.parse(valor);
    return Array.isArray(v) ? v.map(String) : [String(v)];
  } catch {
    return [valor];
  }
}

/** Metafield tipo `dimension` de Shopify: {"value": 80.5, "unit": "CENTIMETERS"} → "80.5 cm". */
function dimension(valor: string): string | null {
  try {
    const d = JSON.parse(valor) as { value?: number | string; unit?: string };
    if (d.value === undefined || d.value === null) return null;
    const unidad: Record<string, string> = {
      CENTIMETERS: "cm", MILLIMETERS: "mm", METERS: "m", INCHES: "in", FEET: "ft",
    };
    return `${Number(d.value).toLocaleString("es-MX", { maximumFractionDigits: 1 })} ${unidad[d.unit ?? ""] ?? (d.unit ?? "").toLowerCase()}`.trim();
  } catch {
    return valor || null;
  }
}

function dimensionesJson(valor: string): { nombre: string; valor: string }[] {
  try {
    const v = JSON.parse(valor);
    if (Array.isArray(v)) {
      return v
        .map((x) => ({ nombre: String(x?.nombre ?? x?.name ?? ""), valor: String(x?.valor ?? x?.value ?? "") }))
        .filter((x) => x.nombre && x.valor);
    }
    if (v && typeof v === "object") {
      return Object.entries(v).map(([nombre, val]) => ({ nombre, valor: String(val) }));
    }
  } catch {
    /* texto plano: una sola línea */
  }
  return valor ? [{ nombre: "Dimensiones", valor }] : [];
}

/** "…/files/gaggenau-rvc477790-ficha-tecnica.pdf?v=1" → "Gaggenau rvc477790 ficha tecnica". */
function nombreDeArchivo(url: string): string {
  const base = decodeURIComponent(url.split("?")[0].split("/").pop() ?? "").replace(/\.[a-z0-9]+$/i, "");
  const limpio = base.replace(/[-_]+/g, " ").trim();
  return limpio ? limpio.charAt(0).toUpperCase() + limpio.slice(1) : "Ficha técnica";
}

function normalizar(raw: ProductoRaw): ProductoVivo | null {
  const v = raw.variants.nodes[0];
  if (!v?.sku) return null;
  const filtros: Record<string, string[]> = {};
  let usdLista: number | null = null;
  let lead: string | null = null;
  let dimensiones: { nombre: string; valor: string }[] = [];
  const empaque: { nombre: string; valor: string }[] = [];
  const NOMBRE_EMPAQUE: Record<string, string> = { ancho: "Ancho", alto: "Alto", profundidad: "Profundidad" };
  for (const m of raw.metafields) {
    if (!m) continue;
    if (m.namespace === "filtros") filtros[m.key] = lista(m.value);
    else if (m.namespace === "custom" && NOMBRE_EMPAQUE[m.key]) {
      const d = dimension(m.value);
      if (d) empaque.push({ nombre: NOMBRE_EMPAQUE[m.key], valor: d });
    } else if (m.key === "precio_usd") usdLista = Number.parseFloat(m.value) || null;
    else if (m.key === "lead") lead = m.value;
    else if (m.key === "dimensiones") dimensiones = dimensionesJson(m.value);
  }
  const archivos = (campo: { references: { nodes: { url?: string }[] } } | null) =>
    (campo?.references?.nodes ?? [])
      .filter((n) => n.url)
      .map((n) => ({ url: n.url as string, nombre: nombreDeArchivo(n.url as string) }));
  const fichas = archivos(raw.fichas);
  const instalacion = archivos(raw.instalacion);
  const mxn = Number.parseFloat(v.price.amount);
  const comparar = v.compareAtPrice ? Number.parseFloat(v.compareAtPrice.amount) : null;
  // Promoción = el descuento que trae la pieza (precio vs. tachado), redondeado a
  // múltiplos de 5: Thermador con 10% cae en "10%". Manda sobre filtros.promocion
  // (Carla, 2026-10-22: sin "Outlet"; cada pieza va en el % que tiene asignado).
  if (comparar && comparar > mxn) {
    const pct = Math.round(((1 - mxn / comparar) * 100) / 5) * 5;
    if (pct >= 5) filtros.promocion = [`${pct}%`];
    else delete filtros.promocion;
  } else delete filtros.promocion;
  const enStock = (filtros.disponibilidad ?? []).includes("En stock");
  // Variantes de color: comparten modelo y foto; el USD de cada una sale de la
  // proporción de su precio de lista con el de la base (repreciar.ts la conserva).
  type Nodo = ProductoRaw["variants"]["nodes"][number];
  const opcion = (x: Nodo, nombre: string) => x.selectedOptions?.find((o) => o.name === nombre)?.value ?? null;
  // Color de la variante. Viking (Carla, 2026-11-17) combina Color × Herraje × Tipo
  // de gas: cada círculo es Color (+ " · Latón cepillado"), y el gas se elige al
  // agregar. Alfresco solo trae Color; una pieza solo con Herraje también vale.
  const colorDe = (x: Nodo) => {
    const c = opcion(x, "Color");
    const h = opcion(x, "Herraje");
    if (!c && !h) return null;
    const laton = h && /lat[oó]n/i.test(h);
    return `${c ?? "Acero inoxidable"}${laton ? " · Latón cepillado" : ""}`;
  };
  const gasDe = (x: Nodo) => opcion(x, OPCION_GAS);
  const listaDe = (x: Nodo) => Number.parseFloat((x.compareAtPrice ?? x.price).amount);
  const aGas = (x: Nodo): GasVivo => {
    const precio = Number.parseFloat(x.price.amount);
    const lista = x.compareAtPrice ? Number.parseFloat(x.compareAtPrice.amount) : null;
    return {
      variantId: x.id,
      sku: x.sku ?? v.sku ?? "",
      nombre: gasDe(x) as string,
      mxn: precio,
      mxnLista: lista && lista > precio ? lista : null,
      usdLista: usdLista === null ? null : x === v ? usdLista : usdEscalado(usdLista, listaDe(x) / listaDe(v)),
    };
  };
  const nodos = raw.variants.nodes;
  const conColores = nodos.length > 1 && nodos.every((x) => colorDe(x)) && new Set(nodos.map(colorDe)).size > 1;
  const conGas = nodos.length > 1 && nodos.every((x) => gasDe(x));
  // Un círculo por color: su primera variante (Gas LP va primero en Viking).
  const porColor = new Map<string, Nodo[]>();
  if (conColores) for (const x of nodos) porColor.set(colorDe(x) as string, [...(porColor.get(colorDe(x) as string) ?? []), x]);
  const colores: ColorVivo[] = [...porColor.entries()].map(([nombre, xs]) => {
    const x = xs[0];
    const precio = Number.parseFloat(x.price.amount);
    const lista = x.compareAtPrice ? Number.parseFloat(x.compareAtPrice.amount) : null;
    return {
      variantId: x.id,
      sku: x.sku ?? v.sku ?? "",
      nombre,
      mxn: precio,
      mxnLista: lista && lista > precio ? lista : null,
      usdLista: usdLista === null ? null : x === v ? usdLista : usdEscalado(usdLista, listaDe(x) / listaDe(v)),
      ...(conGas && xs.length > 1 ? { gases: xs.map(aGas) } : {}),
    };
  });
  const gases: GasVivo[] = conColores ? (colores[0]?.gases ?? []) : conGas ? nodos.map(aGas) : [];
  return {
    sku: v.sku,
    slug: slugDeSku(v.sku),
    handle: raw.handle,
    titulo: raw.title,
    marca: raw.vendor,
    tipo: raw.productType,
    imagenes: raw.images.nodes.map((i) => ({
      url: i.url,
      alt: i.altText || `${raw.vendor} ${raw.title} (${v.sku})`,
      ancho: i.width,
      alto: i.height,
    })),
    variantId: v.id,
    mxn,
    mxnLista: comparar && comparar > mxn ? comparar : null,
    usdLista,
    filtros,
    lead,
    descripcion: (raw.description ?? "").trim(),
    descripcionHtml: (raw.descriptionHtml ?? "").trim(),
    dimensiones,
    empaque,
    fichas,
    instalacion,
    enStock,
    piezas: enStock && typeof v.quantityAvailable === "number" && v.quantityAvailable > 0 ? v.quantityAvailable : null,
    colores,
    gases,
  };
}

/**
 * Productos de una colección (todas las páginas). Devuelve [] si Shopify no
 * contesta: la página cae a su contenido estático en vez de romperse.
 * Con `marca`, solo las piezas de ese Vendor (sugerencias de la ficha).
 */
export async function productosDeColeccion(handle: string, marca?: string): Promise<ProductoVivo[]> {
  const productos: ProductoVivo[] = [];
  let despues: string | null = null;
  try {
    for (let pagina = 0; pagina < 20; pagina++) {
      const data: {
        collection: {
          products: { pageInfo: { hasNextPage: boolean; endCursor: string }; nodes: ProductoRaw[] };
        } | null;
      } = await shopifyFetch(marca ? CONSULTA_COLECCION_MARCA : CONSULTA_COLECCION, {
        // Sin marca, las variables quedan IGUAL que antes (misma llave de caché que los listados).
        variables: marca ? { handle, marca, despues } : { handle, despues },
        tags: [TAG_CATALOGO],
        timeoutMs: 8000,
      });
      if (!data.collection) break;
      for (const raw of data.collection.products.nodes) {
        const p = normalizar(raw);
        if (p) productos.push(p);
      }
      if (!data.collection.products.pageInfo.hasNextPage) break;
      despues = data.collection.products.pageInfo.endCursor;
    }
  } catch (error) {
    console.warn(`[catalogo] Sin productos de la colección "${handle}":`, (error as Error).message);
    return [];
  }
  return productos;
}

/**
 * Slug de la ficha: el SKU en minúsculas, con "/" cambiada por "-" para que sea
 * un solo segmento de URL (Kraus KWU110-32/PGM → /producto/kwu110-32-pgm).
 */
export function slugDeSku(sku: string): string {
  // La ruta /producto/<slug> solo acepta letras, números, guiones y puntos: todo lo
  // demás pasa a "-" ("/" y espacios: KWU110-32/PGM → kwu110-32-pgm, Dawn "AB53 3498C"
  // → ab53-3498c; "#" de Falmec: KACL.455#NF → kacl.455-nf, 2026-11-14). Los acentos se
  // quitan. Un slug que ya era válido no cambia.
  return sku
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9.-]+/g, "-");
}

/**
 * Un producto publicado, por su SKU. La Storefront API ignora el filtro `sku:`
 * (verificado 2026-10-06: devuelve cualquier producto), así que se busca el
 * modelo como texto y se exige coincidencia exacta del SKU. Si la búsqueda no
 * lo trae, se recorre el catálogo de las colecciones (misma caché).
 */
export async function productoVivoPorSku(sku: string): Promise<ProductoVivo | null> {
  const buscado = sku.toUpperCase();
  // El slug cambia "/" por "-" (KWU110-32/PGM → kwu110-32-pgm): se compara igual.
  const mismo = (otro: string) => otro.toUpperCase() === buscado || slugDeSku(otro).toUpperCase() === buscado;
  try {
    const data: { products: { nodes: ProductoRaw[] } } = await shopifyFetch(CONSULTA_POR_SKU, {
      variables: { consulta: `"${buscado}"` },
      tags: [TAG_CATALOGO],
      timeoutMs: 5000,
    });
    for (const raw of data.products.nodes) {
      const p = normalizar(raw);
      if (p && mismo(p.sku)) return p;
      const enColor = p && conColor(p, buscado);
      if (enColor) return enColor;
    }
  } catch (error) {
    console.warn(`[catalogo] Búsqueda de ${sku} sin respuesta:`, (error as Error).message);
  }
  // Las colecciones vienen con la consulta ligera (sin descripción ni PDFs): la pieza
  // que se encuentre ahí se vuelve a pedir completa por su handle.
  const { TIPOS_WEB } = await import("./coleccionesWeb");
  for (const t of TIPOS_WEB) {
    for (const p of await productosDeColeccion(t.coleccion)) {
      if (!mismo(p.sku) && !conColor(p, buscado)) continue;
      const completo = (await productoPorHandle(p.handle)) ?? p;
      return mismo(completo.sku) ? completo : (conColor(completo, buscado) ?? completo);
    }
  }
  return null;
}

const CONSULTA_POR_HANDLE = /* GraphQL */ `
  ${CAMPOS_PRODUCTO}
  query PorHandle($handle: String!) @inContext(country: MX, language: ES) {
    product(handle: $handle) { ...ProductoVivo }
  }
`;

/** Un producto completo (con descripción y PDFs) por su handle; null si no está o no contesta. */
async function productoPorHandle(handle: string): Promise<ProductoVivo | null> {
  try {
    const data: { product: ProductoRaw | null } = await shopifyFetch(CONSULTA_POR_HANDLE, {
      variables: { handle },
      tags: [TAG_CATALOGO],
      timeoutMs: 5000,
    });
    return data.product ? normalizar(data.product) : null;
  } catch (error) {
    console.warn(`[catalogo] ${handle} sin respuesta:`, (error as Error).message);
    return null;
  }
}

/**
 * La pieza vista como la variante de color de ese SKU (`ALXE56C-SC`): su precio,
 * su variante y su color; la ficha (slug) sigue siendo la del modelo base. Lo usa
 * la pre-cotización, que arma cada partida por SKU.
 */
function conColor(p: ProductoVivo, sku: string): ProductoVivo | null {
  // Variante de gas (Blaze …-NG): mismo precio, solo cambian SKU y variante.
  const g = p.gases.find((x) => x.sku.toUpperCase() === sku && x.variantId !== p.variantId);
  if (g && !p.colores.length) return { ...p, sku: g.sku, variantId: g.variantId, color: g.nombre };
  // Color (y, en Viking, el gas de ese color: …SBLP / …SB).
  for (const c of p.colores) {
    const gc = c.gases?.find((x) => x.sku.toUpperCase() === sku);
    if (c.sku.toUpperCase() !== sku && !gc) continue;
    if (c.variantId === p.variantId && !gc) return null;
    const variante = gc ?? c;
    if (variante.variantId === p.variantId) return null;
    const nombre = gc && c.gases && c.gases.length > 1 ? `${c.nombre} · ${gc.nombre}` : c.nombre;
    const precio = gc && gc.mxn !== undefined ? { mxn: gc.mxn, mxnLista: gc.mxnLista ?? null, usdLista: gc.usdLista ?? null } : { mxn: c.mxn, mxnLista: c.mxnLista, usdLista: c.usdLista };
    return { ...p, sku: variante.sku, variantId: variante.variantId, ...precio, color: nombre };
  }
  return null;
}

/**
 * Productos publicados de una marca, por su Vendor exacto de Shopify (la grafía
 * oficial de data/marcas.json: "Sub-Zero", "Gaggenau"). Es lo que llena
 * /marcas/<slug>: en cuanto una marca sube a Shopify, su página se llena sola.
 * Devuelve [] si Shopify no contesta o la marca aún no tiene piezas.
 */
export async function productosDeMarca(vendor: string): Promise<ProductoVivo[]> {
  const productos: ProductoVivo[] = [];
  // El nombre va entre comillas: "Sub-Zero" o "Fisher & Paykel" no se parten.
  const consulta = `vendor:"${vendor.replace(/"/g, "")}"`;
  let despues: string | null = null;
  try {
    for (let pagina = 0; pagina < 30; pagina++) {
      const data: {
        products: { pageInfo: { hasNextPage: boolean; endCursor: string }; nodes: ProductoRaw[] };
      } = await shopifyFetch(CONSULTA_POR_MARCA, {
        variables: { consulta, despues },
        tags: [TAG_CATALOGO],
        timeoutMs: 8000,
      });
      for (const raw of data.products.nodes) {
        const p = normalizar(raw);
        // `vendor:` de Shopify empata por texto: se exige la marca exacta.
        if (p && p.marca.toLowerCase() === vendor.toLowerCase()) productos.push(p);
      }
      if (!data.products.pageInfo.hasNextPage) break;
      despues = data.products.pageInfo.endCursor;
    }
  } catch (error) {
    console.warn(`[catalogo] Sin productos de la marca "${vendor}":`, (error as Error).message);
    return [];
  }
  return productos;
}

const CONSULTA_POR_ETIQUETA = /* GraphQL */ `
  ${CAMPOS_LISTA}
  query PorEtiqueta($consulta: String!, $despues: String) @inContext(country: MX, language: ES) {
    products(first: 100, after: $despues, query: $consulta) {
      pageInfo { hasNextPage endCursor }
      nodes { ...ProductoVivo tags }
    }
  }
`;

/**
 * Productos publicados con una etiqueta exacta de Shopify (p. ej.
 * `tambien-en-campanas`: paquetes que también se listan en otra categoría,
 * Carla 2026-11-09). Devuelve [] si Shopify no contesta.
 */
export async function productosConEtiqueta(etiqueta: string): Promise<ProductoVivo[]> {
  const productos: ProductoVivo[] = [];
  let despues: string | null = null;
  try {
    for (let pagina = 0; pagina < 5; pagina++) {
      const data: {
        products: {
          pageInfo: { hasNextPage: boolean; endCursor: string };
          nodes: (ProductoRaw & { tags?: string[] })[];
        };
      } = await shopifyFetch(CONSULTA_POR_ETIQUETA, {
        variables: { consulta: `tag:"${etiqueta.replace(/"/g, "")}"`, despues },
        tags: [TAG_CATALOGO],
        timeoutMs: 8000,
      });
      for (const raw of data.products.nodes) {
        // La búsqueda de Shopify empata por texto: se exige la etiqueta exacta.
        if (!(raw.tags ?? []).some((t) => t.toLowerCase() === etiqueta.toLowerCase())) continue;
        const p = normalizar(raw);
        if (p) productos.push(p);
      }
      if (!data.products.pageInfo.hasNextPage) break;
      despues = data.products.pageInfo.endCursor;
    }
  } catch (error) {
    console.warn(`[catalogo] Sin productos con la etiqueta "${etiqueta}":`, (error as Error).message);
    return [];
  }
  return productos;
}

/**
 * Piezas publicadas en existencia (`filtros.disponibilidad` = "En stock"), con su
 * precio final ya en Shopify. Hasta `maximo` (500 por omisión). Devuelve [] si
 * Shopify no contesta: /ofertas cae a su aviso estático.
 */
export async function productosEnStock(maximo = 500): Promise<ProductoVivo[]> {
  const productos: ProductoVivo[] = [];
  let despues: string | null = null;
  try {
    for (let pagina = 0; pagina < 10 && productos.length < maximo; pagina++) {
      const data: {
        search: { pageInfo: { hasNextPage: boolean; endCursor: string }; nodes: ProductoRaw[] };
      } = await shopifyFetch(CONSULTA_EN_STOCK, {
        variables: { despues },
        tags: [TAG_CATALOGO],
        timeoutMs: 8000,
      });
      for (const raw of data.search.nodes) {
        const p = normalizar(raw);
        if (p?.enStock) productos.push(p);
      }
      if (!data.search.pageInfo.hasNextPage) break;
      despues = data.search.pageInfo.endCursor;
    }
  } catch (error) {
    console.warn("[catalogo] Sin piezas en stock:", (error as Error).message);
    return [];
  }
  return productos.slice(0, maximo);
}

/**
 * Búsqueda libre en el catálogo publicado (lupa del nav). Lanza `ErrorShopify`
 * si Shopify no contesta: quien llama decide el plan B (lib/shopify/buscar.ts).
 */
export async function buscarVivo(
  consulta: string,
  primeros: number,
  conPdfs = false,
): Promise<{ total: number; productos: ProductoVivo[] }> {
  const data: { search: { totalCount: number; nodes: ProductoRaw[] } } = await shopifyFetch(
    conPdfs ? CONSULTA_BUSQUEDA_PDFS : CONSULTA_BUSQUEDA,
    {
      variables: { consulta, primeros },
      tags: [TAG_CATALOGO],
      // Cinco minutos: una tecla repetida por muchos visitantes no vuelve a Shopify.
      revalidate: 300,
      timeoutMs: 4000,
    },
  );
  const productos = data.search.nodes.map(normalizar).filter((p): p is ProductoVivo => p !== null);
  return { total: data.search.totalCount, productos };
}

/* ---------- Precio público (con IVA) -------------------------------------- */

export interface PrecioPublico {
  moneda: "USD" | "MXN";
  /** Precio de venta CON IVA, en la moneda de lista. */
  venta: number;
  /** Precio de lista CON IVA (tachado); null si no hay descuento. */
  tachado: number | null;
  /** Equivalencia en pesos CON IVA (solo si la lista es en dólares). */
  mxnEquivalente: number | null;
}

const centavos = (n: number) => Math.round(n * 100) / 100;

export function precioPublico(p: ProductoVivo, tc: TipoCambio): PrecioPublico {
  // Descuento = lo que Shopify ya aplicó entre lista y venta (la regla PLATA de la
  // marca). Así la cifra en dólares y la de pesos SIEMPRE cuentan la misma historia.
  const factor = p.mxnLista ? p.mxn / p.mxnLista : 1;
  if (p.usdLista) {
    const venta = centavos(p.usdLista * factor * (1 + IVA));
    return {
      moneda: "USD",
      venta,
      tachado: p.mxnLista ? centavos(p.usdLista * (1 + IVA)) : null,
      mxnEquivalente: centavos(venta * tc.valor),
    };
  }
  return {
    moneda: "MXN",
    venta: centavos(p.mxn * (1 + IVA)),
    tachado: p.mxnLista ? centavos(p.mxnLista * (1 + IVA)) : null,
    mxnEquivalente: null,
  };
}

/** Compra en línea o cotización, con la regla por marca + monto + stock. */
export function decisionDeCompra(p: ProductoVivo, precio: PrecioPublico): Decision {
  return decidirCompra({
    vendor: p.marca,
    sku: p.sku,
    precioMxnConIva: precio.mxnEquivalente ?? precio.venta,
    enStock: p.enStock,
  });
}
