import type { MetadataRoute } from "next";
import { FILTROS_PLP } from "@/lib/filtrosPlp";
import { allGuiasUrls } from "@/lib/guias";
import { listasPublicadas, rutaListaPrecios } from "@/lib/listasPrecios";
import { rutaMarca, todasLasMarcas } from "@/lib/marcas";
import { categoriaSlugs, subcategoriaParams } from "@/lib/preview";
import { productosDeColeccion } from "@/lib/shopify/catalogoVivo";
import { TIPOS_WEB } from "@/lib/shopify/coleccionesWeb";
import { absUrl } from "@/lib/site";

// Páginas de marketing (front-end propio). Las de Guías y las de categoría se agregan
// dinámicamente. NO hay índice /productos: se navega directo a cada macrocategoría.
// /producto (ficha de muestra del diseño) no va: no es un producto y es noindex.
const MARKETING_PATHS = [
  "/",
  "/marcas",
  "/proyectos",
  "/nosotros",
  "/contacto",
  "/herramientas",
  "/ofertas",
  "/garantias-instalacion",
  "/preguntas-frecuentes",
  "/envios-y-entregas",
  "/servicio-post-venta",
  "/cambios-devoluciones-y-cancelaciones",
];

// Sitemap propio (regla de oro SEO). Incluye marketing + categorías + todas las Guías
// + las fichas publicadas en Shopify (se regenera con la caché del catálogo).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const marketing = MARKETING_PATHS.map((path) => ({
    url: absUrl(path),
    changeFrequency: "weekly" as const,
    priority: path === "/" ? 1 : 0.7,
  }));

  const categorias = categoriaSlugs().map((slug) => ({
    url: absUrl(`/productos/${slug}`),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  const subcategorias = subcategoriaParams().map(
    ({ categoria, subcategoria }) => ({
      url: absUrl(`/productos/${categoria}/${subcategoria}`),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })
  );

  // PLP de tipo (Refrigeradores, Parrillas, Campanas…): las que tienen tabla de filtros.
  const tipos = Object.keys(FILTROS_PLP).map((clave) => ({
    url: absUrl(`/productos/${clave}`),
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));

  const guias = (await allGuiasUrls()).map((path) => ({
    url: absUrl(path),
    changeFrequency: "weekly" as const,
    priority: path === "/guias" ? 0.8 : 0.6,
  }));

  // PDFs de listas de precios en su URL permanente (sirve la edición vigente).
  const listas = listasPublicadas().map((d) => ({
    url: absUrl(rutaListaPrecios(d)),
    changeFrequency: "monthly" as const,
    priority: 0.5,
  }));

  // Una página por marca (/marcas/<slug>): el 11% de los clics de búsqueda
  // traen el nombre de una marca, así que son entradas propias del sitemap.
  const marcas = todasLasMarcas().map((m) => ({
    url: absUrl(rutaMarca(m)),
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  // Fichas de producto publicadas en Shopify (/producto/<sku>), una por SKU.
  // Si Shopify no contesta, el sitemap sale sin fichas en vez de romperse.
  const listasVivas = await Promise.all(TIPOS_WEB.map((t) => productosDeColeccion(t.coleccion)));
  const slugs = new Set(listasVivas.flat().map((p) => p.slug));
  const fichas = [...slugs].map((slug) => ({
    url: absUrl(`/producto/${slug}`),
    changeFrequency: "weekly" as const,
    priority: 0.5,
  }));

  return [...marketing, ...categorias, ...subcategorias, ...tipos, ...guias, ...marcas, ...listas, ...fichas];
}
