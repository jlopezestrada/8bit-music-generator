// Keeps the demo in the browser, so that it also works without a connection. build.py fills
// in the two constants below, so a new version of the demo gets a new cache.

const VERSION = "";
const FILES = [];

const CACHE = `demo-${VERSION}`;
const LIBRARIES = "libraries"; // Pyodide and the encoders, which worker.js keeps too
const CDN = "https://cdn.jsdelivr.net/";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const old = names.filter((name) => name.startsWith("demo-") && name !== CACHE);
    await Promise.all(old.map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.headers.has("range")) return;
  if (request.url.startsWith(CDN)) event.respondWith(fromLibraries(request));
  else if (new URL(request.url).origin === location.origin) event.respondWith(fromSite(request));
});

// The address of a library has its version, so what is kept never gets old.
async function fromLibraries(request) {
  const cache = await caches.open(LIBRARIES);
  const kept = await cache.match(request.url);
  if (kept) return kept;
  const response = await fetch(request);
  if (response.ok) await cache.put(request.url, response.clone());
  return response;
}

// The network goes first, so that a new version of the demo shows at once.
async function fromSite(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const kept = await cache.match(request, { ignoreSearch: true });
    if (kept) return kept;
    throw error;
  }
}
