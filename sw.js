// Namaz rehberi: çevrimdışı çalışma. Sürüm değişince eski önbellek silinir.
const C = "namaz-v1";
const SHELL = ["./", "index.html", "vendor/adhan.umd.min.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== C).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  // Sayfa: önce ağ (güncel sürüm), yoksa önbellek
  if (r.mode === "navigate") {
    e.respondWith(
      fetch(r).then(res => {
        const cp = res.clone();
        caches.open(C).then(c => c.put("index.html", cp));
        return res;
      }).catch(() => caches.match("index.html"))
    );
    return;
  }
  // Ses, simge, yazı tipi: önce önbellek, yoksa ağdan alıp sakla
  e.respondWith(
    caches.match(r).then(m => m || fetch(r).then(res => {
      if (res.ok || res.type === "opaque") {
        const cp = res.clone();
        caches.open(C).then(c => c.put(r, cp));
      }
      return res;
    }))
  );
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then(ws => ws.length ? ws[0].focus() : self.clients.openWindow("./")));
});
