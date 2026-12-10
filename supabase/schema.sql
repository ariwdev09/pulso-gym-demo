-- =========================================================
-- GYM FOREVER — Base de datos (Supabase / PostgreSQL)
-- Pegar completo en Supabase > SQL Editor > New query > Run
-- =========================================================

-- ---------- Tablas ----------
create table if not exists public.planes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  area text not null check (area in ('gym','danza','ambos')),
  dias int not null check (dias > 0),
  precio numeric(10,2) not null default 0,
  created_at timestamptz not null default now()
);

-- Un perfil por cada usuario registrado (socio o administrador)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null,
  telefono text,
  email text,
  area text not null default 'gym' check (area in ('gym','danza','ambos')),
  rol text not null default 'socio' check (rol in ('socio','admin')),
  estado text not null default 'pendiente' check (estado in ('pendiente','activo','suspendido')),
  plan_id uuid references public.planes(id) on delete set null,
  fecha_inicio date,
  fecha_vencimiento date,
  nota_pago text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.ejercicios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  grupo text default '',
  area text not null default 'gym' check (area in ('gym','danza')),
  descripcion text default '',
  imagen_url text default '',
  created_at timestamptz not null default now()
);

-- items = [{ejercicio_id, series, reps, descanso, nota}, ...]
create table if not exists public.rutinas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  area text not null default 'gym' check (area in ('gym','danza')),
  descripcion text default '',
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- Una fila por socio y por semana (semana_inicio = lunes)
-- dias = {"1": {rutina_id, nota, comidas:{desayuno, media_manana, almuerzo, cena}}, ... "7": {...}}
create table if not exists public.semanas (
  id uuid primary key default gen_random_uuid(),
  socio_id uuid not null references public.profiles(id) on delete cascade,
  semana_inicio date not null,
  dias jsonb not null default '{}'::jsonb,
  nota text default '',
  updated_at timestamptz not null default now(),
  unique (socio_id, semana_inicio)
);

-- ---------- ¿El usuario actual es administrador? ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and rol = 'admin');
$$;

-- ---------- ¿El usuario actual es un socio con plan vigente? (activo y sin vencer, hora de Lima) ----------
create or replace function public.es_socio_vigente() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and estado = 'activo'
      and fecha_vencimiento is not null
      and fecha_vencimiento >= (now() at time zone 'America/Lima')::date
  );
$$;

-- ---------- Al registrarse en la web se crea su perfil (siempre como socio pendiente) ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nombre, telefono, email, area)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nombre', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'telefono',
    new.email,
    case when new.raw_user_meta_data->>'area' in ('gym','danza','ambos') then new.raw_user_meta_data->>'area' else 'gym' end
  );
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Seguridad (Row Level Security) ----------
-- Socio con plan vigente: ve SU perfil, SUS semanas y todos los ejercicios y rutinas.
-- Socio pendiente, vencido o suspendido: solo ve su perfil y los planes (precios). Nada de ejercicios, rutinas ni alimentación.
-- Administrador: ve y modifica todo. Nadie puede cambiarse a sí mismo el rol ni el estado.
alter table public.profiles   enable row level security;
alter table public.planes     enable row level security;
alter table public.ejercicios enable row level security;
alter table public.rutinas    enable row level security;
alter table public.semanas    enable row level security;

drop policy if exists "perfil propio o admin" on public.profiles;
create policy "perfil propio o admin" on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists "admin modifica perfiles" on public.profiles;
create policy "admin modifica perfiles" on public.profiles for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin elimina perfiles" on public.profiles;
create policy "admin elimina perfiles" on public.profiles for delete using (public.is_admin());

drop policy if exists "socios leen" on public.planes;
create policy "socios leen" on public.planes for select using (auth.role() = 'authenticated');
do $$ declare t text; begin
  foreach t in array array['ejercicios','rutinas'] loop
    execute format('drop policy if exists "socios leen" on public.%I', t);
    execute format('create policy "socios leen" on public.%I for select using (public.is_admin() or public.es_socio_vigente())', t);
  end loop;
  foreach t in array array['planes','ejercicios','rutinas'] loop
    execute format('drop policy if exists "admin escribe" on public.%I', t);
    execute format('create policy "admin escribe" on public.%I for all using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

drop policy if exists "semana propia o admin" on public.semanas;
create policy "semana propia o admin" on public.semanas for select using (public.is_admin() or (socio_id = auth.uid() and public.es_socio_vigente()));
drop policy if exists "admin escribe semanas" on public.semanas;
create policy "admin escribe semanas" on public.semanas for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Fotos de ejercicios (Storage) ----------
insert into storage.buckets (id, name, public) values ('ejercicios', 'ejercicios', true)
  on conflict (id) do nothing;
drop policy if exists "fotos publicas" on storage.objects;
create policy "fotos publicas" on storage.objects for select using (bucket_id = 'ejercicios');
drop policy if exists "admin sube fotos" on storage.objects;
create policy "admin sube fotos" on storage.objects for insert with check (bucket_id = 'ejercicios' and public.is_admin());
drop policy if exists "admin borra fotos" on storage.objects;
create policy "admin borra fotos" on storage.objects for delete using (bucket_id = 'ejercicios' and public.is_admin());

-- ---------- Planes iniciales (editar desde el panel) ----------
insert into public.planes (nombre, area, dias, precio)
select * from (values
  ('Forever Gym mensual','gym',30,129), ('Forever Dance mensual','danza',30,139),
  ('Forever Total mensual','ambos',30,189), ('Forever Gym trimestral','gym',90,349)
) v(nombre, area, dias, precio)
where not exists (select 1 from public.planes);

-- =========================================================
-- DESPUÉS de registrar la cuenta del dueño desde la web, conviértela en administrador:
--   update public.profiles set rol = 'admin', estado = 'activo' where email = 'CORREO-DEL-DUEÑO';
-- =========================================================

-- Permisos de acceso para usuarios con sesión iniciada.
-- Supabase ya no da acceso automático a las tablas nuevas; esto lo concede.
-- Las reglas de seguridad (RLS) siguen decidiendo QUÉ filas ve cada uno.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.planes, public.profiles, public.ejercicios, public.rutinas, public.semanas to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.es_socio_vigente() to authenticated;
