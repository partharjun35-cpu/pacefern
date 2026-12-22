/*
 * Pacefern service worker: static assets only.
 *
 * PRIVATE DATA RULE: this worker never stores page HTML, RSC payloads, API
 * responses, auth routes, Supabase responses, or any navigation response.
 * Only versioned build assets and public icons are cached. Pages always come
 * from the network; when offline, a public offline page is shown instead.
 */
const CACHE_PREFIX = "pacefern-static-";
const CACHE_VERSION = "2026-12-22-1";
const STATIC_CACHE = `${CACHE_PREFIX}${CACHE_VERSION}`;
const OFFLINE_URL = "/offline.html";
const MAX_STATIC_ENTRIES = 120;

const PRECACHE_URLS = [
  OFFLINE_URL,
  "/favicon-32.png",
  "/icon-180.png",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-192.png",
  "/icon-maskable-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      await cache.addAll(PRECACHE_URLS.map((url) => new Request(url, { cache: "reload" })));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("pacefern-") && key !== STATIC_CACHE)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

function isCacheableStatic(pathname) {
  if (pathname.startsWith("/_next/static/")) return true;
  return /^\/(?:favicon-32|icon-(?:180|192|512|maskable-192|maskable-512))\.png$/.test(pathname);
}

async function trimCache(cache) {
  const keys = await cache.keys();
  if (keys.length <= MAX_STATIC_ENTRIES) return;
  await Promise.all(keys.slice(0, keys.length - MAX_STATIC_ENTRIES).map((key) => cache.delete(key)));
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept API, auth, service worker, or Next.js data requests.
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/auth/") ||
    url.pathname.startsWith("/_next/data/") ||
    url.pathname === "/sw.js"
  ) {
    return;
  }

  // Next.js client navigations fetch RSC payloads. Leave them on the network.
  if (
    request.headers.has("RSC") ||
    request.headers.has("Next-Router-Prefetch") ||
    request.headers.has("Next-URL") ||
    url.searchParams.has("_rsc")
  ) {
    return;
  }

  // Page navigations: network only. Never cache HTML or redirects.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch {
          const cache = await caches.open(STATIC_CACHE);
          const offline = await cache.match(OFFLINE_URL);
          if (offline) return offline;
          return new Response(
            "<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Pacefern — Offline</title><body style=\"margin:0;min-height:100vh;display:grid;place-items:center;background:#08090d;color:#f3f4f9;font-family:system-ui,sans-serif;text-align:center\"><div><h1 style=\"margin:0 0 8px\">You are offline</h1><p style=\"margin:0;color:#b7bccd\">Reconnect to the internet to open Pacefern.</p></div></body></html>",
            { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
          );
        }
      })(),
    );
    return;
  }

  if (!isCacheableStatic(url.pathname)) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;

      const response = await fetch(request);
      const cacheControl = response.headers.get("cache-control") || "";
      if (
        response.ok &&
        response.status === 200 &&
        response.type === "basic" &&
        !/no-store|private/i.test(cacheControl)
      ) {
        const copy = response.clone();
        event.waitUntil(
          cache
            .put(request, copy)
            .then(() => trimCache(cache))
            .catch(() => {}),
        );
      }
      return response;
    })(),
  );
});
