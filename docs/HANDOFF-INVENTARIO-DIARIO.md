# HANDOFF · Inventario diario de bodega → stock en Shopify

> **Para:** Claude en este proyecto (sitio web / Shopify), que es el **único** que escribe inventario en Shopify (decisión de Carla, 2026-12-16; ver `PLAN-DE-FASES.md` §4.4, *Disponibilidad*).
> **De:** Claude en `MAESTRO PRECIOS` (lado SAE), que ya hace el cruce y la revisión diaria del inventario.
> **Fecha:** 2026-12-18. **Estado:** solo instrucciones; el proceso automático de este lado todavía no se construye.
> 🔒 Repo público: aquí no van nombres de clientes, costos ni datos del Excel. Solo rutas, columnas y reglas.

---

## 0. En una línea

Cada mañana de lunes a viernes, `MAESTRO PRECIOS` deja **qué modelos cambiaron** en el inventario de bodega y **si los cambios son confiables**. Este proyecto usa eso para saber **qué revisar**, pero la cantidad en stock la **recalcula desde el Excel** con su propia regla de "En stock".

---

## 1. Qué hay y dónde

| Qué | Ruta | Quién escribe |
|---|---|---|
| Inventario oficial (Excel diario) | `~/Library/CloudStorage/OneDrive-Homea 2/HOMEA/BODEGA/INVENTARIOS/INVENTARIO OFICIAL/INVENTARIOS BODEGAS  AAAA MM DD.xlsx` (dos espacios después de BODEGAS) | El encargado de bodega. **Nadie más.** Solo lectura. |
| Cruce por modelo | `~/Library/CloudStorage/OneDrive-Homea 2/HOMEA/SAE/SAE-CARLA/MAESTRO PRECIOS/CRUCES INVENTARIO/CRUCE INVENTARIO <ant> vs <día>.csv` | MAESTRO PRECIOS |
| Alertas automáticas | `…/CRUCES INVENTARIO/REVISIONES/ALERTAS INVENTARIO <ant> vs <día>.csv` | MAESTRO PRECIOS |
| Revisión del agente | `…/CRUCES INVENTARIO/REVISIONES/REVISION INVENTARIO <ant> vs <día>.md` | MAESTRO PRECIOS (agente `revisor-inventario`) |
| Registro de lo procesado | `…/CRUCES INVENTARIO/REVISIONES/estado_cruces.json` (par → huellas de los archivos, fecha, conteos) | MAESTRO PRECIOS |
| Modelo ↔ clave SAE ↔ SKU Shopify | `…/MAESTRO PRECIOS/CONEXION SAE-SHOPIFY/CONEXION SAE-SHOPIFY.csv` | MAESTRO PRECIOS |

**Regla dura:** este proyecto **solo lee** todo lo anterior. No escribe en `INVENTARIO OFICIAL` ni en `MAESTRO PRECIOS`. Para leer un Excel, **cópialo a una carpeta temporal** y abre la copia.

### Calendario
- El encargado actualiza el Excel **de lunes a viernes**, al final del día. Sábado y domingo no hay archivo.
- La tarea `cruce-inventario-7am` (local, en la Mac de Carla) corre **lunes a viernes ~7:00–7:15**. De martes a viernes compara el día hábil anterior y el lunes compara jueves contra viernes. El archivo de hoy nunca se usa: todavía puede cambiar.
- El cruce y las alertas quedan en minutos; el **reporte del agente** tarda más (≈5 min). **No uses un par que todavía no tenga su `REVISION … .md`.**
- A veces el encargado **termina el archivo del día al día siguiente** a media mañana. Si un Excel cambia después de revisarlo, el siguiente día hábil el mismo par se **vuelve a cruzar y revisar**: `estado_cruces.json` tiene otra fecha de `procesado` y el CSV se sobrescribe. Vuelve a leerlo.

---

## 2. Formato del cruce (`CRUCE INVENTARIO … .csv`, UTF-8 con BOM)

Un renglón **por modelo** que tuvo cualquier cambio en la hoja INVENTARIOS o en SALIDA DE MERCANCIA.

| Columna | Qué trae |
|---|---|
| `MODELO`, `MARCA`, `PRODUCTO` | Como vienen en el Excel (el modelo es el del fabricante; no hay clave SAE en el Excel). |
| `QUÉ CAMBIÓ` | Etiquetas separadas por ` \| `: `SALIDA`, `LLEGÓ DE BACK ORDER`, `PASÓ A BACK ORDER`, `ENTRADA A INVENTARIO`, `CAMBIO DE BODEGA`, `CAMBIO DE TIPO (X → Y)`, `CAMBIO DE CANTIDAD`, `CAMBIO DE DATOS: <campos>`, `BAJA SIN SALIDA REGISTRADA`, `SALIDA BORRADA`, `SALIDA CORREGIDA`. |
| `PIEZAS INVENTARIO <ant>` / `<día>`, `DIFERENCIA INVENTARIO` | Piezas **totales** del modelo en la hoja INVENTARIOS (todas las bodegas y tipos, incluidos CLIENTE, BACK ORDER y apartados). **No es el stock vendible.** |
| `PIEZAS EN SALIDAS NUEVAS` | Piezas que salieron ese día. |
| `CAMBIO POR BODEGA`, `CAMBIO POR TIPO` | Ej. `BACK ORDER: 2 → 1; 62: 0 → 1` · `CLIENTE: 1 → 2; STOCK: 1 → 0`. |
| `¿CUADRA? (inventario + salidas)` | `SÍ` o `NO: n pz sin explicar`. |
| `CLIENTES`, `OC` | Datos internos: **no copiarlos a ningún archivo del repo.** |
| `DETALLE DE CAMBIOS` | Cada cambio en texto, separados por ` \|\| `. |
| `FILAS DE REFERENCIA` | Filas del Excel de cada día, para ubicar el renglón. |

---

## 3. Qué buscar y cómo aplicarlo en Shopify

> ⚠️ **Excepción de exhibición (Carla, 2026-12-29):** 65 modelos de su lista `INVENTARIO ACTIVO` se venden "por esta ocasión" con sus piezas de EXHIBICION sumadas al stock. Al recalcular con el paso 4, **suma esas piezas; no las bajes** mientras sigan en el Excel de bodega como EXHIBICION. Lista de modelos y piezas: OneDrive `PAGINA NUEVA 2026/CRUCES/INVENTARIO ACTIVO EXHIBICION 2026-12-29_CLAUDE.xlsx` (hojas 1 y 2); estado anterior: `RESPALDOS/RESPALDO ANTES DE EXHIBICION EN STOCK 2026-12-29_CLAUDE.json`. En 53 de ellos la descripción lleva la nota "Pieza de exhibición": **quítala cuando se venda esa pieza**. El resto de lo de exhibición sigue sin venderse.

> ⚠️ **Paso 0, una sola vez y antes del primer par: emparejar todo el inventario.** La carga del 2026-12-16 usó la regla anterior, que apartaba el stock con siglas de empresa en la OBSERVACION y no descontaba lo dañado. Con la regla del paso 4 hay modelos vendibles que siguen en Shopify con 0 piezas y "Bajo pedido", y piezas dañadas que siguen "En stock". Los pares diarios solo traen lo que cambió ese día y **nunca corregirían esa diferencia**. Hay que recalcular **todos** los modelos con el Excel más reciente ya revisado, compararlos con Shopify y aplicar la lista que Carla apruebe. Los pares se aplican a partir de ese Excel. **Estado al 2026-12-29: pendiente.**

1. **Elige el par pendiente.** Lleva tu propio registro del último par aplicado. Hoy, el último Excel aplicado a mano fue el del **2026-12-16** (`PLAN-DE-FASES.md`), así que, si el paso 0 no se ha hecho, no empieces por los pares. Aplica los pares **en orden** y no te saltes ninguno.
2. **Freno de calidad: lee primero el `REVISION … .md`.**
   - `SIN ERRORES` → sigue.
   - `CON ERRORES` o `CON DUDAS` → **no toques los modelos** que aparecen en *Errores confirmados* o *Dudas*; aplica el resto y dile a Carla cuáles quedaron detenidos y por qué.
   - Si falta el reporte, el Excel no está, o hay una baja fuera de lo normal (muchos modelos que de golpe dejan de estar en stock), **no apliques nada** y avisa. Es el freno (c) de *Reglas al agotarse el stock*.
3. **Los modelos a revisar son los renglones del cruce.** Puede cambiar el stock vendible cuando `QUÉ CAMBIÓ` trae `SALIDA`, `LLEGÓ DE BACK ORDER`, `ENTRADA A INVENTARIO`, `CAMBIO DE BODEGA`, `CAMBIO DE TIPO`, `CAMBIO DE CANTIDAD` o `BAJA SIN SALIDA`, o `CAMBIO DE DATOS` que incluya `OBSERVACION` (puede apartar o liberar una pieza). Si solo trae `CAMBIO DE DATOS: No DE FACTURA` o `FECHA DE ENTRADA`, normalmente no cambia nada, pero recalcúlalo igual: es barato.
4. **Recalcula el stock vendible desde la copia del Excel nuevo** (hoja INVENTARIOS, encabezados en la fila 4). Reglas de Carla (2026-12-18). Un renglón se puede vender **solo si cumple todo esto**:
   - **`TIPO = STOCK`.** No se vende CLIENTE, EXHIBICION ni DAÑADO.
   - **`BODEGA` 61 o 62.** No se vende lo que está en SHOWROOM (es exhibición), HOMEA ni BACK ORDER.
   - **Sin nombre de cliente** en `NOMBRE DEL CLIENTE`. Lo que no es un cliente (por ejemplo HOMEA o BUEN FIN) no lo aparta. Si dudas de si un nombre es cliente, pregúntale a Carla.
   - **Nada dañado se vende.** Aunque el TIPO diga STOCK y el daño solo esté en la OBSERVACION, y aunque sea solo de la caja ("golpe", "viene dañada", "1 pz dañada", "caja dañada", "equipo en buen estado" incluido). Si la nota dice cuántas piezas están dañadas, resta solo esas; si no lo dice, no se vende ninguna pieza del renglón.
   - **Fuera de eso, "stock es stock, siempre":** cualquier otra OBSERVACION (`STOCK` seguido de siglas o de una empresa, devolución, etc.) **no aparta** la pieza.
   - **No uses las columnas de piezas del cruce:** incluyen clientes, back order, exhibición y dañados.
5. **Compara con Shopify** (`available` en la Location 77399982140 y `filtros.disponibilidad`) y cambia **solo** lo que difiera: subir o bajar piezas, pasar a "En stock" o regresar a "Bajo pedido" (y sacarlo de /ofertas). Mientras no exista el proceso automático, **pregúntale a Carla antes de bajar una pieza de En stock**.
6. **Modelo → producto de Shopify.** Primero `MODELO` = SKU (mayúsculas, sin espacios). Si no aparece, búscalo en `CONEXION SAE-SHOPIFY.csv` (`modelo_sae`, `modelo_shopify`, `otras_claves_sae`), comparando también sin guiones ni puntos. Si aun así no aparece, **no adivines**: anótalo como "modelo sin producto en Shopify" para Carla. Las alertas `Mismo modelo escrito distinto` y `Modelo nunca visto, parecido a otro` señalan errores de captura del Excel.
7. **Registra lo que cambiaste** (par aplicado, modelo, antes → después) para poder regresarlo. Es el punto (d) de las reglas.

### Ejemplo real: `2026 12 16 vs 2026 12 17`
36 modelos cambiaron, pero con la regla del paso 4 **solo 7 cambian el stock vendible**:

| Modelo | Vendible | Por qué |
|---|---|---|
| `MA0C80300CI4`, `IO110MDI1`, `CM9018I2I`, `PM75KRI0` | baja | salida |
| `DIO1403THSS` | baja | salió 1 pz de un renglón con nota "1 pz dañada": la que queda es la dañada, que no se vende |
| `KOEC730SPS` | se agota | salida |
| `PNF25FYRCFS` | se agota | se asignó a un cliente: `CAMBIO DE TIPO (STOCK → CLIENTE)` |

Los otros 29 no cambian en Shopify. Por ejemplo, las llegadas de back order de este día eran de clientes, y otros solo cambiaron factura o fecha. Por eso el paso 4 se recalcula desde el Excel.

---

## 4. Preguntas abiertas para Carla (antes de automatizar)

- ~~¿Las observaciones apartan piezas en stock?~~ **Resuelto (Carla, 2026-12-18): no. Stock es stock; solo lo aparta el nombre de un cliente** (paso 4).
- ¿El proceso diario corre aquí (cron de Vercel leyendo OneDrive por Microsoft Graph) o como un paso más de la tarea local de las 7 am, después del revisor?
