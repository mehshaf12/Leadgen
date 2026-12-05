/* LeadGen PWA: offline fallback only. No runtime application caching. */
const CACHE_PREFIX = "leadgen-pwa-offline-";
const CACHE_NAME = `${CACHE_PREFIX}v1`;
const OFFLINE_URL = new URL("/pwa/offline.html", self.location.origin).href;

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    // Fetch only a public, self-contained static document, without cookies.
    const response = await fetch(OFFLINE_URL, {
      credentials: "omit", cache: "reload", redirect: "error",
    });
    if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) {
      throw new Error("LeadGen offline page unavailable");
    }
    const cache = await caches.open(CACHE_NAME);
    await cache.put(OFFLINE_URL, response);
  })());
  // Use the normal service-worker lifecycle; do not forcibly reload open tabs.
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  // Never handle API calls, OAuth, protected pages, mutations, cross-origin
  // requests, RSC, prefetches, static assets or query-bearing navigation.
  if (request.method !== "GET" || request.mode !== "navigate" || request.destination !== "document") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.search) return;
  const path = url.pathname;
  const isPublicPage = path === "/" || path === "/about" ||
    path === "/find-businesses" || path === "/install";
  if (!isPublicPage) return;

  // Forward the original Request as-is, including its normal credentials and
  // redirect handling. HTTP errors/redirects must remain the server's response.
  // Only a network rejection gets the generic offline page. Never cache HTML,
  // RSC, API responses, account details, or lead records from the application.
  event.respondWith(fetch(request).catch(async () => {
    try {
      const cache = await caches.open(CACHE_NAME);
      const fallback = await cache.match(OFFLINE_URL);
      if (fallback) return fallback;
    } catch { /* Cache storage can be disabled or evicted. */ }
    return new Response("LeadGen needs an internet connection. Reconnect and reload.", {
      status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }));
});
