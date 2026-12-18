"use client";

// PreCotizacionModal — al pulsar "Enviar listado a un ejecutivo" se cierra el cajón
// y se abre, al centro y con el fondo oscuro, la pre-cotización con las piezas
// del proyecto (Carla, 2026-10-08). El cliente llena sus datos en el propio
// formato y al final descarga el PDF o envía por WhatsApp. Cualquiera de los dos
// guarda la pre-cotización como pedido borrador de Shopify (/api/cotizacion):
// el folio es el del borrador y el mensaje lleva la liga corta /c/<ref>.

import { useMemo, useRef, useState } from "react";

import {
  DATOS_VACIOS,
  erroresDeDatos,
  folioDe,
  mensajeCotizacion,
  nombreCompleto,
  type DatosCliente,
  type PartidaCotizacion,
} from "@/lib/cotizacion";
import type { Carrito } from "@/lib/shopify/tipos";
import { medir } from "@/lib/medicion";
import { whatsappHref } from "@/lib/whatsapp";

import PreCotizacion from "./PreCotizacion";
import { mensajeListado, partidasDe } from "./ProyectoCierre";

interface Props {
  carrito: Carrito;
  /**
   * El cliente eligió "Prefiero recibir el total con flete incluido" en el aviso
   * de pago (Carla, 2026-12-08): ya quiere comprar. El borrador lleva la etiqueta
   * `pedido-flete-por-cotizar` y el ejecutivo le manda la liga de pago con el flete.
   */
  pedido?: boolean;
  onCerrar: () => void;
}

/** Las líneas del carrito en el formato de la pre-cotización (moneda original, sin IVA). */
export function partidasDelCarrito(carrito: Carrito): PartidaCotizacion[] {
  return carrito.lineas.map((l) => ({
    sku: l.sku,
    cantidad: l.cantidad,
    marca: l.marca,
    nombre: l.nombre.split(" — ")[0],
    serie: l.serie,
    descripcion: [l.spec, l.color, l.tono, l.incluye ? `Incluye: ${l.incluye}` : ""].filter(Boolean).join(" · "),
    ...(l.tono ? { tono: l.tono } : {}),
    imagen: l.imagen,
    ficha: l.ficha,
    moneda: l.cotizacion.moneda,
    lista: l.cotizacion.lista,
    descuento: l.cotizacion.descuento,
    enStock: l.enStock,
  }));
}

/** Lo que devolvió /api/cotizacion: el borrador ya guardado en Shopify. */
interface Guardada {
  ref: string;
  folio: string;
  fechaIso: string;
  url: string;
  partidas: PartidaCotizacion[];
  /** Partidas + datos con que se guardó: si el cliente cambia algo, se actualiza. */
  huella: string;
}

/** Evento de conversión (GA4 y Meta vía medir), igual que los enlaces data-track. */
function medirWhatsapp(label: string) {
  const w = window as unknown as { dataLayer?: unknown[] };
  (w.dataLayer = w.dataLayer || []).push({ event: "whatsapp_click", wa_location: label });
  medir("whatsapp_click", { label });
}

export default function PreCotizacionModal({ carrito, pedido = false, onCerrar }: Props) {
  const [datos, setDatos] = useState<DatosCliente>(DATOS_VACIOS);
  const [guardada, setGuardada] = useState<Guardada | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  // Newsletter (Carla, 2026-10-12): casilla opcional, desmarcada por defecto
  // (el consentimiento de marketing tiene que ser explícito).
  const [boletin, setBoletin] = useState(false);
  const suscrito = useRef<string | null>(null);
  const partidasCarrito = useMemo(() => partidasDelCarrito(carrito), [carrito]);
  const p = partidasDe(carrito);
  const huella = JSON.stringify({ p, datos });
  const vigente = guardada && guardada.huella === huella ? guardada : null;
  const fechaIso = useMemo(() => new Date().toISOString(), []);
  // Todos los campos son obligatorios (Carla, 2026-12-08: la pre-cotización pasa
  // al CRM y a pedidos). Además se revisa la forma: teléfono de 10 dígitos, correo
  // real, CP de 5 dígitos (lib/cotizacion.ts → erroresDeDatos).
  // Cada error se enseña en rojo bajo su campo al salir de él o al intentar
  // descargar o enviar; mientras haya alguno, no se avanza.
  const errores = useMemo(() => erroresDeDatos(datos), [datos]);
  const [tocados, setTocados] = useState<Set<keyof DatosCliente>>(() => new Set());
  const [intento, setIntento] = useState(false);
  const listo = Object.keys(errores).length === 0;
  const visibles = Object.fromEntries(
    Object.entries(errores).filter(([k]) => intento || tocados.has(k as keyof DatosCliente)),
  ) as typeof errores;
  /** Antes de descargar o enviar: si algo falta, se marca todo y se va al primer campo. */
  function revisar(): boolean {
    if (listo) return true;
    setIntento(true);
    const primero = (["nombre", "apellido", "telefono", "ciudad", "cp", "correo", "proyecto"] as const).find((k) => errores[k]);
    if (primero) document.querySelector<HTMLInputElement>(`.pc-modal input[data-campo="${primero}"]`)?.focus();
    return false;
  }

  /**
   * Guarda la pre-cotización como pedido borrador de Shopify (una sola vez por
   * versión: si el cliente corrige un dato, se actualiza el mismo borrador). Si
   * Shopify no responde, devuelve null y se usa la liga sin guardar.
   */
  async function guardar(): Promise<Guardada | null> {
    if (vigente) return vigente;
    setOcupado(true);
    setAviso(null);
    try {
      const r = await fetch("/api/cotizacion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ p, datos, ref: guardada?.ref, ...(pedido ? { pedido: true } : {}) }),
      });
      const j = (await r.json()) as Partial<Guardada> & { ok?: boolean };
      if (!j.ok || !j.ref || !j.folio || !j.url || !j.fechaIso || !j.partidas) return null;
      const nueva: Guardada = { ref: j.ref, folio: j.folio, fechaIso: j.fechaIso, url: j.url, partidas: j.partidas, huella };
      setGuardada(nueva);
      return nueva;
    } catch {
      return null;
    } finally {
      setOcupado(false);
    }
  }

  const correoValido = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(datos.correo.trim());

  /** Con la casilla marcada, el correo entra a la lista de HOMEA (/api/lead); una vez por correo, sin esperar. */
  function suscribir() {
    const correo = datos.correo.trim().toLowerCase();
    if (!boletin || !correoValido || suscrito.current === correo) return;
    suscrito.current = correo;
    fetch("/api/lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ correo, nombre: nombreCompleto(datos), ciudad: datos.ciudad.trim(), consiente: true, origen: "pre-cotizacion" }),
    }).catch(() => {});
    const w = window as unknown as { dataLayer?: unknown[] };
    (w.dataLayer = w.dataLayer || []).push({ event: "newsletter_signup", newsletter_location: "newsletter-pre-cotizacion" });
    medir("newsletter_signup", { label: "newsletter-pre-cotizacion" });
  }

  /** El navegador hace el PDF (Imprimir → Guardar como PDF) con el folio como nombre de archivo. */
  async function descargarPdf() {
    if (!revisar()) return;
    suscribir();
    const g = await guardar();
    const folio = g?.folio ?? folioDe(p);
    if (!g) setAviso("No pudimos registrar tu pre-cotización; el PDF sale con un folio provisional.");
    // Un cuadro para que el documento ya pinte el folio definitivo antes de imprimir.
    await new Promise((r) => setTimeout(r, 60));
    const titulo = document.title;
    // Sin "#" en el nombre del archivo: algunos sistemas lo cortan ahí.
    document.title = `Pre-cotizacion HOMEA ${folio.replace(/^#/, "")}`;
    window.print();
    document.title = titulo;
  }

  /**
   * La ventana se abre en el mismo clic (si se abre después de esperar a Shopify,
   * el navegador la bloquea) y se manda a WhatsApp en cuanto hay liga.
   */
  async function enviar() {
    if (!revisar()) return;
    const ventana = window.open("", "_blank");
    medirWhatsapp("precotizacion_enviar");
    suscribir();
    const g = await guardar();
    // Respaldo: la liga sin guardar de siempre, para que el lead nunca se pierda.
    const destino = g ? whatsappHref(mensajeCotizacion(g.url, pedido)) : mensajeListado(carrito, datos);
    if (ventana) ventana.location.href = destino;
    else window.location.href = destino;
  }

  const doc = vigente ?? null;

  return (
    <div className="pc-overlay" role="dialog" aria-modal="true" aria-label={`Pre-cotización ${doc?.folio ?? ""}`.trim()} onClick={onCerrar}>
      <div className="pc-modal" onClick={(ev) => ev.stopPropagation()}>
        <button type="button" className="pc-x" onClick={onCerrar} aria-label="Cerrar">
          ×
        </button>

        <PreCotizacion
          folio={doc?.folio ?? "Por asignar"}
          fechaIso={doc?.fechaIso ?? fechaIso}
          partidas={doc?.partidas ?? partidasCarrito}
          datos={datos}
          editable
          onDatos={setDatos}
          errores={visibles}
          onSalir={(k) => setTocados((t) => (t.has(k) ? t : new Set(t).add(k)))}
          instrucciones={
            pedido
              ? "Llena tus datos y envíalos por WhatsApp: un ejecutivo te cotiza el flete y te manda la liga de pago con el total."
              : "Llena tus datos y envíala por WhatsApp. ¡Así de fácil!"
          }
          /* Al enviar por WhatsApp la pre-cotización ya viaja con el mensaje; la
             descarga queda como opción (Carla, 2026-12-17). */
          instruccionesNota={pedido ? undefined : "(También puedes descargarla si quieres.)"}
        />

        <footer className="pc-acciones">
          {/* Las instrucciones subieron al aviso rojo de arriba (Carla, 2026-12-17). */}
          {/* Solo cuando el cliente intenta descargar o enviar sin sus datos, y en
              rojo (Carla, 2026-11-06); antes salía siempre como instrucción. */}
          {!listo && intento ? (
            <p className="pc-hint is-error" role="alert">
              {(["nombre", "apellido", "telefono", "ciudad", "cp", "correo", "proyecto"] as const).some((k) => !datos[k].trim())
                ? "Llena todos los campos para descargar o enviar tu pre-cotización."
                : "Corrige los campos marcados en rojo para descargar o enviar tu pre-cotización."}
            </p>
          ) : null}
          <label className="pc-boletin">
            <input type="checkbox" checked={boletin} onChange={(ev) => setBoletin(ev.target.checked)} />
            <span>
              Quiero recibir promociones y novedades de HOMEA en mi correo.{" "}
              <a href="/aviso-de-privacidad" target="_blank" rel="noopener">
                Aviso de privacidad
              </a>
            </span>
          </label>
          {boletin && !correoValido ? (
            <p className="pc-hint" role="status">
              Escribe tu correo en la pre-cotización para suscribirte.
            </p>
          ) : null}
          {aviso ? (
            <p className="pc-hint" role="status">
              {aviso}
            </p>
          ) : null}
          <div className="pc-botones">
            <button type="button" className={`wl-wa pc-descargar${listo ? "" : " is-incompleto"}`} onClick={descargarPdf} disabled={ocupado}>
              {ocupado ? "Registrando…" : "Descargar PDF"} <span className="ar">↓</span>
            </button>
            <button type="button" className={`btn btn-ghost pc-enviar${listo ? "" : " is-incompleto"}`} onClick={enviar} disabled={ocupado}>
              Enviar por WhatsApp a un ejecutivo <span className="ar">→</span>
            </button>
            <button type="button" className="pc-volver" onClick={onCerrar}>
              Volver a mi carrito
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
