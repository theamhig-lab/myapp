const CACHE_NAME = "daftar-zendegi-man-shell-v1";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./app-icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./fonts/vazirmatn-arabic-400-normal.woff2",
  "./fonts/vazirmatn-arabic-500-normal.woff2",
  "./fonts/vazirmatn-arabic-600-normal.woff2",
  "./fonts/vazirmatn-arabic-700-normal.woff2",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(names.filter((name) => name !== CACHE_NAME && name.startsWith("daftar-zendegi-man-shell-")).map((name) => caches.delete(name)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === "navigate") {
    event.respondWith(caches.match(new URL("./index.html", self.registration.scope)).then((cached) => cached || fetch(event.request)));
    return;
  }

  event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      void caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
    }
    return response;
  })));
});