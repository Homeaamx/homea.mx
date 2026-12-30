# Plan de Redirecciones — Migración OXATIS → front-end Vercel (homea.mx)

> ⚠️ **ACTUALIZADO 2026-06-10 (pivot de arquitectura):** ya **NO** migramos a un tema Shopify, sino a un **front-end propio Next.js en Vercel** (Shopify queda solo como ecommerce vía Storefront API). El **mapeo de URLs y la lista de redirects de este doc siguen 100% válidos**; lo único que cambia es **DÓNDE se implementan**: ahora en `next.config.js` / `vercel.json`, no en la herramienta nativa de Shopify. Ventaja: **controlamos la estructura de URL destino** (no estamos forzados a `/products/`, `/collections/`).

> Objetivo: migrar las URLs actuales **sin perder posicionamiento**, redirigiendo cada URL importante a su equivalente.
> Basado en el SEO real: `seo-data/ANALISIS-GSC.md` + `seo-data/INVENTARIO-URLS.md`.

---

## 0. Decisión técnica: 301 vs 308 (mecanismo actualizado)

- **Google trata 301 y 308 igual** para SEO: ambos permanentes, ambos transfieren ranking/link equity. La única diferencia (308 conserva método POST) **no aplica** a páginas (son GET).
- **Dónde se implementan ahora (Vercel/Next.js):**
  - `next.config.js` → bloque `redirects()` (ideal para reglas con patrón/comodín y para mantenerlas versionadas en el repo). Nota: `permanent: true` emite **308**; para forzar **301** usar `statusCode: 301`.
  - `vercel.json` → array `redirects` (alternativa declarativa; `"permanent": true` = 308).
  - **Middleware** (`middleware.ts`) → solo si necesitamos lógica dinámica (lookup de un mapa grande, normalización de slugs). Para ~3.3k reglas estáticas, `next.config.js`/`vercel.json` basta.
- **DECISIÓN:** usar **301** (vía `statusCode: 301`) para el mapa de migración. SEO-equivalente a 308.
- *Ya NO aplica:* la herramienta nativa de redirects de Shopify ni el límite de 100k (eso era de la ruta "todo en Shopify", descartada).

---

## 1. SEO actual de homea.mx (lo que protegemos)

- **~56,500 clics / ~3.08M impresiones** orgánicos en 16 meses (GSC).
- **3,358 URLs** en sitemap ≈ 3,334 indexadas. (Las ~16k "no indexadas" son basura: NO se redirigen.)
- **Franquicia SEO a blindar:** refrigeración panelable/built-in premium · marcas Sub-Zero/Wolf/Monogram + "precio" · SKUs exactos · exterior (pasto, asadores, jardín) · marca + local Querétaro.
- **Tráfico concentrado:** top 10 págs = 25% · top 50 = 47% · top 175 (≥50 clics) = la mayoría.
- **Problema actual:** sitio `/Mobile/` separado y lento (CWV móvil pésimo) → la migración responsive lo corrige.

---

## 2. Estructura que Google exige para no perder posicionamiento

(Reglas obligatorias del plan; fuente: Google Search Central + best practices.)

1. **Redirección permanente server-side** (301/308). Nunca client-side/JS.
2. **Mapeo 1:1** a la página **equivalente más cercana**. ❌ Prohibido redirigir todo al home (Google lo marca como *soft 404* y pierde el ranking).
3. **Sin cadenas** (A→B→C). Siempre A→destino-final en un solo salto.
4. **Sin bucles** ni redirecciones a páginas que a su vez redirigen.
5. **Mantener los redirects activos ≥1 año** (recomendación de Google/J. Mueller); ideal: permanentes.
6. **Actualizar enlaces internos** del sitio nuevo para que apunten directo a la URL final (no depender solo del redirect).
7. **Una sola versión canónica:** `https://www.homea.mx` (consolidar http→https y no-www→www).
8. **Sitemaps:** publicar el sitemap nuevo en GSC y **mantener accesible el viejo** un tiempo para que Google recorra y vea los 301.
9. **No apagar OXATIS de golpe** hasta confirmar que los redirects funcionan.

---

## 3. Reglas de mapeo de URL (OXATIS → Shopify)

> OXATIS tiene **varios formatos**. Priorizamos redirigir los que **rankean** (los que aparecen en GSC).

> ⚠️ **Actualizado 2026-09-19 (headless):** los destinos ya NO son `/collections/` ni `/products/` de Shopify. `homea.mx` apunta a Vercel, así que los redirects viven en Next (`proxy.ts` + `next.config.js`) y los destinos son rutas del front-end propio. Implementación real: **§6**.

| Tipo | Patrón viejo (OXATIS) | Destino en el sitio nuevo |
|---|---|---|
| Home | `/` y `/?pgflngid=2` | `/` |
| **Categoría** | `/{slug}-c102x{ID}` · `-c106x{ID}` | listado de su familia: `/productos/{macro}[/{sub1}[/{tipo}]]` (+ `?f=` si aplica) |
| **Producto (rankea)** | `/{slug}-c2x{ID}` (GSC) · `-c6x{ID}` (sitemap) | `/producto/{sku}` si la ficha existe; si no, listado de su familia |
| **Producto (formato viejo)** | `/es/product/{slug}` | igual que producto |
| Contenido | `/{slug}.htm` · `.html` · `PBCPPlayer.asp?ID={X}` | 1:1 a mano (`data/redirects/oxatis-manual.json`) |
| Móvil | `/Mobile/{...}` | se quita `/Mobile` y se aplica la regla del resto |
| PDF | `/Files/119914/{archivo}.pdf` | PDF en Shopify Files cuando tenga URL; mientras, `/marcas#listas-de-precios` o el listado de su familia |

**Slug de la ficha = SKU en minúsculas sin guiones** (`/producto/aw442720`), igual que las fichas actuales. El handle de Shopify debe seguir esa misma regla para que el mapa no cambie.

⚠️ **Gotcha de query strings:** la herramienta nativa de Shopify maneja mal URLs con parámetros (`?PGFLngID=2`, `PBCPPlayer.asp?id=`). → Validar; si falla, usar **app de redirects** (manejan query strings) para esos casos. Nota post-pivot headless: estos redirects viven en `next.config.js`/middleware de Vercel (con `has` para query params), no en Shopify.

> ✅ **Mapeo confirmado (2026-07-20):** `/PBCPPlayer.asp?ID=2420472` (Paquetes de equipos de cocina, 20 láminas) → **`/herramientas#paquetes`** (explorador de paquetes integrado en Herramientas: los 20 paquetes en HTML indexable + JSON-LD ItemList; decisión Carla — sin página aparte). El PDF `/Files/119914/PaquetesCocinaRefrigeradorEstufaHornoParrillaCampanaLavavajillas.pdf` → **`/assets/paquetes-de-cocina-homea.pdf`**.

---

## 4. Niveles de prioridad (del análisis de tráfico GSC)

| Nivel | Páginas | Trato |
|---|---|---|
| **Tier 1** | Top 10 | Manual, revisión 1 a 1, verificación post-launch inmediata |
| **Tier 2** | Top 50 (47% del tráfico) | Manual, prioritario |
| **Tier 3** | Top ~175 (≥50 clics) | Revisión cuidadosa |
| **Tier 4** | Top ~494 (≥20 clics) | 301 garantizado |
| **Tier 5** | Resto del sitemap | Reglas automáticas por patrón |

---

## 5. Redirects de máxima prioridad (Tier 1–2, borrador)

> Destino final se confirma cuando el handle exista en Shopify (Fase 4). Esto es el punto de partida.

| Old URL (path) | Clics | Tipo | → Nueva URL (propuesta) |
|---|---|---|---|
| `/` | 3,723 | Home | `/` |
| `/refrigeradores-pareja-panelables-c102x3177452` | 2,044 | Cat | `/collections/refrigeradores-pareja-panelables` |
| `/combo-pareja-3-pzas-...-frigidaire-pro-...fpru19f8wf-f-c2x19221770` | 1,875 | Prod | `/products/combo-pareja-frigidaire-pro-fpru19f8wf` |
| `/combo-pareja-3-pzas-...-electrolux-icon-...ei33ar80ws-c2x40300730` | 1,041 | Prod | `/products/combo-pareja-electrolux-icon-ei33ar80ws` |
| `/asadores-de-gas-de-empotrar-c102x3527945` | 720 | Cat | `/collections/asadores-de-gas-de-empotrar` |
| `/refrigerador-all-refrigerator-36-90-cm-...subzero-cl3650r...-c2x33108317` | 629 | Prod | `/products/subzero-cl3650r-all-refrigerator-36` |
| `/combo-pareja-...-whirlpool-...ccwsz57l18dm-c2x40419173` | 609 | Prod | `/products/combo-pareja-whirlpool-ccwsz57l18dm` |
| `/pbcpplayer.asp?id=2033184` | 540 | Custom | `/pages/...` (⚠️ identificar contenido) |
| `/pasto-artificial-c102x2874966` | 537 | Cat | `/collections/pasto-artificial` |
| `/muebles-de-jardin-c102x2874839` | 509 | Cat | `/collections/muebles-de-jardin` |
| `/refrigerador-congelador-pro-...subzero-pro4850a-c2x40016505` | 506 | Prod | `/products/subzero-pro4850a` |
| `/refrigerador-...whirlpool-whc18t521stwc-c2x41937852` | 451 | Prod | `/products/whirlpool-whc18t521stwc` |
| `/cajones-refrigerantes-c102x2875111` | 430 | Cat | `/collections/cajones-refrigerantes` |
| `/estufas-profesionales-de-48-c102x3179414` | 410 | Cat | `/collections/estufas-profesionales-48` |
| `/plantas-artificiales-c102x2875026` | 404 | Cat | `/collections/plantas-artificiales` |
| `/cavas-de-vino-refrigeradores-de-bebidas-c102x3177318` | 398 | Cat | `/collections/cavas-de-vino` |
| `/tarjas-fregaderos-sinks-c102x3171127` | 389 | Cat | `/collections/tarjas-fregaderos` |
| `/fabricas-de-hielos-c102x3177330` | 381 | Cat | `/collections/fabricas-de-hielo` |
| `/estufas-profesionales-de-60-c102x3179415` | 380 | Cat | `/collections/estufas-profesionales-60` |
| `/Files/119914/241552046510338.pdf` | 316 | PDF | subir a Shopify Files → redirigir |

---

> ✅ **Implementado (2026-08-05):** las categorías Tier 1–2 y todas las de ≥20 clics de las
> familias con página nueva ya tienen su 301 en `next.config.js` (bloque `oxatisTier12`, ~55
> reglas): refrigeradores/parrillas/campanas → su PLP con `?f=` exacto de la taxonomía;
> asadores/tarjas/estufas/cavas/hielo → subcat.1 o macro existente (provisional-válido, se
> afina en Fase 4). ⚠️ Los destinos de la tabla de arriba (`/collections/`, `/products/`) son
> de la era "todo en Shopify" y quedaron obsoletos — la implementación real es la del config.

## 5.b Familia "agua": redirects derivados de la reestructura de taxonomía (2026-07-27)

> Decisión de Carla: el nodo "Dispensadores de Agua" estaba duplicado (subcat.2 de Tarjas y
> Grifería **y** subcat.1 propia). Al revisar el catálogo real de Oxatis + GSC resultaron ser
> **tres productos distintos**: purificadores/filtros, monomandos de agua filtrada (grifería) y
> despachadores de garrafón (electrodoméstico menor). La taxonomía se reordenó en consecuencia
> (`GUIAS/taxonomia-guias.json`) y de ahí salen estos 4 redirects.

| Old URL (path) | Clics | Impresiones | → Nueva URL |
|---|---|---|---|
| `/filtros-de-agua-c102x3166686` | 62 | 6,909 | `/productos/cocina-y-bar/filtros-y-purificadores-de-agua` |
| `/despachadores-de-agua-garrafon-c102x3177457` | 181 | 14,945 | `/productos/cocina-y-bar/filtros-y-purificadores-de-agua?tipo=despachadores-de-agua` |
| `/dispensadores-de-agua-c102x2874855` | 0 | — | `/productos/cocina-y-bar/filtros-y-purificadores-de-agua` |
| `/monomando-para-filtro-de-agua-c106x4342728` | 0 | — | `/productos/cocina-y-bar/tarjas-y-griferia?tipo=monomandos-de-agua-filtrada` |

Contexto de tráfico de la familia completa (GSC, 16 meses, top-1000 de páginas → son pisos):
**purificadores y filtros 678 clics / 43,333 impr.** · **despachadores de garrafón 209 / 15,818** ·
**monomandos de agua filtrada 69 / 1,678**. Las ~18 fichas de producto de esta familia (Mabe
PMO050X2BB0 = 200 clics, Whirlpool WK3901Q = 55) llevan su 301 1:1 dentro del mapa general.

**Actualización 2026-10-21 (Carla): estructura definitiva.** Los despachadores de garrafón
regresan a Cocina y Bar, junto a los purificadores: **Purificadores y Despachadores de Agua** →
Purificadores de agua (sus filtros y repuestos van como accesorios, `filtros.tipo` = "Accesorio de
purificador") · Despachadores de agua. Es la misma estructura de la tabla de filtros v2 (2026-10-05),
del menú y de las colecciones de Shopify. El redirect de la categoría y las 13 fichas viejas de
despachadores (`palabras-clave.json` → "despachador") van a
`/productos/cocina-y-bar/filtros-y-purificadores-de-agua?tipo=despachadores-de-agua`; los
"Filtros de agua" del maestro, a `?tipo=purificadores-de-agua`.

---

## 6. Implementación (Next/Vercel) ✅ 2026-09-19

La función de "URL redirects" de Shopify **no sirve aquí**: solo aplica a un dominio de tienda Shopify, y `homea.mx` apunta a Vercel. Todo vive en el front-end:

| Pieza | Qué hace |
|---|---|
| `next.config.js → redirects()` | Reglas fijas: `.html` del preview (§9), Tier 1–2 y familia agua (§5). Se evalúan primero. |
| `scripts/build-oxatis-map.py` | Empareja las **4,326 URLs viejas** (sitemap OXATIS + GSC) con su SKU del maestro y su familia de la taxonomía. Escribe `data/redirects/oxatis-auto.json` (versionado) y `sin-destino.csv`. **Se corre a mano cuando cambia el maestro:** `MAESTRO_XLSX=/ruta/local/06-MAESTRO-SHOPIFY.xlsx python3 scripts/build-oxatis-map.py` (el xlsx no debe vivir en el repo público). |
| `data/redirects/palabras-clave.json` | Palabra del slug → familia (`refrigerador` → refrigeradores, `campana` → campanas…). Para lo que no empata por SKU y para URLs viejas fuera del inventario. |
| `data/redirects/oxatis-manual.json` | 1:1 a mano: `.htm`, `PBCPPlayer.asp` (contenido identificado en el sitio vivo), PDFs especiales. Gana a todo. |
| `scripts/build-redirects.mjs` | Corre en **cada build** (`prebuild`/`predev`). Resuelve el destino final según lo que exista HOY y escribe `data/redirects/oxatis-map.json` (no versionado). Desde 2026-12-02 consulta la **Storefront API** (productos publicados en Headless): ficha si el modelo está publicado; si no, página de marca (marcas "solo PDF") o listado con `?tipo=`. |
| `data/redirects/fichas-oxatis.json` | Foto versionada de "URL vieja → ficha publicada" que reescribe el build cuando cambia. Respaldo si Shopify no contesta durante el build; `predev` la usa siempre (`--sin-shopify`). |
| `proxy.ts` | Solo corre en URLs con forma de OXATIS. Normaliza (minúsculas, sin `/` final, sin `/Mobile`, sin `?PGFLngID`), busca en el mapa y responde **301** en un salto. Conserva los parámetros de campaña (`gclid`, `gbraid`, `wbraid`, `gad_*`, `utm_*`, `fbclid`, `msclkid`, `_gl`) para no perder la atribución de Ads (2026-12-04). Respaldo para URLs posteriores al inventario de junio: `PBCPPlayer.asp?ID=` desconocido → `/ofertas`, `PBSearch.asp` → inicio, PDFs y fichas con marca en el nombre → `/marcas/<slug>` (alias: KELE → kele-master-sinks, Profile → ge-profile). |

**Actualización 2026-12-02 — destinos con las páginas que ya existen hoy.**
- **Fichas desde Shopify.** El mapa ya no depende de `preview/producto-*.html` (queda 1): en cada build se bajan los SKUs publicados (~7,800 productos, ~11,300 SKUs con variantes) y cada URL vieja de producto va a `/producto/<slug>` si su modelo está publicado. El modelo sale del SKU del maestro (`s`) o de buscar en el slug cualquier SKU publicado (ventanas de 1–5 palabras, gana la más larga; "rh/lh" → "r/l" de Sub-Zero; en "combo/pareja" gana la pareja publicada, p. ej. `FPRU19F8WF-FPFU19F8WF`). Claves cortas o solo números se validan contra la marca del slug.
- **Modelos sin ficha:** marca "solo PDF" → `/marcas/<slug>`; el resto → su listado, con `?tipo=<tile>` cuando el tipo no tiene PLP propio pero sí tile en el riel de su página (cavas, estufas, hornos, máquinas de hielo, lavadoras…; el filtro se aplica en el cliente y el canónico sigue siendo la subcategoría).

**Decisiones de Carla (2026-12-02), ya aplicadas:**
- **Líneas que ya no se venden → 410 Gone** ("ya no vendemos nada de eso, elimínalo; no queremos que nos escriban por productos que ya no vendemos"): pasto y plantas artificiales, muebles de jardín, salas, comedores, macetas, lámparas, nebulización, muros verdes, sombrillas, toldos… (familia `exterior` a secas de la taxonomía vieja, `LINEAS_BAJA` en `build-redirects.mjs`): 86 URLs del inventario (~2,300 clics) más las que caigan por palabra clave. `proxy.ts` responde 410 con una página mínima "Esta línea ya no forma parte de nuestro catálogo" (`noindex`, sin formulario ni WhatsApp). No están en el sitemap.
- **Modelos viejos → su modelo nuevo; sin modelo nuevo → el similar publicado; sin similar → la página de la marca** (`data/redirects/oxatis-similares.json`, 352 URLs: 86 sucesores, 216 similares con clics, 50 a página de marca). Similar = misma marca, mismo tipo, mismo ancho (±1"), mismo combustible y misma configuración (French door, side by side, columna…); nunca un accesorio. Si la marca no tiene piezas de ese tipo (p. ej. asador KitchenAid) o es una pareja sin pareja publicada, se queda en su listado. El 301 va a la ficha solo mientras ese SKU siga publicado (se comprueba en cada build).
- **Obsoletos que estuvieron publicados en Shopify** (`productos-obsoletos.json`, 301 en `next.config.js`): barrido de los 440 archivados → 46 pasan de listado a su sucesor, a la misma pieza en otro color/variante o al similar (Teka Square, Blanco Culina, Gaggenau, Café, Napoleon…), y **32 archivados que no tenían redirect y daban 404** ya lo tienen. Sin cadenas.
- **Promociones** ("Buen Fin 2025 <marca>", outlet, más vendidos, PDFs de Buen Fin) → `/ofertas`.
- La lista completa de pares, con clics y confianza, para revisión de Carla: **`docs/REDIRECTS-SUCESORES-Y-SIMILARES.csv`** (abre en Excel). Corregir un par = editar su ruta en `oxatis-similares.json` (o en `productos-obsoletos.json`) y hacer deploy.
- **`next.config.js`:** los Tier 1–2 que caían en la subcat.1 general llevan ahora su `?tipo=` (cavas, máquinas de hielo, cajones refrigerantes, estufas, microondas, tarjas, asadores empotrables/con carrito). **Manual:** `/pbfaq.asp` → `/preguntas-frecuentes`, `/gastos-de-envio.htm` → `/envios-y-entregas`, `/formas-de-pago.htm` → `/garantias-instalacion#formas-de-pago`, PBCPPlayer 2437566 → `/servicio-post-venta` (igual que su regla en `next.config.js`). Los 9 PBCPPlayer de guías (minisplits 540 clics, cocción, lavavajillas, tarjas, refrigeración, cavas…) **daban 404**: apuntaban a rutas de guía que cambiaron al pasar al blog de Shopify; ahora van al artículo vigente.
- **Verificación repetible:** `node scripts/verificar-redirects.mjs <base>` rastrea todas las URLs viejas contra un servidor (local tras `next build` + `next start`, Vercel o, el día del corte, www.homea.mx) y lista lo que no llega a 200 en un salto. **Correrlo después de renombrar o mover cualquier guía del blog**: los destinos de guía de `oxatis-manual.json` son rutas fijas.
- **Cobertura sobre los clics GSC de la línea base (49.5k):** a ficha 0 % → **31 %** · listado filtrado 19 % → **34 %** · listado general 66 % → **20 %**. Top 1,000: 0 sin destino.
- **Cuando cambie el maestro** ya no hace falta para las fichas (salen de Shopify); `build-oxatis-map.py` solo se vuelve a correr si se agregan URLs viejas al inventario o cambia la taxonomía.

**Fichas pendientes (histórico, antes de 2026-12-02).** Mientras una marca no tenga fichas, sus URLs viejas de producto van al **listado de su familia**, recortado al nivel más profundo que ya exista (tipo → subcategoría → macro). En cuanto se agrega `preview/producto-{sku}.html` (o, después, la ficha desde Shopify), el **siguiente deploy** cambia el 301 a `/producto/{sku}` sin tocar el mapa. Cuando las fichas salgan de Shopify, cambiar la fuente de `fichas` en `build-redirects.mjs` a los handles publicados.

**PDFs pendientes (re-hospedaje en Shopify Files).**
- Listas de precios y catálogos por marca → `data/listas-precios.json` (se muestran en `/marcas#listas-de-precios`). Pegar la URL de Shopify en `url` y hacer deploy: la fila pasa a descarga y las URLs viejas de `legacy` redirigen al PDF.
- Fichas, manuales y no identificados → `data/redirects/pdfs-legacy.json` (mismo campo `url`).
- Mientras `url` sea `null`: `/marcas#listas-de-precios` o el listado de su familia. **No republicar** lo marcado así en `nota`/`descripcion` (cartas a distribuidores, "Confidential", precios de costo).

**Cobertura verificada (build local, 2026-09-19):**
- **GSC top 1,000 (≈49.5k clics): 1,000/1,000 → 200 en un salto**, 0 × 404.
  - Destinos: listado 41.8k clics · guía 1.0k · otras páginas 2.9k · home 3.8k (la home misma + 3 páginas móviles de OXATIS).
- **Sitemap OXATIS: 3,345/3,358 → 200.** Los 13 restantes tienen 0 clics y se dejan en 404.
- Hoy van 0 a ficha, porque ninguna de las 5 fichas publicadas estaba en el inventario viejo. Se probó que agregar una ficha cambia su redirect al siguiente build.

**Criterio de salida a producción (corte DNS):** 0 × 404 en el top 1,000 de GSC y, idealmente, fichas publicadas para los SKUs que concentran ~90% de los clics históricos de producto (≈ top 500).

---

**Fotos de producto de OXATIS (2026-12-30).** `/Files/<n>/Img/….jpg` no está en el mapa: `proxy.ts` las reescribe a
`app/api/foto-oxatis/[archivo]`, que lee el modelo del nombre del archivo, lo busca en vivo en Shopify y responde 301 a su
foto vigente (`lib/shopify/fotoOxatis.ts`). Solo con modelo exacto; logos, ambientes y productos que ya no se venden siguen
en 404 a propósito. Prueba con las 500 fotos más pedidas: 182 redirigen, 318 en 404.

## 7. Verificación y monitoreo (post-launch)

- [ ] **Crawl** de TODAS las URLs viejas (Screaming Frog) → confirmar que cada una da **301 → 200 en un solo salto** (sin cadenas, sin 404).
- [ ] **GSC:** vigilar cobertura, 404s y "páginas no indexadas" a diario las primeras semanas.
- [ ] Confirmar que el **sitemap nuevo** está enviado y el **viejo** sigue accesible temporalmente.
- [ ] Comparar **rankings/clics vs. línea base** (`ANALISIS-GSC.md`) 2–6 semanas.
- [ ] Tier 1–2: verificación manual URL por URL el día del corte.

---

## 8. Cuándo se ejecuta cada parte
- **Ahora (Fase 0):** este plan + reglas + Tier 1–2 borrador. ✅
- **Fase 4:** generar el CSV 1:1 completo (ya con handles de Shopify).
- **Fase 5 (corte):** importar redirects + apuntar DNS + verificar.

---

## 9. Red de seguridad: rutas legacy `.html` → ruta limpia (Next/Vercel) ✅

El front-end Next usa **URLs limpias** (`/guias/`, `/marcas`, …); los `.html` del
preview/legacy no existen como ruta y darían **404**. Para blindarlos hay un redirect
**308 (≈301)** en `next.config.js → redirects()` que mapea cada `*.html` a su ruta limpia,
espejo del `LINK_MAP` de `lib/preview.ts`:

| Legacy | Destino |
|---|---|
| `/home.html` | `/` |
| `/marcas.html` | `/marcas` |
| `/coleccion.html` | `/` |
| `/ofertas.html` | `/ofertas` |
| `/producto.html` | `/` (`/producto` es la ficha demo, `noindex`) |
| `/b2b.html` | `/proyectos` |
| `/nosotros.html` | `/nosotros` |
| `/contacto.html` | `/contacto` |
| `/herramientas.html` | `/herramientas` |
| `/garantias-instalacion.html` | `/garantias-instalacion` |
| `/guias.html` | `/guias` |

**Por qué:** marcadores viejos, enlaces indexados y CTAs cuyo destino se sirve desde JSON
inline (`#hero-data`) sin reescritura — p. ej. el botón **"Agendar asesoría"** (→ `contacto.html`)
y **"Ver catálogo"** (→ `guias.html`) de la home aterrizaban en 404.

✅ **Resuelto (2026-09-19):** `lib/preview.ts` ahora reescribe los `*.html` dentro de los
scripts de datos (`#hero-data`), así que los botones del hero ya enlazan a rutas limpias
sin pasar por el 308. Las Guías usan rutas **sin `/` final** (`/guias`, `/guias/cocina-y-bar`),
igual que el resto del sitio: canónicos, sitemap y breadcrumbs ya no apuntan a un redirect.

## 10. Marcas dadas de baja con 410: clics guardados para reactivarlas

Cuando una marca se quita del sitio, sus URLs viejas de OXATIS responden **410** (entrada
`"410"` en `data/redirects/oxatis-manual.json`). Aquí se guardan esas URLs con sus clics, para que,
si la marca vuelve, se cambie el `"410"` por su página o su PDF nuevo (301) y no se pierda lo
que ya traía de Google.

| Marca | URL vieja (OXATIS) | Clics GSC | Periodo | Hoy | Si se reactiva |
|---|---|---|---|---|---|
| **Firplak** (lavaderos, económica; quitada 2026-10-22; 410 el 2026-12-08, a la home desde el 2026-12-17) | `/Files/119914/LISTA_PRECIOS_LAVADEROS_FIRPLAK_2026_02.pdf` (y `Lista_Precios_Lavavos_Firplak_LP_2025.pdf`, 0 clics) | 3 | sep–dic 2026 | 301 a `/` | 301 a `/listas-de-precios/firplak.pdf` (o a `/marcas/firplak`) |

Firplak no aparece en el inventario de OXATIS (`seo-data/urls-oxatis.txt`) ni en la línea base de
GSC de junio (`seo-data/gsc-export-2026-06-04/`): ninguna ficha ni categoría suya trae clics.
`/marcas/firplak` hoy va con 301 a `/productos/banos` (`next.config.js`, `marcasEliminadas`). Para
reactivarla: quitar esa línea de `next.config.js`, volver a poner la marca en `data/marcas.json`
(y su PDF en `data/listas-precios.json`) y cambiar el `"410"` de arriba por el destino nuevo.

Las fichas PDF de ASKO (`203374229929746.pdf`, cafetera CM8456S, 12 clics; `203444127926166.pdf`,
secadora T411VDW, 3 clics; sep–dic 2026) respondieron 410 del 2026-12-08 al 2026-12-17; desde entonces van con 301 a la home (`/`), igual que Firplak (decisión Carla, "por el momento").
