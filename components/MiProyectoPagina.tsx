"use client";

// MiProyectoPagina — /mi-proyecto, la página de "Mi proyecto" (rediseño
// 2026-10-09, mismo lenguaje que /wishlist): cabecera sobria, lista de piezas
// en filas con regla fina (foto · datos · precio unitario · cantidad · importe)
// y un panel de resumen pegajoso a la derecha con los totales y la salida.
//
// Lee el carrito de Shopify por contexto (CarritoProvider envuelve <main>) y usa
// <ProyectoCierre> para totales, tipo de cambio aplicado, notas y botón, así
// dice exactamente lo mismo que el cajón: sin peros → "Pagar"; si algo se
// cotiza → "Enviar listado a un ejecutivo" (abre la pre-cotización).

import { useCarrito } from "./CarritoContexto";
import { ICONO_PEDIDO, ICONO_STOCK, topeAlcanzado } from "./CarritoDrawer";
import ProyectoCierre from "./ProyectoCierre";
import { COMPRA_DIRECTA_ACTIVA } from "@/lib/flags";
import { proyectoEnPausa } from "@/lib/reglas/pausa";
import { formatearDinero, type LineaCarrito } from "@/lib/shopify/tipos";

/** Importe de la línea: precio público con IVA × cantidad, en la moneda de lista. */
function importeDe(l: LineaCarrito) {
  return {
    monto: Math.round(l.precioPublico.venta.monto * l.cantidad * 100) / 100,
    moneda: l.precioPublico.venta.moneda,
  };
}

/** Precio de lista de la línea (tachado) × cantidad; null si no hay descuento. */
function listaDe(l: LineaCarrito) {
  const t = l.precioPublico.tachado;
  return t ? { monto: Math.round(t.monto * l.cantidad * 100) / 100, moneda: t.moneda } : null;
}

export default function MiProyectoPagina() {
  const ctx = useCarrito();
  const carrito = ctx?.carrito;
  const cargado = ctx?.cargado ?? false;
  const ocupado = ctx?.ocupado ?? false;
  const lineas = carrito?.lineas ?? [];
  const n = carrito?.cantidadTotal ?? 0;
  const vacio = cargado && lineas.length === 0;
  const seCotiza = carrito?.modo === "cotizacion";
  // Tipo de cambio de un día anterior (Carla, 2026-11-05): mismo cierre con un solo botón (Pagar abre el aviso), y el título dice por qué falta un paso.
  const tcVencido = carrito?.bloqueo === "tc-vencido";
  // Se cotiza solo por el flete y se puede pagar con entrega en Querétaro o San Miguel (2026-12-17).
  const pagoLocal = Boolean(seCotiza && carrito?.checkoutLocal && !carrito?.bloqueo);

  return (
    <div data-mi-proyecto>
      <header className="wlp-hero">
        <div className="container">
          <div className="crumbs">
            <a href="/">Inicio</a>
            <span className="sep">·</span>
            <span>Mi carrito</span>
          </div>
          <div className="eyebrow">
            Mi carrito · <span className="figures">{cargado ? `${n} ${n === 1 ? "pieza" : "piezas"}` : "…"}</span>
          </div>
          <h1 className="wlp-title">
            Tu <i>carrito</i>.
          </h1>
          <p className="sub">
            {COMPRA_DIRECTA_ACTIVA || (lineas.length > 0 && carrito?.modo === "checkout")
              ? "Reúne aquí todas tus piezas. Las disponibles para compra en línea se pagan directo; si alguna se cotiza, tu carrito completo se envía a un ejecutivo con tu pre-cotización."
              : "Reúne aquí todas tus piezas y envía tu carrito a un ejecutivo con tu pre-cotización: te confirma tiempos de entrega, costo de envío y, si hay piezas en dólares, el tipo de cambio."}
          </p>
        </div>
      </header>

      <section className="wlp">
        <div className="container">
          {!cargado ? (
            <p className="mp-cargando" aria-busy="true">
              Cargando tu carrito…
            </p>
          ) : vacio ? (
            <div className="wlp-vacio">
              <p>Tu carrito está vacío.</p>
              <p className="sub">
                Agrega piezas desde el catálogo con «Agregar al carrito», o pasa las de tu wishlist de una vez.
              </p>
              <a className="arrow-link" href="/wishlist">
                Ver mi wishlist <span className="ln" />
                <span className="ar">→</span>
              </a>
            </div>
          ) : (
            <div className="sel-layout">
              <div className="sel-lista is-proyecto" aria-busy={ocupado}>
                {lineas.map((l) => (
                  <article className="sel-row" key={l.id}>
                    <a className="sel-thumb cutout" href={l.ficha ?? "#"} aria-label={l.nombre}>
                      {l.imagen ? (
                        /* eslint-disable-next-line @next/next/no-img-element -- foto del CDN de Shopify, miniatura fija. */
                        <img src={l.imagen} alt="" loading="lazy" decoding="async" />
                      ) : null}
                    </a>

                    <div className="sel-info">
                      <span className="sel-brand">
                        {l.marca}
                        {l.serie ? <span className="sel-serie"> · {l.serie}</span> : null}
                      </span>
                      <h3 className="sel-name">
                        <a href={l.ficha ?? "#"}>{l.nombre.split(" — ")[0]}</a>
                      </h3>
                      <span className="sel-sku figures">
                        <b>Modelo</b>
                        <span className="es-modelo">{l.sku}</span>
                        {l.color ? ` · ${l.color}` : ""}
                        {l.tono ? ` · ${l.tono}` : ""}
                      </span>
                      {l.incluye ? <span className="proy-incluye">Incluye: {l.incluye}</span> : null}
                      {/* Mismo tag que las tarjetas del catálogo (Carla, 2026-10-30):
                          colores e íconos de .pcard-tag (lib/shopify/htmlCatalogo.ts). */}
                      <span className="proy-tags">
                        <span className={`proy-tag pcard-tag ${l.enStock ? "is-stock" : "is-pedido"}`}>
                          {l.enStock ? ICONO_STOCK : ICONO_PEDIDO}
                          {l.enStock ? "En stock" : "Bajo pedido"}
                        </span>
                      </span>
                    </div>

                    {/* Columna de datos (Carla, 2026-10-09): precio con IVA y tachado,
                        regla, cantidad en control segmentado e importe. */}
                    {/* En móvil (Carla, 2026-12-31) el orden es cantidad, precio por pieza e importe. */}
                    <div className="mp-datos">
                    <div className={`mp-precio${ocupado ? " is-pendiente" : ""}`}>
                      <span className="mp-lbl mp-movil">Precio por pieza</span>
                      <strong className="figures es-precio">{formatearDinero(l.precioPublico.venta)}</strong>
                      <span className="mp-iva">IVA incl.</span>
                      {l.precioPublico.tachado ? (
                        <s className="figures es-precio">{formatearDinero(l.precioPublico.tachado)}</s>
                      ) : null}
                    </div>

                    <div className="mp-fila">
                      <span className="mp-lbl">Cantidad</span>
                      <div className="cart-qty mp-qty">
                        <button
                          type="button"
                          className="cart-q"
                          onClick={() => ctx?.cambiar(l, l.cantidad - 1)}
                          // Mínimo una: para sacar la pieza está la ×.
                          disabled={l.cantidad <= 1}
                          aria-label="Quitar una"
                        >
                          −
                        </button>
                        <span className="figures">{l.cantidad}</span>
                        <button
                          type="button"
                          className="cart-q"
                          onClick={() => ctx?.cambiar(l, l.cantidad + 1)}
                          // El tope lo dicta Shopify, solo para lo que está en stock.
                          disabled={topeAlcanzado(l)}
                          aria-label="Agregar una"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className={`mp-fila${ocupado ? " is-pendiente" : ""}`}>
                      <span className="mp-lbl">Importe</span>
                      <span className="mp-val">
                        <strong className="figures es-precio">{formatearDinero(importeDe(l))}</strong>
                        {listaDe(l) ? (
                          <s className="figures es-precio mp-movil">{formatearDinero(listaDe(l)!)}</s>
                        ) : null}
                        <span className="mp-iva">IVA incl.</span>
                      </span>
                    </div>
                    </div>

                    <button
                      type="button"
                      className="sel-x"
                      onClick={() => ctx?.quitar(l)}
                      aria-label={`Quitar ${l.nombre}`}
                    >
                      ×
                    </button>
                  </article>
                ))}

                <div className="sel-pie">
                  <a className="arrow-link" href="/productos/cocina-y-bar">
                    Seguir explorando <span className="ln" />
                    <span className="ar">→</span>
                  </a>
                </div>
              </div>

              {carrito ? (
                <aside className="sel-aside" aria-label="Resumen de tu carrito">
                  <h3>
                    {pagoLocal ? (
                      // Se puede pagar con entrega en Querétaro o San Miguel (Carla, 2026-12-17).
                      <>
                        Continuar con <i>pago</i>.
                      </>
                    ) : seCotiza ? (
                      <>
                        Se cierra <i>con un ejecutivo</i>.
                      </>
                    ) : tcVencido ? (
                      <>
                        Casi listo para <i>pagar</i>.
                      </>
                    ) : (
                      <>
                        Todo listo para <i>pagar</i>.
                      </>
                    )}
                  </h3>
                  {pagoLocal ? null : (
                  <p className="sel-aside-sub">
                    {carrito && proyectoEnPausa(carrito)
                      ? "Tu carrito completo se envía a un ejecutivo de ventas con tu pre-cotización para confirmarte el total."
                      : seCotiza
                      ? "Una o más piezas deben revisarse detenidamente, así que tu carrito completo se envía a un ejecutivo de ventas con tu pre-cotización."
                      : tcVencido
                        ? "Tus piezas en dólares necesitan el tipo de cambio de hoy. Un ejecutivo te lo confirma para que puedas completar tu compra."
                        : "Todas las piezas se pueden pagar en línea. Envío y facturación se confirman al pagar."}
                  </p>
                  )}
                  <h4 className="sel-aside-h">
                    Resumen del <i>pedido</i>.
                  </h4>
                  <ProyectoCierre carrito={carrito} aviso={ctx?.aviso} ocupado={ocupado} />
                </aside>
              ) : null}
              {/* En móvil el enlace va después del resumen: entre las piezas y el total estorbaba. */}
              <div className="sel-pie sel-pie--movil">
                <a className="arrow-link" href="/productos/cocina-y-bar">
                  Seguir explorando <span className="ln" />
                  <span className="ar">→</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
