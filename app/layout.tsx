import type { Metadata } from "next";
import Script from "next/script";
import "@/styles/tokens-v2.css";
import "@/styles/theme.css";
import "@/styles/guias.css";
import { CHECKOUT_DOMAIN, SITE_NAME, SITE_URL } from "@/lib/site";
import { getChrome } from "@/lib/preview";
import { inyectarTipoCambio, obtenerTipoCambio } from "@/lib/tipoCambio";
import BuscadorOverlay from "@/components/BuscadorOverlay";
import CarritoProvider from "@/components/CarritoProvider";
import WhatsAppFloat from "@/components/WhatsAppFloat";
import AvisoCookies from "@/components/AvisoCookies";
import { rutaMarca, todasLasMarcas } from "@/lib/marcas";
import { mensajeAsesoria } from "@/lib/whatsapp";
import NavActive from "@/components/NavActive";
import HomeNavSticky from "@/components/HomeNavSticky";
import PreviewRouter from "@/components/PreviewRouter";
import MedicionVelocidad from "@/components/MedicionVelocidad";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — Electrodomésticos premium`,
    template: `%s · ${SITE_NAME}`,
  },
  description:
    "Distribuidor autorizado de electrodomésticos premium y equipamiento de alta gama. Showroom en Querétaro, entregas en todo México.",
  icons: { icon: "/favicon.png", apple: "/apple-touch-icon.png" },
  // Valor por defecto para compartir (WhatsApp, Facebook). Una página que defina su
  // propio openGraph lo reemplaza completo.
  openGraph: { siteName: SITE_NAME, locale: "es_MX", type: "website" },
};

// Flotante de WhatsApp: en las marcas de solo catálogo (canal "pdf") pide asesoría
// sobre esa marca, igual que el botón de su página (components/WhatsAppFloat.tsx).
const MENSAJES_WA = Object.fromEntries(
  todasLasMarcas()
    .filter((m) => m.canal === "pdf")
    .map((m) => [rutaMarca(m), mensajeAsesoria(m.nombre)])
);

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Nav + footer compartidos: markup exacto del preview v2 (reutilizado en todo el sitio).
  const { nav, footer } = getChrome();
  // Tipo de cambio del día: se resuelve en el servidor (consulta cacheada un día
  // y revalidada por el cron) y viaja ya escrito en la barra superior. Antes lo
  // pedía el navegador con el token de Banxico incrustado en /v2.js.
  const navConTipoCambio = inyectarTipoCambio(nav, await obtenerTipoCambio());

  // data-scroll-behavior="smooth": theme.css pone `html { scroll-behavior: smooth }`
  // para las anclas de la misma página. Next 16 ya no lo desactiva al navegar, así
  // que al abrir otra página (p. ej. una marca desde /marcas) subía despacio hasta
  // arriba. Con este atributo Next salta directo al inicio al cambiar de ruta.
  return (
    <html lang="es-MX" data-scroll-behavior="smooth">
      <body>
        {/* Las dos fuentes del primer render. Sin preload el navegador solo las
            descubre al parsear el CSS y con internet lento el texto definitivo
            tarda de más. rel="preload" es válido dentro de <body>; un <head>
            manual no lo es en el App Router. Los demás subsets (latin-ext,
            itálicas) se piden solo si la página los usa. */}
        <link rel="preload" href="/fonts/Newsreader-Roman-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/Montserrat-Roman-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <noscript>
          {/* Sin JS nadie añade .bg-ready: se pintan todos los fondos de una vez. */}
          <style>{`.mq-chip,.brandtile,.cat-media,.ss-bg{background-image:var(--lazy-bg)}`}</style>
        </noscript>
        <div className="site-chrome" dangerouslySetInnerHTML={{ __html: navConTipoCambio }} />
        {/* El proveedor del carrito envuelve <main>: /mi-carrito lee "Mi carrito" por contexto. */}
        <CarritoProvider>
          <main>{children}</main>
        </CarritoProvider>
        <div dangerouslySetInnerHTML={{ __html: footer }} />
        {/* Buscador de catálogo: se engancha a la lupa del nav (a.nav-ic-search). */}
        <BuscadorOverlay />
        <WhatsAppFloat porRuta={MENSAJES_WA} />
        {/* Aviso de cookies propio (México no tiene banner de Shopify). El token es
            el PÚBLICO de Storefront: Shopify lo pide en el navegador para
            registrar el consentimiento. */}
        <AvisoCookies
          tienda={CHECKOUT_DOMAIN}
          token={process.env.SHOPIFY_STOREFRONT_API_TOKEN ?? ""}
        />
        <NavActive />
        <HomeNavSticky />
        <PreviewRouter />
        {/* Interacciones del preview (nav scroll, mega flyout, reveals, hero, marquee). */}
        <Script src="/v2.js?v=83" strategy="afterInteractive" />
        {/* Wishlist (localStorage): corazones, badge del nav y la página /wishlist. */}
        <Script src="/wishlist.js?v=12" strategy="afterInteractive" />
        {/* Filtro de tipo del riel de subcat.1 (?tipo=…) y su scroll lento. */}
        <Script src="/tipos.js?v=6" strategy="afterInteractive" />
        {/* Filtros, orden y galería del catálogo vivo de Shopify (lib/shopify/htmlCatalogo.ts). */}
        <Script src="/catalogo.js?v=46" strategy="afterInteractive" />
        {/* Microsoft Clarity (mapas de calor y grabaciones de sesión), proyecto
            zmjg5zc8kh — Carla, 2026-12-01. Respeta el aviso de cookies: si el
            visitante eligió "Solo necesarias", Clarity sigue midiendo sin cookies
            (consentv2 denied); con "Aceptar", con cookies. Sin elección todavía,
            usa la configuración del proyecto en clarity.microsoft.com.
            Ojo: el id NO puede ser "clarity" — el navegador expone los ids como
            window.<id> y el snippet creería que Clarity ya existe. */}
        <Script id="ms-clarity-tag" strategy="afterInteractive">{`
(function(c,l,a,r,i,t,y){
  c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
  t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
  y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
})(window, document, "clarity", "script", "zmjg5zc8kh");
(function(){
  function aplicar(c){
    if(!c) return;
    var s = function(v){ return v ? "granted" : "denied"; };
    window.clarity("consentv2", { analytics_Storage: s(c.analitica), ad_Storage: s(c.publicidad) });
  }
  try { var r = JSON.parse(localStorage.getItem("homea:cookies") || "null"); aplicar(r); } catch(e) {}
  document.addEventListener("homea:consent", function(e){ aplicar(e.detail); });
})();
`}</Script>
        {/* Google tag AW-10961935119 = Google Ads + GA4 — Carla, 2026-12-04.
            GA4: propiedad 498016637, flujo web "homea.mx" (antes "LP Concept
            2024"), G-RHTB1WW5ZN. Ese G- NO carga solo (gtag/js?id=G-… da 404): es
            un destino DENTRO de la etiqueta combinada de Google Ads, igual que en
            el GTM de OXATIS (GTM-K2VNM5PH), así que se carga AW-10961935119 y su
            config trae GA4. Mismo flujo que ya mide www.homea.mx: al cambiar el
            dominio el historial sigue. Consent Mode v2: denegado hasta "Aceptar"
            en el aviso de cookies (analítica → analytics_storage; publicidad →
            ad_*); sin consentimiento Google solo recibe pings sin cookies. Las
            páginas vistas al navegar sin recargar las cuenta la "medición
            mejorada" del flujo (cambios de historial). Los eventos salen de
            window.homeaMedir (bloque de Meta, abajo); la conversión de Ads del
            clic a WhatsApp (etiqueta FOtcCJC8nIMcEI-2h-so, la misma del GTM viejo)
            solo en homea.mx, para que las pruebas no cuenten como conversiones. */}
        <Script id="google-tag" src="https://www.googletagmanager.com/gtag/js?id=AW-10961935119" strategy="afterInteractive" />
        <Script id="google-tag-config" strategy="afterInteractive">{`
window.dataLayer = window.dataLayer || [];
function gtag(){ dataLayer.push(arguments); }
window.gtag = gtag;
(function(){
  var c = null;
  try {
    var r = JSON.parse(localStorage.getItem("homea:cookies") || "null");
    if (r && r.v === 1 && (Date.now() - new Date(r.fecha).getTime()) / 864e5 < 365) c = r;
  } catch(e) {}
  function estado(x){
    var a = x && x.analitica ? "granted" : "denied";
    var p = x && x.publicidad ? "granted" : "denied";
    return { analytics_storage: a, ad_storage: p, ad_user_data: p, ad_personalization: p };
  }
  var d = estado(c); d.wait_for_update = 500;
  gtag("consent", "default", d);
  gtag("js", new Date());
  gtag("config", "AW-10961935119");
  document.addEventListener("homea:consent", function(e){ gtag("consent", "update", estado(e.detail)); });
})();
`}</Script>
        {/* Medición: Pixel de Meta 261643274699210 (negocio HOMEA INNOVANDO TU HOGAR) + GA4 —
            Carla, 2026-12-04. Solo envía con "Aceptar" en el aviso de cookies
            (publicidad): antes de elegir o con "Solo necesarias" queda en
            consent revoke. PageView en cada cambio de ruta (el router de Next no
            recarga) y window.homeaMedir traduce los eventos de lib/medicion.ts:
            whatsapp_click → Lead, newsletter_signup → CompleteRegistration,
            view_item → ViewContent, add_to_cart → AddToCart,
            begin_checkout → InitiateCheckout. Los clics a WhatsApp se miden aquí
            por delegación ([data-track="whatsapp_click"], .wa-track), así que
            también cuentan los enlaces que aparecen después (cajón, buscador).
            GA4 recibe los mismos eventos desde aquí (función google). */}
        <Script id="meta-pixel-tag" strategy="afterInteractive">{`
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
document,'script','https://connect.facebook.net/en_US/fbevents.js');
(function(){
  function consentimiento(){
    try {
      var r = JSON.parse(localStorage.getItem("homea:cookies") || "null");
      if (!r || r.v !== 1 || (Date.now() - new Date(r.fecha).getTime()) / 864e5 >= 365) return null;
      return r;
    } catch(e) { return null; }
  }
  var c = consentimiento();
  fbq("consent", c && c.publicidad ? "grant" : "revoke");
  fbq("init", "261643274699210");
  fbq("track", "PageView");
  document.addEventListener("homea:consent", function(e){
    fbq("consent", e.detail && e.detail.publicidad ? "grant" : "revoke");
  });

  var ruta = location.pathname;
  function cambioDeRuta(){
    if (location.pathname === ruta) return;
    ruta = location.pathname;
    fbq("track", "PageView");
  }
  window.addEventListener("homea:url", cambioDeRuta);
  window.addEventListener("popstate", cambioDeRuta);

  function num(x){ return typeof x === "number" && isFinite(x) && x > 0 ? Math.round(x * 100) / 100 : undefined; }
  function dinero(d, o){ var v = num(d.valor); if (v !== undefined && d.moneda) { o.value = v; o.currency = d.moneda; } return o; }
  function piezas(d){ return d.piezas && d.piezas.length ? d.piezas : (d.sku ? [{ sku: d.sku, cantidad: 1 }] : []); }
  function items(d){
    return piezas(d).map(function(x){
      var it = { item_id: x.sku, quantity: x.cantidad };
      if (d.sku === x.sku) { if (d.nombre) it.item_name = d.nombre; if (d.marca) it.item_brand = d.marca; if (d.categoria) it.item_category = d.categoria; }
      return it;
    });
  }
  function google(evento, d){
    if (typeof window.gtag !== "function") return;
    var o;
    if (evento === "whatsapp_click") o = ["whatsapp_click", { event_category: "lead", event_label: d.label || "wa_generic", wa_location: d.label || "wa_generic", transport_type: "beacon" }];
    else if (evento === "newsletter_signup") o = ["sign_up", { method: "newsletter", event_label: d.label || "newsletter" }];
    else if (evento === "view_item" || evento === "add_to_cart" || evento === "begin_checkout") {
      var e = { items: items(d) }; var v = num(d.valor);
      if (v !== undefined && d.moneda) { e.value = v; e.currency = d.moneda; }
      o = [evento, e];
    }
    if (o) window.gtag("event", o[0], o[1]);
    if (evento === "whatsapp_click" && ("." + location.hostname).endsWith(".homea.mx"))
      window.gtag("event", "conversion", { send_to: "AW-10961935119/FOtcCJC8nIMcEI-2h-so", transport_type: "beacon" });
  }
  window.homeaMedir = function(evento, d){
    d = d || {};
    try { google(evento, d); } catch(e) {}
    try {
      if (evento === "whatsapp_click") fbq("track", "Lead", { content_name: d.label || "wa_generic" });
      else if (evento === "newsletter_signup") fbq("track", "CompleteRegistration", { content_name: d.label || "newsletter" });
      else if (evento === "view_item") fbq("track", "ViewContent", dinero(d, { content_ids: [d.sku], content_type: "product", content_name: d.nombre, content_category: d.categoria }));
      else if (evento === "add_to_cart" || evento === "begin_checkout") {
        var p = piezas(d);
        var o = { content_ids: p.map(function(x){ return x.sku; }), contents: p.map(function(x){ return { id: x.sku, quantity: x.cantidad }; }), content_type: "product" };
        if (evento === "add_to_cart") { if (d.nombre) o.content_name = d.nombre; fbq("track", "AddToCart", dinero(d, o)); }
        else { o.num_items = p.reduce(function(t, x){ return t + x.cantidad; }, 0); fbq("track", "InitiateCheckout", dinero(d, o)); }
      }
    } catch(e) {}
  };
  var cola = window.__homeaMedirCola || [];
  window.__homeaMedirCola = null;
  cola.forEach(function(a){ window.homeaMedir(a[0], a[1]); });

  document.addEventListener("click", function(e){
    var a = e.target && e.target.closest && e.target.closest('[data-track="whatsapp_click"], .wa-track');
    if (a) window.homeaMedir("whatsapp_click", { label: a.getAttribute("data-label") || "wa_generic" });
  }, true);
})();
`}</Script>
        {/* Vercel Speed Insights (Core Web Vitals de visitas reales), sin datos de la URL. */}
        <MedicionVelocidad />
      </body>
    </html>
  );
}
