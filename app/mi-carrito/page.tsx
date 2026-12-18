import type { Metadata } from "next";

import MiProyectoPagina from "@/components/MiProyectoPagina";

// /mi-carrito — la página de "Mi carrito" (antes "Mi proyecto" en /mi-proyecto,
// que redirige aquí con 301 desde next.config.js; Carla, 2026-12-18) (mismo diseño que /wishlist). El
// contenido es el carrito de Shopify, que llega por contexto en el navegador;
// la página en sí es estática y personal: no se indexa ni va al sitemap.
export const revalidate = 86400;

export const metadata: Metadata = {
  title: "Mi carrito",
  description:
    "Las piezas de tu carrito HOMEA: paga en línea las que cumplen la regla de compra o envía el listado a un ejecutivo con tu cotización preliminar.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/mi-carrito" },
};

export default function MiCarritoPage() {
  return <MiProyectoPagina />;
}
