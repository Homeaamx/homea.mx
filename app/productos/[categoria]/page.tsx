import type { Metadata } from "next";
import { notFound } from "next/navigation";

import JsonLd from "@/components/JsonLd";
import MarketingPage from "@/components/MarketingPage";
import { breadcrumbLd } from "@/lib/jsonLd";
import { categoriaFile, categoriaSlugs, getDescription, getH1, getMain, getTilesRiel, getTitle } from "@/lib/preview";
import { tiposDeMacro } from "@/lib/shopify/coleccionesWeb";
import { productosDeMacro } from "@/lib/shopify/listados";
import { opcionesPanelMacro } from "@/lib/shopify/panelMacro";
import filtrosWeb from "@/data/filtros-web.json";
import marcasPdf from "@/data/marcas-pdf-subcategorias.json";
import { marcaPorSlug, rutaMarca } from "@/lib/marcas";
import { PASO_PRECIO_MACRO, conteoHtml, panelFiltrosHtml, rejillaHtml, slugValor } from "@/lib/shopify/htmlCatalogo";
import { obtenerTipoCambio } from "@/lib/tipoCambio";

// ISR — una hora: la rejilla trae precios y productos vivos de Shopify.
export const revalidate = 3600;
// Solo las categorías precomputadas (categoria-<slug>.html) existen → resto 404.
export const dynamicParams = false;

interface Params {
  categoria: string;
}

export function generateStaticParams(): Params[] {
  return categoriaSlugs().map((categoria) => ({ categoria }));
}

export async function generateMetadata(props: { params: Promise<Params> }): Promise<Metadata> {
  const params = await props.params;
  if (!categoriaSlugs().includes(params.categoria)) return {};
  const file = categoriaFile(params.categoria);
  return {
    title: tituloMacro(file) ?? getTitle(file),
    description: getDescription(file) ?? descripcionMacro(file),
    alternates: { canonical: `/productos/${params.categoria}` },
  };
}

/** Lista en español: "a, b y c". */
const enLista = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}` : xs[0] ?? "");

/**
 * Título con lo que se busca, no "Catálogo": "Cocina y Bar: Refrigeración, Cocción,
 * Lavavajillas y más". Sale del H1 y de los tiles del riel de la propia página.
 */
function tituloMacro(file: string): string | undefined {
  const h1 = getH1(file);
  const tiles = getTilesRiel(file);
  if (!h1 || !tiles.length) return undefined;
  return tiles.length > 3 ? `${h1}: ${tiles.slice(0, 3).join(", ")} y más` : `${h1}: ${enLista(tiles)}`;
}

/** En minúsculas para ir a media frase, salvo siglas ("WC y Sanitarios" → "WC y sanitarios"). */
const minusculas = (t: string) =>
  t
    .split(" ")
    .map((w) => (/^[A-ZÁÉÍÓÚÑ]{2,}$/.test(w) ? w : w.toLowerCase()))
    .join(" ");

function descripcionMacro(file: string): string | undefined {
  const h1 = getH1(file);
  const tiles = getTilesRiel(file);
  if (!h1 || !tiles.length) return undefined;
  return `${h1} premium en HOMEA: ${enLista(tiles.map(minusculas))}. Marcas oficiales, asesoría experta, showroom en Querétaro y entregas en todo México.`;
}

/**
 * Catálogo vivo de la macrocategoría: todas las piezas publicadas en Shopify de
 * sus tipos (TIPOS_WEB → colecciones) sustituyen la maqueta del preview (slots
 * `catalogo-*`). El panel cruza Subcategoría · Tipo de producto · Marca · los
 * filtros `filtros.*` de cada tipo. Sin tipos o sin respuesta de Shopify, la
 * página se queda con el preview.
 */
async function slotsDeCatalogo(file: string, categoria: string): Promise<Record<string, string>> {
  const tipos = tiposDeMacro(categoria);
  if (!tipos.length) return {};
  const productos = await productosDeMacro(categoria);
  // Macros de una sola colección con el riel por filtro (Electrodomésticos
  // menores, Lavandería, Aire acondicionado): los tiles son casillas del grupo
  // de la tabla ("Tipo" / "Tipo de funcionamiento"), no un grupo aparte.
  const conEje = tipos.find((t) => t.ejeRiel);
  if (conEje?.ejeRiel) {
    const eje = conEje.ejeRiel;
    // Tiles del riel que filtran en esta misma página (?tipo=).
    const riel = [
      ...getMain(file).matchAll(/<a class="subcat" data-tipo="([^"]+)"[\s\S]*?<span class="lbl">([^<]+)<\/span>/g),
    ].map((m) => ({ slug: m[1], nombre: m[2].replace(/&amp;/g, "&") }));
    // Texto exacto de la tabla de filtros para cada casilla ("Centros de lavado",
    // "Solo frío"), aunque el tile del riel lo escriba distinto.
    const tabla = (filtrosWeb.subcategorias as Record<string, { nombre: string; valores?: string[] }[]>)[conEje.tipo] ?? [];
    const valoresTabla = tabla.find((d) => d.nombre === eje.nombre)?.valores ?? [];
    const textoDe = (slug: string) => {
      const k = slugValor(eje.valores?.[slug] ?? slug);
      return valoresTabla.find((v) => slugValor(v) === k);
    };
    const tc = await obtenerTipoCambio();
    return {
      "catalogo-filtros": panelFiltrosHtml(productos, {
        tc,
        mosaico: riel.map((r) => ({ eje: eje.nombre, slug: r.slug, nombre: textoDe(r.slug) ?? r.nombre, valor: eje.valores?.[r.slug] })),
        tipos: tipos.map((t) => t.tipo),
      }),
      ...(productos.length ? { "catalogo-grid": rejillaHtml(productos, tc, { lista: `/productos/${categoria}` }) } : {}),
      "catalogo-conteo": conteoHtml(productos),
    };
  }
  // Riel + tipos de las subcategorías: lib/shopify/panelMacro.ts (lo comparte /ofertas).
  const tc = await obtenerTipoCambio();
  return {
    "catalogo-filtros": panelFiltrosHtml(productos, {
      tc,
      ...opcionesPanelMacro(categoria, productos),
      // Cocina y Bar general junta todo el catálogo: rangos más anchos (Carla, 2026-11-03).
      ...(categoria === "cocina-y-bar" ? { pasoPrecio: PASO_PRECIO_MACRO } : {}),
    }),
    ...(productos.length ? { "catalogo-grid": rejillaHtml(productos, tc, { lista: `/productos/${categoria}` }) } : {}),
    "catalogo-conteo": conteoHtml(productos),
  };
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Macros que solo se publican con PDF (Baños, Vapor y Sauna, Wellness,
 * Recubrimientos, Chimeneas): en lugar de productos, una tarjeta por marca con
 * las subcategorías que maneja (`data-subs`); el script de la página las filtra
 * con la casilla de Subcategoría y el riel, y cada una lleva a /marcas/<slug>.
 */
function slotsDeMarcasPdf(categoria: string): Record<string, string> | null {
  const mapa = (marcasPdf.macros as Record<string, Record<string, string[]>>)[categoria];
  if (!mapa) return null;
  const tarjetas = Object.entries(mapa)
    .map(([slug, subs]) => ({ marca: marcaPorSlug(slug), subs }))
    .filter((x): x is { marca: NonNullable<ReturnType<typeof marcaPorSlug>>; subs: string[] } => Boolean(x.marca))
    .sort((a, b) => a.marca.nombre.localeCompare(b.marca.nombre, "es"))
    .map(({ marca, subs }) => {
      const foto = marca.foto ? ` style="--lazy-bg:url('${esc(marca.foto)}')"` : "";
      const logo = marca.logo
        ? `<img class="bt-logo" src="${esc(marca.logo)}" alt="${esc(marca.nombre.toUpperCase())}" loading="lazy" decoding="async" onerror="this.closest('.brandtile').classList.add('no-logo')">`
        : "";
      return `<a class="brandtile bg-ready${marca.logo ? "" : " no-logo"}" href="${rutaMarca(marca)}" data-brand="${esc(marca.slug)}" data-subs="${esc(subs.join(" "))}" aria-label="${esc(`Ver la marca ${marca.nombre}`)}"${foto}>${logo}<span class="bn">${esc(marca.nombre.toUpperCase())}</span></a>`;
    });
  return { "marcas-pdf": tarjetas.join("") };
}

export default async function CategoriaPage(props: { params: Promise<Params> }) {
  const params = await props.params;
  if (!categoriaSlugs().includes(params.categoria)) notFound();
  const slots =
    slotsDeMarcasPdf(params.categoria) ??
    (await slotsDeCatalogo(categoriaFile(params.categoria), params.categoria));
  const file = categoriaFile(params.categoria);
  return (
    <>
      <MarketingPage file={file} slots={slots} />
      <JsonLd data={breadcrumbLd([{ nombre: "Inicio", ruta: "/" }, { nombre: getH1(file) ?? params.categoria }])} />
    </>
  );
}
