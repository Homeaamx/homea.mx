// Flags centrales del front-end.

/**
 * PLP_READY — ¿ya existe la sección de listado de productos con filtros (/productos/...)?
 *
 * Hoy es `false`: la PLP/filtros AÚN NO se construye. Mientras esté en false, todos los
 * botones de filtro (`<CtaProducto>`) NO navegan — muestran "Próximamente" o caen al
 * WhatsApp de cotización, para no producir 404.
 *
 * Cuando se construya el PLP, basta con poner esto en `true`: todos los filtros de todas
 * las guías quedan vivos sin tocar ningún componente de guías.
 *
 * // TODO PLP: al activar el PLP, mapear cada `filtro` del JSON → colección/tag de Shopify.
 *   El contrato de URL es `/productos/{leaf}/?{faceta}={valor}` (ver taxonomia-guias.json → meta).
 *   - `{leaf}`  → colección de Shopify (handle = slug del leaf; p.ej. "refrigeradores").
 *   - `tipo`, `caracteristica`, `instalacion`, `combustible`, `ancho`, `gama` → tags/metafields.
 *       Convención sugerida de tag: `{faceta}:{valor}` (p.ej. `instalacion:built-in`, `gama:premium`).
 *   - `marca` → vendor de Shopify (o tag `marca:{valor}`).
 *   Resolver estos filtros vía Storefront API (search/collection + filtros de producto).
 */
export const PLP_READY = false;

/**
 * COMPRA_DIRECTA_ACTIVA — ¿"Mi proyecto" puede cerrarse en el checkout de Shopify?
 *
 * La regla de qué se compra y qué se cotiza vive en `lib/reglas/reglaMarca.ts`
 * (marca + monto + stock, data/reglas-compra.json). En `false`, `decidirCompra`
 * manda TODA pieza a cotización (motivo "pausa") en todo el sitio: ficha,
 * tarjetas y carrito; cada proyecto sale como pre-cotización a un ejecutivo.
 *
 * `false` desde 2026-12-08 (Carla): aún no hay medidas de embalaje para calcular
 * el envío, que varía por pieza, bodega y destino, también en lo que está en
 * stock. La regla se conserva intacta: al tener el embalaje de ciertos productos
 * se vuelve a `true` y se ajustan los mensajes de pago (AvisoCierre, notas).
 *
 * Excepción (Carla, 2026-12-14): las marcas de `compraLibre` en
 * data/reglas-compra.json (Monogram, Café, GE Profile, IO Mabe, Mabe y Kele
 * Master Sinks) se pagan en línea aunque esto siga en `false`.
 */
export const COMPRA_DIRECTA_ACTIVA = false;

/**
 * VENTA_BLOQUEADA — candado general de la venta en línea (Carla, 2026-12-29).
 *
 * Mientras se hacen las pruebas de publicación NINGÚN producto se paga en línea,
 * tampoco el grupo Mabe, Kele ni lo que está en stock: todo sale como
 * pre-cotización a un ejecutivo. Va antes que cualquier otra regla
 * (`decidirCompra` y `cerrarProyecto`); las reglas quedan intactas.
 *
 * Está bloqueada salvo que exista `VENTA_ABIERTA=1`. Para probar el pago en una
 * sola máquina se pone en su `.env.local`; para reabrir la venta, en Vercel
 * (Production) y se vuelve a publicar. Detalle: docs/BLOQUEO-DE-VENTA.md.
 */
export const VENTA_BLOQUEADA = process.env.VENTA_ABIERTA !== "1";

/**
 * Única pieza que se paga en línea con la venta bloqueada: la de la compra real con la
 * que se revisan cobro y comisiones (Carla, 2026-12-29: la más barata en dólares).
 * Una sola unidad y sola en el carrito; con otra pieza, todo se cotiza. Vacío = ninguna.
 */
export const SKUS_PAGO_DE_PRUEBA: readonly string[] = ["7005865"];

/**
 * CHECKOUT_ABIERTO — ¿la tienda `homeashop.mx` ya NO tiene contraseña?
 *
 * Mientras esté en `false`, el botón "Finalizar compra" se muestra deshabilitado con
 * su explicación y se promueve WhatsApp: comprobado que con el candado puesto el
 * `checkoutUrl` responde 302 → /password, así que dejarlo activo sería mandar al
 * cliente a un callejón sin salida.
 *
 * // TODO CHECKOUT: ponerlo en `true` el día que se quite la contraseña de la tienda
 *   (y se redirija/`noindex` el storefront hacia homea.mx, ver CLAUDE.md §3).
 *
 * Prueba con la tienda aún cerrada (Carla, 2026-11-03): `CHECKOUT_ABIERTO=1` en
 * `.env.local` lo enciende solo en esa máquina. El checkout responde si en ese
 * navegador ya se escribió la contraseña de la tienda en homeashop.mx/password.
 * En Vercel la variable no existe, así que allá sigue apagado.
 */
export const CHECKOUT_ABIERTO = process.env.CHECKOUT_ABIERTO === "1";

/**
 * Histórico: los 5 Gaggenau del piloto se podían comprar como excepción para
 * probar el checkout. Con la regla por marca (2026-10-06) Gaggenau es "solo
 * cotizar" y la excepción se retiró; la lista queda solo como referencia de qué
 * fichas son las curadas del preview.
 */
export const SKUS_PILOTO_COMPRABLES = [
  "AW442720",
  "BOP250612",
  "DF480701",
  "RB282705",
  "VG295250CA",
] as const;

/**
 * FICHA_V3 — ficha nueva (Carla, 2026-12-10). Se probó en el Broil King 885714
 * y el mismo día se llevó a todas las fichas:
 *   1. Cantidad junto al precio; "Agregar a mi proyecto" y "Consultar con un
 *      experto" (WhatsApp con el modelo y el link de la ficha) en un renglón.
 *   2. Sin el hueco bajo las pestañas (no se reserva el alto de la más larga).
 *   3. "Sugerencias de compra" en un riel de tarjetas chicas (5 en escritorio).
 *   4. "También te puede interesar": modelos similares de otras marcas.
 *   5. Seis preguntas frecuentes al final.
 * Para volver a la ficha anterior, que `fichaV3` devuelva `false`.
 */
export const fichaV3 = (_sku: string): boolean => true;
