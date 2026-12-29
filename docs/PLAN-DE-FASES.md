# Plan de Fases — Landing HOMEA

> **Arquitectura (actualizado 2026-06-10): HEADLESS.** Front-end propio en **Next.js** publicado en **Vercel** (`www.homea.mx`); **Shopify solo como ecommerce** vía Storefront API (catálogo, carrito, checkout hospedado). Ver `CLAUDE.md §3`. Sustituye la ruta previa "TODO EN SHOPIFY".

Estado: 🔵 pendiente · 🟡 en curso · ✅ hecho

---

## ✅ Fase 0 — Descubrimiento y blindaje SEO
*La fase que evita perder posicionamiento. Va primero, sí o sí.*

- [x] **Contexto Homea** documentado (`CLAUDE.md`).
- [x] **Accesos confirmados:** GSC `https://www.homea.mx/` verificado; hoy sirve OXATIS (coexisten `homea.mx` y `homea.oxatis.com`).
- [x] **Línea base SEO:** export GSC 16 meses (~56.5k clics) → `seo-data/ANALISIS-GSC.md`; GA4 → `seo-data/ANALISIS-GA4.md`.
- [x] **Inventario de URLs** (3,358) → `seo-data/INVENTARIO-URLS.md` + borrador del **mapa 301** → `docs/PLAN-REDIRECTS-MIGRACION.md`.
- [ ] Captura competitiva HOMEA vs ARTEXA (opcional, baja prioridad).

**Entregable:** ✅ línea base SEO + inventario + mapa 301 borrador. **(Decisión Carla 2026-06-04: avanzar con lo disponible, no instrumentar OXATIS.)**

---

## ✅ Fase 1 — Estrategia de conversión y arquitectura
- [x] **Análisis** (auditoría + benchmark) → `docs/FASE1-ANALISIS-Y-SECCIONES.md`.
- [x] **Concepto + secciones por plantilla** (7 plantillas), modelo híbrido lead alto-ticket vs. compra directa.
- [x] **Design system v2** definido (bone/greige, Newsreader+Montserrat, oro champagne) → `preview/tokens-v2.css`.
- [x] Lógica **"Cotizar" (Fase 1) vs "Comprar" (Fase 2)** definida en el diseño.

**Entregable:** ✅ mapa de secciones + design system v2 + concepto.

---

## ✅ Fase 2 — Diseño navegable (preview de alta fidelidad)
- [x] **7 plantillas** construidas sobre el design system v2: home, PLP (colección), PDP (producto), B2B/Proyectos, marcas, quiénes-somos/showroom, contacto.
- [x] **Fotografía real** de marcas integrada (Sub-Zero, Wolf, Miele, Thermador, Monogram + proyectos propios) desde OneDrive → `preview/assets/photos/`.
- [x] Interacciones: hero rotativo, nav claro→oscuro, reveals, filtros, tablas de specs.
- [x] **Preview offline autocontenido** (`preview/offline/`) para revisión sin servidor.
- [ ] Ajustes finales de diseño según feedback de Carla (en curso).
- [ ] ⏸ **EN PAUSA (Carla, 2026-11-18): no se rehace por ahora.** **Rehacer la página de Garantías** (`/garantias-instalacion`) — pendiente marcado por Carla el 2026-07-27. Ya está enlazada desde el nav (botón "Garantías"), pero el contenido/diseño se queda corto: hero con mucho aire vacío, banda "¿Caso abierto o una urgencia?" en gris plano fuera del sistema v2 y formulario de solicitud sin trabajar. Falta definir con Carla el alcance (qué debe comunicar y qué hace el formulario).

> 🔁 **Recordatorio de respaldo (Carla):** aunque el sitio **aún NO está publicado**, **subir `test` → `main` de vez en cuando** (`git push origin test:main`) para mantener `main` como copia segura del avance. Hacerlo después de cada bloque de cambios del preview.

**Entregable:** ✅ preview navegable aprobado = base visual para construir el front-end. ← **AQUÍ ESTAMOS**

---

## 🟡 Fase 3 — Front-end Next.js en Vercel + SEO técnico propio
*Traducir el preview a una app real. El SEO técnico lo construimos nosotros (Shopify ya no lo da).*

### 3.1 Proyecto base
- [ ] Crear proyecto **Next.js (App Router)** partiendo de `/preview`; tokens v2 → CSS Modules/Tailwind.
- [ ] Componentizar: Nav, Hero, mega-menú, PLP, PDP, formularios, footer.
- [ ] Desplegar en **Vercel** (dominio temporal) con **SSR/SSG/ISR** (obligatorio por SEO).
- [ ] **Rendimiento de imágenes** (ver `docs/ESTRATEGIA-IMAGENES.md`): `next/image` con loader a **Shopify CDN** para producto; hero con `priority` (es el LCP); lazy-load en el resto; AVIF/WebP + `srcset`.

### 3.2 Conexión Shopify (headless)
- [ ] Crear **app personalizada / canal Headless** en Shopify → **token privado** Storefront API.
- [ ] **Proteger con contraseña** la tienda `homeashop.mx` (no indexable) — *Opción A, pendiente de activar.*
- [x] Traer productos vía Storefront API — hecho con el catálogo Gaggenau (`lib/shopify/catalogoVivo.ts`). Los 3 productos de prueba de junio (Sub-Zero, Wolf, Miele, en borrador) se **borraron** de Shopify el 2026-10-13: ya no quedan piezas ficticias.
- [ ] ⭐ **Conectar el PLP de Refrigeradores a productos reales** (pendiente Carla, 2026-07-29).
  La página `/productos/cocina-y-bar/refrigeracion/refrigeradores` ya está completa
  de interacción: el mosaico de subcat.3 marca el tipo elegido, refleja el filtro
  en la barra lateral, lleva el estado en la URL (`?f=<tipo>`) y baja solo al
  catálogo. **Lo único que falta son los productos**: hoy la rejilla muestra
  placeholders. Al cargar el catálogo hay que (a) sustituir los placeholders por
  las tarjetas reales de Shopify vía Storefront API, (b) traducir `?f=<tipo>` al
  filtro de Shopify (metafield `facetas.instalacion` / `facetas.diseno` según el
  eje del tipo) y (c) actualizar el contador "N piezas en línea". El resto de los
  filtros de la barra (`lib/filtrosPlp.ts`) se conectan en el mismo paso.

### 3.3 SEO técnico (lo construimos nosotros)
- [ ] **Redirects 301** del mapa → `next.config.js`/`vercel.json`.
- [ ] **`sitemap.xml`** propio + **`robots.txt`** propio.
- [ ] **Canónicos** y metadatos por página (Metadata API).
- [ ] **JSON-LD** (Product, BreadcrumbList, Organization, LocalBusiness/Querétaro, FAQ).

### 3.4 Tracking + leads (limpio desde día 1)
- [ ] **GA4** + **Meta Pixel/CAPI** inyectados desde el front-end (sin GTM heredado). *Pixel de Meta y GA4 ✅ 2026-12-04 (ver 3.5); falta CAPI.*
- [ ] Preservar audiencias de remarketing.
- [~] ~~**Formulario de leads → KOMMO** (API/webhook).~~ **KOMMO descartado (decisión Carla, 2026-09-25): no le funciona.**
- [x] ⭐ **Lista de correos en Shopify, sin costo extra (2026-09-25).** El campo de correo del formulario de Contacto (punto 6, con casilla de consentimiento) publica en `/api/lead` → `lib/shopify/admin.ts` → `customerCreate` con `emailMarketingConsent`. Los contactos quedan como **clientes de Shopify**, que es la lista que usa **Shopify Messaging** (antes Shopify Email): **10,000 correos gratis al mes** en el plan Basic de HOMEA, luego $1 USD por cada 1,000. Verificado en el Help Center, no de memoria. Se descartaron Neon/Supabase/Resend por no añadir proveedor ni factura.
  - [x] ~~**PENDIENTE (Carla):** crear la app en el **Dev Dashboard** (ver 3.4 ter) con permisos `write_customers` y `read_customers`, instalarla en la tienda y poner `SHOPIFY_ADMIN_CLIENT_ID` y `SHOPIFY_ADMIN_CLIENT_SECRET` en `.env.local` y en Vercel (3 entornos). Sin eso, `/api/lead` no guarda nada: solo deja el correo en el log del servidor y avisa.~~ **Hecho 2026-09-25.**
  - [ ] Cuando se migre al CRM definitivo **solo se toca `app/api/lead/route.ts`**: el formulario no cambia. La lista se saca del admin de Shopify en CSV.
- [ ] Botón/flotante **WhatsApp** → `https://api.whatsapp.com/send/?phone=524461446318` (cel. 446 144 6318). **Ya implementado en el preview** en las 7 plantillas.

### 3.4 bis Newsletter: recabar correos y mandarlos ⭐ NUEVO (2026-09-25)
*Sustituye a KOMMO. La lista y el envío ya están pagados con el plan de Shopify.*

**Dónde vive la lista.** Los contactos son **clientes de Shopify con consentimiento
de marketing**, que es exactamente la lista que lee **Shopify Messaging** (antes
Shopify Email): **10,000 correos gratis al mes** en el plan **Basic** de HOMEA,
después $1 USD por cada 1,000 (verificado en el Help Center). Manda correo, SMS y
WhatsApp desde el admin. Hoy la tienda tiene **0 clientes**: la lista arranca limpia.

**Recabación — dónde se pide el correo:**
- [x] **Contacto** — punto 6 del formulario de cotización: correo + casilla de
  consentimiento. Publica en `/api/lead`.
- [ ] **Guías / blog** — bloque de suscripción al final de cada artículo y en el
  índice de `/guias`. Mismo endpoint, `origen: "guias"` (o el slug del artículo)
  para saber **qué contenido trae lista**. Es el complemento natural de la cadencia
  quincenal de la **Fase 6**: se publica un artículo, se capta, se remarca.
- [ ] Evaluar un tercer punto: pie de página del sitio (alcance máximo, contexto mínimo).

**Consentimiento y legal — no es opcional:**
- [x] Casilla de consentimiento **marcada por defecto (decisión Carla, 2026-09-25)**:
  "Quiero recibir novedades, catálogos y ofertas de HOMEA por correo. Puedo darme de
  baja cuando quiera. *Aviso de privacidad*" (enlace). Se guarda como `SUBSCRIBED` /
  `SINGLE_OPT_IN`; si la desmarca, el contacto se guarda **sin** consentimiento de
  marketing y no entra a campañas. La nota bajo el botón dice que los datos se usan
  para la cotización y, si la casilla queda marcada, para novedades.
- [x] **Conexión probada (2026-09-25):** app "HOMEA Sitio Web" del Dev Dashboard
  instalada; credenciales en `.env.local` y en Vercel (Production + Preview). Un
  envío real desde `/contacto` creó el cliente en Shopify con etiquetas
  `contacto` + `homea.mx` y estado `SUBSCRIBED`.
- [x] **Aviso de privacidad** (2026-09-25): el texto vive en **Shopify** (Configuración →
  Políticas; lo usa también el checkout) y el sitio lo pinta en `/aviso-de-privacidad`
  por Storefront API (`lib/shopify/politicas.ts` + `components/PaginaPolitica.tsx`,
  revalidación diaria). Igual con `/terminos`. Enlazado desde la casilla de Contacto
  y el pie de página. **Para cambiarlo se edita en Shopify, no en el código.**
  - [x] Correo de contacto del aviso: se queda `administracion@homea.mx` (Carla, 2026-09-25).
  - [ ] Enlazarlo también en cada punto de captura nuevo (bloque de Guías).
- [ ] Baja funcional: Shopify Messaging mete el enlace de baja, pero hay que
  verificarlo en el primer envío real.
- [ ] Decidir si se sube a **doble opt-in** (`CONFIRMED_OPT_IN`) cuando el volumen
  crezca: mejora entregabilidad a costa de perder parte de las altas.

**Envío — lo que falta para mandar la primera campaña:**
- [ ] Instalar **Shopify Messaging** en el admin y verificar el dominio remitente
  (SPF/DKIM de `homea.mx`) — sin eso, Gmail y Outlook mandan todo a spam.
- [ ] ⭐ **PENDIENTE (Carla, 2026-09-25): correo de bienvenida automático** al suscribirse.
  Se arma en Shopify Messaging → Automatizaciones, disparado por "cliente suscrito a
  marketing por correo". Aplica a los contactos del sitio (`/api/lead`) y del checkout.
- [ ] Activar la casilla de marketing **en el checkout de Shopify** (Configuración →
  Pantalla de pago → Suscripción a marketing → Correo electrónico): hoy está en "No
  mostrar", así que quien compra no entra a la lista. Es independiente del formulario
  del sitio, que ya guarda el consentimiento por API.
- [ ] Segmentar por las etiquetas que ya manda `/api/lead` (`contacto`, `guias`, …).

**Cambio futuro de herramienta:** la lista se exporta en CSV desde el admin de
Shopify y **solo se toca `app/api/lead/route.ts`**. El formulario no se entera.

### 3.4 ter App de Shopify: qué desbloquea y qué NO ⭐ NUEVO (2026-09-25)

**Hay que crearla en el Dev Dashboard, no en el admin.** Desde el 1 de enero de 2026
las apps personalizadas se crean y administran en el **Dev Dashboard**; las que se
creaban dentro del admin ("Develop apps") quedaron como legacy. **Y la diferencia no
es cosmética:** el acceso a datos personales de cliente **Nivel 2** (nombre, correo,
teléfono, dirección) es *"siempre disponible"* para una **custom app del Dev
Dashboard**, pero *"varía según el plan"* para una **admin created custom app** — y
el plan **Basic no tiene Nivel 2**. Creada por el camino equivocado, **el guardado de
correos no funcionaría**.

**Lo que la app SÍ desbloquea:**
- [ ] **Acceso a la Admin API** → guardar correos (`/api/lead`, ya construido) y, en
  Fase 4, subir/actualizar catálogo y precios desde SAE por script. **Ojo con la
  forma de autenticar:** desde 2026 ya no existen las apps del admin que entregaban
  un token fijo `shpat_…`. Una app del Dev Dashboard que actúa sobre la propia
  tienda usa **client credentials grant**: el servidor cambia `client_id` +
  `client_secret` por un token que **caduca a las 24 h** y se renueva solo. Por eso
  en el `.env` hay credenciales, no un token (`lib/shopify/admin.ts`).
- [ ] **Webhooks** → `products/update` y `inventory_levels/update` a un endpoint del
  sitio para **revalidar la ficha en Vercel** (ISR on-demand). Con ~16k productos
  esto deja de ser un lujo: es la única forma de que un cambio de precio o de
  existencia se vea sin reconstruir el sitio. Ya hay `SHOPIFY_REVALIDATION_SECRET`
  reservado en `.env.example`.
- [ ] **Shopify Flow** (triggers/acciones) para automatizar avisos internos.

**Lo que la app NO puede dar, y conviene no perseguir:**
- ❌ **"Productos más clickeados".** El sitio es **headless**: Shopify solo ve lo que
  pasa por el **checkout**. Las visitas y los clics de `homea.mx` **nunca llegan a
  Shopify** (el web pixel solo funciona en el Online Store de Shopify, que aquí no
  se usa). Ese dato sale de **GA4** (Fase 3.5) o de nuestro propio registro de eventos.
- ❌ **Dashboard de ventas dentro de una app.** El admin de Shopify ya trae Analytics;
  rehacerlo en una app embebida es trabajo sin ganancia.
- ⚠️ **`npm init @shopify/app@latest` arma un proyecto de app embebida completo**
  (React Router + OAuth + hosting propio). Para lo que HOMEA necesita hoy —un token y
  webhooks— es desproporcionado y mete una segunda aplicación a mantener. Solo vale
  la pena si algún día se quiere **interfaz dentro del admin de Shopify**.

**Propuesta para los tableros (pendiente de decisión):** un **panel interno en el
propio sitio** (ruta protegida), no una app embebida, porque los números viven en dos
lados y hay que juntarlos: ventas y stock por **Admin API**, comportamiento del sitio
por **GA4**, y leads/suscriptores por la lista de Shopify. Es lo único que hoy no
existe en ninguna herramienta.

### 3.5 Google Ads + rastreo de clicks (conversiones) ⭐ NUEVO
*Cada clic relevante debe ser rastreable a la cuenta de Google de HOMEA.*
- [x] **Acceso de Claude a GA4 y Search Console por API — FUNCIONA (2026-12-04).** GA4 propiedad `498016637` (Data API) y GSC `https://www.homea.mx/` (usuario restringido), probados. Sin proveedores intermedios (Carla descartó Supermetrics): una cuenta de servicio de **solo lectura** de Google Cloud que lee las dos. Pasos de Carla:
  1. console.cloud.google.com (con la cuenta de Google dueña de GA4) → proyecto nuevo `homea-analytics`.
  2. **APIs & Services → Library** → activar **Google Analytics Data API** y **Google Search Console API**.
  3. **IAM & Admin → Service Accounts → Create service account** `claude-lector` (sin roles) → pestaña **Keys → Add key → JSON** → se descarga la llave.
  4. ✅ **2026-12-04: llave guardada** en OneDrive `HOMEA/PAGINA WEB/PAGINA NUEVA 2026/ACCESOS/google-lector.json` (proyecto `homea-analytics`, cuenta `claude-lector@homea-analytics.iam.gserviceaccount.com`). Los scripts la leen de ahí (variable `GOOGLE_LECTOR_JSON` si se mueve). **Nunca dentro del repo** (es público) ni pegada en el chat. Si se filtra: Google Cloud → la cuenta de servicio → Claves → borrarla y crear otra.
  5. GA4 → **Administrar → Gestión de acceso a la propiedad → +  Agregar usuarios** → correo de la cuenta de servicio (`claude-lector@homea-analytics.iam.gserviceaccount.com`, copiado tal cual), rol **Lector**, sin notificar.
  6. Search Console (propiedad `https://www.homea.mx/`) → **Configuración → Usuarios y permisos → Agregar usuario** → el mismo correo, permiso **Restringido**.
  7. GA4 → **Administrar → Detalles de la propiedad** → pasar el **ID de la propiedad** (solo números) y el **ID de medición** `G-…` (Flujos de datos → Web).
  Luego Claude: script en `scripts/` que lea la llave de esa ruta y saque páginas de destino, fuentes, eventos (GA4) y consultas/páginas (GSC); (GA4 ya instalado en `window.homeaMedir`, app/layout.tsx). Si Google Cloud dice que la creación de llaves está bloqueada por política de la organización (`iam.disableServiceAccountKeyCreation`), avisar: se usa otro método de acceso.
- [x] **Pixel de Meta instalado (2026-12-04).** Pixel `261643274699210` (negocio HOMEA INNOVANDO TU HOGAR; no recibía eventos desde el 22-feb-2025). Etiqueta en `app/layout.tsx`, solo con "Aceptar" en el aviso de cookies. Eventos: PageView (también al navegar), ViewContent (ficha), AddToCart, InitiateCheckout (botón al checkout), Lead (todo clic a WhatsApp y la pre-cotización), CompleteRegistration (newsletter). Los componentes llaman `medir()` de `lib/medicion.ts`. Pendiente: **API de Conversiones** (token que Carla genera en el Administrador de eventos y guarda directo en Vercel como `META_CAPI_TOKEN`).
- [x] **GA4 + Google Ads instalados (2026-12-04).** GA4 `G-RHTB1WW5ZN` (flujo web de homea.mx; se llamaba "LP Concept 2024") es un destino DENTRO de la etiqueta combinada de Google Ads `AW-10961935119`: `gtag/js?id=G-…` da 404, se carga `AW-10961935119` y su config trae GA4 (igual que el GTM de OXATIS `GTM-K2VNM5PH`). Consent Mode v2 con el aviso de cookies. Eventos GA4: page_view (medición mejorada), view_item, add_to_cart, begin_checkout, whatsapp_click, sign_up.
- [x] **Conversión de Google Ads del clic a WhatsApp** = etiqueta `AW-10961935119/FOtcCJC8nIMcEI-2h-so`, la misma que dispara hoy el GTM de OXATIS (clic a api.whatsapp). Solo se envía en `*.homea.mx` (las pruebas en vercel.app/localhost no cuentan). La otra conversión del GTM viejo (`AVytCPrz7IMZEI-2h-so`, envío de formulario en páginas con "contacto") NO está replicada: decidir en el corte si se reemplaza.
- [ ] Quitar la doble medición de promociones.homea.mx: manda sus visitas a su flujo (`G-YFDJQ840TR`) Y al de homea.mx vía `GTM-K2VNM5PH` (~3,200 sesiones/28 días infladas en el flujo de homea.mx). Se arregla en el repo de promociones.
- [ ] **Evento `whatsapp_click` → marcar como CONVERSIÓN** en GA4 e importarlo a Google Ads. *El disparo ya está cableado en el preview (`v2.js`): cada clic de WhatsApp empuja `whatsapp_click` a `dataLayer` y a `gtag` con `data-label` (`wa_float`, `wa_contacto_directo`). Solo falta inyectar GA4/Ads para que registre.*
- [ ] Marcar también como conversión: envío de formulario (lead→KOMMO), clic en "Cotizar"/"Agendar", clic-a-llamar del teléfono de oficina.
- [ ] Verificar con **Tag Assistant / GA4 DebugView** que cada clic llega a la cuenta antes de invertir en campañas.
- [ ] Actualizar **destino de las campañas de Google Ads** a la nueva landing (`www.homea.mx` en Vercel) en el corte de migración (Fase 5).
- [ ] Marcar como conversión la **compra directa** (checkout Shopify, bajo ticket) → alimenta la **campaña de Shopping (Fase 4.6)** con valor de conversión (ROAS).

### 3.6 Adaptación a móvil y tablet ⭐ NUEVO (2026-09-09)
*Subido desde Fase 5: el rendimiento y la usabilidad móvil son LA oportunidad frente a OXATIS (0 URLs "Good" en móvil), y hoy el catálogo era inalcanzable desde la barra en celular.*
**Breakpoints canónicos** (se sustituyen los ~17 dispersos entre 560 y 1279 conforme se toca cada página): **640** móvil · **900** móvil grande / tablet vertical · **1024–1080** tablet. Todo dentro de `max-width`: el escritorio no cambia.
- [x] **Presentación del catálogo en el cajón (decisión Carla, 2026-09-10) — tres niveles:**
  0. La barra en **lista de texto** (Productos, Marcas, Proyectos, Ofertas, Guías, Herramientas, Garantías, Nosotros) más los botones de contacto. Cabe entera en una pantalla.
  1. Al tocar **Productos**, el **mosaico de fotos** de las 10 macrocategorías.
  2. Al tocar una macro, sus subcategorías y tipos otra vez en **lista de texto**.
  Los recortes del menú viven en `assets/photos/menu/` (660×300, 97 KB las 10) y se referencian con `data-menu-img` en cada `.mega-cat`. **No se descargan hasta entrar a Productos:** van en `data-src` y `avanzar()` los suelta al revelar el panel — con `src` puesto, el navegador los pedía al abrir el cajón aunque el panel estuviera fuera de pantalla por `transform`.
  **Pendiente de contenido:** las fotos de **Baños** y **Vapor y Sauna** no funcionan como banda horizontal (quedan casi vacías al recortar, y el recorte automático por contenido no lo salva); pedir dos tomas mejores del OneDrive.
- [x] **Cajón de navegación (móvil y tablet)** — el mega-menú se ocultaba a ≤1080px y "Productos" quedaba muerto: las 10 macrocategorías y sus ~180 enlaces eran inalcanzables desde la barra. Ahora la hamburguesa (visible ≤1080px, al final de la barra) abre un cajón de dos niveles que `v2.js` **construye leyendo el propio mega-menú** (sin lista duplicada que mantener). Incluye velo en tablet, bloqueo de scroll, foco y Escape.
- [x] **Scroll horizontal cerrado** — las 12 rutas miden 0px de desborde a 360, 390, 768, 1024 y 1440. Causas y arreglos: el PLP mantenía la rejilla de 2 columnas (filtros + productos) también en móvil porque el CSS de página se inyecta después de `theme.css` y ganaba sin media query; la fila de botones de garantías era `flex:none` y tomaba el ancho máximo de su contenido; en contacto y marcas un `display:flex` sin `flex-wrap` con dos botones `nowrap` fijaba 450px de contenido mínimo; el buscador de fichas de herramientas no cabía con input y botón en la misma fila; y a 360px el aire de la barra del nav empujaba la hamburguesa 9px fuera.
- [x] **Filtros del PLP en móvil** — apilados sobre la rejilla medían ~2 000px y el primer producto quedaba a ocho pantallas de scroll (y=3036). Ahora `v2.js` los envuelve en un desplegable "Filtrar" y el primer producto aparece a y=935. En escritorio el aside no cambia.
- [ ] **Pantallas de 320px** (iPhone SE 1.ª gen) — quedan desbordes en `/producto/[slug]` (26px), `/garantias-instalacion` (13px) y `/contacto` (8px). Decisión pendiente de Carla: se persiguen o se fija 360px como piso soportado.
- [x] **Pasada móvil de tamaños y densidad (2026-09-28)** — bloque "Fase 3.6 · Pasada móvil" al final de `styles/theme.css` y `preview/theme.css` (+ `styles/guias.css`, `preview/garantias-instalacion.html`, `preview/herramientas.html`). Todo dentro de `max-width`; el escritorio no cambia. Qué se corrigió:
  - **/marcas:** 92 tiles en una sola columna = 25 800px de página. Ahora 2 columnas en móvil (tile 167×89) y 3 en tablet → 13 300px.
  - **Reseñas Google (home):** el `<figure>` traía el margen UA de 40px por lado (tarjeta de 260px en 342, 650px de alto); ahora a todo el ancho (escenario 693 → 455px).
  - **Showroom (home):** etiqueta y dato apilados en el panel de cristal; menos aire.
  - **PDP a una columna (≤1080):** el CTA "Agregar al carrito / Cotizar" pasa **justo debajo del precio** (antes iba dos pantallas abajo, tras la tabla de specs). La equivalencia MXN se queda con el precio. Se agregó `class="pdp-cta"` a las 5 fichas.
  - **Botones:** `.btn` ya puede saltar de línea en móvil (ofertas: "Enviar cotización por WhatsApp" medía 374px en 342).
  - **PLP:** toolbar apilada; `<select>` de orden 17 → 44px; checkboxes 18px con label de 40px; paginador (`class="pager"` en 13 listados) ya no parte "01 / 01".
  - **Cabeceras con enlace (`.sec-head-row`):** apiladas (PDP "Completa la cocina").
  - **Herramientas:** las 3 secciones borrosas de "próximamente" medían ~4 000px; recortadas a 520px c/u con la tarjeta pegada (8 547 → 6 705px).
  - **Garantías:** correos partidos a media palabra en 2 columnas → `overflow-wrap`, tipografía compacta.
  - **Guías:** hero a `100svh` (sin salto por la barra del navegador) y buscador a todo el ancho.
  - **Áreas táctiles:** flecha del hero 30 → 44px, puntos del carrusel de reseñas con 44px invisibles, cierre del wishlist 44px.
  - Verificado: **0 px de desborde en 13 rutas a 390, 768 y 1024**; el cajón de navegación se abre bien.
- [ ] **Decisiones de diseño pendientes de Carla (móvil):**
  - Home "Todos tus espacios": 10 tiles a una columna de 293px = 2 900px de scroll. ¿Dos columnas (tile ≈ 170×200) o se deja el recorrido largo?
  - Barra utilitaria (tipo de cambio · Cuenta): texto de 10px y 38px de alto; es cosmética, pero "Cuenta" tiene 15px de área táctil.
  - PLP: la pista "Pasa el cursor por cada pieza · da clic para explorar" del hero interactivo se lee también en táctil.
  - Riel de subcategorías (PLP): en 390 solo caben 2 tiles de ~280px de alto; se podría compactar.
- [ ] **PDP y home** en móvil: altura del hero, carrusel, galería. *(El CTA de la ficha ya se movió; lo demás se ve bien en la pasada del 28/09.)*
- [~] **Pasada de tablet** (768–1024): sin desbordes en las 13 rutas (2026-09-28); marcas a 3 columnas; PDP con CTA bajo el precio. Falta revisar densidad de rejillas plantilla por plantilla.
- [ ] **QA final:** 375 · 390 · 414 · 768 · 820 · 1024, áreas táctiles ≥44px, `prefers-reduced-motion`, y verificación de que el escritorio quedó idéntico.
> **Cómo se audita:** con el dev server arriba, se cargan las rutas en iframes de ancho fijo y se mide `scrollWidth - clientWidth` por ruta, listando los elementos que sobresalen. Repetir tras cada bloque. Para **ver** una sección en móvil desde el panel del navegador: iframe de 390px de ancho desplazado por dentro (`contentWindow.scrollTo`) y captura; el scroll de la ventana principal sale en blanco.

### 3.7 Header nuevo ⭐ NUEVO (2026-10-08)
- [x] **Header de tres pisos** (`preview/home.html` + bloques "Header 2026-10-08" al final de `styles/theme.css`): barra negra no fija (Contáctanos ▾ · tipo de cambio | Ofertas exclusivas | redes), fila del logo centrado 44px y banda del nav (enlaces 11.5px repartidos, íconos a la derecha). Al hacer scroll la fila del logo se va con la página (nav sticky con top negativo, sin saltos) y aparece el logo pequeño a la izquierda; los botones no se mueven. Se quitó "Cuenta" (era `#`).
- [x] **Sin versión en inglés** (decisión Carla 2026-10-08): se evaluó `/en` y se descartó — las búsquedas en inglés son 0.3 % de los clics (GSC) y traducir ~16k productos en Shopify cuesta más de lo que aporta. No hay rutas `/en` ni botón de idioma.

**Entregable:** front-end en Vercel (dominio temporal), conectado a Shopify, con SEO técnico y **tracking de conversiones (incl. clicks de WhatsApp) verificado en GA4 + Google Ads**.

> La cuenta de Google Ads y el tracking que se montan aquí son el **cimiento** de la **campaña de Google Shopping** descrita en la **Fase 4.6** (esa depende de tener catálogo con datos+imágenes, por eso vive en Fase 4).

---

## 🔵 Fase 4 — Catálogo, ecommerce funcional y filtros
*El ecommerce no es la venta principal, pero **DEBE funcionar bien**. Escala: ~~25,000~~ → **~16,071 productos a Shopify** (68 marcas) + ~1,999 solo PDF, según la asignación por marca del 2026-09-21.*
*4.1 y 4.2 (datos + imágenes) pueden correr **en paralelo** desde ya (skill `homea-operaciones`).*

> ⭐ **DECISIÓN — Alcance de Shopify por macrocategoría (Carla, 2026-09-21).**
> **No todo el catálogo se sube a Shopify.** Solo van a la venta las categorías que son nuestro
> fuerte; el resto se presenta **únicamente como PDF**, por medio de botones en la página de cada
> marca (`/marcas/<slug>`), y se queda en el sitio por SEO.
>
> | Macrocategoría | Shopify (a la venta) | Solo PDF desde la página de marca |
> |---|---|---|
> | Cocina y Bar | ✅ toda | |
> | Exterior | ✅ solo **Asadores & Hornos** | **Alberca** |
> | Electrodomésticos menores | ✅ toda | |
> | Lavandería | ✅ toda | |
> | Aire acondicionado (antes Minisplits) | ✅ toda | |
> | Baños | | ✅ |
> | Vapor y Sauna | | ✅ |
> | Wellness | | ✅ |
> | Recubrimientos y Superficies | | ✅ |
> | Chimeneas & Calentadores | | ✅ |
>
> **Por ahora solo queda anotado; todavía no se cambia nada.** Se aplica en la limpia de marcas.
>
> - [ ] **Limpia de marcas + asignación**: a cada una de las 77 marcas de `data/marcas.json` se le
>   asigna si aparece en Shopify o solo como PDF. Una misma marca puede caer en los dos lados si
>   vende en categorías de ambos grupos (se resuelve marca por marca en la limpia).
> - [ ] **Qué hay que revisar cuando se aplique** (no antes):
>   - La depuración de 4.1 y el import de 4.3 se limitan a las macros de Shopify. El **~25k baja**:
>     hay que recalcularlo.
>   - Las macros que van solo como PDF no tendrán listado de productos ni carrito. Hay que decidir qué muestran su PLP y el
>     mega-menú (¿enlazan a las marcas o a los PDFs?) sin romper las URLs que ya rankean
>     (`docs/PLAYBOOK-MIGRACION-SEO.md`, `docs/PLAN-REDIRECTS-MIGRACION.md`: hoy el mapa de
>     OXATIS manda esos productos a su listado de familia).
>   - Botones de PDF en `/marcas/<slug>`: los PDFs se sirven desde Shopify Files
>     (`data/listas-precios.json`), igual que las listas de precios actuales.
>   - Buscador (lupa) e índice: decidir si los productos que solo van como PDF aparecen en el buscador y a dónde llevan.
>   - Google Shopping (4.6): el feed solo incluye las macros de Shopify.

> ⭐ **ASIGNACIÓN POR MARCA — canal web y descuentos (Carla, 2026-09-21, `MARCAS_HOMEA_SEP26_DESCUENTOS.xlsx`).**
> Detalle marca por marca (proveedor, línea SAE, productos, descuento, página actual y notas):
> **`docs/MARCAS-CANAL-Y-DESCUENTOS.md`**. **Esta lista manda sobre la tabla por macro de arriba.**
> Hay marcas de cocina o asadores que van solo como PDF (Kamado Joe, Masterbuilt, WPPO…). De Brizo,
> Delta y Axcent **solo se trabaja la línea de cocina** (Carla, 2026-09-21).
>
> - **SHOPIFY (68 marcas, ~16,071 productos tras la carga):** catálogo, filtros y carrito en Shopify; su
>   página de marca lleva listado de productos.
> - **SOLO PDF (25 marcas, ~1,999 productos + Jacuzzi, Clearlight, Onix y Firplak):** el botón de marca en `/marcas` abre `/marcas/<slug>` con
>   **el PDF**, sin filtro de productos de Shopify. La página existe por SEO. Son Fontana, Foster, Kalt, Poletti, Sapphire,
>   WPPO, Kamado Joe, La Cornue, Josper, Masterbuilt, Pizarro, Vass, Hergom, Hergom Diseño, Axor,
>   iDrain / iDrain Proyectos, Mr Steam, Nobili, TRES, Valsir, Artexa Bath, **Jacuzzi y Clearlight** (las saunas de
>   Artexa; no venían en el Excel y se agregaron el 2026-09-21), **Onix** (se queda) y **Firplak** (restaurada).
> - **ELIMINADAS (14):** Catalano, Duplash, Hansgrohe, Inda, Kaldewei, Keuco, Laufen, Kindred,
>   Ambiance, American Standard, Moen y **Saunas de Grupo 90** (descatalogadas el 2026-09-21: solo se
>   presentan las saunas de Artexa), más **Fortum y Steamist** (no venían en el Excel; su lista se retiró el 2026-09-21).
> - **Bajas posteriores:** Elkay (2026-10-06) y **La Cornue y U-Line (2026-10-08, Carla: "todo rastro e imagen")**,
>   con 301 en `marcasEliminadas` de `next.config.js`. Conteo vigente: **66 SHOPIFY · 23 SOLO PDF · 20 eliminadas ·
>   89 páginas de marca** (`docs/MARCAS-CANAL-Y-DESCUENTOS.md`). Pendiente en Shopify (a mano): borrar de Files
>   `lista-precios-u-line-jun-2026.pdf` y no cargar productos U-Line / La Cornue.
>
> **Descuento Shopify (PLATA) asignado. ⚠️ Se queda así por ahora (decisión Carla, 2026-09-21) y se va a
> modificar más adelante: revisarlo antes de cargar precios.** Las 5 marcas que el Excel marca debajo del
> margen mínimo también se quedan en 10%.
>
> | Descuento | Marcas SHOPIFY |
> |---|---|
> | **5%** | Faber, Lynx, Miele, Sedona, Supra, Tradewind, Viking |
> | **10%** | Alfa Forni, Alfresco, Artisan, Asko, Bertazzoni, Blanco, Blaze, Bosch, Brizo, Broil King, Café, Commodore, Cove, Coyote, Dawn, Delta, Dexa, Eclipse, Electrolux / Electrolux Icon, Elica, Falmec, Franke, Frigidaire / Gallery / Pro, Fulgor Milano, Gaggenau, Gessi, Hoshizaki, InSinkErator, Invisacook, Kele, Kraus, Monogram, Mont Alpi, Nantucket, Pitt, Schock, Scotsman, Smeg, Sub-Zero, Summit, Tecnolam, Teka (estufas económicas 5%), Thermador, Thor, Wolf |
> | **15%** | Axcent, Benessi |
> | **30%** | Acros, Easy, GE Profile, Haier, IEM, IO Mabe, KitchenAid, Mabe, Maytag, Whirlpool (validar margen con lista PPS) |
> | **PENDIENTE** | Peerless, The Galley (no están en la política de descuentos) |
>
> Marcas SOLO PDF con descuento: 10% para Axor, iDrain, Mr Steam, Nobili, TRES y Valsir (iDrain Proyectos: no
> aplica). Artexa Bath, Jacuzzi, Clearlight y Onix: pendiente. El resto: sin descuento asignado.
>
> 🔒 Los costos de proveedor, el flete y los márgenes están en el Excel y **no se copian al repo**, porque es público.
>
> - [ ] **Revisar los descuentos** con Carla antes de cargar precios a Shopify (por ahora se quedan como están,
>   la mayoría en 10%). Definir los 3 pendientes de SHOPIFY y Artexa Bath, validar los grupos Mabe y Whirlpool con la lista
>   PPS, y confirmar las excepciones (Teka estufas económicas, Viking Serie 3/6/Tuscany, Eclipse Value Line,
>   Sub-Zero/Wolf fuera de línea, Frigidaire parejas Pro) y las 5 marcas bajo el margen mínimo.
> - [x] **Marcas eliminadas fuera de todo el sitio** (2026-09-21): Hansgrohe, Keuco, American Standard y Moen perdieron
>   página, tile, enlace del mega-menú, fotos, logos y listas de precios (también la de Catalano). Las URLs viejas de sus
>   PDFs redirigen (301) a su categoría (`data/redirects/oxatis-manual.json`). La portada de la guía de Baños usaba una
>   foto Hansgrohe y se cambió por la de la categoría.
> - [x] **20 páginas de marca nuevas** (2026-09-21): 6 SHOPIFY (Kraus, Faber, Easy, IEM, Commodore, Nantucket) y
>   14 SOLO PDF (Fontana, Foster, Josper, Pizarro, Vass, Hergom, Hergom Diseño, TRES, Valsir, Artexa Bath, Jacuzzi,
>   Clearlight, Onix, Firplak). Hoy hay 92 páginas de marca (2026-09-22: + Catalano, Kaldewei, Treesse y Sauna Estilo de Grupo 90, SOLO PDF; − AXOR, TRES, Pizarro, Artexa Bath y Hergom Diseño, eliminadas). Las 92 llevan hero con texto propio (`data/marcas-hero.json`).
> - [x] **Plantilla SOLO PDF** (2026-09-21): `canal` en `data/marcas.json` (sale de `data-canal` del tile). Las marcas
>   `pdf` enseñan su PDF y la cotización por WhatsApp, sin listado ni filtros. Sin logo o sin foto, la página cae a
>   hero oscuro con el nombre.
> - [ ] **Arte de las marcas nuevas:** logos para las 18 que no tienen y fotos para las 17 sin foto (detalle en
>   `docs/MARCAS-CANAL-Y-DESCUENTOS.md`, columna *Arte*). Pedírselos a Carla (la carpeta de OneDrive ya no está
>   sincronizada en esta Mac).
> - [ ] **Confirmar categoría y gama de las marcas nuevas** (lista ❓ en `docs/MARCAS-CANAL-Y-DESCUENTOS.md`).
>   Vass (chimeneas, residencial), Onix (residencial) y Firplak (económica) ya las confirmó Carla.
> - [x] **Fortum y Steamist retiradas** (2026-09-21): sus listas salieron de `data/listas-precios.json` y las URLs viejas
>   de sus PDFs redirigen (301) a Baños y a Vapor y Sauna. Onix se quedó como SOLO PDF.
> - [ ] **Siguiente paso tras subir los catálogos — PDFs marca por marca** (decisión Carla, 2026-09-21): pedirle
>   a Carla el PDF vigente de cada marca, subirlo a Shopify Files y darlo de alta en `data/listas-precios.json`
>   (la página lo toma sola con `npm run marcas`). Orden: primero las marcas de **Cocina y Bar, Exterior,
>   Electrodomésticos menores, Lavandería y Aire acondicionado**; lo demás, después. Revisar cada PDF para que se
>   presente sin error.
>   - [x] **Catálogos vigentes cargados** (2026-09-22): 49 PDFs de `CATALOGOS VIGENTES` (OneDrive) limpios de
>     distribuidor y subidos a Shopify Files; **64 de 92 marcas** ya enseñan su PDF (hero "Ver catálogo oficial" →
>     `/listas-de-precios/<slug>.pdf`). Detalle, criterio y script: `docs/PDFS-OXATIS-PENDIENTES.md` §0.
>   - [x] **Bosch, Gaggenau, Thermador, InSinkErator y Coyote** subidos por indicación de Carla (sin leyendas "Dealer"/
>     "Confidential"; InSinkErator conserva "precios a distribuidor tipo A").
>   - [ ] **Faltan 28 marcas sin ningún PDF** (lista en `docs/PDFS-OXATIS-PENDIENTES.md` §0). Buscar el catálogo vigente.
>   - [ ] **Carla borra en Shopify Files 11 PDFs que ya no usa nadie** (lista en el mismo §0).
> - [ ] **Brizo, Delta y Axcent: solo la línea de cocina.** Al cargar su catálogo, excluir baño. Hoy sus páginas
>   todavía enlazan la categoría Baños: quitarla cuando se cargue el catálogo.
> - [ ] Que el buscador y el sitemap respeten `canal` cuando se conecten al catálogo real.
> - [ ] Recalcular la escala de la depuración (4.1) y del import (4.3) con las ~16k filas de las marcas SHOPIFY.
>
> 🔒 **RECORDATORIO — borrar del repo los documentos con información delicada** (Carla, 2026-09-21). El repo
> `Homeaamx/homea.mx` es **público**: cualquier costo, margen o lista de distribuidor que viva en la carpeta
> se puede descargar.
>
> - [x] **2026-12-08: fuera de la carpeta.** Se movieron a OneDrive `PAGINA NUEVA 2026/CATALOGO SHOPIFY (sacado del repo 2026-12-08)/` (copias verificadas byte a byte) y `.gitignore` ya bloquea `*.xlsx`, `*.xls`, `catalogo-shopify/import/` y `.carga/`. Eran:
>   `catalogo-shopify/01-DIAGNOSTICO-CATALOGO.xlsx` … `08-ARTEXA-REFERENCIA.xlsx`,
>   `catalogo-shopify/import/*.xlsx` y los CSV de import con precios. Traen precios de lista SAE, precios de
>   proveedor y claves SAE.
> - [x] ⚠️ **Prioridad: `catalogo-shopify/05-CRUCE-COCINAS-RESTO.xlsx` trae la lista de Mabe que el propio
>   archivo marca como COSTO.** Ya está publicada. Conviene sacarla antes, sin esperar a la carga.
> - [x] **2026-12-08: historial purgado** (`git filter-repo`: fuera todo `*.xlsx`/`*.xls`, `catalogo-shopify/import/` y el nombre de una clienta; push forzado de `main`, `test` y tags v0.4.0/v0.9.0; respaldo previo en OneDrive `PAGINA NUEVA 2026/RESPALDOS/repo-homea-antes-de-purgar-historial-2026-12-08.bundle`). **Falta (Carla):** pedir a GitHub Support que borre los commits viejos en caché y las refs de los PR 1–4 (primer commit afectado `92291dcd7d625f0c430a668f21bfb31e583bcdcd`). ✅ **JP ya borró su fork** (Carla 2026-12-14; verificado: `JP-GutierrezC/homea.mx` da 404 y el repo tiene 0 forks). Antes: **Además hay un fork público, `JP-GutierrezC/homea.mx` (2026-09-19), que también los trae** y no se limpia desde aquí.
>   Opciones: volver el repo **privado** (Vercel sigue desplegando igual) o purgar el historial (`git filter-repo`,
>   reescribe todos los commits). Lo decide Carla.
> - [ ] Regla desde ya: **ningún Excel con costos, márgenes o listas de distribuidor entra al repo.** Trabajarlos en
>   OneDrive. `MARCAS_HOMEA_SEP26_DESCUENTOS.xlsx` nunca entró.

### 4.1 Preparación / homologación de datos

> ⭐ **Estándar de calidad — SAE ≠ Shopify (regla Carla, 2026-07-30).**
> **SAE es solo para cotizar**, así que tolera datos abreviados: claves incompletas, sin acentos
> (`CAFE` en vez de `Café`), mayúsculas inconsistentes, descripciones truncadas. **Eso está bien y
> no se corrige.** **Shopify es cara al cliente y debe estar completo y correcto: descripción,
> precio, imágenes y SKU.** No se publica un producto a medias.
>
> **El SKU es el caso más delicado:** la clave de SAE es interna y **no** es el número de modelo del
> fabricante. La propia plantilla lo ejemplifica — `CLAVE_SAE = SUB-CL3650` mientras que el
> `SKU_MODELO` real es `CL3650SD/S/T`. En el maestro hay además claves con espacios (`EA 64 BZ`,
> `CHEN100X 078`) y con mayúsculas inconsistentes (`Ms150e`, `MAi805-BSS90` vs `MAI805-BSS90BEV`).
> **A Shopify va el SKU completo del fabricante**; la clave SAE se conserva aparte, en el metafield
> `custom.clave_sae`, como puente hacia pedido/facturación.

- [ ] Exportar ~25k productos (SAE/COI/OXATIS); limpiar duplicados, nomenclaturas, categorías, marcas, características, precios.
- [ ] **Completar SKUs**: reconstruir el número de modelo del fabricante donde la clave SAE esté truncada o abreviada (fuente: listas de proveedor y fichas técnicas). Normalizar mayúsculas y quitar espacios internos.
- [ ] **Corregir la columna `MARCA`** ⭐: 871 filas de 47,133 (1.8%) en **50 valores** no empatan con las 77 marcas oficiales de `preview/marcas.html`. Tres causas: (a) marcas de dos palabras cortadas por el extractor —`THE`+`GALLEY`=The Galley, `MONT`=Mont Alpi, `FULGOR`, `BROIL`, `MR`, `ALFA`, `KAMADO`—; (b) tipo de producto en el campo marca —`TARJA`(Schock/Tecnolam), `LLAVE`(Eclipse), `HORNO`, `LAVAVAJILLAS`, `KIT`, `REFACCION`—; (c) marcas reales ausentes de la página de Marcas —KELE 193, PIZARRO 117, KRAUS 81, SEDONA 50, FIRPLAK 30, POLETTI, COMMODORE, HERGOM— (ver pendiente en `catalogo-shopify/TABLA-MARCA-GAMA.md`). Impacto: `MARCA` alimenta el `Vendor` de Shopify = el filtro de marca del sitio; sin corregir, The Galley sale partido en dos filtros.
- [ ] **Definición de "listo para publicar"** (checklist por producto, todo o nada): SKU completo del fabricante · marca normalizada · tipo/taxonomía asignada · título según `GUIA-TITULOS.md` · descripción y specs · precio con moneda · al menos la imagen principal con nombre SEO. Sin los 7, el producto se queda en borrador.

#### ⭐ DECISIÓN ABIERTA — ¿en qué orden se depura? (pendiente Carla, 2026-07-30)
Dos opciones sobre la mesa: **proveedor por proveedor** o **alfabético por marca**.

**Mi recomendación: por proveedor, y dentro de eso por prioridad de negocio — no alfabético.**
Razón: el proveedor es la unidad natural del dato. La lista de precios, el formato, el portal de
imágenes y el contacto para pedir fichas técnicas son **uno por proveedor**; abrir un proveedor
una sola vez y agotarlo evita repetir el mismo trabajo de extracción. Los cruces ya hechos
(`02`–`05`) también están organizados así. El orden alfabético en cambio no agrupa nada que
comparta origen de datos y mezcla marcas de 17,020 SKUs (Delta) con marcas de 2 (Scotsman).

**Arranque sugerido: Sub-Zero / Wolf / Cove** (~1,000 SKUs). Son un solo origen, son la franquicia
SEO real del sitio (`seo-data/ANALISIS-GSC.md`: refrigeración panelable/built-in), son premium, y
su nomenclatura **ya está decodificada** en `catalogo-shopify/CALIBRACION-MARCAS.md`. Gaggenau ya
sirvió de piloto del patrón (5 fichas + import en borrador).

- [ ] **Carla decide el orden** antes de arrancar la depuración masiva.

#### 📍 Estado al 2026-10-22 — arranque de la carga masiva (Fase 3 cerrada: páginas principales con todas sus funciones)
**Lo que hay hoy en Shopify:** 307 productos, **todos Gaggenau** (209 activos, 98 archivados por obsoletos, 0 borradores), 39 colecciones. Ninguna otra marca tiene productos. En una muestra de 50 activos: 35 tienen ≥2 fotos, 2 no tienen ninguna, 24 traen ficha técnica PDF y 24 descripción larga → **Gaggenau tampoco está cerrada** (faltan sobre todo accesorios de cocción).
**PDFs de marca:** 63 de 89 páginas enseñan su PDF. Faltan 26: **9 marcas Shopify** (Acros, Dexa, Easy, Gessi, IEM, KitchenAid, Maytag, Peerless, Whirlpool; del grupo Whirlpool solo hay Excel en `CATALOGOS VIGENTES`) y **17 solo-PDF** (Catalano, Firplak, Fontana, Foster, Hergom, I-Drain, Kaldewei, Masterbuilt, Mr. Steam, Nobili, Poletti Sinks, Sapphire, Sauna Estilo, Treesse, Valsir, Vass, WPPO). Más las 10 "publicadas pero viejas" de `docs/PDFS-OXATIS-PENDIENTES.md` §0.
**Fuentes listas para trabajar:** `MAESTRO PRECIOS/CATALOGOS VIGENTES` (17 carpetas por distribuidor: Artexa ago-2026, Axcent, Eclipse-Schock, Intermuebles, Invisacook, Kele, Lavish-IESA, Lecrom, Mabe, Maresa, Middleby, Miele, Smeg, Supra, Tecnolam, Teka, Whirlpool), `PENDIENTES POR SUBIR/SEP26` (TXT de precios por marca ya conciliados por Cowork) y `PROVEEDORES PRODUCTO/FICHAS TECNICAS DE TODAS LAS MARCAS` (39 marcas).
**Ciclo por marca (el que ya se probó con Gaggenau; no se abre otra marca hasta cerrar la anterior):**
1. Lista vigente del proveedor → cruce con SAE/maestro (regla: solo lo que está en la lista; obsoletos se archivan + 301).
2. Alta en Shopify: SKU del fabricante, título según `GUIA-TITULOS.md`, precio USD redondeado hacia arriba / MXN, moneda, Tipo → colección publicada en Headless.
3. `filtros.*` por reglas de familia + excepciones (Carla aprueba reglas, no filas) → `scripts/shopify-metafield-marca.py`.
4. Imágenes: ≥2 fotos del aparato + planos al final, nombre SEO, vía stagedUploads.
5. Contenido: descripción (párrafo + viñetas), `homea.dimensiones`, ficha técnica PDF (`--contenido`).
6. Publicar al canal Headless y revisar `/marcas/<slug>`, su PLP y el buscador; subir el PDF de marca a su página.
**Orden propuesto (pendiente de Carla):** (a) **Sub-Zero / Wolf / Cove** — lista Artexa ago-2026, franquicia SEO, nomenclatura decodificada, fichas técnicas en OneDrive; o (b) **Thermador / Bosch** — mismo pipeline BSH que Gaggenau (fotos y fichas se bajan con los scripts que ya existen), es la marca más rápida de cerrar. En paralelo, sin depender del orden: cerrar Gaggenau (accesorios) y conseguir los PDFs de las 9 marcas Shopify que no tienen.
**Decisión Carla (2026-10-22): primero se cierra Gaggenau.** Fichas técnicas y descripción solo son prioridad en **equipos grandes**, no en accesorios.
- Auditoría completa (Admin API, 209 activos): **60 equipos** (todos con ficha técnica y descripción larga) y 149 accesorios. **35 equipos tienen una sola foto** (faltan la 2.ª: 9 hornos, 6 lavavajillas, 5 cajones, 4 microondas, 4 congeladores, 3 refrigeradores, 2 cavas, 1 campana VL200120, 1 cafetera GC461720); 20 accesorios no tienen ninguna foto (opcional). Lista por SKU: `catalogo-shopify/GAGGENAU-FOTOS-FALTANTES.csv`.
- [ ] **Carla consigue las fotos a mano** y las deja en OneDrive `HOMEA/PAGINA WEB/PAGINA NUEVA 2026/FOTOS PRODUCTO/ARTEXA/GAGGENAU/` con nombre `<SKU>-2.jpg` (instrucciones en `LEEME.txt` ahí mismo). Claude las renombra con nombre SEO, optimiza y sube en orden foto1 → foto2 → planos.
  - [x] **Fotos cargadas (2026-10-22):** 156 fotos nuevas en 42 productos (35 equipos + accesorios AD442012, GA022720/740 y 5 RVA), webp ≤ 2000 px con nombre SEO, ordenadas foto 1 → nuevas → planos. Los 8 ductos AD854xxx/AD858010 ya tenían esa misma foto: el auditor los contaba en 0 porque "Ducto **Plano**" en el nombre de archivo se leía como plano técnico (corregido en `esImagenTecnica` y `scripts/auditar-fotos-tarjetas.mjs`: ahora busca `-plano-medidas-`).
  - [x] **2026-10-22 (tarde):** ASKO fuera de todo el sitio (301 a Lavavajillas); las marcas SHOPIFY sin piezas publicadas ya no enseñan la tienda vacía (solo hero + PDF + cierre a WhatsApp); los filtros aplicados se conservan al abrir una ficha y regresar (se borran al entrar a una página que no es de tienda o al entrar desde el menú). Thermador: 12 paneles "Plano de Acero" tenían su foto etiquetada como plano (corregido) y T24UW915LS tenía la galería duplicada (quitada).
  - [x] **PDFs 2026-10-22 (noche):** Hergom, Vass, WPPO y Masterbuilt publicados; Firplak, Foster, Fontana, Poletti Sinks y Sapphire eliminados del sitio (301 a su categoría; solo quedan en *Eliminadas* de `docs/MARCAS-CANAL-Y-DESCUENTOS.md`). Quedan 83 páginas de marca, 70 con PDF.
  - [ ] **PDFs pendientes (Carla):** Peerless, Catalano, I-Drain, Kaldewei, Sauna Estilo, Treesse y Valsir.
  - [x] **Fotos de accesorios Thermador (2026-10-22):** 20 de 22 subidas desde `FOTOS PRODUCTO/ARTEXA/THERMADOR/` (los 6 paneles TFL..IW.. con la foto antes del plano; 5 de esos paneles vienen chicos, ~150 px de ancho).
  - [ ] **Faltan 2 fotos Thermador:** PA12GRILFE (placa grill 12") y RECHMDW30 (kit de recirculación 30").
  - [ ] **Faltan fotos de 5 Gaggenau:** GW083790 (cajón calientaplatos panelable 30", equipo: necesita 2.ª foto) y los accesorios AD442112, AD442122, GA301010, GA601010 (sin ninguna foto).
- [x] **PDFs de marca faltantes (2026-10-22):** Gessi, Dexa, Mr. Steam y Nobili publicados; Whirlpool, KitchenAid, Maytag, Acros, Easy e IEM se quedan sin catálogo (solo tienda, botón quitado); **Peerless pendiente**. Antes: Carla los deja en OneDrive `HOMEA/SAE/SAE-CARLA/MAESTRO PRECIOS/CATALOGOS VIGENTES/<DISTRIBUIDOR>/` (la carpeta del distribuidor si existe —Whirlpool, KitchenAid, Maytag y Acros en `WHIRLPOOL/`; Easy e IEM en `MABE/`—, si no una carpeta nueva con el nombre de la marca en mayúsculas: `GESSI/`, `DEXA/`, `PEERLESS/`). Nombre del archivo: marca + mes + año. Claude los limpia con `scripts/preparar-pdfs-marca.py`, los sube a Shopify Files y los liga a la página de marca.
- **Siguiente marca: Thermador (Artexa), decisión Carla 2026-10-22.** Las imágenes de Gaggenau las busca Cowork (fotos y PDFs viven en Shopify, no en el repo). Fuentes ya accesibles en local: lista Artexa ago-2026 (PDF 75 págs. y hoja `THERMADOR AGO 2026` de `LP CLIENTES KITCHEN AGO 4 2026.xlsx`, 381 modelos con MSRP; vigencia impresa 1 ago – 30 sep 2026), export SAE sep-2026 (440 claves Thermador) y precios USD ago-2026, PDF de marca ya publicado en Shopify Files, regla de compra = solo cotizar, descuento 10 %. Fichas técnicas: en OneDrive solo hay 2 PDFs → specs y fotos se bajan de thermador.com con el mismo pipeline BSH de Gaggenau.
  - [x] **Lista Artexa más nueva (Carla, 2026-11-02):** `MAESTRO PRECIOS/CATALOGOS VIGENTES/ARTEXA/OCT 2026/LP CLIENTES KITCHEN OCT 30 2026.xlsx` (OneDrive `~/Library/CloudStorage/OneDrive-Homea 2/HOMEA/SAE/SAE-CARLA/MAESTRO PRECIOS`). Hoshizaki sin cambios contra la de sep-16.
  - [x] **Lista Artexa NOV 10 2026 revisada (2026-11-10):** los precios de las 14 marcas en Shopify ya cuadran (Alfresco y Artisan se repreciaron el 2026-11-03 con la OCT 30, que es igual a la NOV 10). Único cambio: 192 Blanco pasaron a rojo; 22 seguían activas (monomandos Alta II y LUNEOO, sin stock al 10-nov) y se archivaron con 301 a Monomandos (respaldo en OneDrive RESPALDOS). Brizo, Delta, Gessi y Peerless pasaron a SOLO PDF (Carla).
  - [x] ~~PENDIENTE: actualizar precios de Alfresco y Artisan~~ con la lista OCT 30 (hojas `ALFRESCO DIC 2026` y `ARTISAN DIC 2026`; Carla avisa que cambiaron precios). Cruzar contra `homea.precio_usd` en Shopify, precio = entero de la lista × TC × 0.9, y revisar si hay modelos nuevos o en rojo.
  - [x] Inventario físico Thermador: usado el de bodegas 21-oct-2026 (11 modelos En stock).
  - [x] **Cruce hecho (2026-10-22)** con la lista Artexa **16-sep-2026** (`LP CLIENTES KITCHEN SEPT 16 2026.xlsx`, hoja THERMADOR AGO 2026, 395 modelos), el export **SAE oct-2026** (`PRODUCTOS_OCT_26.xls`, 440 claves Thermador) y el **inventario de bodegas 21-oct-2026**. Resultado en OneDrive `PAGINA WEB/PAGINA NUEVA 2026/CRUCES/THERMADOR CRUCE SEP26_CLAUDE.xlsx` (hojas RESUMEN, CRUCE LISTA, SAE NO EN LISTA, ALTA EN SAE, STOCK FÍSICO, REGLAS POR FAMILIA). Números: 303 a publicar (242 normales + 60 nuevos; de ellos 186 accesorios y 117 equipos), 84 no se publican (67 rojos descontinuados + 26 naranjas "hasta agotar", con 301 a su reemplazo), 8 a revisar (rojos que dicen "Replaces"), 36 modelos de la lista que no existen en SAE (alta para Cowork), 81 claves SAE fuera de la lista (no se publican), 13 piezas en stock físico.
  - [x] **Reglas de Carla (2026-10-22), válidas para TODAS las marcas:** (1) **descontinuados y "hasta agotar" NO se publican** salvo que exista pieza en inventario físico (TIPO=STOCK en el Excel de bodegas); con eso los 8 "rojo pero reemplazo" tampoco se publican. (2) **Lo que está en stock se publica En stock a precio público** (MSRP de la lista); Carla entrega después los precios especiales de esas piezas. Thermador queda: 303 normales/nuevos + 1 naranja con stock (T36IR905SP) a publicar; 92 fuera; 13 piezas En stock.
  - [ ] **Carla aprueba las reglas por familia** (hoja REGLAS POR FAMILIA) y los 3 pares de jaladera Masterpiece/Professional (¿se publican ambos modelos?).
  - [ ] Cowork: dar de alta en SAE los 36 modelos de la hoja ALTA EN SAE.
  - [x] **Thermador cargado y publicado (2026-10-22).** 303 productos activos en Shopify y en el canal Headless (116 equipos + 187 accesorios): título en español (GUIA-TITULOS), SKU del fabricante, precio USD de la lista Artexa (MSRP entero) con `homea.precio_usd`/`fx_import` (TC 18.64) y 10 % de descuento como Gaggenau, `filtros.*` por reglas de familia (apertura de puerta y ruido tomados de la ficha de thermador.com), descripción párrafo + viñetas (SAE como semilla, enriquecida con thermador.com), `homea.dimensiones`, 114 fichas técnicas PDF en Shopify Files (`thermador-<sku>-ficha-tecnica.pdf`), 1,769 imágenes webp con nombre SEO (todos los equipos con ≥ 2 fotos; tope 8 fotos + 4 planos). **Stock físico** (regla Carla: TIPO=STOCK, bodega 61/62, sin cliente): 11 modelos En stock con inventario real (POD301W ×2); DWHD661EPR excluida (apartada para un cliente). Pipeline reutilizable: ver memoria `pipeline-carga-marca-bsh`.
  - [x] Accesorios sin foto: 20 de 22 subidos el 2026-10-22 (ver arriba); faltan PA12GRILFE y RECHMDW30.
  - [ ] Carla entrega **precios especiales** de las 11 piezas en stock (se cargan como precio tachado + precio final).
  - [ ] Pendientes menores: el índice de búsqueda de Shopify tarda en indexar los 303 (afecta la lupa y /ofertas hasta que termine); los pares de jaladera Masterpiece/Professional se publicaron como dos modelos (decisión por confirmar); T36IR905SP (naranja, en stock) se publicó como "Energy Star" junto a su reemplazo T36IR100SP.
- **Siguiente marca: Bosch (Artexa), Carla 2026-10-22.** Revisión de fuentes hecha:
  - Lista Artexa 16-sep-2026, hoja `BOSCH AGO 2026` (columnas desplazadas una a la derecha respecto a Thermador: Classification, MODEL #, DESCRIPTION, PRECIO LISTA): **48 modelos** = 21 normales + 10 nuevos (verde) + 16 hasta agotar (naranja) + 1 descontinuado (rojo, BCM8450UC → BCM8451UC nuevo).
  - SAE oct-2026: 59 claves BOSCH; 41 en la lista, 7 de la lista sin alta en SAE (Cowork), 18 de SAE fuera de la lista (no se publican).
  - Inventario de bodegas 21-oct-2026: 6 renglones Bosch y **todos son CLIENTE** (ninguno STOCK) → por la regla, los 17 rojos/naranjas no se publican y todo va "Bajo pedido". Quedarían **31 a publicar**.
  - bosch-home.com responde en `https://www.bosch-home.com/us/en/product/<SKU>` con JSON-LD (fotos y planos), igual que Thermador. PDF de marca ya publicado (ago 2026). Descuento 10 %, regla de compra *Solo cotizar*, garantía 1 año.
  - [x] **Bosch cargado y publicado (2026-10-22).** Cruce y reglas en OneDrive `PAGINA WEB/PAGINA NUEVA 2026/CRUCES/BOSCH CRUCE SEP26_CLAUDE.xlsx`. 31 productos activos en Shopify y en el canal Headless (Carla: lista de Artexa vigente, nada en stock): 7 lavavajillas, 1 cafetera empotrable + su trim, 1 microondas de cajón, 3 lavadoras, 3 secadoras y 15 accesorios de lavandería. Título en español (GUIA-TITULOS), MSRP USD redondeado hacia arriba, 10 % de descuento, `filtros.*` por familia, descripción párrafo + viñetas, `homea.dimensiones`, 30 fichas técnicas en Shopify Files (`bosch-<sku>-ficha-tecnica.pdf`), 234 imágenes webp desde bosch-home.com (sin infografías de texto; fotos → planos). Es la primera marca de **Lavandería** en el sitio (/productos/lavanderia).
  - [x] **Filtros nuevos (Carla, 2026-10-22):** `filtros.tipo` += "Accesorio de lavandería" (los 15 accesorios Bosch); `filtros.capacidad` += "9 kg", "10 kg" (capacidad máxima oficial de Bosch, norma UE 2017/1369: WGA14400UC 9 kg; WGB24600UC y WGB246AXUC 10 kg) y "10" servicios (SPV68C73UC). Agregados también a `data/filtros-web.json` y a `ADICIONALES` en `scripts/filtros-web-valores.py`.
  - [ ] Secadoras Bosch (WPA12100UC, WQB245B0UC, WQB245AXUC): Bosch no publica capacidad en kg (solo 4.0 pies³) → sin filtro de capacidad hasta que Carla decida el valor.
  - [ ] BCM8451UC (cafetera nueva) aún no está en bosch-home.com: lleva fotos y specs del BCM8450UC al que sustituye y no tiene ficha técnica PDF; cambiarlas cuando Bosch la publique.
  - [ ] Cowork: dar de alta en SAE los 7 modelos de la hoja ALTA EN SAE.
- [x] **Hoshizaki cargado y publicado (2026-11-02).** Reglas aprobadas por Carla en OneDrive `PAGINA WEB/PAGINA NUEVA 2026/CRUCES/HOSHIZAKI CRUCE ENE26_CLAUDE.xlsx`. 18 productos activos en Shopify y en Homea Headless (lista Artexa OCT 30, hoja `HOSHIZAKI ENE 2026`; nada en rojo/naranja ni en stock → todo Bajo pedido; marca *Solo cotizar*; 10 %; FIX 18.7962): 12 máquinas de hielo (AM-50BAK y C-80BAK en 4 versiones, KM-81BAK, IM-50BAA-LM/Q, IM-200BAK), el refrigerador HR24C y 5 accesorios de refrigeración (HS0229, HS5061, HS0182, HS2133, H9320-51). Primera marca con piezas en *Máquinas de hielo* además de la Thor TIM15. Filtros nuevos en Shopify y en `data/filtros-web.json`: capacidad 22/27/36/38/75 lb, producción 92/98/186 lb, ancho 25" (y 20"/40" en el panel). Garantía 1 año (POLITICA Rev 24). Fotos y PDFs de hoshizakiamerica.com (14 PDFs); sugerencias de accesorios en `data/sugerencias-marca.json`.
  - [ ] Sin foto (logo HOMEA): HS0229, HS5061, HS0182 y HS2133 (no existen en ninguna web). Con 1 sola foto: IM50BAALM y H9320-51. Sin PDF: los 4 HS.
- [x] **Benessi cargado y publicado (2026-11-04).** Reglas aprobadas por Carla en OneDrive `PAGINA WEB/PAGINA NUEVA 2026/CRUCES/BENESSI CRUCE MAY26_CLAUDE.xlsx`. 103 productos activos en Shopify y en Homea Headless (lista Artexa OCT 30, hoja `BENESSI MAY 2026`; nada en rojo/naranja; en inventario solo BKR36P/BKF36P de exhibición → todo Bajo pedido; marca *Solo cotizar*; PLATA 15 % de la POLITICA Rev 22; garantía 3 años; FIX 18.7592): refrigeración Classic y Professional (columnas, congeladores, cavas, bottom mount, bajo cubierta) con sus paneles, kits y jaladeras, lavavajillas, estufas y parrillas profesionales, parrillas de gas e inducción, módulos de 15", hornos pirolíticos y de vapor, microondas combinados, cajones calientaplatos, cafeteras, asadores de exterior y sus tapas. Fotos y 125 PDFs (fichas e instructivos) de benessi.com; fotos extra de artexa.com. Piezas a gas: filtros Natural y LP + "Convertible a LP." en la descripción. 23 grupos de color en `data/sugerencias-marca.json` (acero ↔ panelable / negra / cristal negro) y accesorios sugeridos.
  - [x] **Tipo nuevo "Humidor para puros"** (Carla, 2026-11-04) en Refrigeración, después de Centros de bebida: colección Shopify `humidor-para-puros` (publicada en Headless), `lib/shopify/coleccionesWeb.ts`, mega-menú, mosaico y casilla de `preview/subcategoria-cocina-y-bar--refrigeracion.html`, filtros en `data/filtros-web.json` y Guías (`/guias/cocina-y-bar/refrigeracion/humidor-para-puros`: fichas Empotrado / Acero inoxidable / Panelable con ilustración nueva, zona `humidor` en `components/IlustracionTipo.tsx`).
  - [x] **Versión eléctrica (Carla, 2026-11-04):** se quedan publicados como están, pero **solo se cotizan** (`skusSoloCotizar` en `data/reglas-compra.json`, aunque la marca pase a comprable): microondas combinados BKCM30PRO, BKCMSS30MAST, BKCM30, BKCMSS24MAST; hornos de vapor BKSO30PRO, BKSOSS30MAST, BKSO30, BKCSOSS24MAST, BKSOSS24MAST; pirolíticos BKPO30PRO, BKPMSS30MAST, BKPM30; humidor BKHUM24SS/P; módulos BKA*; BKIC48 y BKRT48PRO. Siguen sin filtro de voltaje ni viñeta eléctrica.
  - [x] Confirmado por Carla y corregido en Shopify (2026-11-04): BKCMSS24MAST = acero inoxidable con cristal negro; BKWDSS24MAST = acero inoxidable; tapas BKOBAL100 = 1 m y BKOGAL80 = 80 cm (ancho 39"/31.5" como sus asadores); BKFR24P = 13 ft³ (368 l).
  - [ ] Sin foto (logo HOMEA): BKCCKTFU, BKCCITFU, BHV, BHO8, BHO7, BHPROV, BHPRO8, BHO5 (no están en benessi.com, en artexa.com ni en el catálogo PDF). BHPRO5 y BHPRO7 llevan la única foto de artexa.com (214×30 px, ampliada sobre blanco).
  - [x] Calientaplatos BKWD30PRO (panel de acero) y BKWDP30PRO (panelable) **no se agrupan por color** (Carla, 2026-11-04), aunque `scripts/grupos-color.py` los proponga.


- [ ] **Outlet: subir los productos obsoletos que tenemos en oferta** ⭐ (pendiente Carla, 2026-10-06). Hay que revisar la sección **OUTLET de OXATIS** (https://www.homea.mx/PBCPPlayer.asp?ID=2397967), que está dividida por tipo de producto (p. ej. *Todos los productos › OFERTAS ESTUFAS*). Son modelos descontinuados de los que todavía hay piezas. Pasos:
  1. **Inventariar el outlet de OXATIS** por sección: SKU, marca, tipo, precio de oferta y piezas. Cruzarlo con el maestro / SAE.
  2. **Confirmar el precio final con descuento** de cada pieza. Se suben solo con el precio ya actualizado.
  3. **No borrarlos en la depuración de obsoletos:** que estén descontinuados no los saca del catálogo si están en el outlet.
  4. **Alta en Shopify:** `filtros.promocion = Outlet`, precio de comparación = precio de lista original, precio = precio final, `filtros.disponibilidad = En stock`. A diferencia del resto del catálogo, aquí **sí se controla inventario** (piezas reales, sin vender de más).
  5. **Cada producto en oferta tiene su sección de outlet**: colección *Outlet* con una subsección por tipo, como en OXATIS (Outlet Estufas, Outlet Refrigeración…). En `/ofertas`, la puerta del Outlet deja de ligar a OXATIS y apunta a esta colección. El producto también aparece en su categoría normal con la etiqueta de oferta.
  6. **Redirects 301** de las URLs del outlet de OXATIS a su ficha nueva (o a la sección Outlet si la pieza ya se vendió). Se agregan al mapa de `docs/PLAN-REDIRECTS-MIGRACION.md`.
  7. **Al agotarse una pieza en oferta** (decisión Carla, 2026-10-06):
     - **Modelo descontinuado → sale del sitio.** Se archiva en Shopify y su URL hace 301 a la sección Outlet de su tipo (nunca un 404).
     - **Modelo vigente → regresa a "Bajo pedido" a precio normal.** Se quita el precio de comparación y `filtros.promocion`, `filtros.disponibilidad = Bajo pedido` y la variante vuelve a "seguir vendiendo sin inventario". Sale de la colección Outlet y se queda en su categoría.
     - Se aplica con cada inventario nuevo que mande Carla y también cuando el inventario de Shopify llegue a 0 (webhook `inventory_levels/update`, ver 3.4 ter).
     - **Ampliado a todo el stock y automático (Carla, 2026-12-12):** ver *Reglas al agotarse el stock* en 4.4.
- [ ] **Marcar la moneda de cada producto (MXN vs USD)** durante la homologación → tag/metafield `moneda:USD` + metafield `precio_usd`. Shopify solo maneja una moneda de tienda (MXN), así que el precio en dólares vive en metafield y el producto USD queda **no comprable** en checkout. Alimenta la regla "USD = solo con ejecutivo" de 4.5.
- [ ] Estructurar para Shopify (CSV/Matrixify): handle, título, tipo, vendor, tags, variantes, precio, **metafields**.
- [ ] Definir la **plantilla de nomenclatura SEO de imágenes** (`marca-producto-categoria-atributo`) como parte de la homologación → alimenta 4.2.

### 4.2 Imágenes de producto ⭐ (subproyecto) — ver `docs/ESTRATEGIA-IMAGENES.md`
- [ ] Inventariar qué productos tienen imagen y cuáles no.
- [ ] Estrategia de obtención (fabricante por SKU, bancos, foto propia); **priorizar** los de mayor tráfico/venta.
- [ ] **Optimización de carga:** comprimir/redimensionar antes de subir (lado mayor ~2000px, calidad ~80); servir vía **Shopify CDN** (no por optimización de Vercel) con **WebP/AVIF**, `srcset`, lazy-load. Producto → Shopify CDN; editoriales → `next/image`.
- [ ] **Nomenclatura SEO de archivos** ⭐: nombres **descriptivos** (`marca-producto-categoria-atributo.webp`), en minúsculas con guiones, sin acentos, alineados a **trends de búsqueda** (validar vocabulario con Google Trends/keyword research) para aparecer en Google Images y búsquedas por tema. Generados **programáticamente** desde los datos homologados (4.1). Acompañar con `alt` descriptivo.
- [ ] Carga y asignación en Shopify.
- [ ] **Mínimo 2 fotos del aparato por pieza** (regla Carla 2026-10-08; la 2.ª va a la galería de la ficha — el cambio de foto al hover se quitó). Planos al final. Auditoría: `scripts/auditar-fotos-tarjetas.mjs`. Hoy 6 de 110 cumplen; Gaggenau US solo publica una foto por modelo → definir fuente de la 2.ª (portal BSH, representante, foto propia). Detalle: `docs/ESTRATEGIA-IMAGENES.md` §3 bis.

### 4.2 bis Sugerencias de compra en la ficha ⭐ NUEVO (2026-10-08)
- [x] **Regla (Carla):** "Productos relacionados" muestra primero **Sugerencias de compra** (paneles y manijas para refrigeración, campanas para cocción, filtros de carbón para campanas, kits de conversión de gas, kits de limpieza…); si no hay ninguna publicada, **"Más <tipo>."** con similares del mismo tipo (sin nombre de marca).
- [x] Motor: `lib/shopify/sugerencias.ts` — 1) listas oficiales del fabricante (`data/sugerencias-compra.json`, generado por `node --env-file=.env.local scripts/sugerencias-compra.mjs` desde gaggenau.com: accesorios, limpieza, combinables); 2) reglas por familia de modelo ("para RVY 497"), medida, línea (Expressive = accesorios oscuros RVA) y tipo. Hoy los 15 equipos de refrigeración con ficha generada (refrigeradores, congeladores y cavas) tienen sugerencias.
- [ ] **Re-ejecutar el script** cada vez que cambie el catálogo de Gaggenau. ~~Al cargar cocción, crear sus colecciones de accesorios y sumarlas a `ACCESORIOS_POR_SUB1`~~ hecho el 2026-10-09 (`accesorios-de-coccion`).
- [x] **Filtro Diseño (Carla, 2026-10-08):** las columnas se identifican como **"Columna"**: 9 congeladores Gaggenau (antes "Vertical (1 puerta)") y 4 cavas en columna (antes "Piso-techo") corregidos en Shopify (`filtros.diseno`) y en `FILTROS DE BUSQUEDA EN LA WEB_CLAUDE.xlsx` + `PILOTO GAGGENAU SHOPIFY_CLAUDE.xlsx` (OneDrive, con bitácora). "Vertical (1 puerta)" se conserva para congeladores verticales de piso (aún no cargados) y "Piso-techo" para otros formatos de cava.

### 4.3 Import a Shopify + consumo headless
- [ ] Carga masiva (Shopify MCP / Matrixify); validación de integridad.
- [ ] **Whirlpool — segunda revisión (Carla, 2026-11-09):** 7 refrigeradores Top Mount venían con precio 0 en `Listas de precios WHIRLPOOL 2026-2 05.xlsx` y se quedaron fuera. **2026-11-10 (Carla): WT1231D, WT1433D, WT1435V, WT1736N y WT1880A son OBSOLETOS → no se suben** (nunca entraron a Shopify). Siguen pendientes **WT1230K y WT1890A** (WT1890A tampoco está en SAE): subirlos cuando haya precio. Los scripts de carga de `.carga/whirlpool/` se borraron en la limpieza del 2026-11-10; rehacer con el pipeline de [[pipeline-carga-marca-bsh]].
- [ ] Consumo por **Storefront API** con **ISR / on-demand revalidation** (no se construyen 25k de golpe).
- [ ] ⭐ **REGENERAR EL ÍNDICE DEL BUSCADOR** después de cada carga o cambio de catálogo:

  ```bash
  node scripts/build-search-index.mjs
  ```

  ~~**No es opcional.** El buscador de la lupa no consulta Shopify en vivo~~ → **resuelto 2026-10-13:** el buscador consulta `search` de la Storefront API en vivo (`lib/shopify/buscar.ts`), así que una marca nueva se busca en cuanto se publica. El índice JSON solo queda como respaldo sin token. Ver 4.4 · Buscador.

### 4.4 Filtros / navegación facetada ⭐

- [x] **Ficha: galería con flechas, precarga y pestañas sin salto (2026-10-13, Carla).** Flechas sutiles a los costados de la foto grande (`.pdp-nav`, recorren las miniaturas); todas las fotos grandes se precargan en idle para que cambiar sea instantáneo y la foto se atenúa mientras llega la siguiente; al cambiar de pestaña el contenedor reserva el alto mayor visto (no se acorta el documento ni salta el scroll) mientras el cuadro greige mide solo lo de la pestaña activa. Precio de ficha: tachado e "IVA incluido" a 20px, equivalencia en pesos a 14px. **Scripts del preview:** `MarketingPage` ya no usa `next/script` (solo corría una vez por id y al volver a una página los spotlights del hero no aparecían): deja el JS como `<script type="text/x-homea-page">` y `PreviewRouter` lo ejecuta en cada montaje de la página.
- [x] **Ficha: pestaña Dimensiones solo con medidas del producto (2026-10-13, Carla).** Regla en `lib/shopify/dimensiones.ts`: de `homea.dimensiones` solo van a Dimensiones las entradas que empiezan por Alto/Altura, Ancho, Fondo/Profundidad, Largo, Peso, Medidas o Diámetro y no hablan de nicho, hueco, corte, mueble, cable, panel, marco, zoclo, conexión, mín./máx., etc.; se renombran a Alto · Ancho · Profundidad · Largo · Diámetro · Medidas · Peso (con el calificativo entre paréntesis: "Alto (sobrepuesto)", "Alto (cuerpo empotrable)"). Lo demás NO se pinta en texto (Carla, 2026-10-13: para eso están las fichas técnicas); sigue guardado en el metafield. Auditor: `node --experimental-strip-types scripts/auditar-dimensiones.mjs`. **Resultado hoy: 126 piezas con medidas del producto, 83 sin** — 64 accesorios sin metafield y **19 equipos que solo traen nicho**: refrigeradores RVB477790, RVB497790, RVY497790, RVC467790, RVC477790, RVC497790; congeladores RVF417790, RVF467790, RVF477790, RVF497790; cavas RVW417770, RVW467770, RW204770, RW404761; y los accesorios de lavavajillas DA043000, DA045060, DA045061, GZ010011. → **Resuelto el mismo día:** las medidas del aparato de los 14 equipos (RVB/RVC/RVF/RVW/RVY, RW 204770, RW 404761) se leyeron del plano de su ficha técnica BSH (las hojas no las traen como texto, solo en el dibujo) y se cargaron en `homea.dimensiones` (Alto, Ancho, Fondo del aparato; sin peso, que la hoja no publica). Regla de Carla (mismo día): nada que no esté 100 % claro se publica; por eso las dos cavas bajo cubierta (RW 204770, RW 404761), cuyo plano mezcla medidas de nicho y aparato, se dejaron SIN medidas del aparato hasta confirmarlas con la ficha. Siguen sin medidas 64 accesorios sin metafield. Precios (misma fecha): tachado de tarjeta 15px más oscuro, precio final 18px con la moneda del mismo tamaño y tono; en la ficha la moneda igual que el precio; tabla de Dimensiones a dos columnas iguales. Segunda ronda (Carla, mismo día): nombre de tarjeta 16px/600 y precio final 700 (solo el precio pesa más); en la ficha la moneda en bold y "IVA incluido" bajo el tachado; el cuadro de pestañas ya no mide lo del panel más alto: cada panel mide lo suyo y `ajustarPanelFicha` (public/catalogo.js) lo alarga como mínimo hasta donde termina "Agregar a mi proyecto".
- [x] **Exterior cableado (2026-10-13).** 8 colecciones automáticas por Tipo publicadas al canal Headless: Asadores (dos tiles por `filtros.instalacion`: Empotrable / Carrito), Hornos de pizza, Accesorios Asadores & Hornos (sub1 Asadores & Hornos) y Quemador lateral, Plancha Teppanyaki, Ahumadores, Hieleras, Gabinetes (cuelgan directo de `/productos/exterior`, riel de la macro). Las campanas de uso Exterior (Tipo Campanas, `filtros.uso` = Exterior) se listan también en la macro con la tabla "Campanas — Uso: Exterior" (`EXTRAS_DE_MACRO`). Ambas páginas enseñan ya el panel con sus tablas de filtros y 0 piezas; se llenan al publicar productos con esos Tipos.
- [x] **El panel enseña la especificación completa aunque no haya piezas (2026-10-13, Carla).** `data/filtros-web.json` lleva ahora los `valores` cerrados de la tabla `FILTROS DE BUSQUEDA EN LA WEB_CLAUDE.xlsx` (columna Valores, orden de la columna E) vía `scripts/filtros-web-valores.py` (stdlib; también reporta diferencias tabla ↔ JSON). `panelFiltrosHtml` pinta los valores de la tabla en su orden con su conteo (0 si ninguna pieza lo trae) y después los valores extra que traiga Shopify; el slider de Precio sale con tope de referencia 250,000 mientras no haya precios. Las páginas de Subcategoría 1 y la macro reciben `tipos` (sus tipos de `TIPOS_WEB`) y pintan el panel y el conteo aunque la colección esté vacía; solo la rejilla se queda con el aviso de migración. ⚠️ La tabla aún no tiene las filas de Bisagra / apertura (refrigeración, hornos, microondas) ni Altura (ADA): están solo en el JSON; anotado en la BITÁCORA del Excel.
- [x] **Marca y macrocategoría conectadas al catálogo vivo (2026-10-13).** `/marcas/<slug>` (canal `shopify`) trae sus piezas por Vendor (`productosDeMarca`) con el mismo panel que `/productos`, más los grupos **Subcategoría** y **Tipo de producto** y sin el grupo Marca; `/productos/cocina-y-bar` (`app/productos/[categoria]/page.tsx`, slots `catalogo-*` en `preview/categoria-cocina-y-bar.html`) cruza todos los tipos de la macro (`tiposDeMacro`). Al subir una marca nueva no hay que tocar código: publicar al canal Headless con Vendor = `nombre` de `data/marcas.json` y Tipo = subcategoría 2 de `TIPOS_WEB`. **Las 6 subcategorías de Cocina y Bar ya están cableadas:** Tarjas y Monomandos (Tarjas · Monomandos · Accesorios de Tarjas y Monomandos), Trituradores y Purificadores y Despachadores de Agua (Purificadores de agua · Despachadores de agua) tienen colección automática por Tipo publicada al canal Headless (creadas 2026-10-13), entrada en `TIPOS_WEB` y slots `catalogo-*` en su preview. Lo único que falta para que se llenen son **los productos**: Vendor = `nombre` de `data/marcas.json`, Tipo de producto = uno de esos 6 nombres exactos, `filtros.*` según `data/filtros-web.json` (Tarjas: instalación, diseño, ancho, profundidad, material, acabado, accesorios; Monomandos: instalación, diseño, uso, acabado; Trituradores: potencia; Purificadores/Despachadores: funcionamiento [+ instalación]), ≥2 fotos, lista de precios vigente del proveedor.
- [ ] Taxonomía: **tipo, marca, características** (medidas, color, panelable, combustible, etc.).
- [ ] Implementar con metafields/tags de Shopify + lógica de filtros en el front-end. Filtros **precisos por categoría**.
- [~] **Tabla de filtros v2 (2026-10-05)** ⭐ — definida y revisada; **nada subido a Shopify todavía** (decisión Carla: se sube solo con aprobación, subcategoría por subcategoría). La tabla vive **fuera del repo** (OneDrive `PAGINA WEB/PAGINA NUEVA 2026/FILTROS DE BUSQUEDA SHOPIFY 2026/FILTROS DE BUSQUEDA EN LA WEB_CLAUDE.xlsx` —el original de Carla queda intacto sin sufijo—, con hojas `BITÁCORA DE CAMBIOS` y `METAFIELDS SHOPIFY`). Decisiones:
  - [x] **Refrigeración completa en Shopify (2026-10-07, aprobado por Carla):** las 8 subcategorías 2 tienen colección automática (Tipo = X) publicada al canal Headless: Refrigeradores, Congeladores, Cavas de vino, Accesorios de refrigeración (ya existían) + Centros de bebida, Frigobares, Máquinas de hielo y Cajones refrigerantes (creadas hoy, vacías hasta que entre catálogo). Las 38 definiciones `filtros.*` cubren todas las claves de la tabla. La web muestra TODOS los filtros de la tabla por subcategoría (los sin datos salen "Sin opciones por ahora") y un rango de Precio en MXN con IVA.
    - [x] **Filtros de los 25 Gaggenau de refrigeración llenados (2026-10-07)** con `scripts/shopify-metafield-marca.py`: `garantia = 5 años` en los 306 Gaggenau (fuente: `POLITICA DE DESCUENTOS AUTORIZADOS (Rev 22).xlsx`, columna GARANTÍA; la definición ahora admite 5/7/8/10/15 años, De por vida y "2 años interior / 1 año exterior"); `acabado` (Panelable en columnas y combinados; Inoxidable en cavas con puerta de cristal), `fabrica_hielos = Sin despachador` (congeladores y combinados, lista de precios Gaggenau Q3 2025) y `voltaje = 110 V` (regla de familia: refrigeración Gaggenau NA es 115 V). Sin `despachador_agua` (Gaggenau no lo tiene) ni `promocion` (solo stock, vendrá del Excel de inventario).
    - [x] **Contenido de ficha de los 17 Gaggenau públicos de refrigeración (2026-10-07):** descripción larga en español redactada desde la ficha oficial de Gaggenau (spec sheet + gaggenau.com/us), `homea.dimensiones` (nicho, volumen, capacidad, peso de panel) y `homea.fichas_tecnicas` (spec sheet PDF subida a Shopify Files). Títulos con tallas estándar (35.5" → 36"). Proceso: `scripts/shopify-metafield-marca.py --contenido ficha.json`; los PDF se suben con el MCP de Shopify (`fileCreate`) porque la app "HOMEA Sitio Web" no tiene `write_files`. Las dimensiones de EMPAQUE (`custom.ancho/alto/profundidad`) llegan con el machote de proveedor. Pendiente: medidas exteriores del aparato (alto × ancho × fondo) solo vienen en los dibujos del spec sheet, no en texto.
    - [x] **Garantía de las marcas Artexa (2026-11-10)** con la tabla "Tiempos de Garantía" de `Politica_Kitchen_ARTEXA_v1.5.pdf` (no se publica: es política para distribuidores): Gaggenau 5→2, Thermador 3→2, Pitt Cooking 1→2, Bertazzoni 1→2 y Kraus "De por vida"→1 año (835 productos + 85 descripciones + directorio de `/garantias-instalacion`); el resto ya coincidía.
    - [ ] Garantía del resto de marcas (ya no aplica a Artexa, ver arriba): mismo script `--marca X --clave garantia --valor "N años"` con la columna GARANTÍA de la política de descuentos (Sub-Zero/Wolf 2 años, Miele 2, Thermador 3, Bosch 1, Viking "2 años interior / 1 año exterior", etc.).
  - **Subcat.3 = valores de filtro** que forman el mosaico de tipos (p. ej. Campanas = Tipo de instalación + Diseño).
  - **Un metafield compartido por concepto** (namespace `filtros.*`, lista cerrada de valores); cada producto llena solo los suyos. Los ~19 compartidos van como filtro nativo de Search & Discovery (tope de filtros por tienda); los ~21 de una sola subcategoría los filtra la web leyendo el mismo metafield. **El orden y el nombre visible por subcategoría los pone la web** (Search & Discovery tiene un solo orden para toda la tienda). No usar `custom.ancho` (es el ancho del **embalaje**).
  - **Lavavajillas y Asadores**: una sola subcat.2 en Shopify con filtro *Tipo de instalación*; los botones del dropdown se conservan y filtran (ya funciona vía `tipos.js`).
  - **Disponibilidad** (regla Carla, 2026-10-06): **por defecto todo es "Bajo pedido"** (se vende sin inventario, nunca "agotado"). **"En stock" solo para lo que tenemos en inventario físico, y eso es lo que está en oferta** (outlet): ahí sí se controlan piezas. Ofertas y stock se actualizan juntos.
    - [ ] ⭐ **PENDIENTE (Carla): mandar el inventario** → marcar `filtros.disponibilidad = En stock` en esas piezas y actualizar las ofertas (precio de comparación + `filtros.promocion`). Se repite con cada inventario nuevo: lo que ya no esté vuelve a "Bajo pedido" o sale de ofertas.
    - [ ] ⭐ **NUEVO (Carla, 2026-11-10): conectar el OneDrive de inventarios para que el inventario de Shopify se actualice solo, a diario.** Hoy el cruce es manual con cada Excel `INVENTARIOS BODEGAS <AAAA MM DD>.xlsx` (hoja INVENTARIOS, encabezado fila 4). Objetivo: un proceso diario que lea el inventario más reciente desde OneDrive (Microsoft Graph / SharePoint), aplique la regla de stock vigente (**Carla, 2026-12-18:** se vende solo TIPO=STOCK en bodega **61 o 62**; no se venden CLIENTE, EXHIBICION/SHOWROOM, HOMEA, BACK ORDER ni **nada dañado** (aunque el daño esté solo en la OBSERVACION o sea solo de la caja); fuera de eso "stock es stock, siempre": las siglas o empresas en la OBSERVACION no apartan la pieza, salvo que traigan el nombre de un cliente. Detalle en `docs/HANDOFF-INVENTARIO-DIARIO.md` §3 paso 4) y actualice en Shopify `filtros.disponibilidad`, la etiqueta En stock/Bajo pedido y la cantidad `available` (Location 77399982140, `inventorySetQuantities`). Lo que sale del inventario vuelve a "Bajo pedido" y sale de /ofertas. Por definir: dónde corre (cron de Vercel junto al del FIX, con la app "HOMEA Sitio Web" que ya tiene `write_inventory`), acceso de solo lectura a la carpeta de OneDrive y aviso cuando una pieza baje de En stock (hoy Carla lo aprueba antes de bajar).
    - [x] **Quién actualiza el inventario (decisión Carla, 2026-12-16): Claude, desde este proyecto, es el único que escribe inventario en Shopify.** Duet/bodega solo mantienen al día el Excel de INVENTARIO OFICIAL. Mientras no exista el proceso diario se hace a mano con cada Excel nuevo (último aplicado: `INVENTARIOS BODEGAS  2026 12 16.xlsx`).
    - [x] **Cruce y revisión diaria listos del lado MAESTRO PRECIOS (2026-12-18):** lunes a viernes a las 7 am se genera el cruce por modelo y la revisión de errores de dedo. Qué leer y cómo aplicarlo: `docs/HANDOFF-INVENTARIO-DIARIO.md`.
    - [ ] ⭐ **Emparejar Shopify con la regla del 2026-12-18 (una sola vez, detectado 2026-12-29):** la carga del 16 usó la regla anterior; recalcular todos los modelos y aplicar lo que Carla apruebe antes de seguir con los pares diarios (handoff §3, paso 0).
    - [ ] ⭐ **REGLAS AL AGOTARSE EL STOCK (Carla, 2026-12-12): las aplica solo el proceso diario de arriba**, para **todo** lo que esté En stock (no solo el Outlet):
      1. **Modelo obsoleto** (ya no está en la lista vigente del proveedor): en cuanto se vende la última pieza, **se archiva automáticamente en Shopify** (con su 301, nunca un 404).
      2. **Modelo vigente:** en cuanto se termina el stock, **su precio se actualiza automáticamente al de la lista de precios vigente** (con el descuento web de la marca) y regresa a "Bajo pedido".
      - **Falta para construirlo:** (a) que cada producto guarde en Shopify si sigue en la lista vigente y su precio de lista, actualizado con cada lista nueva, porque las listas son Excel/PDF en OneDrive; (b) en las piezas en dólares, tomar el descuento de la marca (`data/descuentos-marca.json`) y no el de la propia pieza: `repreciar.ts` lo deduce de precio ÷ precio de comparación, y con un precio especial ese dato ya no es el de la marca; (c) un freno: si el Excel de inventario falta, viene incompleto o trae una baja fuera de lo normal, no archivar ni repreciar nada y avisar; (d) un registro de lo que cambió cada día, con el precio anterior para poder regresarlo; (e) que la redirección de lo archivado funcione sin publicar el sitio: hoy `data/redirects/productos-obsoletos.json` se lee en `next.config.js` y solo cambia con un deploy.
      - **Cómo se hará (Carla, 2026-12-12):** automático, construido en sesiones nuevas (propuesta: 1. vigencia y precio de lista · 2. inventario diario en modo prueba · 3. encenderlo).
      - Mientras no exista el proceso, se sigue haciendo a mano y preguntando a Carla antes de bajar una pieza.
    - [x] Qué pasa al agotarse una pieza en oferta: **decidido (Carla, 2026-10-06)** → ver paso 7 del Outlet en 4.1.
  - **Promoción** con %, calculada por script desde el precio de comparación; alimenta `/ofertas`.
  - **Precio USD** (pendiente de aprobar): `homea.precio_usd` es el dato maestro; el cron diario del FIX recalcula el precio MXN de la variante por Admin API y el pedido guarda USD + FIX.
  - Web: *Cajones fríos* → **Cajones refrigerantes**; *Minisplits* → **Aire acondicionado** (`/productos/aire-acondicionado`, `/guias/aire-acondicionado`); Exterior suma **Quemador lateral, Plancha Teppanyaki, Ahumadores, Hieleras y Gabinetes** (tiles con foto oficial Blaze/Broil King/Lynx + dropdown, filtran en la página).
  - ~~Siguiente: ficha de Refrigeradores…~~ **Cambio (Carla, 2026-10-06): el piloto es Gaggenau completo** (los 306 que ya están en Shopify).
  - [x] **38 definiciones `filtros.*` creadas en Shopify** (2026-10-06): `list.single_line_text_field` con lista cerrada (salvo `compatible`, texto libre), visibles en Storefront API. Vacías: ningún producto tocado.
  - **Método de revisión para escalar a ~16k (decisión 2026-10-06):** Carla no revisa producto por producto. Por marca se clasifican los productos con **reglas** (familia de modelo = prefijo del SKU + tipo de accesorio + datos del maestro); Carla aprueba las reglas (~40 por marca) y solo las **excepciones** que la regla no decide; todo valor se valida solo contra la lista cerrada de cada filtro.
  - [ ] ⭐ **PENDIENTE (Carla): revisar `PILOTO GAGGENAU SHOPIFY_CLAUDE.xlsx`** (OneDrive, misma carpeta de filtros): 306 productos en **41 reglas + 44 excepciones** (hoy 172 están como "Electrodoméstico" y varios accesorios en tipos equivocados), filtros sacados del título, precios USD/MXN en fórmula y 8 decisiones (hoja DECISIONES).
  - [x] **Refrigeración Gaggenau en Shopify (2026-10-06, pedido de Carla para probar filtros):** 120 productos (10 refrigeradores, 9 congeladores, 6 cavas, 95 accesorios) con Tipo = subcat.2, `filtros.*` llenos, `homea.precio_usd` (lista USD sin IVA) y `homea.fx_import`, precio MXN sin IVA = lista × 0.9 × FIX 17.967 y tachado = lista × FIX, "seguir vendiendo sin inventario". **109 activos** (solo canal Homea Headless); **11 en borrador** por descontinuados o reemplazados por la Serie Expressive (RC462705, RC472705, RC492705, RF411705, RF461705, RF471705, RF491705, RW414765, RW466765, RA492160, GH045010). `filtros.tipo` ganó 7 tipos de accesorio de refrigeración.
    - [x] Colecciones automáticas (por Tipo) publicadas en Headless: `refrigeradores` (10), `congeladores` (9), `cavas-de-vino` (6), `accesorios-de-refrigeracion` (95). La colección manual vacía "Refrigeración" pasó de handle `refrigeradores` a `refrigeracion`.
    - [x] Verificado por Storefront API: la colección Refrigeradores devuelve 7 productos activos con precio, tachado y metafields.
    - [x] **Filtros activados en Search & Discovery (Carla, 2026-10-09):** 17 filtros verificados por Storefront API (ver `docs/SEARCH-AND-DISCOVERY-FILTROS.md`).
    - [ ] Precios fijos al FIX del 06/10 hasta construir el recálculo diario (cron + Admin API).
    - [x] **Sitio conectado al catálogo vivo (2026-10-06, para visto bueno de Carla):** solo refrigeración Gaggenau (106 activos tras corregir 3 accesorios de campana mal clasificados, que volvieron a borrador) + los 4 Gaggenau del piloto que no son de refrigeración (también con Tipo, filtros, precio sin IVA con tachado y colecciones `parrillas`, `hornos`, `campanas`, `lavavajillas`).
      - **Imágenes:** fotos oficiales del sitio de Gaggenau US (`media3.bsh-group.com`: foto + planos de medidas, máx. 4) subidas al CDN de Shopify con nombre SEO (`gaggenau-<sku>-<descripcion>-N.webp`). 116 productos con foto; 8 accesorios sin foto publicada por Gaggenau (RA250220, RA220010, RA297600, RVA491160, RVA491660, RVA493060, RVA498160, RVA498660).
      - **Código:** `lib/shopify/catalogoVivo.ts` (Storefront API, caché 1 h, tag `catalogo`), `lib/shopify/htmlCatalogo.ts` (tarjeta, panel de filtros y ficha con el markup del preview), `lib/shopify/coleccionesWeb.ts` (tipo → colección → página), `public/catalogo.js` (filtros Y/O, orden, galería), `lib/reglas/reglaMarca.ts` + `data/reglas-compra.json` (regla marca + monto + stock), `data/filtros-web.json` (orden de filtros por subcat.2, generado de la tabla v2). Las páginas de Subcategoría 1 usan slots de rango `<!-- slot:catalogo-* -->…<!-- /slot -->` (si Shopify no contesta, queda el preview).
      - **Fichas:** `/producto/<sku>` para cualquier producto publicado (ISR on-demand, `dynamicParams`); las 5 del piloto conservan su HTML curado con precio y botón vivos (slots `precio` y `cta`). Precio con IVA y tachado; USD con equivalencia en pesos al TC del día; botón según la regla de compra (Gaggenau = Cotizar).
      - ⚠️ La Storefront API **ignora el filtro `sku:`**: la ficha busca el modelo como texto y exige SKU exacto.
    - [ ] Pendientes del front al escalar: paginar la rejilla (hoy pinta todas las piezas de la subcategoría); ~~incluir las fichas en `sitemap.xml`~~ (hecho 2026-10-13: `app/sitemap.ts` lista las fichas publicadas y las 3 PLP de tipo); migrar la acción del carrito (`lib/reglas/compra.ts`) a la regla de marca; ~~regenerar el índice del buscador para que enlace las fichas nuevas~~ (ya no aplica: buscador en vivo); ~~precio en pesos fijo al FIX del 06/10 hasta el cron diario~~ → resuelto 2026-10-10: el cron `/api/cron/tipo-cambio` (L–V 13:00) reescribe en Shopify los pesos de toda pieza en dólares con el TC del día (`lib/shopify/repreciar.ts`, operación masiva; `?simular=1` para ver sin escribir). Primera corrida: 204 productos de 17.967 → 18.42; DA020111 y AD223366 traían la cifra en dólares en el campo de pesos y quedaron corregidas. ⚠️ El cron solo corre en producción: hasta desplegar, los precios no se actualizan solos. ⚠️ 5 lavavajillas en borrador (DF210701, DF211701, DF480701F, DF481701, DF481701F) tienen la cifra en dólares en pesos y sin `homea.precio_usd`: corregir antes de publicarlas.
  - [x] **Cocción Gaggenau en Shopify (2026-10-09, pedido de Carla):** 183 productos revisados contra gaggenau.com/us (nombre oficial, galería y ficha técnica en PDF de cada modelo). **148 activos en Homea Headless:** 22 parrillas, 12 hornos, 5 microondas, 6 campanas, 5 cajones, 3 cafeteras y 95 accesorios de cocción. Tipo = subcat.2 (antes 97 decían "Electrodoméstico" y otros "Recubrimientos", "Calentadores", "Vapor", "Estufas"…), `filtros.*` por regla de familia de modelo (voltaje, Air Fry y tipo de llenado de agua sacados de la ficha técnica oficial), precio igual que refrigeración (lista USD × 0.9 × FIX 17.967, tachado = lista × FIX, `homea.precio_usd`) y descripción mínima sin "distribuidor autorizado".
    - **35 en borrador:** 28 equipos descontinuados o reemplazados por la Serie Expressive según la lista del proveedor (BO/BS/BX/BM/BMP 400 y 200, WS/WSP, DV, CMP250711, AI230700, AW230790) y 7 accesorios de lavavajillas (DA…, GZ010011), que no son Cocción. **BOP250612 sigue activo** aunque el proveedor lo marca "Phased out Sep '25" porque es ficha del piloto: confirmar con Artexa.
    - **Correcciones contra el sitio oficial:** AL400722 y su soporte AA409431 son de 48" (no 46"); los módulos Vario 200 son de 11" (no 12"); CX482612/CX492612 son Serie 400 (no Vario); AD702052 es una compuerta antirretorno, no un ducto telescópico; GN010330 y BA090100 son accesorios de horno (estaban como ducto de campana y de parrilla); LV030000 va a parrilla; los módulos de recirculación AA413723/AA442810 pasan a "Filtro o cartucho". En refrigeración, tres títulos de 35.5" → 36".
    - **Imágenes:** galería oficial de cada modelo (foto del aparato → ambientes → planos de medidas), revisada a ojo y sin duplicados: 205 fotos + 115 planos con nombre SEO. Gaggenau publica una sola foto para 27 equipos (hornos y microondas Expressive, cajones): la 2.ª foto sigue pendiente del portal BSH. 9 accesorios sin foto pública (AD442012/022/112/122, BA016106, GA022720/740, GA301010, GA601010).
    - **Colecciones nuevas** (automáticas por Tipo, publicadas en Headless): Estufas (vacía: Gaggenau no vende estufas), Microondas, Cajones, Cafeteras y Accesorios de cocción; sumadas a `lib/shopify/coleccionesWeb.ts`. Filtro **Bisagra / apertura** también en Hornos y Microondas (`data/filtros-web.json`).
    - **Sugerencias de compra:** `ACCESORIOS_POR_SUB1` incluye Cocción y `lib/shopify/sugerencias.ts` tiene reglas propias (tipo de accesorio → tipo de equipo, familia de modelo "para AL 400 y VL 414", medida). Listas oficiales regeneradas: 45 equipos con sugerencias (antes 15).
    - [ ] Decisiones abiertas (Carla): acabado "Gaggenau Metallic" se publicó como **Gris** y "acero inoxidable tras cristal (ahumado)" como **Inoxidable**; ~~los extractores Vario VL como diseño "Inducción con sistema de extracción"~~ → resuelto 2026-10-10: diseño nuevo **De superficie** (subcat.3 en el mosaico de Campanas, para extracción por módulos); los recirculadores como "Filtro o cartucho". Accesorios de lavavajillas: ¿subcategoría propia?
    - [x] **Contenido de ficha de cocción (2026-10-12):** los 33 equipos (hornos, microondas, cafetera, parrillas, campanas, cajones) con descripción exhaustiva en el formato único, `homea.dimensiones` leídas de los dibujos de la ficha técnica y PDFs en Shopify Files (28 fichas técnicas + 29 instructivos; GS471720/GS480720/GS481720 no tienen instructivo en gaggenau.com). Accesorios: solo medidas (decisión Carla) → 98 de 156 con `homea.dimensiones`; 58 sin medidas confiables (sin ficha o la ficha no trae cotas).
      - Pendientes que salieron: borrar 29 PDF duplicados en Shopify Files (nombre con sufijo UUID, sin uso); títulos GW453720 (8 3/16" → 8 7/16") y AL400722 (46" vs 48" nominal / 46 5/8" real); CX482612 se vende como 30" pero mide 31 5/8" (no cabe en hueco estándar de 30"); contradicciones en GN232110, AD220396, GA301010 (título 30", ficha 24") y piedras BA056134/BA058134/BA058135 (ficha dice EB333 36").
    - [x] **Formato único de descripción (2026-10-12):** las 6 lavavajillas y la campana AW442720 pasaron de tabla + títulos + negritas a párrafo + viñetas (como refrigeración); el gancho `homea.lead` ya no se pinta en la ficha; miga "Lavavajillas · Lavavajillas empotrable".
    - [x] **Filtros Altura (Estándar / ADA) y ruido exacto (2026-10-12):** `filtros.altura_ada` en Lavavajillas y refrigeración; `filtros.ruido` con el dB de la ficha técnica (38/39/42 dB…). Pendiente: altura de RW404761.
  - [x] **Ronda 2 (2026-10-09, respuestas de Carla) — manda la lista vigente del proveedor.** Regla: **solo se publica lo que está en la lista de precios vigente** (Gaggenau = lista de Artexa ago 2026, en Shopify Files `lista-precios-gaggenau-ago-2026.pdf`); lo único que puede estar fuera de lista son piezas en stock. Cruce modelo por modelo con esa lista:
    - **98 archivados en Shopify** (58 estaban activos): parrillas Serie 200 (VG 295, CG 280, CI), módulos Vario 200 de gas/inducción/grill, VI 414/492, VR 414, cafeteras CM 450/470, EB 333, MW 420, BSP 251, BOP 250, RB 282705, RF 463707 y 36 accesorios de la línea vieja 400 de refrigeración, además de los 28 descontinuados y las campanas AI 230 / AW 230. **Quedan activos 128 de cocción** (8 parrillas, 9 hornos, 4 microondas, 6 campanas, 5 cajones, 1 cafetera, 95 accesorios) y 68 de refrigeración.
    - **SEO:** cada ficha archivada va con 301 a su reemplazo ("Replaced by" del proveedor o el equivalente vigente) o a su listado: `data/redirects/productos-obsoletos.json`, leído por `next.config.js`. Al archivar productos en el futuro, agregarlos ahí.
    - **Precios:** 196 de 198 coinciden con la lista; corregidos RVY497790 (USD 29,987) y VG415211CA (USD 7,603).
    - **Medidas y nombres según la lista del proveedor** (no la web de Gaggenau): Vario 200 = 12", AL400722 = 46", CX = "Vario Serie 400" (combinables → Modulares), AD702052 = ducto telescópico, GN010330 = adaptador Gastronorm; AF210791 = 370 CFM (filtro "Hasta 400 CFM"). Opciones nuevas en las listas cerradas: ancho 12" y acabado **Cristal**.
    - **Acabado (Carla):** "Gaggenau Metallic" = Gris; acero inoxidable tras cristal / cristal ahumado = **Cristal** (18 productos: GO, GS, GM, GC, GV, GW).
    - **Fotos de artexa.com:** casi todo trae ahí la misma foto única de Gaggenau (o su logo de relleno). Se tomaron 22 fotos que sí aportan (interiores RVB/RVY, AW442720, RW404761, ambientes Vario) y la primera foto de 5 accesorios que no tenían (AD442022, BA016106, RA220010, RA250220, RA297600).
    - **Sin renglón de precio en la lista** (solo salen en tablas de compatibilidad, se dejan activos): AL400722, AL400792, AW442720, RVF417790, RVF467790, RVC467790, RW404761. ⭐ Confirmar con Artexa o pedir su lista completa.
    - Filtros en Search & Discovery: paso a paso en `docs/SEARCH-AND-DISCOVERY-FILTROS.md`.
  - [x] **Ronda 3 (2026-10-10, Carla) — filtros revisados uno por uno.** Bug del sitio corregido: un tipo del mosaico sin piezas (Parrillas → Profesional, Refrigeradores → 5 puertas) dejaba el catálogo sin filtrar; ahora cada tipo tiene su casilla en el panel y da 0. Probados los 44 tiles de Refrigeradores/Parrillas/Campanas y los rieles de Refrigeración y Cocción contra Shopify. Datos: cavas RVW417770/RVW467770/RW204770 = Panelable + Puerta **Vidrio** (regla: panelable con cristal = Panelable + Vidrio; Acero solo si trae panel de acero); VL414712/VL200120 = **De superficie**; AF210791 = **Slider**; "Modulares" en parrillas de 30"/36" solo para Gaggenau (la marca recomienda combinarlas). Anotado en las tablas _CLAUDE.
  - [x] **Accesorios de lavavajillas (Carla, 2026-10-09): SIN subcategoría nueva.** Viven en la colección Lavavajillas (Tipo = Lavavajillas) con `filtros.tipo` = "Accesorio de lavavajillas"; la web los muestra como la opción **Accesorios** del grupo "Tipo de producto" (`porInstalacion` / `accesorios` en `lib/shopify/coleccionesWeb.ts`, `tipoDePieza()` y `esAccesorio()`). 7 activos con foto y precio de la lista Artexa ago 2026: DA020011, **DA020111 (dado de alta, faltaba)**, DA045060, DA045061, DA042030, DA043000, GZ010011. Títulos con su compatibilidad (Tina Euro DF 210/480, Tina Alta DF 211/481) para que la ficha sugiera solo los que le quedan. **Patrón para cualquier otra subcategoría:** agregar `accesorios: { slug, nombre: "Accesorios" }` a su TipoWeb.
  - [ ] Resto de Gaggenau (lavavajillas): mismo proceso (DF 210 701, DF 211 701, DF 480 701F, DF 481 701, DF 481 701F están en la lista vigente y siguen en borrador).
  - [ ] Llenar después con fichas técnicas lo que el título no trae (voltaje, capacidad, CFM, ruido, servicios, zonas).
- [ ] **Filtros específicos por subcat.2** ⭐ (pendiente desde 2026-07-22): las páginas de subcat.1 de Cocina y Bar (`/productos/cocina-y-bar/<sub>`) ya existen con filtros a nivel subcat.1 y deep-link `?tipo=<subcat.2>`; falta definir e implementar el **set de filtros propio de cada subcat.2** (p. ej. Refrigeradores: estilo French Door/Duplex/Bottom Mount, panelable; Campanas: tipo de instalación y capacidad de extracción; Tarjas: nº de tazones). Se trabaja al conectar Shopify Search & Discovery / Storefront API, subcat.2 por subcat.2, partiendo de las fichas de tipo de `GUIAS/taxonomia-guias.json` (campo `filtros`) y de `docs/PATRON-FICHAS-TIPO.md`. Replicar después en las demás macrocategorías.

#### Buscador del catálogo (lupa del nav) ⭐ — construido, pendiente de reconectar
*Estado (2026-08-04): funcionando en `localhost` con los 305 Gaggenau. Piezas: `components/BuscadorOverlay.tsx` (capa que abre sin salir de la página, con autocompletado en línea) → `app/api/buscar/route.ts` → `lib/catalogo.ts` → `data/catalogo-index.json` ← `scripts/build-search-index.mjs`. Cada fila muestra marca, SKU, nombre corto, precio **con IVA** en su moneda e imagen.*

- [ ] **Regenerar el índice al cerrar el catálogo** (`node scripts/build-search-index.mjs`) — mismo paso que 4.3, aquí queda por si se entra por esta sección.
- [ ] **Revisar los diccionarios del script con el catálogo completo**: `RE_APARATO` (qué sustantivos abren un aparato vs. una refacción) y `CATEGORIAS` (título → categoría, que decide la imagen) se calibraron **solo con Gaggenau**. Con 77 marcas van a aparecer casos nuevos — tarjas, grifería, minisplits, chimeneas.
- [x] **Solo productos publicados (2026-10-13).** El buscador consulta en vivo el canal Headless: los borradores y archivados no aparecen nunca.
- [x] **Migrado a Storefront API (2026-10-13).** `lib/shopify/buscar.ts` usa `search` (no `predictiveSearch`, que en el canal Headless devuelve vacío) con `prefix: LAST`: empata título, marca, tipo, etiquetas y SKU; hasta 48 resultados por consulta, paginados en memoria; SKU exacto primero, luego prefijo de SKU, luego títulos que empiezan igual, equipos antes que accesorios. El ghost text se calcula sobre los resultados de cada consulta (marcas, SKUs, n-gramas del nombre); "gagg" completa la marca desde `data/marcas.json` si tiene piezas. Precio con IVA en su moneda (`precioPublico`), miniatura del CDN y ficha `/producto/<sku>` para toda pieza publicada. Caché 5 min por consulta (Data Cache, etiqueta `catalogo`). El componente no cambió.
- [ ] **Enlazar los resultados a su PDP.** Hoy solo los 5 con ficha publicada abren página propia; el resto cae a WhatsApp con el SKU prellenado. Al existir las PDP masivas, `fichaDeSku()` debe apuntar a la ruta real.
- [ ] Imágenes: hoy el buscador usa packshot por SKU cuando existe y foto de categoría si no. Al cargar las imágenes reales (4.2) **quitar el fallback por categoría** — cada producto con la suya.

### 4.5 Lógica comercial y checkout
- [ ] **"Cotizar" vs "Comprar"** por colección/etiqueta.
- [ ] **Checkout hospedado en Shopify** para bajo ticket (cart → checkout URL).
- [ ] **Definir cómo se cotiza cada caso** ⭐: (a) MXN bajo ticket → compra directa en checkout; (b) MXN alto ticket → CTA "Cotizar" → lead/WhatsApp; (c) **USD → si o sí pasa con un ejecutivo, sin excepción**. Identificar los productos USD viene de la homologación (4.1, tag `moneda:USD`).
- [x] ⭐ **DECISIÓN (Carla, 2026-10-06): precios USD — modelo Artexa + regla de compra por marca.**
  - **En la web** las marcas USD se publican en dólares, como Artexa ("USD $X + IVA" + tipo de cambio). **Shopify guarda el monto en pesos, oculto al público**, solo para que funcionen el filtro de precio y el carrito: precio MXN = USD × FIX del día, recalculado solo por el cron (`/api/cron/tipo-cambio`) con la Admin API. Nadie toca precios a mano. Hoy los borradores USD tienen la cifra en dólares en el campo de pesos (p. ej. USD 8,813.98 → $8,813.98 MXN): se corrige con este proceso.
  - **Regla de compra por marca:** cada una de las 68 marcas SHOPIFY es *Comprar en línea* (checkout al TC del día) o *Solo cotizar* (entra al carrito, pero al pagar se manda como cotización al vendedor: borrador de pedido en Shopify + WhatsApp con folio). **Carrito mixto:** si trae al menos una marca *Solo cotizar*, va a cotización; si todas son *Comprar en línea*, va al checkout.
  - [x] ⭐ **`REGLAS DE COMPRA POR MARCA_CLAUDE.xlsx` llenado por Carla (2026-10-06).** 67 marcas (Elkay eliminada). **Solo cotizar (21; 20 desde el 2026-10-08, sin U-Line):** Asko, Benessi, Bertazzoni, Bosch, Brizo, Cove, Delta, Dexa, Franke, Gaggenau, Gessi, Hoshizaki, Miele, Pitt, Scotsman, Sub-Zero, The Galley, Thermador, ~~U-Line~~, Viking, Wolf. Las demás: regla general ($100,000 MXN con IVA); stock/oferta comprable en todas. Monedas confirmadas: Dawn, Faber, Fulgor Milano, Mont Alpi, Nantucket y Summit = USD; Supra = MXN.
    - [x] **Regla aplicada en el carrito (2026-10-06):** `lib/shopify/normalizar.ts` evalúa `decidirCompra` por línea con los datos de Shopify y el proyecto queda `checkout` o `cotizacion`; la excepción de los 5 Gaggenau se retiró (`lib/reglas/compra.ts`).
    - **Marcas con "Validar margen con lista PPS"** (grupos Mabe y Whirlpool: Acros, Easy, GE Profile, Haier, IEM, IO Mabe, KitchenAid, Mabe, Maytag, Whirlpool): el proveedor da **costos** y HOMEA calcula el precio; **los precios cambian por temporada, constantemente**. La carga de precios a Shopify de estas marcas tiene que poder repetirse seguido y sin esfuerzo (mismo proceso, re-ejecutable).
  - [ ] Pasar la regla a `data/marcas.json` (campo `compra`), que lee `lib/reglas/compra.ts` por la marca (vendor). Cambiar la regla de una marca = un cambio en ese archivo, sin re-etiquetar productos en Shopify.
  - **Dónde vive el bloqueo:** en el servidor del sitio (`compra.ts` decide antes de mandar al checkout). Shopify no permite bloquear el checkout por marca en el plan Basic: las validaciones de checkout (Shopify Functions) en apps propias son solo de Shopify Plus (verificado en shopify.dev). Respaldo: Shopify Flow etiqueta y avisa si entra un pedido con una marca *Solo cotizar*.
  - [x] Permisos de la app "HOMEA Sitio Web" para que corra solo: `read/write_products` (precio diario), `read/write_draft_orders` (cotización → borrador), `read/write_inventory` (stock del outlet). **Activos y verificados 2026-10-06** (versión `homea-sitio-web-2`; hubo que reinstalar la app desde el Dev Dashboard para que la tienda los aplicara). La app "HOMEA Catalogo" (todos los permisos) **no va a Vercel**: solo en la Mac si algún día se usa.
  - [x] **Precios: Shopify SIN IVA, la web CON IVA, con precio tachado** (Carla, 2026-10-06). Las listas se suben sin IVA; Shopify suma el 16% en el checkout (verificado con un cálculo de borrador: "Todos los precios incluyen impuestos" apagado es lo correcto). En Shopify: precio = lista − descuento PLATA; precio de comparación = lista (MXN al FIX del día). En la web: USD con IVA, tachado = lista + IVA.
  - [x] ⭐ **Compra en línea EN PAUSA (Carla, 2026-12-08):** sin medidas de embalaje no hay envío automático, así que todo (también lo de stock) va a pre-cotización con un mensaje único (tiempos de entrega y envío variables, tipo de cambio si hay dólares). `COMPRA_DIRECTA_ACTIVA = false`; las reglas se conservan. Límite general bajado a **$50,000 MXN con IVA**. Detalle: `docs/REGLAS-CARRITO-Y-COMENTARIOS.md` §0.
  - [x] ⭐ **Regla de compra (Carla, 2026-10-06): marca + monto + stock.** (1) Lo que está en stock/oferta → siempre se compra; (2) marcas de la lista "solo cotizar" → cotizar; (3) precio de venta > $100,000 MXN con IVA → cotizar; (4) lo demás → se compra. Carrito con algo para cotizar → todo a cotización.
- [x] ⭐ **"Mi proyecto" (Carla, 2026-10-06, modelo Artexa):** el carrito se llama *Mi proyecto* (nav, cajón, botón "Agregar a mi proyecto" en fichas). Toda pieza entra; al cerrar: todas comprables → "Pagar en línea" (checkout Shopify); alguna se cotiza → "Solicitar cotización por WhatsApp" con el proyecto completo (modelo, cantidad, precio público con IVA, subtotal/IVA/total estimados). Probado con carrito real.
- [x] **Revisión del cajón y wishlist (Carla, 2026-10-08):** (a) la wishlist ya no es un cajón: el corazón del nav lleva a la página `/wishlist` (`preview/wishlist.html` + `public/wishlist.js`), con filtros por marca y tipo, orden, "Agregar a mi proyecto" por pieza y cotización por WhatsApp; `noindex`. (b) "Mi proyecto": al sostener el cursor 2 s sobre el botón del nav aparece un vistazo con las piezas y el total (`components/ProyectoPeek.tsx`, solo con cursor fino). (c) Pieza del cajón en este orden: marca · serie → nombre → modelo → En stock/Bajo pedido → precio final con IVA → tachado → cantidad (se quitaron "Se cotiza"/"Pago en línea", el eyebrow "Mi proyecto · N piezas" y las notas explicativas). (d) Totales: subtotal en pesos sin IVA → ahorro (lista − venta, si hay) → IVA 16 % → "Total estimado" (hay USD) o "Total en pesos" → notas según moneda y pieza > $100,000 MXN sin IVA (`montoAlto`) → botón "Enviar listado por WhatsApp" (hay USD o algo se cotiza) o "Pagar" (checkout directo).
  - [x] **Reglas del cajón = Excel (Carla, 2026-10-08):** la moneda de lista NO decide: el botón es "Pagar" si el proyecto es `checkout` (todas las piezas cumplen stock / marca / monto) y "Enviar listado por WhatsApp" si alguna se cotiza. El límite de monto se compara CON IVA en los dos sitios (`decidirCompra` y `montoAlto`). Notas al pie según la situación (se cotiza · se paga · hay dólares · pieza > $100,000).
  - [x] **Formato de cotización preliminar (2026-10-08):** `/cotizacion?p=SKU:cant,…&n=&t=&c=&y=` (`app/cotizacion/page.tsx`, `lib/cotizacion.ts`): hoja imprimible estilo SAE simplificado con folio `HW-AAMMDD-XXXX` (derivado de las partidas y la fecha, sin base de datos), fecha y vigencia a 2 semanas (14 días, desde 2026-10-13), datos del cliente, partidas con miniatura · modelo · descripción · P/U con IVA · importe, subtotal / descuento / IVA / total en pesos, notas y 5 cláusulas resumidas del formato SAE. Los precios se recomponen con Shopify y el FIX del día al abrirla; `noindex`. El cajón pide nombre (obligatorio), teléfono, ciudad y tipo de proyecto antes de abrir WhatsApp; el mensaje lleva folio, link y partidas.
  - [x] **Fichas piloto al formato vivo (2026-10-08):** las 5 fichas curadas (`preview/producto-*.html`) ya se sirven con `fichaHtml` (galería, pestañas, fichas técnicas, sugerencias); el HTML del preview solo queda como respaldo si Shopify no contesta y aporta el gancho cuando el producto no trae `lead`.
  - [x] **Wishlist (2026-10-08, 2.ª ronda):** flecha del desplegable dentro del recuadro, sin línea dorada al pasar sobre la foto, cuadro final "¿Agregamos tu wishlist a Mi proyecto?" → botón "Agregar" (manda al proyecto las piezas visibles, una por una) + "Cotizar por WhatsApp" secundario.
  - [x] **Página /mi-proyecto (2026-10-08):** mismo diseño que /wishlist (hero, rejilla de tarjetas con cantidad y quitar, cuadro de cierre). Lee el carrito por contexto (`useCarrito` en `components/CarritoProvider.tsx`, que ahora envuelve `<main>`); totales, notas y botón son `components/ProyectoCierre.tsx`, compartido con el cajón. Sin peros → "Pagar"; si algo se cotiza → notas + WhatsApp con formulario. Enlace "Ver mi proyecto completo" en el cajón. Vistazo del nav al sostener el cursor **1 s** (antes 2).
  - [x] **Reglas y comentarios documentados:** `docs/REGLAS-CARRITO-Y-COMENTARIOS.md` (la regla del Excel en orden, matriz situación → botón + comentario, casos sin texto propio).
  - [x] **Pre-cotización en modal (2026-10-08, noche):** "Enviar listado por WhatsApp" cierra el cajón y abre al centro, con fondo oscuro, el formato de pre-cotización (`components/PreCotizacion.tsx` + `PreCotizacionModal.tsx`), calcado del formato SAE (`Downloads/cot.muestra.pdf`) sin datos fiscales: logo, dirección y teléfonos, clave `HW-AAMMDD-XXXX` y fecha de emisión; datos del cliente (nombre, teléfono, ciudad, CP, correo opcional) y nombre del proyecto como cajas de llenado; moneda MXN / USD / MIXTA (**el dólar no se convierte aquí**); tabla cantidad · modelo · descripción · P/U · descuento · importe · imagen; totales por moneda (pesos primero, luego dólares): ahorro, subtotal, IVA 16 %, total; nota "Se le proporcionará un tipo de cambio vigente…". Al final, Enviar por WhatsApp (folio + link `/cotizacion?p=…` + datos + partidas + totales). `/cotizacion` muestra el mismo componente en solo lectura, con Imprimir/PDF. Por línea, el servidor manda `cotizacion: {moneda, lista, unitario, descuento}` sin IVA en moneda original (`lib/shopify/normalizar.ts`).
  - [x] **Nav y cajón (2026-10-08, noche):** se retiró el vistazo (dropdown). Sostener el cursor 0,5 s sobre "Mi proyecto" abre el cajón; el clic lleva a `/mi-proyecto` (href `mi-proyecto.html` en el preview → LINK_MAP). El título "Tu proyecto." del cajón enlaza a la página (flecha al hover). Cantidades: "+" solo se topa en piezas en stock con existencia conocida (lo bajo pedido reporta 0 y se sigue vendiendo); "−" se detiene en 1. Totales: Subtotal a precio de venta (lista) − Ahorro (descuento × cantidad) + IVA 16 % = Total (`carrito.subtotalLista`).
  - [x] **Pre-cotización, pulido (2026-10-08, noche):** cabecera logo + dirección/contacto en bloque; campos con "Llenar campo" / "Opcional" y hover; fila de encabezados en espresso, cantidad separada de modelo, líneas alineadas; totales iguales al cajón (subtotal a lista − ahorro + IVA = total, por moneda); texto "¡Llena los campos correspondientes, descarga tu cotización y envíala por WhatsApp. ¡Así de fácil!"; botones **Descargar PDF ↓** (imprimir → PDF con el folio como nombre) y luego Enviar por WhatsApp.
  - [ ] **Numeración de pre-cotizaciones (decisión Carla):** hoy el folio `HW-AAMMDD-XXXX` se deriva de partidas + fecha (sin registro). Propuesta: consecutivo `PC-000001` registrado al descargar/enviar en un metaobjeto de Shopify (folio, fecha, cliente, partidas, totales) vía `/api/precotizacion`; requiere permiso `write_metaobjects` en la app Admin.
  - [ ] Pendientes del formato: número a letra en el total (como SAE), documento congelado (PDF en Vercel Blob con el folio) para revisiones futuras de cliente y vendedor, borrador de pedido en Shopify con folio oficial, y que el envío cree el lead (hoy `/api/lead` pide correo y el formulario no lo lleva).
  - [ ] **Formato de cotización con datos del cliente** ⭐: formulario (nombre, teléfono, ciudad, tipo de proyecto) antes de enviar por WhatsApp, para que el vendedor reciba todo; después, borrador de pedido en Shopify con folio.
- [~] **Productos en USD → SIEMPRE con ejecutivo** (sustituido por la regla marca + monto + stock; las marcas USD están en la lista "solo cotizar") ⭐: en la PDP mostrar la nota *"Este producto se cotiza en dólares (USD). El tipo de cambio y el descuento los confirma tu ejecutivo de ventas"* (cláusula 6 del formato de cotización: TC Santander a la venta). Al intentar agregarlo al carrito se **intercepta** y se manda al usuario **directo a cotizar por WhatsApp** con el modelo prellenado — el vendedor revisa precio, descuento y tipo de cambio manualmente. **Un producto USD nunca llega al checkout de Shopify.**
- [x] **Pre-cotización = pedido borrador de Shopify (2026-10-12, decisión Carla):** al descargar el PDF o enviar por WhatsApp desde el modal de Mi proyecto, `/api/cotizacion` crea (o actualiza, si el cliente corrige datos) un **pedido borrador** con tag `pre-cotizacion-web`, datos del cliente en nota y atributos, piezas al precio del día y el documento congelado en el metafield `homea.cotizacion`. Folio = número del borrador tal como sale en Shopify (`#D12`, desde 2026-12-08; antes `HW-D12`); **todos los campos obligatorios** y **condiciones comerciales** al pie (2026-12-08, `lib/condicionesComerciales.ts`); liga corta firmada `/c/<ref>` (noindex). Las reglas de compra se respetan: el sitio nunca muestra la liga de pago del borrador; solo el vendedor puede mandarla desde el admin. Sin costo en el plan Basic. Respaldo si Shopify falla: la liga sin guardar `/cotizacion?p=…`. Código: `lib/cotizacionServidor.ts`, `app/api/cotizacion`, `app/c/[ref]`.
- [x] **Flete en la compra en línea (Carla, 2026-12-08):** al pagar, opción A (paga el producto aceptando con casilla que el flete se cotiza y cobra aparte) u opción B (total con flete incluido vía borrador `pedido-flete-por-cotizar`). Envío de Shopify renombrado a "Envío a domicilio · flete por cotizar". Pendientes de Carla (retiro en bodega, Flow, plantilla de factura): `PENDIENTES-CARRITO-SHOPIFY.md` §8.
- [ ] **Lista de cotización (wishlist → vendedor)** ⭐ (idea original, sustituida por el borrador de arriba): el usuario arma su lista de productos y la envía directo al vendedor en **formato de cotización simplificado** — solo **modelo + título + imagen principal** por partida (versión sencilla del formato SAE). Flujo: wishlist (localStorage, ya en fase 1 en `preview/wishlist.js`) → route `/api/cotizacion` en Vercel genera el documento (XLSX/PDF con folio y fecha) → URL del documento → se comparte **automáticamente por WhatsApp al ejecutivo** junto con la lista en texto. 100% front-end + serverless: **no toca Shopify** (su carrito/checkout sigue intacto para MXN bajo ticket). Opcional: el mismo envío crea el lead en **KOMMO** vía webhook.

### 4.6 Google Shopping — Merchant Center + feed + campaña ⭐ NUEVO
> 📅 **Cuándo (Carla, 2026-12-08): 1 semana después del corte de migración**, no antes (Google revisa cada producto en www.homea.mx; hasta el corte es OXATIS y la tienda tiene contraseña). Feed **propio** desde el sitio, no la app Google & YouTube. Pasos y reparto: `DIA-DE-MIGRACION.md` §D.8.

*Anuncios de Shopping (las fichas con foto/precio del buscador) con **conexión directa al ecommerce**. Depende de catálogo con datos+imágenes (4.1/4.2) y del tracking de la Fase 3.5. Puede arrancar con un **set curado de productos prioritarios** antes de tener los 25k.*

**a) Infraestructura**
- [ ] Crear **Google Merchant Center** de HOMEA y **verificar/reclamar el dominio** `www.homea.mx`.
- [ ] **Vincular Merchant Center ↔ Google Ads** (la cuenta y conversiones ya montadas en Fase 3.5).
- [ ] Activar el **feed de producto desde Shopify** (canal *Google & YouTube* / Content API). ⚠️ **Clave headless:** la **URL de destino (`link`) de cada producto en el feed debe apuntar a la PDP en `www.homea.mx` (Vercel), NO al storefront `homeashop.mx`** (que va `noindex`/password). Confirmar el dominio del feed para no mandar tráfico pagado a la tienda oculta.

**b) Productos "más buscados" publicados y aprobados** (lo que pediste)
- [ ] **Priorizar el feed** con la franquicia SEO real (datos en `seo-data/ANALISIS-GSC.md`): **refrigeración panelable / built-in** (`refrigerador panelable`, `refrigeradores pareja panelables`, counter-depth, 80 cm), **marcas premium + intención de precio** (Sub-Zero, Wolf, Thermador, Monogram, Miele), **exterior** (asadores empotrables, cavas de vino) y **SKUs exactos** que ya rankean.
- [ ] Asegurar **datos de feed completos** por producto prioritario: título optimizado, **precio**, **disponibilidad**, **marca**, **GTIN/MPN**, **imagen de calidad** (de 4.2) y categoría (`google_product_category`).
- [ ] Resolver **diagnósticos/desaprobaciones** en Merchant Center hasta dejar los prioritarios **aprobados** (sin esto no se muestran).

**c) Campaña**
- [ ] Lanzar **campaña de Shopping** (o **Performance Max** con feed) en Google Ads, segmentada al set prioritario; pujas hacia **compra directa** (bajo ticket) y, donde aplique, "Cotizar" como conversión secundaria (alto ticket).
- [ ] Estructurar por **grupos de productos** (marca / categoría) para controlar puja y presupuesto.
- [ ] Loop de optimización: revisar **diagnóstico de feed + términos de búsqueda + ROAS**; ampliar cobertura del feed conforme se completa la migración de los 25k (4.3).

**Entregable:** ~25k productos consumidos por la app, con imágenes (priorizadas), **filtros precisos** y checkout operativo; **feed de Shopping vivo en Merchant Center con los productos más buscados aprobados y una campaña de Shopping/PMax activa apuntando a las PDP de `homea.mx`**.

---

## 🔵 Fase 5 — Función general, QA y lanzamiento
- [ ] **QA FUNCIONAL:** búsqueda, **filtros**, carrito, checkout, formularios→KOMMO, WhatsApp, enlaces. Todo debe funcionar de verdad.
- [ ] **QA del buscador:** que busque por SKU y por lenguaje natural contra el catálogo final (ya en vivo desde Shopify), que el precio con IVA cuadre con la PDP y que **no aparezcan productos en borrador** (hoy no aparecen: solo lee el canal Headless).
- [ ] **QA de la regla USD → solo ejecutivo:** verificar que **ningún producto en dólares** pueda llegar al checkout de Shopify; el intercepto a WhatsApp debe funcionar en PLP, PDP y carrito.
- [ ] Accesibilidad (WCAG) y **Core Web Vitals** móvil (la gran oportunidad vs OXATIS). *El responsive en sí se adelantó a la **Fase 3.6**; aquí solo se verifica el resultado final.*
- [ ] ⭐ **Medir rendimiento en CAMPO, no en local (decisión Carla, 2026-09-25).** Línea base medida sobre el build de producción servido en localhost: home **719 KB** (fuentes 343 · imágenes 199 · JS 145 · CSS 31 · HTML 33), `/contacto` **555 KB**, LCP y FCP **188 ms**, CLS **0.003**. Son el mejor caso y ya están holgadas: **no seguir exprimiendo bytes con esas cifras**. Lo que decide es el dato de campo (CrUX / PageSpeed sobre el dominio en vivo y GSC → Core Web Vitals); volver a ajustar **después** del corte de migración, con usuarios reales, y solo si el campo lo pide.
- [ ] 🔒 **Venta en línea bloqueada mientras se prueba (Carla, 2026-12-29):** nada se paga hasta poner `VENTA_ABIERTA=1`; versión de referencia, lista de 885 productos y cómo reabrir en `docs/BLOQUEO-DE-VENTA.md`.
- [ ] **Corte de migración** — paso a paso completo en **`docs/DIA-DE-MIGRACION.md`** (2026-12-04): apuntar **DNS de `homea.mx` (GoDaddy) a Vercel**, activar **todos los 301**, subir **sitemap propio** a GSC, validar indexación.
- [ ] ⭐ **Medición lista para el corte (revisión por API 2026-12-04).** Ya está: GA4 + Google Ads + Pixel en el sitio nuevo (Fase 3.5), mismo flujo de GA4 que hoy mide www.homea.mx (historial continuo), GA4 vinculado a Google Ads (se ven campañas y costo), los 301 conservan `gclid`/`utm_*`/`fbclid` (antes se perdían), y de las 517 URLs con más tráfico (500 de GSC sep–dic + landings de Ads) **511 quedan bien** (503 llegan a una página 200 y 8 son líneas descontinuadas con 410); faltan 6 sin destino (abajo). Falta, en orden:
  1. ✅ **Hecho por Carla 2026-12-04** (eventos clave: whatsapp_click, begin_checkout una vez por sesión sin valor fijo, sign_up; form_submit desmarcado). Instrucción original — **GA4 → Admin → Events (Key events):** marcar `whatsapp_click` como **evento clave** (hoy NO lo es) y también `sign_up` y `begin_checkout`. **Desmarcar `form_submit`**: hoy es el único evento clave y más de la mitad son búsquedas de OXATIS (PBSearch.asp), no leads.
  2. ✅ **Revisado con Carla 2026-12-04:** no hay conversiones importadas de GA4 (Ads nunca optimizó por form_submit). La acción **Whatsapp_Nuevo** (Contacts, principal, sin valor, una por clic, 90 días) usa la etiqueta `FOtcCJC8nIMcEI-2h-so`, confirmada: el sitio nuevo sigue alimentándola. Su aviso "Needs attention" es la sugerencia de conversiones mejoradas: no aplica a un clic de WhatsApp. Se eliminan "Whatsapp Click" (nunca registró) y "Android installs" (HOMEA no tiene app); "Store visits" la administra Google y no se edita. Nota original — **Google Ads → Objetivos → Conversiones:** revisar qué conversiones son "principales". La de WhatsApp (`FOtcCJC8nIMcEI-2h-so`) sigue igual en el sitio nuevo; si alguna campaña optimiza por el `form_submit` importado de GA4, cambiarla. La del formulario de contacto (`AVytCPrz7IMZEI-2h-so`) deja de dispararse en homea.mx.
  3. **Google Ads → anuncios:** las URLs finales en `www.homea.mx/PBCPPlayer.asp?ID=…` ya redirigen (a /ofertas) con gclid, pero conviene cambiarlas a la página nueva. Casi el 90 % de las visitas de Ads llegan a promociones.homea.mx, que no cambia.
  4. **Dominio del checkout (Carla 2026-12-04: `homeashop.mx` NO va a existir, la tienda se publica en homea.mx).** Como www.homea.mx lo sirve Vercel, el checkout de Shopify necesita un subdominio propio conectado a Shopify como dominio principal (p. ej. `checkout.homea.mx`, CNAME a Shopify en GoDaddy). Con un subdominio de homea.mx GA4 y Meta comparten cookies solos y **no hace falta** configurar dominios cruzados en GA4. Si el checkout se quedara en `*.myshopify.com`, entonces sí: GA4 → Data streams → homea.mx → Configure tag settings → Configure your domains.
  5. **Compras en GA4 y Meta (código propio, 2026-12-07):** dos píxeles personalizados en Shopify → Eventos del cliente. `shopify-pixels/google-compra.js` → `purchase` a GA4 con el mismo visitante/sesión del sitio (cookie `_ga`); Google Ads lo importa de GA4 como conversión principal. `shopify-pixels/meta-compra.js` → `Purchase` al Pixel `261643274699210` (SKU como en el sitio, `eventID` = pedido); **Meta Purchase HOMEA ya está conectado** (2026-12-07). Más la API de Conversiones desde el servidor: webhook `orders/create` → `app/api/shopify/pedidos` → Meta, mismo `eventID`, solo pedidos del sitio con publicidad aceptada; `META_CAPI_TOKEN` ya en Vercel, faltan el webhook y `SHOPIFY_WEBHOOK_SECRET`. Sin la app de Facebook & Instagram (contaría doble); la app "Google & YouTube" quedó instalada sin conectar y se puede quitar. Pasos y comprobación: `DIA-DE-MIGRACION.md` A3b/A3c. Fecha sugerida del corte: martes 15 o miércoles 16 de diciembre, 7:00 (A11).
  6. **Search Console:** hoy no hay ningún sitemap enviado. El día del corte enviar `https://www.homea.mx/sitemap.xml`. Opcional: propiedad de dominio `sc-domain:homea.mx` (TXT en GoDaddy) para ver también promociones.
  7. **GA4 → Admin → Data filters:** filtro de tráfico interno (IP de la oficina/showroom) y no contar `localhost`/`vercel.app`.
     - ✅ **2026-12-07 (Carla):** regla de tráfico interno `Oficina y showroom HOMEA` con la IP `189.141.22.9` (oficina y showroom comparten red). Falta confirmar que el filtro *Internal Traffic* quedó en **Active** y no en *Testing*. La IP puede cambiar con el proveedor: si aparecen visitas internas contadas, revisarla otra vez.
     - ✅ **2026-12-07 (Carla):** GA4 ligado a Search Console (`https://www.homea.mx/`, flujo homea.mx).
     - ⏰ **RECORDATORIO, revisar el 2026-12-09:** que en GA4 → Reports → Search Console ya salgan datos (Consultas y Páginas de destino orgánicas). Si no aparece la sección, publicarla desde Reports → Library.
  8. ✅ **Destinos decididos por Carla (2026-12-17):** las fichas de tanque y de recarga de CO₂ (130 clics sep–dic) van a `/producto/tanqueco2recarga`; las fichas PDF de Profile, a `/marcas/ge-profile`; los 2 PDFs con nombre numérico (fichas ASKO) y las listas de Firplak, a la home (`/`) por el momento. En `data/redirects/oxatis-manual.json`.
- [ ] **Doble medición de promociones.homea.mx:** su página carga su propio GA4 (`G-YFDJQ840TR`) y además `GTM-K2VNM5PH`, cuya etiqueta de Google Ads trae el GA4 de homea.mx: unas 3,200 sesiones de promociones aparecen también en el flujo de homea.mx. No tocar en plena campaña (las conversiones de Ads de promociones salen de ese GTM). Mientras tanto los análisis separan por flujo + hostname. Arreglo de fondo: en promociones, cargar solo su GA4 y la conversión de Ads con `send_to`, sin el GTM.
- [ ] **Análisis de comportamiento con Microsoft Clarity** ⭐ NUEVO: instalar **Microsoft Clarity** (gratis) en el front-end **en el corte de lanzamiento** para que capture datos desde el día 1 — **heatmaps** (clics, scroll, áreas muertas) y **grabaciones de sesión**. Complementa GA4/Meta Pixel (que miden *qué* pasa) mostrando *cómo* navegan los usuarios. Durante el **monitoreo post-lanzamiento**, revisar: dónde abandonan, qué CTAs ("Cotizar"/WhatsApp/"Comprar") se ven y cuáles se ignoran, rage-clicks y fricción en filtros/PDP → alimenta iteración de conversión.
- [ ] **No matar OXATIS de golpe**; **monitoreo post-lanzamiento** 2–6 semanas vs. línea base.
- [ ] ⭐ **No engordar `preview/assets` (nota 2026-09-25).** Son **53 MB de los cuales el 100 % son copias byte a byte** de `public/assets` (0 archivos exclusivos; `public/` tiene además 686 archivos propios, 27 MB). **El usuario nunca los descarga** — Next solo sirve `public/` — pero viajan en cada clon y en cada subida a Vercel. No duele hoy; la regla es **no hacerla crecer**: los heros de marca (26 MB) viven solo en `public/` a propósito. Si algún día molesta el peso del repo, se puede dejar de duplicar, a cambio de que el preview estático deje de verse completo al abrirlo suelto.
- [ ] 🔒 **Repo sin información delicada antes de lanzar:** confirmar que ya se borraron los Excel de catálogo con precios y costos, y que se decidió qué hacer con el historial de git (ver el recordatorio en la Fase 4).
- [x] ✅ **Cerrada (verificado 2026-12-14):** `.vercelignore` + `vercel.json` (build a `dist/` solo con index, tokens, assets y fonts) desde 2026-09-23; los archivos internos (`PRECIOS_CLAUDE_2026.xlsx`, `prices.json`, `.py`, README, HTML de trabajo, flyers) responden 404 en promociones.homea.mx. ~~**Cerrar la fuga de precios en `promociones.homea.mx`** (hallazgo 2026-09-04, marcado por Carla como punto a revisar cerca del lanzamiento): la raíz de la carpeta del proyecto (`~/Documents/Landing Pages Homea 2026/Homea Promociones`, repo `Homeaamx/promociones-homea`) contiene archivos de trabajo internos que Vercel sirve públicos — verificado con HTTP 200: `PRECIOS_CLAUDE_2026.xlsx`, `prices.json`, `*_rows.json` por marca, scripts `.py`. Cualquiera con la URL puede descargar las listas de precios. Fix: mover esos archivos a una carpeta fuera del deploy o excluirlos con `.vercelignore`, y redesplegar.~~

**Entregable:** sitio en producción en `www.homea.mx` (servido por Vercel) sin pérdida de SEO, **con Microsoft Clarity capturando comportamiento desde el lanzamiento**.

---

## 🔵 Fase 6 — Contenido editorial: blogs en Guías (cadencia quincenal) ⭐ NUEVO
*Trabajo continuo: alimentar la sección **Guías** con artículos/blogs publicados de forma **quincenal** (cada 2 semanas). Refuerza la función de "guía de compra" del sitio y construye autoridad SEO orgánica sostenida.*

- [x] **Dónde se publica (2026-10-14):** blog **Guías** de Shopify; el sitio lo lee por Storefront API y ubica cada entrada por etiquetas (`docs/GUIAS-BLOG-SHOPIFY.md`). Se borraron las 39 guías de ejemplo del JSON y se subieron **16 guías reales, ocultas** (una por subcategoría/macro).
- [x] **16 guías publicadas** en Shopify (2026-10-14). Pendiente: imagen de encabezado propia y marcas en Lavandería, Aire acondicionado y Filtros.
- [ ] **Cadencia:** publicar **un blog/guía nuevo cada 2 semanas** (quincenal) en la sección Guías (`/guias`).
- [ ] **Calendario editorial:** definir temas por quincena alineados a las macrocategorías (Cocina y Bar, Exterior, Baños, etc.) y a búsquedas reales (GSC / keywords).
- [ ] **SEO por artículo:** title/description, canónico, JSON-LD (Article/FAQ), enlazado interno a productos y otras guías, imágenes con nombres SEO.
- [ ] **Flujo de publicación:** redacción → revisión → publicación en Guías → indexación (sitemap) → difusión (redes/WhatsApp/email).
- [ ] **Medición:** seguir tráfico orgánico y conversiones (lead/WhatsApp) por guía para priorizar próximos temas.

**Entregable:** flujo editorial vivo con **publicación quincenal** en Guías; biblioteca de contenido que crece y suma SEO orgánico mes a mes.

---

## 🔵 Fase 7 — Cuentas de cliente (después de publicar) ⭐ NUEVO (2026-10-10)
*Decisión Carla (2026-10-10): se deja para **después de publicar** `homea.mx`. Objetivo: que el cliente no pierda su proyecto ni su wishlist al salir del sitio, cambiar de dispositivo o regresar semanas después (hoy: wishlist en el navegador, carrito ~10 días en Shopify).*

- [x] **Paso 1 (2026-11-03):** botón "Iniciar sesión" en la barra superior, a la derecha de las redes → cuenta hospedada de Shopify (`shopify.com/68807884860/account`, correo → código): pedidos, direcciones y perfil. Cuentas nuevas ya activas, enlace de acceso visible en el checkout, no obligatorio. Abre en pestaña nueva mientras la cuenta regrese a homeashop.mx.
- [ ] **Al publicar homea.mx:** el botón "Comprar ahora" y el logo de la cuenta llevan al dominio de la Tienda online (homeashop.mx). Se arregla con la redirección planeada homeashop.mx → homea.mx (tema mínimo que redirige, dejando el checkout). Opcional: dominio propio de cuentas (p. ej. `cuenta.homea.mx`) en Configuración → Dominios. La imagen de bienvenida de la cuenta sale de lo publicado en el canal Tienda online: solo el horno Gaggenau GO481721 (2026-11-03).
- [ ] **Acceso sin contraseña:** cuentas de cliente de Shopify (correo → código de 6 dígitos), vía Customer Account API. Opcional: nunca se pide para navegar, cotizar ni enviar por WhatsApp.
- [ ] **Dónde va:** ícono de cuenta en la **barra superior, a la derecha de las redes sociales** (marcado por Carla en captura del 2026-10-10) + invitación "Guarda tu proyecto" en el cajón de Mi proyecto.
- [ ] **Qué se guarda:** proyecto (modelos + cantidades) y wishlist en metafields del cliente; al entrar se juntan con lo del navegador. Si el carrito de Shopify ya caducó, se rearma desde la lista.
- [ ] **Pre-cotización:** nombre y teléfono precargados; historial de pre-cotizaciones del cliente.
- [ ] **Configuración de Carla en Shopify:** activar cuentas sin contraseña (Configuración → Cuentas de cliente) y el acceso de cuentas en el canal Headless con la URL de regreso del sitio (requiere https: se prueba en el sitio publicado).

---

## 🔵 Fase 8 — Descuentos por tipo de cliente en las cotizaciones de Shopify (plan a futuro) ⭐ NUEVO (2026-12-14)
*Pedido de Carla (2026-12-14): cuando los vendedores coticen en Shopify (borradores de pedido), que cada cotización lleve el descuento que le toca al cliente según la **Política de descuentos autorizados**, no solo el PLATA de la web. Es propuesta: nada se construye sin su visto bueno.*

**Lo que hay hoy:** el vendedor ya cotiza con borradores de Shopify (etiquetas `cotizacion-revision` / `cotizacion-final`; el webhook `app/api/shopify/borradores` le escribe la liga y arma el documento). El precio de cada pieza en Shopify ya es el **PLATA** (precio = lista − PLATA, tachado = lista), así que hoy toda cotización sale como cliente final y cualquier otro descuento se escribe a mano, sin control.

**Los niveles de la política** (columnas de `POLITICA DE DESCUENTOS AUTORIZADOS (Rev N).xlsx`): **PLATA** (cliente final, el de la web) · **ORO** (arquitectos, diseño de interiores) · **SELECT** (cocineros de poco volumen, arquitectos continuos) · **PLATINO** (volumen o recurrentes; se calcula como costo + X y necesita visto bueno de Dirección) · **BUEN FIN / temporada** (solo cuando aplica, con fechas). Cada marca tiene su % en cada columna.

**Propuesta (4 piezas):**
1. **La política vive en Shopify, no en el repo.** Un metaobjeto privado "Política de descuentos" con una entrada por marca: % PLATA, ORO, SELECT y temporada (con fecha de inicio y fin), número de revisión y casos especiales (sin descuento: Napoleon, Invisacook, The Galley; lista con precio propio: grupos Mabe y Whirlpool). **Sin costos ni márgenes** (el repo es público y el Admin lo ven todos los usuarios): Platino se queda fuera del automático. Con cada Rev nueva, un script local compara el Excel contra Shopify, enseña qué cambia y solo escribe con el OK de Carla (y pregunta si la Rev es de temporada, como pasó con la Rev 24).
2. **Cada cliente trae su nivel.** Campo en el cliente de Shopify `homea.nivel` = Plata (por omisión) / Oro / Select / Platino, más una etiqueta para filtrarlos. Lo asigna Carla o Dirección, no el vendedor.
3. **El borrador se calcula solo.** Al crear o editar un borrador con cliente, el webhook de borradores lee su nivel y escribe en cada renglón el descuento de su marca, **sobre el precio de lista**, con nombre visible ("ORO 15 % · Rev 25"). Como el precio base del renglón ya trae el PLATA, se aplica la diferencia: descuento extra = 1 − (1 − nivel) ÷ (1 − PLATA). El documento del cliente enseña lista, % total y precio final, igual que hoy.
4. **Candado y temporadas.** Si el vendedor escribe un descuento mayor al de su nivel, el sistema no lo borra: marca el borrador (`descuento-por-autorizar`) y avisa, para que Carla o Dirección lo apruebe. Durante una temporada (Buen Fin) se usa el mayor entre el nivel del cliente y el de la temporada, salvo Platino. Si Carla lo pide, se puede revisar el margen mínimo (20 %) contra el costo por artículo que Shopify guarda en privado, solo como aviso.

**Cómo se construye (por etapas):** (1) metaobjeto + carga de la Rev vigente + nivel en clientes · (2) el webhook **solo sugiere**: escribe en Notas el descuento que le tocaría a cada renglón y el vendedor lo aplica · (3) se vuelve automático con el candado · (4) temporadas con fechas. Extra: guardar en el borrador la diferencia cliente vs. ORO para el cálculo de comisiones de arquitectos (nota 3 de la política).

**Alternativas descartadas:**
- **Códigos de descuento por nivel** (ORO15…): un solo % para todas las marcas y fáciles de filtrar.
- **Descuentos automáticos por segmento de clientes:** se aplican en el checkout, no a cada marca dentro del borrador.
- **Catálogos B2B con lista de precios por empresa:** son de un plan superior a Basic (confirmar con Shopify antes de descartarlo del todo).

**Decisiones pendientes (Carla):**
- ¿Platino entra al sistema o se sigue cotizando a mano con visto bueno de Dirección?
- ¿Quién asigna y cambia el nivel de cada cliente?
- ¿Las temporadas como Buen Fin aplican solo a cotizaciones, o también a la web? Hoy la web se queda en PLATA.
- ¿El vendedor puede bajar el descuento libremente y solo se frena lo que sube?

---

## Mapeo de los 9 pasos originales de Carla

| Paso original | Fase |
|---|---|
| 1. Contexto Homea | Fase 0 ✅ |
| 2. Design system para conversión | Fase 1 ✅ |
| 3. Secciones + concepto | Fase 1 ✅ |
| 4. Layout / preview navegable | Fase 2 ✅ |
| 5. COWORK: screenshots Homea + ARTEXA | Fase 0 (opcional) |
| 6. Refinar/borrar secciones | Fase 2 ✅ |
| 7. Conectar Shopify + describir tienda | Fase 3.2 / Fase 4 |
| 8. Integrar tienda | Fase 4 |
| 9. Función general | Fase 5 |

**Alcance añadido:** front-end Next.js + integración Storefront API (Fase 3), tracking de conversiones + Google Ads (Fase 3.5), catálogo ~25k + imágenes + filtros (Fase 4), **Google Shopping: Merchant Center + feed + campaña con conexión directa al ecommerce (Fase 4.6)**, QA funcional (Fase 5). **Funcionalidad = prioridad.**
