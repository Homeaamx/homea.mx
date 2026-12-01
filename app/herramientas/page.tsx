import type { Metadata } from "next";
import MarketingPage from "@/components/MarketingPage";
import { slotsPaquetesCocina } from "@/lib/paquetesCocina";
import { obtenerTipoCambio } from "@/lib/tipoCambio";

// Una hora: los paquetes de cocina llevan el precio vigente de cada equipo en Shopify.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Herramientas",
  description: "Herramientas y recursos HOMEA para planear y elegir tu equipamiento premium.",
  alternates: { canonical: "/herramientas" },
};

export default async function HerramientasPage() {
  const tc = await obtenerTipoCambio();
  return <MarketingPage file="herramientas.html" slots={await slotsPaquetesCocina(tc)} />;
}
