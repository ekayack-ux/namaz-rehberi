-- Namaz rehberi bildirim tabloları. Ayrı "namaz" şemasında durur; API'ye açık değildir,
-- sadece Edge Function veritabanı bağlantısıyla erişir.
create schema if not exists namaz;
revoke all on schema namaz from public, anon, authenticated;

create table if not exists namaz.abone (
  id bigint generated always as identity primary key,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  olusturma timestamptz not null default now(),
  guncelleme timestamptz not null default now()
);

create table if not exists namaz.plan (
  id bigint generated always as identity primary key,
  abone_id bigint not null references namaz.abone(id) on delete cascade,
  at timestamptz not null,
  baslik text not null,
  govde text not null default '',
  etiket text not null,
  tur text not null,
  gonderildi boolean not null default false
);
create index if not exists plan_bekleyen on namaz.plan (at) where not gonderildi;
create index if not exists plan_abone on namaz.plan (abone_id, etiket);

create table if not exists namaz.kilinan (
  abone_id bigint not null references namaz.abone(id) on delete cascade,
  etiket text not null,
  olusturma timestamptz not null default now(),
  primary key (abone_id, etiket)
);

-- VAPID anahtarı: ilk çağrıda fonksiyon üretip buraya yazar.
create table if not exists namaz.anahtar (
  id int primary key check (id = 1),
  pub text not null,
  priv text not null
);

alter table namaz.abone enable row level security;
alter table namaz.plan enable row level security;
alter table namaz.kilinan enable row level security;
alter table namaz.anahtar enable row level security;

-- Her dakika vakti gelen bildirimleri gönder (pg_cron + pg_net gerekir; adres projenin fonksiyon adresidir).
-- select cron.schedule('namaz-bildirim-gonder', '* * * * *', $$ select net.http_post(
--   url := 'https://<proje>.supabase.co/functions/v1/namaz-bildirim',
--   body := '{"islem":"gonder"}'::jsonb, headers := '{"Content-Type":"application/json"}'::jsonb,
--   timeout_milliseconds := 20000) $$);
