-- Seguridad extra: las tablas de la app solo las toca el servidor (clave service_role).
-- Quita todo permiso a las claves públicas (anon / authenticated) aunque algún día alguien
-- desactive por error la seguridad por filas. Se puede ejecutar siempre; no borra datos.
do $$
declare t text;
begin
  foreach t in array array['reservas', 'perfiles', 'mensajes'] loop
    if to_regclass('public.' || t) is not null then
      execute format('revoke all on table public.%I from anon, authenticated', t);
      execute format('alter table public.%I enable row level security', t);
    end if;
  end loop;
end $$;

-- Y que las tablas nuevas tampoco queden abiertas por defecto
alter default privileges in schema public revoke all on tables from anon, authenticated;
