const VERSION = "1.8.11";
const CACHE = `guong-${VERSION}`;
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/base.css",
  "./assets/views.css",
  "./assets/views2.css",
  "./assets/views3.css",
  "./assets/reports.css",
  "./assets/notify.css",
  "./assets/tour.css",
  "./assets/data.js",
  "./assets/core.js",
  "./assets/views.js",
  "./assets/views2.js",
  "./assets/reports.js",
  "./assets/excel.js",
  "./assets/actions.js",
  "./assets/notify.js",
  "./assets/tour.js",
  "./assets/favicon.svg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable-512.png",
  "./assets/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  /* Một tệp lỗi không được chặn bản cập nhật mới. */
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        Promise.all(
          SHELL.map((url) => cache.add(new Request(url, { cache: "reload" })).catch(() => null))
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key.startsWith("guong-") && key !== CACHE).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

function putInCache(request, response) {
  if (!response || !response.ok) return response;
  const copy = response.clone();
  caches.open(CACHE).then((cache) => cache.put(request, copy));
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  const fonts = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";

  // API và route tĩnh của kho báo cáo luôn đi thẳng ra mạng
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/report")) return;

  if (sameOrigin && request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          caches.open(CACHE).then((cache) => cache.put("./index.html", response.clone()));
          return response;
        })
        .catch(async () => (await caches.match("./index.html")) || (await caches.match("./")) || Response.error())
    );
    return;
  }

  if (sameOrigin) {
    /* Ưu tiên mạng để bản mới lên ngay; mất mạng thì lấy bản đã lưu. */
    event.respondWith(
      fetch(request)
        .then((response) => putInCache(request, response))
        .catch(async () => (await caches.match(request)) || Response.error())
    );
    return;
  }

  if (fonts) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request)
            .then((response) => putInCache(request, response))
            .catch(() => Response.error())
      )
    );
  }
});
