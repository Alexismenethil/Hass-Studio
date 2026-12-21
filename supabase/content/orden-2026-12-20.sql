-- HASS Studio · orden de los proyectos (20 de diciembre de 2026)
-- Solo cambia el número de orden de los seis proyectos; textos, fotos y enlaces se quedan igual.
-- Orden: FFC Siding, SubeYA, Sabor a Retablo, Venddy, EduKids y, al final, Golden Pearl.

begin;

update public.portfolio_entries as p
set sort_order = o.n
from (values
  ('ffc-siding-solutions', 0),
  ('subeya', 1),
  ('sabor-a-retablo', 2),
  ('venddy', 3),
  ('edukids', 4),
  ('golden-pearl', 5)
) as o(slug, n)
where p.slug = o.slug;

commit;

-- Lo que quedó publicado, en orden
select sort_order as orden, title as proyecto
from public.portfolio_entries
where published
order by sort_order;
