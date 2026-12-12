// Namaz rehberi: bildirim planı. Sayfa da service worker da bunu kullanır.
// Önümüzdeki günler için hangi saatte hangi bildirimin geleceğini çıkarır.
(function (g) {
  const M = 60000;
  const AD = { sabah: "Sabah", ogle: "Öğle", ikindi: "İkindi", aksam: "Akşam", yatsi: "Yatsı" };
  const hm = (t) => new Date(t).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  const sure = (ms) => { const m = Math.max(0, Math.round(ms / M)), h = Math.floor(m / 60); return h ? `${h} sa ${m % 60} dk` : `${m} dk`; };
  const gunAnah = (d) => d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  function vakit(o, d) {
    const t = new adhan.PrayerTimes(new adhan.Coordinates(o.lat, o.lng), d, adhan.CalculationMethod.Turkey());
    return { imsak: +t.fajr, gunes: +t.sunrise, ogle: +t.dhuhr, ikindi: +t.asr, aksam: +t.maghrib, yatsi: +t.isha };
  }
  // o: {lat, lng, gun, hat (dk, 0 = kapalı), bVakit, bAz, bKer, sessiz, kil: ["2026-12-12|ogle", ...]}
  g.planUret = function (o) {
    const P = [], simdi = Date.now(), ar = (+o.hat || 0) * M, kil = new Set(o.kil || []);
    const ekle = (at, t, e, b, gv) => { if (at > simdi) P.push({ at, t, e, b, g: gv }); };
    const d0 = new Date(); d0.setHours(12, 0, 0, 0);
    for (let i = -1; i < (o.gun || 14); i++) {
      const d = new Date(d0); d.setDate(d0.getDate() + i);
      const n = new Date(d); n.setDate(d.getDate() + 1);
      const t = vakit(o, d), tn = vakit(o, n), k = gunAnah(d);
      const gece = new Date(d); gece.setHours(23, 0, 0, 0);
      const V = { sabah: [t.imsak, t.gunes], ogle: [t.ogle, t.ikindi], ikindi: [t.ikindi, t.aksam - 45 * M], aksam: [t.aksam, t.yatsi], yatsi: [t.yatsi, tn.imsak] };
      for (const v in V) {
        const [b, e] = V[v], et = k + "|" + v, ad = AD[v];
        if (o.bVakit) ekle(b, "vakit", et, ad + " namazı vakti girdi", hm(b) + "–" + hm(e) + " · Rehberle kılmak için dokun.");
        if (kil.has(et)) continue;
        const sessiz = o.sessiz && v === "yatsi"; // gece 23.00'ten sonra yatsı hatırlatması yok
        const az = e - 30 * M, azVar = o.bAz && az > b && !sessiz;
        if (azVar) ekle(az, "az", et, v === "ikindi" ? "Kerahate 30 dakika kaldı" : ad + " vakti çıkıyor",
          v === "ikindi" ? "İkindiyi kılmadıysan şimdi kıl." : "Çıkmasına 30 dakika kaldı. Kılmadıysan şimdi kıl.");
        if (ar) {
          const son = sessiz ? Math.min(e, +gece) : e;
          for (let s = b + ar; s < son; s += ar) {
            if (azVar && Math.abs(s - az) < ar / 2) continue;
            ekle(s, "hatirlat", et, ad + " farzını kıldın mı?", e - s > 3 * 60 * M ? "Kılmadıysan şimdi kılabilirsin." : "Vaktin çıkmasına " + sure(e - s) + " var.");
          }
        }
      }
      if (o.bKer) {
        ekle(t.gunes, "kerahat", k + "|dogus", "Kerahat vakti: güneş doğdu", "Güneş yükselene kadar (" + hm(t.gunes + 45 * M) + ") namaz kılınmaz.");
        ekle(t.ogle - 15 * M, "kerahat", k + "|istiva", "Kerahat vakti: güneş tepede", "Öğle vakti girene kadar (" + hm(t.ogle) + ") namaz kılınmaz.");
        ekle(t.aksam - 45 * M, "kerahat", k + "|ikindi", "Kerahat vakti: güneş sararıyor", "Akşama kadar sadece bugünün ikindi farzı kılınabilir.");
      }
    }
    return P.sort((a, b) => a.at - b.at);
  };
})(self);
