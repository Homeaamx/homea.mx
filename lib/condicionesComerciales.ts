// condicionesComerciales.ts — las cláusulas que van al pie de la pre-cotización,
// después de los totales (Carla, 2026-12-08; fuente: la hoja 2 de la cotización
// formal de SAE, Downloads/COT.pdf).
//
// Versión revisada para la web. Cambios contra la hoja de SAE:
//   · Sin la cláusula 5 (cuenta bancaria, beneficiario, CLABE, SWIFT): el repo es
//     público y un documento que cualquiera genera no debe llevar datos para
//     depositar. En su lugar, la cláusula de formas de pago dice que los datos
//     bancarios solo los da el ejecutivo (aviso contra fraudes).
//   · Ligas de OXATIS (homea.mx/Files/…, homea.com/garantias.html) → páginas del
//     sitio nuevo. El contrato de instalación aún no está publicado aquí: lo manda
//     el ejecutivo.
//   · Flete: se agrega la recolección sin costo en la bodega de Querétaro y que el
//     ejecutivo cotiza el flete antes del envío.
//   · Ortografía y redacción ("San Miguel de Allende", mayúsculas, puntuación).
//   · 2026-12-08 (Carla): tipo de cambio = el que indique el proveedor (DOF o el
//     suyo); se quitó "Precios cotizados no aplican con tarjeta de crédito"
//     porque los precios web ya incluyen el descuento para pago con tarjeta.
// Lo que va entre **…** sale en negritas (components/ConNegritas.tsx).

export interface Clausula {
  titulo: string;
  texto: string;
}

export const CLAUSULAS: Clausula[] = [
  {
    titulo: "Precios",
    texto:
      "Válidos hasta la fecha de vigencia indicada en esta pre-cotización. Es un documento informativo: tu ejecutivo confirma precios, existencias y tiempos de entrega en la cotización formal.",
  },
  { titulo: "Anticipos", texto: "No se aceptan anticipos ni pagos parciales." },
  { titulo: "Moneda", texto: "Cotización válida únicamente en la moneda cotizada." },
  {
    titulo: "Formas de pago",
    texto:
      "Se aceptan depósitos bancarios en efectivo o transferencia. No se aceptan cheques de bancos extranjeros ni pagos de dólares en efectivo. **Los datos bancarios te los proporciona únicamente tu ejecutivo de ventas**; no realices pagos a cuentas que recibas por otro medio.",
  },
  {
    // Carla, 2026-12-08: el que indique el proveedor (DOF o el suyo), ya no Santander.
    titulo: "Tipo de cambio",
    texto:
      "Para cotizaciones en dólares o euros se aplica el tipo de cambio que indique el proveedor de la marca: el publicado en el Diario Oficial de la Federación (DOF) o el que el propio proveedor determine.",
  },
  {
    titulo: "Cancelación de pedidos",
    texto: "No se aceptan cancelaciones de pedidos de productos de importación que ya hayan sido pagados.",
  },
  {
    titulo: "Almacenaje",
    texto:
      "El almacenaje temporal en nuestra bodega de Querétaro está incluido por 1 mes. Los almacenajes extendidos pueden tener un costo de $300.00 pesos por m² más IVA al mes.",
  },
  {
    titulo: "Flete",
    texto:
      "El flete está incluido en **Querétaro y San Miguel de Allende**; para otros destinos puede aplicar un costo, que tu ejecutivo te cotiza antes del envío. También puedes **recoger sin costo en nuestra bodega de Querétaro**. Agenda tu entrega con 3 semanas de anticipación.",
  },
  {
    titulo: "Descarga y entrega de mercancía",
    texto:
      "Incluye la entrega a nivel de piso (planta baja) con apoyo de 1 persona del equipo HOMEA. Si se necesita más apoyo, es responsabilidad del cliente conseguir manos para recibir la mercancía. No contempla maniobras especiales como subir por escaleras, desmontar puertas o volar equipos; si son necesarias, se cotizan por separado. Antes de programar la entrega, el cliente debe enviar fotografías y videos de la ruta de acceso y del área de instalación, y las medidas (ancho y alto) de las puertas o portones por donde pasará el equipo. Si se usará elevador, también se requieren las medidas de la cabina y de sus puertas, y su capacidad de carga (algunos equipos pesan hasta 400 kg). El tiempo máximo de descarga por camión es de dos horas; cada hora adicional se factura según la tarifa vigente.",
  },
  {
    titulo: "Devoluciones",
    texto: "No se aceptan devoluciones de productos entregados a conformidad del cliente.",
  },
  {
    titulo: "Productos dañados",
    texto:
      "Al recibir la mercancía, abre la caja y graba un video como evidencia de que el producto llegó en buen estado, y envíalo a tu ejecutivo. Si el producto presenta daños, notifícalo de inmediato con fotografías y un video donde se vea claramente el daño, junto con la etiqueta del código de barras, el modelo y el número de serie. En ese caso, el equipo debe devolverse en ese momento al transporte que lo entregó, anotando en la remisión «Se devuelve mercancía por producto en mal estado» y conservando una copia firmada. No permitas que el transporte se retire antes de revisar el producto. Conserva los empaques originales hasta que el equipo esté instalado y se verifique que funciona correctamente.",
  },
  {
    titulo: "Instalaciones",
    texto:
      "Para programar cualquier instalación, el cliente debe firmar el Contrato para la instalación de equipos de cocina, baño y terraza junto con su cocinero, arquitecto o contratista; tu ejecutivo te lo envía. Algunas marcas incluyen la instalación sin costo (únicamente mano de obra), otras la ofrecen con costo adicional y las de gama económica generalmente no la incluyen. Considera un posible costo adicional de viáticos. Más detalles en www.homea.mx/garantias-instalacion.",
  },
  {
    titulo: "Clavijas y reguladores de voltaje",
    texto:
      "Algunos modelos de estufas, hornos, centros de lavado, secadoras eléctricas y otros equipos pueden no incluir clavija de conexión. Además, ciertas marcas condicionan la garantía de los equipos de refrigeración a que tengan un regulador de voltaje instalado correctamente.",
  },
  {
    titulo: "Garantías",
    texto:
      "El periodo de garantía varía según la marca y se gestiona directamente con el centro de servicio correspondiente. Consulta los detalles de cada marca en www.homea.mx/garantias-instalacion. Es indispensable contar con la factura de compra para solicitar cualquier servicio en garantía.",
  },
];

/**
 * Las cláusulas de la cotización FINAL (la que el vendedor ajusta en Shopify):
 * iguales, salvo la de precios, que en la pre-cotización la llama "documento
 * informativo".
 */
export function clausulasDe(final: boolean): Clausula[] {
  if (!final) return CLAUSULAS;
  return CLAUSULAS.map((c) =>
    c.titulo === "Precios"
      ? { ...c, texto: "Válidos hasta la fecha de vigencia indicada en esta cotización. Después de esa fecha tu ejecutivo los confirma de nuevo." }
      : c,
  );
}
