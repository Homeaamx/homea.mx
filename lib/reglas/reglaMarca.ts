// reglaMarca.ts — ¿este producto se compra en línea o se cotiza? (regla 2026-10-06)
//
// Fuente: data/reglas-compra.json (Excel "REGLAS DE COMPRA POR MARCA" de Carla).
// Orden de la regla, el primero que aplica gana:
//   1. Lo que está en stock / oferta → siempre se compra.
//   2. Marca de la lista "solo cotizar", o SKU de skusSoloCotizar → se cotiza.
//   3. Precio de venta con IVA mayor al límite → se cotiza.
//   4. Lo demás → se compra.
//
// Antes de todo: las marcas de `compraLibre` (grupo Mabe, Carla 2026-12-14) se
// pagan en línea cuando van BAJO PEDIDO, aunque la compra general esté en pausa
// (COMPRA_DIRECTA_ACTIVA = false) y sin el tope de monto: el proveedor las envía
// sin costo. Lo que está en stock (de cualquier marca) sale de la bodega de HOMEA y se
// cotiza mientras Shopify no calcule fletes (Carla, 2026-12-15), salvo con entrega en
// Querétaro o San Miguel de Allende (motivo "local", 2026-12-17). Kele solo envía sin costo si sus
// piezas suman más de un mínimo: eso depende del proyecto, no de la pieza, y lo
// revisa lib/reglas/envioGratis.ts.
//
// Es una función pura para poder usarla igual al pintar la ficha (servidor) que
// en la acción del carrito. La acción del carrito (lib/reglas/compra.ts) todavía
// usa la regla vieja de moneda; migrarla es un pendiente del plan (§4.5).

import reglas from "@/data/reglas-compra.json";
import { COMPRA_DIRECTA_ACTIVA, SKUS_PAGO_DE_PRUEBA, VENTA_BLOQUEADA } from "@/lib/flags";

export type Accion = "comprar" | "cotizar";

export interface Decision {
  accion: Accion;
  motivo: "pausa" | "libre" | "local" | "envio" | "stock" | "marca" | "pieza" | "monto" | "general";
}

/** "Sub-Zero" / "sub-zero" / "SUB ZERO" → "subzero": vendor y slug se comparan así. */
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/g, "");

const SOLO_COTIZAR = new Set(reglas.soloCotizar.map(norm));
/**
 * Marcas que se pagan en línea aunque la compra general esté en pausa y sin el
 * tope de monto (Carla, 2026-12-14: Monogram, Café, GE Profile, IO Mabe y Mabe,
 * "todo se puede comprar, incluso Monogram y Café"; Kele Master Sinks, mismo día).
 * Se comparan por slug normalizado contra el vendor de Shopify.
 */
const COMPRA_LIBRE = new Set(reglas.compraLibre.map(norm));
/** Piezas que se cotizan aunque su marca se compre en línea (Elica Builders: mínimo 20 piezas). */
const SKUS_SOLO_COTIZAR = new Set(reglas.skusSoloCotizar.map((s) => s.toUpperCase()));

export const LIMITE_MXN_CON_IVA = reglas.limiteMxnConIva;

const MINIMO_ENVIO_GRATIS = new Map(Object.entries(reglas.envioGratisMinimoConIva).map(([slug, monto]) => [norm(slug), monto]));

/**
 * Monto (pesos con IVA) que deben REBASAR las piezas de la marca para que el
 * envío sea sin costo a toda la República; null si la marca no pide mínimo.
 * Kele Master Sinks: más de $3,420 a precio público (Carla, 2026-12-15).
 */
export function minimoEnvioGratis(vendor: string): number | null {
  return MINIMO_ENVIO_GRATIS.get(norm(vendor)) ?? null;
}

/**
 * ¿Es una pieza de monto alto? Precio unitario en pesos CON IVA mayor al límite
 * de data/reglas-compra.json: el mismo criterio que `decidirCompra` (Carla,
 * 2026-10-08: "$100,000 con IVA"; $50,000 desde 2026-12-08). El cajón de "Mi proyecto" lo usa para
 * recomendar cotizarla con un ejecutivo aunque esté en stock y se pueda pagar.
 */
export function montoAlto(precioMxnConIva: number): boolean {
  return precioMxnConIva > LIMITE_MXN_CON_IVA;
}

export function marcaSoloCotiza(vendor: string): boolean {
  return SOLO_COTIZAR.has(norm(vendor));
}

export function marcaCompraLibre(vendor: string): boolean {
  return COMPRA_LIBRE.has(norm(vendor));
}

export function decidirCompra({
  vendor,
  sku,
  precioMxnConIva,
  enStock,
}: {
  vendor: string;
  sku?: string;
  precioMxnConIva: number;
  enStock: boolean;
}): Decision {
  // Candado general (Carla, 2026-12-29): solo se paga la pieza de la compra de prueba.
  if (VENTA_BLOQUEADA) {
    return sku && SKUS_PAGO_DE_PRUEBA.includes(sku)
      ? { accion: "comprar", motivo: "general" }
      : { accion: "cotizar", motivo: "pausa" };
  }
  // Grupo Mabe y Kele (Carla, 2026-12-14): bajo pedido se paga en línea, sin tope de monto.
  // En stock sigue la regla general: hoy en pausa, se cotiza (Carla, 2026-12-15).
  if (marcaCompraLibre(vendor) && !enStock) return { accion: "comprar", motivo: "libre" };
  // En stock, de cualquier marca (Carla, 2026-12-17): sale de la bodega de HOMEA y se cotiza
  // por el flete, salvo que la entrega sea en la ciudad de Querétaro o en San Miguel de Allende
  // (flete $0): ver checkoutLocal en lib/reglas/compra.ts. Como en la regla general, lo en stock
  // no mira marca "solo cotizar" ni tope de monto.
  if (enStock && !COMPRA_DIRECTA_ACTIVA) return { accion: "cotizar", motivo: "local" };
  // Compra en línea en pausa (Carla, 2026-12-08): todo lo demás se cotiza, la regla de abajo
  // se conserva para cuando se reactive (lib/flags.ts).
  if (!COMPRA_DIRECTA_ACTIVA) return { accion: "cotizar", motivo: "pausa" };
  if (enStock) return { accion: "comprar", motivo: "stock" };
  if (marcaSoloCotiza(vendor)) return { accion: "cotizar", motivo: "marca" };
  if (sku && SKUS_SOLO_COTIZAR.has(sku.toUpperCase())) return { accion: "cotizar", motivo: "pieza" };
  if (precioMxnConIva > LIMITE_MXN_CON_IVA) return { accion: "cotizar", motivo: "monto" };
  return { accion: "comprar", motivo: "general" };
}
