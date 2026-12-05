// medicion — eventos de conversión del sitio, en un solo lugar (Carla, 2026-12-04).
//
// Los componentes llaman `medir("add_to_cart", {...})` con nombres neutros (los
// de GA4) y la etiqueta inline de app/layout.tsx (`window.homeaMedir`) los
// traduce a cada plataforma: hoy el Pixel de Meta; GA4 se suma ahí mismo cuando
// esté su ID. Si la etiqueta aún no cargó (un useEffect corre antes que los
// <Script afterInteractive>), el evento espera en una cola que ella vacía al
// arrancar. El consentimiento lo resuelve la etiqueta, no quien mide.

export type EventoMedido =
  | "whatsapp_click"
  | "newsletter_signup"
  | "view_item"
  | "add_to_cart"
  | "begin_checkout";

export interface PiezaMedida {
  sku: string;
  cantidad: number;
}

export interface DatosMedidos {
  /** Dónde ocurrió (wa_flotante, newsletter-pie…). */
  label?: string;
  sku?: string;
  nombre?: string;
  marca?: string;
  categoria?: string;
  valor?: number;
  moneda?: string;
  piezas?: PiezaMedida[];
}

type Medidor = (evento: EventoMedido, datos?: DatosMedidos) => void;

declare global {
  interface Window {
    homeaMedir?: Medidor;
    __homeaMedirCola?: [EventoMedido, DatosMedidos | undefined][] | null;
  }
}

export function medir(evento: EventoMedido, datos?: DatosMedidos): void {
  if (typeof window === "undefined") return;
  try {
    if (window.homeaMedir) window.homeaMedir(evento, datos);
    else (window.__homeaMedirCola ||= []).push([evento, datos]);
  } catch {
    /* la medición nunca debe romper la página */
  }
}
