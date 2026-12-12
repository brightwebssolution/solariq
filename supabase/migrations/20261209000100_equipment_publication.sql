begin;

-- Store only published public data in this projection. Drafts belong in a later private schema.
create table public.equipment_publications (
  version integer primary key check (version > 1),
  payload jsonb not null,
  published_at timestamptz not null default now(),
  constraint equipment_publication_shape check (
    jsonb_typeof(payload) = 'object'
    and payload ?& array['version', 'records', 'archivedIds']
    and payload->'version' = to_jsonb(version)
    and jsonb_typeof(payload->'records') = 'array'
    and jsonb_typeof(payload->'archivedIds') = 'array'
    and octet_length(payload::text) <= 262144
  )
);

alter table public.equipment_publications enable row level security;
revoke all on table public.equipment_publications from public, anon, authenticated, service_role;
grant select (version, payload) on public.equipment_publications to anon, authenticated;
create policy equipment_publication_read on public.equipment_publications
  for select to anon, authenticated using (true);

commit;
