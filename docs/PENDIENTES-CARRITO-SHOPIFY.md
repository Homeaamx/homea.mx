# Pendientes del carrito Shopify — qué falta para que esto sea real

> **Actualización 2026-10-06 — el carrito ahora es "Mi proyecto"** (modelo Artexa, decisión
> Carla). Toda pieza publicada entra al proyecto (= carrito de Shopify). Al cerrar, el
> servidor decide con la regla **marca + monto + stock** (`lib/reglas/reglaMarca.ts`,
> `data/reglas-compra.json`): si TODAS las piezas se compran → "Pagar en línea" (checkout de
> Shopify); si alguna se cotiza → el proyecto completo sale como **cotización por WhatsApp**
> (formato con modelo, cantidad, precio público y totales). El `checkoutUrl` solo viaja al
> navegador cuando el proyecto es `checkout` (`cerrarProyecto` en `lib/reglas/compra.ts`).
> La regla vieja "USD → ejecutivo" y la excepción de los 5 Gaggenau del piloto **ya no
> existen** (Gaggenau es "solo cotizar"). El guardia de moneda (§5) cambió: ahora detecta
> una pieza en dólares cuyo campo de pesos no pasó por el cron (precio MXN < USD × 5).
> Probado contra Shopify real el 2026-10-06. Pendiente: formulario con datos del cliente
> antes de enviar la cotización (PLAN §4.5).

> **Para quien haga el merge (humano o agente).** El código de la rama
> `feat/carrito-shopify-storefront` **funciona sin ninguna de estas piezas**: cuando
> falta algo, degrada a datos locales y lo dice en pantalla. Eso es a propósito — así
> se pudo construir y verificar con la tienda bloqueada. El riesgo está justo ahí:
> **es fácil mergear esto, verlo "funcionar" y creer que ya habla con Shopify.**
> No lo hace hasta que se cierren los puntos de abajo.
>
> Última revisión: 2026-09-19.

---

## 0. Advertencia principal

**Nada de esta rama se ha probado contra un Shopify real.** La lógica del carrito, el
guardia de moneda y la regla USD → ejecutivo están ejercitadas contra el índice local del
catálogo y contra respuestas simuladas, nunca contra la API en vivo, porque no existe
todavía el token. La primera corrida con token merece revisión atenta, con la §5 (moneda)
como primer sospechoso.

**Cómo saber, en 5 segundos, si el sitio está hablando con Shopify:** abrir cualquier
ficha piloto (p. ej. `/producto/bop250612`), agregar al carrito y mirar el cajón.
Si aparece el aviso *"Carrito simulado · Shopify no disponible (…)"*, **no** hay conexión.

---

## 1. `SHOPIFY_STOREFRONT_API_TOKEN` — token del canal Headless

| | |
|---|---|
| **Desbloquea** | Carrito real, precios y existencias vivos, búsqueda contra Shopify |
| **Lo lee** | `lib/shopify/cliente.ts` |
| **Sin él** | Carrito **simulado** en desarrollo; en producción, aviso + salida a WhatsApp |
| **Firma del fallo** | `[shopify] Falta NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN o SHOPIFY_STOREFRONT_API_TOKEN` |

Tiene que salir del **canal Headless** de Shopify (Sales channels → Headless →
Storefront API tokens), no de la tienda en línea. Un token del canal Online Store
devuelve el mismo error de tienda bloqueada que no tener nada.

⚠️ **El acceso *tokenless* de Shopify NO sirve aquí.** Cubre productos, colecciones,
búsqueda y carrito, pero va atado al canal Online Store, que está bloqueado por la
contraseña (§4). Comprobado el 2026-09-19:

```
POST https://homeashop.mx/api/2026-07/graphql.json      (sin token)
→ {"errors":[{"message":"Online Store channel is locked"}]}
```

---

## 2. `BANXICO_TOKEN` — tipo de cambio del día

✅ **Resuelto el 2026-09-21.** Token nuevo en `.env.local` y en Vercel (Production,
Preview, Development). Verificado en local: la ficha dice `TC 17.22 · 21/09/2026`.
En Vercel aplica desde el siguiente deployment.

| | |
|---|---|
| **Desbloquea** | El tipo de cambio del DOF (FIX de la serie `SF43718` del SIE de Banxico) en barra superior y fichas |
| **Lo lee** | `lib/tipoCambio.ts` |
| **Sin él** | Tipo de cambio de respaldo **17.43**, y la nota del precio lo advierte |
| **Firma del fallo** | La ficha dice `TC 17.43` sin fecha; con token dice `TC 17.24 · 18/09/2026` |

Token gratuito: https://www.banxico.org.mx/SieAPIRest/service/v1/token

Acompañantes opcionales:
- `TIPO_CAMBIO_SPREAD` — diferencial sobre el FIX (`0.02` = 2%). El FIX es referencia,
  no precio de venta. Vacío = sin diferencial. **Decisión de negocio, no de código.**
- `TIPO_CAMBIO_MANUAL` — tipo de cambio fijo que gana sobre Banxico, para cuando la
  cotización deba ir con el del banco ("TC Santander a la venta", que no tiene API).

🔓 **Token viejo quemado:** hasta esta rama había un token de Banxico escrito dentro de
`public/v2.js`, o sea servido a todo visitante. Se quitó de los dos archivos, pero
**sigue siendo legible en el historial desde `23463b9`** y el repo está publicado.
Revocarlo y reemitirlo es decisión de una persona; el equipo ya lo evaluó y lo consideró
de bajo impacto (dato público de solo lectura, el riesgo real es consumo de cuota).

---

## 3. `CRON_SECRET` — cron diario del tipo de cambio

✅ **Resuelto el 2026-09-21.** Secreto aleatorio (64 hex) en `.env.local` y en Vercel
(Production, Preview, Development). Verificado en local: 401 sin cabecera o con clave
falsa, 200 con `Authorization: Bearer $CRON_SECRET` (`"fuente":"banxico"`).

| | |
|---|---|
| **Desbloquea** | Que el tipo de cambio se refresque a una hora conocida **y que los pesos de las piezas en dólares se reescriban en Shopify con ese TC** (desde 2026-10-10, `lib/shopify/repreciar.ts`): así el carrito de cada cliente queda al tipo de cambio del día |
| **Lo lee** | `app/api/cron/tipo-cambio/route.ts`; el horario vive en `vercel.json` |
| **Sin él** | El endpoint responde **401** cada día hábil; el sitio igual se actualiza, pero a la hora que caiga la primera visita |
| **Cómo verificar** | `curl -s -o /dev/null -w "%{http_code}" https://<dominio>/api/cron/tipo-cambio` → **401** sin cabecera, **200** con `Authorization: Bearer $CRON_SECRET` |

Vercel lo genera al configurar el cron. El 401 es deliberado: es preferible un cron que
falle ruidosamente a un endpoint abierto.

**Recálculo de precios en dólares (2026-10-10).** La respuesta del cron trae un bloque
`precios` (`revisados`, `porCambiar`, `tcAnterior`, `operacion.status`). Si Banxico no
respondió (`fuente: "respaldo"`) no se reescribe nada. Para ver qué cambiaría sin tocar
Shopify: `…/api/cron/tipo-cambio?simular=1`. Necesita las credenciales de la Admin API
(`SHOPIFY_ADMIN_*`) en Vercel, las mismas de `/api/lead`.

---

## 4. `CHECKOUT_ABIERTO` — quitar la contraseña de la tienda

| | |
|---|---|
| **Desbloquea** | El botón "Finalizar compra" |
| **Vive en** | `lib/flags.ts` (hoy `false`) |
| **Sin ello** | El botón se muestra deshabilitado con su explicación y se promueve WhatsApp |

**No es solo la bandera.** Mientras `homeashop.mx` tenga contraseña, el `checkoutUrl` de
Shopify redirige a `/password` y el cliente llega a un callejón sin salida. Comprobado:

```
GET https://homeashop.mx/cart/45827444211772:1  → 302  Location: /password
```

Orden correcto: (1) quitar la contraseña y redirigir/`noindex` el storefront hacia
`homea.mx` — ver `CLAUDE.md §3`, para no competir en búsqueda —, (2) probar una compra
real de punta a punta, (3) recién entonces poner la bandera en `true`.

---

## 5. Catálogo en Shopify — lo que ningún `.env` arregla

1. **Los productos están en borrador.** Las 310 filas del CSV de import van con
   `Status: draft` y `Variant Inventory Qty: 0`, y **la Storefront API nunca devuelve
   borradores**. Hay que pasarlos a *Active* **y publicarlos al canal Headless**. Con
   token pero sin esto, cada alta responde *"Este modelo aún no está publicado para
   compra en línea"*.

2. **⚠️ Riesgo de cobrar 17 veces menos.** Shopify guarda **la cifra en dólares como
   precio crudo de la variante** (`BOP250612` → `Variant Price = 11107.47`) mientras la
   ficha muestra `$193,603.20 MXN`. Si la tienda liquida en MXN, un checkout real
   cobraría $11,107 **pesos**. El código lo bloquea —`lib/shopify/normalizar.ts` marca
   `bloqueo: "moneda-incoherente"` y deshabilita el pago—, pero **la red de seguridad no
   es el arreglo**: el arreglo es de catálogo (precios en MXN al importar, o un mercado MX
   con conversión de Shopify). Shopify solo convierte **desde** la moneda de la tienda,
   nunca **hacia** ella, y Shopify Payments México exige cobrar en MXN.

3. **Los `data-cart-vid` del HTML son IDs fijos.** Una reimportación del catálogo los
   rota. Hay respaldo por SKU (`buscarVariante` en `lib/shopify/carrito.ts`), así que no
   se rompe en silencio, pero conviene saberlo.

---

## 6. Qué sigue hardcodeado a propósito

- Las tarjetas de **"Relacionados"** al pie de cada ficha siguen con precio fijo en el
  HTML. Salen de Shopify cuando el catálogo esté vivo; convertirlas hoy sería inventar
  cinco números más que mantener a mano.
- El **buscador** sigue leyendo `data/catalogo-index.json`. La migración a la consulta
  `search` de Shopify es trabajo aparte (ver `docs/PLAN-DE-FASES.md` §4.4).
- El **PLP** sigue apagado (`PLP_READY = false`).

---

## 7. Checklist de verificación tras el merge

```bash
npx tsc --noEmit                      # sin errores
npm run build                         # /producto/[slug] debe salir como ● (SSG)
grep -rc "7e566ca526db6444" public/ preview/   # 0 en ambos: el token no se sirve
curl -s localhost:3000/producto/bop250612 | grep -c 'application/ld+json'   # 1, no 2
curl -s -o /dev/null -w "%{http_code}\n" localhost:3000/api/cron/tipo-cambio  # 401
```

En el navegador: agregar al carrito, cambiar cantidad, quitar, **recargar** (el carrito
persiste por cookie `homea_carrito`, no por `localStorage`) y abrir el cajón desde el
ícono de bolsa del nav en escritorio y en móvil.

---

## 8. Flete en la compra en línea (Carla, 2026-12-08)

El checkout de Shopify **no puede calcular el flete de HOMEA**: depende de si la pieza sale
de nuestra bodega o de la del proveedor, del destino, de la marca y de los cuidados del
equipo. Además, en el plan Basic no hay tarifas calculadas por fletera. Por eso el flete
lo cotiza un ejecutivo, y el cliente elige al pulsar **Pagar** (`components/AvisoCierre.tsx`):

| | A · Pagar ahora | B · Total con flete incluido |
|---|---|---|
| Cliente | Lee «Al dar clic en "Pagar" acepto las siguientes condiciones:» (viñetas: entrega, flete por pagar, recoger sin costo) y da clic en **Pagar** (sin casilla desde 2026-12-08 tarde) | Pulsa "Prefiero recibir el total con flete incluido" |
| Shopify | Pedido pagado con el atributo **Flete = Por cotizar · el cliente aceptó cubrirlo antes de la entrega** (`app/acciones/medicionPago.ts`) y el envío "Envío a domicilio" ($0; antes "Estándar", renombrado 2026-12-14). Desde 2026-12-14 el atributo solo va si el proyecto trae piezas en stock (lo bajo pedido del grupo Mabe va sin costo) | Pedido **borrador** con etiquetas `pre-cotizacion-web` + **`pedido-flete-por-cotizar`** y la nota "PEDIDO desde homea.mx…" |
| Ejecutivo | Pedido → Editar → Agregar artículo personalizado "Flete a domicilio" (con IVA) → Actualizar → **Enviar factura** por el saldo; o lo deja en $0 si no aplica | Borrador → Agregar envío (tarifa personalizada) → **Enviar factura** con el total |

**Hecho en Shopify (2026-12-08):** la única tarifa ("Estándar", $0, zona mal llamada
"Querétaro" que cubre todo México) quedó como **"Envío a domicilio · flete por cotizar"**
(zona "México") con su descripción, y se agregó **"Recoger en bodega Querétaro · sin
costo"** ($0) como tarifa, no como "Retiro local": así la dirección de la bodega no sale
en el checkout (se manda al cliente cuando su pedido esté listo). La "Entrega local"
gratis que ya existía conviene limitarla a los CP de Querétaro y San Miguel de Allende.

**Corrección en Shopify (2026-12-14, al abrir el pago del grupo Mabe):** la tienda usa
**envíos por mercado** (market-driven shipping), así que el perfil de envío de arriba
**no llega al checkout**: ni "Envío a domicilio · flete por cotizar" ni "Recoger en bodega
Querétaro" se mostraban. Lo que el checkout enseñaba era la opción del mercado "México"
**"Estándar · Se proporciona número de seguimiento"** ($0). Esa opción se renombró a
**"Envío a domicilio"** con la descripción "Sin costo en piezas bajo pedido. Piezas en
stock: sin costo en la ciudad de Querétaro y en San Miguel de Allende; a otro destino, un
ejecutivo te cotiza el flete antes de la entrega." (`marketUpdate` → `delivery.shipping`).
La tarifa del perfil también se renombró igual, por si un día se apaga el envío por
mercado. **Recoger en bodega no aparece en el checkout** (la ubicación HOMEA no tiene
retiro local y el mercado no tiene esa opción): pendiente decidir si se agrega.

**Métodos de envío del checkout (Carla, 2026-12-14, segunda vuelta):** mercado "México":
- **Envío a domicilio** ($0, sin tiempo de tránsito: el "5 a 8 días hábiles" solo vale
  para piezas en stock en Querétaro y Shopify no puede condicionarlo por pieza):
  "Una vez realizado el pago, un ejecutivo de ventas se pondrá en contacto contigo para
  proporcionarte un tiempo estimado de entrega y coordinarla."
- **Recolección en bodega** ($0, tarifa, no "Retiro local", para no publicar la
  dirección): "Bodega únicamente en Querétaro. La ubicación se te proporcionará una vez
  realizado el pago."
- **Entrega local** (la de Shopify) sobra: no se puede apagar por API, se apaga en
  Configuración → Envío y entrega → Entrega local.

**Pendiente en Shopify (Carla):**
1. **Entrega local:** Configuración → Envío y entrega → Entrega local → limitar por
   códigos postales a Querétaro y San Miguel de Allende (hoy sale "GRATIS" sin saber a
   qué zona). NO activar "Retiro local": publicaría la dirección de la bodega.
2. **Aviso al ejecutivo con Shopify Flow** (gratis en cualquier plan de pago):
   - Flujo 1 · disparador *Pedido creado* → condición: algún atributo personalizado con
     clave `Flete` → acciones: *Agregar etiquetas* `flete-por-cotizar` + *Enviar correo
     interno* al ejecutivo encargado.
   - Flujo 2 · disparador *Pedido preliminar creado* → condición: etiquetas contiene
     `pedido-flete-por-cotizar` → *Enviar correo interno*.
   - Además: Configuración → Notificaciones → Notificaciones al personal → agregar el
     correo del ejecutivo para "Nuevo pedido".
3. **Plantilla del correo "Factura de pedido preliminar"** (Configuración →
   Notificaciones): es la que recibe el cliente con la liga de pago; se puede poner con
   logo, colores y las condiciones de HOMEA.

Cláusula de flete y demás condiciones comerciales: `lib/condicionesComerciales.ts`
(van al pie de la pre-cotización y en hoja aparte en el PDF).

4. **"Gratis" en el checkout:** Shopify escribe "Gratis" junto a toda tarifa de $0, así
   que "flete por cotizar" se lee como envío gratis. Propuesta: cambiar ese texto por
   "$0 hoy" (Tienda online → Temas → ⋯ → Editar contenido predeterminado del tema →
   Checkout). Pendiente de que Carla lo apruebe.
5. **IVA del flete:** la tienda tiene apagado "cobrar impuestos sobre el envío"
   (`taxShipping: false`): el flete que agrega el vendedor no lleva IVA. Activarlo en
   Configuración → Impuestos y aranceles, o capturar el flete ya con IVA.

### Dónde agrega el vendedor el flete

- **Pre-cotización / pedido B (borrador #D…), forma recomendada:** en la sección
  Productos → **Agregar artículo personalizado** → nombre que empiece con "Flete"
  ("Flete a Monterrey"), precio sin IVA, cantidad 1, **con impuestos** y sin envío
  físico. Así lleva IVA (la tienda no cobra impuesto sobre el envío). En la
  cotización (en revisión y final) el flete sale como **el último renglón de la
  tabla** (modelo FLETE, "Envío a domicilio") y ya va sumado en el Subtotal, para que
  Subtotal − Ahorro + IVA = Total se lea sin confusión (Carla, 2026-12-09). También
  sirve "Agregar envío o entrega" en la sección Pago, cuando Shopify lo muestra,
  pero sin IVA; sale en el mismo renglón.
- **Pedido ya pagado (A):** el pedido → **Editar** → **Agregar artículo
  personalizado** "Flete a …" → guardar → **Enviar factura** por el saldo pendiente.

### Borradores hechos a mano o duplicados: la etiqueta crea la liga (2026-12-09)

El vendedor puede trabajar solo en Shopify: crea el borrador a mano (o lo
duplica), y al ponerle `cotizacion-revision` o `cotizacion-final` Shopify avisa al
sitio (webhooks `draft_orders/create` y `draft_orders/update` →
`/api/shopify/borradores`). En unos segundos la nota trae su "Liga para el cliente
(copiar y pegar):" y un renglón "Entrega <modelo>:" por pieza (recargar la página
del borrador). Si el borrador no viene de una pre-cotización web, o es una copia de
otro (Duplicar copia la nota con la liga del original), el sitio le arma su propio
documento con el cliente y las piezas del borrador y cambia la liga por la suya.
Ningún paso pasa por el navegador: no se disparan medidores de anuncios.
Código: `lib/cotizacionLiga.ts`, `app/api/shopify/borradores/route.ts`.

Alta de la suscripción (una vez, ya hecha si `webhookSubscriptions` la lista): la
app "HOMEA Sitio Web" por la Admin API, `webhookSubscriptionCreate` con
`DRAFT_ORDERS_CREATE` y `DRAFT_ORDERS_UPDATE` a
`https://<dominio de producción>/api/shopify/borradores`. Al cambiar homea.mx a
Vercel, actualizar la URL (`webhookSubscriptionUpdate`). Las ligas usan el dominio
de producción del proyecto en Vercel (`VERCEL_PROJECT_PRODUCTION_URL`).

### Cotización en revisión: mandar cada versión hasta que quede (2026-12-09)

Mientras se negocia, el vendedor modifica el borrador en Shopify (piezas,
cantidades, descuentos, flete, entregas) y le pone la etiqueta
**`cotizacion-revision`**. La misma liga del documento (en la nota del borrador,
bajo "Liga para el cliente (copiar y pegar):", sola en su renglón) muestra entonces el borrador vivo como **Cotización**, con la
fecha del último cambio ("Actualizada"), **sin datos bancarios** y con el aviso de
que sigue en revisión. El vendedor manda esa liga por WhatsApp; cada vez que vuelve a
modificar el borrador, el cliente ve los cambios en la misma liga (se le avisa que
la vuelva a abrir). El botón de la página le abre WhatsApp con "Revisé mi
cotización #D…".

Cuando ya quedó: cambiar la etiqueta por **`cotizacion-final`** (si se quedan las
dos, manda la final). Sin ninguna de las dos, la liga es la pre-cotización congelada.

| Etiqueta del borrador | Qué ve el cliente en /c/<ref> |
|---|---|
| (ninguna) | Pre-cotización: lo que vio al enviarla, congelado |
| `cotizacion-revision` | Cotización viva, sin datos para pagar |
| `cotizacion-final` | Cotización viva + datos para transferencia |

### Cotización final con transferencia (2026-12-08)

El vendedor ajusta el borrador en Shopify (cantidades, descuentos, flete) y le pone
la etiqueta **`cotizacion-final`**. La liga del documento, que queda en la nota del
borrador (bajo "Liga para el cliente", sola en su renglón), deja de ser la pre-cotización congelada y pasa a
ser la **Cotización**: lee el borrador vivo, en pesos sin IVA + IVA de Shopify, con
el flete, mismo folio (#D…) y los **datos para transferencia**. "Imprimir o guardar
PDF" la descarga como "Cotización HOMEA D14". El cliente transfiere → el vendedor:
**Cobrar pago → Marcar como pagado** (sin comisión de Shopify). Quitar la etiqueta
regresa a la pre-cotización.

Datos bancarios: variable de entorno **`HOMEA_DATOS_BANCARIOS`** (nunca en el repo),
en `.env.local` y en Vercel (Production y Preview). Una línea por dato "Etiqueta:
valor"; "# Título" abre una cuenta; "|" también separa líneas:

```
HOMEA_DATOS_BANCARIOS="Beneficiario: …|Banco: …|Sucursal: …|# Cuenta pesos|Cuenta pesos No.: …|CLABE bancaria No.: …|# Cuenta USD|…"
```

Sin la variable, la cotización final dice "Tu ejecutivo te comparte los datos
bancarios".

**Tiempo de entrega por pieza:** al crear el borrador, su nota trae un renglón
`Entrega <modelo>:` por pieza. El vendedor escribe después de los dos puntos ("4 a 6
semanas") y sale en la cotización final debajo de la pieza, como "Entrega estimada:
…". `Entrega: …` sin modelo vale para todas las que no tengan el suyo
(`entregasDeNota` en `lib/cotizacionServidor.ts`). Código: `lib/cotizacionServidor.ts` (`leerPreCotizacion`,
`ETIQUETA_COTIZACION_FINAL`), `lib/datosBancarios.ts`, `components/PreCotizacion.tsx`.
Los borradores anteriores al 2026-12-08 (hasta #D13) no traen la liga en la nota.
