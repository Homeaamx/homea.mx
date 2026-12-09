import "server-only";

// cotizacionLiga.ts — la liga del cliente para CUALQUIER borrador (Carla, 2026-12-09).
//
// El vendedor trabaja solo en Shopify: crea el borrador a mano (o lo duplica) y le
// pone la etiqueta `cotizacion-revision` o `cotizacion-final`. Shopify avisa al
// sitio (webhook draft_orders/create y /update → /api/shopify/borradores) y aquí:
//
//   1. Si el borrador no trae documento guardado (`homea.cotizacion`), o trae el de
//      otro borrador (Duplicar copia la nota con la liga del original), se arma
//      uno con el cliente y las piezas del propio borrador.
//   2. En Notas queda "Liga para el cliente (copiar y pegar):" con SU liga sola en
//      su renglón, y un renglón "Entrega <modelo>:" por pieza que aún no lo tenga.
//
// Nada de esto pasa por el navegador: no hay medidores de anuncios de por medio.
// Al escribir la nota Shopify vuelve a avisar (draft_orders/update); esa segunda
// vez ya está todo y no se toca nada, así que no hay bucle.

import { DATOS_VACIOS, type DatosCliente, type PartidaCotizacion } from "@/lib/cotizacion";
import {
  armarPartida,
  ETIQUETA_COTIZACION_FINAL,
  ETIQUETA_COTIZACION_REVISION,
  refDe,
  type DocumentoGuardado,
} from "@/lib/cotizacionServidor";
import { adminFetch } from "@/lib/shopify/admin";

const LEER = /* GraphQL */ `
  query borradorParaLiga($id: ID!) {
    draftOrder(id: $id) {
      id
      name
      status
      tags
      note2
      email
      phone
      metafield(namespace: "homea", key: "cotizacion") { value }
      customer { firstName lastName email phone defaultAddress { city zip phone } }
      shippingAddress { firstName lastName city zip phone }
      billingAddress { firstName lastName city zip phone }
      lineItems(first: 100) {
        nodes { sku title quantity variant { id } image { url } }
      }
    }
  }
`;

const ESCRIBIR = /* GraphQL */ `
  mutation ligaBorrador($id: ID!, $input: DraftOrderInput!) {
    draftOrderUpdate(id: $id, input: $input) {
      draftOrder { id }
      userErrors { field message }
    }
  }
`;

type Direccion = { firstName?: string | null; lastName?: string | null; city?: string | null; zip?: string | null; phone?: string | null } | null;
type BorradorLiga = {
  id: string;
  name: string;
  status: string;
  tags: string[];
  note2: string | null;
  email: string | null;
  phone: string | null;
  metafield: { value: string } | null;
  customer: { firstName: string | null; lastName: string | null; email: string | null; phone: string | null; defaultAddress: Direccion } | null;
  shippingAddress: Direccion;
  billingAddress: Direccion;
  lineItems: { nodes: { sku: string | null; title: string; quantity: number; variant: { id: string } | null; image: { url: string } | null }[] };
};

export const TITULO_LIGA = "Liga para el cliente (copiar y pegar):";
const TITULO_ENTREGAS = "Tiempos de entrega para la cotización final (escribe después de los dos puntos):";
const esFlete = (l: { title: string; variant: { id: string } | null }) => !l.variant && /^\s*flete\b/i.test(l.title);

/** Liga ya escrita en la nota (la de este borrador o la de otro, si se duplicó). */
const LIGA_EN_NOTA = /https?:\/\/\S+\/c\/([0-9a-z]{4,14}-[0-9a-f]{10})/i;

/**
 * Origen público de las ligas. En Vercel, el dominio de producción del proyecto
 * (hoy homeawebsite.vercel.app; www.homea.mx cuando se cambie el dominio), para que
 * la liga sirva aunque el aviso llegue a un preview. Fuera de Vercel, el que se pase.
 */
export function origenLigas(respaldo: string): string {
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return prod ? `https://${prod}` : respaldo;
}

function datosDe(b: BorradorLiga): DatosCliente {
  const c = b.customer;
  const dir = b.shippingAddress ?? b.billingAddress ?? c?.defaultAddress ?? null;
  return {
    ...DATOS_VACIOS,
    nombre: (c?.firstName ?? dir?.firstName ?? "").trim(),
    apellido: (c?.lastName ?? dir?.lastName ?? "").trim(),
    telefono: (c?.phone ?? b.phone ?? dir?.phone ?? "").trim(),
    ciudad: (dir?.city ?? "").trim(),
    cp: (dir?.zip ?? "").trim(),
    correo: (c?.email ?? b.email ?? "").trim(),
  };
}

/** Piezas del borrador como las vería el cliente en el sitio (precio de lista y descuento web). */
async function partidasDe(b: BorradorLiga): Promise<PartidaCotizacion[]> {
  const lineas = b.lineItems.nodes.filter((l) => l.quantity > 0 && !esFlete(l));
  return Promise.all(
    lineas.map(async (l) => {
      const armada = l.sku && l.variant ? await armarPartida(l.sku, l.quantity) : null;
      if (armada) {
        const { variantId: _v, ...p } = armada;
        return p;
      }
      // Artículo personalizado o pieza que no está en el sitio: la cotización la
      // toma tal cual del borrador (título y precio del vendedor).
      return {
        sku: l.sku || "—",
        cantidad: l.quantity,
        marca: "",
        nombre: l.title,
        serie: null,
        descripcion: "",
        imagen: l.image?.url ?? null,
        ficha: null,
        moneda: "MXN" as const,
        lista: 0,
        descuento: 0,
        enStock: false,
      };
    }),
  );
}

/** La nota sin el bloque de la liga (propio o copiado de otro borrador) ni la vieja "Documento: …". */
function notaSinLiga(nota: string): string {
  return nota
    .split(/\r?\n/)
    .filter((l) => {
      const t = l.trim();
      return t !== TITULO_LIGA && !LIGA_EN_NOTA.test(t) && !/^documento:/i.test(t);
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Modelos que ya tienen su renglón "Entrega <modelo>:" (aunque esté vacío). */
function modelosConEntrega(nota: string): Set<string> {
  const fuera = new Set<string>();
  for (const l of nota.split(/\r?\n/)) {
    const m = /^\s*entrega\s+(\S[^:]*?)\s*:/i.exec(l);
    if (m) fuera.add(m[1].trim().toUpperCase());
  }
  return fuera;
}

/**
 * La nota con el bloque de la liga antes de los tiempos de entrega (mismo orden
 * que las pre-cotizaciones del sitio) y un renglón de entrega por cada pieza que
 * no lo tenga todavía. Lo que el vendedor escribió se queda.
 */
function notaConLiga(nota: string, liga: string, skus: string[]): string {
  const base = notaSinLiga(nota);
  const tienen = modelosConEntrega(base);
  const faltan = [...new Set(skus.map((s) => s.trim()))].filter((s) => !tienen.has(s.toUpperCase())).map((s) => `Entrega ${s}: `);
  const bloque = [TITULO_LIGA, "", liga, ""];
  const lineas = base ? base.split("\n") : [];
  const k = lineas.findIndex((l) => l.trim() === TITULO_ENTREGAS);
  if (k >= 0) {
    lineas.splice(k, 0, ...(k > 0 && lineas[k - 1].trim() ? [""] : []), ...bloque);
    return [...lineas, ...faltan].join("\n").trim();
  }
  return [...lineas, ...(lineas.length ? [""] : []), ...bloque, ...(faltan.length ? [TITULO_ENTREGAS, ...faltan] : [])].join("\n").trim();
}

export type ResultadoLiga = "sin-etiqueta" | "ya-estaba" | "ligado" | "no-encontrado" | "error";

/**
 * Le pone su liga (y su documento, si no tiene) a un borrador con etiqueta de
 * cotización. `origen` = sitio donde vive /c/<ref> (ver origenLigas).
 */
export async function ligarBorrador(gid: string, origen: string): Promise<ResultadoLiga> {
  const r = await adminFetch<{ draftOrder: BorradorLiga | null }>(LEER, { id: gid }, 8000);
  const b = r?.draftOrder;
  if (!b) return "no-encontrado";
  if (b.status !== "OPEN") return "sin-etiqueta";
  if (!b.tags.includes(ETIQUETA_COTIZACION_REVISION) && !b.tags.includes(ETIQUETA_COTIZACION_FINAL)) return "sin-etiqueta";

  const ref = refDe(b.id);
  const liga = `${origen}/c/${ref}`;
  const nota = b.note2 ?? "";
  const ajena = (LIGA_EN_NOTA.exec(nota)?.[1] ?? ref).toLowerCase() !== ref;
  // Documento válido: existe y no es el que se copió de otro borrador al duplicar.
  let documento: DocumentoGuardado | null = null;
  try {
    const d = b.metafield ? (JSON.parse(b.metafield.value) as DocumentoGuardado) : null;
    if (d && d.v === 1 && Array.isArray(d.partidas) && !ajena) documento = d;
  } catch {
    documento = null;
  }
  // Ya tiene su documento y su liga: no se toca (así la escritura de abajo, que
  // dispara otro aviso de Shopify, no se repite).
  if (documento && nota.includes(liga)) return "ya-estaba";
  const skus = b.lineItems.nodes.filter((l) => l.sku && l.quantity > 0 && !esFlete(l)).map((l) => l.sku as string);
  const notaNueva = notaConLiga(nota, liga, skus);

  const input: Record<string, unknown> = { note: notaNueva };
  if (!documento) {
    const nuevo: DocumentoGuardado = { v: 1, fechaIso: new Date().toISOString(), datos: datosDe(b), partidas: await partidasDe(b) };
    input.metafields = [{ namespace: "homea", key: "cotizacion", type: "json", value: JSON.stringify(nuevo) }];
  }
  const w = await adminFetch<{ draftOrderUpdate: { draftOrder: { id: string } | null; userErrors: { message: string }[] } }>(
    ESCRIBIR,
    { id: b.id, input },
    10000,
  );
  if (!w?.draftOrderUpdate.draftOrder) {
    console.error(`[borradores] ${b.name}: Shopify no guardó la liga`, w?.draftOrderUpdate.userErrors.map((e) => e.message).join(" · ") ?? "");
    return "error";
  }
  console.log(`[borradores] ${b.name}: liga ${documento ? "" : "y documento "}escritos`);
  return "ligado";
}
