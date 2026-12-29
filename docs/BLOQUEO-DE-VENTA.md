# Bloqueo de la venta en línea (Carla, 2026-12-29)

Mientras se hacen las pruebas de publicación, **ningún producto se puede pagar en línea**, salvo una pieza de prueba (abajo).
Todo se agrega al carrito y sale como pre-cotización a un ejecutivo.

## Versión de referencia: cómo estaba la venta antes del bloqueo

- **Código:** `main` en `931ac903` (2026-12-29). El tag `v0.9.5` (`429bebec`) tiene las mismas
  reglas de compra.
- **Reglas:** `data/reglas-compra.json` y `lib/reglas/reglaMarca.ts`. El bloqueo no las cambia.
- **Lista de productos:** OneDrive `PAGINA WEB/PAGINA NUEVA 2026/RESPALDOS/PRODUCTOS DESBLOQUEADOS
  PARA COMPRA 2026-12-29_CLAUDE.xlsx` (marca, modelo, disponibilidad, precio publicado e ids).

| Qué se podía pagar | Productos | Condición |
|---|---|---|
| Mabe | 267 | Bajo pedido, sin tope de monto |
| Café | 88 | Igual |
| Monogram | 75 | Igual |
| GE Profile | 62 | Igual |
| IO Mabe | 29 | Igual |
| Kele Master Sinks | 173 | Bajo pedido; debajo del mínimo, solo con entrega local |
| En stock, cualquier marca | 191 | Solo con entrega en la ciudad de Querétaro o San Miguel de Allende |
| **Total** | **885** | de 7,766 activos |

En el sitio publicado el botón de pago nunca llegó a abrirse: `CHECKOUT_ABIERTO` no existe en
Vercel. Estas eran las piezas que quedarían a la venta al encenderlo.

## Cómo funciona

`VENTA_BLOQUEADA` (`lib/flags.ts`) está activa salvo que exista la variable `VENTA_ABIERTA=1`.
La revisan el servidor al decidir cada pieza (`decidirCompra`) y al cerrar el carrito
(`cerrarProyecto`), que ya no entrega la liga de pago.

En Shopify, de 7,766 productos activos solo uno está publicado en la Tienda online: Gaggenau
`GO481721`. Carla lo retiró de ese canal el 2026-12-29; sigue en "Homea Headless", que es el que
lee el sitio. Ningún producto activo queda publicado en la Tienda online.

**Modo de prueba de Shopify Payments: activado el 2026-12-29.** Mientras siga así no entra ningún
pago real con tarjeta. PayPal va aparte: Carla lo desactivó ese mismo día.

## La única pieza que sí se paga: compra real de prueba

`SKUS_PAGO_DE_PRUEBA` (`lib/flags.ts`) deja pagar solo `7005865` (Sub-Zero, tope de puerta de 90°),
una unidad y sola en el carrito; con otra pieza o más unidades, todo se cotiza. Sirve para revisar
el cobro y las comisiones reales. Es la más barata en dólares con un monto cobrable: tres kits Thor
(`LPKTRG3601`, `220100001P00712`, `220100001P00715`) salen en $1.24 con IVA, un precio simbólico por
debajo del mínimo de $10 MXN que publica Stripe. Para retirarla, dejar la lista vacía y publicar.
El botón necesita además `CHECKOUT_ABIERTO=1` en Vercel y el modo de prueba de Shopify apagado.

## Probar el pago con la venta bloqueada

En la computadora de pruebas, `.env.local` con `VENTA_ABIERTA=1` y `CHECKOUT_ABIERTO=1`. Solo
esa máquina puede pagar.

## Reabrir la venta

1. Comparar la lista de referencia con el catálogo del día (precios y existencias cambian).
2. En Vercel → Production: `VENTA_ABIERTA=1` y `CHECKOUT_ABIERTO=1`. Volver a publicar.
3. Shopify → Configuración → Pagos → Shopify Payments: **desactivar el modo de prueba** (y reactivar
   PayPal si se desactivó).
4. Comprobar una pieza de cada renglón de la tabla.
