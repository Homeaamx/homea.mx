import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { after } from "next/server";

import JsonLd from "@/components/JsonLd";
import MedirVista from "@/components/MedirVista";
import MarketingPage from "@/components/MarketingPage";
import { productoPorSku } from "@/lib/catalogo";
import { getMain, getTitle, productoFile, productoSlugs } from "@/lib/preview";
import {
  precioPublico,
  productoVivoPorSku,
  productosDeColeccion,
  productosEnStock,
  type PrecioPublico,
  type ProductoVivo,
} from "@/lib/shopify/catalogoVivo";
import { esAccesorio, tileDePieza, tipoWeb } from "@/lib/shopify/coleccionesWeb";
import { breadcrumbLd, type Miga } from "@/lib/jsonLd";
import { fichaHtml, type Relacionados } from "@/lib/shopify/htmlCatalogo";
import { coleccionesCandidatas, otrosColores, similaresDeOtrasMarcas, sugerenciasDeCompra, sugeridasAMano } from "@/lib/shopify/sugerencias";
import { fichaV3 } from "@/lib/flags";
import { anotarFichaLenta, LIMITE_FICHA_MS } from "@/lib/shopify/fichasLentas";
import { coloresDeModelo } from "@/lib/coloresModelo";
import { contenidoDeFicha, jsonLdProducto } from "@/lib/shopify/pdpSlots";
import { absUrl } from "@/lib/site";
import { obtenerTipoCambio } from "@/lib/tipoCambio";

// ISR — una hora: la ficha trae precio y tipo de cambio vivos.
export const revalidate = 3600;
// Dos orígenes de ficha:
//   1. Las fichas del piloto que siguen vigentes, con su HTML curado del preview
//      (producto-<slug>.html; las retiradas viven en preview/_retirados/).
//   2. Cualquier producto publicado en Shopify (canal Headless): la ficha se arma
//      con sus datos (lib/shopify/htmlCatalogo.ts). Las que no se generaron en el
//      build se crean al primer visitante y quedan en caché (ISR on-demand), que
//      es como escala a ~16k productos sin construirlos todos de golpe.
export const dynamicParams = true;

interface Params {
  slug: string;
}

/**
 * Prerender: solo las del piloto y las piezas En stock (las de /ofertas, las que
 * más se anuncian). Las demás se arman en su primera visita y quedan en caché
 * (ISR, `dynamicParams`). Antes se armaban las ~6,500 en cada despliegue: ~2.5 GB
 * y 12 min por despliegue, contra el tope de 10 GB del plan (Carla, 2026-11-17).
 * Los listados sí se siguen armando al publicar, y con ellos queda en el Data
 * Cache cada colección que la ficha usa para sus sugerencias.
 */
export async function generateStaticParams(): Promise<Params[]> {
  const slugs = new Set(productoSlugs());
  for (const p of await productosEnStock()) slugs.add(p.slug);
  return [...slugs].map((slug) => ({ slug }));
}

/** El slug de la ficha ES el SKU en minúsculas (scripts/build-search-index.mjs). */
const skuDeSlug = (slug: string) => slug.toUpperCase();

/** Un slug válido es un modelo: letras, números, guiones y puntos (Pitt Cooking:
 *  52.01.04.112). Lo demás ni se consulta. */
const slugValido = (slug: string) => /^[a-z0-9][a-z0-9.-]{2,39}$/.test(slug);

/** El gancho de una línea de la ficha; sirve de descripción en metadatos y JSON-LD. */
function ganchoDeFicha(file: string): string | null {
  const encontrado = getMain(file).match(/<p class="lead-serif">([\s\S]*?)<\/p>/);
  return encontrado ? encontrado[1].replace(/<[^>]+>/g, "").trim() : null;
}

function descripcionVivo(p: ProductoVivo): string {
  if (p.lead) return p.lead;
  const tw = tipoWeb(p.tipo);
  return `${p.titulo} de ${p.marca} (modelo ${p.sku}). ${p.tipo}${tw ? ` · ${tw.sub1.nombre}` : ""}. Asesoría de especificación, entrega e instalación coordinada en todo México.`;
}

export async function generateMetadata(props: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await props.params;
  if (productoSlugs().includes(slug)) {
    const file = productoFile(slug);
    const gancho = ganchoDeFicha(file);
    return {
      title: getTitle(file),
      ...(gancho ? { description: gancho } : {}),
      alternates: { canonical: `/producto/${slug}` },
    };
  }
  if (!slugValido(slug)) return {};
  const p = await productoVivoPorSku(skuDeSlug(slug));
  if (!p) return {};
  const imagen = p.imagenes[0];
  return {
    title: `${p.titulo} · ${p.marca} ${p.sku}`,
    description: descripcionVivo(p),
    alternates: { canonical: `/producto/${slug}` },
    ...(imagen ? { openGraph: { images: [{ url: imagen.url, alt: imagen.alt }] } } : {}),
  };
}

/** JSON-LD con el mismo precio y disponibilidad que ve el visitante. */
function jsonLdVivo(p: ProductoVivo, precio: PrecioPublico, url: string): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.titulo,
    sku: p.sku,
    mpn: p.sku,
    brand: { "@type": "Brand", name: p.marca },
    ...(p.imagenes.length ? { image: p.imagenes.slice(0, 4).map((i) => i.url) } : {}),
    description: descripcionVivo(p),
    category: p.tipo,
    // Sin precio publicado ("Precio por confirmar"): sin Offer, para no anunciar $0.
    ...(precio.venta > 0
      ? {
          offers: {
            "@type": "Offer",
            priceCurrency: precio.moneda,
            // Con IVA: es el precio que se publica. "Bajo pedido" es PreOrder, no
            // OutOfStock (marcarlo agotado apaga los resultados enriquecidos).
            price: precio.venta.toFixed(2),
            availability: p.enStock ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
            url,
            seller: { "@type": "Organization", name: "HOMEA" },
          },
        }
      : {}),
  };
}

/**
 * Migas de la ficha para JSON-LD: las mismas que se ven (htmlCatalogo.ts → fichaHtml).
 * Un tile que filtra en sitio (?tipo=) no es URL canónica: ese nivel no lleva
 * enlace propio en los datos estructurados.
 */
function migasDeFicha(p: ProductoVivo): Miga[] {
  const tw = tipoWeb(p.tipo);
  const tile = tileDePieza(p);
  const migas: Miga[] = [{ nombre: "Inicio", ruta: "/" }];
  if (tw && tile) {
    migas.push({ nombre: tw.macro.nombre, ruta: tw.macro.ruta });
    if (tw.sub1.ruta !== tw.macro.ruta) migas.push({ nombre: tw.sub1.nombre, ruta: tw.sub1.ruta });
    if (!tile.ruta.includes("?") && tile.ruta !== tw.sub1.ruta) migas.push({ nombre: tile.nombre, ruta: tile.ruta });
  }
  migas.push({ nombre: `${p.marca} ${p.sku}` });
  return migas;
}

/**
 * Productos relacionados de la ficha (regla de Carla, 2026-10-08): primero las
 * sugerencias de compra del catálogo (accesorios, kits, campanas…, ver
 * lib/shopify/sugerencias.ts); si no hay ninguna, tres similares del mismo tipo.
 */
async function relacionadosDe(p: ProductoVivo): Promise<Relacionados> {
  const tw = tipoWeb(p.tipo);
  if (!tw) return { modo: "similares", productos: [] };
  const handles = coleccionesCandidatas(tw.sub1.ruta, p.tipo);
  const [mismoTipo, ...otras] = await Promise.all([
    productosDeColeccion(tw.coleccion),
    ...handles.map((h) => productosDeColeccion(h)),
  ]);
  // La colección del propio equipo también da candidatos: sus accesorios (Lavavajillas)
  // y el mismo modelo en otros colores (sugerencias-marca.json).
  const candidatos = [...otras.flat(), ...mismoTipo];
  // Sugerencias a mano que viven en otra colección (Schock, Carla 2026-11-18: llaves
  // para la tarja, adaptador y trituradores Commodore): se traen por SKU.
  const ya = new Set(candidatos.map((c) => c.sku.toUpperCase()));
  const faltan = sugeridasAMano(p.sku).filter((s) => !ya.has(s.toUpperCase())).slice(0, 12);
  if (faltan.length) {
    const extra = await Promise.all(faltan.map((s) => productoVivoPorSku(s)));
    candidatos.push(...extra.filter((x): x is ProductoVivo => !!x && x.sku.toUpperCase() !== p.sku.toUpperCase()));
  }
  // Ficha v3 (lib/flags.ts): sugerencias en riel (hasta 12) y similares de otras marcas.
  const v3 = fichaV3(p.sku);
  const otrasMarcas = v3 ? similaresDeOtrasMarcas(p, mismoTipo) : undefined;
  const sugeridos = sugerenciasDeCompra(p, candidatos, v3 ? 12 : undefined);
  if (sugeridos.length) return { modo: "sugerencias", productos: sugeridos, otrasMarcas };
  return {
    modo: "similares",
    // Similares = de la misma clase: equipos con equipos, accesorios con accesorios.
    // En la ficha v3 solo de la misma marca: las otras van en "También te puede
    // interesar" y no se repiten.
    productos: mismoTipo
      .filter(
        (r) =>
          r.sku !== p.sku &&
          r.imagenes.length &&
          esAccesorio(r) === esAccesorio(p) &&
          (!v3 || r.marca.toLowerCase() === p.marca.toLowerCase()),
      )
      .slice(0, v3 ? 12 : 3),
    otrasMarcas,
  };
}

export default async function ProductoFichaPage(props: { params: Promise<Params> }) {
  const { slug } = await props.params;
  // Cronómetro (Carla, 2026-11-17): si armar la ficha tarda más de 5 s, se anota
  // (lib/shopify/fichasLentas.ts). Corre al final, cuando ya se entregó la página.
  const inicio = performance.now();
  let resultado = "error";
  after(() => {
    const ms = performance.now() - inicio;
    if (ms > LIMITE_FICHA_MS) return anotarFichaLenta(slug, ms, resultado);
  });
  const sku = skuDeSlug(slug);
  const esPiloto = productoSlugs().includes(slug);
  if (!esPiloto && !slugValido(slug)) {
    resultado = "404";
    notFound();
  }

  const vivo = await productoVivoPorSku(sku);
  const url = absUrl(`/producto/${slug}`);

  // 1. Las 5 del piloto: MISMO formato que el resto del catálogo vivo (Carla,
  //    2026-10-08: galería, pestañas, fichas técnicas, sugerencias). Del HTML
  //    curado del preview solo sobrevive el gancho, por si Shopify no trae lead.
  //    El preview completo queda como respaldo cuando Shopify no contesta.
  if (esPiloto && !vivo) {
    const file = productoFile(slug);
    const indexado = productoPorSku(sku);
    const { slots, datos } = await contenidoDeFicha(sku);
    resultado = "ok";
    return (
      <>
        <MarketingPage file={file} slots={slots} />
        {datos && indexado ? (
          <JsonLd data={jsonLdProducto(datos, indexado, url, ganchoDeFicha(file) ?? indexado.titulo)} />
        ) : null}
      </>
    );
  }
  if (vivo && esPiloto && !vivo.lead) vivo.lead = ganchoDeFicha(productoFile(slug));

  // 2. Ficha generada con los datos de Shopify.
  if (!vivo) {
    resultado = "404";
    notFound();
  }
  // El SKU de un color (ALXE56C-SC) lleva a la ficha de su modelo: una sola URL por pieza.
  if (vivo.slug !== slug) {
    resultado = "redirect";
    permanentRedirect(`/producto/${vivo.slug}`);
  }
  const [tc, relacionados, hermanos] = await Promise.all([
    obtenerTipoCambio(),
    relacionadosDe(vivo),
    // El mismo modelo en otros colores (cada uno su producto): círculos que llevan a su ficha.
    Promise.all(otrosColores(vivo.sku).map((s) => productoVivoPorSku(s))),
  ]);
  const comoColor = (x: NonNullable<typeof vivo>) => ({ sku: x.sku, slug: x.slug, titulo: x.titulo, acabado: x.filtros.color?.[0] ?? x.filtros.panel?.[0] });
  const colores = coloresDeModelo(
    comoColor(vivo),
    hermanos.flatMap((h) => (h ? [comoColor(h)] : [])),
  );
  const precio = precioPublico(vivo, tc);
  resultado = "ok";
  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: fichaHtml(vivo, tc, relacionados, colores) }} />
      <JsonLd data={jsonLdVivo(vivo, precio, url)} />
      <JsonLd data={breadcrumbLd(migasDeFicha(vivo))} />
      <MedirVista
        datos={{
          sku: vivo.sku,
          nombre: vivo.titulo,
          marca: vivo.marca,
          categoria: vivo.tipo,
          ...(precio.venta > 0 ? { valor: precio.venta, moneda: precio.moneda } : {}),
        }}
      />
    </>
  );
}
