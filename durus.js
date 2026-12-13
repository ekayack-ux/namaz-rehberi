// Namaz rehberi: kameradan gelen iskeletten duruş çıkarır (ayakta, rükû, secde, oturuş).
// Saf hesap; sayfa da testler de kullanır. Eşikler ilk denemeye göredir, gerçek denemeyle ayarlanacak.
(function (g) {
  const GOR = 0.5; // bu görünürlüğün altındaki nokta yok sayılır
  const derece = (r) => r * 180 / Math.PI;
  // (dx, dy) vektörünün (0, yon) dikeyiyle açısı; y aşağı doğru artar
  const dikeyAci = (dx, dy, yon) => derece(Math.acos(Math.max(-1, Math.min(1, (dy * yon) / (Math.hypot(dx, dy) || 1)))));
  const orta = (l) => { const s = l.slice().sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  // Yandan bakış. lm: 33 nokta {x, y, visibility} (0–1), w/h: kare boyutu
  function yan(lm, w, h) {
    if (!lm) return { d: "yok", o: null };
    const v = (i) => (lm[i] && lm[i].visibility) || 0;
    // kameraya yakın taraf: omuz + kalça + diz görünürlüğü yüksek olan
    const sol = [11, 23, 25, 27], sag = [12, 24, 26, 28];
    const t = v(11) + v(23) + v(25) >= v(12) + v(24) + v(26) ? sol : sag;
    if (v(t[0]) < GOR || v(t[1]) < GOR || v(t[2]) < GOR) return { d: "yok", o: null };
    const p = (i) => ({ x: lm[i].x * w, y: lm[i].y * h });
    const S = p(t[0]), H = p(t[1]), K = p(t[2]);
    // baş: burun, görünmüyorsa kulaklar, o da yoksa gözler (secdede burun sık kaybolur)
    const basY = [[0], [7, 8], [2, 5]].map((l) => l.filter((i) => v(i) >= GOR)).find((l) => l.length);
    const boy = Math.hypot(S.x - H.x, S.y - H.y) || 1;
    const govde = dikeyAci(S.x - H.x, S.y - H.y, -1); // 0 = dik, 90 = yatay
    const uyluk = dikeyAci(K.x - H.x, K.y - H.y, 1); // 0 = aşağı dik, 90 = yatay
    const bas = basY ? (basY.reduce((t, i) => t + lm[i].y * h, 0) / basY.length - H.y) / boy : null; // + = baş kalçanın altında
    const o = { govde, uyluk, bas };
    let d = "gecis";
    if (bas !== null && bas > 0.3 && govde > 60) d = "secde";
    else if (bas !== null && govde >= 50 && govde <= 120 && uyluk < 35 && bas >= -0.6 && bas <= 0.3) d = "ruku";
    else if (govde < 30 && uyluk < 30) d = "ayakta";
    else if (govde < 45 && uyluk > 55) d = "oturus";
    return { d, o };
  }

  // Önden, yerden bakış: başın yeri ve omuz genişliği
  function onOlc(lm, w, h) {
    if (!lm) return null;
    const v = (i) => (lm[i] && lm[i].visibility) || 0;
    if (v(0) < GOR || v(11) < GOR || v(12) < GOR) return null;
    return { bas: lm[0].y, olcek: Math.hypot((lm[11].x - lm[12].x) * w, (lm[11].y - lm[12].y) * h) / w };
  }

  function on(olc, taban, isik) {
    const o = { bas: olc ? olc.bas : null, olcek: olc ? olc.olcek : null, isik };
    let d;
    if (!taban) d = olc ? "ayakta" : "yok";
    else if (!olc) d = isik < 0.6 * taban.isik ? "secde" : "yok";
    else if (olc.olcek > 1.8 * taban.olcek) d = "secde";
    else if (olc.bas - taban.bas > 0.12 || olc.olcek > 1.3 * taban.olcek) d = "asagi";
    else d = "ayakta";
    return { d, o };
  }

  const tabanAl = (l) => ({ bas: orta(l.map((x) => x.bas)), olcek: orta(l.map((x) => x.olcek)), isik: orta(l.map((x) => x.isik)) });

  // Titremeyi önler: aynı sonuç n kare üst üste gelince kabul edilir
  class Sabit {
    constructor(n) { this.n = n; this.son = null; this.say = 0; this.kabul = "yok"; }
    ekle(d) {
      if (d === this.son) this.say++; else { this.son = d; this.say = 1; }
      if (this.say >= this.n) this.kabul = d;
      return this.kabul;
    }
  }

  const AD = { ayakta: "Ayakta", ruku: "Rükû", secde: "Secde", oturus: "Oturuş", asagi: "Aşağıda", gecis: "Geçişte", yok: "Göremiyorum" };
  g.DURUS = { yan, onOlc, on, tabanAl, Sabit, AD };
})(self);
