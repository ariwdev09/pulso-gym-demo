-- Permisos de acceso para usuarios con sesión iniciada.
-- Supabase ya no da acceso automático a las tablas nuevas; esto lo concede.
-- Las reglas de seguridad (RLS) siguen decidiendo QUÉ filas ve cada uno.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.planes, public.profiles, public.ejercicios, public.rutinas, public.semanas to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.es_socio_vigente() to authenticated;
