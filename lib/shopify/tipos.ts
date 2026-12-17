// tipos.ts — contrato propio del carrito, desacoplado del esquema de Shopify.
//
// Misma doctrina que `ResultadoBusqueda` en lib/catalogo.ts: los componentes
// consumen ESTE tipo, no la respuesta cruda de la API. Así, si mañana cambia un
// campo del esquema (o se cambia de motor), el cambio se absorbe en
// `normalizar.ts` y ningún componente se entera.

export interface Dinero {
  /** Monto numérico, sin formato. El formateo vive en `formatearDinero`. */
  monto: number;
  moneda: string;
}

/** Qué pasa con una pieza al cerrar el proyecto (regla marca + monto + stock). */
export interface DecisionLinea {
  accion: "comprar" | "cotizar";
  motivo: "pausa" | "libre" | "local" | "envio" | "stock" | "marca" | "pieza" | "monto" | "general";
}

export interface LineaCarrito {
  /** ID de la línea EN EL CARRITO (no de la variante): es lo que se actualiza/borra. */
  id: string;
  sku: string;
  nombre: string;
  marca: string;
  imagen: string | null;
  /** Ruta de la PDP, resuelta por SKU contra el índice del catálogo. */
  ficha: string | null;
  cantidad: number;
  precioUnitario: Dinero;
  total: Dinero;
  disponible: boolean;
  /** Existencias conocidas; `null` = el token no tiene permiso de inventario. */
  maximo: number | null;
  /** En stock (inventario físico) o bajo pedido, según `filtros.disponibilidad`. */
  enStock: boolean;
  /** Línea / serie de la pieza ("Serie 400"), si el título la trae. */
  serie: string | null;
  /** Color elegido (Standard / Custom Color), si la pieza se vende en varios colores. */
  color: string | null;
  /** Tono de Standard Color ("1023 Traffic Yellow"), anotado en la línea. */
  tono: string | null;
  /** Accesorios incluidos elegidos al agregar (Schock Prepstation / Horizont), separados por " · ". */
  incluye: string | null;
  /** Línea de specs de la tarjeta ("30\" · Inducción · Modulares"), sin el SKU. */
  spec: string;
  /**
   * Precio público unitario: CON IVA, en la moneda de lista (USD para las marcas
   * en dólares, como la tarjeta y la ficha). Shopify sigue cobrando en pesos.
   */
  precioPublico: { venta: Dinero; tachado: Dinero | null };
  decision: DecisionLinea;
  /**
   * Precios para la pre-cotización, SIN IVA y en la moneda original de la pieza
   * (USD se queda en USD: Carla, 2026-10-08). `lista` es el precio antes del
   * descuento, `unitario` el de venta y `descuento` la diferencia por unidad.
   */
  cotizacion: { moneda: "USD" | "MXN"; lista: number; unitario: number; descuento: number };
  /**
   * Pieza de monto alto: precio unitario en pesos CON IVA mayor al límite de
   * data/reglas-compra.json. El cajón recomienda cotizarla con un ejecutivo
   * (Carla, 2026-10-08), aunque esté en stock y se pueda pagar en línea.
   */
  montoAlto: boolean;
  /** Pesos por dólar implícitos en el precio de Shopify (solo piezas en dólares). */
  tipoCambio: number | null;
}

export type MotivoBloqueo =
  /** La moneda del carrito no cuadra con la del producto → riesgo de cobrar de menos. */
  | "moneda-incoherente"
  /** La tienda sigue con contraseña: el checkout redirige a /password. */
  | "tienda-con-password"
  /**
   * Las piezas en dólares traen el tipo de cambio de un día anterior (el cron no
   * ha repreciado con el FIX de hoy): no se paga, se pide el precio al ejecutivo
   * (Carla, 2026-11-04).
   */
  | "tc-vencido";

export interface Carrito {
  id: string | null;
  cantidadTotal: number;
  subtotal: Dinero;
  /** IVA y envío los calcula Shopify en el checkout; puede venir vacío antes. */
  impuesto: Dinero | null;
  total: Dinero | null;
  checkoutUrl: string | null;
  lineas: LineaCarrito[];
  /**
   * Cuando está puesto, el carrito se muestra pero **el checkout se deshabilita**.
   * Es la red de seguridad contra cobrar un precio equivocado.
   */
  bloqueo: MotivoBloqueo | null;
  /** True cuando los datos vienen del carrito simulado de desarrollo. */
  simulado: boolean;
  /**
   * Cómo se cierra el proyecto: `checkout` si TODAS las piezas cumplen la regla
   * de compra; `cotizacion` si alguna se cotiza (el proyecto completo va al
   * vendedor por WhatsApp). Lo decide el servidor, nunca el navegador.
   */
  modo: "checkout" | "cotizacion";
  /**
   * Checkout para cuando la entrega es en la ciudad de Querétaro o en San Miguel
   * de Allende (o se recoge en bodega), donde el flete es $0 (Carla, 2026-12-17).
   * Solo viene en un proyecto que se cotiza ÚNICAMENTE por piezas en stock de las
   * marcas de `compraLibre` (motivo "local") o por Kele debajo de su mínimo de
   * envío (motivo "envio"): el aviso de pre-cotización ofrece entonces el botón
   * "Mi entrega es en Querétaro o San Miguel". Lo decide el servidor.
   */
  checkoutLocal?: string | null;
  /** IVA (16 %) estimado sobre el subtotal, mientras Shopify no lo calcule. */
  ivaEstimado: Dinero;
  /** Subtotal + IVA estimado: lo que el cliente ve como "Total estimado". */
  totalEstimado: Dinero;
  /**
   * Ahorro por descuento (precio de lista − precio de venta, por cantidad), en
   * pesos SIN IVA. Cero cuando ninguna pieza trae precio tachado.
   */
  ahorro: Dinero;
  /**
   * Subtotal a precio de venta público (lista, antes del descuento) × cantidad,
   * en pesos SIN IVA. Es la primera línea de los totales (Carla, 2026-10-08):
   * subtotal − ahorro + IVA = total.
   */
  subtotalLista: Dinero;
  /**
   * Totales CON IVA para la vista (Carla, 2026-10-09: el cliente nunca ve una
   * cifra sin impuesto): subtotal a precio de lista con IVA y ahorro con IVA.
   * El ahorro se deriva (subtotalConIva − totalEstimado) para que la resta cierre
   * al centavo con el total que viene de Shopify.
   */
  subtotalConIva: Dinero;
  ahorroConIva: Dinero;
  /**
   * Pesos por dólar con los que Shopify convirtió las piezas en dólares (el FIX
   * con el que corrió el cron). `null` si no hay piezas en dólares. Se muestra
   * bajo los totales para que el salto USD → MXN sea trazable (2026-10-09).
   */
  tipoCambio: number | null;
  /**
   * Día del FIX de `tipoCambio`, ya escrito ("4 de noviembre de 2026"). Lo pone
   * el servidor al cerrar el proyecto (app/acciones/carrito.ts); null si no se
   * pudo saber (sin Banxico, o un tipo de cambio que no es ningún FIX reciente).
   */
  tipoCambioDia?: string | null;
  /** True si `tipoCambio` no es el FIX de hoy: el pago se bloquea con "tc-vencido". */
  tipoCambioVencido?: boolean;
}

/** Aviso puntual de una operación (sin existencia, tope de stock, error de Shopify). */
export interface Aviso {
  tipo: "error" | "info";
  mensaje: string;
  /** Salida a WhatsApp cuando la compra directa no procede. */
  whatsapp?: string;
}

export interface ResultadoCarrito {
  carrito: Carrito;
  aviso?: Aviso;
  /** Cuando la regla de moneda intercepta: el cliente abre esta URL de WhatsApp. */
  redireccion?: string;
}

export const CARRITO_VACIO: Carrito = {
  id: null,
  cantidadTotal: 0,
  subtotal: { monto: 0, moneda: "MXN" },
  impuesto: null,
  total: null,
  checkoutUrl: null,
  lineas: [],
  bloqueo: null,
  simulado: false,
  modo: "checkout",
  ivaEstimado: { monto: 0, moneda: "MXN" },
  totalEstimado: { monto: 0, moneda: "MXN" },
  ahorro: { monto: 0, moneda: "MXN" },
  subtotalLista: { monto: 0, moneda: "MXN" },
  subtotalConIva: { monto: 0, moneda: "MXN" },
  ahorroConIva: { monto: 0, moneda: "MXN" },
  tipoCambio: null,
};

/** "$193,603.20 MXN" — se conserva el formato exacto que ya usaba cart.js. */
export function formatearDinero({ monto, moneda }: Dinero): string {
  // `currencyDisplay` de Intl pintaría "USD 6,163.52"; el diseño v2 pide el
  // símbolo delante y el código detrás, así que el código se añade a mano.
  const numero = new Intl.NumberFormat("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(monto);
  return `$${numero} ${moneda}`;
}
