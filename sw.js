/* Anvi Hospital service worker — page offline bhi khule,
   lekin booking/login/data hamesha network se hi aaye. */
const CACHE = "anvi-hospital-v20261223-advance2";
const CORE = ["./", "index.html", "styles.css?v=20261223-advance2",
  "app.js?v=20261223-advance2", "config.js?v=20261223-advance2",
  "logo.svg", "icon-192.png", "icon-512.png", "manifest.webmanifest"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  /* Database/auth/API kabhi cache nahi */
  if (url.hostname.endsWith("supabase.co") || url.hostname.includes("jsdelivr")) return;
  if (url.origin !== location.origin) return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request)
      .then((res) => { const copy = res.clone();
        caches.open(CACHE).then((c) => c.put("index.html", copy)); return res; })
      .catch(() => caches.match("index.html")));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => {
    const net = fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
