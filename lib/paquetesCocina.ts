/**
 * Paquetes de cocina de /herramientas#paquetes (Carla, 2026-11-30).
 *
 * Los 20 paquetes viven en data/paquetes-cocina.json (marca, gama y piezas con el
 * modelo original y el SKU con que se liga a Shopify). Aquí cada pieza se trae
 * EN VIVO de Shopify: foto, nombre, precio con IVA y ficha (/producto/<slug>). El
 * presupuesto de cada marca es la suma de sus piezas publicadas; las que ya no
 * están en la tienda se ven "por confirmar" y no suman. Todo el paquete se puede
 * agregar a Mi proyecto de un clic (.cart-add-all de CarritoProvider).
 */
import "server-only";

import { existsSync } from "node:fs";
import { join } from "node:path";

import marcasJson from "@/data/marcas.json";
import datos from "@/data/paquetes-cocina.json";
import { IMAGEN_RESPALDO } from "@/lib/imagenRespaldo";
import type { TipoCambio } from "@/lib/tipoCambio";
import { whatsappHref } from "@/lib/whatsapp";
import { esc, esImagenTecnica, gasAttr, incluyeAttr, nombreYSerie } from "./shopify/htmlCatalogo";
import { precioPublico, productoVivoPorSku, type PrecioPublico, type ProductoVivo } from "./shopify/catalogoVivo";

interface ModeloJson {
  modelo: string | null;
  sku: string | null;
}
interface PiezaJson {
  descripcion: string;
  grupo: string;
  modelos: ModeloJson[];
}
interface LogoJson {
  src: string;
  ancho: number;
  alto: number;
  altoCss: number;
  placa: boolean;
  alt: string;
}
interface PaqueteJson {
  slug: string;
  nombre: string;
  gama: string;
  gamaTexto: string;
  logos: LogoJson[];
  nota: string | null;
  piezas: PiezaJson[];
}

/** Una partida del paquete: una pieza de Shopify (o el modelo que ya no está). */
interface Partida {
  grupo: string;
  descripcion: string;
  modelo: string | null;
  producto: ProductoVivo | null;
  precio: PrecioPublico | null;
}

interface PaqueteVivo {
  json: PaqueteJson;
  partidas: Partida[];
  moneda: "MXN" | "USD";
  /** Suma de las piezas publicadas, CON IVA, en la moneda del paquete. */
  total: number;
  /** El mismo total en pesos (para ordenar y para la barra). */
  totalMxn: number;
  faltan: number;
}

const PAQUETES = (datos as { paquetes: PaqueteJson[] }).paquetes;

const dinero = (n: number) => new Intl.NumberFormat("es-MX", { maximumFractionDigits: 0 }).format(Math.round(n));
const dineroCentavos = (n: number) =>
  new Intl.NumberFormat("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const cdn = (url: string, ancho: number) => `${url}${url.includes("?") ? "&" : "?"}width=${ancho}`;
const dos = (n: number) => String(n).padStart(2, "0");

/** Corre las búsquedas de a pocas para no saturar la Storefront API. */
async function enTandas<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]);
      }
    }),
  );
  return out;
}

async function paquetesVivos(tc: TipoCambio): Promise<PaqueteVivo[]> {
  const skus = [...new Set(PAQUETES.flatMap((p) => p.piezas.flatMap((x) => x.modelos.map((m) => m.sku)).filter(Boolean)))] as string[];
  const encontrados = await enTandas(skus, 8, (s) => productoVivoPorSku(s).catch(() => null));
  const porSku = new Map(skus.map((s, i) => [s, encontrados[i]]));

  return PAQUETES.map((json) => {
    const partidas: Partida[] = json.piezas.flatMap((pieza) =>
      pieza.modelos.map((m) => {
        const producto = m.sku ? (porSku.get(m.sku) ?? null) : null;
        const precio = producto ? precioPublico(producto, tc) : null;
        return {
          grupo: pieza.grupo,
          descripcion: pieza.descripcion,
          modelo: m.modelo,
          producto,
          precio: precio && precio.venta > 0 ? precio : null,
        };
      }),
    );
    const conPrecio = partidas.filter((p) => p.precio);
    // Si alguna pieza cotiza en dólares, el paquete se presenta en dólares (Carla,
    // 2026-11-30: Bosch salía en pesos porque su refrigerador sustituto es Frigidaire,
    // en MXN): las piezas en pesos se pasan a dólares al tipo de cambio del día.
    const moneda: "MXN" | "USD" = conPrecio.some((p) => p.precio!.moneda === "USD") ? "USD" : "MXN";
    const total = conPrecio.reduce((s, p) => {
      const pr = p.precio!;
      if (moneda === "MXN") return s + pr.venta;
      return s + (pr.moneda === "USD" ? pr.venta : pr.venta / tc.valor);
    }, 0);
    const totalMxn = moneda === "USD" ? total * tc.valor : total;
    return { json, partidas, moneda, total, totalMxn, faltan: partidas.length - conPrecio.length };
  });
}

/* ---------- HTML ---------------------------------------------------------- */

/**
 * Logo a color y sin fondo (el de las fichas: public/assets/logos/ficha/<slug>.webp)
 * porque el panel es claro; los de logos/paquetes/ eran blancos para la banda oscura.
 * Si la marca no lo tiene (Miele) va el de logos/color/ y, al final, el original.
 */
function logoClaro(l: LogoJson): { src: string; ancho: number; alto: number } {
  const slug = l.alt.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-");
  for (const ruta of [`/assets/logos/ficha/${slug}.webp`, `/assets/logos/color/${slug}.webp`]) {
    if (existsSync(join(process.cwd(), "public", ruta))) return { src: ruta, ancho: 0, alto: 0 };
  }
  return { src: l.src, ancho: l.ancho, alto: l.alto };
}

function logosHtml(p: PaqueteJson): string {
  return p.logos
    .map((l, i) => {
      const c = logoClaro(l);
      const medidas = c.ancho ? `width="${c.ancho}" height="${c.alto}" ` : "";
      return `${i ? '<span class="lsep" aria-hidden="true"></span>' : ""}<img ${medidas}loading="lazy" decoding="async" class="pqc-logo" src="${esc(c.src)}" alt="${esc(l.alt)}">`;
    })
    .join("");
}

/** Descripción breve del quick view: el lead de Shopify o la primera frase o dos de la descripción. */
function breve(p: ProductoVivo): string {
  const base = (p.lead || p.descripcion || "").replace(/\s+/g, " ").trim();
  if (base.length <= 260) return base;
  const corte = base.slice(0, 260);
  const punto = corte.lastIndexOf(". ");
  return punto > 120 ? corte.slice(0, punto + 1) : `${corte.slice(0, corte.lastIndexOf(" "))}…`;
}

/**
 * Datos del quick view (Carla, 2026-11-30): al dar clic en un equipo del paquete se
 * abre una ventana con sus fotos completas y una descripción breve; "Ver producto
 * completo" lleva a la ficha. Lo pinta el JS de herramientas.html.
 */
function vistaRapida(p: ProductoVivo, pr: PrecioPublico, paquete: string) {
  const fotos = [...p.imagenes.filter((im) => !esImagenTecnica(im)), ...p.imagenes.filter((im) => esImagenTecnica(im))]
    .slice(0, 6)
    .map((im) => ({ src: cdn(im.url, 960), alt: im.alt || p.titulo }));
  const { nombre, serie } = nombreYSerie(p.titulo);
  return {
    href: `/producto/${p.slug}`,
    marca: p.marca,
    serie,
    nombre,
    sku: p.sku,
    precio: `$${dineroCentavos(pr.venta)}`,
    tachado: pr.tachado ? `$${dineroCentavos(pr.tachado)}` : "",
    moneda: pr.moneda,
    stock: p.enStock ? "En stock" : "Bajo pedido",
    desc: breve(p),
    fotos: fotos.length ? fotos : [{ src: IMAGEN_RESPALDO.url, alt: "" }],
    // Botón "Agregar a Mi proyecto" (CarritoProvider): variante + opciones de gas o
    // accesorios a elegir, como en la ficha.
    vid: p.variantId.split("/").pop() ?? "",
    extra: gasAttr(p) + incluyeAttr(p),
    wa: whatsappHref(`¡Hola HOMEA! Tengo una duda sobre ${nombre} (${p.sku}) del paquete de cocina ${paquete}.`),
  };
}

/**
 * Tarjeta compacta del equipo (Carla, 2026-11-30): solo foto y precio, para que el
 * paquete completo quepa en una vista; nombre, modelo y descripción van en el quick
 * view. El nombre queda en aria-label/title para lectores de pantalla y al pasar el cursor.
 */
function tarjetaPartida(pt: Partida, paquete: string): string {
  const p = pt.producto;
  if (!p || !pt.precio) {
    // Modelo que ya no está en la tienda (o sin precio): se ve, pero no suma.
    return `<div class="pqk-card is-falta" title="${esc(pt.descripcion)}">
        <div class="pqk-foto pqk-foto-vacia"><span>${esc(pt.descripcion)}</span></div>
        <p class="pqk-precio pqk-precio-falta">Por confirmar</p>
      </div>`;
  }
  const img = p.imagenes.find((im) => !esImagenTecnica(im)) ?? p.imagenes[0];
  const foto = img
    ? `<img src="${esc(cdn(img.url, 400))}" srcset="${esc(cdn(img.url, 240))} 240w, ${esc(cdn(img.url, 400))} 400w, ${esc(cdn(img.url, 600))} 600w" sizes="(max-width: 700px) 45vw, 200px" width="${img.ancho}" height="${img.alto}" loading="lazy" decoding="async" alt="${esc(img.alt || p.titulo)}">`
    : `<img src="${IMAGEN_RESPALDO.url}" width="${IMAGEN_RESPALDO.ancho}" height="${IMAGEN_RESPALDO.alto}" loading="lazy" decoding="async" alt="">`;
  const pr = pt.precio;
  const nombre = `${nombreYSerie(p.titulo).nombre} · ${p.sku}`;
  return `<a class="pqk-card" href="/producto/${esc(p.slug)}" data-qv="${esc(JSON.stringify(vistaRapida(p, pr, paquete)))}" aria-haspopup="dialog" aria-label="${esc(`${nombre}: ver detalles`)}" title="${esc(nombre)}" data-track="paquete_pieza" data-label="${esc(p.sku)}">
        <div class="pqk-foto">${foto}</div>
        <p class="pqk-precio"><strong class="figures">$${dineroCentavos(pr.venta)}</strong><small>${pr.moneda}</small></p>
      </a>`;
}

/**
 * Página de cada marca del paquete (/marcas/<slug>, que ya lista solo sus piezas con
 * filtros): una para la mayoría, dos para Wolf · Sub-Zero. Sale de los logos del
 * paquete y se valida contra data/marcas.json.
 */
function paginasDeMarca(p: PaqueteJson): { slug: string; nombre: string }[] {
  const lista = (marcasJson as { marcas: { slug: string; nombre: string }[] }).marcas;
  const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
  return p.logos
    .map((l) => lista.find((m) => norm(m.nombre) === norm(l.alt) || norm(m.slug) === norm(l.alt)))
    .filter((m): m is { slug: string; nombre: string } => Boolean(m));
}

function panelHtml(pq: PaqueteVivo, i: number, cuantos: number): string {
  const { json } = pq;
  const items = pq.partidas
    .filter((p) => p.producto && p.precio)
    .map((p) => ({ vid: p.producto!.variantId.split("/").pop() ?? "", sku: p.producto!.sku }));
  const piezas = pq.partidas.length;
  const tarjetas = pq.partidas.map((p) => tarjetaPartida(p, json.nombre)).join("\n      ");
  const marcas = paginasDeMarca(json);
  const faltan = pq.faltan
    ? `<p class="pqc-faltan">${pq.faltan === 1 ? "1 pieza ya no está" : `${pq.faltan} piezas ya no están`} en la tienda y no suma${pq.faltan === 1 ? "" : "n"} al presupuesto: tu asesor te propone el equivalente vigente.</p>`
    : "";
  const nota = json.nota
    ? json.nota.split(/(?<=\.)\s+/).filter((f) => !/precio de lista/i.test(f)).join(" ").trim()
    : "";
  // Marcas en dólares (Carla, 2026-11-30): arriba los pesos aproximados al tipo de
  // cambio del día y abajo el monto en dólares. Las tarjetas siguen en su moneda.
  const suma = pq.faltan ? ` · suma de ${piezas - pq.faltan} de ${piezas} equipos` : "";
  const precioPanel =
    pq.total <= 0
      ? `<div class="price"><strong class="figures">Por confirmar</strong></div>`
      : pq.moneda === "USD"
        ? `<div class="price is-usd"><span class="pre">Precio aproximado del paquete · IVA incluido${suma}</span><span class="monto"><strong class="figures">$${dinero(pesos(pq))}</strong><span class="cur">MXN</span></span><p class="pqc-usd"><span class="figures">$${dinero(pq.total)}</span> USD · tipo de cambio de hoy $${dineroCentavos(pq.totalMxn / pq.total)}</p></div>`
        : `<div class="price"><span class="pre">Precio del paquete · IVA incluido${suma}</span><span class="monto"><strong class="figures">$${dinero(pq.total)}</strong><span class="cur">MXN</span></span></div>`;
  return `<article class="pqc-item" id="paquete-${json.slug}" role="tabpanel" aria-labelledby="tab-paquete-${json.slug}"${i ? " hidden" : ""}>
    <div class="pqc-body">
      <div class="pqc-top">
        <div class="pqc-id">
          <div class="pqc-logos">${logosHtml(json)}</div>
          <h3 class="pqc-sr">Paquete de cocina ${esc(json.nombre)}</h3>
          <p class="pqc-meta"><span class="tag">Gama ${esc(json.gamaTexto.toLowerCase())}</span><span>${piezas} ${piezas === 1 ? "equipo" : "equipos"}</span><span class="figures">${dos(i + 1)} / ${dos(cuantos)}</span></p>
        </div>
        ${precioPanel}
      </div>
      <div class="pqk-grid">
      ${tarjetas}
      <a class="pqk-card pqk-personaliza" href="${esc(whatsappHref(`¡Hola HOMEA! Quiero personalizar el paquete de cocina ${json.nombre} (otro acabado o modelo).`))}" target="_blank" rel="noopener" data-track="whatsapp_click" data-label="wa_paquete_personaliza_${json.slug}">
        <span class="eyebrow">HOMEA personaliza</span>
        <span class="pqk-pers-t">¿Otro acabado o modelo?</span>
        <span class="pqk-pers-ar" aria-hidden="true">↗</span>
      </a>
      </div>
      <div class="pqc-pie">
        <div class="pqc-ctas">
          ${items.length ? `<button type="button" class="btn btn-primary cart-add-all" data-cart-items="${esc(JSON.stringify(items))}" data-track="paquete_a_proyecto" data-label="${json.slug}" aria-label="Agregar el paquete completo a Mi proyecto">Agregar a Mi proyecto</button>` : ""}
          ${marcas.map((m) => `<a class="btn btn-ghost" href="/marcas/${m.slug}" data-track="paquete_ver_marca" data-label="${m.slug}">Ver productos ${esc(m.nombre)}</a>`).join("\n          ")}
        </div>
        ${faltan || nota ? `<div class="pqc-notas">${faltan}${nota ? `<p class="pqc-note">${esc(nota)}</p>` : ""}</div>` : ""}
      </div>
    </div>
  </article>`;
}

/** Total en pesos: exacto si la marca cotiza en pesos; redondeado a miles si viene de dólares. */
const pesos = (pq: PaqueteVivo) => (pq.moneda === "USD" ? Math.round(pq.totalMxn / 1000) * 1000 : pq.total);

function tabHtml(pq: PaqueteVivo, i: number, maxMxn: number): string {
  const { json } = pq;
  // La barra (nivel de inversión) solo con paquetes completos: uno incompleto se vería barato.
  const w = maxMxn && !pq.faltan ? Math.max(2, Math.min(100, (pq.totalMxn / maxMxn) * 100)).toFixed(1) : "0";
  // La lista compara todas las marcas en pesos (las de dólares, al tipo de cambio del día).
  const precio = pq.total > 0 ? `$${dinero(pesos(pq))} <small class="cur">MXN</small>` : "Por confirmar";
  const n = pq.partidas.length;
  const cuenta = pq.faltan ? `<span class="pqc-tab-n">${n - pq.faltan} de ${n} equipos</span>` : "";
  return `<button class="pqc-tab${i ? "" : " is-on"}" type="button" role="tab" id="tab-paquete-${json.slug}" data-pq="${json.slug}" data-gama="${json.gama}" aria-selected="${i ? "false" : "true"}" aria-controls="paquete-${json.slug}"><span class="b">${esc(json.nombre)}${cuenta}</span><span class="p figures">${precio}</span><span class="bar" style="--w:${w}%" aria-hidden="true"></span></button>`;
}

function jsonLd(paquetes: PaqueteVivo[]): string {
  const lista = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Paquetes de equipos de cocina HOMEA",
    description: "Paquetes de cocina completos por marca y presupuesto, con el precio vigente de cada equipo.",
    numberOfItems: paquetes.length,
    itemListElement: paquetes.map((pq, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "Product",
        name: `Paquete de cocina ${pq.json.nombre}`,
        brand: { "@type": "Brand", name: pq.json.nombre },
        description: `Paquete de equipos de cocina ${pq.json.nombre} (${pq.json.gamaTexto}): ${pq.json.piezas.map((p) => p.descripcion).join(", ")}. Precio con IVA incluido.`,
        url: `https://www.homea.mx/herramientas#paquete-${pq.json.slug}`,
        ...(pq.total > 0 && !pq.faltan
          ? {
              offers: {
                "@type": "Offer",
                price: String(Math.round(pq.total)),
                priceCurrency: pq.moneda,
                availability: "https://schema.org/InStock",
                seller: { "@type": "Organization", name: "HOMEA" },
              },
            }
          : {}),
      },
    })),
  };
  return `<script type="application/ld+json">${JSON.stringify(lista).replace(/</g, "\\u003c")}</script>`;
}

/** Slots de herramientas.html: lista de marcas, paneles y JSON-LD. */
export async function slotsPaquetesCocina(tc: TipoCambio): Promise<Record<string, string>> {
  const vivos = await paquetesVivos(tc);
  // De menor a mayor inversión con el precio de hoy, en pesos (compara USD y MXN). Un
  // paquete con piezas por confirmar se ordena por su total proyectado a todas sus
  // piezas, para que no se cuele entre los baratos (el total que se ve es el real).
  const clave = (p: PaqueteVivo) => {
    const con = p.partidas.length - p.faltan;
    return con ? (p.totalMxn * p.partidas.length) / con : Infinity;
  };
  const orden = [...vivos].sort((a, b) => clave(a) - clave(b));
  const maxMxn = Math.max(0, ...orden.filter((p) => !p.faltan).map((p) => p.totalMxn));
  return {
    "pq-lista": orden.map((p, i) => tabHtml(p, i, maxMxn)).join("\n    "),
    "pq-paneles": orden.map((p, i) => panelHtml(p, i, orden.length)).join("\n    "),
    "pq-ld": jsonLd(orden),
  };
}
