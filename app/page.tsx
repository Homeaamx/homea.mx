import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import MarketingPage from "@/components/MarketingPage";
import { organizacionLd } from "@/lib/jsonLd";

export const revalidate = 86400;

export const metadata: Metadata = {
  // absolute: la plantilla del layout ("%s · HOMEA") repetiría la marca.
  title: { absolute: "HOMEA — Electrodomésticos premium" },
  description:
    "Equipamiento premium para tu hogar: refrigeración, cocción, baños, exterior y más. Marcas oficiales, asesoría experta y showroom en Querétaro.",
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <>
      <MarketingPage file="home.html" />
      <JsonLd data={organizacionLd()} />
    </>
  );
}
