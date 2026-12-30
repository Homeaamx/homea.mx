import type { Metadata } from "next";
import { notFound } from "next/navigation";

import PreCotizacion from "@/components/PreCotizacion";
import { leerPreCotizacion } from "@/lib/cotizacionServidor";
import { cuentasBancarias } from "@/lib/datosBancarios";
import { origenPublico } from "@/lib/origen";
import { whatsappHref } from "@/lib/whatsapp";

import BotonImprimir from "../../cotizacion/BotonImprimir";

// /c/<ref> — la pre-cotización GUARDADA (pedido borrador de Shopify,
// lib/cotizacionServidor.ts): mismo documento, folio, fecha y precios que vio el
// cliente al enviarla, aunque se abra semanas después. La liga va firmada; sin
// firma válida, 404. Personal: no se indexa.
//
// Cotización final (Carla, 2026-12-08): si el vendedor le pone la etiqueta
// `cotizacion-final` al borrador, esta misma liga lee el borrador VIVO (precios,
// descuentos y flete que dejó en Shopify), se titula "Cotización" y lleva los
// datos bancarios para pagar por transferencia.
//
// En revisión (Carla, 2026-12-09): con la etiqueta `cotizacion-revision` la liga
// también lee el borrador vivo, para mandarle al cliente cada versión mientras se
// negocia, pero sin datos bancarios; el botón le pide sus cambios al ejecutivo.
//
// Pre-cotización (Carla, 2026-12-30): sin botón de WhatsApp, solo imprimir o guardar
// PDF. Quien abre esta liga la recibió porque el listado ya se envió.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pre-cotización",
  robots: { index: false, follow: false },
};

export default async function PreCotizacionGuardada(props: { params: Promise<{ ref: string }> }) {
  const { ref } = await props.params;
  const doc = await leerPreCotizacion(ref);
  if (!doc) notFound();

  const url = `${await origenPublico()}/c/${ref}`;
  const pagar = doc.final && !doc.enRevision;
  const wa = pagar
    ? { texto: "Enviar comprobante de pago por WhatsApp", href: whatsappHref(`¡Hola! Envío el comprobante de pago de mi cotización ${doc.folio}: ${url}`) }
    : doc.enRevision
      ? { texto: "Comentar con mi ejecutivo por WhatsApp", href: whatsappHref(`¡Hola! Revisé mi cotización ${doc.folio}: ${url}`) }
      : null;

  return (
    <div className="cot-page">
      <div className="cot-hoja">
        <PreCotizacion
          folio={doc.folio}
          fechaIso={doc.fechaIso}
          partidas={doc.partidas}
          datos={doc.datos}
          final={doc.final}
          cuentas={pagar ? cuentasBancarias() : []}
          enRevision={doc.enRevision}
        />
        <footer className="cot-acciones no-print">
          {wa && (
            <a className="btn btn-primary" href={wa.href} target="_blank" rel="noopener" data-track="whatsapp_click" data-label="cotizacion_enviar">
              {wa.texto} <span className="ar">→</span>
            </a>
          )}
          <BotonImprimir titulo={`${doc.final ? "Cotización" : "Pre-cotización"} HOMEA ${doc.folio.replace("#", "")}`} />
        </footer>
      </div>
    </div>
  );
}
