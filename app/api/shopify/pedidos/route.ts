// /api/shopify/pedidos — webhook "Creación de pedido" (orders/create) de Shopify.
//
// Cada pedido que sale del sitio se manda a Meta como `Purchase` desde el
// servidor (lib/metaCapi.ts). Es el respaldo del Pixel del pago: con el mismo
// `event_id`, Meta cuenta la compra una sola vez.
//
// Cómo se da de alta (Carla, una vez): Shopify → Configuración → Notificaciones →
// Webhooks → Crear webhook → "Creación de pedido", JSON, URL
// https://www.homea.mx/api/shopify/pedidos. La clave con la que Shopify firma
// (aparece abajo de la lista de webhooks) va en Vercel como SHOPIFY_WEBHOOK_SECRET.
// Pasos completos: docs/DIA-DE-MIGRACION.md, A3b.
//
// Reglas:
//   - Sin firma válida no se hace nada (401): la URL es pública.
//   - Solo pedidos del sitio con publicidad aceptada (compraMedible). Los borradores
//     del equipo de ventas y el punto de venta no traen la marca del sitio.
//   - A Shopify se le contesta de inmediato; el envío a Meta corre después
//     (`after`). Si Shopify no recibe 200 en 5 s, reintenta y desactiva el webhook
//     tras muchos fallos.

import { createHmac, timingSafeEqual } from "node:crypto";

import { after, NextResponse } from "next/server";

import { compraMedible, enviarAMeta, eventoCompra, idEventoCompra, type PedidoShopify } from "@/lib/metaCapi";
import { SITE_URL } from "@/lib/site";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function firmaValida(cuerpo: string, firma: string | null): boolean {
  const secreto = process.env.SHOPIFY_WEBHOOK_SECRET;
  if (!secreto || !firma) return false;
  const esperada = createHmac("sha256", secreto).update(cuerpo, "utf8").digest();
  const recibida = Buffer.from(firma, "base64");
  return recibida.length === esperada.length && timingSafeEqual(recibida, esperada);
}

export async function POST(request: Request) {
  const cuerpo = await request.text();
  if (!firmaValida(cuerpo, request.headers.get("x-shopify-hmac-sha256"))) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  if (request.headers.get("x-shopify-topic") !== "orders/create") {
    return NextResponse.json({ ok: true, omitido: "tema" });
  }

  let pedido: PedidoShopify;
  try {
    pedido = JSON.parse(cuerpo) as PedidoShopify;
  } catch {
    return NextResponse.json({ ok: true, omitido: "json" });
  }
  if (!compraMedible(pedido)) {
    return NextResponse.json({ ok: true, omitido: "sin-consentimiento-o-fuera-del-sitio" });
  }

  after(async () => {
    const r = await enviarAMeta([eventoCompra(pedido, SITE_URL)]);
    const linea = `[pedidos] ${idEventoCompra(pedido.id)} → Meta ${r.detalle}`;
    if (r.ok) console.log(linea);
    else console.error(linea);
  });
  return NextResponse.json({ ok: true });
}
