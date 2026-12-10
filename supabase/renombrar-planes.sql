-- Cambia "Danza" por "Forever Dance" en los nombres de los planes guardados.
update public.planes set nombre = 'Forever Dance mensual' where nombre = 'Danza mensual';
update public.planes set nombre = 'Forever Total mensual' where nombre = 'Full (gym + danza) mensual';
update public.planes set nombre = 'Forever Gym mensual' where nombre = 'Gym mensual';
update public.planes set nombre = 'Forever Gym trimestral' where nombre = 'Gym trimestral';
select nombre, area, dias, precio from public.planes order by precio;
