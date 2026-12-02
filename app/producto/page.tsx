import type { Metadata } from "next";
import MarketingPage from "@/components/MarketingPage";

export const revalidate = 86400;

export const metadata: Metadata = {
  title: "Producto",
  description: "Ficha de producto premium con especificaciones, disponibilidad y asesoría HOMEA.",
  // Ficha de muestra del diseño (no es un producto real): fuera del índice y del
  // sitemap. Las fichas reales viven en /producto/<sku>.
  robots: { index: false, follow: true },
};

export default function ProductoPage() {
  return <MarketingPage file="producto.html" />;
}
