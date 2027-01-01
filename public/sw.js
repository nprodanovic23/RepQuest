// Runs in the background: shows notifications and opens the app without internet.
const CACHE = "repquest-23";
const FILES = ["/", "/app.js", "/rules.js", "/units.js", "/art.js", "/flames.js", "/people.js", "/presets.js", "/recap.js", "/timers.js", "/secret.js", "/theme.js", "/style.css"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith("repquest-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
));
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
  e.waitUntil(self.registration.showNotification(m.title, { body: m.body, tag: m.tag, renotify: !!m.tag, data: m.url || "/", ...(m.snooze && { actions: [{ action: "snooze", title: "In an hour" }] }), icon: "/icons/192.png", badge: "/icons/badge.png" }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  if (e.action === "snooze") return e.waitUntil(fetch("/api/snooze", { method: "POST", body: "{}", headers: { "Content-Type": "application/json" } }).catch(() => {}));
  const url = e.notification.data || "/";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((all) => {
    if (!all[0]) return self.clients.openWindow(url);
    all[0].postMessage({ open: url });
    return all[0].focus();
  }));
});
