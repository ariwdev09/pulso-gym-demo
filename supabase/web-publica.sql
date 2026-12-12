-- =========================================================
-- Forever · Precios y fotos de la web editables desde el panel
-- Pegar completo en Supabase → SQL Editor → Run (una sola vez).
-- =========================================================

-- 1) Precios: cualquier visitante puede VER los planes (no cambiarlos)
grant select on public.planes to anon;
drop policy if exists "visitantes ven planes" on public.planes;
create policy "visitantes ven planes" on public.planes for select to anon using (true);

-- 2) Fotos y videos de la web (un registro por cada espacio de la página)
create table if not exists public.web_media (
  slot       text primary key,
  tipo       text not null default 'foto' check (tipo in ('foto', 'youtube')),
  url        text not null,
  updated_at timestamptz not null default now()
);
alter table public.web_media enable row level security;
grant select on public.web_media to anon, authenticated;
grant insert, update, delete on public.web_media to authenticated;
drop policy if exists "todos ven fotos web" on public.web_media;
create policy "todos ven fotos web" on public.web_media for select using (true);
drop policy if exists "admin edita fotos web" on public.web_media;
create policy "admin edita fotos web" on public.web_media for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 3) Carpeta pública para las fotos (máx. 5 MB por foto, solo imágenes)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('web', 'web', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];
drop policy if exists "admin sube fotos web" on storage.objects;
create policy "admin sube fotos web" on storage.objects for insert to authenticated
  with check (bucket_id = 'web' and public.is_admin());
drop policy if exists "admin borra fotos web" on storage.objects;
create policy "admin borra fotos web" on storage.objects for delete to authenticated
  using (bucket_id = 'web' and public.is_admin());

select 'listo' as resultado;
