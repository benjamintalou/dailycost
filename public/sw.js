// Service worker minimal : permet l'installation PWA.
// La tolérance hors-ligne du mode « en course » est gérée côté app (localStorage).
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
