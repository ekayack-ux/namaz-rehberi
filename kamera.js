// Namaz rehberi: kamera denemesi. Ön kamerayı açar, MediaPipe ile iskeleti bulur, duruşu (DURUS) çıkarır.
// Görüntü kaydedilmez ve telefondan çıkmaz. Model yalnızca bu dosya kullanılınca, kendi sitemizden iner.
(function (g) {
  const YOL = "vendor/mediapipe";
  const BAG = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
  const hata = (kod, e) => Object.assign(new Error(kod + (e && e.message ? ": " + e.message : "")), { kod });
  let modelSoz = null;

  function betik(src) {
    return new Promise((ok, no) => {
      const e = document.createElement("script");
      e.src = src; e.onload = ok;
      e.onerror = () => { e.remove(); no(new Error(src + " yüklenemedi")); };
      document.head.append(e);
    });
  }

  // Model bir kez hazırlanır; önce GPU, olmazsa CPU
  function modelAl() {
    if (!modelSoz) modelSoz = (async () => {
      if (!g.Vision) await betik(YOL + "/vision_bundle.js");
      const fs = await g.Vision.FilesetResolver.forVisionTasks(YOL);
      const ac = (d) => g.Vision.PoseLandmarker.createFromOptions(fs, {
        baseOptions: { modelAssetPath: YOL + "/pose_landmarker_lite.task", delegate: d },
        runningMode: "VIDEO", numPoses: 1
      });
      try { return { pl: await ac("GPU"), kip: "GPU", ac }; }
      catch (e) { return { pl: await ac("CPU"), kip: "CPU", ac }; }
    })().catch((e) => { modelSoz = null; throw hata("model", e); });
    return modelSoz;
  }

  async function kameraAc(video) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw hata("kamera-yok");
    let s;
    try {
      s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    } catch (e) {
      const izin = e && (e.name === "NotAllowedError" || e.name === "SecurityError");
      throw hata(izin && g.top === g.self ? "izin" : "kamera-yok", e); // önizleme çerçevesinde izin hiç sorulmaz
    }
    video.muted = true; video.playsInline = true; video.srcObject = s;
    video.play().catch(() => {});
    if (video.readyState < 2) {
      const hazir = await Promise.race([
        new Promise((r) => video.addEventListener("loadeddata", () => r(true), { once: true })),
        new Promise((r) => setTimeout(() => r(false), 8000))
      ]);
      if (!hazir) { s.getTracks().forEach((t) => t.stop()); video.srcObject = null; throw hata("kamera-yok"); }
    }
    return s;
  }

  function ciz(cx, lm, w, h) {
    const v = (i) => lm[i] && lm[i].visibility > 0.5, P = (i) => [lm[i].x * w, lm[i].y * h];
    cx.lineWidth = Math.max(3, w / 160); cx.lineCap = "round"; cx.strokeStyle = "#2bc4b0"; cx.fillStyle = "#fff";
    cx.beginPath();
    for (const [a, b] of BAG) if (v(a) && v(b)) { cx.moveTo(...P(a)); cx.lineTo(...P(b)); }
    cx.stroke();
    for (const i of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) if (v(i)) { cx.beginPath(); cx.arc(...P(i), cx.lineWidth * 1.2, 0, 7); cx.fill(); }
  }

  // video: <video>, tuval: <canvas>, yerlesim: "yan" | "on", bildir: her işlenen karede çağrılır,
  // iptal: true dönerse (ekran kapandı) kamera hiç açık bırakılmaz ve null döner
  async function baslat({ video, tuval, yerlesim, bildir, iptal = () => false }) {
    const D = g.DURUS, BEKLE = 5000; // önde: telefonu bırakıp ayağa kalkmak için süre
    let yer = yerlesim, taban = null, ornek = [], sabit = new D.Sabit(4), son = 0, kareler = [], bitti = false, raf = 0, gecis = false;
    let olcBas = performance.now() + BEKLE, hataSay = 0;
    // önce model: internet yoksa boşuna kamera izni sorulmaz
    const m = await modelAl();
    if (iptal()) return null;
    const s = await kameraAc(video);
    function dur() {
      bitti = true; cancelAnimationFrame(raf);
      s.getTracks().forEach((t) => t.stop());
      if (video.srcObject === s) video.srcObject = null;
    }
    if (iptal()) { dur(); return null; }
    const cx = tuval.getContext("2d");
    const kucuk = document.createElement("canvas"); kucuk.width = kucuk.height = 16;
    const kx = kucuk.getContext("2d", { willReadFrequently: true });

    function kare() {
      if (bitti) return;
      raf = requestAnimationFrame(kare);
      const t = performance.now();
      if (t - son < 66 || video.readyState < 2) return; // ~15 kare/sn yeter
      son = t;
      const w = video.videoWidth, h = video.videoHeight;
      if (!w) return;
      if (tuval.width !== w || tuval.height !== h) { tuval.width = w; tuval.height = h; }
      let r;
      try { r = m.pl.detectForVideo(video, t); hataSay = 0; }
      catch (e) {
        if (++hataSay % 30 === 0) bildir({ bozuk: true, yer, kip: m.kip });
        // bazı telefonlarda GPU yolu çalışırken bozulur: bir kez CPU'ya geç
        if (m.kip === "GPU" && !gecis) { gecis = true; m.ac("CPU").then((pl) => { m.pl = pl; m.kip = "CPU"; }).catch(() => {}); }
        return;
      }
      const lm = (r.landmarks && r.landmarks[0]) || null;
      cx.save(); cx.setTransform(-1, 0, 0, 1, w, 0); // ayna görünüm
      cx.drawImage(video, 0, 0, w, h);
      if (lm) ciz(cx, lm, w, h);
      cx.restore();
      kx.drawImage(video, 0, 0, 16, 16);
      const px = kx.getImageData(0, 0, 16, 16).data;
      let top = 0;
      for (let i = 0; i < px.length; i += 4) top += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
      const isik = top / 256 / 255;
      let ham;
      if (yer === "on") {
        const olc = D.onOlc(lm, w, h);
        if (!taban && olc && t >= olcBas) { ornek.push({ bas: olc.bas, olcek: olc.olcek, isik }); if (ornek.length >= 20) taban = D.tabanAl(ornek); }
        ham = D.on(olc, taban, isik);
      } else ham = D.yan(lm, w, h);
      const d = sabit.ekle(ham.d);
      kareler.push(t); while (t - kareler[0] > 1000) kareler.shift();
      const sayac = yer === "on" && !taban ? Math.max(0, Math.ceil((olcBas - t) / 1000)) : 0;
      bildir({ d, ad: D.AD[d], o: ham.o, kip: m.kip, fps: kareler.length, taban: !!taban, sayac, yer });
    }
    raf = requestAnimationFrame(kare);
    return {
      dur,
      yerlesim(y) { yer = y; taban = null; ornek = []; sabit = new D.Sabit(4); olcBas = performance.now() + BEKLE; },
      tabanSifirla() { taban = null; ornek = []; olcBas = performance.now() + BEKLE; }
    };
  }

  g.KAMERA = { baslat };
})(self);
