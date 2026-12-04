const CACHE_NAME = "quantum-shift-v4.2-ghpages";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./css/style.css?v=4.2",
  "./js/app.js?v=4.2",
  "./manifest.webmanifest"
];
const OPTIONAL_ASSETS = [
  "./js/qgs_core.js?v=4.2",
  "./js/qgs_core.wasm"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(CORE_ASSETS);
      await Promise.allSettled(OPTIONAL_ASSETS.map((u) => cache.add(u)));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return; // Never intercept CDN / Three.js requests

  // Network-first for app shell so mobile Safari always gets fresh deploys
  event.respondWith(
    fetch(event.request).then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(event.request))
  );
});
