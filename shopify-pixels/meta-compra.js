// Píxel de Meta para el pago de Shopify (HOMEA) — evento Purchase.
//
// Dónde va: Shopify → Configuración → Eventos del cliente → Agregar píxel personalizado
// (Settings → Customer events → Add custom pixel). Se pega TODO este archivo.
// Pasos y cómo comprobarlo: docs/DIA-DE-MIGRACION.md, paso A3b.
//
// Por qué así: el sitio (www.homea.mx) ya manda PageView, ViewContent, AddToCart,
// InitiateCheckout y Lead desde app/layout.tsx. Lo único que ocurre fuera del sitio
// es el pago, que vive en Shopify; este código cierra ese hueco con el mismo Pixel.
// No se instala la app de Facebook & Instagram: mandaría otro Purchase y contaría doble.
// GA4 y Google Ads reciben la compra por shopify-pixels/google-compra.js.
//
// content_ids = SKU, igual que en el sitio, para que Meta junte la visita a la ficha
// con la compra. eventID = "pedido-<número de pedido>", el mismo que manda el
// servidor por la API de Conversiones (lib/metaCapi.ts, webhook de pedidos): Meta
// los reconoce como la misma compra y la cuenta una vez. Shopify da aquí el id como
// "gid://shopify/OrderIdentity/123" y en el webhook como 123: se toma solo el número.
// El ID del Pixel es público (sale en el código de cualquier página): no es secreto.

!function (f, b, e, v, n, t, s) {
  if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
  if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = [];
  t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
}(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");

var PIXEL_HOMEA = "261643274699210";

function texto(v) { return v == null ? "" : String(v).trim().toLowerCase(); }
function numero(v) { var n = Number(v); return isFinite(n) ? n : 0; }

/** Datos del comprador para la coincidencia avanzada de Meta (Meta los cifra antes de
 *  enviarlos). Solo se mandan los que existen. */
function comprador(c) {
  var dir = c.billingAddress || c.shippingAddress || {};
  var tel = String(c.phone || dir.phone || "").replace(/\D/g, "");
  if (tel.length === 10) tel = "52" + tel; // celular mexicano sin lada de país
  var datos = {
    em: texto(c.email),
    ph: tel,
    fn: texto(dir.firstName),
    ln: texto(dir.lastName),
    ct: texto(dir.city).replace(/\s+/g, ""),
    st: texto(dir.provinceCode),
    zp: texto(dir.zip),
    country: texto(dir.countryCode),
  };
  var limpio = {};
  for (var k in datos) if (datos[k]) limpio[k] = datos[k];
  return limpio;
}

analytics.subscribe("checkout_completed", function (event) {
  var c = (event.data && event.data.checkout) || {};
  var lineas = c.lineItems || [];
  var idDe = function (l) {
    var v = l.variant || {};
    return v.sku || (v.product && v.product.id) || v.id || "";
  };
  var total = c.totalPrice || {};

  fbq("init", PIXEL_HOMEA, comprador(c));
  fbq(
    "track",
    "Purchase",
    {
      value: numero(total.amount),
      currency: c.currencyCode || total.currencyCode || "MXN",
      content_type: "product",
      content_ids: lineas.map(idDe).filter(Boolean),
      contents: lineas.map(function (l) {
        var precio = l.variant && l.variant.price ? l.variant.price.amount : 0;
        return { id: idDe(l), quantity: l.quantity || 1, item_price: numero(precio) };
      }),
      num_items: lineas.reduce(function (n, l) { return n + (l.quantity || 0); }, 0),
    },
    { eventID: "pedido-" + String((c.order && c.order.id) || c.token || event.id).split("/").pop() }
  );
});
