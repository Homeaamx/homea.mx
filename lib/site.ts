// Config global del sitio.
export const SITE_URL = "https://www.homea.mx";
export const SITE_NAME = "HOMEA";
/**
 * Dominio donde Shopify muestra el pago (el principal de la tienda). Es distinto de
 * NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN, por donde el sitio consulta a Shopify. Es
 * checkout.homea.mx desde el 2026-12-29 (antes homeashop.mx, que ya redirige ahí).
 */
export const CHECKOUT_DOMAIN = process.env.NEXT_PUBLIC_SHOPIFY_CHECKOUT_DOMAIN || "checkout.homea.mx";

/** URL absoluta a partir de una ruta interna ("/guias/..."). */
export function absUrl(path: string): string {
  return new URL(path, SITE_URL).toString();
}
