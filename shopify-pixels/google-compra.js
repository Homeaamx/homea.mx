// Píxel de Google (GA4) para el pago de Shopify (HOMEA) — evento purchase.
//
// Dónde va: Shopify → Configuración → Eventos del cliente → Agregar píxel personalizado,
// con el nombre "Google Purchase HOMEA" y permiso **Analítica**. Se pega TODO este archivo.
// Pasos y cómo comprobarlo: docs/DIA-DE-MIGRACION.md, paso A3b.
//
// Por qué código propio y no la app "Google & YouTube" (2026-12-07): la app pide
// conectar Merchant Center y reclamar ahí el dominio de la tienda de Shopify, y sus
// productos enlazarían a Shopify y no a las fichas de www.homea.mx. Para medir la compra
// basta esto: GA4 recibe `purchase` y Google Ads lo IMPORTA de GA4 como conversión
// (Ads → Conversiones → Nueva → Importar → GA4 → purchase), sin etiqueta extra.
//
// La etiqueta se carga con el ID combinado AW-10961935119: G-RHTB1WW5ZN vive dentro de
// ella (gtag/js?id=G-… responde 404), igual que en app/layout.tsx.
// Para que la compra quede en la MISMA visita que empezó en www.homea.mx, se leen las
// cookies `_ga` y `_ga_RHTB1WW5ZN`, que comparten www.homea.mx y checkout.homea.mx.
// item_id = SKU, igual que en el sitio. transaction_id = número de pedido: GA4 descarta
// la compra repetida si alguien recarga la página de gracias.

var GA4 = "G-RHTB1WW5ZN";
var ETIQUETA_GOOGLE = "AW-10961935119";

(function () {
  var s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtag/js?id=" + ETIQUETA_GOOGLE;
  document.head.appendChild(s);
})();
window.dataLayer = window.dataLayer || [];
function gtag() { window.dataLayer.push(arguments); }
gtag("js", new Date());

function numero(v) { var n = Number(v); return isFinite(n) ? Math.round(n * 100) / 100 : 0; }

/** "GA1.1.123456789.1733500000" → "123456789.1733500000". */
function clienteDe(cookie) {
  var p = String(cookie || "").split(".");
  return p.length >= 4 ? p.slice(-2).join(".") : undefined;
}

/** Sesión de GA4 en los dos formatos de la cookie:
 *  "GS1.1.1733500000.5.1…" y "GS2.1.s1733500000$o5$g1…". */
function sesionDe(cookie) {
  var c = String(cookie || "");
  var nuevo = c.match(/\.s(\d+)\$/);
  if (nuevo) return nuevo[1];
  var p = c.split(".");
  return p.length >= 3 && /^\d+$/.test(p[2]) ? p[2] : undefined;
}

function leerCookie(nombre) {
  try { return browser.cookie.get(nombre).catch(function () { return ""; }); }
  catch (e) { return Promise.resolve(""); }
}

analytics.subscribe("checkout_completed", function (event) {
  var c = (event.data && event.data.checkout) || {};
  var lineas = c.lineItems || [];
  var moneda = c.currencyCode || (c.totalPrice && c.totalPrice.currencyCode) || "MXN";
  var pedido = String((c.order && c.order.id) || c.token || event.id).split("/").pop();

  Promise.all([leerCookie("_ga"), leerCookie("_ga_" + GA4.slice(2))]).then(function (galletas) {
    // Con "set" y no dentro de "config": probado el 2026-12-07, dentro de "config" la
    // etiqueta combinada ignora client_id y page_location.
    var ajustes = {};
    var cliente = clienteDe(galletas[0]);
    if (cliente) ajustes.client_id = cliente;
    var doc = event.context && event.context.document;
    if (doc && doc.location) ajustes.page_location = doc.location.href;
    if (doc && doc.title) ajustes.page_title = doc.title;
    gtag("set", ajustes);
    gtag("config", GA4, { send_page_view: false });

    var datos = {
      send_to: GA4,
      transaction_id: pedido,
      value: numero(c.totalPrice && c.totalPrice.amount),
      currency: moneda,
      tax: numero(c.totalTax && c.totalTax.amount),
      shipping: numero(c.shippingLine && c.shippingLine.price && c.shippingLine.price.amount),
      items: lineas.map(function (l) {
        var v = l.variant || {};
        var p = v.product || {};
        var it = { item_id: v.sku || p.id || v.id, item_name: p.title || l.title, quantity: l.quantity || 1, price: numero(v.price && v.price.amount) };
        if (p.vendor) it.item_brand = p.vendor;
        if (p.type) it.item_category = p.type;
        return it;
      }),
    };
    var sesion = sesionDe(galletas[1]);
    if (sesion) datos.session_id = sesion;
    gtag("event", "purchase", datos);
  });
});
