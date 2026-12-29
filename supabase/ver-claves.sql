-- =========================================================
-- Forever · El administrador puede VER la contraseña de cada socio
-- Pegar completo en Supabase → SQL Editor → Run (una sola vez).
-- Requiere haber ejecutado antes cuentas-admin.sql.
-- No cambia la contraseña de nadie.
-- =========================================================

-- Las contraseñas de acceso están cifradas y no se pueden leer. Por eso, desde ahora,
-- se guarda aparte la que genera el panel. Está en un esquema que la web no puede
-- consultar: solo se lee con la función de abajo, y solo un administrador.
create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;
create table if not exists privado.claves_socios (
  socio_id   uuid primary key references auth.users(id) on delete cascade,
  clave      text not null,
  updated_at timestamptz not null default now()
);
alter table privado.claves_socios enable row level security;
revoke all on privado.claves_socios from public, anon, authenticated;

-- Poner una contraseña a un socio: ahora además la guarda para poder verla
create or replace function public.admin_cambiar_clave(p_id uuid, p_clave text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Solo el administrador puede hacer esto.'; end if;
  if p_clave is null or p_clave !~ '^[0-9]{6}$' then raise exception 'La contraseña debe ser de 6 números.'; end if;
  if not exists (select 1 from public.profiles where id = p_id and rol = 'socio') then
    raise exception 'No se encontró a ese socio.';
  end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_clave, extensions.gen_salt('bf', 10)), updated_at = now()
   where id = p_id;
  delete from auth.sessions where user_id = p_id;
  insert into privado.claves_socios (socio_id, clave) values (p_id, p_clave)
  on conflict (socio_id) do update set clave = excluded.clave, updated_at = now();
end; $$;

-- Ver la contraseña actual. Devuelve vacío si no está guardada o si ya no es la vigente.
create or replace function public.admin_ver_clave(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_clave text;
begin
  if not public.is_admin() then raise exception 'Solo el administrador puede hacer esto.'; end if;
  select c.clave into v_clave
    from privado.claves_socios c
    join auth.users u on u.id = c.socio_id
    join public.profiles p on p.id = c.socio_id
   where c.socio_id = p_id and p.rol = 'socio'
     and u.encrypted_password = extensions.crypt(c.clave, u.encrypted_password);
  return v_clave;
end; $$;

revoke execute on function public.admin_cambiar_clave(uuid, text) from public, anon;
revoke execute on function public.admin_ver_clave(uuid) from public, anon;
grant execute on function public.admin_cambiar_clave(uuid, text) to authenticated;
grant execute on function public.admin_ver_clave(uuid) to authenticated;
notify pgrst, 'reload schema';

select 'listo' as resultado;
