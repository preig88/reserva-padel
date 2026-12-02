-- Recordatorios de reservas (notificaciones push 2 horas antes).
-- Se puede ejecutar sin miedo: no borra nada.
--
-- IMPORTANTE: antes de ejecutarlo, sustituye __CRON_SECRET__ (al final) por el mismo valor que
-- la variable CRON_SECRET de Vercel.

-- 1. Dispositivos que han activado los recordatorios
create table if not exists push_suscripciones (
  id         uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users (id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  creada_en  timestamptz not null default now()
);
create index if not exists push_suscripciones_usuario_idx on push_suscripciones (usuario_id);
alter table push_suscripciones enable row level security;
revoke all on table public.push_suscripciones from anon, authenticated;
grant select, insert, update, delete on public.push_suscripciones to service_role;

-- 2. Cada reserva solo se avisa una vez
alter table reservas add column if not exists aviso_enviado_en timestamptz;

-- 3. Reclama las reservas que toca avisar (las marca y las devuelve, de una vez).
--    Toca avisar si empieza en 2 horas o menos, aún no ha empezado, y se hizo con más de 2 horas
--    de antelación (si se reserva con menos, ya se avisa en la propia app).
create or replace function reclamar_recordatorios()
returns table (id uuid, calle text, numero int, inicio timestamptz, fin timestamptz)
language sql as $$
  update reservas r
     set aviso_enviado_en = now()
   where r.aviso_enviado_en is null
     and r.inicio > now()
     and r.inicio - interval '2 hours' <= now()
     and r.creada_en <= r.inicio - interval '2 hours'
  returning r.id, r.calle, r.numero, r.inicio, r.fin;
$$;
revoke all on function public.reclamar_recordatorios() from public, anon, authenticated;
grant execute on function public.reclamar_recordatorios() to service_role;

-- 4. Cada 5 minutos, Supabase llama a la web para que envíe los avisos
create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  perform cron.unschedule('recordatorios-reservas');
exception when others then
  null; -- todavía no existía
end $$;

select cron.schedule(
  'recordatorios-reservas',
  '*/5 * * * *',
  $cron$
  select net.http_post(
    url := 'https://padeltikal.vercel.app/api/cron/recordatorios',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', '__CRON_SECRET__'),
    body := '{}'::jsonb,
    timeout_milliseconds := 9000
  );
  $cron$
);
