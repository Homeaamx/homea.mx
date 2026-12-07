// metaCapi.ts — la compra de Shopify hacia la API de Conversiones de Meta.
//
// Por qué existe: el Pixel del pago (shopify-pixels/meta-compra.js) vive en el
// navegador, y los bloqueadores, Safari y iOS se comen una parte de esas compras.
// Este módulo manda la MISMA compra desde el servidor, con el mismo `event_id`
// ("pedido-<número>"), así que Meta la cuenta una sola vez y solo usa la del
// servidor cuando la del navegador no llegó.
//
// Quién lo llama: el webhook de pedidos (app/api/shopify/pedidos/route.ts).
// Qué necesita en Vercel: META_CAPI_TOKEN (Meta → Administrador de eventos →
// Píxel 261643274699210 → Configuración → API de conversiones). Opcional:
// META_TEST_EVENT_CODE para ver los eventos en "Probar eventos" mientras se prueba.
//
// Datos personales: correo, teléfono, nombre y dirección viajan SOLO como SHA-256,
// que es lo que pide Meta. La IP y el navegador van tal cual (Meta no los acepta
// cifrados). No se guarda nada.

import { createHash } from "node:crypto";

export const PIXEL_META = "261643274699210";
const VERSION_GRAPH = "v27.0";

/** Atributos del carrito que anota app/acciones/medicionPago.ts. El guion bajo
 *  inicial los esconde de la vista del cliente en Shopify. */
export const ATRIBUTOS_MEDICION = {
  origen: "_homea_origen",
  publicidad: "_homea_publicidad",
  fbp: "_fbp",
  fbc: "_fbc",
} as const;

/** Lo que se usa del pedido que manda el webhook `orders/create` de Shopify. */
export type PedidoShopify = {
  id: number | string;
  created_at?: string;
  currency?: string;
  total_price?: string;
  email?: string | null;
  contact_email?: string | null;
  phone?: string | null;
  browser_ip?: string | null;
  order_status_url?: string | null;
  test?: boolean;
  client_details?: { browser_ip?: string | null; user_agent?: string | null } | null;
  customer?: { id?: number | string; email?: string | null; phone?: string | null } | null;
  billing_address?: Direccion | null;
  shipping_address?: Direccion | null;
  note_attributes?: { name: string; value: string }[] | null;
  line_items?: { sku?: string | null; product_id?: number | null; variant_id?: number | null; quantity?: number; price?: string }[];
};

type Direccion = {
  first_name?: string | null;
  last_name?: string | null;
  city?: string | null;
  province_code?: string | null;
  zip?: string | null;
  country_code?: string | null;
  phone?: string | null;
};

/** Id del evento compartido con el Pixel del pago: "pedido-<número de pedido>". */
export function idEventoCompra(idPedido: number | string): string {
  return "pedido-" + String(idPedido).split("/").pop();
}

export function atributoDe(pedido: PedidoShopify, clave: string): string | undefined {
  return pedido.note_attributes?.find((a) => a.name === clave)?.value || undefined;
}

/** El pedido salió del sitio y el visitante aceptó publicidad: solo así se manda. */
export function compraMedible(pedido: PedidoShopify): boolean {
  return (
    atributoDe(pedido, ATRIBUTOS_MEDICION.origen) === "web" &&
    atributoDe(pedido, ATRIBUTOS_MEDICION.publicidad) === "1"
  );
}

const sha = (valor: string) => createHash("sha256").update(valor, "utf8").digest("hex");

/** Normaliza como pide Meta y cifra; vacío → nada. */
function cifrado(valor: string | null | undefined, normalizar: (v: string) => string = (v) => v): string[] | undefined {
  const limpio = normalizar(String(valor ?? "").trim().toLowerCase());
  return limpio ? [sha(limpio)] : undefined;
}

/** Teléfono con lada de país, solo dígitos: un celular de 10 dígitos es de México. */
function telefono(v: string): string {
  const digitos = v.replace(/\D/g, "");
  return digitos.length === 10 ? "52" + digitos : digitos;
}

export function eventoCompra(pedido: PedidoShopify, urlRespaldo: string) {
  const dir = pedido.billing_address || pedido.shipping_address || {};
  const lineas = pedido.line_items ?? [];
  const idDe = (l: (typeof lineas)[number]) => l.sku || String(l.product_id ?? l.variant_id ?? "");
  const segundos = Math.floor(new Date(pedido.created_at ?? Date.now()).getTime() / 1000);

  const user_data: Record<string, unknown> = {
    em: cifrado(pedido.email || pedido.contact_email || pedido.customer?.email),
    ph: cifrado(pedido.phone || dir.phone || pedido.customer?.phone, telefono),
    fn: cifrado(dir.first_name),
    ln: cifrado(dir.last_name),
    ct: cifrado(dir.city, (v) => v.replace(/\s+/g, "")),
    st: cifrado(dir.province_code),
    zp: cifrado(dir.zip, (v) => v.replace(/\s+/g, "")),
    country: cifrado(dir.country_code),
    external_id: pedido.customer?.id ? [sha(String(pedido.customer.id))] : undefined,
    client_ip_address: pedido.client_details?.browser_ip || pedido.browser_ip || undefined,
    client_user_agent: pedido.client_details?.user_agent || undefined,
    fbp: atributoDe(pedido, ATRIBUTOS_MEDICION.fbp),
    fbc: atributoDe(pedido, ATRIBUTOS_MEDICION.fbc),
  };
  for (const k of Object.keys(user_data)) if (user_data[k] === undefined) delete user_data[k];

  return {
    event_name: "Purchase",
    // Meta rechaza eventos de más de 7 días: un webhook reintentado tarde se recorta.
    event_time: Math.max(segundos, Math.floor(Date.now() / 1000) - 6 * 86_400),
    event_id: idEventoCompra(pedido.id),
    action_source: "website",
    event_source_url: pedido.order_status_url || urlRespaldo,
    user_data,
    custom_data: {
      value: Number(pedido.total_price ?? 0),
      currency: pedido.currency || "MXN",
      content_type: "product",
      content_ids: lineas.map(idDe).filter(Boolean),
      contents: lineas.map((l) => ({ id: idDe(l), quantity: l.quantity ?? 1, item_price: Number(l.price ?? 0) })),
      num_items: lineas.reduce((n, l) => n + (l.quantity ?? 0), 0),
      order_id: String(pedido.id),
    },
  };
}

export type ResultadoEnvio = { ok: boolean; detalle: string };

/** Manda eventos a la API de Conversiones. Nunca lanza: devuelve qué pasó. */
export async function enviarAMeta(eventos: unknown[]): Promise<ResultadoEnvio> {
  const token = process.env.META_CAPI_TOKEN;
  if (!token) return { ok: false, detalle: "sin META_CAPI_TOKEN" };
  const cuerpo: Record<string, unknown> = { data: eventos };
  if (process.env.META_TEST_EVENT_CODE) cuerpo.test_event_code = process.env.META_TEST_EVENT_CODE;
  try {
    const r = await fetch(`https://graph.facebook.com/${VERSION_GRAPH}/${PIXEL_META}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(8000),
    });
    const texto = await r.text();
    // La respuesta no trae el token; se recorta por si acaso.
    return { ok: r.ok, detalle: `${r.status} ${texto.slice(0, 300)}` };
  } catch (error) {
    return { ok: false, detalle: error instanceof Error ? error.message : String(error) };
  }
}
