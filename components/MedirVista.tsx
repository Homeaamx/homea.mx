"use client";

// MedirVista — avisa "vio este producto" (view_item → ViewContent de Meta) al
// montar la ficha. La ficha es HTML del servidor; este componente solo mide.

import { useEffect } from "react";
import { medir, type DatosMedidos } from "@/lib/medicion";

// En desarrollo React monta dos veces: la misma ficha no cuenta doble.
let ultima = { sku: "", t: 0 };

export default function MedirVista({ datos }: { datos: DatosMedidos }) {
  const sku = datos.sku ?? "";
  useEffect(() => {
    const ahora = Date.now();
    if (ultima.sku === sku && ahora - ultima.t < 2000) return;
    ultima = { sku, t: ahora };
    medir("view_item", datos);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- una vez por ficha
  }, [sku]);
  return null;
}
