-- The application has no accounts, analytics, visitor tables or draft writes.
create schema if not exists mtg_universe_private;
revoke all on schema mtg_universe_private from public, anon, authenticated;

create table if not exists mtg_universe_private.releases (
  id text primary key check (id ~ '^snapshot-[0-9]{8}T[0-9]{12}$'),
  published boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists mtg_universe_private.assets (
  path text primary key,
  release_id text not null references mtg_universe_private.releases(id),
  gzip bytea not null,
  sha256 text not null,
  raw_size bigint not null check (raw_size >= 0),
  content_type text not null default 'application/json'
);
create table if not exists mtg_universe_private.catalog (
  singleton boolean primary key default true check (singleton),
  gzip bytea not null
);
alter table mtg_universe_private.releases enable row level security;
alter table mtg_universe_private.assets enable row level security;
alter table mtg_universe_private.catalog enable row level security;
revoke all on all tables in schema mtg_universe_private from public, anon, authenticated;

create or replace function public.mtg_universe_asset(asset_path text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare compressed bytea; media text;
begin
  if pg_catalog.length(asset_path)>240 or asset_path like '%..%' then return null; end if;
  if asset_path='color-catalog.json' then
    select c.gzip, 'application/json' into compressed,media from mtg_universe_private.catalog c where c.singleton;
    perform pg_catalog.set_config('response.headers','[{"Cache-Control":"public, max-age=60"}]',true);
  elsif asset_path ~ '^releases/snapshot-[0-9]{8}T[0-9]{12}/[a-zA-Z0-9_./-]+$' then
    select a.gzip,a.content_type into compressed,media
    from mtg_universe_private.assets a join mtg_universe_private.releases r on r.id=a.release_id
    where a.path=asset_path and r.published;
    perform pg_catalog.set_config('response.headers','[{"Cache-Control":"public, max-age=31536000, immutable"}]',true);
  else return null;
  end if;
  if compressed is null then return null; end if;
  return pg_catalog.jsonb_build_object('encoding','gzip-base64','contentType',media,'data',pg_catalog.replace(pg_catalog.encode(compressed,'base64'),E'\n',''));
end $$;
revoke all on function public.mtg_universe_asset(text) from public;
grant execute on function public.mtg_universe_asset(text) to anon, authenticated;
-- Only this bounded, read-only asset function needs more than anon's 3s default for the larger published deck index.
alter function public.mtg_universe_asset(text) set statement_timeout to '90s';
comment on function public.mtg_universe_asset(text) is 'Read-only published atlas assets. Never receives or saves visitor decks.';
notify pgrst, 'reload schema';
