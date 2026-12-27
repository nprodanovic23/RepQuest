// Runs in the background: shows notifications and opens the app without internet.
const CACHE = "repquest-1";
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/", "/app.js", "/style.css"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok && !url.search) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || Response.error())),
  );
});
self.addEventListener("push", (e) => {
  const m = e.data ? e.data.json() : { title: "RepQuest" };
  e.waitUntil(self.registration.showNotification(m.title, { body: m.body, tag: m.tag, icon: "/icons/192.png", badge: "/icons/badge.png" }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((all) => (all[0] ? all[0].focus() : self.clients.openWindow("/"))));
});
