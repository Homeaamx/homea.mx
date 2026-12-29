// compra.ts — cómo se cierra "Mi proyecto": pago en Shopify o cotización.
//
// Regla vigente (Carla, 2026-10-06), en lib/reglas/reglaMarca.ts: por pieza,
// (1) en stock → se compra; (2) marca "solo cotizar" → se cotiza; (3) más de
// $50,000 MXN con IVA (antes $100,000; Carla 2026-12-08) → se cotiza; (4) lo demás → se compra. TODA pieza entra
// al proyecto; es al cerrar cuando se decide: si todas se compran, el proyecto
// va al checkout de Shopify; si alguna se cotiza, el proyecto completo se manda
// al vendedor por WhatsApp (PLAN-DE-FASES §4.5, "carrito mixto").
//
// IMPORTANTE: la regla se evalúa en el SERVIDOR (lib/shopify/normalizar.ts, con
// los datos de Shopify) y el checkout solo se entrega al navegador cuando el
// proyecto es `checkout`. El HTML de las fichas es estático y puede quedarse con
// un botón viejo; la garantía es que el servidor nunca suelta un `checkoutUrl`
// para un proyecto que se cotiza.
//
// Lo que ya NO existe: la excepción de los 5 Gaggenau del piloto (Gaggenau es
// "solo cotizar") y el tag `comprable-online`.

import { productoPorSku } from "@/lib/catalogo";
import { SKUS_PAGO_DE_PRUEBA, VENTA_BLOQUEADA } from "@/lib/flags";
import type { Carrito } from "@/lib/shopify/tipos";
import { whatsappHref } from "@/lib/whatsapp";

/**
 * Última palabra del servidor sobre el proyecto: si una sola pieza se cotiza
 * (por la pausa general, la marca, la pieza o el monto), todo se cotiza, y un
 * proyecto que se cotiza viaja SIN checkoutUrl. Con la compra en línea en pausa
 * solo pasan las marcas de `compraLibre` (grupo Mabe, Carla 2026-12-14).
 */
export function cerrarProyecto(carrito: Carrito): Carrito {
  // Candado general (Carla, 2026-12-29): sin liga de pago, salvo una sola unidad de la
  // pieza de prueba y nada más en el carrito.
  const esPrueba =
    carrito.lineas.length === 1 && carrito.lineas[0].cantidad === 1 && SKUS_PAGO_DE_PRUEBA.includes(carrito.lineas[0].sku);
  if (VENTA_BLOQUEADA && !esPrueba) return { ...carrito, modo: "cotizacion", checkoutUrl: null, checkoutLocal: null };
  const seCotiza = carrito.modo === "cotizacion" || carrito.lineas.some((l) => l.decision.accion === "cotizar");
  const modo = seCotiza ? "cotizacion" : "checkout";
  return {
    ...carrito,
    modo,
    checkoutUrl: modo === "checkout" ? carrito.checkoutUrl : null,
    checkoutLocal: seCotiza && pagableConEntregaLocal(carrito) ? carrito.checkoutUrl : null,
  };
}

/** Lo que se paga si la entrega es en Querétaro o San Miguel (flete $0, Carla 2026-12-17). */
const MOTIVOS_LOCALES = new Set(["local", "envio"]);

/**
 * ¿El proyecto solo se cotiza por el flete? Es decir: todas sus piezas se pagan en
 * línea, salvo piezas en stock del grupo Mabe y Kele ("local") o Kele debajo de su
 * mínimo de envío ("envio"). Con entrega en la ciudad de Querétaro, en San Miguel de
 * Allende o recogiendo en bodega el flete es $0, así que se pueden pagar.
 */
export function pagableConEntregaLocal(carrito: Pick<Carrito, "lineas">): boolean {
  const cotizan = carrito.lineas.filter((l) => l.decision.accion === "cotizar");
  return cotizan.length > 0 && cotizan.every((l) => MOTIVOS_LOCALES.has(l.decision.motivo));
}

/** Mensaje de WhatsApp con el modelo ya escrito, para la caída a cotización. */
export function whatsappDeCotizacion(sku: string): string {
  const p = productoPorSku(sku);
  const descripcion = p ? `el ${p.marca} ${p.nombre} (modelo ${p.sku})` : `el modelo ${sku}`;
  return whatsappHref(`¡Hola! Me interesa ${descripcion}. ¿Me pueden cotizar?`);
}
