// pausa.ts — ¿el proyecto se cotiza por la pausa general de la compra en línea?
//
// Desde 2026-12-08 la compra en línea está en pausa (COMPRA_DIRECTA_ACTIVA =
// false), salvo lo que va bajo pedido de las marcas de `compraLibre` (grupo Mabe y
// Kele, Carla 2026-12-14; en stock se cotiza, 2026-12-15). Un proyecto solo con
// esas piezas se paga; si trae una pieza en pausa, o Kele no llega a su mínimo de
// envío sin costo (motivo "envio"), todo se cotiza con el mensaje único de la pausa.
// Lo en stock de esas marcas va con motivo "local" (2026-12-17): también es pausa.

import type { Carrito } from "@/lib/shopify/tipos";

export function proyectoEnPausa(carrito: Pick<Carrito, "modo" | "lineas">): boolean {
  return carrito.modo === "cotizacion" && carrito.lineas.some((l) => ["pausa", "local", "envio"].includes(l.decision.motivo));
}
