"use client";

// PlpFiltro — estado del filtro ?f= del PLP de tipo, resuelto EN EL CLIENTE.
//
// La página se sirve pre-generada (SSG): el servidor no lee searchParams — si lo
// hiciera, Next la volvería dinámica y perdería el HTML estático (TTFB y SEO,
// regla de oro del proyecto). Este componente aplica el estado visual del filtro
// después de hidratar, con el mismo patrón de JS delegado que tipos.js usa en el
// riel de subcat.1: los tiles son <a> planas, el clic hace pushState y aquí se
// sincronizan las clases. El pushState nativo NO despierta a useSearchParams
// (verificado en 14.2.5). Al APLICAR un tipo la página baja sola al catálogo
// filtrado; al QUITARLO se queda donde está (Carla, 2026-10-09). LLEGAR con ?f=
// (botón "Ver en el catálogo" de las fichas de Guías, mega-menú, enlace
// compartido) también baja lento al catálogo, salvo al volver con atrás/adelante
// (Carla, 2026-10-19).
//
// Sin JS los enlaces navegan normal (página estática con el mosaico completo):
// el filtro visual es mejora progresiva, nunca contenido.

import { useEffect } from "react";

declare global {
  interface Window {
    /** Scroll lento compartido (public/tipos.js): mismo recorrido que el riel de subcat.1. */
    __homeaScrollA?: (el: Element, aire?: number) => void;
    /** true mientras dura una navegación atrás/adelante (public/tipos.js). */
    __homeaPorHistorial?: () => boolean;
    /** Filtros guardados que public/catalogo.js acaba de devolver a la página. */
    __homeaFiltrosRestaurados?: { ruta: string; hasta: number };
  }
}

interface Props {
  /** Ruta del PLP (los tiles enlazan a `<base>?f=<slug>`). */
  base: string;
  /** slug → nombre visible, para la etiqueta "tipo: X" del toolbar. */
  tipos: Record<string, string>;
}

export default function PlpFiltro({ base, tipos }: Props) {
  useEffect(() => {
    const leerF = () =>
      new URLSearchParams(window.location.search).get("f");

    // catalogo.js acaba de devolver los filtros guardados de esta página (al
    // volver de una ficha): en ese respiro la URL no manda sobre las casillas.
    const restaurados = () => {
      const r = window.__homeaFiltrosRestaurados;
      return !!r && r.ruta === window.location.pathname && Date.now() < r.hasta;
    };

    const sync = (f: string | null, desdeUrl = false) => {
      // Tiles del mosaico: marcado + href de toggle (clic en el activo lo quita).
      document
        .querySelectorAll<HTMLAnchorElement>(".tpg-card[data-f]")
        .forEach((a) => {
          const es = a.dataset.f === f;
          a.classList.toggle("is-active", es);
          if (es) a.setAttribute("aria-current", "true");
          else a.removeAttribute("aria-current");
          a.setAttribute("href", es ? base : `${base}?f=${a.dataset.f}`);
          const quitar = a.querySelector(".tpg-quitar");
          if (quitar) {
            quitar.classList.toggle("es-hueco", !es);
            if (es) quitar.removeAttribute("aria-hidden");
            else quitar.setAttribute("aria-hidden", "true");
          }
        });
      // Checkbox correspondiente del aside de filtros.
      if (!(desdeUrl && restaurados()))
        document
          .querySelectorAll<HTMLLabelElement>(".filters label[data-tipo]")
          .forEach((l) => {
            const input = l.querySelector<HTMLInputElement>(
              'input[type="checkbox"]',
            );
            if (input) input.checked = l.dataset.tipo === f;
          });
      // Etiqueta "· tipo: X" del toolbar.
      // Con catálogo vivo los chips de catalogo.js ya dicen el tipo activo.
      const label = document.getElementById("plp-tipo-activo");
      if (label && !document.querySelector("[data-cat-card]"))
        label.textContent = f && tipos[f] ? ` · tipo: ${tipos[f]}` : "";
      // Catálogo vivo: las casillas se marcaron a mano (sin "change"), así que se
      // avisa a public/catalogo.js para que vuelva a filtrar las tarjetas.
      document.dispatchEvent(new Event("catalogo:aplicar"));
    };

    // Al aplicar un tipo, el catálogo filtrado queda fuera de pantalla: la
    // página baja sola, lenta (no un salto) para que se vea que la tarjeta quedó
    // marcada arriba. Mismo recorrido que el riel de subcat.1 (tipos.js, nav
    // sticky descontado); si tipos.js aún no cargó, el scroll nativo sirve de red.
    let t: ReturnType<typeof setTimeout> | undefined;
    const bajarAlCatalogo = (respiro = 260, soloSiLlegada = false) => {
      const el = document.getElementById("catalogo");
      if (!el) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      clearTimeout(t);
      // Respiro breve para alcanzar a ver la tarjeta marcada antes de bajar.
      t = setTimeout(() => {
        // Se vuelve a preguntar al cumplirse el respiro: al regresar de una
        // ficha, el router de Next cambia la URL (y monta esta página) ANTES de
        // que llegue el popstate que marca el "atrás", así que al llamar aún
        // parecía una llegada nueva y bajaba al catálogo, pisando la altura que
        // PreviewRouter restauró (Carla, 2026-12-04).
        if (soloSiLlegada && window.__homeaPorHistorial?.()) return;
        if (window.__homeaScrollA && !reduce) window.__homeaScrollA(el, 8);
        else el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      }, respiro);
    };
    // Llegada con el filtro puesto: un respiro más largo para que la página
    // termine de pintar y se alcance a ver la tarjeta marcada antes de bajar.
    const alLlegar = () => {
      if (leerF() && !window.__homeaPorHistorial?.()) bajarAlCatalogo(700, true);
    };

    const onClick = (e: MouseEvent) => {
      // Respetar aperturas en pestaña nueva / clics modificados.
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      )
        return;
      const card = (e.target as Element).closest<HTMLAnchorElement>(
        ".tpg-card[data-f]",
      );
      if (!card) return;
      e.preventDefault();
      const f = card.dataset.f === leerF() ? null : card.dataset.f!;
      window.history.pushState(null, "", f ? `${base}?f=${f}` : base);
      sync(f);
      // Quitar el filtro no mueve la página: el usuario se queda donde está.
      if (f) bajarAlCatalogo();
    };

    let ultima = window.location.href;
    const onPop = () => {
      ultima = window.location.href;
      sync(leerF(), true);
    };
    // "homea:url" también salta con los replaceState internos del router de
    // Next: solo se baja si la URL cambió de verdad.
    const onUrl = () => {
      if (window.location.href === ultima) return;
      ultima = window.location.href;
      onPop();
      alLlegar();
    };

    sync(leerF(), true);
    alLlegar();
    // Fase de captura: PreviewRouter también escucha clics en <a> internas (en
    // burbuja) y, si llega primero, hace router.push → la página se vuelve a
    // renderizar como si recargara. Aquí se gana el turno y se previene el
    // default, que es la señal que PreviewRouter respeta para dejar pasar.
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop);
    // Navegación de Next a esta misma ruta (p. ej. el mega-menú sin ?f=): el
    // componente no se vuelve a montar; tipos.js avisa con "homea:url".
    window.addEventListener("homea:url", onUrl);
    return () => {
      clearTimeout(t);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("homea:url", onUrl);
    };
  }, [base, tipos]);

  return null;
}
