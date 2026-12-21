-- HASS Studio · proyectos y retrato (20 de diciembre de 2026)
-- Pégalo completo en Supabase → SQL Editor → Run. Puedes correrlo más de una vez sin problema.
--
-- 1. Golden Pearl, SubeYA y FFC: solo cambian fotos, video, enlace y orden. Sus textos se quedan como están.
-- 2. EduKids, Sabor a Retablo y Venddy: entran completos. Si ya existiera alguno con ese nombre, se actualiza.
-- 3. Tu foto de LinkedIn pasa a ser tu retrato (inicio, estudio y pie de página).
-- Si algo falla, no se guarda nada.

begin;

-- Golden Pearl
insert into public.portfolio_entries (id, slug, title, category_id, year, cover, video, url, description, challenge, approach, services, gallery, featured, published, concept, kind, sort_order)
values (
  gen_random_uuid(),
  'golden-pearl',
  'Golden Pearl',
  'websites',
  2026,
  'https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742866/byhass-golden-pearl-web-01.jpg',
  'https://res.cloudinary.com/dcifl4uyj/video/upload/v1797742879/byhass-golden-pearl-recorrido.mp4',
  'https://goldenpearlcleaningservices.com',
  '{"es": "Sitio bilingüe y panel propio para una empresa de limpieza residencial: fotografía cálida, servicios contados como capítulos y una cotización guiada en pocos pasos.", "en": "A bilingual website and in-house panel for a residential cleaning company: warm photography, services told as chapters and a guided quote in a few steps."}'::jsonb,
  '{"es": "Una marca de limpieza que debía sentirse cercana y de confianza, no como un catálogo. Y una dueña que necesitaba editar servicios y textos sin depender de nadie.", "en": "A cleaning brand that had to feel close and trustworthy, not like a catalogue — and an owner who needed to edit services and copy on her own."}'::jsonb,
  '{"es": "Dirección de arte cálida, tipografía editorial y un recorrido por los servicios ligado al scroll. Por detrás, un panel con acceso seguro de doble factor, borradores, historial y publicación en dos idiomas.", "en": "Warm art direction, editorial type and a scroll-driven tour of the services. Behind it, a panel with two-factor sign-in, drafts, history and bilingual publishing."}'::jsonb,
  '["Art direction", "Web design", "Development", "Content panel"]'::jsonb,
  '["https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742866/byhass-golden-pearl-web-01.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742867/byhass-golden-pearl-web-02.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742868/byhass-golden-pearl-web-03.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742869/byhass-golden-pearl-web-04.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742870/byhass-golden-pearl-web-05.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742871/byhass-golden-pearl-web-06.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742872/byhass-golden-pearl-web-07.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742874/byhass-golden-pearl-movil-01.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742875/byhass-golden-pearl-movil-02.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742875/byhass-golden-pearl-movil-03.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742877/byhass-golden-pearl-movil-04.jpg"]'::jsonb,
  true,
  true,
  false,
  'website',
  5
)
on conflict (slug) do update set
  url = excluded.url,
  cover = excluded.cover,
  video = excluded.video,
  gallery = excluded.gallery,
  sort_order = excluded.sort_order;

-- SubeYA
insert into public.portfolio_entries (id, slug, title, category_id, year, cover, video, url, description, challenge, approach, services, gallery, featured, published, concept, kind, sort_order)
values (
  gen_random_uuid(),
  'subeya',
  'SubeYA',
  'mobile',
  2026,
  'https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742891/byhass-subeya-web-01.jpg',
  'https://res.cloudinary.com/dcifl4uyj/video/upload/v1797742899/byhass-subeya-recorrido.mp4',
  'https://subeya.site',
  '{"es": "Una app para descubrir los lugares y negocios de Ayacucho y moverse por la ciudad: rutas en el mapa, reels, turismo y una web donde cada negocio publica el suyo.", "en": "An app to discover the places and businesses of Ayacucho and move around the city: routes on the map, reels, tourism and a website where every business publishes its own."}'::jsonb,
  '{"es": "Reunir en una sola app lo que una ciudad recomienda de boca en boca —dónde comer, qué visitar, qué combi tomar— y que los negocios locales aparecieran sin intermediarios.", "en": "Bring into one app what a city recommends by word of mouth — where to eat, what to see, which bus to take — and let local businesses appear without middlemen."}'::jsonb,
  '{"es": "App nativa para Android, con iOS en camino; una API en tiempo real con mapas y rutas; y una web pública donde cada negocio sube sus fotos, con un panel de aprobación detrás.", "en": "A native Android app, with iOS on the way; a real-time API with maps and routes; and a public website where each business uploads its photos, with an approvals panel behind it."}'::jsonb,
  '["Product design", "Mobile app", "Web platform", "Maps & routes"]'::jsonb,
  '["https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742891/byhass-subeya-web-01.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1791562231/hass-subeya-app-01.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742892/byhass-subeya-web-02.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742893/byhass-subeya-web-03.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742894/byhass-subeya-web-04.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1791562232/hass-subeya-app-02.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1791562232/hass-subeya-app-03.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1791562233/hass-subeya-app-04.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1791562234/hass-subeya-app-05.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1791562234/hass-subeya-app-06.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742895/byhass-subeya-movil-01.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742896/byhass-subeya-movil-02.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742897/byhass-subeya-movil-03.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742898/byhass-subeya-movil-04.jpg"]'::jsonb,
  true,
  true,
  false,
  'mobile',
  1
)
on conflict (slug) do update set
  url = excluded.url,
  cover = excluded.cover,
  video = excluded.video,
  gallery = excluded.gallery,
  sort_order = excluded.sort_order;

-- FFC Siding Solutions
insert into public.portfolio_entries (id, slug, title, category_id, year, cover, video, url, description, challenge, approach, services, gallery, featured, published, concept, kind, sort_order)
values (
  gen_random_uuid(),
  'ffc-siding-solutions',
  'FFC Siding Solutions',
  'websites',
  2026,
  'https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742880/byhass-ffc-siding-web-01.jpg',
  'https://res.cloudinary.com/dcifl4uyj/video/upload/v1797742889/byhass-ffc-siding-recorrido.mp4',
  'https://ffcsidingsolutions.com',
  '{"es": "Web bilingüe para una empresa familiar de revestimientos en Carolina del Norte: casas reales a pantalla completa, seis servicios contados como capítulos y contacto directo desde el teléfono.", "en": "A bilingual website for a family siding company in North Carolina: real homes full-screen, six services told as chapters and direct contact from any phone."}'::jsonb,
  '{"es": "Mostrar más de veinte años de oficio con fotos de obra reales, y que un propietario pudiera pedir presupuesto en segundos desde el móvil.", "en": "Show more than twenty years of craft through real job-site photos, and let a homeowner ask for an estimate in seconds from a phone."}'::jsonb,
  '{"es": "Tipografía ligera sobre fotografía de obra, movimiento nativo ligado al scroll y una barra de llamada, SMS y cotización siempre a mano. Contenido editable, imágenes en Cloudinary y rendimiento verificado en móviles.", "en": "Light type over job-site photography, native scroll-linked motion and a call, text and estimate bar always at hand. Editable content, Cloudinary media and performance verified on phones."}'::jsonb,
  '["Web design", "Development", "Bilingual content", "Performance"]'::jsonb,
  '["https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742880/byhass-ffc-siding-web-01.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742881/byhass-ffc-siding-web-02.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742882/byhass-ffc-siding-web-03.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742882/byhass-ffc-siding-web-04.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742884/byhass-ffc-siding-web-05.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742885/byhass-ffc-siding-web-06.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742886/byhass-ffc-siding-movil-01.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742886/byhass-ffc-siding-movil-02.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742887/byhass-ffc-siding-movil-03.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742888/byhass-ffc-siding-movil-04.jpg"]'::jsonb,
  true,
  true,
  false,
  'website',
  0
)
on conflict (slug) do update set
  url = excluded.url,
  cover = excluded.cover,
  video = excluded.video,
  gallery = excluded.gallery,
  sort_order = excluded.sort_order;

-- EduKids
insert into public.portfolio_entries (id, slug, title, category_id, year, cover, video, url, description, challenge, approach, services, gallery, featured, published, concept, kind, sort_order)
values (
  gen_random_uuid(),
  'edukids',
  'EduKids',
  'mobile',
  2026,
  'https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742925/byhass-edukids-juego-01.jpg',
  'https://res.cloudinary.com/dcifl4uyj/video/upload/v1797742932/byhass-edukids-recorrido.mp4',
  '',
  '{"es": "Un videojuego educativo para tablets que recorre la Sierra, la Selva y la Costa del Perú: matemática, comunicación y ciencia para 6.° de primaria, 100 % sin internet en el aula.", "en": "An educational game for tablets that travels through Peru''s highlands, rainforest and coast: maths, language and science for 6th grade, fully offline in the classroom."}'::jsonb,
  '{"es": "Que repasar se sintiera como jugar, en aulas donde no siempre hay internet, y que el docente pudiera seguir el avance de cada niño.", "en": "Make revision feel like play, in classrooms that don''t always have internet, and let the teacher follow each child''s progress."}'::jsonb,
  '{"es": "Hecho en Godot, con Kuntur el cóndor y el zorro Atoq como guías, figuritas coleccionables y un mapa que se abre región por región; un panel docente sigue el progreso. La versión 0.10.0 estrena «El quipu de los saberes».", "en": "Built in Godot, with Kuntur the condor and Atoq the fox as guides, collectible stickers and a map that opens region by region; a teacher panel follows progress. Version 0.10.0 introduces “El quipu de los saberes”."}'::jsonb,
  '["Game design", "UI/UX", "Godot development", "Offline-first"]'::jsonb,
  '["https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742925/byhass-edukids-juego-01.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742930/byhass-edukids-juego-06.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742926/byhass-edukids-juego-02.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742927/byhass-edukids-juego-03.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742928/byhass-edukids-juego-04.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742929/byhass-edukids-juego-05.jpg"]'::jsonb,
  true,
  true,
  false,
  'mobile',
  4
)
on conflict (slug) do update set
  title = excluded.title,
  category_id = excluded.category_id,
  year = excluded.year,
  cover = excluded.cover,
  video = excluded.video,
  url = excluded.url,
  description = excluded.description,
  challenge = excluded.challenge,
  approach = excluded.approach,
  services = excluded.services,
  gallery = excluded.gallery,
  featured = excluded.featured,
  published = excluded.published,
  concept = excluded.concept,
  kind = excluded.kind,
  sort_order = excluded.sort_order;

-- Sabor a Retablo
insert into public.portfolio_entries (id, slug, title, category_id, year, cover, video, url, description, challenge, approach, services, gallery, featured, published, concept, kind, sort_order)
values (
  gen_random_uuid(),
  'sabor-a-retablo',
  'Sabor a Retablo',
  'websites',
  2026,
  'https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742902/byhass-sabor-a-retablo-web-03.jpg',
  'https://res.cloudinary.com/dcifl4uyj/video/upload/v1797742909/byhass-sabor-a-retablo-recorrido.mp4',
  'https://saboraretablo.com',
  '{"es": "Web y sistema de pedidos para una cafetería de Ayacucho: un retablo que se abre al deslizar, la carta con delivery y, por dentro, salón, cocina y caja conectados.", "en": "A website and ordering system for a café in Ayacucho: a retablo that opens as you scroll, a menu with delivery and, behind it, floor, kitchen and till connected."}'::jsonb,
  '{"es": "Una cafetería con alma ayacuchana —café, crepes y helados— que quería que su web se sintiera como entrar al local, y recibir pedidos sin perder ninguno en la hora punta.", "en": "A café with an Ayacucho soul — coffee, crêpes and ice cream — that wanted its website to feel like walking in, and to take orders without losing one at rush hour."}'::jsonb,
  '{"es": "Dirección de arte inspirada en los retablos ayacuchanos: unas puertas pintadas que se abren con el scroll y dejan ver la carta. Delivery y recojo en el local, y por detrás pedidos que llegan al instante a cocina y caja.", "en": "Art direction drawn from Ayacucho''s retablos: painted doors that open with the scroll to reveal the menu. Delivery and pick-up, and behind it orders that reach the kitchen and the till instantly."}'::jsonb,
  '["Art direction", "Web design", "Online ordering", "Development"]'::jsonb,
  '["https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742900/byhass-sabor-a-retablo-web-01.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742901/byhass-sabor-a-retablo-web-02.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742902/byhass-sabor-a-retablo-web-03.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742902/byhass-sabor-a-retablo-web-04.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742903/byhass-sabor-a-retablo-web-05.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742904/byhass-sabor-a-retablo-web-06.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742905/byhass-sabor-a-retablo-movil-01.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742906/byhass-sabor-a-retablo-movil-02.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742907/byhass-sabor-a-retablo-movil-03.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742907/byhass-sabor-a-retablo-movil-04.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742908/byhass-sabor-a-retablo-movil-05.jpg"]'::jsonb,
  true,
  true,
  false,
  'website',
  2
)
on conflict (slug) do update set
  title = excluded.title,
  category_id = excluded.category_id,
  year = excluded.year,
  cover = excluded.cover,
  video = excluded.video,
  url = excluded.url,
  description = excluded.description,
  challenge = excluded.challenge,
  approach = excluded.approach,
  services = excluded.services,
  gallery = excluded.gallery,
  featured = excluded.featured,
  published = excluded.published,
  concept = excluded.concept,
  kind = excluded.kind,
  sort_order = excluded.sort_order;

-- Venddy
insert into public.portfolio_entries (id, slug, title, category_id, year, cover, video, url, description, challenge, approach, services, gallery, featured, published, concept, kind, sort_order)
values (
  gen_random_uuid(),
  'venddy',
  'Venddy',
  'systems',
  2026,
  'https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742911/byhass-venddy-web-01.jpg',
  'https://res.cloudinary.com/dcifl4uyj/video/upload/v1797742923/byhass-venddy-app.mp4',
  'https://venddy.store',
  '{"es": "Una plataforma para negocios de comida: carta por QR, pedidos que llegan al instante a cocina, caja, inventario y reportes, con un asistente que responde sobre tus ventas.", "en": "A platform for food businesses: a QR menu, orders that reach the kitchen instantly, till, inventory and reports, with an assistant that answers questions about your sales."}'::jsonb,
  '{"es": "En la hora punta, el pedido viaja en papel: se pierde, se repite o llega tarde a cocina. Y al cerrar el día nadie sabe bien qué se vendió.", "en": "At rush hour, orders travel on paper: they get lost, repeated or reach the kitchen late. And at closing time nobody quite knows what was sold."}'::jsonb,
  '{"es": "Un monolito modular con Clean Architecture, un subdominio para cada negocio y tiempo real por estación. Cobros mixtos, inventario y reportes; una IA que arma la carta a partir de una descripción y lee los reportes contigo.", "en": "A modular monolith with Clean Architecture, a subdomain for every business and real time per station. Split payments, inventory and reports; an AI that builds the menu from a description and reads the reports with you."}'::jsonb,
  '["Product design", "SaaS platform", "Real-time systems", "AI assistant"]'::jsonb,
  '["https://res.cloudinary.com/dcifl4uyj/video/upload/v1797742924/byhass-venddy-recorrido.mp4", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742914/byhass-venddy-app-01.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742914/byhass-venddy-app-02.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742915/byhass-venddy-app-03.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742916/byhass-venddy-app-04.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742917/byhass-venddy-app-05.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742911/byhass-venddy-web-01.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742912/byhass-venddy-web-02.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742913/byhass-venddy-web-03.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742918/byhass-venddy-movil-01.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742919/byhass-venddy-movil-02.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742919/byhass-venddy-movil-03.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742920/byhass-venddy-movil-04.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742921/byhass-venddy-movil-05.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742921/byhass-venddy-movil-06.jpg", "https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742922/byhass-venddy-movil-07.jpg"]'::jsonb,
  true,
  true,
  false,
  'dashboard',
  3
)
on conflict (slug) do update set
  title = excluded.title,
  category_id = excluded.category_id,
  year = excluded.year,
  cover = excluded.cover,
  video = excluded.video,
  url = excluded.url,
  description = excluded.description,
  challenge = excluded.challenge,
  approach = excluded.approach,
  services = excluded.services,
  gallery = excluded.gallery,
  featured = excluded.featured,
  published = excluded.published,
  concept = excluded.concept,
  kind = excluded.kind,
  sort_order = excluded.sort_order;

-- Retrato
update public.site_settings
set data = jsonb_set(data, '{portrait}', to_jsonb('https://res.cloudinary.com/dcifl4uyj/image/upload/v1797742934/byhass-alexis-retrato.png'::text)), updated_at = now()
where id = 1;

commit;

-- Lo que quedó publicado, en orden
select sort_order as orden, title as proyecto, url as enlace, jsonb_array_length(gallery) as fotos
from public.portfolio_entries
where published
order by sort_order;
