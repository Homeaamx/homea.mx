# Día de la migración: OXATIS → Vercel (www.homea.mx)

> Paso a paso del cambio de dominio. Escrito el 2026-12-04 con lo que ya está conectado
> (GA4, Google Ads, Pixel de Meta, Search Console, redirects). Quién lo hace: **Carla**,
> **Claude** (con sus accesos o desde el Chrome de Carla, con ella presente) o **juntos**.
> Detalle de cada pieza: `PLAN-DE-FASES.md` (Fase 3.5 y 5), `PLAN-REDIRECTS-MIGRACION.md`,
> `PENDIENTES-CARRITO-SHOPIFY.md`.

## Cómo queda armado

| Dirección | Quién la sirve | Para qué |
|---|---|---|
| `www.homea.mx` | Vercel (este repo, rama `main`) | Todo el sitio: catálogo, fichas, guías, carrito "Mi proyecto" |
| `homea.mx` | Vercel | Redirige a `www.homea.mx` |
| `checkout.homea.mx` (nuevo) | Shopify | El pago y las cuentas de cliente. Es un **subdominio**, no un dominio nuevo: no se compra, se crea en GoDaddy |
| `promociones.homea.mx` | Vercel (proyecto `homea-promociones`) | No cambia |
| `homeashop.mx` | — | Deja de usarse (decisión Carla, 2026-12-04) |

Por qué el subdominio: `www.homea.mx` lo sirve Vercel, pero el pago sigue ocurriendo en
Shopify, que necesita un dominio propio conectado. Con un subdominio de homea.mx, GA4, Google
Ads y Meta siguen a la misma persona hasta la compra sin configurar dominios cruzados.

---

## A. Antes del día (1 a 2 semanas)

1. **Repo sin información delicada** *(Claude)*: ✅ Excel de `catalogo-shopify/` fuera de la carpeta
   (2026-12-08, en OneDrive). Historial purgado el mismo día; falta GitHub Support (caché y PR 1–4) (PLAN Fase 4). ✅ JP ya borró su fork (2026-12-14).
2. ✅ **Cerrar la fuga de precios de promociones.homea.mx** *(Claude)*: verificado 2026-12-14, todo da 404 (`.vercelignore` desde sep). Era: sacar
   `PRECIOS_CLAUDE_2026.xlsx`, `prices.json`, `*_rows.json` y los `.py` del deploy (PLAN Fase 5).
2b. **Pasar Vercel de Hobby a Pro** *(Carla, antes de conectar homea.mx)*: Vercel → Settings →
   Billing → Upgrade. Hobby es solo para uso no comercial y Vercel puede pausar el sitio.
   Recordatorio programado para el 17 de diciembre de 2026, 9:00.
3. **Variables de Vercel en Production** *(Carla, con guía)*: que existan `BANXICO_TOKEN`,
   `CRON_SECRET` y `SHOPIFY_STOREFRONT_API_TOKEN` (ver `PENDIENTES-CARRITO-SHOPIFY.md`).
   Opcional: `META_CAPI_TOKEN` (API de Conversiones de Meta).
3b. **Compras en GA4, Google Ads y Meta** *(Carla, con guía; antes de la compra de prueba)*.
   Hoy GA4 registra 0 compras porque el pago ocurre en Shopify.
   - **Google (código propio, 2026-12-07):** `shopify-pixels/google-compra.js` manda
     `purchase` a GA4 (`G-RHTB1WW5ZN`) con el mismo visitante y sesión que traía del sitio
     (lee `_ga`), número de pedido, valor, IVA, envío y SKU. Probado en navegador con el envío
     bloqueado. Se pega igual que el de Meta (pasos abajo), con nombre `Google Purchase HOMEA`
     y permiso **Analítica**. Luego, en **Google Ads → Objetivos → Conversiones → Nueva acción
     de conversión → Importar → Propiedades de Google Analytics 4 → Web → `purchase`** →
     Importar, y dejarla como **principal**: así Ads cuenta las ventas sin otra etiqueta.
     La app "Google & YouTube" se instaló el 2026-12-04, pero nunca se conectó a una cuenta de
     Google (su píxel sale gris, desconectado): no manda nada y se puede desinstalar. No se
     usa porque pide Merchant Center con el dominio de la tienda de Shopify, y sus productos
     enlazarían a Shopify y no a las fichas de www.homea.mx (PLAN Fase 4.6).
   - **Meta (código propio):** `shopify-pixels/meta-compra.js` manda `Purchase` al mismo
     Pixel `261643274699210`, con el SKU como en el sitio. **No instalar** la app de Facebook
     & Instagram: contaría cada compra dos veces. Pasos en Shopify → **Configuración →
     Eventos del cliente → Agregar píxel personalizado** (Settings → Customer events → Add
     custom pixel):
     1. Nombre: `Meta Purchase HOMEA`.
     2. Privacidad del cliente → Permiso: **Requerido** → marcar solo **Marketing**.
        Venta de datos: dejar la opción que Shopify trae por defecto.
     3. En el recuadro de código, borrar lo que trae y pegar el archivo completo.
     4. **Guardar** y luego **Conectar**.
   - **Meta desde el servidor (API de Conversiones, 2026-12-07):** respaldo del Pixel para las
     compras que se pierden por bloqueadores, Safari o iOS. Al pulsar "Pagar", el sitio anota en
     el carrito si el visitante aceptó publicidad y sus cookies de Meta
     (`app/acciones/medicionPago.ts`). Shopify avisa de cada pedido a
     `/api/shopify/pedidos`, que manda `Purchase` a Meta con el mismo `eventID`
     (`pedido-<número>`): Meta la cuenta una sola vez. Solo pedidos del sitio con publicidad
     aceptada, nunca borradores del equipo ni punto de venta. Probado en local con pedidos
     firmados (sin firma → 401, sin consentimiento → se ignora, válido → se envía) y la
     anotación del carrito contra Shopify. ✅ **Verificado por Claude el 2026-12-17** en el panel
     de Shopify: `Google Purchase HOMEA` (permiso Informes y estadísticas) y `Meta Purchase HOMEA`
     (permiso Marketing) conectados, con el mismo código que `shopify-pixels/` (los acentos de los
     comentarios se ven mal en Shopify; no afecta). El webhook "Creación de pedido" existe y
     apunta a `homeawebsite.vercel.app/api/shopify/pedidos`, que rechaza envíos sin firma (401).
     Hay además un píxel de la app **LeadConnector** que no está documentado aquí. Pasos originales:
     1. ✅ `META_CAPI_TOKEN` en Vercel (Secret, Production + Preview), 2026-12-07.
     2. **Volver a pegar `shopify-pixels/meta-compra.js`** en el píxel `Meta Purchase HOMEA`
        (cambió el `eventID` para que coincida con el del servidor): abrir el píxel → borrar
        el código → pegar → Guardar.
     3. Shopify → **Configuración → Notificaciones → Webhooks** (abajo) → **Crear webhook**:
        Evento **Creación de pedido**, Formato **JSON**, URL
        `https://homeawebsite.vercel.app/api/shopify/pedidos` (el día del cambio se edita a
        `https://www.homea.mx/api/shopify/pedidos`), versión de la API la más reciente →
        Guardar.
     4. En esa misma sección, Shopify enseña la frase "Tus webhooks se firmarán con …":
        copiar esa clave a Vercel como `SHOPIFY_WEBHOOK_SECRET` (tipo Secret, Production +
        Preview) y volver a publicar.
     El código tiene que estar en `main` (producción) para que la URL responda.
   - Se comprueba con la compra de prueba del paso 3c: en GA4 → Realtime aparece `purchase`, y
     en el conjunto de datos de Meta aparece `Purchase` recibido por navegador **y** servidor
     (Claude lo revisa por la API; tarda unos 20 minutos). Para verlo al instante: Meta →
     Probar eventos → copiar el código → Vercel `META_TEST_EVENT_CODE` → al terminar, borrarlo.
3c. **Compra de prueba real ANTES del día** *(juntos)*: el pago nunca se ha probado de punta a
   punta con dinero real, y es lo único que puede fallar el día por configuración de Shopify
   y no por código. En una máquina con `CHECKOUT_ABIERTO=1` y la contraseña de la tienda ya
   escrita en el navegador (`lib/flags.ts`): Mi proyecto → Pagar → pagar una pieza barata en
   MXN → reembolsar. Revisar:
   - que Shopify Payments, o la pasarela que se use, esté activa y no en modo prueba;
   - que haya tarifas de envío para todo México;
   - que el IVA salga bien;
   - que el precio cobrado sea el de la ficha. Riesgo de moneda: una pieza en USD no debe
     cobrarse como si la cifra fueran pesos (`PENDIENTES-CARRITO-SHOPIFY.md` §5).
   La app de Claude no tiene permiso para leer pagos, envíos ni pedidos en Shopify: esto se
   ve en el panel.
4. **Pasar `test` a `main` y revisar el sitio de producción** *(juntos)*: merge, despliegue en
   `homeawebsite.vercel.app` y QA de Fase 5 (búsqueda, filtros, Mi proyecto, pre-cotización,
   WhatsApp, móvil).
5. **Redirects al día** *(Claude)*: si cambió el maestro de catálogo, volver a correr
   `MAESTRO_XLSX=… python3 scripts/build-oxatis-map.py`. Después correr
   `node scripts/verificar-redirects.mjs https://homeawebsite.vercel.app` y la lista fresca de
   Search Console (top 500 por la API). Meta: cero URLs con clics en 404.
6. **Tema de redirección para Shopify** *(Claude)*: un tema mínimo que mande cualquier página
   de la Tienda online a `www.homea.mx` y deje vivos el checkout y las cuentas. Se sube sin
   publicar.
   ✅ **Subido sin publicar el 2026-12-29**: "HOMEA Redirección"
   (`gid://shopify/OnlineStoreTheme/169363046460`), código en `shopify-theme-redireccion/`.
   Probado con su vista previa: portada, carrito, políticas, blog y páginas inexistentes van a
   www.homea.mx; el checkout y las cuentas abren igual. Publicarlo **antes** de quitar la
   contraseña de la tienda.
7. **Verificar homea.mx en Meta** *(juntos)*: Business Manager → Seguridad de la marca →
   Dominios → agregar `homea.mx` → registro TXT en GoDaddy. No afecta al sitio.
8. **Foto de todos los registros DNS de GoDaddy** *(Carla)*: captura completa de la zona de
   homea.mx (A, CNAME, MX, TXT y todos los subdominios). Es el plan de regreso: con eso se
   deshace todo en minutos.
9. **Bajar el TTL** *(Carla, 48 h antes)*: en GoDaddy, poner `@` y `www` en **600 segundos**
   (10 min). Así, si hay que regresar, regresa rápido.
10. **Agregar los dominios en Vercel** *(juntos, 1 día antes)*: Vercel → proyecto → Settings →
    Domains → agregar `www.homea.mx` y `homea.mx`. Va a decir "Invalid configuration" hasta el
    día del cambio, y ahí muestra los valores exactos de DNS. Anotarlos.
11. **Elegir día y hora** *(Carla)*: entre semana, temprano por la mañana. Nunca en Hot Sale,
    Buen Fin o con una campaña arrancando. Datos (sacados el 2026-12-04):
    - **Hora:** en GA4 (90 días, www.homea.mx) las horas más bajas son de 3 a 7 h (unas 650
      sesiones por hora en total, contra 1,900 a 2,000 de 11 a 17 h). Empezar a las **7:00**
      deja la ventana tranquila y al equipo trabajando desde las 9.
    - **Día:** martes a jueves. El fin de semana tiene la mitad de visitas, pero si algo falla
      no hay soporte de GoDaddy/Shopify ni equipo para arreglarlo.
    - **Diciembre:** en Search Console, diciembre 2025 fue el mes más bajo del año (84 clics
      al día contra 110 de noviembre). Lo más bajo fue del 20 de diciembre al 4 de enero (36 a
      80 al día). La gente regresó el 5 de enero (120 a 141). Migrar a mediados de diciembre
      deja que Google vuelva a rastrear el sitio durante esas dos semanas quietas.
    - Recomendado: **martes 15 o miércoles 16 de diciembre de 2026, 7:00**, con alguien que
      vigile a diario hasta el 8 de enero, vacaciones incluidas.

## B. El día, en este orden

1. ✅ **Hecho 2026-12-29** — **Conectar `checkout.homea.mx` a Shopify** *(juntos)*:
   1. Shopify → Configuración → Dominios → **Conectar dominio existente** → `checkout.homea.mx`.
   2. GoDaddy → DNS de homea.mx → agregar **CNAME** `checkout` → `shops.myshopify.com`.
   3. Esperar a que Shopify lo marque conectado y con SSL (de minutos a 1 h).
   4. Hacerlo **dominio principal** en Shopify. Desde ese momento el checkout sale en
      `checkout.homea.mx` y `homeashop.mx` redirige ahí sola.
2. **Variables de Vercel (Production)** *(Claude, Carla aprueba)*:
   - Webhook de pedidos en Shopify (A3b): cambiar la URL a
     `https://www.homea.mx/api/shopify/pedidos`.
   - `NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN` = `0fmwh5-sv.myshopify.com`. Hoy dice `homeashop.mx`
     y por ahí habla el sitio con Shopify (catálogo, carrito, aviso de cookies y el mapa de
     redirects del build): hay que cambiarlo **antes** de soltar homeashop.mx. También en
     `.env.local`.
   - `NEXT_PUBLIC_SITE_URL` = `https://www.homea.mx`.
   - Redesplegar.
3. **Abrir la tienda** *(Carla)*: Shopify → Tienda online → Preferencias → **quitar la
   contraseña**, y publicar el tema de redirección del paso A6. Luego `CHECKOUT_ABIERTO=1` y
   `VENTA_ABIERTA=1` en Vercel y redesplegar (`BLOQUEO-DE-VENTA.md`). Sin la contraseña fuera, el pago termina en `/password`.
4. ✅ **Hecho 2026-12-29, 18:26** (valores en la sección C) — **Cambiar el DNS del sitio** *(Carla, Claude al lado)*: en GoDaddy, **solo** estos dos,
   con los valores exactos que muestra Vercel:
   - `www` → **CNAME** al valor de Vercel (suele ser `cname.vercel-dns.com`).
   - `@` → **A** a la IP de Vercel (suele ser `76.76.21.21`).

   **No tocar:** MX y TXT del correo, `promociones`, `checkout`, ni ningún otro subdominio.
5. ✅ **Hecho 2026-12-29** — **Vercel** *(Claude)*: `www.homea.mx` como dominio principal y `homea.mx` redirigiendo a
   www. Esperar el certificado SSL (minutos).
6. **Comprobar el sitio** *(Claude, primera hora)*:
   - `https://www.homea.mx` abre el sitio nuevo, sin `X-Robots-Tag: noindex`. Ese encabezado
     solo debe salir en `*.vercel.app`.
   - `robots.txt` y `sitemap.xml` responden y apuntan a www.homea.mx.
   - `node scripts/verificar-redirects.mjs https://www.homea.mx`, más las 500 URLs de Search
     Console. Las URLs viejas deben dar 301 en un salto y conservar `gclid`.
   - Compra real de punta a punta con una pieza barata (después se reembolsa): Mi proyecto →
     Pagar → `checkout.homea.mx` → pedido en Shopify. La prueba grande ya se hizo en A3c; esta
     solo confirma que el pago funciona en el dominio nuevo.
7. **Comprobar la medición** *(Claude por la API; Carla mira las pantallas)*:
   - GA4 → Realtime: visitas con hostname `www.homea.mx` y eventos `page_view`, `view_item`,
     `whatsapp_click`, `begin_checkout`.
   - Meta → Administrador de eventos → Probar eventos: PageView, ViewContent, AddToCart, Lead;
     y `Purchase` de la compra del paso 6.
   - GA4: el `purchase` de esa misma compra (píxel `Google Purchase HOMEA`), en la misma
     sesión que la visita a www.homea.mx.
   - Google Ads → Conversiones → **Whatsapp_Nuevo**: que siga sumando (tarda unas horas).
   - Clarity: que lleguen sesiones.
8. **Search Console** *(Claude desde el Chrome de Carla)*:
   - Sitemaps → enviar `https://www.homea.mx/sitemap.xml`.
   - Inspección de URL → pedir indexación de la home y las 10 páginas con más clics.
9. **Google Ads** *(juntos)*: cambiar las URLs finales que apuntan a páginas de OXATIS
   (`/PBCPPlayer.asp?ID=…`, categorías `-c102x…`) a su página nueva. Ya redirigen bien, pero
   es mejor que el anuncio lleve directo. Revisar que no salgan anuncios rechazados por
   "Destino no funciona".
10. **Perfil de Negocio de Google** *(Carla)*: que el sitio web diga `https://www.homea.mx`.

## C. Si algo sale mal

- **El sitio no abre o falla algo grave:** en GoDaddy, regresar `@` y `www` a los valores de
  OXATIS de esta tabla. Con el TTL en 600 s, OXATIS vuelve en unos 10 minutos.

  | Tipo | Nombre | Valor viejo (OXATIS) | Valor nuevo (Vercel, desde 2026-12-29) | TTL |
  |---|---|---|---|---|
  | CNAME | `www` | `www.oxatis-cf.com` | `1b94a864470dfe50.vercel-dns-017.com` | 600 s |
  | A | `@` | `91.224.162.14` | `216.150.1.1` | 600 s |
  | A (segundo) | `@` | no existía: **borrarlo** al regresar | `216.150.16.1` | 600 s |

  Ningún otro registro cambia al regresar (correo, TXT, `checkout`, `promociones`, `smeg`).
  GoDaddy pide un código por SMS al guardar. Solo funciona mientras la cuenta de OXATIS siga
  activa.
- **Falla solo el pago:** el sitio puede seguir en Vercel. Se apaga `CHECKOUT_ABIERTO` y todo
  se cierra por WhatsApp mientras se arregla.
- **Falla la medición:** no es motivo para regresar. Se corrige en el código y se redespliega.

## D. Después (2 a 6 semanas)

1. **Vigilancia diaria** *(Claude, por la API)*: Search Console (clics, impresiones, 404 y
   páginas excluidas contra la línea base), GA4 (sesiones, `whatsapp_click`, compras) y
   conversiones de Ads. Cualquier URL con tráfico que dé 404 se redirige ese mismo día.
2. **Compras en GA4 y Meta** *(Claude, por la API)*: comparar cada semana los pedidos de
   Shopify con `purchase` en GA4 y `Purchase` en Meta (navegador + servidor, A3b). Los envíos
   del servidor quedan en los logs de Vercel como `[pedidos] pedido-… → Meta 200 …`.
3. **Subir el TTL** de `@` y `www` a 1 hora cuando todo esté estable *(Carla)*.
4. **OXATIS:** no cancelar antes de 2 a 6 semanas. Al cancelar, confirmar que ningún PDF ni
   imagen sigue saliendo de sus servidores.
5. **Quitar `homeashop.mx`** de Shopify cuando el checkout lleve semanas estable en
   `checkout.homea.mx`.
6. **Promociones sin doble medición** (PLAN Fase 3.5), cuando no haya campaña activa.
7. **Cuentas de cliente** (PLAN Fase 7): el inicio de sesión sigue en la cuenta hospedada de
   Shopify (`shopify.com/68807884860/account`) y al salir regresa al dominio principal
   (`checkout.homea.mx`, que el tema manda a www). Opcional: dominio propio `cuenta.homea.mx`.
8. **Google Merchant Center + feed de Shopping, 1 semana después del corte** *(Carla, 2026-12-08)*.
   No antes: Google revisa cada producto entrando a su página en www.homea.mx y comprueba
   precio y compra, y hasta el corte el dominio es OXATIS y la tienda tiene contraseña.
   *(Carla)* crear la cuenta, verificar y reclamar `homea.mx` (ya verificado en Search
   Console), vincular Google Ads y GA4, envíos y devoluciones. *(Claude)* feed propio desde el
   sitio (no la app Google & YouTube): enlaces a `www.homea.mx/producto/…`, precio con IVA,
   marca, MPN, fotos y disponibilidad; solo piezas comprables (MXN, sin "solo cotizar").
   Luego la revisión de Google (3 a 7 días) y la campaña de Shopping/PMax. Detalle: PLAN Fase 4.6.
