"use client";

import { SpeedInsights } from "@vercel/speed-insights/next";

/**
 * Vercel Speed Insights: velocidad real de las visitas (Core Web Vitals). No usa
 * cookies, así que no depende del aviso.
 *
 * La dirección se envía SIN lo que va después de "?": la liga de /cotizacion lleva
 * ahí nombre, teléfono y correo del cliente (lib/cotizacion.ts).
 */
export default function MedicionVelocidad() {
  return <SpeedInsights beforeSend={(evento) => ({ ...evento, url: evento.url.split(/[?#]/)[0] })} />;
}
