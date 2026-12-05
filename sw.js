const CACHE_NAME = "quantum-shift-cache-9b";
const ALLOWED_PATHS = new Set([
  "/",
  "/index.html",
  "/css/style.css",
  "/manifest.webmanifest",
  "/js/app.js",
  "/js/core/constants.js",
  "/js/core/save-store.js",
  "/js/core/missions.js",
  "/js/ui/score-card.js",
  "/assets/social-preview.jpg",
  "/js/core/fallback-core.js",
  "/js/core/engine-bridge.js",
  "/js/audio/synth-worklet.js",
  "/js/audio/sound-engine.js",
  "/js/render/texture-worker.js",
  "/js/render/tunnel-fx.js",
  "/js/render/scene-pipeline.js",
  "/js/input/controls.js",
  "/js/ui/hud-controller.js",
  "/js/qgs_core.js",
  "/js/qgs_core.wasm",
]);

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./css/style.css?v=6.0",
  "./manifest.webmanifest",
  "./js/app.js?v=6.0",
  "./js/core/constants.js",
  "./js/core/save-store.js",
  "./js/core/missions.js",
  "./js/ui/score-card.js",
  "./js/core/fallback-core.js",
  "./js/core/engine-bridge.js",
  "./js/audio/synth-worklet.js?v=6.0",
  "./js/audio/sound-engine.js",
  "./js/render/texture-worker.js?v=6.0",
  "./js/render/tunnel-fx.js",
  "./js/render/scene-pipeline.js",
  "./js/input/controls.js",
  "./js/ui/hud-controller.js",
];
const OPTIONAL_ASSETS = ["./js/qgs_core.js?v=6.0", "./js/qgs_core.wasm?v=6.0"];

function isAllowedPath(pathname) {
  for (const p of ALLOWED_PATHS) {
    if (pathname === p || pathname.endsWith(p)) return true;
  }
  return false;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        await cache.addAll(CORE_ASSETS);
        await Promise.allSettled(OPTIONAL_ASSETS.map((u) => cache.add(u)));
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || !isAllowedPath(url.pathname))
    return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.ok && res.type === "basic") {
          const copy = res.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(event.request, copy))
            .catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request)),
  );
});
