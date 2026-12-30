/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // No anunciar la tecnología del sitio (quita X-Powered-By).
  poweredByHeader: false,
  // Solo desarrollo: abrir `next dev` desde el iPhone u otro equipo de la misma
  // red (http://<IP de la Mac>:3000). Sin esto Next responde 403 a su propio JS
  // cuando el origen no es localhost y el sitio queda sin menús ni botones.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.local"],
  // El layout y varias páginas leen preview/*.html con readFileSync en tiempo de
  // ejecución (lib/preview.ts). El file tracing de Next no sigue rutas dinámicas,
  // así que sin esto las funciones en Vercel no incluyen esos archivos y cualquier
  // render en vivo (PLP [tipo], revalidación ISR) truena con ENOENT → error 500.
  outputFileTracingIncludes: {
    "/**": ["./preview/*.html"],
  },
  // Imágenes de producto vendrán del CDN de Shopify (Fase PLP). Editoriales: locales.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "cdn.shopify.com" },
    ],
  },
  // Redirects 301 del mapa de migración OXATIS → Next.
  // Nota SEO (CLAUDE.md §3): Next emite 308 con permanent:true; Google trata 301≈308.
  // El mapa OXATIS completo (fichas, categorías, PDFs) lo resuelve proxy.ts.
  // Caché de estáticos. Por defecto Vercel sirve lo de public/ con max-age=0, así
  // que cada visita revalida archivo por archivo: con latencia alta eso son
  // decenas de viajes de ida y vuelta antes de ver la página completa.
  async headers() {
    return [
      {
        // Encabezados de protección en todas las respuestas (2026-12-30). La CSP solo
        // limita quién puede meter el sitio en un marco, <base> y <object>: no toca
        // scripts ni formularios, para no romper Google, Meta, Clarity ni Shopify.
        source: "/:ruta*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        // El mismo despliegue responde en *.vercel.app (homeawebsite.vercel.app y
        // las vistas previas): esas copias no se indexan, para que no compitan con
        // www.homea.mx como contenido duplicado. En www.homea.mx no aplica.
        source: "/:ruta*",
        has: [{ type: "host", value: "(?<sub>.+)\\.vercel\\.app" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        // Las fuentes nunca cambian de contenido bajo el mismo nombre.
        source: "/fonts/:archivo*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        // Las imágenes sí pueden reemplazarse: un día de caché y una semana de
        // servir la copia vieja mientras se refresca por detrás.
        source: "/assets/:ruta*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
        ],
      },
    ];
  },

  async redirects() {
    // Red de seguridad: los nombres de archivo .html del preview/legacy → ruta limpia.
    // Evita 404 en marcadores viejos, enlaces indexados y CTAs cuyo destino aún
    // se sirve desde JSON inline (#hero-data) sin reescritura (p. ej. botón "Agendar
    // asesoría" → contacto.html). Debe reflejar el LINK_MAP de lib/preview.ts.
    const legacyHtml = {
      "/home.html": "/",
      "/marcas.html": "/marcas",
      "/coleccion.html": "/",
      "/ofertas.html": "/ofertas",
      "/producto.html": "/",
      "/b2b.html": "/proyectos",
      "/nosotros.html": "/nosotros",
      "/contacto.html": "/contacto",
      "/mi-proyecto.html": "/mi-carrito",
      "/herramientas.html": "/herramientas",
      "/garantias-instalacion.html": "/garantias-instalacion",
      "/guias.html": "/guias",
    };
    // Familia "agua" (docs/PLAN-REDIRECTS-MIGRACION.md §5.b): purificadores (con sus
    // filtros y repuestos) y despachadores de garrafón viven juntos en Cocina y Bar ›
    // Purificadores y Despachadores de Agua (Carla, 2026-10-21); los monomandos de
    // agua filtrada, en Grifería. 301 explícito (Next emite 308 con permanent).
    // Tier 1–2 de GSC (docs/PLAN-REDIRECTS-MIGRACION.md §5) + categorías ≥20 clics
    // de las familias que YA tienen página nueva (refrigeradores / parrillas /
    // campanas y sus padres). Los ?f= usan los slugs reales de la taxonomía
    // (GUIAS/taxonomia-guias.json). Los destinos a subcat.1 o macro son
    // provisionales-válidos: se afinan cuando exista el PLP específico (Fase 4),
    // pero nunca generan 404. Las fichas de producto (c2x…) van en el mapa 1:1
    // de Fase 4 cuando existan las PDP.
    const R = "/productos/cocina-y-bar/refrigeracion/refrigeradores";
    const P = "/productos/cocina-y-bar/coccion/parrillas";
    const C = "/productos/cocina-y-bar/coccion/campanas";
    const RF = "/productos/cocina-y-bar/refrigeracion";
    const CO = "/productos/cocina-y-bar/coccion";
    const TA = "/productos/cocina-y-bar/tarjas-y-griferia";
    const AS = "/productos/exterior/asadores-y-hornos";
    const oxatisTier12 = {
      // — Refrigeración (PLP con filtro exacto)
      "/refrigeradores-pareja-panelables-c102x3177452": `${R}?f=parejas`,
      "/refrigeradores-de-piso-counter-depth-c102x4335296": `${R}?f=counter-depth`,
      "/refrigeradores-de-empotrar-columnas-clasicas-c102x3177451": `${R}?f=columna`,
      "/refrigeradores-de-empotrar-bottom-mount-c102x3177351": `${R}?f=bottom-mount`,
      "/refrigeradores-de-empotrar-con-puerta-de-cristal-c102x3177454": `${R}?f=glass-door`,
      "/refrigeradores-de-empotrar-duplex-c102x3177341": `${R}?f=duplex-side-by-side`,
      "/refrigeradores-de-piso-duplex-c102x3177342": `${R}?f=duplex-side-by-side`,
      "/refrigeradores-de-piso-french-door-5-puertas-c102x4335297": `${R}?f=5-puertas`,
      "/refrigeradores-de-piso-bottom-freezer-c102x3177353": `${R}?f=bottom-mount`,
      "/solo-refrigerador-para-parejas-acero-inoxidable-c102x3966615": `${R}?f=parejas`,
      "/solo-refrigerador-para-parejas-panelable-c102x3966616": `${R}?f=parejas`,
      // — Refrigeración (sin PLP propio → subcat.1 con el tile del tipo, ?tipo=;
      //   el filtro se aplica en el cliente y el canónico sigue siendo la subcat.1)
      "/cajones-refrigerantes-c102x2875111": `${RF}?tipo=cajones-refrigerantes`,
      "/cavas-de-vino-refrigeradores-de-bebidas-c102x3177318": `${RF}?tipo=cavas-de-vino`,
      "/cavas-de-vino-empotrable-under-counter-c102x4334855": `${RF}?tipo=cavas-de-vino`,
      "/fabricas-de-hielos-c102x3177330": `${RF}?tipo=maquinas-de-hielo`,
      // — Parrillas
      "/parrillas-c102x3175068": P,
      "/parrillas-induccion-bajo-cubierta-invisibles-c102x4409646": `${P}?f=invisible`,
      "/parrillas-modulares-teppanyaki-c102x4335559": `${P}?f=modulares`,
      "/parrillas-modulares-1-quemador-a-gas-c102x4335561": `${P}?f=modulares`,
      "/parrillas-modulares-asador-c102x4335558": `${P}?f=modulares`,
      "/parrillas-profesionales-de-48-c102x3180140": `${P}?f=profesional`,
      "/parrillas-profesionales2-c102x3180105": `${P}?f=profesional`,
      "/parrillas-a-gas-de-submontar-c102x4335566": `${P}?f=submontar`,
      "/parrillas-electricas-de-induccion-36-c102x3186022": `${P}?f=induccion`,
      "/parrillas-a-gas-36-c102x3185077": `${P}?f=gas`,
      "/parrillas-electricas-vitroceramica-36-c102x3186018": `${P}?f=vitroceramica`,
      // — Campanas
      "/campanas-downdraft-c102x2875092": `${C}?f=retractiles`,
      "/campana-de-isla-de-cilindrica-o-cuadrada-c102x4358860": `${C}?f=cilindrica-o-cuadrada`,
      "/campanas-integradas-a-parrilla-c102x4335270": `${C}?f=induccion-con-sistema-de-extraccion`,
      "/campanas-para-revestir-c102x4335271": `${C}?f=para-revestir`,
      "/campanas-decorativas-c102x3173897": `${C}?f=decorativas`,
      "/campanas-de-isla-gran-formato-c102x4335273": `${C}?f=gran-formato`,
      "/campanas-empotrables-c102x2874926": `${C}?f=tipo-inserto`,
      "/motor-para-campana-c102x3173988": C,
      // — Asadores (subcat.1 de Exterior; empotrables y con carrito tienen tile)
      "/asadores-de-gas-de-empotrar-c102x3527945": `${AS}?tipo=asadores-empotrables`,
      "/asadores-grills-c102x3180308": AS,
      "/asadores-de-carbon-c102x3322265": AS,
      "/asadores-de-gas-c102x3322263": AS,
      "/asadores-de-gas-con-carrito-c102x3527944": `${AS}?tipo=asadores-con-carrito`,
      "/asadores-mixtos-gas-carbon-c102x3322266": AS,
      // — Tarjas (subcat.1, tile Tarjas)
      "/tarjas-fregaderos-sinks-c102x3171127": `${TA}?tipo=tarjas`,
      "/tarja-de-sobreponer-c102x3171128": `${TA}?tipo=tarjas`,
      "/tarjas-con-accesorios-c102x3171132": `${TA}?tipo=tarjas`,
      "/tarja-de-submontar-para-bar-o-isla-c102x3171129": `${TA}?tipo=tarjas`,
      "/tarja-de-submontar-1-tina-c102x4342245": `${TA}?tipo=tarjas`,
      // — Estufas y microondas (sin PLP propio → subcat.1 Cocción con su tile)
      "/estufas-profesionales-de-48-c102x3179414": `${CO}?tipo=estufas`,
      "/estufas-profesionales-de-60-c102x3179415": `${CO}?tipo=estufas`,
      "/estufas-profesionales-de-36-c102x3179413": `${CO}?tipo=estufas`,
      "/estufas-profesionales-de-30-c102x3179412": `${CO}?tipo=estufas`,
      "/estufas-de-empotrar-tipo-cassette-80-cm-c102x3163668": `${CO}?tipo=estufas`,
      "/estufas-de-empotrar-tipo-cassette-51-cm-c102x3163665": `${CO}?tipo=estufas`,
      "/estufas-de-empotrar-slide-in-a-gas-c102x3158483": `${CO}?tipo=estufas`,
      "/estufas-de-piso-de-36-c102x3894371": `${CO}?tipo=estufas`,
      "/productos-mas-vendidos-estufas-c102x4332585": `${CO}?tipo=estufas`,
      "/microndas-con-campana-bajo-mueble-c102x3176670": `${CO}?tipo=microondas`,
      // Pasto artificial, muebles de jardín y plantas artificiales ya no se venden:
      // responden 410 desde proxy.ts (Carla, 2026-12-02), no van aquí.
    };
    const oxatisAgua = {
      "/filtros-de-agua-c102x3166686": "/productos/cocina-y-bar/filtros-y-purificadores-de-agua",
      "/dispensadores-de-agua-c102x2874855": "/productos/cocina-y-bar/filtros-y-purificadores-de-agua",
      "/despachadores-de-agua-garrafon-c102x3177457": "/productos/cocina-y-bar/filtros-y-purificadores-de-agua?tipo=despachadores-de-agua",
      "/monomando-para-filtro-de-agua-c106x4342728":
        "/productos/cocina-y-bar/tarjas-y-griferia?tipo=monomandos-de-agua-filtrada",
    };

    // Marcas eliminadas (docs/MARCAS-CANAL-Y-DESCUENTOS.md, sección ELIMINADAS): su
    // página /marcas/<slug> ya no existe (dynamicParams = false → 404), así que la
    // URL vieja va con 301 a la categoría que vendía. Agregar aquí cada marca que se
    // quite del sitio.
    const marcasEliminadas = {
      // Elkay: tarjas y grifería. Se quitó de todo el sitio el 2026-10-06 (Carla).
      "/marcas/elkay": "/productos/cocina-y-bar/tarjas-y-griferia",
      // La Cornue (estufas, SOLO PDF) y U-Line (refrigeración, SHOPIFY): se quitaron
      // de todo el sitio el 2026-10-08 (Carla). La lista de precios de U-Line salió de
      // data/listas-precios.json, así que su URL permanente también va con 301 (la
      // ruta /listas-de-precios/[archivo] daría 404). La Cornue no tenía lista.
      "/marcas/la-cornue": "/productos/cocina-y-bar/coccion",
      "/marcas/u-line": "/productos/cocina-y-bar/refrigeracion",
      "/listas-de-precios/u-line.pdf": "/productos/cocina-y-bar/refrigeracion",
      // ASKO (SHOPIFY, lavavajillas y cocina): se quitó de todo el sitio el 2026-10-22
      // (Carla). Su página, su lista de precios y la URL vieja de OXATIS de esa lista
      // van con 301 al listado de lavavajillas.
      "/marcas/asko": "/productos/cocina-y-bar/lavavajillas",
      "/listas-de-precios/asko.pdf": "/productos/cocina-y-bar/lavavajillas",
      "/Files/119914/232245863241526.pdf": "/productos/cocina-y-bar/lavavajillas",
      // Firplak, Foster, Fontana, Poletti Sinks y Sapphire (SOLO PDF, sin lista
      // publicada): se quitaron de todo el sitio el 2026-10-22 (Carla).
      "/marcas/firplak": "/productos/banos",
      "/marcas/foster": "/productos/cocina-y-bar",
      "/marcas/fontana": "/productos/exterior",
      "/marcas/poletti-sinks": "/productos/cocina-y-bar/tarjas-y-griferia",
      "/marcas/sapphire": "/productos/cocina-y-bar",
      // Supra (2026-11-25, Carla): el catálogo y la lista Signature se juntaron en un
      // solo PDF (catálogo + listas jul 2026) que vive en /listas-de-precios/supra.pdf.
      "/listas-de-precios/supra-catalogo.pdf": "/listas-de-precios/supra.pdf",
    };

    // Productos obsoletos (fuera de la lista vigente del proveedor): la ficha va con
    // 301 a su reemplazo o, si no lo hay, a su listado (Carla, 2026-10-09). Se edita
    // en data/redirects/productos-obsoletos.json al archivar productos en Shopify.
    const productosObsoletos = require("./data/redirects/productos-obsoletos.json").redirects;

    // Guías: Alberca dejó de tener página propia y vive como categoría de la
    // portada de Exterior (Carla, 2026-11-19). Su guía (Mosaicos) pasa de
    // /guias/exterior/alberca/<tipo>/<handle> a /guias/exterior/<tipo>/<handle>.
    const guiasMovidas = [
      { source: "/guias/exterior/alberca", destination: "/guias/exterior#alberca" },
      { source: "/guias/exterior/alberca/:tipo/:handle", destination: "/guias/exterior/:tipo/:handle" },
    ];

    // "Mi proyecto" pasó a llamarse "Mi carrito" para que quede claro que se
    // puede comprar en línea (Carla, 2026-12-18). La dirección vieja redirige.
    const carritoMovido = [{ source: "/mi-proyecto", destination: "/mi-carrito" }];

    // Direcciones cortas que la gente (y los buscadores) escriben y que no existen
    // como página: 404 reales vistos en Vercel el 2026-12-30.
    const direccionesCortas = {
      "/productos": "/productos/cocina-y-bar",
      "/catalogo": "/productos/cocina-y-bar",
      "/tienda": "/productos/cocina-y-bar",
      // Dirección que muestran los anuncios de Google (es solo texto, pero se teclea).
      "/expertos/:resto*": "/productos/cocina-y-bar",
      "/productos/refrigeradores": R,
      "/productos/campanas": C,
      "/productos/parrillas": P,
      "/productos/centros-de-bebida": RF,
      "/buscar": "/",
      "/busqueda": "/",
      "/search": "/",
      "/resultados": "/",
      "/home": "/",
      "/es/index": "/",
      "/garantias": "/garantias-instalacion",
      "/listas-de-precios": "/marcas",
    };

    return [
      ...Object.entries(direccionesCortas).map(([source, destination]) => ({
        source,
        destination,
        statusCode: 301,
      })),
      ...carritoMovido.map((r) => ({ ...r, statusCode: 301 })),
      ...guiasMovidas.map((r) => ({ ...r, statusCode: 301 })),
      ...Object.entries(marcasEliminadas).map(([source, destination]) => ({
        source,
        destination,
        statusCode: 301,
      })),
      ...Object.entries(productosObsoletos).map(([source, destination]) => ({
        source,
        destination,
        statusCode: 301,
      })),
      ...Object.entries(legacyHtml).map(([source, destination]) => ({
        source,
        destination,
        permanent: true,
      })),
      ...Object.entries(oxatisAgua).map(([source, destination]) => ({
        source,
        destination,
        statusCode: 301,
      })),
      ...Object.entries(oxatisTier12).map(([source, destination]) => ({
        source,
        destination,
        statusCode: 301,
      })),
      // Página OXATIS "Solicita la instalación" (PBCPPlayer con query string →
      // regla con `has`; ver gotcha en docs/PLAN-REDIRECTS-MIGRACION.md §3).
      // Su contenido vive resumido en /servicio-post-venta#requisitos-instalacion.
      {
        source: "/PBCPPlayer.asp",
        has: [{ type: "query", key: "ID", value: "2437566" }],
        destination: "/servicio-post-venta",
        statusCode: 301,
      },
      // El resto del mapa OXATIS 1:1 (docs/PLAN-REDIRECTS-MIGRACION.md) se añade en Fase 4.
    ];
  },
};

module.exports = nextConfig;
