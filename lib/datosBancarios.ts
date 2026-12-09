import "server-only";

// datosBancarios.ts — las cuentas para pagar por transferencia que salen en la
// COTIZACIÓN FINAL (/c/<ref> con la etiqueta `cotizacion-final`; Carla, 2026-12-08).
//
// 🔒 El repo es público: los datos NO viven en el código. Se leen de la variable
// de entorno HOMEA_DATOS_BANCARIOS (en .env.local y en Vercel), una línea por
// dato con el formato "Etiqueta: valor". Una línea que empieza con "#" abre una
// cuenta nueva y es su título (por ejemplo "# Pesos" y "# Dólares"). En un .env de
// una sola línea, "|" también separa las líneas:
//
//   HOMEA_DATOS_BANCARIOS="# Pesos|Banco: …|Beneficiario: …|Cuenta: …|CLABE: …"
//
// Sin la variable, la cotización final dice que el ejecutivo comparte los datos.

export interface CuentaBancaria {
  titulo: string | null;
  datos: { etiqueta: string; valor: string }[];
}

export function cuentasBancarias(): CuentaBancaria[] {
  const crudo = process.env.HOMEA_DATOS_BANCARIOS?.trim();
  if (!crudo) return [];
  const cuentas: CuentaBancaria[] = [];
  let actual: CuentaBancaria | null = null;
  for (const linea of crudo.split(/\r?\n|\|/).map((l) => l.trim()).filter(Boolean)) {
    if (linea.startsWith("#")) {
      actual = { titulo: linea.replace(/^#+\s*/, "") || null, datos: [] };
      cuentas.push(actual);
      continue;
    }
    const corte = linea.indexOf(":");
    if (corte <= 0) continue;
    if (!actual) {
      actual = { titulo: null, datos: [] };
      cuentas.push(actual);
    }
    actual.datos.push({ etiqueta: linea.slice(0, corte).trim(), valor: linea.slice(corte + 1).trim() });
  }
  return cuentas.filter((c) => c.datos.length);
}
