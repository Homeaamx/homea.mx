// Apaga el service worker que dejó instalado OXATIS (el sitio anterior de homea.mx).
//
// Los navegadores que visitaron el sitio viejo todavía lo tienen registrado en
// /sw.js y pueden seguir sirviendo páginas o archivos guardados de OXATIS. Al
// publicarse este archivo en la misma dirección, el navegador lo toma como la
// versión nueva: borra lo guardado y se desinstala solo. El sitio nuevo NO usa
// service worker. No borrar: hay clientes que vuelven meses después.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    (async () => {
      const guardados = await caches.keys();
      await Promise.all(guardados.map((nombre) => caches.delete(nombre)));
      await self.registration.unregister();
    })()
  );
});
