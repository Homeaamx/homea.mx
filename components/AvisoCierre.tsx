"use client";

// AvisoCierre — el aviso que se ve ANTES de salir del proyecto (Carla, 2026-11-04):
// al pulsar "Pagar" (con o sin piezas en dólares) y al pulsar "Enviar listado a un
// ejecutivo". Va al centro, con el fondo oscuro, en rojo oscuro y con el triángulo
// de alerta. El botón principal sigue el camino que el cliente eligió (checkout de
// Shopify o pre-cotización); "Volver a mi carrito" o Escape lo cierran sin salir.
//
// Se monta en <body> con un portal: el cajón lateral tiene transform y un
// position: fixed adentro quedaría atrapado en él.

import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

import ConNegritas from "./ConNegritas";

export type TipoAviso = "pago-usd" | "pago" | "cotizacion" | "tc-vencido";

/**
 * Pago en línea (Carla, 2026-12-08, segunda versión): el aviso es breve, empieza
 * con «Al dar clic en "Pagar" acepto las siguientes condiciones:» y las despliega
 * en viñetas. Dar clic en Pagar ES la aceptación (sin casilla); queda anotada en
 * el pedido (atributo "Flete", app/acciones/medicionPago.ts). Todo lo que se
 * puede pagar en línea lleva el flete por pagar: el checkout de Shopify no puede
 * calcularlo (depende de la bodega de salida, el destino, la marca y el equipo).
 * La opción B ("total con flete incluido") pasa por la pre-cotización.
 */
const INTRO_PAGO = "Al dar clic en «Pagar», aceptas las siguientes condiciones:";

/*
 * Viñetas por variable (Carla, 2026-12-17, flujo de avisos): cada una dice siempre lo
 * mismo y solo aparece si el proyecto trae esa variable. Todo en "tú".
 *   1 · Pago en línea (bajo pedido de marcas desbloqueadas): INTRO_PAGO + [TC] + bajo pedido.
 *   2 · Pago con entrega local (stock o Kele bajo su mínimo): sin intro + [TC] + [stock]
 *       + [bajo pedido sin costo] + [bajo pedido local] + otros destinos. Sin "Tu proyecto
 *       se enviará a un ejecutivo": se puede pagar.
 *   3 · Cotización (alguna pieza bloqueada): avisoEnPausa.
 *   4 · Tipo de cambio vencido: AVISOS["tc-vencido"].
 * El mínimo de compra de Kele es interno: nunca se dice el monto.
 */
const TC = "**Tipo de cambio:** las piezas con precio en dólares se cobran en pesos al **tipo de cambio del día de tu pago**.";
const STOCK =
  "**Piezas en stock:** **entrega gratuita** en la ciudad de **Querétaro** y en **San Miguel de Allende**, o **recógelas sin costo** en nuestra bodega de Querétaro. Después del pago, un ejecutivo te contacta para **coordinar la entrega**.";
const OTROS_DESTINOS =
  "**Otros destinos:** el costo de envío se cotiza por separado; un ejecutivo te lo confirma con tu pre-cotización.";
/** Solo si algún día se reactiva la compra general (bajo pedido de otras marcas). */
const ENTREGA = "**Tiempo de entrega estimado:** te lo confirma un ejecutivo de ventas.";
const FLETE = [
  "**Flete por pagar:** fuera de **Querétaro y San Miguel de Allende**, un ejecutivo te cotiza el flete y te lo envía para pago **antes de la entrega**.",
  "Puedes **recoger sin costo** en la bodega de HOMEA en Querétaro.",
];

/** Qué piezas trae el proyecto: decide las viñetas de entrega y envío. */
export interface EntregaProyecto {
  /** Alguna pieza en stock (sale de la bodega de HOMEA). */
  stock: boolean;
  /** Alguna pieza bajo pedido con envío sin costo (marcas de `compraLibre`). */
  bajoPedidoSinCosto: boolean;
  /** Marcas de esas piezas, para decir "Piezas bajo pedido Mabe:" (Carla, 2026-12-17:
   *  no todo lo bajo pedido va sin costo, solo el de las marcas desbloqueadas). */
  marcasSinCosto?: string[];
  /** Marcas bajo pedido con envío sin costo solo en Querétaro y San Miguel (Kele debajo
   *  de su mínimo, motivo "envio"). El monto mínimo no se enseña. */
  marcasEnvioLocal?: string[];
  /** Alguna pieza bajo pedido de otra marca. */
  bajoPedidoOtra: boolean;
}

/** "Mabe", "Mabe y Kele Master Sinks", "Café, GE Profile y Mabe". */
function unirMarcas(marcas: string[]): string {
  return marcas.length < 2 ? (marcas[0] ?? "") : `${marcas.slice(0, -1).join(", ")} y ${marcas[marcas.length - 1]}`;
}
const conMarcas = (marcas: string[] = []) => (marcas.length ? ` ${unirMarcas(marcas)}` : "");
const bajoPedido = (marcas: string[] = []) =>
  `**Piezas bajo pedido${conMarcas(marcas)}:** **envío sin costo a todo México**. Recibes el **tiempo estimado de entrega** al concluir tu pago; si prefieres conocerlo antes, **contacta a un ejecutivo**.`;
const bajoPedidoLocal = (marcas: string[] = []) =>
  `**Piezas bajo pedido${conMarcas(marcas)}:** **entrega gratuita** en la ciudad de **Querétaro** y en **San Miguel de Allende**. Recibes el **tiempo estimado de entrega** al concluir tu pago.`;

/** Situación 1 · pago en línea. */
function vinetasDeEntrega(e: EntregaProyecto): string[] {
  return [
    ...(e.bajoPedidoSinCosto ? [bajoPedido(e.marcasSinCosto)] : []),
    ...(e.stock ? [STOCK] : []),
    ...(e.bajoPedidoOtra ? [ENTREGA, FLETE[0]] : []),
    ...(e.bajoPedidoOtra && !e.stock ? [FLETE[1]] : []),
  ];
}

/** Situación 2 · pago con entrega en Querétaro o San Miguel. */
interface TextoAviso {
  texto: string;
  vinetas?: string[];
  pie?: string;
  boton: string;
}

function avisoLocal(dolares: boolean, e?: EntregaProyecto): TextoAviso {
  // Sin intro (Carla, 2026-12-17): las viñetas y los botones ya lo dicen.
  return {
    texto: "",
    vinetas: [
      ...(dolares ? [TC] : []),
      ...(e?.stock ? [STOCK] : []),
      ...(e?.bajoPedidoSinCosto ? [bajoPedido(e.marcasSinCosto)] : []),
      ...(e?.marcasEnvioLocal?.length ? [bajoPedidoLocal(e.marcasEnvioLocal)] : []),
      OTROS_DESTINOS,
    ],
    boton: "Mi entrega es en Querétaro o San Miguel",
  };
}

/** Textos de Carla, con redacción pulida (2026-11-04); lo que va entre **…** sale en negritas (2026-11-05). */
const AVISOS: Record<TipoAviso, TextoAviso> = {
  "pago-usd": {
    texto: INTRO_PAGO,
    vinetas: [TC, ENTREGA, ...FLETE],
    boton: "Pagar",
  },
  pago: {
    texto: INTRO_PAGO,
    vinetas: [ENTREGA, ...FLETE],
    boton: "Pagar",
  },
  // Pagar con el tipo de cambio de un día anterior (Carla, 2026-11-05): no se paga, va al ejecutivo.
  "tc-vencido": {
    texto:
      "Uno o más de tus productos tienen **precio en dólares** y se debe **consultar el tipo de cambio del día de hoy** para poder proceder al pago. Enviaremos tu carrito a **un ejecutivo** para que te proporcione la información completa de tu producto, los **tiempos de entrega estimados** y **el tipo de cambio vigente**, y así evitar cualquier imprevisto.",
    boton: "Continuar con pre-cotización",
  },
  cotizacion: {
    texto:
      "Uno o más de los productos seleccionados tienen **precio en dólares** o **superan el límite de compra en línea**. Para tu protección, necesitamos confirmarte el **tipo de cambio vigente** y **los tiempos de entrega estimados**. A continuación, llena tus datos y enviaremos tu pre-cotización a un ejecutivo.",
    boton: "Continuar con pre-cotización",
  },
};

/**
 * Situación 3 · cotización (Carla, 2026-12-08; viñetas 2026-12-17): alguna pieza está
 * bloqueada y todo va a pre-cotización. Si además trae piezas bajo pedido de marcas
 * desbloqueadas, se dice que esas van sin costo a todo México.
 */
function avisoEnPausa(dolares: boolean, e?: EntregaProyecto): TextoAviso {
  return {
    texto: "Tu carrito se enviará a **un ejecutivo de ventas**, que te confirma:",
    vinetas: [
      "**Tiempo de entrega:** varía según cada pieza y su disponibilidad.",
      "**Costo de envío:** Enviamos a todo México. **Entrega gratuita** únicamente en las ciudades de **Querétaro y San Miguel de Allende**. Para otros destinos, el envío se cotiza por separado. También puedes **recoger sin costo** en nuestra bodega de Querétaro.",
      // Aquí no hay pago: solo se aclara que esas piezas no pagan envío.
      ...(e?.bajoPedidoSinCosto ? [`**Piezas bajo pedido${conMarcas(e.marcasSinCosto)}:** **envío sin costo a todo México**.`] : []),
      ...(dolares ? [TC] : []),
    ],
    pie: "A continuación, llena tus datos y enviaremos tu pre-cotización.",
    boton: "Continuar con pre-cotización",
  };
}

interface Props {
  tipo: TipoAviso;
  /** ¿El proyecto trae piezas en dólares? Agrega la viñeta del tipo de cambio en el aviso de pausa. */
  dolares?: boolean;
  /** ¿Se cotiza por la pausa general de la compra en línea? Usa el mensaje único de la pausa. */
  pausa?: boolean;
  /** Qué piezas trae el proyecto (stock / bajo pedido): decide las viñetas de entrega y flete del pago. */
  entrega?: EntregaProyecto;
  /** Destino del botón principal cuando es un enlace (checkout de Shopify). */
  href?: string;
  /** Acción del botón principal cuando no es enlace (abrir la pre-cotización). */
  onContinuar?: () => void;
  /** Opción B en los avisos de pago: pedir el total con flete incluido (abre la pre-cotización como pedido). */
  onEjecutivo?: () => void;
  /** Se avisa al pulsar el enlace al checkout (medición de begin_checkout). Si
   *  devuelve una promesa (anotar el carrito para medir la compra), el enlace la
   *  espera como máximo ESPERA_PAGO_MS antes de ir al checkout. */
  onPagar?: () => void | Promise<unknown>;
  /** Checkout con entrega en Querétaro o San Miguel (flete $0, Carla 2026-12-17): en el
   *  aviso de pre-cotización añade el botón "Mi entrega es en Querétaro o San Miguel". */
  hrefLocal?: string;
  onPagarLocal?: () => void | Promise<unknown>;
  onCerrar: () => void;
}

const Alerta = () => (
  <svg className="aviso-cierre-icono" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2.6 22.4 20.8H1.6L12 2.6Z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
    <path className="aviso-cierre-signo" d="M12 9.2v5.8" strokeWidth="2.6" strokeLinecap="round" />
    <circle className="aviso-cierre-punto" cx="12" cy="17.9" r="1.45" />
  </svg>
);

/**
 * Ícono de cada condición (Carla, 2026-12-17): se elige por cómo empieza la
 * viñeta, así los textos siguen siendo cadenas simples. Trazos de 24×24 al
 * estilo de línea del sitio.
 */
type IconoVineta = "reloj" | "camion" | "dolar" | "bodega" | "info";
function iconoDe(vineta: string): IconoVineta {
  const t = vineta.replace(/\*\*/g, "").toLowerCase();
  if (t.startsWith("tiempo")) return "reloj";
  if (t.startsWith("tipo de cambio") || t.startsWith("precio en dólares")) return "dolar";
  if (t.startsWith("puedo recoger")) return "bodega";
  if (t.startsWith("costo de envío") || t.startsWith("piezas") || t.startsWith("flete")) return "camion";
  return "info";
}
const TRAZOS: Record<IconoVineta, ReactNode> = {
  reloj: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 3" />
    </>
  ),
  camion: (
    <>
      <circle cx="7" cy="17" r="2" />
      <circle cx="17" cy="17" r="2" />
      <path d="M5 17H3V6a1 1 0 0 1 1-1h9v12m-4 0h6m4 0h2v-6h-8m0-5h5l3 5" />
    </>
  ),
  dolar: (
    <>
      <path d="M16.7 8a3 3 0 0 0-2.7-2h-4a3 3 0 0 0 0 6h4a3 3 0 0 1 0 6h-4a3 3 0 0 1-2.7-2" />
      <path d="M12 3v3m0 12v3" />
    </>
  ),
  bodega: (
    <>
      <path d="M3 21V8l9-4 9 4v13" />
      <path d="M13 13h4v8H7v-6h6" />
      <path d="M13 21v-9a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1v3" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8h.01M11 12h1v4h1" />
    </>
  ),
};
const IconoCondicion = ({ tipo }: { tipo: IconoVineta }) => (
  <svg className="aviso-cierre-vineta-icono" viewBox="0 0 24 24" aria-hidden="true">
    {TRAZOS[tipo]}
  </svg>
);

/** Tope de espera antes del checkout: medir nunca debe frenar un pago. */
const ESPERA_PAGO_MS = 1500;

function irAlPago(e: MouseEvent<HTMLAnchorElement>, href: string, onPagar?: () => void | Promise<unknown>) {
  const pendiente = onPagar?.();
  // Ctrl/⌘-clic o clic medio: pestaña nueva; el navegador sigue solo.
  if (!pendiente || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const tope = new Promise((listo) => setTimeout(listo, ESPERA_PAGO_MS));
  void Promise.race([pendiente.catch(() => undefined), tope]).then(() => window.location.assign(href));
}

export default function AvisoCierre({
  tipo,
  dolares = false,
  pausa = false,
  entrega,
  href,
  onContinuar,
  onEjecutivo,
  onPagar,
  hrefLocal,
  onPagarLocal,
  onCerrar,
}: Props) {
  const esPago = tipo === "pago" || tipo === "pago-usd";
  const base =
    tipo === "cotizacion" && hrefLocal
      ? avisoLocal(dolares, entrega)
      : tipo === "cotizacion" && pausa
        ? avisoEnPausa(dolares, entrega)
        : AVISOS[tipo];
  // En el pago, las viñetas de entrega y flete dependen de lo que trae el proyecto.
  const aviso =
    esPago && entrega
      ? {
          ...base,
          vinetas: [...(tipo === "pago-usd" ? [TC] : []), ...vinetasDeEntrega(entrega)],
        }
      : base;
  const principal = useRef<HTMLAnchorElement & HTMLButtonElement>(null);
  // Entrega en Querétaro o San Miguel: solo en el aviso de pre-cotización (2026-12-17).
  const local = tipo === "cotizacion" ? hrefLocal : undefined;
  // La opción B ("total con flete incluido") solo tiene sentido si alguna pieza puede llevar flete.
  const conFlete = esPago && (!entrega || entrega.stock || entrega.bajoPedidoOtra);

  useEffect(() => {
    principal.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCerrar();
      }
    };
    // En captura: Escape cierra el aviso, no el cajón que está debajo.
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [onCerrar]);

  return createPortal(
    <div className="pc-overlay aviso-cierre-overlay" onClick={onCerrar}>
      <div
        className="aviso-cierre"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="aviso-cierre-titulo"
        aria-describedby="aviso-cierre-texto"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="pc-x" aria-label="Cerrar" onClick={onCerrar}>
          ×
        </button>
        <div className="aviso-cierre-cabeza">
          <Alerta />
          <h2 id="aviso-cierre-titulo">Antes de continuar</h2>
        </div>
        <div className="aviso-cierre-cuerpo">
        <div id="aviso-cierre-texto" className="aviso-cierre-texto">
          {aviso.texto ? (
            <p>
              <ConNegritas texto={aviso.texto} />
            </p>
          ) : null}
          {aviso.vinetas ? (
            <ul className="aviso-cierre-vinetas">
              {aviso.vinetas.map((v) => (
                <li key={v}>
                  <IconoCondicion tipo={iconoDe(v)} />
                  <span>
                    <ConNegritas texto={v} />
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {/* Con entrega local (2026-12-17) no hay pie: la viñeta "Otros destinos" y el botón ya lo dicen. */}
        {!local && aviso.pie ? (
          <p className="aviso-cierre-pie">{aviso.pie}</p>
        ) : null}
        {/* Dos caminos de entrega: se pide elegir uno (Carla, 2026-12-18). */}
        {local ? <p className="aviso-cierre-elige">Selecciona la opción que aplique</p> : null}
        <div className="aviso-cierre-acciones">
          {local ? (
            // Carla, 2026-12-17: arriba pagar con entrega en Querétaro o San Miguel (flete $0);
            // abajo, otro destino → pre-cotización.
            <>
              <a ref={principal} className="wl-wa cart-checkout aviso-cierre-boton" href={local} rel="noopener" onClick={(e) => irAlPago(e, local, onPagarLocal)}>
                Mi entrega es en Querétaro o San Miguel <span className="ar">→</span>
              </a>
              <button type="button" className="wl-wa cart-checkout aviso-cierre-boton aviso-cierre-local" onClick={onContinuar}>
                Mi entrega es en otro destino <span className="ar">→</span>
              </button>
            </>
          ) : href ? (
            <a ref={principal} className="wl-wa cart-checkout aviso-cierre-boton" href={href} rel="noopener" onClick={(e) => irAlPago(e, href, onPagar)}>
              {aviso.boton} <span className="ar">→</span>
            </a>
          ) : (
            <button ref={principal} type="button" className="wl-wa cart-checkout aviso-cierre-boton" onClick={onContinuar}>
              {aviso.boton} <span className="ar">→</span>
            </button>
          )}
          <div className="aviso-cierre-otras">
            {onEjecutivo ? (
              <button type="button" className="cart-aviso-link" onClick={onEjecutivo}>
                {conFlete
                  ? "Prefiero recibir el total con flete incluido"
                  : esPago
                    ? "Prefiero conocer el tiempo de entrega antes de pagar"
                    : "Prefiero hablar con un ejecutivo"}
              </button>
            ) : null}
            <button type="button" className="cart-aviso-link" onClick={onCerrar}>
              Volver a mi carrito
            </button>
          </div>
        </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
