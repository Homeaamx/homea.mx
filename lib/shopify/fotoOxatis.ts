// fotoOxatis.ts — foto vieja de OXATIS → foto vigente del mismo producto en Shopify.
//
// Google Images (≈10 % de los clics orgánicos sep–dic 2026) y Bing siguen pidiendo
// las fotos del sitio anterior (/Files/119914/Img/02/Lavadora-…-Maytag-7MMHW6621HW-zoom.jpg).
// OXATIS casi siempre ponía el modelo en el nombre del archivo: se lee de ahí y se
// busca EN VIVO en lo publicado (canal Headless), así que no hay lista que mantener.
//
// Regla: solo se redirige cuando el modelo coincide exacto. Nunca a un producto
// parecido, a la marca ni a un logo (Google los ignora y confunde a la gente):
// lo que no se identifica se queda en 404. Lo usa app/api/foto-oxatis/[archivo]/route.ts.

import "server-only";

import marcasJson from "@/data/marcas.json";

import { shopifyFetch } from "./cliente";

const CONSULTA = /* GraphQL */ `
  query FotoOxatis($consulta: String!) @inContext(country: MX, language: ES) {
    products(first: 30, query: $consulta) {
      nodes {
        vendor
        featuredImage { url }
        variants(first: 100) { nodes { sku image { url } } }
      }
    }
  }
`;

interface Respuesta {
  products: {
    nodes: {
      vendor: string;
      featuredImage: { url: string } | null;
      variants: { nodes: { sku: string | null; image: { url: string } | null }[] };
    }[];
  };
}

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");

const MARCAS = (marcasJson as unknown as { marcas: { slug: string; nombre: string }[] }).marcas.map((m) => ({
  slug: m.slug,
  clave: norm(m.nombre),
}));

/** Marcas que menciona el nombre del archivo, normalizadas como el Vendor. */
function marcasEn(partes: string[]): string[] {
  const nombre = `-${partes.join("-").toLowerCase()}-`;
  const pegado = norm(partes.join(""));
  return MARCAS.filter(
    (m) => nombre.includes(`-${m.slug}-`) || (m.slug.includes("-") && pegado.includes(m.clave)),
  ).map((m) => m.clave);
}

/** Medidas, voltajes y capacidades que parecen modelo: 90cm, 220v, 1200wx1200h… */
const MEDIDA = /^(\d+(cm|mm|m|kg|lts?|l|v|w|q|btus?|pulgadas|pies|botellas|tinas?)|\d+wx\d+h)$/;

/** Modelo largo con letras y números (KVWC958JSS): no hay dos marcas que lo compartan. */
const esInconfundible = (s: string) => s.length >= 8 && /[a-z]/i.test(s) && /\d/.test(s);

/** Posibles modelos del nombre: cada palabra con número y las uniones de hasta 4
 *  palabras seguidas (ID-27R, BI-36RS, OP-8636-S). */
function candidatos(partes: string[]): Set<string> {
  const salida = new Set<string>();
  for (let i = 0; i < partes.length; i++) {
    for (let j = i + 1; j <= Math.min(i + 4, partes.length); j++) {
      const c = norm(partes.slice(i, j).join(""));
      if (!/\d/.test(c) || MEDIDA.test(c)) continue;
      // Solo dígitos (Miele, Blanco): desde 6, para no confundir medidas ni años.
      if (/^\d+$/.test(c) ? c.length >= 6 : c.length >= 5) salida.add(c);
    }
  }
  return salida;
}

/**
 * URL de la foto vigente del modelo que nombra el archivo, o null si no se
 * identifica. Lanza si Shopify no contesta (para no guardar un 404 falso).
 */
export async function fotoVigente(archivo: string): Promise<string | null> {
  const partes = archivo
    .replace(/\.[a-z]+$/i, "")
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean);
  const modelos = candidatos(partes);
  if (!modelos.size) return null;

  // Shopify busca por texto: se le pasan las palabras con número y, si el modelo
  // viene partido (ID-27R), la pareja con guion. Si ya hay un modelo largo va solo:
  // parejas como "36-Acero" traen cientos de productos y tapan al bueno. La
  // coincidencia exacta la decide `modelos`.
  const hayLargo = partes.some((p) => esInconfundible(p) && !MEDIDA.test(p.toLowerCase()));
  const terminos = new Set<string>();
  partes.forEach((p, i) => {
    if (/\d/.test(p) && p.length >= 4 && !MEDIDA.test(p.toLowerCase())) terminos.add(p);
    const pareja = partes[i + 1];
    if (pareja && !hayLargo && modelos.has(norm(p + pareja))) terminos.add(`${p}-${pareja}`).add(p + pareja);
  });
  if (!terminos.size) return null;
  const consulta = [...terminos].slice(0, 12).map((t) => `"${t}"`).join(" OR ");

  const data: Respuesta = await shopifyFetch(CONSULTA, {
    variables: { consulta },
    // Sin Data Cache: ya guarda la respuesta el CDN (route.ts) y casi nadie la repite.
    revalidate: 0,
    timeoutMs: 5000,
  });

  const marcas = marcasEn(partes);
  // Un número suelto junto a un modelo con letras suele ser el accesorio, no la pieza
  // de la foto (Microondas-Wolf-MS24-827870: 827870 es el marco).
  const otroModelo = partes.some((p) => /[a-z]/i.test(p) && /\d/.test(p) && !MEDIDA.test(p.toLowerCase()));
  let mejor: { largo: number; url: string } | null = null;
  for (const p of data.products.nodes) {
    const suMarca = marcas.includes(norm(p.vendor));
    for (const v of p.variants.nodes) {
      const sku = norm(v.sku ?? "");
      if (!modelos.has(sku) || (/^\d+$/.test(sku) && (!suMarca || otroModelo))) continue;
      // Si el archivo nombra marcas, el producto tiene que ser de una de ellas, salvo
      // modelo inconfundible (OXATIS llamaba "Mabe" a piezas de GE Profile).
      if (marcas.length && !suMarca && !esInconfundible(sku)) continue;
      const url = v.image?.url ?? p.featuredImage?.url;
      if (url && (!mejor || sku.length > mejor.largo)) mejor = { largo: sku.length, url };
    }
  }
  return mejor?.url ?? null;
}
