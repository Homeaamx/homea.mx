import type { MetadataRoute } from "next";
import { absUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // /api/ son respuestas JSON del sitio (buscador, tarjetas, carrito), no páginas.
    // Las páginas personales (/mi-proyecto, /wishlist, /cotizacion, /c/<ref>) NO se
    // bloquean aquí: llevan meta noindex y Google tiene que poder leerla.
    rules: { userAgent: "*", allow: "/", disallow: ["/api/"] },
    sitemap: absUrl("/sitemap.xml"),
  };
}
