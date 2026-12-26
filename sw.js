const BUILD="XQBHdEnRWSEJ5KRU/gLA",FILES={"NOTICES.txt":"sha256-5pVHJ1BbKqQqdS2cQxPrLm2XV4Og2V3ID9nTszxklWQ=","assets/index-Ca4qQsNc.js":"sha256-ZpYJLetUizJjZs4J5PWAah+lvSbptDT0yZoVjpl7NlA=","assets/index-Cf1iNg5I.css":"sha256-AyUKWYNnTwTBa5MQHLq5hBTqyofKiWtWy9i4icr09/s=","favicon-16.png":"sha256-t9NqkiYTfLi/jqypQ4zZNthW93MVfmwvlMUVmTgTECw=","favicon-32.png":"sha256-6WS/Qh5Il0hyQ2GNMLJSsXFBp+Vg8iTSyM6PBmxWcn8=","fonts/GmarketSansTTFBold.ttf":"sha256-/3w1TdGjJOTOzBIjxPcedPqBvnAn4Mf2MkxHWQnKzvw=","fonts/GmarketSansTTFMedium.ttf":"sha256-xrmiwQv9tVl1lIzhkfnPY4lVtc/cmRSZaa3VtXkmL8E=","fonts/OFL-Gmarket.txt":"sha256-v2rHVZg3/P/1jRZ2Sv4kw4aHppWIJf3zQN5meuUvlHM=","fonts/OFL-Pretendard.txt":"sha256-0x3dnyvtMv1+MCogXPI4C6DeZSkVLSOe+Zz7byYb/AQ=","fonts/PretendardVariable.woff2":"sha256-lZnxL9QvwLzhzVC0egwCLhCNeqZN0NG7DtRPMoLZALQ=","icon-180.png":"sha256-9JuTQZ5Wk6b7Ifm1Rj2C5FYG9f7kDeVgj+1Db4wAsLE=","icon-192.png":"sha256-983hcCdQ3TFiEAfHoX6BIUXhoryxwzreI8XKggXHCPY=","icon-512.png":"sha256-uivy1yYqraP8O/ytmkaKNsBdYJ05P86b+ujf7WbrHn0=","icon-maskable.png":"sha256-BVUzLDJHGlscdlLfjjyGjM41zRrUFYqMsq1RY3ESQrA=","index.html":"sha256-GS9/L3fvt/E3XXtMp/bbQSYffdMVfoKOuK2v7jaPqW8=","manifest.webmanifest":"sha256-a/cApIyBC7A3zO7MKS2bnCpnWJ0JQWo85WbUhsKEguI="};
// This worker only serves files named in the build manifest.
const root = self.registration.scope;
const prefix = "simprofile-shell:" + root + ":";
const key = prefix + BUILD;
const url = (file) => new URL(file, root).href;
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(key);
      try {
        for (const [file, integrity] of Object.entries(FILES)) {
          const response = await fetch(url(file), {
            cache: "no-store",
            integrity,
            redirect: "error",
          });
          if (!response.ok) throw Error(file);
          await cache.put(url(file), response);
        }
      } catch (error) {
        await caches.delete(key);
        throw error;
      }
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      for (const k of await caches.keys())
        if (k.startsWith(prefix) && k !== key) await caches.delete(k);
    })(),
  ),
);
self.addEventListener("message", (event) => {
  if (event.data !== "apply" || !event.source?.url.startsWith(root)) return;
  event.waitUntil(
    (async () => {
      const others = (
        await self.clients.matchAll({
          type: "window",
          includeUncontrolled: true,
        })
      ).filter((c) => c.url.startsWith(root) && c.id !== event.source.id);
      if (others.length) {
        event.source.postMessage("other-tabs");
        return;
      }
      const cache = await caches.open(key);
      for (const file of Object.keys(FILES))
        if (!(await cache.match(url(file)))) {
          event.source.postMessage("incomplete");
          return;
        }
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(root)) return;
  const path = new URL(request.url);
  path.search = "";
  path.hash = "";
  let file = path.href.slice(root.length);
  if (file === "") file = "index.html";
  if (!Object.hasOwn(FILES, file)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(key);
      const hit = await cache.match(url(file));
      if (hit) return hit;
      const fresh = await fetch(url(file), {
        integrity: FILES[file],
        cache: "reload",
      });
      if (fresh.ok) await cache.put(url(file), fresh.clone());
      return fresh;
    })(),
  );
});
