// pausa.ts — ¿el proyecto se cotiza por la pausa general de la compra en línea?
//
// Desde 2026-12-08 la compra en línea está en pausa (COMPRA_DIRECTA_ACTIVA =
// false), salvo las marcas de `compraLibre` (grupo Mabe, Carla 2026-12-14). Un
// proyecto solo con piezas de esas marcas se paga; si trae una pieza en pausa,
// todo se cotiza y el cajón enseña el mensaje único de la pausa.

import type { Carrito } from "@/lib/shopify/tipos";

export function proyectoEnPausa(carrito: Pick<Carrito, "modo" | "lineas">): boolean {
  return carrito.modo === "cotizacion" && carrito.lineas.some((l) => l.decision.motivo === "pausa");
}
