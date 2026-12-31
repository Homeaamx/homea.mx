// tolerancia.ts — búsqueda tolerante de todo el sitio (Carla, 2026-12-31): la
// gente escribe "subzero", "kitchen aid", "geprofile" o "brilking". Aquí se
// lleva lo tecleado al nombre real antes de buscar. Lo usan la lupa y las fichas
// (lib/shopify/buscar.ts) y Guías (GuiaSearch). Las páginas en HTML (Marcas,
// Garantías, Preguntas, filtro de marca) usan la misma idea en
// public/v2.js → window.homeaFiltrar.

/** Minúsculas, sin acentos ni signos ni espacios: "Sub-Zero" → "subzero". */
export const compacto = (t: string) =>
  t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Cómo suena en español: "Thermador" ≈ "termador", "Jacuzzi" ≈ "yacusi". */
const sonido = (c: string) =>
  c
    .replace(/ph/g, "f")
    .replace(/h/g, "")
    .replace(/ck|qu|[kq]/g, "c")
    .replace(/z/g, "s")
    .replace(/v/g, "b")
    .replace(/ll|j/g, "y")
    .replace(/(.)\1+/g, "$1");

/** Distancia de edición; dos letras volteadas cuentan como un solo error. */
export function distancia(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + costo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

export interface Termino {
  txt: string;
  /** compacto(txt) */
  c: string;
  /** sonido(c) */
  s: string;
  /** Marca: se le permite un error aunque sea corta ("mile" → Miele). */
  marca: boolean;
}

export function termino(txt: string, marca = false): Termino {
  const c = compacto(txt);
  return { txt, c, s: sonido(c), marca };
}

const partir = (t: string) => t.trim().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Lo que falta de `nombre` tras sus primeros `n` caracteres con valor ("Sub-Zero", 4 → "ero"). */
export function resto(nombre: string, n: number): string {
  let vistos = 0;
  for (let i = 0; i < nombre.length; i++) {
    if (vistos >= n) return nombre.slice(i);
    if (compacto(nombre[i])) vistos++;
  }
  return "";
}

/**
 * Marcas escritas juntas, separadas o a medias, sin errores de dedo:
 * "subzero refri" → "Sub-Zero refri", "kitchen aid" → "KitchenAid", "subz" →
 * "Sub-Zero" + "ero" por completar. null si no hay nada que cambiar.
 */
export function unirMarca(consulta: string, marcas: Termino[]): { consulta: string; falta: string | null } | null {
  const pal = partir(consulta);
  for (let k = Math.min(3, pal.length); k >= 1; k--) {
    for (let i = 0; i + k <= pal.length; i++) {
      const c = compacto(pal.slice(i, i + k).join(""));
      if (c.length < 3) continue;
      const alFinal = i + k === pal.length && !/\s$/.test(consulta);
      const m = marcas.find((x) => x.c === c) ?? (alFinal ? marcas.find((x) => x.c.startsWith(c)) : undefined);
      if (!m) continue;
      // Ya viene como el nombre ("sub zero", "kitchen"): la búsqueda normal lo encuentra.
      const natural = partir(m.txt).map(compacto).join(" ");
      if (natural.startsWith(pal.slice(i, i + k).map(compacto).join(" "))) continue;
      return {
        consulta: [...pal.slice(0, i), m.txt, ...pal.slice(i + k)].join(" "),
        falta: m.c === c ? null : resto(m.txt, c.length),
      };
    }
  }
  return null;
}

/** El término más parecido a `c`, o null si ninguno está lo bastante cerca. */
function parecido(c: string, vocabulario: Termino[]): Termino | null {
  if (c.length < 4 || /\d/.test(c)) return null;
  const s = sonido(c);
  let mejor: Termino | null = null;
  let menor = Infinity;
  for (const t of vocabulario) {
    if (Math.abs(t.c.length - c.length) > 2 || t.c.length < 4) continue;
    const tope = c.length >= 9 ? 2 : c.length >= 5 || t.marca ? 1 : 0;
    const d = Math.min(distancia(c, t.c), s === t.s ? 0.5 : distancia(s, t.s) + 0.5);
    // A igual parecido manda el que empieza con la misma letra y, luego, la marca.
    const puntos = d + (t.c[0] === c[0] ? 0 : 0.3) - (t.marca ? 0.1 : 0);
    if (d <= tope + (s === t.s ? 0.5 : 0) && puntos < menor) {
      mejor = t;
      menor = puntos;
    }
  }
  return mejor;
}

/**
 * Corrige errores de dedo palabra por palabra ("brilking" → "Broil King",
 * "refrijerador" → "refrigerador"). Lo que ya se conoce no se toca. null si no
 * hay nada que corregir.
 */
export function corregir(consulta: string, vocabulario: Termino[]): string | null {
  const pal = partir(consulta);
  const salida: string[] = [];
  let cambio = false;
  for (let i = 0; i < pal.length; ) {
    let avance = 0;
    for (let k = Math.min(3, pal.length - i); k >= 1 && !avance; k--) {
      const c = compacto(pal.slice(i, i + k).join(""));
      // Conocida (o el inicio de una conocida): se queda como está.
      if (k === 1 && (c.length < 4 || vocabulario.some((t) => t.c.startsWith(c)))) break;
      const t = parecido(c, k === 1 ? vocabulario : vocabulario.filter((x) => x.marca));
      if (!t || t.c === c) continue;
      salida.push(t.txt);
      cambio = true;
      avance = k;
    }
    if (!avance) {
      salida.push(pal[i]);
      avance = 1;
    }
    i += avance;
  }
  return cambio ? salida.join(" ") : null;
}
