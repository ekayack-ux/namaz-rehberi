// Namaz rehberi: çevrimdışı çalışma ve bildirimler. Sürüm değişince eski önbellek silinir.
const C = "namaz-v4";
const VERI = "namaz-veri"; // sayfanın bildirim ayarları ve "kıldım" işaretleri; sürümle silinmez
const MODEL = "namaz-model"; // kamera modeli (~20 MB); yalnızca kamera açılınca iner, sürümle silinmez
const SHELL = ["./", "index.html", "plan.js", "durus.js", "vendor/adhan.umd.min.js", "vendor/magvar.min.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];
importScripts("vendor/adhan.umd.min.js", "plan.js");

self.addEventListener("install", e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== C && k !== VERI && k !== MODEL).map(k => caches.delete(k))))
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
        caches.open(r.url.includes("/vendor/mediapipe/") ? MODEL : C).then(c => c.put(r, cp));
      }
      return res;
    }))
  );
});

/* ---------- bildirimler ---------- */
const oku = k => caches.open(VERI).then(c => c.match(k)).then(r => r ? r.json() : null).catch(() => null);
const yaz = (k, v) => caches.open(VERI).then(c => c.put(k, new Response(JSON.stringify(v))));
const sunucu = (ayar, govde) => fetch(ayar.sunucu, { method: "POST", body: JSON.stringify(govde) });

// Plan, sayfa açılmasa da 2 günde bir buradan yenilenir; böylece bildirimler kesilmez.
async function planTazele(sub) {
  const ayar = await oku("ayar.json"), son = await oku("son.json");
  if (!ayar || !ayar.sunucu || !sub) return;
  if (son && Date.now() - son.t < 2 * 864e5) return;
  const r = await sunucu(ayar, { islem: "kaydet", abone: sub.toJSON(), plan: planUret(ayar) });
  if (r.ok) await yaz("son.json", { t: Date.now() });
}

self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { b: e.data ? e.data.text() : "Namaz rehberi" }; }
  const sor = d.t === "hatirlat" || d.t === "az";
  const goster = self.registration.showNotification(d.b || "Namaz rehberi", {
    body: d.g || "",
    icon: "icons/icon-192.png",
    badge: "icons/icon-192.png",
    tag: d.e || "namaz",
    renotify: true,
    data: { e: d.e, t: d.t },
    actions: sor ? [{ action: "kildim", title: "Kıldım" }] : []
  });
  e.waitUntil(Promise.all([goster, d.t === "vakit" ? self.registration.pushManager.getSubscription().then(planTazele).catch(() => {}) : null]));
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const d = e.notification.data || {};
  if (e.action === "kildim" && d.e) {
    // Sunucuya bildir (o vaktin hatırlatmaları durur), sayfa da açılınca işaretler
    e.waitUntil((async () => {
      const liste = (await oku("kildim.json")) || [];
      if (!liste.includes(d.e)) liste.push(d.e);
      await yaz("kildim.json", liste);
      const ayar = await oku("ayar.json"), sub = await self.registration.pushManager.getSubscription();
      if (ayar && ayar.sunucu && sub) await sunucu(ayar, { islem: "kildim", endpoint: sub.endpoint, etiket: d.e }).catch(() => {});
    })());
    return;
  }
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => ws.length ? ws[0].focus() : self.clients.openWindow("./#namaz")));
});

// Telefon aboneliği yenilerse yeni aboneliği sunucuya kaydet
self.addEventListener("pushsubscriptionchange", e => {
  e.waitUntil((async () => {
    const ayar = await oku("ayar.json");
    if (!ayar || !ayar.sunucu) return;
    const eski = e.oldSubscription;
    const sub = e.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: eski && eski.options.applicationServerKey });
    await sunucu(ayar, { islem: "kaydet", abone: sub.toJSON(), plan: planUret(ayar) });
    if (eski) await sunucu(ayar, { islem: "sil", endpoint: eski.endpoint }).catch(() => {});
  })());
});
