// /api/shopify/borradores — webhooks "draft_orders/create" y "draft_orders/update".
//
// Cuando un borrador lleva la etiqueta `cotizacion-revision` o `cotizacion-final`,
// el sitio le escribe en Notas su "Liga para el cliente (copiar y pegar):" y, si no
// viene de una pre-cotización web (borrador hecho a mano o duplicado), le arma su
// documento con el cliente y las piezas del borrador (lib/cotizacionLiga.ts;
// Carla, 2026-12-09). El vendedor no toca el sitio: no hay medidores de anuncios.
//
// Alta: la suscripción la crea la app "HOMEA Sitio Web" por la Admin API
// (webhookSubscriptionCreate, ver docs/PENDIENTES-CARRITO-SHOPIFY.md), así que
// Shopify firma con el client secret de la app. También se acepta la firma de los
// webhooks creados a mano en Configuración → Notificaciones (SHOPIFY_WEBHOOK_SECRET).
//
// A Shopify se le contesta de inmediato; el trabajo corre después (`after`).

import { createHmac, timingSafeEqual } from "node:crypto";

import { after, NextResponse } from "next/server";

import { ligarBorrador, origenLigas } from "@/lib/cotizacionLiga";
import { origenPublico } from "@/lib/origen";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TEMAS = new Set(["draft_orders/create", "draft_orders/update"]);

function firmaValida(cuerpo: string, firma: string | null): boolean {
  if (!firma) return false;
  const recibida = Buffer.from(firma, "base64");
  return [process.env.SHOPIFY_ADMIN_CLIENT_SECRET, process.env.SHOPIFY_WEBHOOK_SECRET]
    .filter((s): s is string => Boolean(s))
    .some((secreto) => {
      const esperada = createHmac("sha256", secreto).update(cuerpo, "utf8").digest();
      return recibida.length === esperada.length && timingSafeEqual(recibida, esperada);
    });
}

export async function POST(request: Request) {
  const cuerpo = await request.text();
  if (!firmaValida(cuerpo, request.headers.get("x-shopify-hmac-sha256"))) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  if (!TEMAS.has(request.headers.get("x-shopify-topic") ?? "")) {
    return NextResponse.json({ ok: true, omitido: "tema" });
  }

  let borrador: { admin_graphql_api_id?: string; tags?: string };
  try {
    borrador = JSON.parse(cuerpo);
  } catch {
    return NextResponse.json({ ok: true, omitido: "json" });
  }
  const gid = borrador.admin_graphql_api_id;
  // Filtro rápido con lo que ya trae el aviso; ligarBorrador lo vuelve a revisar.
  if (!gid || !/\bcotizacion-(revision|final)\b/.test(borrador.tags ?? "")) {
    return NextResponse.json({ ok: true, omitido: "sin-etiqueta" });
  }

  const origen = origenLigas(await origenPublico());
  after(async () => {
    const r = await ligarBorrador(gid, origen);
    if (r === "error" || r === "no-encontrado") console.error(`[borradores] ${gid}: ${r}`);
  });
  return NextResponse.json({ ok: true });
}
