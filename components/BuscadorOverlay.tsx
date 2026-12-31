"use client";

// BuscadorOverlay — buscador de catálogo de la lupa del nav.
//
// Doctrina: la lupa NO navega. Abre una capa sobre la página en la que está el
// usuario, con autocompletado contra el catálogo de Shopify (/api/buscar) y
// cierre por Esc, clic fuera o ×. La página de abajo no pierde su estado.
//
// El nav se inyecta como HTML del preview (layout.tsx → dangerouslySetInnerHTML),
// así que el disparador se engancha con un listener delegado sobre
// `a.nav-ic-search` en vez de con un onClick de React.
//
// Cada fila muestra lo que el usuario necesita para reconocer el modelo de un
// vistazo: imagen, marca, nombre corto, SKU y precio CON IVA en su moneda.
// Los productos con ficha publicada abren su PDP; el resto —catálogo todavía en
// migración— resuelve por WhatsApp con el SKU ya escrito, que es el modelo de
// lead del sitio.
//
// Arriba de las piezas van las categorías, tipos y marcas que responden a la
// búsqueda (también las marcas con catálogo en PDF): así siempre se llega a
// algún lado. Si no hay nada, se dice tal cual (Carla, 2026-10-21).
//
// Vista (Carla, 2026-10-23): tarjetas como el resto del sitio y sin scroll. Hasta
// 3 categorías con foto (subcategorías primero) y 4 piezas; sin categorías, 6
// piezas por página (lo decide lib/shopify/buscar.ts). Las flechas paginan.

import Image from "next/image";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import type { Destino } from "@/lib/buscarDestinos";
import type { ResultadoBusqueda } from "@/lib/catalogo";
import { whatsappHref } from "@/lib/whatsapp";

import BotonCompletar, { esTactil, tocoSugerencia } from "./BotonCompletar";

const MIN_CARACTERES = 2;
const DEBOUNCE_MS = 160;

/** Respuesta de /api/buscar tal como la consume la capa. */
interface Respuesta {
  resultados?: ResultadoBusqueda[];
  destinos?: Destino[];
  total?: number;
  paginas?: number;
  porPagina?: number;
  pagina?: number;
  sugerencia?: string | null;
  correccion?: string | null;
}

/**
 * Rendimiento (Carla, 2026-12-14: "tarda 5-6 s"):
 *   · Memoria de la sesión: una búsqueda ya hecha (borrar una letra, volver a una
 *     página) se pinta al instante, sin ir al servidor.
 *   · Calentar: al acercar el cursor a la lupa o al abrir la capa se despierta la
 *     función de /api/buscar (en Vercel se duerme tras unos minutos sin uso y la
 *     primera búsqueda pagaba el arranque en frío).
 *   · Fotos de Shopify directo de su CDN (ya vienen al tamaño de la tarjeta) y sin
 *     carga diferida: antes pasaban por el optimizador de Vercel y esperaban a que
 *     la tarjeta entrara en pantalla.
 */
const MEMORIA_MAX = 60;
const memoria = new Map<string, Respuesta>();
let calentado = false;

function calentar() {
  if (calentado) return;
  calentado = true;
  // `calentar=1` no pasa por la caché del CDN (no-store): así sí despierta la función.
  void fetch("/api/buscar?calentar=1", { cache: "no-store" }).catch(() => {
    calentado = false;
  });
}

/** Las fotos de Shopify ya llegan redimensionadas por su CDN (`?width=`). */
const esDeShopify = (src: string) => src.startsWith("https://cdn.shopify.com/");
/** Si la ficha no llega en este tiempo, la capa se cierra igual (red caída, etc.). */
const ESPERA_MAXIMA_MS = 20000;

function destinoDe(r: ResultadoBusqueda): { href: string; externo: boolean } {
  if (r.ficha) return { href: r.ficha, externo: false };
  return {
    href: whatsappHref(
      `¡Hola! Me interesa el ${r.marca} ${r.nombre} (modelo ${r.sku}). ¿Me pueden cotizar?`,
    ),
    externo: true,
  };
}

export default function BuscadorOverlay() {
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState("");
  const [resultados, setResultados] = useState<ResultadoBusqueda[]>([]);
  const [destinos, setDestinos] = useState<Destino[]>([]);
  const [total, setTotal] = useState(0);
  const [paginas, setPaginas] = useState(1);
  const [pagina, setPagina] = useState(1);
  /** Tamaño de página que reporta el servidor: se usa para rellenar la última
   *  con huecos y que el panel no encoja al llegar al final. */
  const [porPagina, setPorPagina] = useState(0);
  // Autocompletado en línea. Se guarda JUNTO CON la consulta que lo originó: la
  // respuesta llega con retraso y, si el usuario ya tecleó más, el tramo gris
  // sobrante mentiría. Solo se pinta cuando `para` coincide con lo escrito ahora.
  const [sugerencia, setSugerencia] = useState<{ para: string; texto: string } | null>(null);
  /** Lo que se entendió cuando lo tecleado traía un error ("brilking" → "Broil King"). */
  const [correccion, setCorreccion] = useState<{ para: string; texto: string } | null>(null);
  const [desbordado, setDesbordado] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [cursor, setCursor] = useState(-1);
  // Ficha que se está abriendo (SKU). La capa NO se cierra al dar clic en una
  // pieza (2026-12-11): se queda con la tarjeta marcada y "Abriendo ficha…" hasta
  // que la página nueva llega, para que nunca parezca que el clic no hizo nada.
  const [abriendo, setAbriendo] = useState<string | null>(null);
  const abriendoRef = useRef<string | null>(null);
  const pathname = usePathname();

  const inputRef = useRef<HTMLInputElement>(null);
  const listaRef = useRef<HTMLDivElement>(null);
  // Aborta la petición en vuelo al teclear otra letra: sin esto, una respuesta
  // lenta de hace 3 teclas puede pisar la que ya se está mostrando.
  const peticionRef = useRef<AbortController | null>(null);

  // Al cerrar se borra la búsqueda (Carla, 2026-10-23): la próxima vez que se
  // abre la lupa arranca en blanco, sin la consulta ni los resultados de antes.
  const cerrar = useCallback(() => {
    peticionRef.current?.abort();
    abriendoRef.current = null;
    setAbriendo(null);
    setAbierto(false);
    setCursor(-1);
    setQ("");
    setPagina(1);
    setResultados([]);
    setDestinos([]);
    setTotal(0);
    setPaginas(1);
    setSugerencia(null);
    setCargando(false);
  }, []);

  /* ---- Llegó la ficha que se estaba abriendo: ahora sí se cierra ---- */
  useEffect(() => {
    if (abriendoRef.current) cerrar();
  }, [pathname, cerrar]);

  useEffect(() => {
    if (!abriendo) return;
    const t = setTimeout(cerrar, ESPERA_MAXIMA_MS);
    return () => clearTimeout(t);
  }, [abriendo, cerrar]);

  /** Clic en una pieza: la navegación la hace PreviewRouter (router.push); aquí
   *  solo se marca la tarjeta. WhatsApp, pestaña nueva o la misma página: se
   *  cierra como antes. */
  function abrirFicha(e: React.MouseEvent<HTMLAnchorElement>, sku: string, externo: boolean) {
    const nuevaPestana = e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
    const mismaRuta = new URL(e.currentTarget.href, window.location.href).pathname === window.location.pathname;
    if (externo || nuevaPestana || mismaRuta) {
      cerrar();
      return;
    }
    abriendoRef.current = sku;
    setAbriendo(sku);
  }

  /* ---- Disparadores: lupa del nav (delegado) y ⌘K / Ctrl+K ---- */
  useEffect(() => {
    function onClick(e: MouseEvent) {
      const lupa = (e.target as HTMLElement | null)?.closest?.("a.nav-ic-search");
      if (!lupa) return;
      e.preventDefault();
      setAbierto(true);
    }
    function onAcercar(e: PointerEvent) {
      if ((e.target as HTMLElement | null)?.closest?.("a.nav-ic-search")) calentar();
    }
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setAbierto((v) => !v);
      }
    }
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerover", onAcercar);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerover", onAcercar);
    };
  }, []);

  /* ---- Foco y bloqueo de scroll mientras la capa está abierta ---- */
  useEffect(() => {
    if (!abierto) return;
    calentar();
    const previo = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // rAF: el input existe pero aún no está pintado en el mismo tick.
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      document.body.style.overflow = previo;
      cancelAnimationFrame(id);
    };
  }, [abierto]);

  /* ---- ¿El texto ya no cabe en el campo? ---- */
  useEffect(() => {
    const el = inputRef.current;
    if (el) setDesbordado(el.scrollWidth > el.clientWidth + 1);
  }, [q, abierto]);

  /* ---- Autocompletado ---- */
  useEffect(() => {
    if (!abierto) return;
    const consulta = q.trim();

    if (consulta.length < MIN_CARACTERES) {
      peticionRef.current?.abort();
      setResultados([]);
      setDestinos([]);
      setTotal(0);
      setPaginas(1);
      setSugerencia(null);
      setCargando(false);
      return;
    }

    const aplicar = (data: Respuesta) => {
      setResultados(data.resultados ?? []);
      setDestinos(data.destinos ?? []);
      setTotal(data.total ?? 0);
      setPaginas(data.paginas ?? 1);
      setPorPagina(data.porPagina ?? 0);
      // El servidor acota la página al rango válido; se acepta su veredicto
      // para que el número del pie nunca muestre una página que no existe.
      if (data.pagina && data.pagina !== pagina) setPagina(data.pagina);
      setSugerencia(data.sugerencia ? { para: q, texto: data.sugerencia } : null);
      setCorreccion(data.correccion ? { para: q, texto: data.correccion } : null);
      setCursor(-1);
    };

    // Ya buscada en esta visita: se pinta al instante, sin esperar ni ir al servidor.
    const clave = `${q}\u0000${pagina}`;
    const guardada = memoria.get(clave);
    if (guardada) {
      peticionRef.current?.abort();
      aplicar(guardada);
      setCargando(false);
      return;
    }

    setCargando(true);
    const t = setTimeout(async () => {
      peticionRef.current?.abort();
      const ctrl = new AbortController();
      peticionRef.current = ctrl;
      try {
        // Se manda `q` TAL CUAL (sin recortar): la sugerencia se corta por
        // índice de carácter, así que un espacio de más desalinearía el ghost.
        const res = await fetch(`/api/buscar?q=${encodeURIComponent(q)}&p=${pagina}`, {
          signal: ctrl.signal,
        });
        const data: Respuesta = await res.json();
        if (res.ok) {
          memoria.set(clave, data);
          if (memoria.size > MEMORIA_MAX) memoria.delete(memoria.keys().next().value!);
        }
        aplicar(data);
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          setResultados([]);
          setDestinos([]);
          setTotal(0);
          setPaginas(1);
          setSugerencia(null);
        }
      } finally {
        // El abort de una petición vieja no debe apagar el spinner de la nueva.
        if (!ctrl.signal.aborted) setCargando(false);
      }
    }, DEBOUNCE_MS);

    return () => clearTimeout(t);
  }, [q, pagina, abierto]);

  /** Tramo gris vigente, o "" si la sugerencia ya no corresponde a lo escrito. */
  const propuesta = sugerencia && sugerencia.para === q ? sugerencia.texto : "";
  // Con texto largo el input hace scroll para seguir al cursor y el ghost no
  // (es un span estático): dejarían de coincidir. Se oculta antes que mentir.
  const fantasma = desbordado ? "" : propuesta;

  /** Toda escritura vuelve a la página 1: paginar sobre otra consulta no tiene
   *  sentido y dejaría al usuario en la página 7 de unos resultados nuevos. */
  function escribir(valor: string) {
    setQ(valor);
    setPagina(1);
  }

  function aceptarSugerencia() {
    if (!fantasma) return;
    escribir(q + fantasma);
    setSugerencia(null);
  }

  function irA(destino: number) {
    setPagina(Math.min(Math.max(1, destino), paginas));
  }

  /* ---- Teclado dentro de la capa ---- */
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      cerrar();
      return;
    }

    // Tab y → completan lo sugerido, como en la barra del navegador. La flecha
    // solo cuando el cursor ya está al final: si no, se rompe mover el cursor.
    if (fantasma && (e.key === "Tab" || e.key === "ArrowRight")) {
      const alFinal = inputRef.current?.selectionStart === q.length;
      if (e.key === "Tab" || alFinal) {
        e.preventDefault();
        aceptarSugerencia();
        return;
      }
    }

    // Táctil: "buscar" del teclado lo guarda para dejar ver los resultados.
    if (e.key === "Enter" && cursor < 0 && esTactil()) {
      inputRef.current?.blur();
      return;
    }

    if (filas === 0) return;

    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const paso = e.key === "ArrowDown" ? 1 : -1;
      const siguiente = (cursor + paso + filas + 1) % (filas + 1);
      setCursor(siguiente === filas ? -1 : siguiente);
      return;
    }
    if (e.key === "Enter" && cursor >= 0) {
      e.preventDefault();
      const el = listaRef.current?.querySelectorAll<HTMLAnchorElement>("a.bsc-row")[cursor];
      el?.click();
    }
  }

  // Categorías y marcas solo en la primera página de piezas.
  const lugares = pagina === 1 ? destinos : [];
  /** Filas navegables con ↑↓: lugares primero, luego piezas (mismo orden del DOM). */
  const filas = lugares.length + resultados.length;

  if (!abierto) return null;

  const consulta = q.trim();
  const sinResultados =
    consulta.length >= MIN_CARACTERES && !cargando && resultados.length === 0 && destinos.length === 0;

  // La última página casi nunca viene llena. Sin relleno, el panel encogería al
  // llegar a ella y el paginador saltaría hacia arriba justo cuando el usuario
  // va a hacer clic en «anterior».
  const faltantes = paginas > 1 ? Math.max(0, porPagina - resultados.length) : 0;
  const huecos = Array.from({ length: faltantes }, (_, i) => i);

  return (
    <div
      className="bsc-scrim"
      role="dialog"
      aria-modal="true"
      aria-label="Buscar en el catálogo"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) cerrar();
      }}
    >
      <div className="bsc-panel" onKeyDown={onKeyDown}>
        <button type="button" className="bsc-close" onClick={cerrar} aria-label="Cerrar buscador">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <line x1="5" y1="5" x2="19" y2="19" />
            <line x1="19" y1="5" x2="5" y2="19" />
          </svg>
        </button>

        <div className="bsc-bar">
          <span className="bsc-lupa" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="7" />
              <line x1="16.5" y1="16.5" x2="21" y2="21" />
            </svg>
          </span>
          <span className="bsc-campo">
            {/* Ghost: reproduce lo tecleado en transparente para que el tramo
                sugerido caiga justo después, alineado al carácter. */}
            <span className="bsc-ghost" aria-hidden="true">
              <span className="bsc-ghost-esc">{q}</span>
              {fantasma}
            </span>
            <input
              ref={inputRef}
              className="bsc-input"
              type="search"
              value={q}
              onChange={(e) => escribir(e.target.value)}
              enterKeyHint="search"
              onClick={(e) => {
                if (fantasma && tocoSugerencia(e, ".bsc-ghost-esc")) aceptarSugerencia();
              }}
              placeholder={
                // En teléfono, la versión corta: la larga se cortaba en el campo.
                window.matchMedia("(max-width: 640px)").matches
                  ? "Modelo, marca o tipo"
                  : 'Busca por modelo, marca o tipo. Ej. PGP96KMTI0 o "Parrilla de gas"'
              }
              aria-label="Buscar productos"
              // El ghost lo anuncia el lector de pantalla por aquí, no por el
              // <span>, que va aria-hidden para no leer el texto dos veces.
              aria-description={fantasma ? `Sugerencia: ${q}${fantasma}` : undefined}
              autoComplete="off"
              spellCheck={false}
            />
          </span>
          {fantasma && !abriendo && <BotonCompletar texto={q + fantasma} onCompletar={aceptarSugerencia} />}
          {abriendo ? (
            <span className="bsc-count" role="status">Abriendo ficha…</span>
          ) : (
            cargando && <span className="bsc-count">Buscando…</span>
          )}
        </div>

        <div className="bsc-body">
          {correccion && correccion.para === q && (
            <p className="busca-correccion">
              Resultados de{" "}
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => escribir(correccion.texto)}>
                {correccion.texto}
              </button>
            </p>
          )}
          {/* Sin instrucción de arranque: el placeholder ya dice qué escribir y
              repetirlo debajo solo llenaba la capa de texto. */}
          {sinResultados && (
            <div className="bsc-vacio">
              <p className="bsc-hint">No se encontraron resultados de búsqueda.</p>
              <a
                className="arrow-link"
                href={whatsappHref(
                  `¡Hola! Busco «${consulta}» y no lo encontré en el sitio. ¿Me pueden ayudar?`,
                )}
                target="_blank"
                rel="noopener"
                data-track="whatsapp_click"
                data-label="buscador_sin_resultados"
              >
                Pregúntale a un especialista <span className="ln" />
                <span className="ar">→</span>
              </a>
            </div>
          )}

          {filas > 0 && (
            <div className={`bsc-lista${abriendo ? " is-abriendo" : ""}`} ref={listaRef} role="listbox">
              {lugares.length > 0 && (
                <section className="bsc-sec">
                  <h3 className="bsc-sec-tit">Categorías sugeridas</h3>
                  <div className="bsc-cats">
                    {lugares.map((d, i) => {
                      const [grupo, ...resto] = d.titulo.split(" · ");
                      const titulo = resto.length ? resto.join(" · ") : grupo;
                      const antetitulo = resto.length ? grupo : d.clase;
                      return (
                        <a
                          key={`${d.clase}-${d.href}-${d.titulo}`}
                          className={`bsc-row bsc-cat${i === cursor ? " is-cursor" : ""}`}
                          href={d.href}
                          role="option"
                          aria-selected={i === cursor}
                          onClick={cerrar}
                        >
                          <span className={`bsc-cat-img${d.clase === "Marca" ? " is-logo" : ""}`}>
                            {d.imagen ? (
                              <Image src={d.imagen} alt="" width={96} height={72} sizes="96px" loading="eager" />
                            ) : (
                              <span className="bsc-thumb-ph" aria-hidden="true" />
                            )}
                          </span>
                          <span className="bsc-cat-txt">
                            <span className="bsc-marca">{antetitulo}</span>
                            <span className="bsc-cat-tit">{titulo}</span>
                          </span>
                          <span className="bsc-ir" aria-hidden="true">→</span>
                        </a>
                      );
                    })}
                  </div>
                </section>
              )}
              {resultados.length > 0 && (
                <section className="bsc-sec">
                  <h3 className="bsc-sec-tit">
                    Productos
                    <span className="bsc-sec-num figures">
                      {total} {total === 1 ? "resultado" : "resultados"}
                    </span>
                  </h3>
                  <div className="bsc-grid">
                    {resultados.map((r, j) => {
                      const i = lugares.length + j;
                      const { href, externo } = destinoDe(r);
                      return (
                        <a
                          key={r.sku}
                          className={`bsc-row bsc-card${i === cursor ? " is-cursor" : ""}${abriendo === r.sku ? " is-abriendo" : ""}`}
                          href={href}
                          role="option"
                          aria-selected={i === cursor}
                          aria-busy={abriendo === r.sku || undefined}
                          onClick={(e) => abrirFicha(e, r.sku, externo)}
                          {...(externo
                            ? {
                                target: "_blank",
                                rel: "noopener",
                                "data-track": "whatsapp_click",
                                "data-label": `buscador_${r.sku}`,
                              }
                            : {})}
                        >
                          <span className="bsc-thumb">
                            {r.imagen ? (
                              // next/image y no <img>: los packshots pesan hasta 4.4 MB;
                              // Next entrega una versión del tamaño en que se pinta.
                              <Image
                                src={r.imagen}
                                alt=""
                                width={128}
                                height={128}
                                sizes="128px"
                                loading="eager"
                                unoptimized={esDeShopify(r.imagen)}
                              />
                            ) : (
                              <span className="bsc-thumb-ph" aria-hidden="true" />
                            )}
                          </span>
                          <span className="bsc-datos">
                            <span className="bsc-marca">
                              {r.marca}
                              {r.serie && <span className="bsc-serie"> · {r.serie}</span>}
                            </span>
                            <span className="bsc-nombre">{r.nombre}</span>
                            <span className="bsc-sku figures">{r.sku}</span>
                          </span>
                          <span className="bsc-precio figures">
                            <span className="bsc-moneda">{r.moneda}</span>
                            <span className="bsc-cifra">${r.precio}</span>
                            <span className="bsc-iva">IVA incluido</span>
                            {r.enStock !== undefined && (
                              <span className={`bsc-disp ${r.enStock ? "is-stock" : "is-pedido"}`}>
                                {r.enStock ? "En stock" : "Bajo pedido"}
                              </span>
                            )}
                          </span>
                        </a>
                      );
                    })}
                    {/* Huecos de relleno en la última página: el panel no cambia de
                        alto al paginar. Mismo esqueleto que una tarjeta, invisible. */}
                    {huecos.map((n) => (
                      <span className="bsc-row bsc-card bsc-row--hueco" key={`hueco-${n}`} aria-hidden="true">
                        <span className="bsc-thumb" />
                      </span>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>

        {filas > 0 && (
          <div className="bsc-pie">
            {/* Solo tab y esc: ↑↓ y ↵ siguen funcionando, pero anunciarlos
                llenaba el pie de instrucciones que nadie lee. */}
            <span className="bsc-teclas">
              {fantasma && (
                <>
                  <kbd>tab</kbd> para completar ·{" "}
                </>
              )}
              <kbd>esc</kbd> para cerrar
            </span>
            {paginas > 1 && (
              <span className="bsc-pager">
                <button
                  type="button"
                  className="bsc-pg"
                  onClick={() => irA(pagina - 1)}
                  disabled={pagina === 1}
                  aria-label="Página anterior"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <polyline points="15 5 8 12 15 19" />
                  </svg>
                </button>
                <span className="bsc-pg-num figures" aria-live="polite">
                  Página <b>{pagina}</b> de {paginas}
                </span>
                <button
                  type="button"
                  className="bsc-pg"
                  onClick={() => irA(pagina + 1)}
                  disabled={pagina === paginas}
                  aria-label="Página siguiente"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <polyline points="9 5 16 12 9 19" />
                  </svg>
                </button>
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
