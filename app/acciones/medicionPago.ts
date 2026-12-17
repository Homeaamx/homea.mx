"use server";

// Server action del botón "Pagar": deja en el carrito de Shopify lo que la
// medición de la compra necesita y que solo existe en www.homea.mx.
//
// Shopify copia los atributos del carrito al pedido (`note_attributes`), y de ahí
// los lee el webhook de pedidos (app/api/shopify/pedidos) para mandar la compra a
// Meta desde el servidor (API de Conversiones):
//   - si el visitante aceptó publicidad en el aviso de cookies del sitio. Sin un
//     "1" explícito, el servidor no manda nada (misma regla que el Pixel);
//   - las cookies `_fbp` / `_fbc` del Pixel, para que Meta reconozca a la persona
//     que vio el anuncio (solo con publicidad aceptada);
//   - una marca de que el pedido salió del sitio y no de un borrador del equipo
//     de ventas o del punto de venta.
//
// Regla de oro: medir no puede estorbar el pago. Cualquier fallo se traga aquí y
// el navegador sigue al checkout de todas formas (components/AvisoCierre.tsx
// espera como máximo 1.5 s).

import { cookies } from "next/headers";

import { ATRIBUTOS_MEDICION } from "@/lib/metaCapi";
import { anotarAtributosCarrito } from "@/lib/shopify/carrito";
import { leerIdCarrito } from "@/lib/shopify/galleta";

type ConsentimientoPago = { analitica?: boolean; publicidad?: boolean } | null;

/** Las cookies de Meta tienen un formato fijo; lo demás se descarta. */
const COOKIE_META = /^fb\.\d\.\d+\.[\w.-]{1,200}$/;

/**
 * Lo que el vendedor ve en el pedido (Detalles adicionales) cuando el cliente
 * aceptó el flete por pagar al dar clic en "Pagar" (Carla, 2026-12-08). Sin guion bajo
 * para que Shopify lo muestre; Flow lo usa para avisar al ejecutivo. (Un archivo
 * "use server" solo puede exportar funciones: por eso no se exporta.)
 */
// 2026-12-14: solo se anota si alguna pieza puede llevar flete (stock fuera de
// Querétaro ciudad / San Miguel de Allende); lo bajo pedido del grupo Mabe va sin costo.
const ATRIBUTO_FLETE = {
  clave: "Flete",
  valor: "Piezas en stock fuera de Querétaro ciudad y San Miguel de Allende: por cotizar · el cliente aceptó cubrirlo antes de la entrega",
} as const;

/**
 * Botón "Mi entrega es en Querétaro o San Miguel" (Carla, 2026-12-17): el pedido
 * lleva el destino que eligió el cliente, para que el ejecutivo revise que la
 * dirección del checkout sea de esas ciudades (si no, cotiza el flete antes de enviar).
 */
const ATRIBUTO_ENTREGA_LOCAL = {
  clave: "Entrega",
  valor: "El cliente indicó entrega en la ciudad de Querétaro o en San Miguel de Allende (o recoger en bodega): flete sin costo · si la dirección es de otro destino, cotizar el flete antes de enviar",
} as const;

export async function prepararPago(consentimiento: ConsentimientoPago, fleteAceptado = false, entregaLocal = false): Promise<void> {
  try {
    const idCarrito = await leerIdCarrito();
    if (!idCarrito) return;

    const publicidad = consentimiento?.publicidad === true;
    const atributos: { key: string; value: string }[] = [
      { key: ATRIBUTOS_MEDICION.origen, value: "web" },
      { key: ATRIBUTOS_MEDICION.publicidad, value: publicidad ? "1" : "0" },
      ...(fleteAceptado ? [{ key: ATRIBUTO_FLETE.clave, value: ATRIBUTO_FLETE.valor }] : []),
      ...(entregaLocal ? [{ key: ATRIBUTO_ENTREGA_LOCAL.clave, value: ATRIBUTO_ENTREGA_LOCAL.valor }] : []),
    ];
    if (publicidad) {
      const galletas = await cookies();
      for (const [nombre, clave] of [
        ["_fbp", ATRIBUTOS_MEDICION.fbp],
        ["_fbc", ATRIBUTOS_MEDICION.fbc],
      ] as const) {
        const valor = galletas.get(nombre)?.value;
        if (valor && COOKIE_META.test(valor)) atributos.push({ key: clave, value: valor });
      }
    }
    await anotarAtributosCarrito(idCarrito, atributos);
  } catch (error) {
    console.warn("[medicionPago] no se anotó el carrito:", error instanceof Error ? error.message : error);
  }
}
