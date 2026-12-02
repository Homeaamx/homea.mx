import type { Metadata } from "next";
import { notFound } from "next/navigation";

import JsonLd from "@/components/JsonLd";
import MarketingPage from "@/components/MarketingPage";
import { breadcrumbLd } from "@/lib/jsonLd";
import { categoriaFile, getDescription, getH1, getMain, getTitle, subcategoriaFile, subcategoriaParams } from "@/lib/preview";
import { productosDeSub1 } from "@/lib/shopify/listados";
import { tiposDeSub1 } from "@/lib/shopify/coleccionesWeb";
import { conteoHtml, panelFiltrosHtml, rejillaHtml } from "@/lib/shopify/htmlCatalogo";
import { obtenerTipoCambio } from "@/lib/tipoCambio";

// ISR — una hora: la rejilla trae precios y productos vivos de Shopify.
export const revalidate = 3600;
// Solo las subcategorías precomputadas (subcategoria-<cat>--<sub>.html) existen → resto 404.
export const dynamicParams = false;

interface Params {
  categoria: string;
  subcategoria: string;
}

function exists({ categoria, subcategoria }: Params): boolean {
  return subcategoriaParams().some(
    (p) => p.categoria === categoria && p.subcategoria === subcategoria
  );
}

export function generateStaticParams(): Params[] {
  return subcategoriaParams();
}

export async function generateMetadata(props: { params: Promise<Params> }): Promise<Metadata> {
  const params = await props.params;
  if (!exists(params)) return {};
  const file = subcategoriaFile(params.categoria, params.subcategoria);
  return {
    title: getTitle(file),
    description: getDescription(file),
    alternates: {
      canonical: `/productos/${params.categoria}/${params.subcategoria}`,
    },
  };
}

/**
 * Catálogo vivo: si la Subcategoría 1 ya tiene tipos publicados en Shopify, sus
 * productos sustituyen las tarjetas estáticas del preview (slots de rango
 * `catalogo-*`). Si Shopify no contesta, la página se queda con el preview.
 */
async function slotsDeCatalogo(file: string, params: Params): Promise<Record<string, string>> {
  const tipos = tiposDeSub1(params.categoria, params.subcategoria);
  if (!tipos.length) return {};
  const productos = await productosDeSub1(params.categoria, params.subcategoria);

  // Los tipos del riel (aunque aún no tengan piezas) entran al grupo "Tipo":
  // elegir uno vacío muestra el aviso en vez de dejar todo el catálogo visible.
  const riel = [
    ...getMain(file).matchAll(/<a class="subcat" data-tipo="([^"]+)"[\s\S]*?<span class="lbl">([^<]+)<\/span>/g),
  ].map((m) => ({ slug: m[1], nombre: m[2].replace(/&amp;/g, "&") }));

  const tc = await obtenerTipoCambio();
  // Sin piezas todavía, el panel enseña igual la tabla de filtros de sus tipos
  // (Carla, 2026-10-13) y el aviso de migración del preview se queda en la rejilla.
  return {
    "catalogo-filtros": panelFiltrosHtml(productos, {
      tc,
      conTipo: true,
      tiposRiel: riel,
      tipos: tipos.map((t) => t.tipo),
    }),
    ...(productos.length ? { "catalogo-grid": rejillaHtml(productos, tc, { lista: `/productos/${params.categoria}/${params.subcategoria}` }) } : {}),
    "catalogo-conteo": conteoHtml(productos),
  };
}

export default async function SubcategoriaPage(props: { params: Promise<Params> }) {
  const params = await props.params;
  if (!exists(params)) notFound();
  const file = subcategoriaFile(params.categoria, params.subcategoria);
  const migas = breadcrumbLd([
    { nombre: "Inicio", ruta: "/" },
    { nombre: getH1(categoriaFile(params.categoria)) ?? params.categoria, ruta: `/productos/${params.categoria}` },
    { nombre: getH1(file) ?? params.subcategoria },
  ]);
  return (
    <>
      <MarketingPage file={file} slots={await slotsDeCatalogo(file, params)} />
      <JsonLd data={migas} />
    </>
  );
}
