-- =========================================================
-- Forever · El administrador gestiona las cuentas de los socios
-- Pegar completo en Supabase → SQL Editor → Run (una sola vez).
-- No borra ni cambia ninguna cuenta: solo crea las funciones que usa el panel
-- y al final muestra la lista de usuarios.
-- Todas comprueban que quien las usa sea administrador, y ninguna
-- puede tocar la cuenta de otro administrador.
-- =========================================================

-- 1) Poner una contraseña nueva a un socio (cierra sus sesiones abiertas)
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
end; $$;

-- 2) Eliminar a un socio por completo, para que su celular quede libre
create or replace function public.admin_eliminar_socio(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Solo el administrador puede hacer esto.'; end if;
  if not exists (select 1 from public.profiles where id = p_id and rol = 'socio') then
    raise exception 'No se encontró a ese socio.';
  end if;
  delete from auth.users where id = p_id; -- su perfil y sus semanas se borran con la cuenta
end; $$;

-- 3) Registrar un celular cuya cuenta quedó suelta (se eliminó de la lista, pero no su acceso)
create or replace function public.admin_recuperar_socio(p_telefono text, p_nombre text, p_area text, p_clave text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := '51' || p_telefono || '@socios.forevergymoroya.com';
  v_id uuid;
  v_nombre text;
begin
  if not public.is_admin() then raise exception 'Solo el administrador puede hacer esto.'; end if;
  if p_telefono is null or p_telefono !~ '^[0-9]{9}$' then raise exception 'Revisa el celular (9 dígitos).'; end if;
  select id into v_id from auth.users where email = v_email;
  if v_id is null then raise exception 'No se encontró una cuenta con ese celular.'; end if;
  select nombre into v_nombre from public.profiles where id = v_id;
  if found then
    raise exception 'Ese celular ya es de la cuenta de "%". Búscala en la lista de socios y usa el botón Contraseña.', v_nombre;
  end if;
  insert into public.profiles (id, nombre, telefono, email, area) values (v_id, p_nombre, p_telefono, v_email, p_area);
  perform public.admin_cambiar_clave(v_id, p_clave);
  return v_id;
end; $$;

-- 4) Cambiar el celular con el que entra un socio
create or replace function public.admin_cambiar_celular(p_id uuid, p_telefono text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_email text := '51' || p_telefono || '@socios.forevergymoroya.com';
begin
  if not public.is_admin() then raise exception 'Solo el administrador puede hacer esto.'; end if;
  if p_telefono is null or p_telefono !~ '^[0-9]{9}$' then raise exception 'Revisa el celular (9 dígitos).'; end if;
  if not exists (select 1 from public.profiles where id = p_id and rol = 'socio') then
    raise exception 'No se encontró a ese socio.';
  end if;
  if exists (select 1 from auth.users where email = v_email and id <> p_id) then
    raise exception 'Ese celular ya tiene otra cuenta.';
  end if;
  update auth.users set email = v_email, updated_at = now()
   where id = p_id and email like '%@socios.forevergymoroya.com';
  if found then
    update auth.identities
       set identity_data = identity_data || jsonb_build_object('email', v_email), updated_at = now()
     where user_id = p_id and provider = 'email';
    update public.profiles set email = v_email where id = p_id;
  end if;
  update public.profiles set telefono = p_telefono where id = p_id;
end; $$;

-- Solo con sesión iniciada (y dentro de cada función, solo administradores)
revoke execute on function public.admin_cambiar_clave(uuid, text) from public, anon;
revoke execute on function public.admin_eliminar_socio(uuid) from public, anon;
revoke execute on function public.admin_recuperar_socio(text, text, text, text) from public, anon;
revoke execute on function public.admin_cambiar_celular(uuid, text) from public, anon;
grant execute on function public.admin_cambiar_clave(uuid, text) to authenticated;
grant execute on function public.admin_eliminar_socio(uuid) to authenticated;
grant execute on function public.admin_recuperar_socio(text, text, text, text) to authenticated;
grant execute on function public.admin_cambiar_celular(uuid, text) to authenticated;
notify pgrst, 'reload schema';

-- 5) Lista de TODOS los usuarios, incluidas las cuentas sueltas
select coalesce(p.nombre, u.raw_user_meta_data->>'nombre') as nombre,
       coalesce(p.telefono, u.raw_user_meta_data->>'telefono') as celular,
       u.email as entra_con,
       coalesce(p.rol, 'SIN PERFIL (cuenta suelta)') as rol,
       p.estado,
       p.fecha_vencimiento as vence,
       (u.created_at at time zone 'America/Lima')::date as registrado,
       (u.last_sign_in_at at time zone 'America/Lima')::date as ultimo_ingreso
from auth.users u
left join public.profiles p on p.id = u.id
order by u.created_at desc;
