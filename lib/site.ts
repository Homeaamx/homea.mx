// Config global del sitio.
export const SITE_URL = "https://www.homea.mx";
export const SITE_NAME = "HOMEA";
/**
 * Dominio donde Shopify muestra el pago (el principal de la tienda). Es distinto de
 * NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN, por donde el sitio consulta a Shopify. Al conectar
 * checkout.homea.mx se cambia aquí o con la variable.
 */
export const CHECKOUT_DOMAIN = process.env.NEXT_PUBLIC_SHOPIFY_CHECKOUT_DOMAIN || "homeashop.mx";

/** URL absoluta a partir de una ruta interna ("/guias/..."). */
export function absUrl(path: string): string {
  return new URL(path, SITE_URL).toString();
}
