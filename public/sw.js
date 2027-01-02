// Runs in the background: shows notifications and opens the app without internet.
const CACHE = "repquest-24";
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
  if (e.request.mode === "navigate") return e.respondWith(page(e));
  e.respondWith(late.has(e.clientId) ? kept(e.request).then((r) => r ?? fetch(e.request)) : newest(e));
});
// The newest version comes from the internet, and the kept one fills in without it. If the page itself takes too long, the whole app opens from what was kept, so old and new files never mix.
const PATIENCE = 2500, late = new Set();
const kept = (request) => caches.match(request, { ignoreSearch: true });
function newest(e) {
  return fetch(e.request).then((res) => {
    if (res.ok && !new URL(e.request.url).search) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return res;
  }).catch(() => kept(e.request).then((r) => r ?? Response.error()));
}
async function page(e) {
  const fresh = fetch(e.request), quick = await Promise.race([fresh.catch(() => null), new Promise((r) => setTimeout(r, PATIENCE, null))]);
  if (quick) {
    if (quick.ok && !new URL(e.request.url).search) { const copy = quick.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return quick;
  }
  const old = await kept(e.request);
  if (!old) return fresh.catch(() => Response.error());
  late.add(e.resultingClientId);
  return old;
}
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
