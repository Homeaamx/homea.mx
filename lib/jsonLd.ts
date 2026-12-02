// Datos estructurados (schema.org) compartidos por varias plantillas.
//
// Regla de oro SEO (CLAUDE.md §6): cada plantilla principal lleva su JSON-LD —
// Organization/LocalBusiness en la home, BreadcrumbList en listados y fichas,
// Product en la ficha (app/producto/[slug]/page.tsx).

import { WHATSAPP_PHONE } from "@/lib/whatsapp";
import { absUrl, SITE_NAME, SITE_URL } from "@/lib/site";

/** Un nivel de la miga. Sin `ruta` = la página actual (último nivel). */
export interface Miga {
  nombre: string;
  ruta?: string;
}

export function breadcrumbLd(migas: Miga[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: migas.map((m, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: m.nombre,
      ...(m.ruta ? { item: absUrl(m.ruta) } : {}),
    })),
  };
}

/**
 * HOMEA como organización y como tienda con showroom (Querétaro). Mismos datos
 * que el pie y /contacto; si cambian ahí, cambian aquí.
 */
export function organizacionLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": ["Organization", "HomeGoodsStore"],
    "@id": `${SITE_URL}/#organizacion`,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    logo: absUrl("/assets/black_logo_homea.webp"),
    image: absUrl("/assets/black_logo_homea.webp"),
    description:
      "Distribuidor de electrodomésticos y equipamiento premium de alta gama. Asesoría, showroom en Querétaro y entregas en todo México.",
    foundingDate: "2004",
    telephone: "+52 442 216 3552",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Del Ahuehuete 7, Álamos 1a Sección",
      addressLocality: "Santiago de Querétaro",
      addressRegion: "Qro.",
      postalCode: "76160",
      addressCountry: "MX",
    },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        opens: "09:00",
        closes: "19:00",
      },
      { "@type": "OpeningHoursSpecification", dayOfWeek: "Saturday", opens: "10:00", closes: "14:00" },
    ],
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "sales",
      telephone: `+${WHATSAPP_PHONE}`,
      areaServed: "MX",
      availableLanguage: "es",
    },
    areaServed: { "@type": "Country", name: "México" },
    sameAs: ["https://www.facebook.com/homea.mx/", "https://www.instagram.com/homea_mx/"],
  };
}
