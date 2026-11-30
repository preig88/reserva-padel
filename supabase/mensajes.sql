-- Mensajes de contacto de los vecinos (se leen en la pestaña Admin).
-- Se puede ejecutar sin miedo: no borra nada.
create table if not exists mensajes (
  id         uuid primary key default gen_random_uuid(),
  usuario_id uuid references auth.users (id) on delete set null,
  nombre     text not null,
  email      text not null,
  calle      text not null,
  numero     int  not null,
  texto      text not null check (char_length(texto) between 3 and 1500),
  leido      boolean not null default false,
  creado_en  timestamptz not null default now()
);

create index if not exists mensajes_creado_idx on mensajes (creado_en desc);

alter table mensajes enable row level security;

grant select, insert, update, delete on public.mensajes to service_role;
