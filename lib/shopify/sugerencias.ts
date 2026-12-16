// Sugerencias de compra para la ficha de producto (regla de Carla, 2026-10-08).
//
// "Productos relacionados" muestra primero lo que conviene comprar CON el equipo:
// paneles y manijas para refrigeración, campanas para cocción, filtros de carbón
// para campanas, kits de conversión de gas, kits de limpieza… Si no hay ninguna
// sugerencia publicada, la ficha cae a productos similares del mismo tipo.
//
// Dos fuentes, en este orden:
//   1. El catálogo del fabricante: data/sugerencias-compra.json, que genera
//      scripts/sugerencias-compra.mjs (accesorios, limpieza y combinables que
//      Gaggenau lista para cada modelo). Solo cuentan los que tenemos publicados.
//   2. Reglas por familia de modelo, medida, línea y tipo, leídas del título y
//      del filtro "compatible" de cada accesorio ("Paneles … para RVY 497",
//      "Panel … 24\"", "Kit … para Cava 18\"", "Cavas RVW"…).
//
// Para una marca o familia nueva: sumar su fuente al script del punto 1 o una
// regla en REGLAS_CRUZADAS / candidatosDe().
//
// Aparte, data/sugerencias-marca.json (a mano, por marca; hoy Bertazzoni):
//   - "colores": el mismo modelo en otros colores, cada uno con su propia clave
//     (Carla, 2026-10-30). Van primero y no le quitan lugar a las campanas ni a
//     los accesorios: la rejilla crece a una tercera fila si hace falta.
//   - "accesorios": jaladeras, paneles, filtros y kits del modelo; pesan menos
//     que las campanas sugeridas para estufas y parrillas.
//   - "kits": kits que cambian el color del equipo (Carla, 2026-11-11: puertas
//     y faldones blancos o negros de las estufas Wolf). Van justo después de los
//     colores y antes que todo lo demás; la rejilla crece una fila para que
//     sigan cabiendo campanas y accesorios.
//   - "combos": la pareja que incluye la pieza, o las piezas de la pareja
//     (Carla, 2026-11-23, Electrolux/Frigidaire: refri + congelador + trim).
//     Van después de los colores y antes que todo, también en accesorios (trim).

import sugerenciasFabricante from "@/data/sugerencias-compra.json";
import sugerenciasMarca from "@/data/sugerencias-marca.json";

import type { ProductoVivo } from "./catalogoVivo";
import { esAccesorio, tipoDePieza } from "./coleccionesWeb";

type ListasFabricante = { accesorios: string[]; limpieza: string[]; combinables: string[] };
const FABRICANTE = sugerenciasFabricante as Record<string, ListasFabricante>;
const MARCA = sugerenciasMarca as unknown as Record<string, { colores?: string[]; accesorios?: string[]; kits?: string[]; combos?: string[] }>;

/** Máximo de tarjetas en "Sugerencias de compra" (dos filas de la rejilla de 3). */
export const MAX_SUGERENCIAS = 6;

/** Colecciones de accesorios por subcategoría 1 (las que existen hoy en Shopify). */
const ACCESORIOS_POR_SUB1: Record<string, string[]> = {
  "/productos/cocina-y-bar/refrigeracion": ["accesorios-de-refrigeracion"],
  "/productos/cocina-y-bar/coccion": ["accesorios-de-coccion"],
  "/productos/cocina-y-bar/tarjas-y-griferia": ["accesorios-de-tarjas-y-monomandos"],
  "/productos/exterior/asadores-y-hornos": ["accesorios-asadores-y-hornos"],
};

/** Equipos que se sugieren entre tipos distintos (cocción → campana, etc.). */
const REGLAS_CRUZADAS: { de: RegExp; sugerir: string[] }[] = [
  { de: /^(Parrillas|Estufas|Rangetops|Hornos|Cocinetas)$/i, sugerir: ["campanas"] },
  // Los grifos de agua caliente viven en Tarjas y Monomandos, pero se venden sin
  // tanque: su tanque y cartucho siguen en Despachadores de agua (Carla, 2026-11-03).
  { de: /^Dispensadores de agua$/i, sugerir: ["despachadores-de-agua"] },
];

/** Colecciones donde buscar sugerencias para un producto. */
export function coleccionesCandidatas(rutaSub1: string | null, tipo: string): string[] {
  const set = new Set<string>(rutaSub1 ? (ACCESORIOS_POR_SUB1[rutaSub1] ?? []) : []);
  for (const r of REGLAS_CRUZADAS) if (r.de.test(tipo)) r.sugerir.forEach((c) => set.add(c));
  return [...set];
}

const quitarAcentos = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
const norm = (s: string) => quitarAcentos(s).toLowerCase().replace(/[”″]/g, '"');

/** Ancho en pulgadas del título ('… 24"' → 24; 35.5 cuenta como 36). */
function ancho(texto: string): number | null {
  const m = norm(texto).match(/(\d{2}(?:\.\d)?)\s*"/);
  if (!m) return null;
  const n = Number(m[1]);
  return Math.abs(n - 35.5) < 0.01 ? 36 : n;
}

/** Tipo de equipo que menciona un texto. */
function clase(texto: string): "cava" | "congelador" | "refrigerador" | "columna" | null {
  const t = norm(texto);
  if (/\bcavas?\b|\bvino/.test(t)) return "cava";
  if (/congelador/.test(t)) return "congelador";
  if (/refrigerador\b/.test(t)) return "refrigerador";
  if (/columna/.test(t)) return "columna";
  return null;
}

/** Familia del modelo: RVY497790 → { letras: "RVY", num: "497" }. */
function familia(sku: string): { letras: string; num: string } | null {
  const m = sku.toUpperCase().match(/^([A-Z]{2,3})(\d{3})/);
  return m ? { letras: m[1], num: m[2] } : null;
}

const esExpressive = (p: ProductoVivo) => /expressive/i.test(p.titulo) || /^RV[A-Z]/.test(p.sku);

/** Tipo de accesorio de cocción (filtros.tipo) → tipos de equipo que lo usan. */
const DESTINO_COCCION: Record<string, string[]> = {
  "Accesorio de horno": ["Hornos", "Microondas"],
  "Accesorio de parrilla": ["Parrillas"],
  "Ducto o conexión de campana": ["Campanas"],
  "Motor de campana": ["Campanas"],
  "Montaje de campana": ["Campanas"],
};

/** Familias de equipo de cocción que puede mencionar un accesorio ("para AL 400 y VL 414", "AI/AW 442", "Hornos GO"). */
const FAMILIAS_COCCION = "AL|VL|AI|AW|AF|GO|GS|GM|BO|BX|BS|BM|EB|VI|VG|VR|VP|CX|CI|CG|CM|GC|WS|GW|DV|GV";

/**
 * Puntaje de un accesorio de cocción (Carla, 2026-10-09): solo para el tipo de
 * equipo que lo usa; si menciona familias de modelo, solo para esas; la medida
 * debe coincidir. Los ductos genéricos (sin familia) no se sugieren: dependen de
 * la instalación.
 */
function puntajeCoccion(equipo: ProductoVivo, acc: ProductoVivo): number {
  const tipoAcc = acc.filtros.tipo?.[0] ?? "";
  const texto = norm(acc.titulo);
  let destinos = DESTINO_COCCION[tipoAcc];
  if (!destinos) {
    // Filtros, cartuchos y kits: el destino lo dice el título.
    if (/campana|recirculacion|extractor/.test(texto)) destinos = ["Campanas"];
    else if (/cafetera/.test(texto)) destinos = ["Cafeteras"];
    else if (/horno|combi-vapor/.test(texto)) destinos = ["Hornos", "Microondas"];
    else if (/vario|parrilla|conexion/.test(texto)) destinos = ["Parrillas"];
    else return 0;
  }
  if (!destinos.includes(equipo.tipo)) return 0;
  if (/retractil/.test(texto) && !(equipo.filtros.diseno ?? []).includes("Retráctiles")) return 0;

  const fam = familia(equipo.sku);
  const menciones = [...acc.titulo.toUpperCase().replace(/\//g, " ").matchAll(new RegExp(`\\b(${FAMILIAS_COCCION})(?:\\s?(\\d{2,3}))?\\b`, "g"))];
  let pts = 10;
  if (menciones.length) {
    const propia = fam && menciones.some(([, l, n]) => l === fam.letras && (!n || fam.num.startsWith(n)));
    if (!propia) return 0;
    pts = menciones.some(([, , n]) => n) ? 100 : 60;
  } else if (tipoAcc === "Ducto o conexión de campana") {
    return 0;
  }
  const aAcc = ancho(acc.titulo);
  const aEq = ancho(equipo.titulo);
  if (aAcc && aEq) {
    if (aAcc !== aEq) return 0;
    pts += 30;
  }
  return pts;
}

/**
 * Accesorio que vive en la colección del propio equipo (Lavavajillas, Carla
 * 2026-10-09): si menciona modelos ("DF 211", "DF 481 / DF 481 F"), solo para
 * esos; si no, sirve a todos los de su tipo.
 */
function puntajeMismaColeccion(equipo: ProductoVivo, acc: ProductoVivo): number {
  const fam = familia(equipo.sku);
  const menciones = [...acc.titulo.toUpperCase().matchAll(/\b([A-Z]{2})\s?(\d{3})\b/g)];
  if (!menciones.length) return 20;
  return fam && menciones.some(([, l, n]) => l === fam.letras && n === fam.num) ? 100 : 0;
}

/** Puntaje de un accesorio para un equipo (0 = no aplica). */
function puntaje(equipo: ProductoVivo, acc: ProductoVivo): number {
  if (acc.tipo === "Accesorios de cocción") return puntajeCoccion(equipo, acc);
  if (acc.tipo === equipo.tipo) return puntajeMismaColeccion(equipo, acc);
  const texto = `${acc.titulo} ${(acc.filtros.compatible ?? []).join(" ")}`;
  const t = norm(texto).toUpperCase();
  const fam = familia(equipo.sku);
  let pts = 0;

  // Familias que menciona el accesorio: "para RVY 497", "Cava RW 404", "RW 46"
  // (familia corta) o solo la línea: "Cavas RVW", "para RF", "RB/RY".
  const LINEAS = "RVW|RVF|RVC|RVB|RVY|RW|RF|RC|RB|RY";
  const conNumero = [...t.matchAll(new RegExp(`\\b(${LINEAS})\\s?(\\d{2,3})\\b`, "g"))];
  const soloLinea = [...t.replace(/\//g, " ").matchAll(new RegExp(`\\b(${LINEAS})\\b(?!\\s?\\d)`, "g"))].map((m) => m[1]);
  if (conNumero.length) {
    const propia = fam && conNumero.some(([, l, n]) => l === fam.letras && fam.num.startsWith(n));
    if (!propia) return 0; // es de otro modelo
    pts += 100;
  } else if (soloLinea.length) {
    if (!fam || !soloLinea.includes(fam.letras)) return 0; // es de otra línea
    pts += 40;
  }

  // Línea: los accesorios oscuros (RVA…, "Oscuro", "Serie Expressive") son de la
  // serie Expressive; los RA… de acero claro, de las líneas anteriores.
  const accExpressive = /^RVA/.test(acc.sku) || /oscuro|expressive/i.test(texto);
  if (accExpressive !== esExpressive(equipo) && pts < 100) return 0;

  // Tipo de equipo: un accesorio para cavas no va con un congelador.
  const cEq = clase(`${equipo.tipo} ${equipo.titulo}`);
  const cAcc = clase(texto);
  if (cAcc && cEq && pts < 100) {
    const columnaOk = cAcc === "columna" && /columna/i.test(equipo.titulo);
    if (cAcc !== cEq && !columnaOk) return 0;
    pts += 20;
  }

  // Paneles, zoclos y rejillas sin modelo ni tipo: son para columnas de
  // refrigeración/congelación de esa medida (las cavas y los bottom mount
  // llevan los suyos, que dicen "para Cava…" o "para RVB 497").
  if (pts < 40 && !cAcc && /panel|zoclo|rejilla|marco|cambio de sentido/i.test(norm(texto))) {
    if (cEq === "cava" || !/columna/i.test(equipo.titulo)) return 0;
  }

  // "… para Panel de Cava": solo para equipos listos para panel.
  if (/para panel/i.test(norm(texto)) && !/panelable/i.test(equipo.titulo)) return 0;
  // Lo mismo con paneles y marcos de puerta en cavas: la cava con puerta de
  // cristal propia (no panelable) no los lleva.
  if (cEq === "cava" && /panel(es)? de puerta|^paneles|marco/i.test(norm(acc.titulo)) && !/panelable/i.test(equipo.titulo) && pts < 100) return 0;

  // Medida: si el accesorio dice medida, debe coincidir.
  const aAcc = ancho(texto);
  const aEq = ancho(equipo.titulo);
  if (aAcc && aEq && pts < 100) {
    if (aAcc !== aEq && !/\by\b/i.test(norm(texto))) return 0; // "Cavas 18\" y 24\"" vale para ambas
    pts += 30;
  }

  // Columnas: kits de conexión lado a lado y embellecedores.
  if (/columna/i.test(equipo.titulo) && /columnas/i.test(texto)) pts += 25;
  // Genéricos de refrigeración ("Contenedor … para Refrigeración"): poco peso.
  if (pts === 0 && /refrigeracion/i.test(norm(texto)) && /refrig|congel|columna/i.test(equipo.tipo + equipo.titulo)) pts = 5;

  return pts;
}

/** Sugerencias a mano de la pieza (data/sugerencias-marca.json: kits y accesorios). */
export function sugeridasAMano(sku: string): string[] {
  const m = MARCA[sku];
  return m ? [...(m.combos ?? []), ...(m.kits ?? []), ...(m.accesorios ?? [])].filter((s) => s !== sku) : [];
}

/** El mismo modelo en otros colores (data/sugerencias-marca.json), sin la pieza misma. */
export function otrosColores(sku: string): string[] {
  return (MARCA[sku]?.colores ?? []).filter((s) => s !== sku);
}

/**
 * Sugerencias de compra para `equipo` entre `candidatos` (accesorios y equipos
 * de colecciones relacionadas). Devuelve [] si no hay ninguna.
 */
export function sugerenciasDeCompra(equipo: ProductoVivo, candidatos: ProductoVivo[], tope?: number): ProductoVivo[] {
  const porSku = new Map(candidatos.map((c) => [c.sku, c]));
  const deMarca = MARCA[equipo.sku] ?? {};
  // 0. El mismo modelo en otros colores.
  const colores = (deMarca.colores ?? []).flatMap((s) => (s !== equipo.sku && porSku.has(s) ? [porSku.get(s)!] : []));
  const enColores = new Set(colores.map((c) => c.sku));
  // Pareja ↔ piezas (combos): van justo después de los colores, también en accesorios.
  const combos = (deMarca.combos ?? []).flatMap((s) => (s !== equipo.sku && porSku.has(s) && !enColores.has(s) ? [porSku.get(s)!] : []));
  if (esAccesorio(equipo)) return [...colores, ...combos]; // a un accesorio se le muestran similares (o sus otros colores y su pareja)
  const elegidos = new Map<string, number>();

  // 1. Catálogo del fabricante.
  const lista = FABRICANTE[equipo.sku];
  if (lista) {
    for (const sku of [...lista.accesorios, ...lista.limpieza, ...lista.combinables]) {
      const c = porSku.get(sku);
      // Equipos del mismo tipo no entran por aquí (como antes de sumar la colección propia a los candidatos).
      if (c && sku !== equipo.sku && !(c.tipo === equipo.tipo && !esAccesorio(c))) elegidos.set(sku, 1000);
    }
  }
  // Campanas (Carla, 2026-11-06): sus motores, insertos, cubreductos y kits van
  // siempre, en el orden de la lista (insertos y motores primero), y la rejilla
  // crece para que quepan todos. En los demás equipos pesan menos que las
  // campanas sugeridas para estufas y parrillas.
  const esCampana = equipo.tipo === "Campanas";
  const propios = (deMarca.accesorios ?? []).filter((sku) => porSku.has(sku) && sku !== equipo.sku);
  propios.forEach((sku, i) => elegidos.set(sku, esCampana ? 900 - i : 50));
  // Kits de color (puerta y faldón) y cubierta del asador (Alfresco): siempre, en el orden de la lista.
  const kits = (deMarca.kits ?? []).filter((sku) => porSku.has(sku) && sku !== equipo.sku);
  kits.forEach((sku, i) => elegidos.set(sku, 950 - i));
  const esCubierta = (c: ProductoVivo) => (c.filtros.tipo ?? []).includes("Cubierta protectora");
  const tieneCubierta = kits.some((sku) => esCubierta(porSku.get(sku)!));
  combos.forEach((c, i) => elegidos.set(c.sku, 980 - i));

  // 2. Reglas por familia, medida, línea y tipo. Una campana con lista propia no
  // pasa por aquí: la regla por medida colaba kits de otras series del mismo ancho.
  for (const c of esCampana && propios.length ? [] : candidatos) {
    if (c.sku === equipo.sku || c.marca !== equipo.marca || enColores.has(c.sku)) continue;
    // Asador con su cubierta en la lista (Alfresco): las de otro montaje no le quedan.
    if (tieneCubierta && esCubierta(c) && !kits.includes(c.sku)) continue;
    // Equipos del mismo tipo solo entran como "otros colores".
    if (c.tipo === equipo.tipo && !esAccesorio(c)) continue;
    let pts: number;
    if (esAccesorio(c)) {
      pts = puntaje(equipo, c);
    } else {
      // Equipo cruzado (campana para una parrilla): que cubra el ancho del equipo.
      const aEq = ancho(equipo.titulo);
      const aC = ancho(c.titulo);
      pts = !aEq || !aC || aC >= aEq ? 60 : 0;
    }
    if (pts > 0) elegidos.set(c.sku, Math.max(elegidos.get(c.sku) ?? 0, pts));
  }

  // Con más de 3 colores la rejilla pasa a tres filas para que sigan cabiendo campanas y accesorios.
  let total = colores.length > 3 ? MAX_SUGERENCIAS + 3 : MAX_SUGERENCIAS;
  // Campana: todos sus accesorios propios, en filas completas de 3 (tope 12).
  if (esCampana && colores.length + propios.length > total) total = Math.min(12, Math.ceil((colores.length + propios.length) / 3) * 3);
  // Kits de color: una fila más para que quepan los kits y al menos tres sugerencias más.
  if (kits.length) total = Math.max(total, Math.min(12, Math.ceil((colores.length + kits.length + 3) / 3) * 3));
  // En riel (ficha v3, lib/flags.ts) no hay filas que llenar: caben más.
  if (tope) total = Math.max(total, tope);
  const resto = [...elegidos.entries()]
    .map(([sku, pts]) => ({ p: porSku.get(sku)!, pts }))
    // Más relevantes primero; con foto antes que sin foto.
    .sort((a, b) => b.pts - a.pts || Number(b.p.imagenes.length > 0) - Number(a.p.imagenes.length > 0))
    .slice(0, total - colores.length)
    .map((x) => x.p);
  return [...colores, ...resto];
}

/** Filtros que no dicen nada de qué tan parecido es un equipo a otro. */
const FILTROS_SIN_PESO = new Set(["garantia", "promocion", "compatible", "accesorios_incluidos", "color", "acabado"]);

/**
 * "También te puede interesar" (ficha v3, Carla 2026-12-10): el mismo tipo de
 * equipo en OTRAS marcas, para comparar. Cuenta, en este orden: el mismo tile del
 * riel (empotrable con empotrable), el ancho del título, los filtros en común
 * (combustible, quemadores, instalación…) y un precio parecido. Como mucho dos
 * por marca, para que se vean varias; solo piezas con foto.
 */
/** Marca + título sin el gas: el mismo modelo en LP y en gas natural da la misma clave. */
function claveGemelo(c: ProductoVivo): string {
  const titulo = c.titulo
    .toLowerCase()
    .replace(/\b(a |de )?gas (lp|natural)\b|\b(lp|ng)\b/g, "")
    .replace(/[—–·,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return `${c.marca.toLowerCase()}|${titulo}`;
}

export function similaresDeOtrasMarcas(equipo: ProductoVivo, candidatos: ProductoVivo[], max = 10): ProductoVivo[] {
  const marca = equipo.marca.toLowerCase();
  const tile = tipoDePieza(equipo).slug;
  const aEq = ancho(equipo.titulo);
  const puntos = (c: ProductoVivo): number => {
    let pts = 0;
    if (tile && tipoDePieza(c).slug === tile) pts += 40;
    const aC = ancho(c.titulo);
    if (aEq && aC) {
      const d = Math.abs(aEq - aC);
      pts += d === 0 ? 30 : d <= 2 ? 20 : d <= 6 ? 5 : -20;
    }
    for (const [clave, valores] of Object.entries(equipo.filtros)) {
      if (FILTROS_SIN_PESO.has(clave)) continue;
      const otros = c.filtros[clave];
      if (otros?.some((v) => valores.includes(v))) pts += 6;
    }
    // Un precio al doble (o a la mitad) resta 15.
    if (equipo.mxn > 0 && c.mxn > 0) pts -= 15 * Math.abs(Math.log2(c.mxn / equipo.mxn));
    return pts;
  };
  const vistos = new Set<string>();
  const ordenados = candidatos
    .filter((c) => {
      if (c.marca.toLowerCase() === marca || !c.imagenes.length || esAccesorio(c) !== esAccesorio(equipo)) return false;
      if (vistos.has(c.sku)) return false;
      vistos.add(c.sku);
      return true;
    })
    .map((c) => ({ c, pts: puntos(c) }))
    .sort((a, b) => b.pts - a.pts);
  const porMarca = new Map<string, number>();
  const elegidos: ProductoVivo[] = [];
  // Gemelos (mismo modelo en LP y gas natural, o con el mismo título en otro
  // color) cuentan una vez: se queda el de más puntos.
  const gemelos = new Set<string>();
  for (const { c } of ordenados) {
    const n = porMarca.get(c.marca) ?? 0;
    if (n >= 2) continue;
    const clave = claveGemelo(c);
    if (gemelos.has(clave)) continue;
    gemelos.add(clave);
    porMarca.set(c.marca, n + 1);
    elegidos.push(c);
    if (elegidos.length >= max) break;
  }
  return elegidos;
}
