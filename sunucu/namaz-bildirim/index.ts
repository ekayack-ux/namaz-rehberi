// Namaz rehberi bildirim sunucusu (Supabase Edge Function).
// Telefon, önümüzdeki günlerin bildirim planını gönderir; pg_cron her dakika
// "gonder" çağırır, vakti gelen bildirimler Web Push ile telefona gider.
import postgres from "npm:postgres@3.4.5";
import webpush from "npm:web-push@3.6.7";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 3 });
const KONU = Deno.env.get("NAMAZ_VAPID_KONU") ?? "https://ekayack-ux.github.io/namaz-rehberi/";
const H = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: H });
// Sadece bilinen push servislerine gönderilir.
const SERVIS = [/\.googleapis\.com$/, /\.push\.apple\.com$/, /\.mozilla\.com$/, /\.mozaws\.net$/, /\.notify\.windows\.com$/];
const AZAMI_ABONE = 500, AZAMI_PLAN = 1500;

type Abone = { endpoint: string; keys: { p256dh: string; auth: string } };
const gecerli = (a: Abone | undefined) => {
  try {
    if (!a || typeof a.keys?.p256dh !== "string" || typeof a.keys?.auth !== "string") return false;
    const u = new URL(a.endpoint);
    return u.protocol === "https:" && SERVIS.some((r) => r.test(u.hostname)) && a.endpoint.length < 1000;
  } catch { return false; }
};

let vapid: { pub: string; priv: string } | null = null;
async function anahtar() {
  if (vapid) return vapid;
  let r = await sql`select pub, priv from namaz.anahtar where id = 1`;
  if (!r.length) {
    const k = webpush.generateVAPIDKeys();
    await sql`insert into namaz.anahtar (id, pub, priv) values (1, ${k.publicKey}, ${k.privateKey}) on conflict (id) do nothing`;
    r = await sql`select pub, priv from namaz.anahtar where id = 1`;
  }
  vapid = { pub: r[0].pub, priv: r[0].priv };
  webpush.setVapidDetails(KONU, vapid.pub, vapid.priv);
  return vapid;
}

async function yolla(a: { endpoint: string; p256dh: string; auth: string }, veri: unknown) {
  await anahtar();
  return webpush.sendNotification(
    { endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } },
    JSON.stringify(veri),
    { TTL: 1800, urgency: "high" },
  );
}

async function kaydet(b: { abone?: Abone; plan?: unknown[] }) {
  const a = b.abone;
  if (!gecerli(a)) return { hata: "abone" };
  const simdi = Date.now();
  const satir = (Array.isArray(b.plan) ? b.plan.slice(0, AZAMI_PLAN) : [])
    .map((p: any) => ({
      at: new Date(p?.at),
      baslik: String(p?.b ?? "").slice(0, 80),
      govde: String(p?.g ?? "").slice(0, 160),
      etiket: String(p?.e ?? "").slice(0, 40),
      tur: String(p?.t ?? "").slice(0, 10),
    }))
    .filter((r) => r.baslik && +r.at > simdi && +r.at < simdi + 20 * 864e5);
  return await sql.begin(async (tx) => {
    const var_ = await tx`select id from namaz.abone where endpoint = ${a!.endpoint}`;
    if (!var_.length) {
      const [{ n }] = await tx`select count(*)::int as n from namaz.abone`;
      if (n >= AZAMI_ABONE) return { hata: "dolu" };
    }
    const [ab] = await tx`
      insert into namaz.abone (endpoint, p256dh, auth) values (${a!.endpoint}, ${a!.keys.p256dh}, ${a!.keys.auth})
      on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, guncelleme = now()
      returning id`;
    await tx`delete from namaz.plan where abone_id = ${ab.id} and not gonderildi`;
    const kil = new Set((await tx`select etiket from namaz.kilinan where abone_id = ${ab.id}`).map((r) => r.etiket));
    const yeni = satir
      .filter((r) => !((r.tur === "hatirlat" || r.tur === "az") && kil.has(r.etiket)))
      .map((r) => ({ ...r, abone_id: ab.id }));
    if (yeni.length) await tx`insert into namaz.plan ${tx(yeni, "abone_id", "at", "baslik", "govde", "etiket", "tur")}`;
    return { ok: true, n: yeni.length };
  });
}

async function kildim(b: { endpoint?: string; etiket?: string; on?: boolean }) {
  const e = String(b.etiket ?? "").slice(0, 40);
  const [ab] = await sql`select id from namaz.abone where endpoint = ${String(b.endpoint ?? "")}`;
  if (!ab || !e) return { ok: false };
  if (b.on === false) {
    await sql`delete from namaz.kilinan where abone_id = ${ab.id} and etiket = ${e}`;
    return { ok: true };
  }
  await sql`insert into namaz.kilinan (abone_id, etiket) values (${ab.id}, ${e}) on conflict do nothing`;
  await sql`delete from namaz.plan where abone_id = ${ab.id} and etiket = ${e} and tur in ('hatirlat', 'az') and not gonderildi`;
  return { ok: true };
}

async function gonder() {
  // Aynı anda iki çağrı aynı bildirimi iki kez almasın diye satırlar kilitlenerek işaretlenir.
  const due = await sql`
    update namaz.plan p set gonderildi = true from namaz.abone a
    where a.id = p.abone_id and p.id in (
      select id from namaz.plan where not gonderildi and at <= now() order by at limit 300 for update skip locked)
    returning p.at, p.baslik, p.govde, p.etiket, p.tur, a.id as abone_id, a.endpoint, a.p256dh, a.auth`;
  const sinir = Date.now() - 10 * 60000; // 10 dakikadan eski kalmışsa göndermeye değmez
  let gonderilen = 0, silinen = 0, hata = 0;
  await Promise.all(due.filter((r) => +new Date(r.at) >= sinir).map(async (r) => {
    try {
      await yolla(r as any, { b: r.baslik, g: r.govde, e: r.etiket, t: r.tur });
      gonderilen++;
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) {
        await sql`delete from namaz.abone where id = ${r.abone_id}`;
        silinen++;
      } else { hata++; console.error("push", e?.statusCode, e?.body ?? String(e)); }
    }
  }));
  await sql`delete from namaz.plan where at < now() - interval '2 days'`;
  await sql`delete from namaz.kilinan where olusturma < now() - interval '3 days'`;
  return { islenen: due.length, gonderilen, silinen, hata };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: H });
  if (req.method !== "POST") return J({ hata: "yontem" }, 405);
  let b: any;
  try { b = JSON.parse(await req.text()); } catch { return J({ hata: "json" }, 400); }
  try {
    switch (b?.islem) {
      case "anahtar": return J({ pub: (await anahtar()).pub });
      case "kaydet": return J(await kaydet(b));
      case "kildim": return J(await kildim(b));
      case "sil":
        await sql`delete from namaz.abone where endpoint = ${String(b.endpoint ?? "")}`;
        return J({ ok: true });
      case "test": {
        const [a] = await sql`select endpoint, p256dh, auth from namaz.abone where endpoint = ${String(b.endpoint ?? "")}`;
        if (!a) return J({ hata: "abone" }, 404);
        await yolla(a as any, { b: "Namaz rehberi", g: "Bildirimler çalışıyor.", e: "test", t: "test" });
        return J({ ok: true });
      }
      case "gonder": return J(await gonder());
    }
    return J({ hata: "islem" }, 400);
  } catch (e) {
    console.error(e);
    return J({ hata: "sunucu" }, 500);
  }
});
