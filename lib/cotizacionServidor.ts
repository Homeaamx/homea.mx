// cotizacionServidor.ts — cada pre-cotización enviada es un PEDIDO BORRADOR de
// Shopify (Carla, 2026-10-12).
//
// Por qué un borrador: el vendedor la encuentra en Shopify (Pedidos → Borradores)
// con los datos del cliente y las piezas a precio congelado; desde ahí ajusta
// descuento/envío, manda liga de pago o la convierte en pedido. Los borradores no
// cuestan nada en el plan Basic.
//
// Las reglas de compra (lib/reglas, "solo cotizar", monto alto) se respetan: el
// borrador tiene liga de pago (`invoiceUrl`), pero el sitio NUNCA la pide ni la
// muestra. Solo el vendedor puede mandarla desde el admin.
//
// El documento que vio el cliente se guarda tal cual en el metafield
// `homea.cotizacion` (JSON) del borrador, y su liga pública es /c/<ref>: el id del
// borrador en base 36 + una firma HMAC, para que no se puedan adivinar las demás.
// Nada personal viaja en la URL.

import { ATRIBUTO_TONO, tonoDe } from "@/lib/coloresMarca";
import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

import { productoPorSku } from "@/lib/catalogo";
import { DATOS_VACIOS, nombreCompleto, type DatosCliente, type PartidaCotizacion, type PartidaRef } from "@/lib/cotizacion";
import { origenPublico } from "@/lib/origen";
import { adminFetch } from "@/lib/shopify/admin";
import { productoVivoPorSku } from "@/lib/shopify/catalogoVivo";
import { lineaSpec, nombreYSerie } from "@/lib/shopify/htmlCatalogo";

const c2 = (n: number) => Math.round(n * 100) / 100;

/** Partida + variante de Shopify (sin variante = pieza fuera de Shopify, precio por confirmar). */
export type PartidaArmada = PartidaCotizacion & { variantId: string | null };

/** Una partida en la moneda original y sin IVA, con los precios vivos de Shopify. */
export async function armarPartida(sku: string, cantidad: number, codigoTono?: string): Promise<PartidaArmada | null> {
  const vivo = await productoVivoPorSku(sku);
  // El tono solo vale en la variante Standard Color de una pieza con colores.
  const tono = vivo?.color && /^standard/i.test(vivo.color) ? tonoDe(codigoTono)?.nombre : undefined;
  if (vivo) {
    const { nombre, serie } = nombreYSerie(vivo.titulo);
    const factor = vivo.mxnLista ? vivo.mxn / vivo.mxnLista : 1;
    const usd = vivo.usdLista;
    const lista = usd !== null ? usd : (vivo.mxnLista ?? vivo.mxn);
    const unitario = usd !== null ? c2(usd * factor) : vivo.mxn;
    return {
      sku: vivo.sku,
      cantidad,
      marca: vivo.marca,
      nombre,
      serie,
      descripcion: [...lineaSpec(vivo).filter((s) => s !== vivo.sku), ...(tono ? [tono] : [])].join(" · "),
      ...(tono ? { tono } : {}),
      imagen: vivo.imagenes[0]?.url ?? null,
      ficha: `/producto/${vivo.slug}`,
      moneda: usd !== null ? "USD" : "MXN",
      lista,
      descuento: c2(lista - unitario),
      enStock: vivo.enStock,
      variantId: vivo.variantId,
    };
  }
  const indexado = productoPorSku(sku);
  if (!indexado) return null;
  return {
    sku: indexado.sku,
    cantidad,
    marca: indexado.marca,
    nombre: indexado.nombre,
    serie: indexado.serie,
    descripcion: "",
    imagen: indexado.imagen,
    ficha: indexado.ficha,
    moneda: indexado.moneda,
    lista: indexado.precio,
    descuento: 0,
    enStock: false,
    preliminar: true,
    variantId: null,
  };
}

/* ---------- Liga pública /c/<ref> ---------------------------------------- */

const PREFIJO_GID = "gid://shopify/DraftOrder/";

function firma(id36: string): string {
  const secreto = process.env.SHOPIFY_ADMIN_CLIENT_SECRET ?? "";
  return createHmac("sha256", `precotizacion:${secreto}`).update(id36).digest("hex").slice(0, 10);
}

/** gid del borrador → "k3f9x2q1m-1a2b3c4d5e". */
export function refDe(gid: string): string {
  const id36 = BigInt(gid.replace(PREFIJO_GID, "")).toString(36);
  return `${id36}-${firma(id36)}`;
}

/** "k3f9x2q1m-1a2b3c4d5e" → gid del borrador, solo si la firma es nuestra. */
export function gidDe(ref: string): string | null {
  const m = /^([0-9a-z]{4,14})-([0-9a-f]{10})$/.exec(ref.trim().toLowerCase());
  if (!m || !process.env.SHOPIFY_ADMIN_CLIENT_SECRET) return null;
  const esperada = Buffer.from(firma(m[1]));
  const recibida = Buffer.from(m[2]);
  if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) return null;
  let numero = 0n;
  for (const ch of m[1]) numero = numero * 36n + BigInt(Number.parseInt(ch, 36));
  return `${PREFIJO_GID}${numero}`;
}

/**
 * El folio del documento ES el número del borrador, tal como sale en Shopify
 * (Pedidos → Borradores): "#D12" (Carla, 2026-12-08; antes "HW-D12", que obligaba
 * al vendedor a traducirlo para encontrarlo).
 */
export const folioDeBorrador = (nombre: string) => `#${nombre.replace(/^#/, "")}`;

/* ---------- Borrador ------------------------------------------------------ */

/** Lo que se guarda en el metafield: el documento exactamente como lo vio el cliente. */
export interface DocumentoGuardado {
  v: 1;
  fechaIso: string;
  datos: DatosCliente;
  partidas: PartidaCotizacion[];
}

export interface PreCotizacionCreada {
  ref: string;
  folio: string;
  fechaIso: string;
  partidas: PartidaCotizacion[];
}

type UserError = { field: string[] | null; message: string };
type Borrador = { id: string; name: string; createdAt: string };

const CREAR = /* GraphQL */ `
  mutation crearPreCotizacion($input: DraftOrderInput!) {
    draftOrderCreate(input: $input) {
      draftOrder { id name createdAt }
      userErrors { field message }
    }
  }
`;

const ACTUALIZAR = /* GraphQL */ `
  mutation actualizarPreCotizacion($id: ID!, $input: DraftOrderInput!) {
    draftOrderUpdate(id: $id, input: $input) {
      draftOrder { id name createdAt }
      userErrors { field message }
    }
  }
`;

const LEER = /* GraphQL */ `
  query leerPreCotizacion($id: ID!) {
    draftOrder(id: $id) {
      id
      name
      createdAt
      status
      tags
      updatedAt
      note2
      metafield(namespace: "homea", key: "cotizacion") { value }
      subtotalPriceSet { shopMoney { amount } }
      totalTaxSet { shopMoney { amount } }
      totalPriceSet { shopMoney { amount } }
      shippingLine { title originalPriceSet { shopMoney { amount } } discountedPriceSet { shopMoney { amount } } }
      lineItems(first: 100) {
        nodes {
          sku
          title
          quantity
          variant { id }
          originalUnitPriceSet { shopMoney { amount } }
          discountedTotalSet { shopMoney { amount } }
          image { url }
        }
      }
    }
  }
`;

const NOTA = /* GraphQL */ `
  mutation notaPreCotizacion($id: ID!, $input: DraftOrderInput!) {
    draftOrderUpdate(id: $id, input: $input) {
      draftOrder { id }
      userErrors { field message }
    }
  }
`;

const CORREO = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const n2 = (x: number) =>
  new Intl.NumberFormat("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(x);

/** Etiquetas del borrador: toda pre-cotización web, y además el pedido con flete por cotizar (Flow avisa con ella). */
export const ETIQUETA_PRECOTIZACION = "pre-cotizacion-web";
export const ETIQUETA_PEDIDO_FLETE = "pedido-flete-por-cotizar";
/**
 * Cotización final (Carla, 2026-12-08): el vendedor ajusta el borrador en Shopify
 * (precios, descuentos, flete), le pone esta etiqueta y la misma liga /c/<ref>
 * deja de ser la pre-cotización congelada: lee el borrador VIVO, se titula
 * "Cotización" y lleva los datos bancarios para pagar por transferencia (sin
 * comisión de Shopify; el vendedor luego lo marca como pagado).
 */
export const ETIQUETA_COTIZACION_FINAL = "cotizacion-final";
/**
 * Cotización en revisión (Carla, 2026-12-09): mientras se negocia, el vendedor
 * modifica el borrador y se lo manda al cliente las veces que haga falta. Con esta
 * etiqueta la liga /c/<ref> también lee el borrador VIVO (se titula "Cotización",
 * con la fecha del último cambio), pero SIN datos bancarios: esos solo salen con
 * `cotizacion-final`, cuando ya quedó. Si el borrador trae las dos, manda la final.
 */
export const ETIQUETA_COTIZACION_REVISION = "cotizacion-revision";

function entradaBorrador(partidas: PartidaArmada[], datos: DatosCliente, fechaIso: string, pedido = false) {
  const documento: DocumentoGuardado = {
    v: 1,
    fechaIso,
    datos,
    partidas: partidas.map(({ variantId: _v, ...p }) => p),
  };
  const contacto = [
    nombreCompleto(datos),
    `Tel. ${datos.telefono}`,
    [datos.ciudad, datos.cp].filter(Boolean).join(" "),
    datos.correo,
  ].filter(Boolean);
  return {
    // El vendedor lo ve en el admin tal cual; el teléfono no va en `phone` porque
    // Shopify rechaza los que no estén en formato internacional.
    note: [
      pedido
        ? "PEDIDO desde homea.mx: el cliente quiere comprar. Cotizar el flete, agregarlo al borrador y enviarle la factura (liga de pago)."
        : "Pre-cotización enviada desde homea.mx.",
      contacto.join(" · "),
      datos.proyecto ? `Proyecto: ${datos.proyecto}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
    tags: pedido ? [ETIQUETA_PRECOTIZACION, ETIQUETA_PEDIDO_FLETE] : [ETIQUETA_PRECOTIZACION],
    ...(CORREO.test(datos.correo) ? { email: datos.correo } : {}),
    visibleToCustomer: false,
    customAttributes: [
      { key: "Nombre", value: datos.nombre },
      { key: "Apellido", value: datos.apellido },
      { key: "Teléfono", value: datos.telefono },
      { key: "Ciudad", value: datos.ciudad },
      { key: "CP", value: datos.cp },
      { key: "Correo", value: datos.correo },
      { key: "Proyecto", value: datos.proyecto },
    ].filter((a) => a.value),
    lineItems: partidas.map((p) => {
      const atributos = [
        { key: "Precio de lista sin IVA", value: `${n2(p.lista)} ${p.moneda}` },
        ...(p.descuento > 0 ? [{ key: "Descuento por pieza", value: `${n2(p.descuento)} ${p.moneda}` }] : []),
        { key: "Disponibilidad", value: p.enStock ? "En stock" : "Bajo pedido" },
        ...(p.tono ? [{ key: ATRIBUTO_TONO, value: p.tono }] : []),
      ];
      return p.variantId
        ? { variantId: p.variantId, quantity: p.cantidad, customAttributes: atributos }
        : {
            // Pieza fuera de Shopify: línea libre en $0 para que el vendedor ponga el precio.
            title: `${p.marca} · ${p.nombre} (${p.sku}) · precio por confirmar`,
            sku: p.sku,
            quantity: p.cantidad,
            originalUnitPriceWithCurrency: { amount: "0", currencyCode: "MXN" },
            customAttributes: atributos,
          };
    }),
    metafields: [{ namespace: "homea", key: "cotizacion", type: "json", value: JSON.stringify(documento) }],
  };
}

/**
 * Crea el borrador (o actualiza el que ya mandó este mismo cliente si cambió algo
 * en el modal, para no dejar borradores duplicados). `null` si Shopify no responde:
 * quien llama cae a la liga sin guardar (/cotizacion?p=…) y el cliente no se atora.
 */
export async function guardarPreCotizacion(
  refs: PartidaRef[],
  datos: DatosCliente,
  refAnterior?: string,
  pedido = false,
): Promise<PreCotizacionCreada | null> {
  const partidas = (await Promise.all(refs.map((r) => armarPartida(r.sku, r.cantidad, r.tono)))).filter(
    (x): x is PartidaArmada => x !== null,
  );
  if (!partidas.length) return null;

  const fechaIso = new Date().toISOString();
  const input = entradaBorrador(partidas, datos, fechaIso, pedido);
  const anterior = refAnterior ? gidDe(refAnterior) : null;

  let borrador: Borrador | null = null;
  if (anterior) {
    const r = await adminFetch<{ draftOrderUpdate: { draftOrder: Borrador | null; userErrors: UserError[] } }>(
      ACTUALIZAR,
      { id: anterior, input },
      10000,
    );
    borrador = r?.draftOrderUpdate.draftOrder ?? null;
  }
  if (!borrador) {
    const r = await adminFetch<{ draftOrderCreate: { draftOrder: Borrador | null; userErrors: UserError[] } }>(
      CREAR,
      { input },
      10000,
    );
    if (r?.draftOrderCreate.userErrors.length) {
      console.warn("[pre-cotizacion] Shopify rechazó el borrador:", r.draftOrderCreate.userErrors.map((e) => e.message).join(" · "));
    }
    borrador = r?.draftOrderCreate.draftOrder ?? null;
  }
  if (!borrador) return null;

  const ref = refDe(borrador.id);
  // La liga del documento queda en la nota del borrador: es la que el vendedor
  // abre para descargar la cotización final. Va en una segunda llamada porque la
  // liga depende del id, que no existe hasta crear el borrador (y al actualizarlo
  // la nota se reescribe).
  const liga = `${await origenPublico()}/c/${ref}`;
  await adminFetch(NOTA, { id: borrador.id, input: { note: notaConLiga(input.note, liga, partidas) } }, 8000);

  return {
    ref,
    folio: folioDeBorrador(borrador.name),
    fechaIso,
    partidas: partidas.map(({ variantId: _v, ...p }) => p),
  };
}

/**
 * Lo que el vendedor dejó en el borrador, en pesos y sin IVA, para la cotización
 * final. El flete viene como la última partida (`servicio`), ya sumado al subtotal.
 */
export interface CotizacionFinal {
  partidas: PartidaCotizacion[];
  subtotal: number;
  ahorro: number;
  iva: number;
  total: number;
}

/**
 * Nota del borrador: lo del cliente, la liga del documento y un renglón
 * "Entrega <modelo>:" por pieza para que el vendedor escriba el tiempo de entrega
 * (cada marca y bodega tarda distinto). Lo que escriba ahí sale en la cotización
 * final debajo de la pieza; "Entrega: …" sin modelo vale para todas.
 */
function notaConLiga(nota: string, liga: string, partidas: PartidaCotizacion[]): string {
  return [
    nota,
    // La liga sola en su renglón, con aire arriba y abajo, para copiarla y pegarla
    // en WhatsApp sin arrastrar texto (Carla, 2026-12-09).
    "",
    "Liga para el cliente (copiar y pegar):",
    "",
    liga,
    "",
    "Tiempos de entrega para la cotización final (escribe después de los dos puntos):",
    ...partidas.map((p) => `Entrega ${p.sku}: `),
  ].join("\n");
}

/** "Entrega HM8020NN1: 3 semanas" → { HM8020NN1: "3 semanas" }; "Entrega: …" → clave "*". */
export function entregasDeNota(nota: string | null | undefined): Record<string, string> {
  const fuera: Record<string, string> = {};
  for (const linea of (nota ?? "").split(/\r?\n/)) {
    const m = /^\s*entrega(?:\s+(\S[^:]*?))?\s*:\s*(.*?)\s*$/i.exec(linea);
    if (!m || !m[2]) continue;
    fuera[m[1] ? m[1].trim().toUpperCase() : "*"] = m[2];
  }
  return fuera;
}

/** Artículo personalizado del vendedor que es flete ("Flete a Monterrey"): va al renglón de flete, no a las partidas. */
const esFlete = (l: { title: string; variant: { id: string } | null }) => !l.variant && /^\s*flete\b/i.test(l.title);

type Monto = { shopMoney: { amount: string } };
type BorradorLeido = {
  id: string;
  name: string;
  tags: string[];
  updatedAt: string;
  note2: string | null;
  metafield: { value: string } | null;
  subtotalPriceSet: Monto;
  totalTaxSet: Monto;
  totalPriceSet: Monto;
  shippingLine: { title: string; originalPriceSet: Monto; discountedPriceSet: Monto } | null;
  lineItems: {
    nodes: {
      sku: string | null;
      title: string;
      quantity: number;
      variant: { id: string } | null;
      originalUnitPriceSet: Monto;
      discountedTotalSet: Monto;
      image: { url: string } | null;
    }[];
  };
};

const monto = (m: Monto | null | undefined) => Number.parseFloat(m?.shopMoney.amount ?? "0") || 0;

/**
 * Partidas del borrador vivo. Precio de lista en pesos: el precio del borrador
 * más el descuento web que traía la pre-cotización (misma proporción), para que
 * el cliente siga viendo su ahorro; lo que el vendedor descuente en Shopify se
 * suma al descuento. Las piezas que el vendedor agregó salen con su título.
 */
function partidasFinales(b: BorradorLeido, guardadas: PartidaCotizacion[]): PartidaCotizacion[] {
  const entregas = entregasDeNota(b.note2);
  return b.lineItems.nodes
    .filter((l) => l.quantity > 0 && !esFlete(l))
    .map((l) => {
      const previa = guardadas.find((p) => l.sku && p.sku.toUpperCase() === l.sku.toUpperCase());
      const precio = monto(l.originalUnitPriceSet);
      const proporcion = previa && previa.lista > 0 ? previa.descuento / previa.lista : 0;
      const lista = proporcion > 0 && proporcion < 1 ? c2(precio / (1 - proporcion)) : precio;
      const unitario = c2(monto(l.discountedTotalSet) / l.quantity);
      const base: PartidaCotizacion = previa
        ? { ...previa, preliminar: undefined }
        : {
            sku: l.sku || "—",
            cantidad: l.quantity,
            marca: "",
            nombre: l.title,
            serie: null,
            descripcion: "",
            imagen: l.image?.url ?? null,
            ficha: null,
            moneda: "MXN",
            lista: 0,
            descuento: 0,
            enStock: false,
          };
      const entrega = (l.sku && entregas[l.sku.trim().toUpperCase()]) || entregas["*"];
      return {
        ...base,
        cantidad: l.quantity,
        moneda: "MXN",
        lista,
        descuento: c2(Math.max(0, lista - unitario)),
        ...(entrega ? { entrega } : {}),
      };
    });
}

function cotizacionFinal(b: BorradorLeido, guardadas: PartidaCotizacion[]): CotizacionFinal {
  const productos = partidasFinales(b, guardadas);
  const subtotalProductos = c2(productos.reduce((s, p) => s + p.lista * p.cantidad, 0));
  // El flete puede venir como envío del borrador ("Agregar envío o entrega") o como
  // artículo personalizado "Flete a …" (este sí lleva IVA: la tienda no cobra
  // impuesto sobre el envío). Se suman en un solo renglón.
  const articulos = b.lineItems.nodes.filter(esFlete);
  const fleteArticulos = c2(articulos.reduce((s, l) => s + monto(l.discountedTotalSet), 0));
  const fleteEnvio = b.shippingLine ? monto(b.shippingLine.discountedPriceSet ?? b.shippingLine.originalPriceSet) : 0;
  const titulo = articulos[0]?.title.trim() || b.shippingLine?.title || "Flete";
  // El flete es un renglón más de la tabla (Carla, 2026-12-09): así el subtotal ya
  // lo trae y Subtotal − Ahorro + IVA = Total se lee sin un renglón aparte.
  const flete: PartidaCotizacion | null =
    articulos.length || b.shippingLine
      ? {
          sku: "FLETE",
          cantidad: 1,
          marca: "",
          nombre: titulo.charAt(0).toUpperCase() + titulo.slice(1),
          serie: null,
          descripcion: "Envío a domicilio",
          imagen: null,
          ficha: null,
          moneda: "MXN",
          lista: c2(fleteArticulos + fleteEnvio),
          descuento: 0,
          enStock: false,
          servicio: true,
        }
      : null;
  return {
    partidas: flete ? [...productos, flete] : productos,
    subtotal: c2(subtotalProductos + (flete?.lista ?? 0)),
    // subtotalPrice de Shopify ya trae descuentos por pieza y del pedido (y el flete si es artículo).
    ahorro: c2(subtotalProductos - (monto(b.subtotalPriceSet) - fleteArticulos)),
    iva: monto(b.totalTaxSet),
    total: monto(b.totalPriceSet),
  };
}

/**
 * El documento de /c/<ref>, o null si la liga no es válida o el borrador ya no
 * existe. Con la etiqueta `cotizacion-final` o `cotizacion-revision` trae además
 * `final`: el borrador vivo, tal como lo dejó el vendedor, y la fecha de su último
 * cambio. `enRevision` = vivo pero todavía sin datos para pagar.
 */
export async function leerPreCotizacion(
  ref: string,
): Promise<(DocumentoGuardado & { folio: string; final: CotizacionFinal | null; enRevision: boolean }) | null> {
  const gid = gidDe(ref);
  if (!gid) return null;
  const r = await adminFetch<{ draftOrder: BorradorLeido | null }>(LEER, { id: gid }, 8000);
  const b = r?.draftOrder;
  const valor = b?.metafield?.value;
  if (!b || !valor) return null;
  try {
    const doc = JSON.parse(valor) as DocumentoGuardado;
    if (doc.v !== 1 || !Array.isArray(doc.partidas)) return null;
    const esFinal = b.tags.includes(ETIQUETA_COTIZACION_FINAL);
    const enRevision = !esFinal && b.tags.includes(ETIQUETA_COTIZACION_REVISION);
    const final = esFinal || enRevision ? cotizacionFinal(b, doc.partidas) : null;
    return {
      ...doc,
      fechaIso: final ? b.updatedAt : doc.fechaIso,
      // Las guardadas antes del 2026-12-08 no traen apellido.
      datos: { ...DATOS_VACIOS, ...doc.datos },
      folio: folioDeBorrador(b.name),
      final,
      enRevision,
    };
  } catch {
    return null;
  }
}
