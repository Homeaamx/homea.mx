# Marcas: canal web y descuentos (SEP26)

> **Fuente:** `MARCAS_HOMEA_SEP26_DESCUENTOS.xlsx` (Carla, 2026-09-21), hojas *MARCAS NUEVA PAG* y
> *MARCAS ELIMINADAS*, con las decisiones que Carla tomó ese mismo día (abajo). Esta tabla es una
> copia para trabajar. Si el Excel cambia, se regenera desde el Excel.
>
> 🔒 **Sin costos ni márgenes.** El Excel también trae el descuento de costo del proveedor, el flete y
> el margen con y sin Shopify. Esa información **no se copia aquí porque el repo es público**
> (`Homeaamx/homea.mx`). Para costos y márgenes, consultar el Excel.

## Qué significa cada canal

| Canal | En Shopify | En el sitio |
|---|---|---|
| **SHOPIFY** (55) | Catálogo completo, precio, inventario, carrito y checkout | `/marcas/<slug>` **con** listado y filtros de productos (Storefront API); aparece en PLP, filtros y buscador |
| **SOLO PDF** (30) | No se sube | El botón de la marca en `/marcas` abre `/marcas/<slug>`, que muestra **el PDF** (catálogo o lista) y la cotización por WhatsApp, **sin** listado ni filtros de Shopify. Existe **por SEO** |

En el código, el canal vive en el tile de `preview/marcas.html` (`data-canal="shopify|pdf"`), pasa a
`data/marcas.json` con `npm run marcas` y la plantilla `app/(es)/marcas/[marca]/page.tsx` lo respeta.

**La asignación por marca manda sobre la regla por macrocategoría** (decisión del 2026-09-21 en el
plan). Kamado Joe, Masterbuilt y WPPO son de cocina o asadores y van **solo como PDF**.

## Decisiones de Carla (2026-09-21)

1. **Orden de trabajo de los PDFs:** se trabajan **marca por marca**, para que el PDF de cada una se
   presente sin error. Es el paso siguiente a subir los catálogos. Primero las marcas de **Cocina y Bar,
   Exterior, Electrodomésticos menores, Lavandería y Aire acondicionado (antes Minisplits)**; lo demás queda pendiente.
   De **Brizo, Delta y Axcent solo se trabaja la línea de cocina**.
2. **Eliminadas:** se quitan de todo el sitio porque ya no se venden. Hecho el 2026-09-21: Hansgrohe,
   Keuco, American Standard y Moen perdieron página, tile, enlace de menú, fotos, logos y listas de precios.
   Las URLs viejas de sus PDFs redirigen (301) a su categoría. **Elkay** se quitó igual el 2026-10-06 (Carla:
   no se publicará); su página vieja `/marcas/elkay` redirige (301) a Tarjas y grifería (`next.config.js`).
   **La Cornue** y **U-Line** se quitaron igual el 2026-10-08 (Carla: todo rastro e imagen): `/marcas/la-cornue`
   → Cocción, `/marcas/u-line` y su lista `/listas-de-precios/u-line.pdf` → Refrigeración (301, `next.config.js`).
   **ASKO** se quitó igual el 2026-10-22 (Carla): `/marcas/asko`, `/listas-de-precios/asko.pdf` y la URL vieja de
   OXATIS de su lista → Lavavajillas (301, `next.config.js`); también salió de la guía de lavavajillas del blog de Shopify.
   **Firplak, Foster, Fontana, Poletti Sinks y Sapphire** (SOLO PDF) se quitaron igual el 2026-10-22 (Carla): sin página,
   tile, menú, logos ni fotos; sus páginas van con 301 a su categoría. Solo quedan en la tabla *Eliminadas* de abajo.
3. **Saunas:** las de **Grupo 90** son **Mr. Steam, Sauna Estilo y Treesse** (corrección de Carla, 2026-09-22: se mantienen aunque estuvieron en *Eliminadas*); las de **Artexa** son Jacuzzi y Clearlight. Todas SOLO PDF.
   Se crearon las **16 páginas** que faltaban: 6 SHOPIFY y 10 SOLO PDF. Los PDFs vigentes de cada marca
   se le piden a Carla más adelante y se suben a Shopify Files.
   **Las saunas de Artexa son Jacuzzi y Clearlight**, que no venían en el Excel. Se agregaron como marcas
   SOLO PDF con sus listas ya publicadas: Jacuzzi (spas, carril de nado, cold plunge y saunas infrarrojas) y
   Clearlight (saunas de exterior). Su descuento queda pendiente. **Vass vende chimeneas.**
   **Onix se queda** (mosaico veneciano, Recubrimientos y Superficies, con su catálogo ya publicado) y
   **Firplak se restaura** (Baños); las dos como SOLO PDF. **Fortum y Steamist se retiran**: tenían lista de
   precios publicada y no venían en el Excel. Gamas: Vass y Onix residencial, Firplak económica.
4. **Descuentos:** todos se quedan como están (la mayoría en 10%), **incluidas las 5 marcas que el
   Excel marca debajo del margen mínimo**. Se van a modificar más adelante.

## Descuentos

La columna **Descuento Shopify (PLATA)** es el descuento asignado a cada marca. **Va a cambiar:**
revisarlo antes de cargar precios (tarea en el plan, Fase 4.5).

- **PENDIENTE:** Peerless y The Galley (Shopify). No están en la política de descuentos. (Commodore: PLATA 10 % y 3 años del renglón "ECLIPSE SERIE VALUE LINE, TRITURADORES", Carla 2026-11-18.)
- **Validar con la lista PPS** (nota 4 de la política): los grupos Mabe (Easy, GE Profile, Haier, IEM, IO Mabe,
  Mabe) y Whirlpool (Acros, KitchenAid, Maytag, Whirlpool), todos al 30%.
- Las marcas **SOLO PDF** de Grupo 90 llevan 10% aunque no se venden en Shopify. **No se asigna en Shopify** (no hay productos ahí): queda solo como referencia para la cotización.

## Por confirmar con Carla

- **Categoría de las marcas nuevas.** Se asignaron así; confirmar las marcadas con ❓ (Vass ya lo confirmó Carla):
  Kraus → Tarjas (confirmado en el catálogo) · Commodore → Trituradores (confirmado) · IEM → Cocina
  (estufas, confirmado) · Easy → Cocina, económica (confirmado 2026-09-22) ·
  Faber → Cocina, residencial (confirmado) · Nantucket → Tarjas, residencial (confirmado) · Foster → Cocina (confirmado) · Fontana → Exterior: Asadores y
  hornos (confirmado) · Josper → Asadores y hornos (hornos de brasa) · Pizarro → Baños (confirmado) · TRES y
  Valsir → Baños ❓ · Artexa Bath → Baños ❓ · Hergom → Chimeneas &
  Calentadores (confirmado) · Vass → Chimeneas & Calentadores, residencial (confirmado por Carla) · Jacuzzi → Vapor y
  Sauna y Wellness · Clearlight → Vapor y Sauna.
- **Gama** (premium/residencial/media/económica) de las marcas nuevas: se asignó por analogía con
  marcas parecidas. Carla confirmó Vass y Onix (residencial) y Firplak (económica).
- **Arte pendiente** (logo y foto): la página cae a hero oscuro con el nombre mientras no llegue. La
  columna *Arte* de las tablas dice qué falta. La carpeta de OneDrive con logos y fotos ya no está
  sincronizada en esta Mac.

## SHOPIFY — 55 marcas

| Marca | Proveedor | Línea SAE | Productos tras carga | Descuento Shopify (PLATA) | Página | Arte | Nota |
|---|---|---|---:|---:|---|---|---|
| ACROS | WHIRLPOOL | ACROS | 50 | 30% | `/marcas/acros` | completo | Validar margen con lista PPS (nota 4 de la política) |
| ALFA FORNI | IESA/LAVISH | ALFA | 20 | 10% | `/marcas/alfa-forni` | completo |  |
| ALFRESCO | ARTEXA | ALFRE | 247 | 10% | `/marcas/alfresco` | completo |  |
| ARTISAN | ARTEXA | ARTIS | 104 | 10% | `/marcas/artisan` | completo |  |
| NAPOLEON | — | — | 116 | 0% | `/marcas/napoleon` | completo | Alta 2026-10-29 (Carla): asadores. **Cargada 2026-11-25:** 116 productos de la lista octubre 2026 (MXN con IVA ÷ 1.16, sin descuento; sin centavo exacto → 1 ¢ arriba). 110 activos y 6 "En trámite de NOM" archivados a precio 0 (se activan cuando llegue la NOM y su precio). Solo gas LP, como la lista. Línea en el título. Ahumadores reactivado con los Apollo. Lista de precios de la página = oct 2026 editada (con la nota de flete, sin los "ok", NOM → "Próximamente"; Carla 2026-11-26). |
| BENESSI | ARTEXA | BENES | 100 | 15% | `/marcas/benessi` | completo |  |
| BERTAZZONI | ARTEXA | BERTA | 109 | 10% | `/marcas/bertazzoni` | completo |  |
| BLANCO | ARTEXA | BLANC | 881 | 10% | `/marcas/blanco` | completo |  |
| BLAZE | MARESA | BLAZE | 119 | 10% | `/marcas/blaze` | completo |  |
| BOSCH | ARTEXA | BOSCH | 58 | 10% | `/marcas/bosch` | completo |  |
| BROIL KING | MARESA | BROIL | 24 | 10% | `/marcas/broil-king` | completo | Lista oct 2026 (2026-11-12) |
| CAFÉ | MABE | CAFE | 99 | 10% | `/marcas/cafe` | completo |  |
| COMMODORE | ECLIPSE | COMMO | 13 | 10% | `/marcas/commodore` | completo | Cargada 2026-11-18: 13 productos (catálogo eKitchen ago 2026, MXN con IVA ÷ 1.16 con centavos; adaptador Perfect Drain en USD). PLATA 10 % y garantía 3 años en trituradores, del renglón "ECLIPSE SERIE VALUE LINE, TRITURADORES" (Commodore no tiene renglón propio). |
| COVE | IESA/LAVISH | COVE | 15 | 10% | `/marcas/cove` | completo |  |
| COYOTE | LECROM | COYOT | 224 | 10% | `/marcas/coyote` | completo |  |
| DAWN | LECROM / MARESA | DAWN | 25 | 10% | `/marcas/dawn` | completo |  |
| EASY | MABE | EASY | 13 | 30% | `/marcas/easy` | completo | Validar margen con lista PPS (nota 4 de la política) |
| ECLIPSE | ECLIPSE | ECLIP | 98 | 10% | `/marcas/eclipse` | completo | Cargada 2026-11-18: 56 productos (catálogo eKitchen ago 2026, USD con IVA ÷ 1.16 con centavos); 2026-11-19: Línea Colors un producto por color → 76 productos. Value Line = mismo PLATA 10 %, garantía 3 años (resto 10 años). |
| ELECTROLUX / ELECTROLUX ICON | INTERMUEBLES | ELECT | 12 | 10% | `/marcas/electrolux` | completo | Cargada 2026-11-23: 25 productos (lista combinada Frigidaire & Electrolux sep-2025, MXN con IVA ÷ 1.16 con centavos), incluye la pareja EI33AR80WS + EI33AF80WS + trim TRMKTSS2LV84 como producto Combo. Garantía 1 año. |
| ELICA (todas las series) | ARTEXA | ELICA | 166 | 10% | `/marcas/elica` | completo |  |
| FALMEC | TECNOLAM | FALME | 53 | 10% | `/marcas/falmec` | completo |  |
| FRIGIDAIRE / GALLERY / PRO | INTERMUEBLES | FRIGI | 23 | 10% | `/marcas/frigidaire` | completo | Cargada 2026-11-23: 38 productos (misma lista sep-2025), incluye la pareja Pro FPRU19F8WF + FPFU19F8WF + trim TRMKTEZ2LV79 como Combo (precio = suma de las 3 piezas, Carla). FPRU/FPFU sueltos En stock. |
| FULGOR MILANO | LECROM / TECNOLAM | FULGO | 40 | 10% | `/marcas/fulgor-milano` | completo |  |
| GAGGENAU | ARTEXA | GAGGE | 297 | 10% | `/marcas/gaggenau` | completo |  |
| GE PROFILE | MABE | GEPRO | 84 | 30% | `/marcas/ge-profile` | completo | Validar margen con lista PPS (nota 4 de la política) |
| HAIER | MABE | HAIER | 21 | 30% | `/marcas/haier` | completo | Validar margen con lista PPS (nota 4 de la política) |
| HOSHIZAKI | ARTEXA | HOSHI | 20 | 10% | `/marcas/hoshizaki` | completo |  |
| IEM | MABE | IEM | 9 | 30% | `/marcas/iem` | completo | Validar margen con lista PPS (nota 4 de la política) |
| INSINKERATOR | ARTEXA | INSIN | 67 | 10% | `/marcas/insinkerator` | completo |  |
| INVISACOOK | INVISACOOK | INVIS | 9 | 0% | `/marcas/invisacook` | completo | Cargada 2026-11-25: 9 productos de la lista NOV 2026 (8 parrillas de inducción invisible bajo cubierta = Parrillas + funcionamiento "Invisible", y el cargador InvisaCharge INVCH en Accesorios de cocción). Sin descuento por regla de Carla (la política dice PLATA 10 %): precio = lista con IVA ÷ 1.16, sin tachado. Compra en línea, Bajo pedido; la ficha dice "No incluye flete ni instalación" (falta definir el flete en Shopify). |
| IO MABE | MABE | IOMAB | 78 | 30% | `/marcas/io-mabe` | completo | Validar margen con lista PPS (nota 4 de la política) |
| KELE | INTERDEMEX | KELE | 206 | 10% | `/marcas/kele-master-sinks` | completo | Cargada 2026-11-24: 176 productos (lista oficial OCT 2026; solo el precio de la tarjeta de cada modelo, sin Precio Base / Gremio / Volumen; MXN más IVA, PLATA 10 %). 29 paquetes (KELE GO, Workstation, Go Lite, Combo Cuadra y Black-1215; los Master Combos quedan fuera por "hasta agotar"): foto 1 = paquete armado, foto 2 = lámina "Este paquete incluye" y piezas sueltas en sugerencias. Organizadores de mueble en Accesorios de Tarjas y Monomandos. Vendor = "Kele Master Sinks". |
| KITCHENAID (incl. portátiles) | WHIRLPOOL | KITCH | 223 | 30% | `/marcas/kitchenaid` | completo | Validar margen con lista PPS (nota 4 de la política) |
| KRAUS | ARTEXA | KRAUS | 79 | 10% | `/marcas/kraus` | completo |  |
| LYNX | MIDDLEBY | LYNX | 137 | 5% | `/marcas/lynx` | completo |  |
| MABE (incl. cuadro básico) | MABE | MABE | 589 | 30% | `/marcas/mabe` | completo | Validar margen con lista PPS (nota 4 de la política) |
| MAYTAG | WHIRLPOOL | MAYTA | 46 | 30% | `/marcas/maytag` | completo | Validar margen con lista PPS (nota 4 de la política) |
| MIELE | MIELE | MIELE | 292 | 5% | `/marcas/miele` | completo | Cargada 2026-11-24: 179 productos / 185 variantes (lista abril 2026, MXN con IVA ÷ 1.16, PLATA 5 % Rev 22, garantía 2 años, solo cotizar). SKU = clave Miele a 8 dígitos; serie = modelo comercial. Parrillas/estufas G y LP = opción "Tipo de gas" (6). Un producto por color con círculos (12 grupos). Fuera: aspiradoras, consumibles y refacciones (rango 11385020–7236280), piezas limitadas (cafeteras CM5/CM6), versiones v1 y lo "TERMINARSE STOCK". Hornos con microondas en Microondas (Multifunción). Lista de precios de la página = abril 2026. |
| MONOGRAM | MABE | MONOG | 87 | 10% | `/marcas/monogram` | completo |  |
| MONT ALPI | MARESA | MONTA | 87 | 10% | `/marcas/mont-alpi` | completo |  |
| PITT | ARTEXA | PITT | 108 | 10% | `/marcas/pitt-cooking` | completo |  |
| SCHOCK | ECLIPSE | SCHOC | 33 | 10% | `/marcas/schock` | completo | Cargada 2026-11-18: 108 productos, uno por color (catálogo eKitchen ago 2026, USD con IVA ÷ 1.16). Garantía por línea del catálogo: Cristadur y Green Line 15 años, Cristalite 10, llaves 2, accesorios 3 (la política dice 15 para todo). |
| SCOTSMAN | IESA/LAVISH | SCOTS | 66 | 10% | `/marcas/scotsman` | completo |  |
| SMEG | SMEG | SMEG | 240 | 15% | `/marcas/smeg` | completo | PLATA 15 % (Rev 22; la Rev 24 de 25 % es Buen Fin). Precios de lista CON IVA ÷ 1.16. Cargada 2026-11-13. |
| SUB-ZERO | IESA/LAVISH | SUBZE | 515 | 10% | `/marcas/sub-zero` | completo | Condición distinta para fuera de línea vs. de línea (solo costo: PLATA 10 % y 2 años en ambas). Cargada 2026-11-10: 222 equipos + 293 accesorios; se cotiza salvo stock (regla IESA) |
| SUMMIT | LECROM | SUMMI | 19 | 10% | `/marcas/summit` | completo | **16 en tienda (2026-11-23):** solo los equipos de las págs. 2–8 de la lista NOV 2026 (Carla); USD, 1 año, Bajo pedido; el congelador de exterior SPFF51OS también sale en Exterior › Centros de bebida |
| SUPRA | SUPER FLAMA | SUPRA | 122 | 5% | `/marcas/supra` | completo | Cargada 2026-11-25: 122 productos de la lista jul 2026 (19 Signature + 102 de la línea general + el Combo Stilla Black; sin los 8 calentadores BOILEX, que no tienen categoría). MXN sin IVA, PLATA 5 % (Rev 22). SKU con espacios tal cual la lista. Parrillas portátiles = instalación "Sobreponer"; Tramonto = funcionamiento "Eléctrica" (subcategoría nueva). Paquetes Nova Dibase, Negrezco y Combo Stilla Black (filtro Paquetes, también en Campanas). Garantía 2 años en todo. PDF de marca = catálogo + listas jul 2026 en un solo archivo. |
| TECNOLAM | TECNOLAM | TECNO | 138 | 10% | `/marcas/tecnolam` | completo |  |
| TEKA (todas las líneas) | TEKA | TEKA | 237 | 10% | `/marcas/teka` | completo | Cargada 2026-11-26: 237 productos / 270 variantes de la lista abril 2026 (MXN sin IVA) + 3 de stock fuera de lista con precio de homea.mx. PLATA 10 % en todo (Carla: también las estufas, aunque la política diga 5 % para las económicas). Título = serie + modelo + descripción, sin raya ("MAESTRO HLB 8550 SC BK Horno…"). Serie solo MAESTRO/TOTAL/EASY; ediciones (Van Gogh, FullBlack, Infinity G1, NEO…) en la descripción. Tarjas de empotre con opciones Perforaciones / Escurridor / Versión (C/R-C/C). Pack Duetto y Tekaway = filtro Paquetes con el mínimo de compra en la descripción. Garantía 1 año en todo. Compra en línea. |
| THE GALLEY | IESA/LAVISH | GALLE | 153 | 0% | `/marcas/the-galley` | completo | Sin descuento, solo cotizar (Carla, 2026-11-11); 92 piezas de la lista 2025-26 en Shopify |
| THERMADOR | ARTEXA | THERM | 243 | 10% | `/marcas/thermador` | completo |  |
| THOR | ARTEXA | THOR | 34 | 10% | `/marcas/thor` | completo |  |
| VIKING (todas las series) | MIDDLEBY | VIKIN | 3401 | 5% | `/marcas/viking` | completo | Revisar Serie 3/6/Tuscany (condición distinta) |
| WHIRLPOOL | WHIRLPOOL | WHIRL | 282 | 30% | `/marcas/whirlpool` | completo | Validar margen con lista PPS (nota 4 de la política) |
| WOLF | IESA/LAVISH | WOLF | 665 | 10% | `/marcas/wolf` | completo | Condición distinta para fuera de línea vs. de línea |

## SOLO PDF — 30 marcas

| Marca | Proveedor | Línea SAE | Productos tras carga | Descuento Shopify (PLATA) | Página | Arte | Nota |
|---|---|---|---:|---:|---|---|---|
| AXCENT | ITALY TOP | AXCEN | 101 | 15% | `/marcas/axcent` | completo | Solo línea de cocina · **Pasa a SOLO PDF (Carla, 2026-11-24)**: se publica el catálogo + lista de cocina 2025 (`/listas-de-precios/axcent-cocina.pdf`), no se sube a tienda |
| FABER | LECROM | FABER | 12 | 5% | `/marcas/faber` | completo | **Pasa a SOLO PDF (Carla, 2026-11-19)**: de LECROM solo Coyote, Dawn y Summit van a tienda |
| FRANKE | LECROM | FRANK | 28 | 10% | `/marcas/franke` | completo | Se compra por Lecrom (no IESA) · **Pasa a SOLO PDF (Carla, 2026-11-19)**: de LECROM solo Coyote, Dawn y Summit van a tienda |
| NANTUCKET | LECROM | NANTU | 20 | 10% | `/marcas/nantucket` | completo | **Pasa a SOLO PDF (Carla, 2026-11-19)**: de LECROM solo Coyote, Dawn y Summit van a tienda |
| SEDONA | MIDDLEBY | SEDON | 55 | 5% | `/marcas/sedona-by-lynx` | completo | **Pasa a SOLO PDF (Carla, 2026-11-17)**: de MIDDLEBY solo Viking y Lynx van a tienda |
| TRADEWIND | MIDDLEBY | TRADE | 154 | 5% | `/marcas/tradewind` | completo | **Pasa a SOLO PDF (Carla, 2026-11-17)**: de MIDDLEBY solo Viking y Lynx van a tienda |
| BRIZO | ARTEXA | BRIZO | 806 | 10% | `/marcas/brizo` | completo | Solo línea de cocina · **Pasa a SOLO PDF (Carla, 2026-11-10)** |
| DELTA | ARTEXA | DELTA | 2791 | 10% | `/marcas/delta` | completo | Solo línea de cocina · **Pasa a SOLO PDF (Carla, 2026-11-10)** |
| GESSI | ARTEXA | GESSI | 213 | 10% | `/marcas/gessi` | completo | **Pasa a SOLO PDF (Carla, 2026-11-10)** |
| DEXA | IESA/LAVISH | DEXA | 112 | 10% | `/marcas/dexa` | completo | **Pasa a SOLO PDF (Carla, 2026-11-11)** · su catálogo PDF ya estaba publicado |
| PEERLESS | ARTEXA | PEERL | 140 | **PENDIENTE** | `/marcas/peerless` | completo | No está en la política de descuentos · **Pasa a SOLO PDF (Carla, 2026-11-10)** |
| CATALANO | GRUPO 90 | CATAL | 14 | 10% | `/marcas/catalano` | completo | Baños. Estaba en *Eliminadas*; vuelve como SOLO PDF (Carla, 2026-09-22) · PDF pendiente (Carla, 2026-10-22) |
| CLEARLIGHT | ARTEXA | — | — | **PENDIENTE** | `/marcas/clearlight` | completo | Saunas de Artexa; no venía en el Excel (Carla, 2026-09-21) |
| HERGOM | BLOCK | HERGO | 0 | — | `/marcas/hergom` | completo |  |
| IDRAIN / IDRAIN PROYECTOS | GRUPO 90 | IDRAI | 86 | 10% | `/marcas/i-drain` | completo | iDrain Proyectos: el descuento PLATA no aplica · PDF pendiente (Carla, 2026-10-22) |
| JACUZZI | ARTEXA | — | — | **PENDIENTE** | `/marcas/jacuzzi` | completo | Saunas de Artexa; no venía en el Excel (Carla, 2026-09-21) |
| JOSPER | MIDDLEBY | JOSPE | 0 | — | `/marcas/josper` | completo |  |
| KALDEWEI | GRUPO 90 | — | 0 | 10% | `/marcas/kaldewei` | completo | Baños. Estaba en *Eliminadas*; vuelve como SOLO PDF (Carla, 2026-09-22) · PDF pendiente (Carla, 2026-10-22) |
| KALT | LECROM | KALT | 15 | — | `/marcas/kalt` | completo | Confirmado SOLO PDF (Carla, 2026-11-19) |
| KAMADO JOE | MIDDLEBY | KAMAD | 43 | — | `/marcas/kamado-joe` | completo |  |
| MASTERBUILT | MIDDLEBY | MASTB | 8 | — | `/marcas/masterbuilt` | completo |  |
| MR STEAM | GRUPO 90 | MRSTE | 28 | 10% | `/marcas/mr-steam` | completo |  |
| NOBILI | GRUPO 90 | NOBIL | 191 | 10% | `/marcas/nobili` | completo |  |
| ONIX | — | — | — | **PENDIENTE** | `/marcas/onix` | completo | Mosaico veneciano, residencial; no venía en el Excel, se queda (Carla, 2026-09-21) |
| LAMINAM | IS&Q | — | — | — (solo PDF) | `/marcas/laminam` | completo | Recubrimientos y Superficies (piedras sinterizadas, muros, pisos), premium. **Alta como SOLO PDF (Carla, 2026-12-01)**: lista de precios público jul 2026 (`/listas-de-precios/laminam.pdf`, sin los datos de IS&Q) y botón "Sitio oficial" a laminam.com. Sin descuento Shopify: no se sube a tienda |
| SAUNA ESTILO | GRUPO 90 | — | — | 10% | `/marcas/sauna-estilo` | completo | Vapor y Sauna. Alta como SOLO PDF (Carla, 2026-09-22) · PDF pendiente (Carla, 2026-10-22) |
| TREESSE | GRUPO 90 | — | — | 10% | `/marcas/treesse` | completo | Baños y saunas. Alta como SOLO PDF (Carla, 2026-09-22) · PDF pendiente (Carla, 2026-10-22) |
| VALSIR | GRUPO 90 | — | 0 | 10% | `/marcas/valsir` | completo | PDF pendiente (Carla, 2026-10-22) |
| VASS | VASS | VASS | 3 | — | `/marcas/vass` | completo | Chimeneas, residencial (Carla, 2026-09-21) |
| WPPO | MARESA | WPPO | 6 | — | `/marcas/wppo` | completo |  |

## ELIMINADAS — 26 marcas

| Marca | Proveedor | Línea SAE | Productos hoy | Nota |
|---|---|---|---:|---|
| AMBIANCE | STUDIO & DISEÑO | AMBIA | 39 |  |
| AMERICAN STANDARD | STUDIO & DISEÑO | AMSTA | 256 | Tenía página; se quitó de todo el sitio el 2026-09-21 |
| ARTEXA BATH | ARTEXA | — | — | Tenía página; se quitó de todo el sitio el 2026-09-22 (Carla) |
| ASKO | IESA/LAVISH | ASKO | 355 | Tenía página (SHOPIFY, 10%, *Solo cotizar*) y lista de precios; se quitó de todo el sitio el 2026-10-22 (Carla). `/marcas/asko`, `/listas-de-precios/asko.pdf` y su URL de OXATIS redirigen (301) a `/productos/cocina-y-bar/lavavajillas` |
| AXOR | GRUPO 90 | AXOR | 1403 | Tenía página; se quitó de todo el sitio el 2026-09-22 (Carla) |
| DUPLASH | GRUPO 90 | — | 0 |  |
| ELKAY | ARTEXA | ELKAY | 4 | Tenía página (SHOPIFY, 10%); se quitó de todo el sitio el 2026-10-06 (Carla): no se publicará. `/marcas/elkay` redirige (301) a `/productos/cocina-y-bar/tarjas-y-griferia` |
| FIRPLAK | ENVITEB | — | 0 | Tenía página (SOLO PDF, sin lista); se quitó de todo el sitio el 2026-10-22 (Carla). `/marcas/firplak` → `/productos/banos` (301). Su lista vieja de OXATIS responde 410; sus clics, para reactivarla, en `PLAN-REDIRECTS-MIGRACION.md` §10 |
| FONTANA | LECROM | FONTA | 29 | Tenía página (SOLO PDF, sin lista); se quitó de todo el sitio el 2026-10-22 (Carla). `/marcas/fontana` → `/productos/exterior` (301) |
| FORTUM | — | — | — | No venía en el Excel; se retiró su lista de precios el 2026-09-21 (la URL vieja redirige a Baños) |
| FOSTER | LECROM | FOSTE | 9 | Tenía página (SOLO PDF, sin lista); se quitó de todo el sitio el 2026-10-22 (Carla). `/marcas/foster` → `/productos/cocina-y-bar` (301) |
| HANSGROHE | GRUPO 90 | HANSG, HAGNA | 335 | Tenía página; se quitó de todo el sitio el 2026-09-21 |
| HERGOM DISEÑO | BLOCK | HERGO | 0 | Es la misma marca que Hergom; se quitó de todo el sitio el 2026-09-22 (Carla) |
| INDA | GRUPO 90 | — | 0 |  |
| KEUCO | GRUPO 90 | KEUCO | 30 | Tenía página; se quitó de todo el sitio el 2026-09-21 |
| KINDRED | LECROM | — | 0 |  |
| LA CORNUE | MIDDLEBY | LACOR | 2 | Tenía página (SOLO PDF, sin lista); se quitó de todo el sitio el 2026-10-08 (Carla). `/marcas/la-cornue` redirige (301) a `/productos/cocina-y-bar/coccion` |
| LAUFEN | GRUPO 90 | — | 0 |  |
| MOEN | STUDIO & DISEÑO | MOEN | 357 | Tenía página; se quitó de todo el sitio el 2026-09-21 |
| PIZARRO | PIZARRO | PIZAR | 129 | Tenía página; se quitó de todo el sitio el 2026-09-22 (Carla) |
| POLETTI | LECROM | POLET | 28 | Tenía página (SOLO PDF, sin lista); se quitó de todo el sitio el 2026-10-22 (Carla). `/marcas/poletti-sinks` → `/productos/cocina-y-bar/tarjas-y-griferia` (301) |
| SAPPHIRE | LECROM | SAPPH | 19 | Tenía página (SOLO PDF, sin lista); se quitó de todo el sitio el 2026-10-22 (Carla). `/marcas/sapphire` → `/productos/cocina-y-bar` (301) |
| SAUNAS | GRUPO 90 | — | 0 | Fila genérica del Excel; las saunas de Grupo 90 se presentan por marca: Mr. Steam, Sauna Estilo y Treesse (2026-09-22) |
| STEAMIST | — | — | — | No venía en el Excel; se retiró su lista de precios el 2026-09-21 (la URL vieja redirige a Vapor y Sauna) |
| TRES | GRUPO 90 | — | 0 | Tenía página; se quitó de todo el sitio el 2026-09-22 (Carla) |
| U-LINE | MIDDLEBY | ULINE | 293 | Tenía página (SHOPIFY, 5%, *Solo cotizar*) y lista de precios; se quitó de todo el sitio el 2026-10-08 (Carla). `/marcas/u-line` y `/listas-de-precios/u-line.pdf` redirigen (301) a `/productos/cocina-y-bar/refrigeracion` |
