begin;

alter table public.solar_systems
  add column editable jsonb check (
    editable is null or (
      jsonb_typeof(editable) = 'object' and octet_length(editable::text) <= 524288
      and coalesce(editable->>'mode' in ('runtime','solar','simulation','sizing','compare'), false)
    )
  ),
  add column fingerprint text check (fingerprint ~ '^[0-9a-f]{64}$'),
  add column kind text not null default 'calculation' check (kind in ('calculation','plan')),
  add column calculator_mode text generated always as (
    case when jsonb_array_length(configuration->'requests') = 2 then 'compare'
      else configuration #>> '{requests,0,mode}' end
  ) stored;
create unique index solar_systems_import_once on public.solar_systems(user_id, kind, fingerprint);
grant insert (editable, fingerprint, kind) on public.solar_systems to authenticated;

alter table public.profiles add column display_name text check (char_length(btrim(display_name)) between 1 and 80);
grant insert (display_name), update (display_name) on public.profiles to authenticated;

create table public.personal_equipment (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 120),
  status text not null check (status in ('owned','considering')),
  capacity_wh numeric not null check (capacity_wh > 0 and capacity_wh <= 1000000),
  continuous_ac_w numeric not null check (continuous_ac_w > 0 and continuous_ac_w <= 1000000),
  provenance jsonb check (jsonb_typeof(provenance) = 'object' and octet_length(provenance::text) <= 2048),
  created_at timestamptz not null default now()
);
create index personal_equipment_owner on public.personal_equipment(user_id, created_at desc);
alter table public.personal_equipment enable row level security;
revoke all on public.personal_equipment from public, anon, authenticated, service_role;
grant select, delete on public.personal_equipment to authenticated;
grant insert (nickname, status, capacity_wh, continuous_ac_w, provenance),
      update (nickname, status, capacity_wh, continuous_ac_w) on public.personal_equipment to authenticated;
create policy personal_equipment_owner on public.personal_equipment for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.equipment_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  manufacturer text not null check(char_length(btrim(manufacturer)) between 1 and 80),
  product text not null check(char_length(btrim(product)) between 1 and 120),
  model text not null check(char_length(model) <= 80),
  product_url text check(char_length(product_url) <= 500 and product_url ~ '^https?://[^[:space:]]+$'),
  notes text not null check(char_length(notes) <= 1000),
  status text not null default 'submitted' check(status in ('submitted','in_review','closed')),
  created_at timestamptz not null default now()
);
create index equipment_requests_owner on public.equipment_requests(user_id, created_at desc);
create index equipment_requests_guest on public.equipment_requests(created_at desc) where user_id is null;
create unique index equipment_requests_unique on public.equipment_requests(
  coalesce(user_id::text, 'guest'), lower(manufacturer), lower(product), lower(model)
);
alter table public.equipment_requests enable row level security;
revoke all on public.equipment_requests from public, anon, authenticated, service_role;
grant select on public.equipment_requests to authenticated;
create policy equipment_requests_read_own on public.equipment_requests for select to authenticated
  using (user_id = (select auth.uid()));

create function public.submit_equipment_request(
  p_manufacturer text, p_product text, p_model text, p_url text, p_notes text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  request_limit integer := case when owner_id is null then 20 else 5 end;
begin
  p_manufacturer := pg_catalog.regexp_replace(pg_catalog.btrim(p_manufacturer), '[[:space:]]+', ' ', 'g');
  p_product := pg_catalog.regexp_replace(pg_catalog.btrim(p_product), '[[:space:]]+', ' ', 'g');
  p_model := pg_catalog.regexp_replace(pg_catalog.btrim(p_model), '[[:space:]]+', ' ', 'g');
  if p_manufacturer ~ '[[:cntrl:]]' or p_product ~ '[[:cntrl:]]' or p_model ~ '[[:cntrl:]]'
     or (p_url is not null and p_url !~ '^https?://[^/@[:space:]]+([/?#][^[:space:]]*)?$')
  then return false; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    'solariq-equipment-request:' || coalesce(owner_id::text, 'guest'), 0));
  if (select count(*) from public.equipment_requests
      where user_id is not distinct from owner_id and created_at > now() - interval '1 hour') >= request_limit
  then return false; end if;
  insert into public.equipment_requests(user_id, manufacturer, product, model, product_url, notes)
  values (owner_id, p_manufacturer, p_product, p_model, p_url, p_notes)
  on conflict do nothing;
  return true;
end
$$;
revoke all on function public.submit_equipment_request(text,text,text,text,text) from public, anon, authenticated, service_role;
grant execute on function public.submit_equipment_request(text,text,text,text,text) to anon, authenticated;

commit;
