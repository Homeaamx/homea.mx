import type { Metadata } from "next";
import MarketingPage from "@/components/MarketingPage";
import { productosEnStock } from "@/lib/shopify/catalogoVivo";
import { esOferta, panelFiltrosHtml, rejillaHtml } from "@/lib/shopify/htmlCatalogo";
import { opcionesPanelMacro } from "@/lib/shopify/panelMacro";
import { obtenerTipoCambio } from "@/lib/tipoCambio";

// Una hora, igual que las páginas de marca: el stock cambia con el catálogo.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Ofertas y Promociones",
  description:
    "Piezas en stock con precio final, paquetes de proveedor y promociones de temporada. Mejoramos cualquier oferta.",
  alternates: { canonical: "/ofertas" },
};

/** Hasta 500 piezas; public/catalogo.js las pagina de 50 en 50 (selector 50/100/200 y
 *  flechas ‹ 1 2 › abajo, igual que los demás listados; Carla, 2026-11-30). */
const MAXIMO = 500;

/**
 * Stock con precio final: mismo catálogo que /productos/cocina-y-bar (panel de
 * filtros de esa macro, decisión Carla 2026-10-19), con las piezas de Shopify en
 * `filtros.disponibilidad = "En stock"` que además traen un descuento MAYOR al
 * normal de su marca (Carla, 2026-11-02; ver `esOferta`). Sin piezas, el panel y
 * la rejilla quedan listos (vacíos) para cuando se carguen los precios especiales.
 */
async function slotsDeStock(): Promise<Record<string, string>> {
  const tc = await obtenerTipoCambio();
  const productos = (await productosEnStock(MAXIMO)).filter((p) => esOferta(p, tc));
  const n = productos.length;
  const rejilla = n ? rejillaHtml(productos, tc) : "";
  return {
    "stock-filtros": panelFiltrosHtml(productos, { tc, ...opcionesPanelMacro("cocina-y-bar", productos) }),
    "stock-conteo": `${n} ${n === 1 ? "pieza" : "piezas"} en oferta`,
    "stock-grid": rejilla,
  };
}

export default async function OfertasPage() {
  return <MarketingPage file="ofertas.html" slots={await slotsDeStock()} />;
}
