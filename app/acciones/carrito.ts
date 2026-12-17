"use server";

// Server actions del carrito.
//
// Tres decisiones de arquitectura que conviene no "mejorar" sin leer esto:
//
// 1. **`cookies()` se toca SOLO aquí.** Leer la cookie durante el render de una
//    página volvería dinámico todo el árbol de rutas y las fichas de producto
//    dejarían de ser estáticas/ISR — justo lo que la regla de oro de SEO
//    (CLAUDE.md §6) no permite. Estas acciones corren en POST, fuera del render.
//
// 2. **Nada de `revalidatePath` / `revalidateTag`.** Cambiar un carrito no cambia
//    el contenido de ninguna página; revalidar tiraría la caché ISR de una página
//    compartida por culpa de un visitante. La acción devuelve el carrito completo
//    y el estado de React se encarga del resto.
//
// 3. **El carrito se crea tarde.** Un visitante que solo mira no genera carrito en
//    Shopify ni cookie: `obtenerCarrito()` sin cookie devuelve el carrito vacío sin
//    salir a la red. `cartCreate` ocurre en la primera alta exitosa.

import { ATRIBUTO_INCLUIDOS, valorIncluidos } from "@/lib/accesoriosIncluidos";
import { ATRIBUTO_TONO, tonoDe } from "@/lib/coloresMarca";
import { CHECKOUT_ABIERTO } from "@/lib/flags";
import { cerrarProyecto, whatsappDeCotizacion } from "@/lib/reglas/compra";
import { ErrorShopify } from "@/lib/shopify/cliente";
import {
  CarritoCaducado,
  agregarLinea,
  buscarVariante,
  cambiarCantidadLinea,
  crearCarrito,
  leerCarrito,
  quitarLinea,
} from "@/lib/shopify/carrito";
import { guardarIdCarrito, leerIdCarrito, olvidarCarrito } from "@/lib/shopify/galleta";
import {
  SIMULACION_PERMITIDA,
  agregarSimulado,
  cambiarCantidadSimulada,
  leerSimulado,
  quitarSimulado,
} from "@/lib/shopify/simulado";
import { CARRITO_VACIO, type Carrito, type ResultadoCarrito } from "@/lib/shopify/tipos";
import { diaDelTipoCambio } from "@/lib/tipoCambio";
import { whatsappHref } from "@/lib/whatsapp";

/** Mensajes de la degradación: siempre explican QUÉ pasa y ofrecen salida. */
const SIN_SHOPIFY =
  "El carrito en línea no está disponible en este momento. Te atendemos por WhatsApp.";

/**
 * El checkout solo se ofrece cuando la tienda ya no tiene contraseña. Comprobado:
 * con el candado puesto, el `checkoutUrl` responde 302 → /password, así que
 * mostrarlo activo sería mandar al cliente a un callejón sin salida.
 */
async function aplicarEstadoCheckout(carrito: Carrito): Promise<Carrito> {
  if (carrito.simulado || carrito.lineas.length === 0) return carrito;
  // Regla de compra (marca + monto + stock): un proyecto que se cotiza nunca
  // lleva checkoutUrl al navegador.
  const cerrado = await fecharTipoCambio(cerrarProyecto(carrito));
  // Tipo de cambio de un día anterior (Carla, 2026-11-04): no se paga; el
  // ejecutivo le da el precio con el FIX de hoy. Va antes que el candado de la
  // tienda para que el cliente sepa el motivo real.
  if (cerrado.tipoCambioVencido && cerrado.modo === "checkout") {
    return { ...cerrado, checkoutUrl: null, checkoutLocal: null, bloqueo: cerrado.bloqueo ?? "tc-vencido" };
  }
  // Entrega en Querétaro / San Miguel (2026-12-17): con tipo de cambio vencido no se paga.
  if (cerrado.tipoCambioVencido) return { ...cerrado, checkoutLocal: null };
  if (CHECKOUT_ABIERTO) return cerrado;
  return { ...cerrado, checkoutLocal: null, bloqueo: cerrado.bloqueo ?? "tienda-con-password" };
}

/** Día del tipo de cambio de las piezas en dólares y si ya no es el de hoy. */
async function fecharTipoCambio(carrito: Carrito): Promise<Carrito> {
  const piezas = carrito.lineas.flatMap((l) =>
    l.tipoCambio !== null && l.cotizacion.unitario > 0 ? [{ tipoCambio: l.tipoCambio, usd: l.cotizacion.unitario }] : [],
  );
  if (!piezas.length) return carrito;
  const { dia, vencido, tipoCambio } = await diaDelTipoCambio(piezas);
  // Con una pieza vencida, el tipo de cambio que se enseña es el suyo: el mismo día que dice el aviso.
  return { ...carrito, tipoCambio: tipoCambio ?? carrito.tipoCambio, tipoCambioDia: dia, tipoCambioVencido: vencido };
}

/** Plan B único para todos los fallos de Shopify. */
async function degradar(error: unknown): Promise<ResultadoCarrito> {
  if (!(error instanceof ErrorShopify) && !(error instanceof CarritoCaducado)) throw error;

  const detalle = error instanceof ErrorShopify ? `${error.clase}: ${error.message}` : error.message;

  if (SIMULACION_PERMITIDA) {
    // En desarrollo se sigue trabajando con el carrito simulado, pero el aviso
    // deja clarísimo que NO se está hablando con Shopify.
    console.warn(`[carrito] Shopify no disponible (${detalle}) — carrito simulado.`);
    return {
      carrito: await leerSimulado(),
      aviso: { tipo: "info", mensaje: `Carrito simulado · Shopify no disponible (${detalle})` },
    };
  }

  console.error(`[carrito] Shopify no disponible (${detalle}).`);
  return {
    carrito: CARRITO_VACIO,
    aviso: { tipo: "error", mensaje: SIN_SHOPIFY, whatsapp: whatsappHref() },
  };
}

export async function obtenerCarrito(): Promise<ResultadoCarrito> {
  const id = await leerIdCarrito();
  if (!id) {
    // Sin cookie no hay nada que consultar. En desarrollo puede haber carrito
    // simulado, que vive en su propia cookie.
    if (SIMULACION_PERMITIDA) {
      const simulado = await leerSimulado();
      if (simulado.lineas.length) return { carrito: simulado };
    }
    return { carrito: CARRITO_VACIO };
  }

  try {
    return { carrito: await aplicarEstadoCheckout(await leerCarrito(id)) };
  } catch (error) {
    if (error instanceof CarritoCaducado) {
      await olvidarCarrito();
      return { carrito: CARRITO_VACIO };
    }
    return degradar(error);
  }
}

export async function agregarAlCarrito(
  idVariante: string,
  sku: string,
  cantidad = 1,
  tono = "",
  incluidos: string[] = [],
): Promise<ResultadoCarrito> {
  // Solo tonos del catálogo (lib/coloresMarca.ts): lo demás no se anota.
  const tonoValido = tonoDe(tono);
  const atributos = tonoValido ? [{ key: ATRIBUTO_TONO, value: tonoValido.nombre }] : [];
  // Accesorios incluidos a elegir (Schock, Carla 2026-11-18): solo si cuadran con la pieza.
  const incluye = valorIncluidos(sku, incluidos);
  if (incluye) atributos.push({ key: ATRIBUTO_INCLUIDOS, value: incluye });
  try {
    const variante = await buscarVariante(idVariante, sku);

    if (!variante) {
      // Estado esperado mientras el catálogo siga en borrador: la Storefront API
      // no ve los productos en draft ni los no publicados al canal.
      return {
        carrito: (await obtenerCarrito()).carrito,
        aviso: {
          tipo: "error",
          mensaje: "Este modelo aún no está publicado para compra en línea.",
          whatsapp: whatsappDeCotizacion(sku),
        },
      };
    }

    // Modelo "Mi proyecto": toda pieza publicada entra. Si se cotiza, lo dice la
    // línea (decision) y el proyecto sale por WhatsApp en vez de al checkout.
    if (!variante.availableForSale) {
      return {
        carrito: (await obtenerCarrito()).carrito,
        aviso: {
          tipo: "info",
          mensaje: "Bajo pedido · te confirma existencia un especialista.",
          whatsapp: whatsappDeCotizacion(sku),
        },
      };
    }

    const id = await leerIdCarrito();
    let carrito: Carrito;
    if (id) {
      try {
        carrito = await agregarLinea(id, variante.id, cantidad, atributos);
      } catch (error) {
        if (!(error instanceof CarritoCaducado)) throw error;
        // Carrito purgado por Shopify: se crea uno nuevo y se reintenta UNA vez.
        await olvidarCarrito();
        carrito = await crearCarrito(variante.id, cantidad, atributos);
      }
    } else {
      carrito = await crearCarrito(variante.id, cantidad, atributos);
    }

    if (carrito.id) await guardarIdCarrito(carrito.id);
    return { carrito: await aplicarEstadoCheckout(carrito) };
  } catch (error) {
    if (SIMULACION_PERMITIDA && (error instanceof ErrorShopify || error instanceof CarritoCaducado)) {
      const detalle = error instanceof ErrorShopify ? error.clase : "carrito-caducado";
      console.warn(`[carrito] alta simulada (${detalle}).`);
      return {
        carrito: await agregarSimulado(sku, cantidad),
        aviso: { tipo: "info", mensaje: `Carrito simulado · Shopify no disponible (${detalle})` },
      };
    }
    return degradar(error);
  }
}

export async function cambiarCantidad(
  idLinea: string,
  cantidad: number,
): Promise<ResultadoCarrito> {
  if (cantidad < 1) return quitarDelCarrito(idLinea);

  const id = await leerIdCarrito();
  if (!id) {
    if (SIMULACION_PERMITIDA) return { carrito: await cambiarCantidadSimulada(idLinea, cantidad) };
    return { carrito: CARRITO_VACIO };
  }

  try {
    return { carrito: await aplicarEstadoCheckout(await cambiarCantidadLinea(id, idLinea, cantidad)) };
  } catch (error) {
    return degradar(error);
  }
}

export async function quitarDelCarrito(idLinea: string): Promise<ResultadoCarrito> {
  const id = await leerIdCarrito();
  if (!id) {
    if (SIMULACION_PERMITIDA) return { carrito: await quitarSimulado(idLinea) };
    return { carrito: CARRITO_VACIO };
  }

  try {
    return { carrito: await aplicarEstadoCheckout(await quitarLinea(id, idLinea)) };
  } catch (error) {
    return degradar(error);
  }
}
