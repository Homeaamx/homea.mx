"use client";

// BotonCompletar — acepta la sugerencia en gris de los buscadores en pantallas
// táctiles, donde el teclado no tiene Tab ni flecha → (Carla, 2026-12-31). Lo
// usan BuscadorOverlay y GuiaSearch; con ratón y teclado no se muestra (CSS).

import type { MouseEvent } from "react";

export const esTactil = () => window.matchMedia("(hover: none) and (pointer: coarse)").matches;

/** ¿El toque cayó sobre el tramo gris? (a la derecha de lo ya escrito). */
export function tocoSugerencia(e: MouseEvent<HTMLInputElement>, claseEscrito: string): boolean {
  const escrito = e.currentTarget.parentElement?.querySelector(claseEscrito);
  return Boolean(escrito) && esTactil() && e.clientX > escrito!.getBoundingClientRect().right;
}

export default function BotonCompletar({ texto, onCompletar }: { texto: string; onCompletar: () => void }) {
  return (
    <button
      type="button"
      className="completar-tactil"
      aria-label={`Completar: ${texto}`}
      // Sin esto el campo pierde el foco y el teclado se esconde.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onCompletar}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 12h15M13 6l6 6-6 6" />
      </svg>
    </button>
  );
}
