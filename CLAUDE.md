# HOMEA — Landing Page Oficial

> Documento maestro del proyecto. Claude Code lo lee automáticamente al iniciar.
> Mantener actualizado. Los detalles viven en `/docs`.

---

## 1. Qué es HOMEA

Empresa mexicana que **vende y distribuye electrodomésticos y equipamiento premium de alta gama** para el hogar. Segmento de **lujo accesible**, con marcas como **Viking, Wolf, Sub-Zero, Miele, Thermador y Monogram**. Tiene **showroom físico** (Querétaro) y un **equipo comercial consultivo**.

**Modelo de negocio (híbrido):** el cliente descubre el producto en digital, pero la mayoría de las **ventas de ticket alto se cierran por WhatsApp o en visita al showroom**, no en el ecommerce. El sitio actual (OXATIS) es funcional pero anticuado y sin optimización de conversión.

## 2. Qué estamos construyendo

Una landing page moderna con **dos objetivos simultáneos**:
1. **Capturar leads** para los ejecutivos de ventas (objetivo primario, ticket alto).
2. **Permitir compra directa** de productos de menor ticket (ecommerce secundario, pero **debe funcionar correctamente**).

**Escala del catálogo:** ~**25,000 productos** listos para exportar → es una **migración de catálogo seria**, no solo una landing. Implica: preparación/homologación de datos, **obtención de imágenes por producto**, import masivo a Shopify y **filtros precisos** (tipo, marca, características).

**Alcance de Shopify (decisión Carla, 2026-09-21):** solo van a Shopify **Cocina y Bar, Exterior → Asadores & Hornos (+ Quemador lateral, Plancha Teppanyaki, Ahumadores, Hieleras y Gabinetes, 2026-10-05), Electrodomésticos menores, Lavandería y Aire acondicionado (antes Minisplits)**. **Alberca, Baños, Vapor y Sauna, Wellness, Recubrimientos y Superficies y Chimeneas & Calentadores** van **solo como PDF** desde la página de cada marca (por SEO). **La asignación por marca manda** (55 marcas SHOPIFY, 30 SOLO PDF —Brizo, Delta, Gessi y Peerless pasaron a PDF el 2026-11-10; Dexa el 2026-11-11; Sedona by Lynx y Trade-Wind el 2026-11-17; Faber, Franke y Nantucket el 2026-11-19; Axcent el 2026-11-24; Laminam, nueva, el 2026-12-01—, 26 eliminadas, con el descuento asignado a cada una): `docs/MARCAS-CANAL-Y-DESCUENTOS.md`. Las 85 páginas `/marcas/<slug>` ya respetan el canal (`canal` en `data/marcas.json`): las `pdf` enseñan su PDF sin listado de Shopify; las `shopify` traen **sus piezas publicadas por Vendor** con filtros (`productosDeMarca`, 2026-10-13) y, mientras no tengan piezas publicadas, se ven como las `pdf` (sin tienda, 2026-10-22), igual que `/productos/<macro>` y sus subcategorías (`lib/shopify/coleccionesWeb.ts` → colección por tipo). Detalle: `docs/PLAN-DE-FASES.md` Fase 4.

🔒 **El repo es PÚBLICO.** Nunca subir costos, márgenes ni listas de distribuidor. Los Excel de `catalogo-shopify/` ya se sacaron a OneDrive (2026-12-08) y `.gitignore` bloquea `*.xlsx`; el historial se purgó el mismo día (plan, Fase 4).

**Principio rector de producto:** la **funcionalidad es prioridad, no solo el diseño**. Búsqueda, filtros, carrito, formularios y velocidad deben funcionar impecablemente. "Bonito pero roto" no es aceptable.

## 3. Decisión de arquitectura — HEADLESS: FRONT-END PROPIO EN VERCEL + SHOPIFY SOLO ECOMMERCE (actualizado 2026-06-10)

**Decisión de Carla:** se construye un **front-end propio** (Next.js) que diseñamos aquí, se **publica en Vercel** sobre el dominio `www.homea.mx`. **Shopify se usa únicamente como motor de ecommerce** (catálogo, inventario, carrito y checkout) consumido vía **Storefront API (GraphQL)**. El contenido editorial, el diseño y las páginas de captación de leads viven en el front-end propio.

> ⚠️ Este apartado SUSTITUYE la decisión previa ("TODO EN SHOPIFY", 2026-06-04). Volvemos a la ruta **headless** que se planteó originalmente. Toda mención a "tema Shopify / Liquid / Online Store 2.0" en docs viejos queda **obsoleta**.

**Por qué headless en Vercel es MEJOR para el SEO (regla de oro):**
- **URLs 100% bajo nuestro control:** ya no estamos forzados a `/products/`, `/collections/`, `/pages/`. Podemos **conservar/replicar rutas limpias** y decidir el mapa de migración a conveniencia → menos riesgo de perder equity de URL.
- **Core Web Vitals de primera:** Next.js + Vercel (edge, `next/image`, SSG/ISR) supera por mucho el desempeño móvil de OXATIS (hoy 0 URLs "Good" en móvil). La oportunidad de ranking por velocidad **se maximiza**.
- **Control total de SEO técnico:** metadatos por página (title/description), **canónicos**, **JSON-LD** (Product, BreadcrumbList, Organization, FAQ) → rich results.

**Lo que AHORA debemos construir nosotros (Shopify ya no lo da gratis) — checklist crítico SEO:**
1. **Renderizado SSR/SSG/ISR (NO client-only).** Las páginas de producto y categoría deben servir HTML con contenido ya renderizado para que Googlebot las indexe. Esto es el riesgo #1 del headless → se mitiga con Next.js (App Router) + SSG/ISR.
2. **Redirects 301** del mapa de migración → en `next.config.js` / `vercel.json` (o middleware). Nota: Next.js con `permanent:true` emite **308**; se puede forzar `statusCode:301`. Google trata 301≈308 igual.
3. **`sitemap.xml` propio** (App Router `sitemap.ts` o `next-sitemap`) y **`robots.txt` propio**.
4. **Canónicos por página** (Metadata API de Next.js).
5. **Storefront de Shopify NO indexable:** la tienda `homeashop.mx` debe quedar **con password / `noindex`** para que NO compita con `homea.mx` (evitar contenido duplicado). El checkout vive en dominio Shopify y va `noindex` por defecto.

**Flujo de datos:** productos viven en Shopify → se consumen por **Storefront API** en build (SSG/ISR) o request (SSR). Para ~25k productos se usa **ISR / on-demand revalidation** (no se construyen los 25k de golpe). El **checkout permanece en Shopify** (hospedado), lo cual es correcto y no afecta SEO.

**Trade-off a vigilar:** más piezas que mantener (front-end + integración API) vs. un solo sistema. Lo asumimos a cambio de control de diseño, velocidad y SEO.

## 4. Stack técnico

- **Front-end:** **Next.js (App Router)** con renderizado **SSR/SSG/ISR** (obligatorio por SEO). Diseñado aquí, partiendo del preview en `/preview`.
- **Hosting:** **Vercel** (edge network, `next/image`, despliegue continuo).
- **Ecommerce (backend):** **Shopify** vía **Storefront API (GraphQL)** — catálogo, inventario, carrito y **checkout hospedado en Shopify**. Tienda: `homeashop.mx` hoy; **decisión Carla 2026-12-04: `homeashop.mx` no va a existir, la tienda se publica en homea.mx** (el checkout de Shopify irá en un subdominio de homea.mx, p. ej. `checkout.homea.mx`; ver PLAN-DE-FASES Fase 5).
- **Diseño:** tokens del design system (`tokens.css`) → CSS/estilos del front-end (CSS Modules o Tailwind, por definir).
- **Formularios/leads:** formulario propio en el front-end → **KOMMO** (API/webhook).
- **Lead alto-ticket vs compra directa:** lógica en el front-end + tags/colecciones de Shopify → botones "Cotizar" (Fase 1) vs "Comprar" (Fase 2, controlado).
- **WhatsApp:** botón/flotante propio.
- **CRM / leads:** KOMMO
- **Infra/DNS:** GoDaddy (DNS) → **apuntar `www.homea.mx` a Vercel** (CNAME/A). Shopify queda como API + checkout.
- **Analítica:** GA4 + Meta Pixel/CAPI, **inyectados desde el front-end** (tracking limpio, sin GTM heredado).
- **SEO técnico (propio):** `sitemap.ts`, `robots.txt`, canónicos (Metadata API), JSON-LD, redirects 301 en `next.config.js`/`vercel.json`.
- **Buscador del catálogo (lupa del nav):** capa propia (`components/BuscadorOverlay.tsx` → `/api/buscar` → `lib/shopify/buscar.ts`) con autocompletado en línea. **Consulta Shopify en vivo** (`search` de la Storefront API, canal Headless, desde 2026-10-13): solo aparece lo publicado y una marca nueva se busca al instante, sin regenerar índices. `data/catalogo-index.json` (`node scripts/build-search-index.mjs`) queda solo como respaldo cuando no hay token (desarrollo sin `.env.local`) y para el carrito simulado.
- **Redirects OXATIS → sitio nuevo:** `proxy.ts` (301) lee `data/redirects/oxatis-map.json`, que se regenera en cada build (`prebuild`, consulta Shopify): ficha `/producto/{sku}` si el modelo está publicado, si no su modelo nuevo o el similar publicado (`data/redirects/oxatis-similares.json`), la página de su marca o el listado de su familia (con `?tipo=`); las líneas que ya no se venden (jardín, muebles, pasto artificial…) responden **410**; PDFs a Shopify Files cuando tengan `url` en `data/listas-precios.json` / `data/redirects/pdfs-legacy.json`. ⚠️ **Cuando cambie el maestro de catálogo hay que volver a correr** `MAESTRO_XLSX=… python3 scripts/build-oxatis-map.py`. Detalle: `docs/PLAN-REDIRECTS-MIGRACION.md` §6.
- **Imágenes:** producto → **Shopify CDN** (vía `next/image` con loader); editoriales → **Vercel/`next/image`**. Optimización siempre (AVIF/WebP, `srcset`, lazy, hero `priority`) + **nombres de archivo SEO** (descriptivos, trends). Detalle: `docs/ESTRATEGIA-IMAGENES.md`.
- **Dominio:** `www.homea.mx` (se conserva — activo de autoridad SEO).

## 5. Design System — v2 (junio 2026, handoff de claude.ai/design)

**Versión vigente: v2.** Tokens en `preview/tokens-v2.css` (copiados del handoff). Sistema: superficies **bone `#F7F3EC` / greige `#ECEAE3` / espresso `#1E1914` / negro `#0A0A0A`**; acento único **oro champagne `#BD9B5E`** (`#76603B` para texto AA); tipografía **Newsreader (serif, display/H1/H2, con un acento en itálica) + Montserrat (UI, eyebrows 600/13px/0.22em)**, y **HK Grotesk** (Hanken Grotesk, token `--font-cifras`) solo para precios, % de descuento y modelo/SKU; los demás números, la línea/serie y la marca van en Montserrat (decisión Carla, 2026-10-30); esquinas vivas (radius 0); doctrina de **precisión** (cifras tabulares, tablas `.spec`, sistema `·`); motion contenido (reveals 700ms, lift −4px, subrayado flecha 28→44px).
- Carpeta v1 (obsoleta como referencia visual): `/Users/carlaarteaga/Documents/Homea Design System`.
- Fotografía real de marcas: `/Users/carlaarteaga/Library/CloudStorage/OneDrive-Homea/HOMEA ONE DRIVE/PUBLICIDAD/DISEÑO 2026/FOTOS MARCAS/` (curadas y optimizadas en `preview/assets/photos/`).
**No inventar colores, tipografías ni espaciados fuera de los tokens v2.**

## 6. Regla de oro del proyecto: NO PERDER SEO

Migramos de OXATIS → Next.js conservando el dominio `homea.mx`. El riesgo #1 es perder el posicionamiento orgánico. Toda decisión de URLs, contenido y publicación se valida contra el **Playbook de Migración SEO** (`docs/PLAYBOOK-MIGRACION-SEO.md`). Capturar la línea base ANTES de construir.

## 7. Documentos del proyecto

- `docs/PLAN-DE-FASES.md` — las 6 fases y su estado.
- `docs/PLAYBOOK-MIGRACION-SEO.md` — checklist accionable de migración (la columna vertebral SEO).
- `docs/DIA-DE-MIGRACION.md` — **paso a paso del día del cambio de dominio** (OXATIS → Vercel): antes, el día en orden, plan de regreso y las semanas después; incluye `checkout.homea.mx` para Shopify.
- `docs/PLAN-REDIRECTS-MIGRACION.md` — plan de redirects 301 (estructura Google, reglas de mapeo, Tier 1–2).
- `docs/BLOQUEO-DE-VENTA.md` — **la venta en línea está bloqueada mientras se hacen pruebas** (2026-12-29): interruptor `VENTA_ABIERTA`, versión de referencia de qué se podía comprar y cómo reabrir.
- `docs/PENDIENTES-CARRITO-SHOPIFY.md` — **qué falta para que el carrito hable de verdad con Shopify**: los 4 pendientes de configuración (token Headless, token Banxico, `CRON_SECRET`, quitar la contraseña de la tienda), el riesgo de moneda y cómo verificar cada uno. Leer ANTES de mergear o de dar por buena la integración.
- `docs/PDFS-OXATIS-PENDIENTES.md` — PDFs en Shopify Files: §0 catálogos vigentes por marca (78/85 marcas con PDF publicado, cuáles faltan, qué borrar en Shopify; se limpian con `scripts/preparar-pdfs-marca.py`), los que esperan aprobación de Carla y los que ya murieron en OXATIS (con enlaces Wayback).
- `docs/HANDOFF-INVENTARIO-DIARIO.md` — **inventario diario de bodega → stock en Shopify**: dónde deja MAESTRO PRECIOS el cruce por modelo y la revisión de errores de cada día hábil, qué columnas leer, el freno de calidad y cómo recalcular el stock vendible desde el Excel antes de tocar Shopify.
- `docs/MARCAS-CANAL-Y-DESCUENTOS.md` — qué marcas van a Shopify (catálogo y filtros) y cuáles solo como PDF en su página de marca, más el descuento Shopify (PLATA) de cada una. Sin costos ni márgenes, porque el repo es público.
- `docs/SEARCH-AND-DISCOVERY-FILTROS.md` — paso a paso para activar los filtros `filtros.*` en la app Search & Discovery de Shopify (qué filtros, en qué orden, cómo comprobarlo).
- `docs/PAGINAS-DE-MARCA.md` — `/marcas/<slug>`: una página por marca (77) desde `data/marcas.json`. Cómo agregar una marca y qué cambiar cuando llegue el catálogo.
- `docs/ESTRATEGIA-IMAGENES.md` — dónde se almacenan las imágenes (producto→Shopify CDN, editoriales→Vercel/`next/image`), optimización de carga y **nomenclatura SEO de archivos** (descriptiva + trends de búsqueda).
- `docs/GUIAS-BLOG-SHOPIFY.md` — **los artículos de Guías se escriben y publican en el blog "Guías" de Shopify** (2026-10-14): etiquetas que los ubican, URL que resulta, cómo se refrescan. 16 guías publicadas (una por subcategoría/macro).
- `docs/COLORES-POR-MARCA.md` — círculos de color en tarjeta (hover cambia la foto, clic cambia la tarjeta), ficha y filtro Color. **Al cargar una marca con modelos en varios colores:** `scripts/grupos-color.py <marca> --aplicar` + muestras en `lib/coloresModelo.ts`.
- `docs/CATALOGACION-CAMPANAS.md` — **filtro Diseño de campanas**: se decide por la forma en la foto, no por el nombre del proveedor (tabla con ejemplos). Usarla al cargar campanas de cualquier marca.
- `docs/PATRON-PROXIMAMENTE.md` — **patrón "Próximamente"** para secciones en construcción (contenido borroso + tarjeta dorada que sigue el scroll). Estilos y JS ya son globales: solo se copia la plantilla.
- `docs/PATRON-FICHAS-TIPO.md` — patrón "Planos de cocina": fichas de tipo de producto en Guías (diagrama de línea + hover puertas abiertas). Referencia: Refrigeradores. **Usar este patrón al definir los tipos de cada categoría nueva.**
- `docs/FASE1-CONCEPTO-Y-SECCIONES.md` — concepto + arquitectura de secciones de la landing.
- `docs/FASE1-ANALISIS-Y-SECCIONES.md` — análisis (auditoría+benchmark) + secciones por plantilla (7 plantillas).
- `auditoria-sitio-actual/` y `benchmark-competencia/` — auditoría del sitio actual + benchmark de competencia/proveedor.
- `wireframe/` — esqueleto vacío (HTML) por plantilla: home, PLP, PDP, B2B, marcas, quiénes-somos/showroom, contacto.
- `preview/` — **diseño navegable de alta fidelidad** (7 plantillas) sobre el design system real; **base para construir el front-end Next.js** (no un tema Shopify). Abrir `preview/home.html`.
- `seo-data/` — datos reales: inventario URLs, análisis GSC y GA4, exports.
- `docs/SKILLS-Y-HERRAMIENTAS.md` — qué skills/MCP usamos y cuáles crear, con su justificación.

## 8. Estado actual

- [x] Contexto y arquitectura definidos
- [x] Documentación base creada
- [x] Infra confirmada: GoDaddy (DNS) + OXATIS (sitio); coexisten homea.mx y homea.oxatis.com
- [🟡] **Fase 0 — Descubrimiento y blindaje SEO** ← en curso
  - [x] GSC: propiedad `https://www.homea.mx/` verificada
  - [x] **Inventario de URLs** (3,358) → `seo-data/INVENTARIO-URLS.md`
  - [x] **Línea base GSC** (16 meses, ~56.5k clics) → `seo-data/ANALISIS-GSC.md`
  - [x] **GA4** (landings+ads, 18k sesiones, $0 revenue=lead-gen) → `seo-data/ANALISIS-GA4.md`
  - [~] GA4 + limpieza GTM → **DIFERIDO a Fase 3** (decisión Carla: no instrumentar OXATIS; tracking limpio en la landing nueva)
  - [ ] Recuperar propiedad GSC antigua (`YA886D...`) — prioridad BAJA (no da más histórico; GSC tope 16 meses)
  - [ ] Captura competitiva ARTEXA (opcional, alimenta Fase 1)

**Decisión Carla (2026-06-04):** trabajar con la información ya disponible (inventario + línea base GSC), sin recabar/instrumentar más en el sitio viejo. Avanzar a estrategia/construcción.

**Decisión Carla (2026-06-10):** **PIVOT de arquitectura** → front-end propio en **Vercel (Next.js)** + **Shopify solo ecommerce** (Storefront API). Se revierte "TODO EN SHOPIFY". Ver Sección 3. 3 productos de prueba creados en Shopify (`homeashop.mx`) como Draft para validar estructura de datos/filtros.
  - [ ] Captura competitiva HOMEA vs ARTEXA
  - [ ] Mapa 301 priorizado (esqueleto ahora; URLs nuevas en Fase 4)

## 9. Skills y MCP disponibles para este proyecto

- **Ya instaladas (Homea):** `homea-marketing`, `homea-sales`, `homea-operaciones`
- **Generales útiles:** `frontend-design`, suite `design`, suite `marketing` (incl. `seo-audit`, `competitive-brief`), `skill-creator`
- **MCP conectados:** Shopify (Admin API), Meta Ads, Supermetrics, Canva, Gamma, Chrome (navegador)
- Detalle y skills a crear: ver `docs/SKILLS-Y-HERRAMIENTAS.md`

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
