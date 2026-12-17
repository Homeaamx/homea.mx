# Reglas del carrito ("Mi proyecto") y comentarios finales

> Fuente: `OneDrive …/PAGINA WEB/PAGINA NUEVA 2026/REGLAS DE COMPRA POR MARCA_CLAUDE.xlsx` (hojas INSTRUCCIONES, MARCAS y PARÁMETROS; Carla, 2026-10-06, confirmado 2026-10-08).
> Código: `lib/reglas/reglaMarca.ts` (la regla), `lib/shopify/normalizar.ts` (se evalúa por línea con datos de Shopify), `components/ProyectoCierre.tsx` (comentarios y botón). Datos: `data/reglas-compra.json`.

## 0. EN PAUSA: todo se cotiza (Carla, 2026-12-08)

Mientras no haya medidas de embalaje para calcular el envío (que varía por pieza,
bodega de salida y destino, también en lo que está en stock), **la compra en línea
está apagada**: `COMPRA_DIRECTA_ACTIVA = false` en `lib/flags.ts` y `decidirCompra`
devuelve "cotizar" con motivo `pausa` para toda pieza. Ficha, tarjetas y carrito
mandan todo a pre-cotización. Las reglas de abajo **se conservan** para reactivarlas
(volver la bandera a `true`) cuando haya embalaje de ciertos productos; entonces se
ajustan los mensajes de pago.

### 0.1 Excepción: grupo Mabe y Kele se pagan en línea (Carla, 2026-12-14)

**Monogram, Café, GE Profile, IO Mabe, Mabe y Kele Master Sinks** (Kele se sumó el
mismo día, con las mismas reglas) se pagan en línea aunque la compra
general siga en pausa, **solo lo que va bajo pedido** y **sin el tope de monto**
(incluso Monogram y Café). **Lo que está en stock se cotiza** (Carla, 2026-12-15:
Shopify todavía no calcula fletes). Van en `compraLibre` de `data/reglas-compra.json`
(por slug de `data/marcas.json`; el vendor de Shopify normalizado debe empatar con
él: "Kele Master Sinks" → `kele-master-sinks`);
`decidirCompra` las revisa antes que la pausa (motivo `libre`); en stock siguen la
regla general, hoy en pausa. Si el proyecto trae una sola pieza de otra marca, todo el
proyecto va a pre-cotización con el mensaje de la pausa (`lib/reglas/pausa.ts`).
Cuando IO Mabe se junte con Mabe, basta con dejar el vendor "Mabe".

**Entrega y flete (Carla, 2026-12-14; corregido el 2026-12-15):** depende de si la pieza está en stock.

**Kele: envío sin costo solo en compras de más de $3,420 (Carla, 2026-12-15).** Cuenta la
suma de las piezas Kele del proyecto, ya con descuento y con IVA (`envioGratisMinimoConIva`
en `data/reglas-compra.json`; `lib/reglas/envioGratis.ts`). Si no se rebasa, el proyecto se
cotiza (motivo `envio`) y Mi proyecto dice cuánto hace falta comprar. La ficha de una pieza
de $3,420 o menos lo avisa. Si cambia el descuento de la marca, Carla da el monto nuevo.

| Pieza | Envío | Tiempo de entrega |
|-------|-------|-------------------|
| **En stock** (hoy **no se paga en línea**, se cotiza; esto queda para cuando se reactive) | Sin costo **solo** en la ciudad de Querétaro y en San Miguel de Allende, Gto. A otro destino el cliente **acepta un costo de flete** al dar clic en "Pagar" (queda anotado en el pedido, atributo `Flete`). Puede recoger sin costo en la bodega de Querétaro. | "Después del pago, un ejecutivo se comunicará contigo para coordinar la entrega a tu domicilio." |
| **Bajo pedido** (marcas de `compraLibre`) | **Sin costo**, a cualquier destino (Kele: solo si sus piezas suman más de $3,420 con IVA). | "Se te proporcionará un tiempo estimado de entrega una vez concluido el pago; si prefieres conocerlo antes de adquirir el producto, es recomendable contactar a un ejecutivo." |

En el aviso de "Pagar" la viñeta nombra las marcas de esas piezas ("**Piezas bajo pedido Mabe:**", "…Kele Master Sinks y Mabe:"), porque no todo lo bajo pedido va sin costo (Carla, 2026-12-17; `marcasSinCosto` en `entregaDelProyecto`).

**Entrega en Querétaro o San Miguel (Carla, 2026-12-17):** si el proyecto se cotiza *solo* por piezas en stock de **cualquier marca** (motivo `local`; ampliado de grupo Mabe/Kele a todas el mismo día) o por Kele debajo de su mínimo de envío (motivo `envio`), el botón de Mi proyecto dice **«Continuar»** y el aviso trae arriba **«Mi entrega es en Querétaro o San Miguel»**, que lleva al checkout de Shopify, y abajo **«Mi entrega es en otro destino»**, que abre la pre-cotización (flete $0 en la ciudad de Querétaro, San Miguel de Allende o recogiendo en bodega). El pedido lleva el atributo **Entrega** para que el ejecutivo revise que la dirección sea de esas ciudades; si no, cotiza el flete antes de enviar. Lo decide el servidor (`checkoutLocal` en `lib/reglas/compra.ts`); con tipo de cambio vencido o tienda con contraseña no sale. La ficha de la pieza en stock lo dice en su nota.

Dónde sale: nota de la ficha (`ctaHtml` en `lib/shopify/htmlCatalogo.ts`), viñetas del aviso al pulsar
"Pagar" (`vinetasDeEntrega` en `AvisoCierre.tsx`; en el aviso van en primera persona, p. ej.
"Recibiré un tiempo estimado de entrega…") y nota de Mi proyecto (`notasDelProyecto`). Con solo
piezas bajo pedido el aviso ofrece "Prefiero conocer el tiempo de entrega antes de pagar"
(pre-cotización normal) en lugar de "Prefiero recibir el total con flete incluido".

Mensaje único mientras dure la pausa (cubre tiempos de entrega variables, costo de
envío variable y tipo de cambio si hay dólares):

| Dónde | Texto |
|-------|-------|
| Ficha (nota bajo el botón) | "Agrégalo a tu proyecto y envíalo a un ejecutivo: te confirma el tiempo de entrega y el costo de envío a tu domicilio, que varían por pieza y destino[, y el tipo de cambio vigente]." |
| Mi proyecto (nota bajo los totales) | "Los **tiempos de entrega** y los **costos de envío** varían según cada pieza y tu ubicación. [Las **piezas en dólares** están calculadas con el **tipo de cambio al <fecha>**, que puede cambiar al día de tu pago.] Tu listado se enviará a **un ejecutivo de ventas** para confirmarte el total." |
| Botón | "Enviar listado a un ejecutivo" |
| Aviso "Antes de continuar" | "Tu proyecto se enviará a **un ejecutivo de ventas**, que te confirma:" · **Tiempo de entrega:** varía según cada pieza y su disponibilidad. · **Costo de envío:** Enviamos a todo México. **Entrega gratuita** únicamente en las ciudades de Querétaro y San Miguel de Allende. Para otros destinos, el envío se cotiza por separado. También puedes recoger sin costo en nuestra bodega de Querétaro. (Carla, 2026-12-17) · [**Tipo de cambio:** las piezas en dólares se cobran en pesos al tipo de cambio vigente el día de tu pago.] → "Continuar con pre-cotización" |
| Pre-cotización (al pie de los totales) | "Tu ejecutivo te confirmará los tiempos de entrega estimados y el costo de envío a tu domicilio, que varían por pieza y destino[, y el tipo de cambio vigente para las piezas en dólares]." |

Lo que va entre [ ] solo sale si hay piezas en dólares.

### 0.2 Avisos "Antes de continuar" por situación (Carla, 2026-12-17)

Cuatro situaciones; cada viñeta sale solo si el proyecto trae esa variable (`components/AvisoCierre.tsx`). Todo en "tú".

| Situación | Cuándo | Intro | Viñetas | Botones |
|---|---|---|---|---|
| 1 · Pago en línea | todo bajo pedido de marcas desbloqueadas | "Al dar clic en «Pagar», aceptas las siguientes condiciones:" | [Tipo de cambio] · Piezas bajo pedido <marcas>: envío sin costo a todo México… | Pagar |
| 2 · Pago con entrega local | stock (cualquier marca) o Kele bajo su mínimo, nada bloqueado | "Puedes **pagar en línea** si tu entrega es en **Querétaro o San Miguel de Allende**:" — **nunca** "Tu proyecto se enviará a un ejecutivo" | [Tipo de cambio] · [Piezas en stock] · [Bajo pedido sin costo] · [Bajo pedido Kele: entrega gratuita en Qro y SMA] · Otros destinos | Mi entrega es en Querétaro o San Miguel / Mi entrega es en otro destino (sin pie) |
| 3 · Cotización | alguna pieza bloqueada | "Tu proyecto se enviará a **un ejecutivo de ventas**, que te confirma:" | Tiempo de entrega · Costo de envío · [Piezas bajo pedido <marcas>: envío sin costo a todo México.] · [Tipo de cambio] | Continuar con pre-cotización |
| 4 · TC vencido | dólares con tipo de cambio de ayer | texto tc-vencido | — | Continuar con pre-cotización |

**El mínimo de Kele ($3,420 con IVA) es interno:** no se enseña en el aviso, en el cajón, en Mi proyecto ni en la ficha.

**Límite de monto: $50,000 MXN con IVA** por pieza desde 2026-12-08 (antes $100,000).

## 1. La regla, en orden (el primero que aplica gana)

| # | Regla | Resultado | Quién lo decide |
|---|-------|-----------|-----------------|
| 1 | La pieza está **en stock / oferta** (inventario físico, `filtros.disponibilidad = En stock`) | **Se compra en línea**, siempre, sin importar marca ni monto | Shopify (metafield) |
| 2 | La marca está en la lista **"Solo cotizar"** | **Se cotiza** | Columna *REGLA DE LA MARCA* del Excel → `soloCotizar` en el JSON |
| 3 | El precio de venta unitario pasa del **monto límite: $50,000 MXN con IVA** (hoja PARÁMETROS; $100,000 hasta 2026-12-08) | **Se cotiza** | `limiteMxnConIva` en el JSON |
| 4 | Todo lo demás | **Se compra en línea** | — |

Reglas de conjunto:

- **Carrito mixto:** si **una sola** pieza se cotiza, **todo el proyecto** se envía como cotización al ejecutivo (no se separa el pedido).
- **La moneda no decide.** Una pieza en dólares que esté en stock o que no pase del límite se paga en línea; Shopify cobra en pesos al FIX del día.
- **Bajo pedido por defecto:** toda pieza es "Bajo pedido" salvo la que tenga inventario.
- **Límite propio por marca:** el Excel permite un monto distinto por marca (columna *MONTO LÍMITE PROPIO*). Hoy ninguna marca lo usa; si se llena, hay que llevarlo al JSON.
- **Stock vendible por marca:** columna *¿LO EN STOCK / OFERTA SE PUEDE COMPRAR?*. Hoy todas dicen "Sí".

Marcas "Solo cotizar" (21 en el Excel; U-Line ya no está en el sitio; Alfa Forni sumada el 2026-11-10 por la regla IESA): Alfa Forni, Asko, Benessi, Bertazzoni, Bosch, Brizo, Cove, Delta, Dexa, Franke, Gaggenau, Gessi, Hoshizaki, Miele, Pitt Cooking, Scotsman, Sub-Zero, The Galley, Thermador, Viking, Wolf.

**Regla IESA/Lavish (Carla, 2026-11-10):** cualquier marca que se compra a IESA/Lavish (hoy Alfa Forni, Cove, Dexa, Scotsman, Sub-Zero, The Galley y Wolf) **se cotiza siempre, salvo la pieza que esté en stock** (esa se paga en línea por la regla 1). Toda marca nueva de IESA entra a `soloCotizar`.

## 2. Qué ve el cliente al cerrar el proyecto (Carla, 2026-10-08)

Cuatro casos, y solo cuatro. El modo (`checkout` / `cotizacion`) lo decide el servidor con la regla de la sección 1.

| Situación | Botón | Comentario al pie de los totales |
|-----------|-------|----------------------------------|
| **Todo está en stock** (regla 1 en cada pieza) | **Pagar** → checkout de Shopify | *Sin comentario.* |
| Todo se compra y **todo es en pesos** | **Pagar** → Shopify | "Tu tiempo estimado de entrega puede variar de acuerdo a los productos seleccionados." |
| Todo se compra y **hay piezas en dólares** (ninguna pasa de $100,000 con IVA al TC del día) | **Pagar** → Shopify | "Tipo de cambio al 4 de noviembre de 2026. Las piezas en dólares se cobran en pesos al tipo de cambio del día, se recomienda cotizar con un ejecutivo." (la fecha es la del FIX con el que están los pesos; Carla, 2026-11-04) |
| Todo se compra y **alguna pieza en dólares trae el tipo de cambio de un día anterior** o el FIX aún no es el de hoy (`tc-vencido`, Carla 2026-11-04/05) | **Pagar** se ve igual, pero sin `checkoutUrl`: abre el aviso `tc-vencido` con "Continuar con pre-cotización". Un solo botón (Pagar). En /mi-proyecto el título dice "Casi listo para *pagar*." con "Tus piezas en dólares necesitan el tipo de cambio de hoy. Un ejecutivo te lo confirma para que puedas completar tu compra." (Carla, 2026-11-05) | "Tu producto tiene / Tus productos tienen **el tipo de cambio del día <fecha>**, necesitas **contactar a un ejecutivo** para que te proporcione el precio con **el tipo de cambio del día de hoy**." |
| **Alguna pieza se cotiza** (marca "Solo cotizar" o más de $100,000 con IVA, sin stock) | **Enviar listado a un ejecutivo** (abre la pre-cotización, cuyo botón final es "Enviar por WhatsApp a un ejecutivo"; pide nombre, teléfono, ciudad, tipo de proyecto) | "Totales con el tipo de cambio al día, tu listado se enviará a un ejecutivo de ventas para confirmar montos y tiempos estimados de entrega." |
| Pago bloqueado (tienda con contraseña o precio en pesos incoherente) | **Pagar** deshabilitado + explicación + enlace a WhatsApp | La explicación del bloqueo |

Notas de implementación:

- Un proyecto mixto (unas en stock, otras bajo pedido) cae en el 2.º o 3.º caso según haya dólares: el comentario del stock solo aplica cuando **todas** están en inventario.
- El caso "se cotiza por monto" usa el mismo botón y comentario que "se cotiza por marca".
- Ya no existe el comentario aparte para piezas de más de $100,000 en stock (se retiró el 2026-10-08 por la tarde): lo en stock se paga sin comentarios.

Título del total: **"Total en pesos"** si todo es MXN; **"Total estimado"** si hay piezas en dólares.

Orden de los totales (Carla, 2026-10-09, sustituye al del 2026-10-08): **todo con IVA**. **Subtotal** a precio de lista con IVA (`subtotalConIva`) → **Ahorro** con IVA (`ahorroConIva`, derivado como subtotal − total para que cierre al centavo) → línea → **Total** (IVA incluido) → debajo, en gris y sin sumarse, "Incluye IVA 16 %: $X" y el tipo de cambio aplicado. Razón: el cliente final (Profeco) debe ver siempre el precio que paga; mezclar líneas con IVA y un subtotal sin IVA confundía. La pre-cotización conserva el formato SAE sin IVA, pero sus encabezados lo dicen ("P/U sin IVA", "Importe sin IVA", "Subtotal sin IVA", "Total · IVA incl.").

**Tipo de cambio aplicado (2026-10-09):** cuando hay piezas en dólares, bajo el total va la línea "Tipo de cambio aplicado · 1 USD = 17.97 MXN". Es el FIX con el que el cron escribió los pesos en Shopify (`Carrito.tipoCambio`, derivado en `lib/shopify/normalizar.ts` como pesos de venta ÷ dólares de venta), que puede NO coincidir con el de la barra superior (ese se consulta al momento; los precios de Shopify se actualizan con el cron de las 00:05 de la Ciudad de México, lunes a viernes). Sin esta línea el cliente veía líneas en dólares y totales en pesos sin saber cómo se pasaba de uno a otro.

**Tipo de cambio del DOF (Carla, 2026-11-12, sustituye al FIX del día):** el sitio usa el tipo de cambio que publica el DOF ese día, que es el que usa SAE. El DOF publica el FIX del día hábil anterior, así que el de hoy se conoce desde ayer al mediodía y el cron reprecia a las 00:05 (Ciudad de México). Sábado, domingo y días inhábiles vale el último publicado. `lib/tipoCambio.ts` lo calcula desde la serie SF43718 con el calendario de días inhábiles de la CNBV.

**El tipo de cambio tiene que ser el de HOY (Carla, 2026-11-05):** además de lo de abajo, en un día hábil, si el tipo de cambio no es el del DOF de hoy (Ciudad de México), el pago en dólares también se bloquea (`esFixDeHoy` en `lib/tipoCambio.ts`). Con el DOF ya no pasa cada mañana: solo si Banxico no trae el FIX de ayer o el cron no corrió. Con el bloqueo, "Pagar" abre el aviso `tc-vencido`: "Uno o más de tus productos tienen **precio en dólares** y se debe **consultar el tipo de cambio del día de hoy** para poder proceder al pago. Enviaremos tu pedido a **un ejecutivo** para que te proporcione la información completa de tu producto, los **tiempos de entrega estimados** y **el tipo de cambio vigente**, y así evitar cualquier imprevisto." Su botón es "Continuar con pre-cotización".

**Tipo de cambio de un día anterior (Carla, 2026-11-04):** el servidor (`app/acciones/carrito.ts` → `fecharTipoCambio`, `lib/tipoCambio.ts` → `diaDelTipoCambio`) compara el tipo de cambio de **cada** pieza en dólares (pesos de Shopify ÷ dólares) con el tipo de cambio vigente del DOF. Si todas coinciden, `tipoCambioDia` es la fecha del DOF. Si alguna no coincide, busca en los tipos de cambio del DOF de los últimos 20 días de qué día es, marca `tipoCambioVencido` y bloquea el pago con `tc-vencido` (va antes del candado de la tienda). Solo aplica a proyectos `checkout`: si algo se cotiza, el listado ya va al ejecutivo. Sin respuesta de Banxico nunca se bloquea. En la práctica, solo ocurre en los minutos entre la medianoche y la corrida del cron (00:05 CDMX), o si el cron falla.

**Formato de las notas (Carla, 2026-11-05):** en el cajón van en rojo oscuro de 12px con una línea roja a la izquierda; en /mi-proyecto, con formato de aviso (texto oscuro de 14px y línea dorada). Las partes importantes van en negritas.

**Aviso antes de salir del proyecto (Carla, 2026-11-04):** "Pagar" y "Enviar listado a un ejecutivo" ya no salen directo. Primero abren al centro `components/AvisoCierre.tsx`: rojo oscuro (#8c2f24), triángulo con "!", título "Antes de continuar", y debajo "Prefiero hablar con un ejecutivo" (abre la pre-cotización, solo en los avisos de pago) y "Volver a mi proyecto" (o Escape). Redacción pulida por Claude, con "imprevisto" en lugar de "confusiones":

| Botón | Cuándo | Texto | Botón principal |
|-------|--------|-------|-----------------|
| Pagar | Alguna pieza en dólares | "Uno o más de tus productos tienen precio en dólares. Te recomendamos contactar a un ejecutivo para que te proporcione la información completa de tu producto, los tiempos de entrega estimados y el tipo de cambio vigente, y así evitar cualquier imprevisto." + "Si estás de acuerdo, haz clic en «Continuar con pago»." | Continuar con pago → checkout |
| Pagar | Todo en pesos (cumple todas las reglas) | "Antes de continuar con tu compra, te recomendamos contactar a un ejecutivo de ventas para que te proporcione un tiempo de entrega estimado más preciso y así evitar cualquier imprevisto." + "Si deseas continuar con tu compra, haz clic en «Continuar con pago»." | Continuar con pago → checkout |
| Enviar listado a un ejecutivo | El proyecto se cotiza | "Uno o más de los productos seleccionados tienen precio en dólares o superan el límite de compra en línea. Para tu protección, necesitamos confirmarte el tipo de cambio vigente y los tiempos de entrega estimados. A continuación, llena tus datos y enviaremos tu pre-cotización a un ejecutivo." | Continuar con pre-cotización → `PreCotizacionModal` |

## 3. Casos sin texto propio (por si Carla quiere uno)

1. **Marca "Solo cotizar" con una pieza en stock** → se paga en línea sin aviso.
2. **Pieza no publicada en Shopify** (solo en el índice) → en la cotización preliminar sale "precio por confirmar"; en el carrito no puede entrar.
3. **Dólares y pago en línea** → el comentario dice que se cobra al tipo de cambio del día; el FIX usado se ve en la ficha y en la cotización, no en el carrito.

## 4. Dónde vive cada texto

- Comentarios y botón: `components/ProyectoCierre.tsx` → `notasDelProyecto()`. El botón de WhatsApp abre la pre-cotización (`components/PreCotizacionModal.tsx`), donde el cliente llena sus datos y envía.
- Explicaciones de bloqueo: misma función `textoBloqueo()`.
- Nota de la ficha de producto ("se cotiza con un ejecutivo…"): `lib/shopify/htmlCatalogo.ts` → `ctaHtml()`.
- Pre-cotización (modal y `/cotizacion`): `components/PreCotizacion.tsx`; nota fija al pie "Se te proporcionará un tipo de cambio vigente y tiempos de entrega estimados." (de tú, como todo el sitio; 2026-11-05) Solo nombre y teléfono son obligatorios (ciudad, CP, correo y nombre del proyecto son opcionales y así se marcan).
- Mensaje de WhatsApp al vendedor: `lib/cotizacion.ts` → `mensajeCotizacion()`. Es UNO solo para el modal y para `/cotizacion` (2026-10-09): folio, link, datos del cliente, partidas en su moneda sin IVA y totales por moneda, igual que el documento. Ya no se mandan los totales en pesos del carrito dentro del mensaje.
- Páginas `/wishlist` y `/mi-proyecto` (2026-10-09): lista de filas (`.sel-row`) + panel de resumen pegajoso (`.sel-aside`), CSS compartido en el bloque "Listas personales" de `styles/theme.css` (espejo en `preview/theme.css`).
