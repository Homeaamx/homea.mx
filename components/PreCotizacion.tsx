"use client";

// PreCotizacion — el formato de pre-cotización (Carla, 2026-10-08), calcado del
// formato de cotización de SAE (muestra: Downloads/cot.muestra.pdf) sin los datos
// fiscales: logo, dirección y teléfonos, fecha de emisión y clave; datos del
// cliente (nombre, teléfono, ciudad, CP, correo opcional) y nombre del proyecto;
// moneda (MXN, USD o MIXTA: aquí el dólar NO se convierte); partidas con
// cantidad, modelo, descripción, P/U, descuento, importe e imagen; totales por
// moneda (pesos primero, luego dólares): ahorro, subtotal, IVA 16 % y total.
//
// Lo usan el modal del carrito (editable: las cajas de datos son inputs) y la
// página /cotizacion (solo lectura, desde la URL). Un solo componente para que
// cliente y ejecutivo vean exactamente el mismo documento.

import { clausulasDe } from "@/lib/condicionesComerciales";
import {
  fechaVigencia,
  formatearFecha,
  importeDe,
  monedaDeCotizacion,
  nombreCompleto,
  totalesPorMoneda,
  type DatosCliente,
  type PartidaCotizacion,
} from "@/lib/cotizacion";

import type { CotizacionFinal } from "@/lib/cotizacionServidor";
import type { CuentaBancaria } from "@/lib/datosBancarios";

import ConNegritas from "./ConNegritas";

interface Props {
  folio: string;
  /** ISO, para que viaje igual desde el servidor que desde el navegador. */
  fechaIso: string;
  partidas: PartidaCotizacion[];
  datos: DatosCliente;
  editable?: boolean;
  onDatos?: (datos: DatosCliente) => void;
  /** Mensajes en rojo bajo cada campo que hay que corregir (lib/cotizacion.ts → erroresDeDatos). */
  errores?: Partial<Record<keyof DatosCliente, string>>;
  /** Al salir de un campo: desde ahí se le enseña su error. */
  onSalir?: (clave: keyof DatosCliente) => void;
  /** Cotización final: el borrador vivo de Shopify, en pesos, con flete (Carla, 2026-12-08). */
  final?: CotizacionFinal | null;
  /** Cuentas para transferencia, solo en la cotización final (lib/datosBancarios.ts). */
  cuentas?: CuentaBancaria[];
  /**
   * Cotización en revisión (etiqueta `cotizacion-revision`; Carla, 2026-12-09): el
   * borrador vivo como `final`, pero todavía sin datos para pagar.
   */
  enRevision?: boolean;
  /**
   * Instrucciones en pantalla (Carla, 2026-12-17): van arriba, en rojo con ícono de
   * alerta y junto con la nota de entrega y envío. No salen en el PDF, que conserva
   * la nota abajo.
   */
  instrucciones?: string;
  /** Aclaración en texto normal tras las instrucciones en negritas (p. ej. que la
   *  descarga es opcional, Carla 2026-12-17). */
  instruccionesNota?: string;
}

const num = (n: number) =>
  new Intl.NumberFormat("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

/** Miniatura del CDN de Shopify: evita incrustar la foto completa en el PDF. */
const miniatura = (url: string) =>
  /cdn\.shopify\.com/.test(url) ? `${url}${url.includes("?") ? "&" : "?"}width=240` : url;

const NOMBRE_MONEDA = { MXN: "Pesos mexicanos (MXN)", USD: "Dólares (USD)", MIXTA: "Mixta (MXN y USD)", "—": "—" } as const;

export default function PreCotizacion({
  folio,
  fechaIso,
  partidas: guardadas,
  datos,
  editable = false,
  onDatos,
  errores = {},
  onSalir,
  final = null,
  cuentas = [],
  enRevision = false,
  instrucciones,
  instruccionesNota,
}: Props) {
  const fecha = new Date(fechaIso);
  // En la cotización final manda el borrador vivo (en pesos); en la pre, lo que vio el cliente.
  const partidas = final ? final.partidas : guardadas;
  const tipoDoc = final ? "Cotización" : "Pre-cotización";
  const moneda = monedaDeCotizacion(partidas);
  const mixta = moneda === "MIXTA";
  const totales = final ? [] : totalesPorMoneda(partidas);

  type Extra = Partial<React.InputHTMLAttributes<HTMLInputElement>>;
  /** La caja editable de un dato, con su error en rojo debajo. */
  const entrada = (clave: keyof DatosCliente, extra: Extra, error: string | undefined) => (
    <span className="pc-entrada" key={clave}>
      <input
        value={datos[clave] ?? ""}
        onChange={(ev) => onDatos?.({ ...datos, [clave]: ev.target.value })}
        onBlur={() => onSalir?.(clave)}
        maxLength={80}
        placeholder={extra.placeholder ?? (extra.required ? "Obligatorio" : "Opcional")}
        aria-required={extra.required ? true : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `pc-error-${clave}` : undefined}
        data-campo={clave}
        {...extra}
      />
      {error ? (
        <span className="pc-error" id={`pc-error-${clave}`} role="alert">
          {error}
        </span>
      ) : null}
    </span>
  );

  /** "Nombre completo" (Carla, 2026-12-08): dos cajas, Nombre y Apellido, en una sola fila. */
  const nombreCompletoCampo = () => {
    const eN = editable ? errores.nombre : undefined;
    const eA = editable ? errores.apellido : undefined;
    return (
      <div className={`pc-campo${eN || eA ? " is-error" : ""}`}>
        <span className="pc-lbl">Nombre completo</span>
        {editable ? (
          <span className="pc-dos">
            {entrada("nombre", { autoComplete: "given-name", required: true, placeholder: "Nombre", "aria-label": "Nombre" }, eN)}
            {entrada("apellido", { autoComplete: "family-name", required: true, placeholder: "Apellido", "aria-label": "Apellido" }, eA)}
          </span>
        ) : (
          <span className={`pc-val${datos.nombre ? "" : " is-vacio"}`}>{nombreCompleto(datos) || "—"}</span>
        )}
      </div>
    );
  };

  const campo = (clave: keyof DatosCliente, etiqueta: string, extra: Partial<React.InputHTMLAttributes<HTMLInputElement>> = {}) => {
    const error = editable ? errores[clave] : undefined;
    return (
      <div className={`pc-campo${error ? " is-error" : ""}`} key={clave}>
        <span className="pc-lbl">{etiqueta}</span>
        {editable ? (
          <span className="pc-entrada">
            <input
              value={datos[clave]}
              onChange={(ev) => onDatos?.({ ...datos, [clave]: ev.target.value })}
              onBlur={() => onSalir?.(clave)}
              maxLength={80}
              placeholder={extra.required ? "Obligatorio" : "Opcional"}
              aria-required={extra.required ? true : undefined}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `pc-error-${clave}` : undefined}
              data-campo={clave}
              {...extra}
            />
            {error ? (
              <span className="pc-error" id={`pc-error-${clave}`} role="alert">
                {error}
              </span>
            ) : null}
          </span>
        ) : (
          <span className={`pc-val${datos[clave] ? "" : " is-vacio"}`}>{datos[clave] || "—"}</span>
        )}
      </div>
    );
  };

  const notaEntrega = `Tu ejecutivo te confirmará los tiempos de entrega estimados y el costo de envío a tu domicilio, que varían por pieza y destino${moneda === "USD" || mixta ? ", y el tipo de cambio vigente para las piezas en dólares" : ""}.`;

  return (
    <article className="pc" aria-label={`${tipoDoc} ${folio}`}>
      <header className="pc-head">
        <div className="pc-marca">
          <div className="pc-logo">
            {/* eslint-disable-next-line @next/next/no-img-element -- logotipo estático de tamaño fijo. */}
            <img src="/assets/black_logo_homea.webp" alt="HOMEA" width={150} height={50} />
          </div>
          <div className="pc-empresa">
            <p className="pc-emp-dir">
              Ahuehuetes No. 7, Col. Álamos 1a Sección
              <br />
              CP 76160, Querétaro, Qro., México
            </p>
            <p className="pc-emp-contacto">
              <b>www.homea.mx</b>
              <span>Tel. (800) 701 2121</span>
              <span>Tel. (442) 216 3552</span>
            </p>
          </div>
        </div>
        <div className="pc-folio">
          <div className="pc-caja">
            <span className="pc-caja-t">{tipoDoc}</span>
            <strong className="figures">{folio}</strong>
          </div>
          <div className="pc-caja">
            <span className="pc-caja-t">{enRevision ? "Actualizada" : "Fecha de emisión"}</span>
            <span className="figures">{formatearFecha(fecha)}</span>
          </div>
        </div>
      </header>

      {editable && instrucciones ? (
        <div className="pc-aviso" role="note">
          <svg className="pc-aviso-icono" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 2.6 22.4 20.8H1.6L12 2.6Z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
            <path d="M12 9.2v5.8" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="12" cy="17.9" r="1.45" fill="#fff" />
          </svg>
          <p>
            <strong>{instrucciones}</strong>
            {instruccionesNota ? <> {instruccionesNota}</> : null}
            {!enRevision && !final ? <> {notaEntrega}</> : null}
          </p>
        </div>
      ) : null}

      <section className="pc-datos">
        <div className="pc-bloque">
          <h2 className="pc-h">Datos del cliente</h2>
          {nombreCompletoCampo()}
          <div className="pc-fila">
            {campo("telefono", "Teléfono", { type: "tel", autoComplete: "tel", required: true })}
            {campo("ciudad", "Ciudad", { autoComplete: "address-level2", required: true })}
            {campo("cp", "CP", { inputMode: "numeric", maxLength: 10, autoComplete: "postal-code", required: true })}
          </div>
          {campo("correo", "Correo", { type: "email", autoComplete: "email", required: true })}
        </div>
        <div className="pc-bloque">
          <h2 className="pc-h">Proyecto</h2>
          {campo("proyecto", "Nombre del proyecto", { required: true })}
          <div className="pc-campo">
            <span className="pc-lbl">Cotización hecha en moneda</span>
            <span className="pc-val">{NOMBRE_MONEDA[moneda]}</span>
          </div>
          <div className="pc-campo">
            <span className="pc-lbl">Vigencia</span>
            <span className="pc-val figures">{formatearFecha(fechaVigencia(fecha))}</span>
          </div>
          <p className="pc-intro">Por medio de la presente se enlista la siguiente {tipoDoc.toLowerCase()}.</p>
        </div>
      </section>

      <table className="pc-tabla">
        <thead>
          <tr>
            <th className="num">Cantidad</th>
            <th>Modelo</th>
            <th className="pc-th-desc">Descripción de producto</th>
            <th className="num">P/U sin IVA</th>
            <th className="num">Desc.</th>
            <th className="num">Importe sin IVA</th>
            <th className="pc-th-img" aria-label="Imagen" />
          </tr>
        </thead>
        <tbody>
          {partidas.map((p, i) => (
            <tr key={`${p.sku}-${i}`}>
              <td className="num figures" data-l="Cantidad">{p.cantidad}</td>
              <td className="figures pc-sku es-modelo" data-l="Modelo">{p.sku}</td>
              <td className="pc-desc">
                <div className="pc-desc-in">
                <strong>
                  {p.marca ? `${p.marca} · ` : ""}
                  {p.nombre}
                  {p.serie ? ` · ${p.serie}` : ""}
                </strong>
                {p.descripcion ? <span>{p.descripcion}</span> : null}
                {p.servicio ? null : (
                  <span className="pc-estado">
                    {p.enStock ? "En stock" : "Bajo pedido"}
                    {p.preliminar ? " · precio por confirmar" : ""}
                  </span>
                )}
                {p.entrega ? <span className="pc-entrega">Entrega estimada: {p.entrega}</span> : null}
                </div>
              </td>
              <td className="num figures es-precio" data-l="P/U sin IVA">
                {num(p.lista)}
                {mixta ? <em className="pc-mon">{p.moneda}</em> : null}
              </td>
              <td className="num figures es-precio" data-l="Desc.">{p.descuento > 0 ? num(p.descuento) : "—"}</td>
              <td className="num figures es-precio" data-l="Importe sin IVA">
                {num(importeDe(p))}
                {mixta ? <em className="pc-mon">{p.moneda}</em> : null}
              </td>
              <td className="pc-img">
                {p.imagen ? (
                  /* eslint-disable-next-line @next/next/no-img-element -- miniatura del CDN de Shopify. */
                  <img src={miniatura(p.imagen)} alt="" loading="lazy" />
                ) : null}
              </td>
            </tr>
          ))}
          {partidas.length === 0 ? (
            <tr>
              <td colSpan={7} className="pc-sin">
                Esta {tipoDoc.toLowerCase()} no trae partidas.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>

      {totales.length ? (
        <section className="pc-totales">
          {totales.map((t) => (
            <div className="pc-tot proy-totales" key={t.moneda}>
              {mixta ? (
                <span className="pc-tot-t">{t.moneda === "MXN" ? "Totales en pesos (MXN)" : "Totales en dólares (USD)"}</span>
              ) : null}
              <div className="cart-subtotal">
                <span>Subtotal sin IVA</span>
                <span className="figures es-precio">{num(t.subtotal)} {t.moneda}</span>
              </div>
              <div className="cart-subtotal proy-ahorro">
                <span>Descuento</span>
                <span className="figures es-precio">−{num(t.ahorro)} {t.moneda}</span>
              </div>
              <div className="cart-subtotal">
                <span>IVA (16 %)</span>
                <span className="figures es-precio">{num(t.iva)} {t.moneda}</span>
              </div>
              <div className="cart-subtotal proy-total">
                <span>{t.moneda === "USD" ? "Total estimado · IVA incl." : "Total en pesos · IVA incl."}</span>
                <span className="cart-subtotal-num figures es-precio">
                  {num(t.total)} {t.moneda}
                </span>
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {final ? (
        <section className="pc-totales">
          <div className="pc-tot proy-totales">
            <div className="cart-subtotal">
              <span>Subtotal sin IVA</span>
              <span className="figures es-precio">{num(final.subtotal)} MXN</span>
            </div>
            {final.ahorro > 0 ? (
              <div className="cart-subtotal proy-ahorro">
                <span>Descuento</span>
                <span className="figures es-precio">−{num(final.ahorro)} MXN</span>
              </div>
            ) : null}
            <div className="cart-subtotal">
              <span>IVA (16 %)</span>
              <span className="figures es-precio">{num(final.iva)} MXN</span>
            </div>
            <div className="cart-subtotal proy-total">
              <span>Total en pesos · IVA incl.</span>
              <span className="cart-subtotal-num figures es-precio">{num(final.total)} MXN</span>
            </div>
          </div>
        </section>
      ) : null}

      {enRevision ? (
        <p className="pc-nota">
          Cotización en revisión: si quieres ajustar algo (piezas, cantidades, entrega o flete), dile a tu ejecutivo y
          verás los cambios en esta misma liga. Cuando quede, te compartimos los datos para tu pago.
        </p>
      ) : final ? (
        <section className="pc-banco" aria-labelledby="pc-banco-t">
          <h2 className="pc-h" id="pc-banco-t">Datos para transferencia</h2>
          {cuentas.length ? (
            <>
              <div className="pc-banco-cuentas">
                {cuentas.map((c, i) => (
                  <dl className="pc-banco-cuenta" key={c.titulo ?? i}>
                    {c.titulo ? <dt className="pc-banco-tit">{c.titulo}</dt> : null}
                    {c.datos.map((d) => (
                      <div key={d.etiqueta}>
                        <dt>{d.etiqueta}</dt>
                        <dd className="figures">{d.valor}</dd>
                      </div>
                    ))}
                  </dl>
                ))}
              </div>
              <p className="pc-banco-nota">
                Escribe el folio <b className="figures">{folio}</b> como referencia y envía tu comprobante a tu ejecutivo.
              </p>
            </>
          ) : (
            <p className="pc-banco-nota">Tu ejecutivo te comparte los datos bancarios para tu pago.</p>
          )}
        </section>
      ) : (
        // En pantalla esta nota sube al aviso rojo de arriba; aquí queda solo para el PDF.
        <p className={`pc-nota${editable && instrucciones ? " pc-solo-impresion" : ""}`}>{notaEntrega}</p>
      )}

      {/* Condiciones comerciales después del total (Carla, 2026-12-08), como la
          hoja 2 de la cotización de SAE; en el PDF empiezan en página nueva. */}
      <section className="pc-clausulas" aria-labelledby="pc-clausulas-t">
        <h2 className="pc-h" id="pc-clausulas-t">Condiciones comerciales</h2>
        <ol>
          {clausulasDe(Boolean(final)).map((c) => (
            <li key={c.titulo}>
              <strong className="pc-cl-t">{c.titulo}.</strong> <ConNegritas texto={c.texto} />
            </li>
          ))}
        </ol>
      </section>
    </article>
  );
}
