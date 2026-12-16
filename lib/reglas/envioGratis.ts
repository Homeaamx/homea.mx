// envioGratis.ts — mínimo de compra por marca para el envío sin costo.
//
// Carla, 2026-12-15: Kele Master Sinks envía sin costo a toda la República solo si
// la compra pasa de $3,420 a precio público; si no, el flete se cotiza como en los demás productos.
// Cuenta lo que suman las piezas de ESA marca en el proyecto (precio ya con
// descuento, con IVA, por cantidad), así que se evalúa con el carrito completo y
// no pieza por pieza. Debajo del mínimo sus piezas pasan a "cotizar" (motivo
// "envio") y con ellas todo el proyecto, que ya no lleva checkoutUrl.

import { IVA } from "@/lib/catalogo";
import type { LineaCarrito } from "@/lib/shopify/tipos";

import { minimoEnvioGratis } from "./reglaMarca";

const seCompra = (l: LineaCarrito) => l.decision.accion === "comprar" && minimoEnvioGratis(l.marca) !== null;

export function aplicarMinimoEnvio(lineas: LineaCarrito[]): LineaCarrito[] {
  const porMarca = new Map<string, number>();
  for (const l of lineas) if (seCompra(l)) porMarca.set(l.marca, (porMarca.get(l.marca) ?? 0) + l.total.monto);
  if (!porMarca.size) return lineas;

  return lineas.map((l) => {
    if (!seCompra(l)) return l;
    const conIva = Math.round((porMarca.get(l.marca) ?? 0) * (1 + IVA) * 100) / 100;
    return conIva > (minimoEnvioGratis(l.marca) ?? 0) ? l : { ...l, decision: { accion: "cotizar", motivo: "envio" } };
  });
}
