# Patrón "Próximamente" (secciones en construcción)

Diseño aprobado por Carla (2026-11-30) para anunciar secciones que todavía no están
listas: el contenido se ve **desenfocado e inerte** y encima va una **tarjeta blanca
con filete dorado** (ícono, eyebrow "Próximamente", título en Newsreader con un acento
en itálica y un botón a WhatsApp). La tarjeta acompaña el scroll con un deslizamiento
lento mientras el usuario recorre la zona.

Nació en `/herramientas` (secciones 02–04, ya publicadas). Ahora es global:

- **Estilos:** `styles/theme.css` y `preview/theme.css` → bloque "Próximamente (patrón
  reutilizable)" (`.soon-zone`, `.sec.is-soon`, `.soon-veil`, `.soon-card`, `.soon-ic`,
  `.soon-tag`).
- **Movimiento:** `public/v2.js` (y `preview/v2.js`) → guard `__soonBound`. Sin JS o con
  movimiento reducido, la tarjeta queda fija al centro de la pantalla (sticky). En
  celular cada sección borrosa se recorta a una pantalla.

## Plantilla

Envuelve las secciones en construcción en una sola `.soon-zone` (un solo anuncio para
todas) y pon la tarjeta al final de la zona:

```html
<!-- Secciones en construcción: un solo anuncio que acompaña el scroll -->
<div class="soon-zone">

<section class="sec is-soon" id="seccion-a"><div class="container" inert>
  … contenido de la sección (se ve borroso) …
</div></section>

<section class="sec is-soon on-greige" id="seccion-b"><div class="container" inert>
  … contenido …
</div></section>

<div class="soon-veil" role="note"><div class="soon-card">
  <img class="soon-ic" src="assets/badge-herramientas.webp" alt="" width="64" height="64" loading="lazy" decoding="async">
  <div class="eyebrow">Próximamente</div>
  <h2>Estamos preparando <i>lo mejor</i> para ti.</h2>
  <a class="btn btn-primary" href="https://api.whatsapp.com/send/?phone=524461446318&text=…" target="_blank" rel="noopener"
     data-track="whatsapp_click" data-label="wa_<pagina>_proximamente">Mientras tanto,<br>habla con un especialista</a>
</div></div>
</div>
```

- **Ícono:** `assets/badge-herramientas.webp` (llave y desarmador en oro). Para otra
  página puede ir otro ícono de línea dorado de 64 px.
- **Índice o menú:** junto al nombre de la sección puede ir `<span class="soon-tag">Próximamente</span>`
  (etiqueta chica en oro).
- **`data-label`** del botón: uno por página para medir de dónde vienen los WhatsApp.

## Publicar una sección

Basta con: quitar la clase `is-soon` de la sección, el `inert` de su `.container`,
y —cuando ya no quede ninguna en construcción— el envoltorio `.soon-zone` y su
`.soon-veil`. Quitar también los `soon-tag` del índice.
