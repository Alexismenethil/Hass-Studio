-- Destello (destello.byhass.com): Christmas trees that shine brighter with every gift left on them.
-- It only adds: two tables and the functions that guard them. Nothing of the studio's own site is touched.
--
-- Nobody reads or writes the tables directly. Whoever makes a tree gets a key, of which only a
-- fingerprint is kept; the messages are for whoever holds it, and not before the 25th.

create table if not exists public.destello_trees (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)+$' and length(slug) <= 48),
  name text not null check (length(name) between 1 and 28),
  look jsonb not null default '{}'::jsonb check (jsonb_typeof(look) = 'object' and length(look::text) <= 1200),
  music text not null default '' check (length(music) <= 120),
  lang text not null default 'es' check (lang in ('es', 'en')),
  key_hash text not null unique,
  opens_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists destello_trees_created on public.destello_trees (created_at desc);

create table if not exists public.destello_gifts (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.destello_trees (id) on delete cascade,
  seat int not null check (seat between 0 and 129),
  shape text not null check (shape ~ '^[a-z]{2,16}$'),
  tint text not null check (tint ~ '^[a-z]{2,16}$'),
  name text not null check (length(name) between 1 and 28),
  message text not null default '' check (length(message) <= 280),
  -- A photo is kept elsewhere, where nobody can look: here is only the name it goes by there.
  photo text unique check (photo ~ '^[A-Za-z0-9_-]{22}$'),
  opened_at timestamptz,
  created_at timestamptz not null default now(),
  unique (tree_id, seat),
  check ((shape = 'foto') = (photo is not null))
);

alter table public.destello_trees enable row level security;
alter table public.destello_gifts enable row level security;
revoke all on public.destello_trees, public.destello_gifts from public, anon, authenticated;

-- The fingerprint of a key, however it was typed.
create or replace function public.destello_hash(p_key text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(upper(regexp_replace(coalesce(p_key, ''), '[^A-Za-z0-9]', '', 'g')), 'UTF8')), 'hex');
$$;

-- A tree as it is told to whoever asks: the messages only to its owner, and only once it is time.
create or replace function public.destello_view(p_tree uuid, p_mine boolean) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'slug', t.slug, 'name', t.name, 'look', t.look, 'music', t.music, 'lang', t.lang,
    'opens', t.opens_at, 'open', now() >= t.opens_at, 'mine', p_mine,
    'gifts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'seat', g.seat, 'shape', g.shape, 'tint', g.tint, 'name', g.name, 'at', g.created_at,
        'opened', p_mine and g.opened_at is not null,
        'message', case when p_mine and now() >= t.opens_at then g.message end
      ) order by g.created_at, g.seat)
      from public.destello_gifts g where g.tree_id = t.id), '[]'::jsonb))
  from public.destello_trees t where t.id = p_tree;
$$;

create or replace function public.destello_create(p_slug text, p_name text, p_look jsonb, p_opens timestamptz, p_key text, p_lang text default 'es')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  xmas timestamptz := make_timestamptz(extract(year from now() at time zone 'UTC')::int, 12, 25, 0, 0, 0, 'UTC');
  opens timestamptz;
  made uuid;
begin
  if length(regexp_replace(coalesce(p_key, ''), '[^A-Za-z0-9]', '', 'g')) < 12 then raise exception 'invalid'; end if;
  if (select count(*) from public.destello_trees where created_at > now() - interval '1 minute') >= 120 then raise exception 'slow'; end if;
  -- It opens when the 25th begins where its owner lives; after that, at once.
  if now() > xmas + interval '12 hours' or extract(month from now() at time zone 'UTC') = 1 then
    opens := now();
  else
    opens := greatest(xmas - interval '14 hours', least(xmas + interval '12 hours', coalesce(p_opens, xmas)));
  end if;
  insert into public.destello_trees (slug, name, look, opens_at, key_hash, lang)
  values (p_slug, btrim(regexp_replace(p_name, '[[:cntrl:]]', '', 'g')), coalesce(p_look, '{}'::jsonb), opens, public.destello_hash(p_key), coalesce(p_lang, 'es'))
  returning id into made;
  return public.destello_view(made, true);
end; $$;

create or replace function public.destello_tree(p_slug text, p_key text default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.destello_view(t.id, p_key is not null and t.key_hash = public.destello_hash(p_key))
  from public.destello_trees t where t.slug = p_slug;
$$;

-- Leaves a gift on the first bough that is free. Whoever leaves it does not need a key.
create or replace function public.destello_give(p_slug text, p_shape text, p_tint text, p_name text, p_message text, p_photo text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  t public.destello_trees;
  g public.destello_gifts;
  many int;
  lately int;
begin
  -- One at a time on each tree, so that two never get the same bough.
  select * into t from public.destello_trees where slug = p_slug for update;
  if not found then raise exception 'missing'; end if;
  select count(*), count(*) filter (where created_at > now() - interval '1 minute') into many, lately
  from public.destello_gifts where tree_id = t.id;
  if many >= 120 then raise exception 'full'; end if;
  if lately >= 15 then raise exception 'slow'; end if;
  if p_photo is not null and
    (select count(*) from public.destello_gifts where photo is not null and created_at > now() - interval '1 minute') >= 60
  then raise exception 'slow'; end if;
  insert into public.destello_gifts (tree_id, seat, shape, tint, name, message, photo)
  select t.id, s, p_shape, p_tint,
    btrim(regexp_replace(p_name, '[[:cntrl:]]', '', 'g')),
    btrim(regexp_replace(coalesce(p_message, ''), '[\u0001-\u0009\u000B-\u001F\u007F]', '', 'g'), E' \n'),
    p_photo
  from generate_series(0, 129) s
  where not exists (select 1 from public.destello_gifts x where x.tree_id = t.id and x.seat = s)
  order by s limit 1
  returning * into g;
  return jsonb_build_object('id', g.id, 'seat', g.seat, 'shape', g.shape, 'tint', g.tint, 'name', g.name, 'at', g.created_at, 'opened', false, 'message', null);
end; $$;

-- What the owner may change of the tree.
create or replace function public.destello_save(p_slug text, p_key text, p_look jsonb default null, p_music text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.destello_trees set look = coalesce(p_look, look), music = coalesce(p_music, music)
  where slug = p_slug and key_hash = public.destello_hash(p_key);
  return found;
end; $$;

create or replace function public.destello_open(p_slug text, p_key text, p_gift uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.destello_gifts g set opened_at = coalesce(g.opened_at, now())
  from public.destello_trees t
  where g.id = p_gift and g.tree_id = t.id and t.slug = p_slug and t.key_hash = public.destello_hash(p_key) and now() >= t.opens_at;
  return found;
end; $$;

-- The name of its photo, for its owner alone and once it is time: with it the server goes and gets it.
create or replace function public.destello_photo(p_slug text, p_key text, p_gift uuid) returns text
language sql stable security definer set search_path = '' as $$
  select g.photo from public.destello_gifts g join public.destello_trees t on t.id = g.tree_id
  where g.id = p_gift and t.slug = p_slug and t.key_hash = public.destello_hash(p_key) and now() >= t.opens_at;
$$;

-- What comes back is what was taken away, so that its photo goes with it.
create or replace function public.destello_remove(p_slug text, p_key text, p_gift uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  gone public.destello_gifts;
begin
  delete from public.destello_gifts g using public.destello_trees t
  where g.id = p_gift and g.tree_id = t.id and t.slug = p_slug and t.key_hash = public.destello_hash(p_key)
  returning g.* into gone;
  if not found then return null; end if;
  return jsonb_build_object('id', gone.id, 'photo', gone.photo);
end; $$;

-- Back to one's tree from another phone.
create or replace function public.destello_enter(p_key text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('slug', t.slug, 'name', t.name) from public.destello_trees t where t.key_hash = public.destello_hash(p_key);
$$;

-- The two that others lean on are for nobody to call: one of them would hand out the messages.
revoke all on function public.destello_hash(text), public.destello_view(uuid, boolean) from public, anon, authenticated;
revoke all on function
  public.destello_create(text, text, jsonb, timestamptz, text, text), public.destello_tree(text, text),
  public.destello_give(text, text, text, text, text, text), public.destello_save(text, text, jsonb, text),
  public.destello_open(text, text, uuid), public.destello_photo(text, text, uuid), public.destello_remove(text, text, uuid),
  public.destello_enter(text)
from public, authenticated;
grant execute on function
  public.destello_create(text, text, jsonb, timestamptz, text, text), public.destello_tree(text, text),
  public.destello_give(text, text, text, text, text, text), public.destello_save(text, text, jsonb, text),
  public.destello_open(text, text, uuid), public.destello_photo(text, text, uuid), public.destello_remove(text, text, uuid),
  public.destello_enter(text)
to anon;
