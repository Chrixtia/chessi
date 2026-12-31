// The build prepends version and assets. Keep the previous version active
// until every file is available and all of its tabs have closed.
const prefix = "chessi-offline-";
const current = prefix + version;
const paths = new Set(assets);

async function install() {
  const cache = await caches.open(current);
  try {
    for (let i = 0; i < assets.length; i += 12) {
      await cache.addAll(
        assets
          .slice(i, i + 12)
          .map(
            (path) => new Request(path, { cache: "reload", priority: "low" }),
          ),
      );
    }
  } catch (error) {
    await caches.delete(current);
    throw error;
  }
}

self.addEventListener("install", (event) => event.waitUntil(install()));
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== current) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

async function serve(request, path) {
  // Revalidate navigations online. The cached page and its hashed scripts
  // stay together so an interrupted upgrade leaves a complete offline build.
  if (path === "/") {
    try {
      const response = await fetch(request);
      if (response.ok) return response;
    } catch {
      // Offline navigation.
    }
  }
  const cached = await caches.match(path, { cacheName: current });
  return cached ?? fetch(request);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const path = url.pathname === "/index.html" ? "/" : url.pathname;
  if (!paths.has(path) || (path === "/" && request.mode !== "navigate")) return;
  event.respondWith(serve(request, path));
});
