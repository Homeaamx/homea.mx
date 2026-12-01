// /api/fichas?q=… — buscador de fichas técnicas de /herramientas#fichas.
//
// Igual que /api/buscar (Storefront API, solo lo publicado en el canal
// Headless), pero cada fila trae el PDF de la ficha técnica y el de la guía de
// instalación para abrirlos directo desde el desplegable.

import { NextResponse } from "next/server";

import { buscarFichas } from "@/lib/shopify/buscar";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  const respuesta = await buscarFichas(q);
  return NextResponse.json(
    { q, ...respuesta },
    {
      // Como /api/buscar: el CDN cachea 5 min; la consulta a Shopify también.
      headers: { "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=86400" },
    },
  );
}
