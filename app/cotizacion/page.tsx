import type { Metadata } from "next";

import PreCotizacion from "@/components/PreCotizacion";
import { armarPartida } from "@/lib/cotizacionServidor";
import {
  datosDeQuery,
  folioDe,
  parsearPartidas,
  serializarPartidas,
  type PartidaCotizacion,
} from "@/lib/cotizacion";

import BotonImprimir from "./BotonImprimir";

// /cotizacion?p=SKU:cant,…&n=&t=&c=&z=&e=&y= — la pre-cotización (formato SAE
// simplificado, components/PreCotizacion.tsx) tal como la vio el cliente en el
// modal de "Mi proyecto". Se recompone en cada visita con los precios de
// Shopify (en la moneda original de cada pieza, sin tipo de cambio); no se
// guarda nada. Personal y efímera: no se indexa.
//
// Desde 2026-10-12 el modal guarda cada envío como pedido borrador y manda la
// liga /c/<ref> (app/c/[ref]). Esta página queda para las ligas ya enviadas y
// como respaldo si Shopify no responde al guardar. Sin botón de WhatsApp (Carla,
// 2026-12-30): el listado ya se envió, solo se imprime o se guarda en PDF.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pre-cotización",
  robots: { index: false, follow: false },
};

export default async function CotizacionPage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await props.searchParams;
  const uno = (clave: string) => {
    const v = sp[clave];
    return Array.isArray(v) ? v[0] : v;
  };
  const refs = parsearPartidas(uno("p"));
  const p = serializarPartidas(refs);
  const datos = datosDeQuery(uno);
  const hoy = new Date();
  const folio = folioDe(p, hoy);

  const partidas: PartidaCotizacion[] = (await Promise.all(refs.map((r) => armarPartida(r.sku, r.cantidad, r.tono)))).filter(
    (x) => x !== null,
  );

  return (
    <div className="cot-page">
      <div className="cot-hoja">
        <PreCotizacion folio={folio} fechaIso={hoy.toISOString()} partidas={partidas} datos={datos} />
        <footer className="cot-acciones no-print">
          <BotonImprimir />
        </footer>
      </div>
    </div>
  );
}
