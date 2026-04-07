/* Airasoft staff PWA — cache static build assets + shell files; no authenticated API cache (URL-only cache keys are unsafe with cookies). */
const STATIC_CACHE = "airasoft-pwa-static-v2";
const RUNTIME_CACHE = "airasoft-pwa-runtime-v2";

const PRECACHE_URLS = ["/manifest.json", "/icon-192.png", "/icon-512.png", "/offline.html"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (![STATIC_CACHE, RUNTIME_CACHE].includes(key)) {
              return caches.delete(key);
            }
            return undefined;
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/_next/static")) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then(async (cache) => {
        const hit = await cache.match(request);
        if (hit) return hit;
        try {
          const res = await fetch(request);
          if (res.ok) cache.put(request, res.clone());
          return res;
        } catch {
          return (
            (await caches.match("/offline.html")) ||
            new Response("Offline", { status: 503, statusText: "Offline" })
          );
        }
      })
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const offline = await caches.match("/offline.html");
        if (offline) return offline;
        return new Response("<!DOCTYPE html><html><body><p>Offline</p></body></html>", {
          headers: { "Content-Type": "text/html" },
          status: 503,
        });
      })
    );
  }
});

self.addEventListener("push", (event) => {
  let title = "Airasoft Staff";
  let body = "";
  let url = "/";
  try {
    if (event.data) {
      const j = event.data.json();
      const d = j.data || j;
      title = (d.title || j.notification?.title || title).toString();
      body = (d.body || j.notification?.body || "").toString();
      if (d.url) url = String(d.url);
    }
  } catch (_) {}
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: "airasoft-push",
      data: { url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const c of clientList) {
        if (c.url && "focus" in c) return c.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(new URL(url, self.location.origin).href);
    })
  );
});
