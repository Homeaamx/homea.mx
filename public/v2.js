/* HOMEA preview · v2 — interacciones contenidas.
   Nav scroll · hero rotativo · reveals on-scroll · tabs · marquesina · reseñas.

   Reestructurado para navegación SPA (sin recargar):
   - bindChrome(): liga el cromo (nav + footer): scroll de nav, tipo de cambio,
     mega-menú y menú móvil. Se ejecuta al cargar Y tras cada navegación, porque
     React puede reemplazar el DOM inyectado del nav al re-renderizar el layout
     (y con él mueren los listeners). Guard por NODO: si el nav es el mismo, no
     hace nada; si cambió, aborta el contexto anterior y re-liga el DOM nuevo.
   - bindPage(): se ejecuta en CADA render de <main>. Liga las interacciones del
     contenido de página (hero, reveals, tabs, parallax, marquesina, reseñas). Cada
     llamada aborta la anterior (AbortController) para que los listeners de scroll,
     los rAF y los setInterval NO se acumulen entre navegaciones.
   El interceptor de enlaces (components/PreviewRouter) llama a window.__homeaInitPage
   después de cada navegación cliente. */
/* Búsqueda tolerante de las páginas en HTML (Marcas, Garantías, Preguntas y el
   filtro "Busca por marca"). Misma idea que lib/tolerancia.ts (Carla, 2026-12-31).
   homeaFiltrar("subzero", ["Sub-Zero", "Wolf"]) → [true, false]. Primero lo que
   contiene lo escrito; si nada, junto o separado; si nada, con errores de dedo. */
(function () {
  "use strict";
  function norm(t) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  function palabras(t) { return norm(t).split(/[^a-z0-9]+/).filter(Boolean); }
  function sonido(c) {
    return c.replace(/ph/g, "f").replace(/h/g, "").replace(/ck|qu|[kq]/g, "c").replace(/z/g, "s")
      .replace(/v/g, "b").replace(/ll|j/g, "y").replace(/(.)\1+/g, "$1");
  }
  function distancia(a, b) {
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (j = 0; j <= b.length; j++) { d[0][j] = j; }
    for (i = 1; i <= a.length; i++) {
      for (j = 1; j <= b.length; j++) {
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) { d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); }
      }
    }
    return d[a.length][b.length];
  }
  /* Palabras del texto, solas y pegadas con las dos siguientes. */
  function tramos(ws) {
    var out = {};
    ws.forEach(function (w, i) {
      out[w] = 1;
      if (ws[i + 1]) { out[w + ws[i + 1]] = 1; }
      if (ws[i + 2]) { out[w + ws[i + 1] + ws[i + 2]] = 1; }
    });
    return Object.keys(out);
  }
  function parecido(t, w) {
    if (w.indexOf(t) === 0) { return true; }
    if (t.length < 4 || /\d/.test(t)) { return false; }
    var tope = t.length >= 9 ? 2 : 1;
    var a = sonido(t), b = sonido(w);
    if (a === b) { return true; }
    for (var n = -1; n <= 1; n++) {
      var ini = w.slice(0, t.length + n);
      if (ini.length < 4 || (t.length < 5 && ini !== w)) { continue; }
      if (distancia(t, ini) <= tope) { return true; }
    }
    return t.length >= 5 && distancia(a, b.slice(0, a.length)) <= tope;
  }
  window.homeaFiltrar = function (consulta, textos) {
    var q = norm(consulta).trim();
    if (!q) { return textos.map(function () { return true; }); }
    var hay = function (r) { return r.indexOf(true) >= 0; };
    var r = textos.map(function (t) { return norm(t).indexOf(q) >= 0; });
    if (hay(r)) { return r; }
    var pal = palabras(q), junto = pal.join("");
    if (!pal.length) { return r; }
    var listas = textos.map(function (t) { return tramos(palabras(t)); });
    r = listas.map(function (ws) {
      return ws.some(function (w) { return w.indexOf(junto) === 0; }) ||
        pal.every(function (p) { return ws.some(function (w) { return w.indexOf(p) === 0; }); });
    });
    if (hay(r)) { return r; }
    return listas.map(function (ws) {
      return ws.some(function (w) { return parecido(junto, w); }) ||
        pal.every(function (p) { return ws.some(function (w) { return parecido(p, w); }); });
    });
  };
})();

(function () {
  "use strict";

  /* Contexto de ciclo de vida de la fase de página: listeners/loops auto-cancelables. */
  function makePageCtx() {
    var ac = new AbortController();
    return {
      signal: ac.signal,
      abort: function () { try { ac.abort(); } catch (e) {} },
      on: function (t, ev, fn, opts) {
        opts = Object.assign({}, opts, { signal: ac.signal });
        t.addEventListener(ev, fn, opts);
      },
      onAbort: function (fn) { ac.signal.addEventListener("abort", fn); }
    };
  }

  /* =====================================================================
     FASE CROMO — al cargar y tras cada navegación (guard por nodo del nav).
     ===================================================================== */
  function bindChrome() {
    var navEl = document.querySelector(".site-nav");
    if (navEl && navEl === window.__homeaChromeNav) { return; }
    if (window.__homeaChrome) { window.__homeaChrome.abort(); }
    var ctx = makePageCtx();
    window.__homeaChrome = ctx;
    window.__homeaChromeNav = navEl;
    var on = ctx.on;

    /* ---------- Nav: claro → oscuro al hacer scroll ---------- */
    var nav = navEl;
    if (nav) {
      /* .is-compact: la fila del logo ya salió de pantalla (el nav es sticky con
         top negativo) → el nav vuelve a su acomodo original con el logo a la
         izquierda (theme.css, "Header 2026-10-08 (2)"). */
      var filaLogo = nav.querySelector(".nav-brandrow");
      var onScroll = function () {
        nav.classList.toggle("scrolled", window.scrollY > 24);
        var compacto = !filaLogo || !filaLogo.offsetHeight || filaLogo.getBoundingClientRect().bottom <= 1;
        nav.classList.toggle("is-compact", compacto);
      };
      onScroll();
      on(window, "scroll", onScroll, { passive: true });
    }

    /* ---------- Flecha "volver arriba": flota sobre el WhatsApp ----------
       Vive al final del footer (preview/home.html); aparece tras bajar una
       pantalla y se oculta arriba, donde no hace falta. Cambia de tono según
       el fondo que tenga detrás (.sobre-oscuro, theme.css). */
    var arriba = document.querySelector(".back-to-top");
    if (arriba) {
      /* ¿Qué hay detrás de la flecha? El primer elemento bajo su centro con
         fondo propio decide: foto o color con luminancia baja = oscuro. */
      var fondoOscuro = function () {
        var r = arriba.getBoundingClientRect();
        var els = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        for (var i = 0; i < els.length; i++) {
          var el = els[i];
          if (el === arriba || arriba.contains(el) || (el.closest && el.closest(".wa-float"))) continue;
          if (/^(IMG|VIDEO|PICTURE|CANVAS)$/.test(el.tagName)) return true;
          var cs = getComputedStyle(el);
          var m = cs.backgroundColor.match(/[\d.]+/g);
          if (m && (m.length < 4 || +m[3] > 0.5)) return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2] < 128;
          if (cs.backgroundImage && cs.backgroundImage !== "none" && !/gradient/.test(cs.backgroundImage)) return true;
        }
        return false;
      };
      var pendiente = false;
      var onScrollArriba = function () {
        arriba.classList.toggle("is-visible", window.scrollY > window.innerHeight * 0.8);
        if (pendiente) return;
        pendiente = true;
        requestAnimationFrame(function () {
          pendiente = false;
          arriba.classList.toggle("sobre-oscuro", fondoOscuro());
        });
      };
      onScrollArriba();
      on(window, "scroll", onScrollArriba, { passive: true });
      on(window, "resize", onScrollArriba, { passive: true });
    }

    /* ---------- Barra superior: desplegable "Contáctanos" ----------
       En escritorio abre con el cursor (CSS :hover). Aquí el clic/tap lo fija
       abierto (.is-open) para pantallas táctiles; se cierra fuera o con Esc. */
    var contacto = document.querySelector(".ubar .u-contact");
    var contactoBtn = contacto && contacto.querySelector(".u-contact-btn");
    if (contacto && contactoBtn) {
      var fijar = function (abierto) {
        contacto.classList.toggle("is-open", abierto);
        contactoBtn.setAttribute("aria-expanded", abierto ? "true" : "false");
      };
      on(contactoBtn, "click", function (ev) {
        ev.preventDefault();
        fijar(!contacto.classList.contains("is-open"));
      });
      on(document, "click", function (ev) {
        if (!contacto.contains(ev.target)) { fijar(false); }
      });
      on(document, "keydown", function (ev) {
        if (ev.key === "Escape" && contacto.classList.contains("is-open")) { fijar(false); contactoBtn.focus(); }
      });
    }

    /* ---------- Tipo de cambio del día (slot de temporada del ubar) ----------
       El valor lo resuelve el SERVIDOR una vez al día (lib/tipoCambio.ts, tipo
       de cambio del DOF) y llega ya renderizado con data-fx-servidor.
       Aquí NO vive ningún token: el que había antes en este archivo se servía a
       todo visitante. Este bloque solo cubre el preview standalone, que se abre
       sin Next.js, y para eso basta una API pública sin credenciales. */
    var fxEl = document.getElementById("u-fx");
    if (fxEl && !fxEl.hasAttribute("data-fx-servidor")) {
      var fxNum = fxEl.querySelector("strong");
      var setFx = function (rate) {
        var n = parseFloat(rate);
        if (fxNum && n) { fxNum.textContent = n.toFixed(2); window.__homeaFxRate = n; }
      };
      if (window.__homeaFxRate) {
        /* Ya se obtuvo en esta sesión: re-aplicar al nav nuevo sin refetch. */
        setFx(window.__homeaFxRate);
      } else {
        fetch("https://open.er-api.com/v6/latest/USD")
          .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
          .then(function (d) {
            if (d && d.rates && d.rates.MXN) { setFx(d.rates.MXN); }
            else { return Promise.reject(); }
          })
          .catch(function () {
            return fetch("https://api.frankfurter.app/latest?from=USD&to=MXN")
              .then(function (r) { return r.json(); })
              .then(function (d) { if (d && d.rates && d.rates.MXN) { setFx(d.rates.MXN); } });
          })
          .catch(function () { /* offline: se conserva el valor estático de respaldo */ });
      }
    }

    /* ---- Mega-menú maestro-detalle: cambiar panel al pasar el cursor ---- */
    var mega = document.querySelector("[data-mega]");
    if (mega) {
      var cats = mega.querySelectorAll(".mega-cat");
      var panes = mega.querySelectorAll(".mega-pane");
      var featEl = mega.querySelector(".mega-feature");
      var featImg = mega.querySelector("[data-mega-img]");
      var featLab = mega.querySelector("[data-mega-label]");
      var activate = function (key, img, label, pos) {
        cats.forEach(function (c) { c.classList.toggle("is-active", c.dataset.pane === key); });
        panes.forEach(function (p) { p.classList.toggle("is-active", p.dataset.pane === key); });
        var ap = mega.querySelector('.mega-pane[data-pane="' + key + '"]');
        if (ap) {
          var subs = ap.querySelector(".mega-subcols");
          var cols = 1;
          if (subs) {
            var COLW = 190, GAP = 26;
            var n = ap.querySelectorAll(".mega-subcol").length;
            /* Columnas armadas a mano (.mega-col: Cocina y Bar, Exterior) mandan sobre el conteo. */
            var nCols = +subs.getAttribute("data-cols") || subs.querySelectorAll(":scope > .mega-col").length;
            cols = nCols || Math.min(3, Math.max(1, n));
            subs.style.columnCount = cols;
            /* Exterior (.is-grid2) se ajusta al ancho del detalle: la foto queda del
               mismo tamaño que en las demás macros (Carla, 2026-10-12). */
            subs.style.width = subs.classList.contains("is-grid2") ? "100%" : (cols * COLW + (cols - 1) * GAP) + "px";
          }
          /* Foto de tamaño ESTABLE entre categorías: solo Cocina y Bar (.is-fixed)
             ensancha el detalle y la foto se queda con lo que sobra; si no, el
             texto se cortaba (Carla, 2026-10-12). */
          var grid2 = !!(subs && subs.classList.contains("is-grid2"));
          mega.classList.toggle("detail-wide", !!(subs && (subs.classList.contains("is-fixed") || (cols >= 3 && !grid2))));
        }
        if (featImg && img) { featImg.src = img; featImg.style.objectPosition = pos || "50% 50%"; }
        if (featLab && label) { featLab.innerHTML = label; }
        if (featEl) { featEl.classList.add("is-on"); }
        mega.classList.add("cat-active");
      };
      cats.forEach(function (c) {
        var go = function () {
          activate(c.dataset.pane, c.dataset.img, c.dataset.label, c.dataset.pos);
          if (featEl && c.dataset.href) { featEl.setAttribute("href", c.dataset.href); }
        };
        on(c, "mouseenter", go);
        on(c, "focus", go);
        /* La navegación vive en la macrocategoría: clic en el riel → su página. */
        if (c.dataset.href) {
          c.style.cursor = "pointer";
          on(c, "click", function () { window.location.href = c.dataset.href; });
        }
      });
      var reset = function () {
        cats.forEach(function (c) { c.classList.remove("is-active"); });
        panes.forEach(function (p) { p.classList.remove("is-active"); });
        if (featEl) { featEl.classList.remove("is-on"); }
        mega.classList.remove("cat-active");
      };
      var wrap = mega.closest(".has-mega");
      if (wrap) { on(wrap, "mouseleave", reset); }
    }

    /* ---- Apertura/cierre de los mega-menús: un solo panel a la vez ----
       El panel se muestra por clase (.is-open) en vez de :hover. Delegación en la
       barra: en CADA movimiento se recalcula sobre qué .has-mega está el cursor
       (título o su panel) y se abre solo ese; el resto se cierra al instante. Así
       nunca queda "pegado" el panel anterior al cambiar de título (p. ej. de
       Marcas a Productos). Al salir de la barra se cierra tras una breve gracia. */
    var siteNav = navEl;
    var megaWraps = document.querySelectorAll(".has-mega");
    if (siteNav && megaWraps.length) {
      var closeTimer = null;
      ctx.onAbort(function () { if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; } });
      var closeAllMega = function () {
        if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
        megaWraps.forEach(function (w) { w.classList.remove("is-open"); });
      };
      var openMega = function (w) {
        if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
        megaWraps.forEach(function (o) { o.classList.toggle("is-open", o === w); });
      };
      var closeSoon = function () {
        if (closeTimer) { clearTimeout(closeTimer); }
        closeTimer = setTimeout(closeAllMega, 140);
      };
      /* Tras hacer clic en un título CON panel (Marcas, Productos) el cursor se
         queda quieto encima. El re-render de la SPA cambia el DOM bajo el cursor y
         el navegador emite un `mouseover` nuevo — sin que nadie haya movido el
         ratón — así que el panel se volvía a abrir solo y parecía que el clic no
         lo cerraba. Se bloquea la reapertura hasta que el puntero se mueva DE
         VERDAD: los `mouseover` sintéticos del re-render no generan `pointermove`.
         El umbral de 6px tolera el micro-temblor de la mano al hacer clic. */
      var reaperturaBloqueada = false;
      var clicX = 0, clicY = 0;
      on(document, "pointermove", function (e) {
        if (reaperturaBloqueada &&
            (Math.abs(e.clientX - clicX) > 6 || Math.abs(e.clientY - clicY) > 6)) {
          reaperturaBloqueada = false;
        }
      }, { passive: true });
      on(siteNav, "mouseover", function (e) {
        var w = e.target.closest(".has-mega");
        if (w) { if (!reaperturaBloqueada) { openMega(w); } }
        /* Sobre un elemento interactivo de la barra que NO es mega → cerrar.
           El espacio vacío entre enlaces no dispara nada (evita parpadeo al cruzar). */
        else if (e.target.closest("a, button, .btn, .nav-search")) { closeAllMega(); }
      });
      on(siteNav, "mouseleave", closeSoon);
      /* Al pulsar cualquier enlace de la barra (incluido el título con panel o un
         item del panel) el mega se cierra al instante para dejar ver la página.
         Con clic de ratón (e.detail > 0) se quita el foco del enlace para que no
         quede el recuadro de foco ni un panel "pegado"; el foco de teclado (Enter,
         e.detail === 0) se respeta para no romper la navegación accesible. */
      on(siteNav, "click", function (e) {
        var hit = e.target.closest("a, button");
        if (!hit) { return; }
        closeAllMega();
        /* Solo con ratón (detail > 0): con teclado el cursor no está encima de
           nada, no hay reapertura que bloquear y hacerlo estorbaría al hover. */
        if (e.detail > 0) {
          reaperturaBloqueada = true; clicX = e.clientX; clicY = e.clientY;
          if (hit.blur) { hit.blur(); }
        }
      });
      on(document, "keydown", function (e) { if (e.key === "Escape") { closeAllMega(); } });
    }

    /* ---------- Menú móvil y tablet: cajón de navegación ----------
       El mega-menú de escritorio se oculta a ≤1080px, así que "Productos"
       quedaba muerto y el catálogo era inalcanzable desde la barra. Aquí se
       construye un cajón de dos niveles LEYENDO el propio mega-menú (riel de
       macrocategorías + panes de subcategorías): no hay una segunda lista de
       enlaces que mantener sincronizada, y en Next los href ya vienen
       reescritos a las rutas reales.
         nivel 0 — las 10 macrocategorías + las secciones del sitio,
         nivel 1 — subcategorías y tipos de la categoría elegida.
       Se arma la primera vez que se abre (así el flotante de WhatsApp y el
       pie ya existen para copiar sus enlaces) y se destruye con el contexto
       del cromo, para que un re-render de la SPA no deje dos cajones. */
    var toggle = navEl && navEl.querySelector(".nav-toggle");
    if (navEl && toggle) {
      var mqCajon = window.matchMedia("(max-width: 1080px)");
      var cajon = null;
      var pila = [];
      var CHEV = '<span class="mnav-chev"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></span>';

      var nuevoPanel = function (id) {
        var p = document.createElement("div");
        p.className = "mnav-panel";
        p.setAttribute("data-panel", id);
        return p;
      };
      var enlace = function (href, texto, clase) {
        var a = document.createElement("a");
        a.className = clase || "mnav-item";
        a.setAttribute("href", href);
        a.textContent = texto;
        return a;
      };
      /* Fila de texto que abre otro panel (p. ej. "Productos"). */
      var rama = function (texto, panelId) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "mnav-item";
        b.setAttribute("data-abre", panelId);
        var s = document.createElement("span");
        s.textContent = texto;
        b.appendChild(s);
        b.insertAdjacentHTML("beforeend", CHEV);
        return b;
      };
      var volver = function () {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "mnav-back";
        b.setAttribute("data-vuelve", "1");
        b.innerHTML = CHEV + "<span>Volver</span>";
        return b;
      };
      var titulo = function (texto) {
        var h = document.createElement("div");
        h.className = "mnav-title";
        h.textContent = texto;
        return h;
      };
      /* Tile del mosaico: foto de la macrocategoría + rótulo al pie. */
      var tile = function (texto, img, destino) {
        var el = destino.href ? document.createElement("a") : document.createElement("button");
        if (destino.href) { el.setAttribute("href", destino.href); }
        else { el.type = "button"; el.setAttribute("data-abre", destino.abre); }
        el.className = "mnav-tile";
        if (img) {
          /* La foto se pide al ENTRAR al panel, no al armarlo: con `src` puesto,
             el navegador las descargaba todas al abrir el cajón aunque el mosaico
             viviera un nivel más adentro (el panel está fuera de pantalla por
             transform, y eso no cuenta como diferido). Ver avanzar(). */
          var im = document.createElement("img");
          im.setAttribute("data-src", img);
          im.alt = ""; im.width = 660; im.height = 300;
          im.loading = "lazy"; im.decoding = "async";
          el.appendChild(im);
        }
        var s = document.createElement("span");
        s.className = "mnav-tile-lbl";
        s.textContent = texto;
        el.appendChild(s);
        el.insertAdjacentHTML("beforeend", CHEV);
        return el;
      };
      var etiqueta = function (el) {
        return (el.getAttribute("data-label") || el.textContent || "").trim();
      };

      /* Nivel 1: una macrocategoría, clonada del pane del mega-menú. */
      var panelCategoria = function (cat, pane, id) {
        var p = nuevoPanel(id);
        var nombre = etiqueta(cat);
        p.appendChild(volver());
        p.appendChild(titulo(nombre));
        var href = cat.getAttribute("data-href");
        if (href) { p.appendChild(enlace(href, "Ver todo " + nombre, "mnav-all")); }
        pane.querySelectorAll(".mega-subcol").forEach(function (col) {
          var tit = col.querySelector("h5 a");
          if (tit) { p.appendChild(enlace(tit.getAttribute("href"), tit.textContent.trim(), "mnav-sub")); }
          var tipos = col.querySelectorAll(":scope > a");
          if (!tipos.length) { return; }
          var caja = document.createElement("div");
          caja.className = "mnav-types";
          tipos.forEach(function (t) {
            caja.appendChild(enlace(t.getAttribute("href"), t.textContent.trim(), "mnav-type"));
          });
          p.appendChild(caja);
        });
        return p;
      };

      var construir = function () {
        var raiz = document.createElement("div");
        raiz.className = "mnav";
        raiz.hidden = true;
        raiz.innerHTML = '<div class="mnav-sheet" role="dialog" aria-modal="true" aria-label="Menú">' +
                         '<div class="mnav-panels"></div></div>';
        var panels = raiz.querySelector(".mnav-panels");
        var root = nuevoPanel("root");
        root.classList.add("is-current");
        panels.appendChild(root);

        /* Tres niveles (decisión de Carla, 2026-09-10):
             0 · la barra en lista de texto, con "Productos" a la cabeza,
             1 · el mosaico de fotos de las 10 macrocategorías,
             2 · las subcategorías y tipos de una macro, otra vez en lista.
           El mosaico vive un toque más adentro, así que sus fotos ni se piden
           hasta que alguien entra a Productos. */
        var cats = navEl.querySelectorAll(".mega-rail .mega-cat");
        var barra = navEl.querySelector(".nav-links");
        if (barra) {
          [].forEach.call(barra.children, function (el) {
            /* El título con riel de macrocategorías (Productos) abre el mosaico. */
            if (cats.length && el.querySelector(".mega-rail")) {
              var rotuloProd = el.querySelector(":scope > span") || el.querySelector(":scope > a");
              root.appendChild(rama(rotuloProd ? rotuloProd.textContent.trim() : "Productos", "productos"));
              return;
            }
            var a = el.tagName === "A" ? el : el.querySelector(":scope > a");
            if (a) { root.appendChild(enlace(a.getAttribute("href"), a.textContent.trim())); }
          });
        }

        /* Nivel 1 — mosaico del catálogo */
        if (cats.length) {
          var pProd = nuevoPanel("productos");
          pProd.appendChild(volver());
          pProd.appendChild(titulo("Productos"));
          var mosaico = document.createElement("div");
          mosaico.className = "mnav-mosaico";
          cats.forEach(function (c, i) {
            var pane = navEl.querySelector('.mega-pane[data-pane="' + c.getAttribute("data-pane") + '"]');
            var href = c.getAttribute("data-href");
            var img = c.getAttribute("data-menu-img") || c.getAttribute("data-img");
            if (pane && pane.querySelector(".mega-subcol")) {
              var id = "cat-" + i;
              mosaico.appendChild(tile(etiqueta(c), img, { abre: id }));
              panels.appendChild(panelCategoria(c, pane, id));
            } else if (href) {
              mosaico.appendChild(tile(etiqueta(c), img, { href: href }));
            }
          });
          pProd.appendChild(mosaico);
          panels.appendChild(pProd);
        }

        /* Pie: contacto directo (enlaces copiados del pie de página y del flotante) */
        var pie = document.createElement("div");
        pie.className = "mnav-foot";
        var contacto = document.querySelector('.site-footer a[href*="contacto"]');
        if (contacto) {
          pie.appendChild(enlace(contacto.getAttribute("href"), "Contáctanos", "btn btn-primary btn-block"));
        }
        var wa = document.querySelector(".wa-float") || document.querySelector('a[href*="wa.me"]');
        if (wa) {
          pie.appendChild(enlace(wa.getAttribute("href"), "Escríbenos por WhatsApp", "btn btn-ghost btn-block"));
        }
        if (pie.children.length) { root.appendChild(pie); }

        on(raiz, "click", function (e) {
          if (e.target === raiz) { cerrar(); return; } /* velo (tablet) */
          var abre = e.target.closest("[data-abre]");
          if (abre) { avanzar(abre.getAttribute("data-abre")); return; }
          if (e.target.closest("[data-vuelve]")) { retroceder(); return; }
          if (e.target.closest("a")) { cerrar(); }
        });
        return raiz;
      };

      var panelDe = function (id) {
        return cajon.querySelector('.mnav-panel[data-panel="' + id + '"]');
      };
      var avanzar = function (id) {
        var destino = panelDe(id);
        if (!destino) { return; }
        var actual = cajon.querySelector(".mnav-panel.is-current");
        if (actual === destino) { return; }
        if (actual) { actual.classList.remove("is-current"); actual.classList.add("is-past"); }
        destino.classList.remove("is-past");
        destino.classList.add("is-current");
        destino.scrollTop = 0;
        /* Primera visita al panel: se sueltan sus fotos. */
        destino.querySelectorAll("img[data-src]").forEach(function (im) {
          im.src = im.getAttribute("data-src");
          im.removeAttribute("data-src");
        });
        pila.push(id);
      };
      var retroceder = function () {
        pila.pop();
        var actual = cajon.querySelector(".mnav-panel.is-current");
        var destino = panelDe(pila.length ? pila[pila.length - 1] : "root");
        if (actual) { actual.classList.remove("is-current"); }
        if (destino) { destino.classList.remove("is-past"); destino.classList.add("is-current"); }
      };
      var reiniciar = function () {
        pila = [];
        cajon.querySelectorAll(".mnav-panel").forEach(function (p) {
          p.classList.remove("is-current", "is-past");
        });
        var root = panelDe("root");
        if (root) { root.classList.add("is-current"); root.scrollTop = 0; }
      };

      var abrir = function () {
        if (!cajon) { cajon = construir(); document.body.appendChild(cajon); }
        /* La barra es sticky: arriba del todo mide una cosa y con el ubar otra. */
        cajon.style.setProperty("--mnav-top", Math.max(0, Math.round(navEl.getBoundingClientRect().bottom)) + "px");
        cajon.hidden = false;
        void cajon.offsetWidth; /* reflow: la transición necesita un estado previo */
        cajon.classList.add("is-open");
        navEl.classList.add("nav-open");
        toggle.setAttribute("aria-expanded", "true");
        toggle.setAttribute("aria-label", "Cerrar menú");
        document.documentElement.classList.add("mnav-lock");
        /* Teclado y lectores: el foco entra al cajón y vuelve al botón al cerrar. */
        var primero = cajon.querySelector(".mnav-panel.is-current .mnav-tile, .mnav-panel.is-current .mnav-item");
        if (primero) { primero.focus({ preventScroll: true }); }
      };
      var cerrar = function (yaMismo) {
        if (!cajon || !cajon.classList.contains("is-open")) { return; }
        cajon.classList.remove("is-open");
        navEl.classList.remove("nav-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-label", "Abrir menú");
        document.documentElement.classList.remove("mnav-lock");
        if (cajon.contains(document.activeElement)) { toggle.focus({ preventScroll: true }); }
        if (yaMismo === true) { cajon.hidden = true; reiniciar(); return; }
        window.setTimeout(function () {
          if (cajon && !cajon.classList.contains("is-open")) { cajon.hidden = true; reiniciar(); }
        }, 280);
      };

      on(toggle, "click", function () {
        if (cajon && cajon.classList.contains("is-open")) { cerrar(); } else { abrir(); }
      });
      /* Lupa, wishlist, carrito o logo con el menú abierto: el menú se cierra al
         instante, sin animación (Carla, 2026-12-31). También si un buscador toma
         el foco por otra vía. */
      on(document, "click", function (e) {
        var enlaceNav = e.target.closest && e.target.closest(".site-nav a, .site-nav .nav-ic");
        if (enlaceNav) { cerrar(true); }
      });
      on(document, "focusin", function (e) {
        if (e.target.matches && e.target.matches(".bsc-input, .guia-search-input")) { cerrar(true); }
      });
      /* Un título de la barra SIN enlace (<span>) abre el cajón en tablet, que es
         donde vive el catálogo. "Productos" ya es enlace (lleva a Cocina y Bar,
         decisión de Carla 2026-09-21), así que hoy no queda ninguno así. */
      var titulos = navEl.querySelectorAll(".nav-links .has-mega > span");
      titulos.forEach(function (t) {
        on(t, "click", function () { if (mqCajon.matches) { abrir(); } });
      });
      on(document, "keydown", function (e) { if (e.key === "Escape") { cerrar(); } });
      on(window, "resize", function () { if (!mqCajon.matches) { cerrar(); } }, { passive: true });
      ctx.onAbort(function () { if (cajon) { cajon.remove(); cajon = null; } });
    }
  }

  /* =====================================================================
     FASE PÁGINA — en cada render de <main>. Re-ejecutable; aborta la anterior.
     ===================================================================== */
  function bindPage() {
    if (window.__homeaPage) { window.__homeaPage.abort(); }
    var ctx = makePageCtx();
    window.__homeaPage = ctx;
    var on = ctx.on;

    /* ---------- PLP en móvil y tablet: los filtros, tras un "Filtrar" ----------
       Apilada sobre la rejilla, la columna de filtros mide ~2000px: el primer
       producto quedaba a ocho pantallas de scroll. Aquí se envuelve en un
       <details> cerrado y se pliegan los acordeones de dentro. En escritorio,
       donde los filtros tienen columna propia, el aside no se toca.
       Se mueven los MISMOS nodos, así que PlpFiltro y tipos.js los siguen
       encontrando por selector. */
    var aside = document.querySelector(".plp > .filters");
    var mqFiltros = window.matchMedia("(max-width: 1080px)");
    var envolverFiltros = function () {
      if (!aside || aside.querySelector(".filters-sheet") || !mqFiltros.matches) { return; }
      var caja = document.createElement("div");
      caja.className = "filters-sheet-body";
      while (aside.firstChild) { caja.appendChild(aside.firstChild); }
      var det = document.createElement("details");
      det.className = "filters-sheet";
      det.innerHTML = "<summary>Filtrar</summary>";
      det.appendChild(caja);
      aside.appendChild(det);
      caja.querySelectorAll("details[open]").forEach(function (d) { d.open = false; });
      /* Si la ventana crece a escritorio el envoltorio se queda, así que se abre
         para no esconder la columna de filtros. */
      on(window, "resize", function () { if (!mqFiltros.matches) { det.open = true; } }, { passive: true });
    };
    envolverFiltros();
    /* Si se abrió en escritorio y la ventana baja a tablet/móvil, también se
       envuelve: el CSS esconde la columna hasta que exista el "Filtrar". */
    if (aside) { on(window, "resize", envolverFiltros, { passive: true }); }

    /* ---------- Reveals: una vez, al entrar al viewport ---------- */
    if ("IntersectionObserver" in window) {
      var reveal = function (el, obs) { el.classList.add("in"); obs.unobserve(el); };
      var ioEarly = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) { reveal(e.target, ioEarly); } });
      }, { threshold: 0, rootMargin: "0px 0px 20% 0px" });
      document.querySelectorAll(".reveal:not(.cat-grid), .reveal-img").forEach(function (el) { ioEarly.observe(el); });
      var ioInView = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) { reveal(e.target, ioInView); } });
      }, { threshold: 0 });
      document.querySelectorAll(".cat-grid.reveal").forEach(function (el) { ioInView.observe(el); });
      ctx.onAbort(function () { ioEarly.disconnect(); ioInView.disconnect(); });
    } else {
      document.querySelectorAll(".reveal, .reveal-img").forEach(function (el) { el.classList.add("in"); });
    }

    /* ---------- Slider de subcategorías: arrastrar para desplazar (mouse) ----------
       Táctil ya usa el scroll nativo del strip; sólo activamos drag con mouse.
       Si el gesto se movió, se suprime el clic para no navegar al soltar. */
    var scStrip = document.getElementById("subcatStrip");
    if (scStrip) {
      /* Flechas ← → : desplazan el strip ~3 tarjetas con scroll suave nativo
         (sin scroll-snap el glide ya no se cancela). Se deshabilitan al llegar
         al inicio/fin. */
      var scArrows = Array.prototype.slice.call(document.querySelectorAll(".subcat-band [data-scroll]"));
      function scSyncArrows() {
        var max = scStrip.scrollWidth - scStrip.clientWidth;
        var x = scStrip.scrollLeft;
        scArrows.forEach(function (btn) {
          var dir = parseInt(btn.getAttribute("data-scroll"), 10);
          btn.disabled = max <= 1 ? true : (dir < 0 ? x <= 1 : x >= max - 1);
        });
      }
      scArrows.forEach(function (btn) {
        ctx.on(btn, "click", function () {
          var max = scStrip.scrollWidth - scStrip.clientWidth;
          /* ~3 tarjetas; en móvil, lo que cabe a la vista (3 × 201 se saltaba todo). */
          var paso = Math.min(201 * 3, Math.round(scStrip.clientWidth * 0.85));
          var delta = paso * parseInt(btn.getAttribute("data-scroll"), 10);
          scStrip.scrollTo({ left: Math.max(0, Math.min(max, scStrip.scrollLeft + delta)), behavior: "smooth" });
        });
      });
      ctx.on(scStrip, "scroll", scSyncArrows);
      ctx.on(window, "resize", scSyncArrows);
      scSyncArrows();
      var scDown = false, scStartX = 0, scStartLeft = 0, scMoved = 0, scPid = null;
      /* Inercia: al soltar, el strip sigue deslizándose y se detiene suavemente
         donde caiga (sin snap a los bordes de tarjeta). */
      var scVel = 0, scLastX = 0, scLastT = 0, scRaf = null;
      function scStopGlide() { if (scRaf) { cancelAnimationFrame(scRaf); scRaf = null; } }
      ctx.on(scStrip, "pointerdown", function (e) {
        if (e.button !== 0 || e.pointerType !== "mouse") return;
        scStopGlide();
        scDown = true; scMoved = 0; scStartX = e.clientX; scStartLeft = scStrip.scrollLeft;
        scVel = 0; scLastX = e.clientX; scLastT = performance.now(); scPid = e.pointerId;
        /* OJO: NO capturar el puntero aquí — con setPointerCapture el click se
           re-dirige al strip y los tiles (links a subcategoría) dejan de navegar.
           Se captura hasta que el gesto ya es un arrastre real (ver pointermove). */
        scStrip.classList.add("dragging");
      });
      ctx.on(scStrip, "pointermove", function (e) {
        if (!scDown) return;
        var dx = e.clientX - scStartX;
        if (Math.abs(dx) > scMoved) { scMoved = Math.abs(dx); }
        if (scMoved > 6 && scPid !== null && !scStrip.hasPointerCapture(scPid)) {
          try { scStrip.setPointerCapture(scPid); } catch (err) {}
        }
        var now = performance.now(), dt = now - scLastT;
        if (dt > 0) { scVel = (e.clientX - scLastX) / dt * 16; }
        scLastX = e.clientX; scLastT = now;
        scStrip.scrollLeft = scStartLeft - dx;
      });
      var scEnd = function () {
        if (!scDown) return;
        scDown = false; scStrip.classList.remove("dragging");
        if (Math.abs(scVel) > 2) {
          var glide = function () {
            scVel *= 0.94;
            if (Math.abs(scVel) < 0.5) { scRaf = null; return; }
            scStrip.scrollLeft -= scVel;
            scRaf = requestAnimationFrame(glide);
          };
          scRaf = requestAnimationFrame(glide);
        }
      };
      ctx.on(scStrip, "wheel", scStopGlide, { passive: true });
      ctx.onAbort(scStopGlide);
      ctx.on(scStrip, "pointerup", scEnd);
      ctx.on(scStrip, "pointercancel", scEnd);
      ctx.on(scStrip, "click", function (e) {
        if (scMoved > 6) { e.preventDefault(); e.stopPropagation(); }
        scMoved = 0; /* el gesto ya se consumió: el siguiente click (p. ej. teclado) navega */
      }, true);
      // Evita el arrastre nativo del navegador (fantasma de imagen/enlace) que
      // secuestra el gesto del mouse antes de que corra nuestro drag-to-scroll.
      ctx.on(scStrip, "dragstart", function (e) { e.preventDefault(); });
    }

    /* ---------- Hero rotativo: 5 mensajes sincronizados ---------- */
    var hero = document.querySelector(".hero[data-rotate]");
    if (hero) {
      var DUR = 10000; /* 10 s por slide — debe coincidir con barFill en theme.css */
      var msgs = JSON.parse(hero.querySelector("#hero-data").textContent);
      var N = msgs.length;
      var msgBox = hero.querySelector(".hero-msg");
      var eyebrowEl = msgBox.querySelector(".eyebrow");
      var titleEl = msgBox.querySelector("h1");
      var subEl = msgBox.querySelector(".sub");
      var idxEl = hero.querySelector(".hero-prog .idx");
      var bars = Array.prototype.slice.call(hero.querySelectorAll(".hero-bars button"));
      var imgs = Array.prototype.slice.call(hero.querySelectorAll(".hero-visual .hi"));
      var ctaLinks = hero.querySelectorAll(".hero-ctas a");
      var btnP = ctaLinks[0] || null;
      var btnS = ctaLinks[1] || null;
      var idx = 0, timer = null;

      /* Las diapositivas 2..N guardan su URL en data-src: con internet lento
         competían con la primera (el LCP) y retrasaban el hero varios segundos.
         Se piden al mostrarse y, si no, en cuanto la página termina de cargar. */
      function hidratar(j) {
        var im = imgs[((j % imgs.length) + imgs.length) % imgs.length];
        var el = im && im.querySelector("img[data-src]");
        if (!el) { return; }
        // El srcset debe ponerse ANTES que el src: si no, el navegador ya empezó
        // a bajar el candidato equivocado (el de mayor ancho).
        var set = el.getAttribute("data-srcset");
        if (set) { el.srcset = set; el.removeAttribute("data-srcset"); }
        el.src = el.getAttribute("data-src");
        el.removeAttribute("data-src");
      }
      /* No se precargan las cinco: render() ya pide la actual y la siguiente, y
         entre giro y giro hay segundos de sobra. Descargar las cinco al arrancar
         eran ~90 KB compitiendo con el hero justo cuando más duele. */

      function setCtaLink(el, url) {
        el.setAttribute("href", url);
        if (/^https?:\/\//i.test(url)) { el.setAttribute("target", "_blank"); el.setAttribute("rel", "noopener"); }
        else { el.removeAttribute("target"); el.removeAttribute("rel"); }
      }

      var ctaFloat = hero.querySelector(".cta-float");
      var heroCtasRow = hero.querySelector(".hero-ctas");
      function alignCtaFloat() {
        if (!ctaFloat || !heroCtasRow) { return; }
        // En móvil la píldora está oculta (ver theme.css): sin esto se le seguía
        // calculando una posición y reaparecía al cambiar de orientación.
        if (!ctaFloat.offsetParent && getComputedStyle(ctaFloat).display === "none") { return; }
        var hb = hero.getBoundingClientRect();
        var cb = heroCtasRow.getBoundingClientRect();
        var centerY = (cb.top - hb.top) + cb.height / 2;
        ctaFloat.style.top = (centerY - ctaFloat.offsetHeight / 2) + "px";
        ctaFloat.style.bottom = "auto";
      }

      function render(i) {
        idx = (i + N) % N;
        var m = msgs[idx];
        msgBox.classList.remove("run");
        void msgBox.offsetWidth;
        eyebrowEl.textContent = m.eyebrow;
        titleEl.innerHTML = m.title;
        subEl.innerHTML = m.sub;
        msgBox.classList.add("run");
        if (btnP && m.btnP) { btnP.textContent = m.btnP; if (m.btnPUrl) { setCtaLink(btnP, m.btnPUrl); } }
        if (btnS && m.btnS) { btnS.textContent = m.btnS; if (m.btnSUrl) { setCtaLink(btnS, m.btnSUrl); } }
        idxEl.innerHTML = "0" + (idx + 1) + " <span>/ 0" + N + "</span>";
        bars.forEach(function (b, j) {
          b.classList.toggle("on", j === idx);
          b.classList.toggle("done", j < idx);
          var f = b.querySelector(".fill");
          if (f) { f.remove(); }
          if (j === idx) {
            var fill = document.createElement("i");
            fill.className = "fill";
            b.appendChild(fill);
          }
        });
        imgs.forEach(function (im, j) { im.classList.toggle("on", j === idx); });
        // La que se va a ver y la siguiente se piden ya; el resto espera a load.
        hidratar(idx); hidratar(idx + 1);
        alignCtaFloat();
      }

      function next() { render(idx + 1); }
      function start() { stop(); timer = setInterval(next, DUR); }
      function stop() { if (timer) { clearInterval(timer); timer = null; } }
      ctx.onAbort(stop);

      /* "Reducir movimiento" debe quitar la ANIMACIÓN, no el contenido: la portada
         sigue rotando cada 10s y lo que se apaga es el fundido entre fotos y el
         llenado de la barra (clase .sin-fundido, en theme.css). Antes el
         `if (!reduced)` cancelaba el rotador COMPLETO y la home se quedaba clavada
         en la primera diapositiva para siempre — el mismo fallo que tenía el hero
         de /proyectos, y no se nota salvo que tengas el ajuste encendido. */
      var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) { hero.classList.add("sin-fundido"); }
      render(0);
      on(window, "resize", alignCtaFloat, { passive: true });
      on(window, "load", alignCtaFloat);
      start();
      var prog = hero.querySelector(".hero-prog");
      if (prog) {
        prog.addEventListener("mouseenter", function () { hero.classList.add("paused"); stop(); });
        prog.addEventListener("mouseleave", function () { hero.classList.remove("paused"); start(); });
      }
      bars.forEach(function (b, j) {
        b.addEventListener("click", function () { render(j); start(); });
      });
      var nextBtn = hero.querySelector(".hero-next");
      if (nextBtn) {
        nextBtn.addEventListener("click", function () { render(idx + 1); start(); });
      }
      /* Táctil (2026-11-19): el giro cada 10 s cambiaba texto y enlace del botón
         mientras el dedo iba hacia él ("Explorar categorías" se volvía "Agendar
         asesoría" y abría WhatsApp). Al tocar el hero se congela el mensaje
         visible y el giro se reanuda 12 s después del último toque. */
      var resumeT = null;
      on(hero, "pointerdown", function (e) {
        if (e.pointerType === "mouse") { return; }
        stop();
        clearTimeout(resumeT);
        resumeT = setTimeout(start, 12000);
      }, { passive: true });
      ctx.onAbort(function () { clearTimeout(resumeT); });
    }

    /* ---------- Tabs de marcas: filtran por gama · MODO MAGIA: agrupa por macro ---------- */
    var tabs = document.querySelectorAll(".gama-tabs .t");
    var brandGrid = document.querySelector(".brandtiles");
    var brandTiles = brandGrid ? brandGrid.querySelectorAll(":scope > a[data-gama]") : [];
    var brandsWrap = document.querySelector(".brands-wrap");
    var brandsGrouped = document.querySelector("#brandsGrouped");
    var magicBtn = document.querySelector("#magicBtn");
    var gamaNote = document.querySelector(".gama-note");
    var azRail = document.querySelector(".az-rail");
    var pmRail = document.querySelector(".pm-rail");
    /* Buscador de marcas (solo existe en marcas.html): filtra las MISMAS tarjetas,
       compuesto con el filtro de gama. */
    var searchInput = document.querySelector("#brandSearch");
    var searchClear = document.querySelector("#brandSearchClear");
    var searchCount = document.querySelector("#brandSearchCount");
    var searchEmpty = document.querySelector("#brandSearchEmpty");
    var searchTerm = "";
    /* Macrocategorías (orden + etiqueta) — secciones de las listas de precios de homea.mx.
       Una marca (data-sub) puede pertenecer a varias → se repite en cada macro al agrupar. */
    var MACROS = [
      { key: "cocina", label: "Equipos de Cocina" },
      { key: "menores", label: "Electrodomésticos Menores" },
      { key: "tarjas", label: "Tarjas & Monomandos" },
      { key: "trituradores", label: "Trituradores" },
      { key: "asadores", label: "Asadores, Grills & Hornos de Pizza" },
      { key: "banos", label: "Baños & Regaderas" },
      { key: "vapor", label: "Vapor & Wellness" }
    ];
    /* Orden por costo = orden inicial del sitio (posicionamiento mayor→menor). Se sella en
       data-cost UNA vez por marca para que sobreviva a reordenamientos del DOM y a las
       re-inicializaciones (navegación SPA / Fast Refresh): sin el sello, recapturar el orden
       del DOM tras el sort A→Z de la vista TODAS dejaría el "orden por costo" en alfabético. */
    var tilesArr = Array.prototype.slice.call(brandTiles);
    tilesArr.forEach(function (a, i) {
      if (!a.hasAttribute("data-cost")) { a.setAttribute("data-cost", i); }
    });
    var costOrder = tilesArr.slice().sort(function (a, b) {
      return (+a.getAttribute("data-cost")) - (+b.getAttribute("data-cost"));
    });
    var alphaOrder = tilesArr.slice().sort(function (a, b) {
      return a.textContent.trim().localeCompare(b.textContent.trim(), "es");
    });
    var gamaReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    var activeFilter = "all";
    var magicOn = false;
    function gamaShows(a, filter) {
      return filter === "all" ||
        (" " + a.getAttribute("data-gama") + " ").indexOf(" " + filter + " ") >= 0;
    }
    function inMacro(a, key) {
      return (" " + (a.getAttribute("data-sub") || "") + " ").indexOf(" " + key + " ") >= 0;
    }
    /* Sin acentos y en minúsculas: "cafe" encuentra CAFÉ. */
    function norm(s) {
      return (s || "").toString().trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }
    /* Tolerante: "subzero", "kitchen aid" o "brilking" encuentran su marca. */
    var hallazgo = { q: null, marcas: [] };
    function matchesSearch(a) {
      if (!searchTerm) return true;
      if (hallazgo.q !== searchTerm) {
        var ok = window.homeaFiltrar(searchTerm, tilesArr.map(function (t) { return t.textContent + " · " + (t.getAttribute("data-brand") || ""); }));
        hallazgo = { q: searchTerm, marcas: tilesArr.filter(function (t, i) { return ok[i]; }) };
      }
      return hallazgo.marcas.indexOf(a) >= 0;
    }
    /* Marcas ÚNICAS que pasan gama + búsqueda. Se cuenta sobre las tarjetas planas
       a propósito: en MODO MAGIA una marca se clona en cada macro a la que pertenece
       y contar los clones inflaría el número. */
    function matchCount() {
      var n = 0;
      brandTiles.forEach(function (a) { if (gamaShows(a, activeFilter) && matchesSearch(a)) { n++; } });
      return n;
    }
    function updateSearchStatus() {
      if (!searchInput) return;
      var n = matchCount();
      if (searchClear) { searchClear.hidden = !searchTerm; }
      if (searchCount) { searchCount.textContent = searchTerm ? (n + (n === 1 ? " marca" : " marcas")) : ""; }
      if (searchEmpty) { searchEmpty.hidden = !(searchTerm && n === 0); }
    }
    /* Vista plana (gama): filtra por gama y ordena (TODAS→alfabético, gama→costo). */
    function renderFlat(filter, animate) {
      brandTiles.forEach(function (a) { a.classList.toggle("hide", !(gamaShows(a, filter) && matchesSearch(a))); });
      var order = filter === "all" ? alphaOrder : costOrder;
      if (brandGrid) { order.forEach(function (a) { brandGrid.appendChild(a); }); }
      if (animate && !gamaReduce.matches) {
        var visible = order.filter(function (a) { return !a.classList.contains("hide"); });
        visible.forEach(function (a, i) {
          a.animate(
            [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "translateY(0)" }],
            { duration: 420, delay: Math.min(i * 18, 360), easing: "cubic-bezier(.22,.61,.36,1)", fill: "backwards" }
          );
        });
      }
    }
    /* Vista MODO MAGIA: agrupa por macrocategoría; una marca se repite (clon) en cada macro
       a la que pertenece. Respeta el filtro de gama activo. */
    function renderGrouped(filter, animate) {
      if (!brandsGrouped) return;
      brandsGrouped.innerHTML = "";
      var reveal = [];
      MACROS.forEach(function (m) {
        var members = costOrder.filter(function (a) { return inMacro(a, m.key) && gamaShows(a, filter) && matchesSearch(a); });
        if (!members.length) return;
        var sec = document.createElement("section");
        sec.className = "brand-group";
        var h = document.createElement("div");
        h.className = "brand-group-h";
        var eb = document.createElement("span"); eb.className = "bg-eyebrow"; eb.textContent = m.label;
        var ct = document.createElement("span"); ct.className = "bg-count"; ct.textContent = members.length;
        h.appendChild(eb); h.appendChild(ct);
        var g = document.createElement("div");
        g.className = "brandtiles brandtiles-grp";
        members.forEach(function (a) {
          var c = a.cloneNode(true);
          c.classList.remove("hide", "tin", "tout", "gacc");
          c.removeAttribute("style");
          g.appendChild(c); reveal.push(c);
        });
        sec.appendChild(h); sec.appendChild(g);
        brandsGrouped.appendChild(sec);
      });
      if (animate && !gamaReduce.matches) {
        reveal.forEach(function (c, i) {
          c.animate(
            [{ opacity: 0, transform: "scale(.86) translateY(8px)" }, { opacity: 1, transform: "scale(1) translateY(0)" }],
            { duration: 460, delay: Math.min(i * 12, 620), easing: "cubic-bezier(.22,.61,.36,1)", fill: "backwards" }
          );
        });
      }
    }
    var GAMA_DESC = {
      all: ["Rangos de marca", "Cuatro gamas, un lugar. Filtra por gama y por categoría, encuentra la que más se acomoda a tus necesidades."],
      premium: ["Premium", "Marcas especializadas en satisfacer los paladares más exigentes, puestas a prueba con herramientas de última tecnología y una manufactura de excepción."],
      residencial: ["Residencial", "Marcas enfocadas en funcionalidad y diseño a un precio accesible, para equipar el hogar sin renunciar al estilo."],
      media: ["Media", "Marcas que ponen la tecnología a tu alcance: una compra inteligente que equilibra calidad y precio."],
      economica: ["Económica", "Marcas al mejor precio, con el rendimiento necesario para el día a día."]
    };
    /* El riel vive junto a la vista visible: la plana (.brands-wrap) o la agrupada
       (#brandsGrouped, que se vacía en cada render; por eso se vuelve a colocar). Al
       final del contenedor: es absoluto y no debe romper .brand-group:first-child. */
    function colocarPmRail() {
      if (!pmRail) return;
      var host = magicOn ? brandsGrouped : brandsWrap;
      if (host && pmRail.parentNode !== host) { host.appendChild(pmRail); }
      nivelarPmRail();
    }
    /* Con categorías, el "+" queda a la altura de la línea bajo el título del
       primer grupo (Carla, 2026-10-22); en la vista plana arranca arriba, junto
       a las marcas, como siempre. */
    function nivelarPmRail() {
      if (!pmRail) return;
      pmRail.style.top = "";
      if (!magicOn || pmRail.classList.contains("hide") || !brandsGrouped) return;
      var h = brandsGrouped.querySelector(".brand-group-h");
      var mas = pmRail.querySelector(".pm-plus");
      if (!h || !mas) return;
      var linea = h.getBoundingClientRect().bottom;
      var m = mas.getBoundingClientRect();
      pmRail.style.top = Math.round(linea - (m.top + m.height / 2)) + "px";
    }
    function applyGama(filter, animate) {
      activeFilter = filter;
      /* La nota de costo va con cualquier gama y con "Organizar x categoría" (cada
         grupo se ordena por costo, también en "Todas": Carla, 2026-10-22). Solo se
         oculta en "Todas" sin categorías, que es alfabética (riel A→Z). */
      var porCosto = filter !== "all" || magicOn;
      if (gamaNote) { gamaNote.classList.toggle("hide", !porCosto); }
      /* Panel de descripción del rango: cambia de tono (data-gama) y de texto. */
      var gamaDesc = document.querySelector(".gama-desc");
      if (gamaDesc) {
        var gd = GAMA_DESC[filter] || GAMA_DESC.all;
        gamaDesc.setAttribute("data-gama", filter);
        var gdl = gamaDesc.querySelector(".gd-label"); if (gdl) { gdl.textContent = gd[0]; }
        var gdt = gamaDesc.querySelector(".gd-text"); if (gdt) { gdt.textContent = gd[1]; }
      }
      /* Con una búsqueda activa los rieles A→Z / +→− no dicen nada (quedan dos o tres
         marcas sueltas), así que se ocultan mientras se busca. */
      if (azRail) { azRail.classList.toggle("hide", magicOn || filter !== "all" || !!searchTerm); updateAzArrow(); }
      /* El riel +→− (mayor a menor costo) también acompaña a "Organizar x categoría",
         en todas las gamas y en "Todas" (Carla, 2026-10-22). */
      if (pmRail) { pmRail.classList.toggle("hide", !porCosto || !!searchTerm); }
      if (brandsWrap) { brandsWrap.classList.toggle("hide", magicOn); }
      if (brandsGrouped) { brandsGrouped.classList.toggle("hide", !magicOn); }
      if (magicOn) { renderGrouped(filter, animate); } else { renderFlat(filter, animate); }
      colocarPmRail();
      updatePmArrow();
      updateSearchStatus();
    }
    /* Ráfaga de destellos oro que se esparcen sobre las marcas al activar MODO MAGIA. */
    function emitSparkles(host) {
      if (!host || gamaReduce.matches || typeof host.animate === "undefined") return;
      if (getComputedStyle(host).position === "static") { host.style.position = "relative"; }
      var layer = document.createElement("div");
      layer.className = "magic-sparkles";
      host.appendChild(layer);
      var h = host.offsetHeight || 700;
      /* Banda cubierta = zona visible al hacer clic (filtros + descripción + primeras
         filas). Evita dispersar en la malla enorme (miles de px) donde no se verían. */
      var band = Math.min(h, Math.max(1100, (window.innerHeight || 800) * 1.4));
      /* Densidad proporcional a la banda: repartidas (no agrupadas), sutiles (baja
         opacidad) y con retardo aleatorio para que titilen dispersas. */
      var count = Math.max(24, Math.min(60, Math.round(band / 46)));
      for (var i = 0; i < count; i++) {
        var s = document.createElement("span");
        s.className = "magic-sparkle";
        s.textContent = "✦";
        s.style.left = (Math.random() * 100) + "%";
        s.style.top = (Math.random() * band) + "px";
        s.style.fontSize = (6 + Math.random() * 11) + "px";
        layer.appendChild(s);
        var dx = (Math.random() - 0.5) * 40, dy = (Math.random() - 0.5) * 40, rot = (Math.random() - 0.5) * 140;
        s.animate([
          { opacity: 0, transform: "translate(-50%,-50%) scale(0) rotate(0deg)" },
          { opacity: 0.68, transform: "translate(calc(-50% + " + (dx * 0.35) + "px), calc(-50% + " + (dy * 0.35) + "px)) scale(1) rotate(" + (rot * 0.5) + "deg)", offset: 0.4 },
          { opacity: 0, transform: "translate(calc(-50% + " + dx + "px), calc(-50% + " + dy + "px)) scale(.15) rotate(" + rot + "deg)" }
        ], { duration: 1000 + Math.random() * 800, delay: Math.random() * 800, easing: "cubic-bezier(.22,.61,.36,1)", fill: "forwards" });
      }
      setTimeout(function () { if (layer.parentNode) { layer.parentNode.removeChild(layer); } }, 3000);
    }
    function setMagic(on) {
      magicOn = on;
      if (magicBtn) { magicBtn.classList.toggle("on", on); magicBtn.setAttribute("aria-pressed", on ? "true" : "false"); }
      applyGama(activeFilter, true);
      if (on) { var sh = brandsGrouped || brandsWrap; emitSparkles((sh && sh.closest(".container")) || sh); }
    }
    if (magicBtn) { magicBtn.addEventListener("click", function () { setMagic(!magicOn); }); }
    var azTrack = azRail && azRail.querySelector(".az-track");
    var azArrow = azRail && azRail.querySelector(".az-arrow");
    var pmTrack = pmRail && pmRail.querySelector(".pm-track");
    var pmArrow = pmRail && pmRail.querySelector(".pm-arrow");
    /* El punto del riel visible sigue el scroll hasta llegar al fondo. */
    function railFollow(rail, track, arrow) {
      if (!arrow || !track || !rail || rail.classList.contains("hide")) return;
      var tr = track.getBoundingClientRect();
      var ref = window.innerHeight * 0.5;
      var y = Math.max(0, Math.min(tr.height, ref - tr.top));
      arrow.style.top = y + "px";
    }
    function updateAzArrow() { railFollow(azRail, azTrack, azArrow); }
    function updatePmArrow() { railFollow(pmRail, pmTrack, pmArrow); }
    if (azArrow || pmArrow) {
      var railTicking = false;
      var onRailScroll = function () {
        if (!railTicking) { railTicking = true; requestAnimationFrame(function () { updateAzArrow(); updatePmArrow(); railTicking = false; }); }
      };
      on(window, "scroll", onRailScroll, { passive: true });
      on(window, "resize", onRailScroll);
      on(window, "resize", nivelarPmRail);
      if (document.fonts && document.fonts.ready) { document.fonts.ready.then(nivelarPmRail); }
      updateAzArrow(); updatePmArrow();
    }
    tabs.forEach(function (t) {
      t.addEventListener("click", function () {
        tabs.forEach(function (x) { x.classList.remove("on"); });
        t.classList.add("on");
        if (brandTiles.length) { applyGama(t.getAttribute("data-filter") || "all", true); }
      });
    });
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        var q = norm(searchInput.value);
        if (q === searchTerm) { return; }
        searchTerm = q;
        /* Buscar significa "encuéntrame esta marca": si quedara un filtro de gama
           puesto, el resultado podría salir vacío aunque la marca exista en el
           catálogo. Por eso al teclear se vuelve a "Todas". */
        if (searchTerm && activeFilter !== "all") {
          tabs.forEach(function (x) { x.classList.toggle("on", x.getAttribute("data-filter") === "all"); });
          applyGama("all", false);
        } else {
          applyGama(activeFilter, false);
        }
      });
      searchInput.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && searchInput.value) { e.preventDefault(); limpiarBusqueda(); }
      });
    }
    function limpiarBusqueda() {
      if (!searchInput) { return; }
      searchInput.value = ""; searchTerm = "";
      applyGama(activeFilter, false);
      searchInput.focus();
    }
    if (searchClear) { searchClear.addEventListener("click", limpiarBusqueda); }
    var activeTab = document.querySelector(".gama-tabs .t.on");
    if (brandTiles.length && activeTab) { applyGama(activeTab.getAttribute("data-filter") || "all", false); }

    /* ---------- Movimiento por scroll (hero + stats) ---------- */
    var rmotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var coarse = window.matchMedia("(hover: none) and (pointer: coarse)").matches || window.innerWidth < 768;

    /* Hero cinemático: parallax de imagen + copy y fade al salir (solo desktop) */
    var heroCine = document.querySelector(".hero-cine");
    if (heroCine && !rmotion && !coarse) {
      var pxEls = Array.prototype.slice.call(heroCine.querySelectorAll("[data-px]"));
      var copy = heroCine.querySelector(".hero-copy");
      var tH = false;
      var updH = function () {
        var r = heroCine.getBoundingClientRect();
        var prog = Math.min(Math.max(-r.top / heroCine.offsetHeight, 0), 1);
        pxEls.forEach(function (l) { l.style.transform = "translateY(" + (prog * parseFloat(l.dataset.px)) + "px)"; });
        if (copy) { copy.style.opacity = String(Math.max(0, 1 - prog * 1.35)); }
        tH = false;
      };
      on(window, "scroll", function () { if (!tH) { requestAnimationFrame(updH); tH = true; } }, { passive: true });
      updH();
    }

    /* Stats: cada cifra + su imagen, acopladas al scroll (desktop) o por intervalo (móvil) */
    var ss = document.getElementById("statscroll");
    if (ss) {
      var ssItems = Array.prototype.slice.call(ss.querySelectorAll(".ss-item"));
      var ssBgs = Array.prototype.slice.call(ss.querySelectorAll(".ss-bg"));
      var ssDots = Array.prototype.slice.call(ss.querySelectorAll(".ss-dots i"));
      var ssN = ssItems.length;
      var ssSet = function (i) {
        i = Math.max(0, Math.min(ssN - 1, i));
        ssItems.forEach(function (el, j) { el.classList.toggle("on", j === i); });
        ssBgs.forEach(function (el, j) { el.classList.toggle("on", j === i); });
        ssDots.forEach(function (el, j) { el.classList.toggle("on", j === i); });
      };
      ssSet(0);
      if (coarse || rmotion) {
        if (!rmotion) {
          var ssi = 0;
          var ssInt = setInterval(function () { ssi = (ssi + 1) % ssN; ssSet(ssi); }, 2400);
          ctx.onAbort(function () { clearInterval(ssInt); });
        }
      } else {
        var tS = false;
        var updS = function () {
          var r = ss.getBoundingClientRect();
          var total = ss.offsetHeight - window.innerHeight;
          var p = Math.min(Math.max(-r.top / total, 0), 0.999);
          ssSet(Math.floor(p * ssN));
          tS = false;
        };
        on(window, "scroll", function () { if (!tS) { requestAnimationFrame(updS); tS = true; } }, { passive: true });
        updS();
      }
    }

    /* ---------- WhatsApp: dataLayer (GA4 y Meta los manda homeaMedir en app/layout.tsx) ---------- */
    var waLinks = document.querySelectorAll('[data-track="whatsapp_click"], .wa-track');
    Array.prototype.forEach.call(waLinks, function (a) {
      a.addEventListener("click", function () {
        var label = a.getAttribute("data-label") || "wa_generic";
        // GA4 y Meta: los manda window.homeaMedir (app/layout.tsx) por delegación.
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({ event: "whatsapp_click", wa_location: label });
      });
    });

    /* ----- Presentación de marca: bloque estático ----- */
    var bi = document.getElementById("brandintro");
    if (bi) {
      Array.prototype.slice.call(bi.querySelectorAll(".bi-copy .ph"))
        .forEach(function (p) { p.classList.add("on"); });
      var biFlow = Array.prototype.slice.call(bi.querySelectorAll(".bi-flow-orb"));
      var rmBi = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      var clamp01 = function (n) { return n < 0 ? 0 : n > 1 ? 1 : n; };
      if (rmBi) {
        bi.style.setProperty("--k", "1"); bi.style.setProperty("--kh", "1"); bi.style.setProperty("--kt", "1");
      } else {
        var ctaPill = document.querySelector("#distribucion-oficial .cta-pill");
        var biGlyph = bi.querySelector(".bi-glyph");
        var biTick = false;
        var updBi = function () {
          var vh = window.innerHeight || document.documentElement.clientHeight;
          var r = bi.getBoundingClientRect();
          var p = (vh - r.top) / vh;
          bi.style.setProperty("--kt", clamp01((p - 0.05) / 0.35).toFixed(3));
          /* La orbe se mide por SU centro, no por el borde de la sección (Carla,
             2026-10-12): antes se llenaba hasta que la sección ya se iba. Ahora
             está completa en cuanto el glifo llega a la mitad de la pantalla
             (la orbe a 55 %, la H blanca a 50 %) y se queda llena mientras se lee. */
          var gr = biGlyph ? biGlyph.getBoundingClientRect() : null;
          var gp = gr && gr.height ? (vh - (gr.top + gr.height / 2)) / vh : 1;
          bi.style.setProperty("--k",  clamp01(gp / 0.45).toFixed(3));
          bi.style.setProperty("--kh", clamp01((gp - 0.12) / 0.38).toFixed(3));
          for (var i = 0; i < biFlow.length; i++) {
            var f = parseFloat(biFlow[i].getAttribute("data-speed")) || 0.15;
            biFlow[i].style.transform = "translate3d(0," + ((vh - r.top) * f).toFixed(1) + "px,0)";
          }
          if (ctaPill) {
            var cr = ctaPill.getBoundingClientRect();
            var cc = cr.top + cr.height / 2;
            var d = clamp01((vh - cc) / (vh * 0.45));
            ctaPill.style.setProperty("--fill", d.toFixed(3));
          }
          /* La orbe se "vacía" solo cuando ya va saliendo por arriba (centro del
             glifo del 25 % al −10 % de la pantalla); antes se apagaba en cuanto
             asomaba el botón de la sección siguiente, con la orbe aún a la vista. */
          var gc = gr && gr.height ? (gr.top + gr.height / 2) / vh : 1;
          bi.style.setProperty("--kx", clamp01((gc + 0.10) / 0.35).toFixed(3));
          biTick = false;
        };
        on(window, "scroll", function () { if (!biTick) { biTick = true; requestAnimationFrame(updBi); } }, { passive: true });
        on(window, "resize", function () { if (!biTick) { biTick = true; requestAnimationFrame(updBi); } }, { passive: true });
        updBi();
      }
    }

    /* ----- Orbes doradas con parallax al scroll (catsec) ----- */
    var orbWraps = Array.prototype.slice.call(document.querySelectorAll(".cat-orbs"));
    var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (orbWraps.length && !reduceMotion) {
      var orbGroups = orbWraps.map(function (wrap) {
        return { wrap: wrap, orbs: Array.prototype.slice.call(wrap.querySelectorAll(".orb")) };
      });
      var orbTicking = false;
      var placeOrbs = function () {
        var vh = window.innerHeight || document.documentElement.clientHeight;
        for (var g = 0; g < orbGroups.length; g++) {
          var scrolled = vh - orbGroups[g].wrap.getBoundingClientRect().top;
          var os = orbGroups[g].orbs;
          for (var i = 0; i < os.length; i++) {
            var f = parseFloat(os[i].getAttribute("data-speed")) || 0.12;
            os[i].style.transform = "translate3d(0," + (scrolled * f).toFixed(1) + "px,0)";
          }
        }
        orbTicking = false;
      };
      var onOrbScroll = function () {
        if (!orbTicking) { orbTicking = true; requestAnimationFrame(placeOrbs); }
      };
      on(window, "scroll", onOrbScroll, { passive: true });
      on(window, "resize", onOrbScroll, { passive: true });
      placeOrbs();
    }

    /* ----- Beneficios: las orbes se acentúan conforme bajas a la sección ----- */
    var bene = document.getElementById("beneficios");
    if (bene) {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        bene.style.setProperty("--k", "0.6");
      } else {
        var beneTick = false;
        var updBene = function () {
          var vh = window.innerHeight || document.documentElement.clientHeight;
          var r = bene.getBoundingClientRect();
          var k = Math.max(0, Math.min(1, (vh - r.top) / (vh * 0.7)));
          bene.style.setProperty("--k", k.toFixed(3));
          beneTick = false;
        };
        on(window, "scroll", function () { if (!beneTick) { beneTick = true; requestAnimationFrame(updBene); } }, { passive: true });
        on(window, "resize", function () { if (!beneTick) { beneTick = true; requestAnimationFrame(updBene); } }, { passive: true });
        updBene();
      }
    }

    /* ---------- Marquesina de marcas: arrastrable + auto-scroll ---------- */
    var mq = document.querySelector(".mq");
    if (mq && "requestAnimationFrame" in window) {
      var mqReduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      mq.classList.add("is-draggable");

      Array.prototype.forEach.call(mq.querySelectorAll(".mq-row"), function (row) {
        var track = row.querySelector(".mq-track");
        var seq = row.querySelector(".mq-seq");
        if (!track || !seq) return;

        Array.prototype.forEach.call(row.querySelectorAll("img, a"), function (el) {
          el.setAttribute("draggable", "false");
        });
        row.addEventListener("dragstart", function (e) { e.preventDefault(); });

        var isRight = row.classList.contains("right");
        var dir = isRight ? 1 : -1;
        var dur = isRight ? 64 : 52;

        var seqW = seq.getBoundingClientRect().width || 1;
        var recalc = function () {
          var w = seq.getBoundingClientRect().width;
          if (w) seqW = w;
        };
        if ("ResizeObserver" in window) {
          var ro = new ResizeObserver(recalc); ro.observe(seq);
          ctx.onAbort(function () { ro.disconnect(); });
        }
        on(window, "resize", recalc);
        on(window, "load", recalc);

        var pos = 0, velocity = 0, hovering = false, dragging = false;
        var downX = 0, startPos = 0, lastX = 0, lastT = 0, moved = false;

        var wrapPos = function (p) { p = p % seqW; if (p > 0) p -= seqW; return p; };
        var apply = function () { track.style.transform = "translate3d(" + pos + "px,0,0)"; };

        var prev = null;
        var frame = function (t) {
          if (ctx.signal.aborted) return;        /* detiene el rAF al navegar */
          if (prev === null) prev = t;
          var dt = Math.min(0.05, (t - prev) / 1000); prev = t;
          if (!dragging) {
            var auto = (hovering || mqReduce) ? 0 : dir * (seqW / dur);
            pos = wrapPos(pos + (auto + velocity) * dt);
            velocity *= Math.pow(0.94, dt * 60);
            if (Math.abs(velocity) < 1) velocity = 0;
            apply();
          }
          requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);

        row.addEventListener("pointerenter", function () { hovering = true; });
        row.addEventListener("pointerleave", function () { hovering = false; });
        row.addEventListener("pointerdown", function (e) {
          if (e.button != null && e.button !== 0) return;
          dragging = true; moved = false;
          downX = lastX = e.clientX; lastT = e.timeStamp || Date.now();
          startPos = pos; velocity = 0;
          row.classList.add("dragging");
        });
        row.addEventListener("pointermove", function (e) {
          if (!dragging) return;
          var dx = e.clientX - downX;
          /* La captura del puntero solo al arrastrar de verdad: si se toma en el
             pointerdown, Chrome entrega el clic a la fila y no a la tarjeta, y la
             marca nunca abría su página (Carla, 2026-10-12). */
          if (!moved && Math.abs(dx) > 4) {
            moved = true;
            if (row.setPointerCapture) { try { row.setPointerCapture(e.pointerId); } catch (err) {} }
          }
          pos = wrapPos(startPos + dx); apply();
          var now = e.timeStamp || Date.now();
          var ddt = (now - lastT) / 1000;
          if (ddt > 0) velocity = (e.clientX - lastX) / ddt;
          lastX = e.clientX; lastT = now;
        });
        var endDrag = function () {
          if (!dragging) return;
          dragging = false;
          row.classList.remove("dragging");
          velocity = Math.max(-2600, Math.min(2600, velocity));
        };
        row.addEventListener("pointerup", endDrag);
        row.addEventListener("pointercancel", endDrag);
        row.addEventListener("click", function (e) {
          if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; }
        }, true);
      });
    }

    /* ---- Reseñas Google — rotador ---- */
    var grev = document.querySelector("[data-greviews]");
    if (grev) {
      var gcards = Array.prototype.slice.call(grev.querySelectorAll(".grev-card"));
      if (gcards.length) {
        var gi = 0, gtimer = null, GDUR = 10000;
        var gdotsWrap = grev.querySelector(".grev-dots"), gdots = [];
        var grender = function (i) {
          gi = (i + gcards.length) % gcards.length;
          gcards.forEach(function (c, j) { c.classList.toggle("on", j === gi); });
          gdots.forEach(function (d, j) { d.classList.toggle("on", j === gi); });
        };
        var gstart = function () { gstop(); gtimer = setInterval(function () { grender(gi + 1); }, GDUR); };
        var gstop = function () { if (gtimer) { clearInterval(gtimer); gtimer = null; } };
        ctx.onAbort(gstop);
        if (gdotsWrap) {
          gdotsWrap.innerHTML = "";   /* idempotente: evita dots duplicados si se re-inicializa */
          gcards.forEach(function (c, j) {
            var b = document.createElement("button");
            b.setAttribute("aria-label", "Reseña " + (j + 1));
            b.addEventListener("click", function () { grender(j); gstart(); });
            gdotsWrap.appendChild(b);
            gdots.push(b);
          });
        }
        grender(0); gstart();
      }
    }
  }

  /* Arranque + API para re-inicializar tras navegación cliente (PreviewRouter).
     bindChrome también se re-evalúa: si React reemplazó el nodo del nav al navegar,
     hay que re-ligar el mega-menú y demás listeners del cromo (guard por nodo). */
  bindChrome();
  bindPage();
  window.__homeaInitPage = function () { bindChrome(); bindPage(); };
})();

/* ---------- Oro que sigue al cursor en las bandas CTA ----------------------
   Un solo listener delegado en document: vale para todas las páginas y
   sobrevive a la navegación cliente (React puede reemplazar la banda sin que
   haya que re-ligar nada). El orbe persigue al puntero con inercia (lerp) y se
   mueve por transform, así que el trabajo se queda en el compositor.
   Se activa sólo con puntero fino y respeta prefers-reduced-motion. */
(function () {
  var fino = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
  var quieto = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!fino || quieto) return;

  var banda = null;      // banda bajo el cursor
  var dx = 0, dy = 0;    // destino (cursor)
  var x = 0, y = 0;      // posición actual del orbe
  var raf = 0;

  function pintar() {
    raf = 0;
    if (!banda) return;
    x += (dx - x) * 0.14;                       // inercia
    y += (dy - y) * 0.14;
    banda.style.setProperty("--glow-x", x.toFixed(1) + "px");
    banda.style.setProperty("--glow-y", y.toFixed(1) + "px");
    if (Math.abs(dx - x) > 0.5 || Math.abs(dy - y) > 0.5) raf = requestAnimationFrame(pintar);
  }

  function salir() {
    if (!banda) return;
    banda.classList.remove("is-glowing");
    banda = null;
  }

  document.addEventListener("pointermove", function (e) {
    if (e.pointerType && e.pointerType !== "mouse") return;
    var el = e.target && e.target.closest ? e.target.closest(".cta-band") : null;
    if (!el) { salir(); return; }
    var r = el.getBoundingClientRect();
    dx = e.clientX - r.left;
    dy = e.clientY - r.top;
    if (el !== banda) {                          // al entrar, el orbe nace donde está el cursor
      salir();
      banda = el;
      x = dx; y = dy;
      banda.classList.add("is-glowing");
    }
    if (!raf) raf = requestAnimationFrame(pintar);
  }, { passive: true });

  document.addEventListener("pointerleave", salir, { passive: true });
  window.addEventListener("blur", salir);
})();

/* ==========================================================================
   Fondos diferidos — pareja de scripts/lazy-backgrounds.mjs

   Los mosaicos de categoría y las fotos del carrusel de marcas guardan su URL
   en la variable --bg y no se descargan hasta que el elemento se acerca al
   viewport: antes pesaban ~1.4 MB en la carga inicial de la home sin que nadie
   los llegara a ver.
   ========================================================================== */
(function () {
  var SEL = ".mq-chip, .brandtile, .cat-media, .ss-bg";

  /* Rieles horizontales: sus fichas se mueven en el eje X, así que en cualquier
     momento la mayoría está fuera de la vista LATERALMENTE y el observador nunca
     las daría por visibles (el margen solo crece en vertical). Si se observaran
     una a una, las imágenes irían apareciendo a tirones conforme desfila la
     marquesina. Se activan por riel completo: cuando el riel entra en pantalla,
     entran todas sus fichas. */
  var RIEL = ".mq-row";

  /* Cuánto se adelanta la carga. Proporcional a la pantalla en vez de un fijo de
     600 px: en /marcas, con 77 tiles, aquel margen disparaba 47 imágenes en la
     carga inicial y le quitaba ancho de banda al hero. */
  function margen() {
    var alto = window.innerHeight || 800;
    return Math.max(250, Math.round(alto * 0.4));
  }

  /* La referencia vive fuera de arrancar(): un IntersectionObserver que solo
     existe dentro de la función que lo creó puede recolectarse aunque tenga
     elementos observados, y deja de avisar. */
  var io = null;

  function activar(el) {
    if (el.matches && el.matches(RIEL)) {
      Array.prototype.forEach.call(el.querySelectorAll(SEL), function (h) {
        h.classList.add("bg-ready");
      });
      el.setAttribute("data-bg-listo", "");
      return;
    }
    el.classList.add("bg-ready");
  }

  function arrancar() {
    var rieles = Array.prototype.filter.call(
      document.querySelectorAll(RIEL),
      function (r) { return !r.hasAttribute("data-bg-listo") && r.querySelector(SEL); }
    );
    var sueltos = Array.prototype.filter.call(
      document.querySelectorAll(SEL),
      function (el) { return !el.classList.contains("bg-ready") && !el.closest(RIEL); }
    );
    var todos = rieles.concat(sueltos);
    if (!todos.length) { return; }

    // Sin IntersectionObserver (navegadores viejos) se pintan todos: es preferible
    // gastar ancho de banda a dejar la sección sin imagen.
    if (!("IntersectionObserver" in window)) {
      todos.forEach(activar);
      return;
    }

    if (!io) {
      io = new IntersectionObserver(function (entradas) {
        entradas.forEach(function (e) {
          if (!e.isIntersecting) { return; }
          activar(e.target);
          io.unobserve(e.target);
        });
      }, { rootMargin: margen() + "px 0px" });
    }

    todos.forEach(function (el) { io.observe(el); });
  }

  /* Si la pestaña arranca en segundo plano el navegador no calcula posiciones y
     el observer no llega a avisar. Al volver a primer plano se vuelve a observar. */
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) { arrancar(); }
  });

  /* Se espera a que la página termine de cargar (o a 1,5 s, lo que ocurra antes)
     para que estas imágenes no compitan con el hero, que es el LCP. Con buena
     conexión no se nota; con mala es la diferencia entre ver la portada rápido
     o esperar a que baje medio catálogo de fondos. */
  var lanzado = false;
  function lanzar() {
    if (lanzado) { return; }
    lanzado = true;
    arrancar();
  }
  if (document.readyState === "complete") { lanzar(); }
  else { window.addEventListener("load", lanzar); }
  setTimeout(lanzar, 1500);

  // El sitio navega como SPA (PreviewRouter reemplaza <main> y llama a
  // __homeaInitPage): hay que observar los elementos de la página nueva.
  var initPrevio = window.__homeaInitPage;
  window.__homeaInitPage = function () {
    if (initPrevio) { initPrevio(); }
    arrancar();
  };

  /* Hay rejillas que se construyen por JS después de arrancar: la vista
     "Organizar x categoría" de /marcas clona 96 tiles nuevos. Esos elementos no
     estaban cuando se registró el observador, así que se quedaban en negro para
     siempre por mucho scroll que se hiciera. Con esto cada lote nuevo entra.

     Solo se vigila childList: activar un fondo cambia una clase (atributo), que
     no se observa, así que no se realimenta. */
  if ("MutationObserver" in window) {
    var pendiente = null;
    var mo = new MutationObserver(function () {
      if (pendiente) { return; }
      pendiente = setTimeout(function () { pendiente = null; arrancar(); }, 150);
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }
})();

/* ---------- Newsletter (Carla, 2026-10-12) ----------
   Formularios [data-newsletter] (pie de página, /ofertas): el correo entra a la
   lista de HOMEA en Shopify vía /api/lead, ya con consentimiento de marketing
   (suscribirse ES el consentimiento). Delegado en document porque el pie y
   <main> se vuelven a pintar en cada navegación SPA. */
(function () {
  "use strict";
  var CORREO = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
  document.addEventListener("submit", function (e) {
    var form = e.target && e.target.closest && e.target.closest("form[data-newsletter]");
    if (!form) { return; }
    e.preventDefault();
    var input = form.querySelector('input[name="correo"]');
    var msg = form.querySelector(".f-news-msg");
    var boton = form.querySelector('button[type="submit"]');
    var correo = (input.value || "").trim();
    var decir = function (texto, error) {
      if (!msg) { return; }
      msg.textContent = texto;
      msg.classList.toggle("is-error", !!error);
    };
    if (!CORREO.test(correo)) { decir("Revisa tu correo: parece incompleto.", true); input.focus(); return; }
    boton.disabled = true;
    decir("Enviando…");
    var origen = "newsletter-" + form.getAttribute("data-newsletter");
    fetch("/api/lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ correo: correo, consiente: true, origen: origen })
    })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.ok) {
          form.classList.add("is-ok");
          decir("¡Listo! Ya estás en la lista de HOMEA. Revisa tu correo en las próximas campañas.");
          window.dataLayer = window.dataLayer || [];
          window.dataLayer.push({ event: "newsletter_signup", newsletter_location: origen });
          if (typeof window.homeaMedir === "function") window.homeaMedir("newsletter_signup", { label: origen });
        } else {
          boton.disabled = false;
          decir("No pudimos registrarte ahora. Intenta de nuevo en un momento.", true);
        }
      })
      ["catch"](function () {
        boton.disabled = false;
        decir("No pudimos registrarte ahora. Intenta de nuevo en un momento.", true);
      });
  });
})();

/* Patrón "Próximamente" (docs/PATRON-PROXIMAMENTE.md): la tarjeta sigue al
   usuario con un deslizamiento lento (lerp) dentro de su .soon-zone. Si la página
   no tiene zona, no hace nada. Guard global + consulta del DOM vivo en cada frame
   para sobrevivir a la navegación SPA (los scripts inline no se re-ejecutan). */
(function () {
  "use strict";
  if (window.__soonBound) return;
  window.__soonBound = true;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var y = null, zoneRef = null, raf = 0;
  function target(zone, card) {
    var nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-h")) || 80;
    var vh = window.innerHeight, zr = zone.getBoundingClientRect();
    var t = nav + (vh - nav) / 2 - card.offsetHeight / 2 - zr.top;
    return Math.max(24, Math.min(t, zone.offsetHeight - card.offsetHeight - 24));
  }
  function tick() {
    raf = 0;
    var zone = document.querySelector(".soon-zone");
    if (!zone) { zoneRef = null; return; }
    var card = zone.querySelector(".soon-card");
    if (!card) return;
    if (zone !== zoneRef) { zoneRef = zone; zone.classList.add("is-follow"); y = null; }
    var t = target(zone, card);
    y = (y === null) ? t : y + (t - y) * 0.08;
    if (Math.abs(t - y) < 0.5) y = t;
    card.style.transform = "translateY(" + y.toFixed(1) + "px)";
    if (y !== t) raf = requestAnimationFrame(tick);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(tick); }
  window.addEventListener("scroll", kick, { passive: true });
  window.addEventListener("resize", kick);
  new MutationObserver(kick).observe(document.body, { childList: true, subtree: true });
  kick();
})();
