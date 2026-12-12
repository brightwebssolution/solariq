begin;

create schema solariq_internal;
revoke all on schema solariq_internal from public, anon, authenticated, service_role;

create function solariq_internal.valid_snapshot(payload jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when pg_catalog.octet_length(payload::text) > 262144
      or pg_catalog.jsonb_typeof(payload) <> 'object'
      or pg_catalog.jsonb_typeof(payload -> 'requests') is distinct from 'array'
    then false
    else coalesce(
      payload - array['schemaVersion', 'engineVersion', 'assumptionsVersion', 'requests'] = '{}'::jsonb
      and payload -> 'schemaVersion' = '1'::jsonb
      and payload -> 'engineVersion' = '"1.0.0"'::jsonb
      and payload -> 'assumptionsVersion' = '"1.0.0"'::jsonb
      and case pg_catalog.jsonb_array_length(payload -> 'requests')
        when 1 then payload #>> '{requests,0,mode}' in ('runtime', 'solar', 'simulation', 'sizing')
        when 2 then payload #>> '{requests,0,mode}' = 'simulation'
          and payload #>> '{requests,1,mode}' = 'simulation'
        else false
      end,
      false
    )
  end
$$;
revoke all on function solariq_internal.valid_snapshot(jsonb) from public, anon, authenticated, service_role;
grant execute on function solariq_internal.valid_snapshot(jsonb) to authenticated;

create function solariq_internal.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.statement_timestamp();
  return new;
end;
$$;
revoke all on function solariq_internal.touch_updated_at() from public, anon, authenticated, service_role;

create table public.profiles (
  id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  preferences jsonb not null default '{}'::jsonb check (
    pg_catalog.jsonb_typeof(preferences) = 'object'
    and preferences - 'theme' = '{}'::jsonb
    and (preferences = '{}'::jsonb or coalesce(preferences ->> 'theme' in ('system','light','dark'), false))
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.solar_systems (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  configuration jsonb not null check (solariq_internal.valid_snapshot(configuration)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_appliances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  watts numeric not null check (watts between 0 and 1000000),
  output_type text not null check (output_type in ('ac','dc')),
  duty_fraction numeric not null default 1 check (duty_fraction between 0 and 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.calculation_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  configuration jsonb not null check (solariq_internal.valid_snapshot(configuration)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.energy_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  history_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (history_id, user_id) references public.calculation_history(id, user_id) on delete cascade
);

create index solar_systems_owner_created_idx on public.solar_systems(user_id, created_at desc);
create index user_appliances_owner_created_idx on public.user_appliances(user_id, created_at desc);
create index calculation_history_owner_created_idx on public.calculation_history(user_id, created_at desc);
create index energy_reports_owner_created_idx on public.energy_reports(user_id, created_at desc);
create index energy_reports_history_owner_idx on public.energy_reports(history_id, user_id);

create trigger profiles_touch before update on public.profiles
  for each row execute function solariq_internal.touch_updated_at();
create trigger solar_systems_touch before update on public.solar_systems
  for each row execute function solariq_internal.touch_updated_at();
create trigger user_appliances_touch before update on public.user_appliances
  for each row execute function solariq_internal.touch_updated_at();
create trigger calculation_history_touch before update on public.calculation_history
  for each row execute function solariq_internal.touch_updated_at();
create trigger energy_reports_touch before update on public.energy_reports
  for each row execute function solariq_internal.touch_updated_at();

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated, service_role;
grant select, delete on public.profiles to authenticated;

create policy profiles_select_own on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy profiles_insert_own on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
create policy profiles_delete_own on public.profiles
  for delete to authenticated using (id = (select auth.uid()));

alter table public.solar_systems enable row level security;
revoke all on public.solar_systems from public, anon, authenticated, service_role;
grant select, delete on public.solar_systems to authenticated;

create policy solar_systems_select_own on public.solar_systems
  for select to authenticated using (user_id = (select auth.uid()));
create policy solar_systems_insert_own on public.solar_systems
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy solar_systems_update_own on public.solar_systems
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy solar_systems_delete_own on public.solar_systems
  for delete to authenticated using (user_id = (select auth.uid()));

alter table public.user_appliances enable row level security;
revoke all on public.user_appliances from public, anon, authenticated, service_role;
grant select, delete on public.user_appliances to authenticated;

create policy user_appliances_select_own on public.user_appliances
  for select to authenticated using (user_id = (select auth.uid()));
create policy user_appliances_insert_own on public.user_appliances
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy user_appliances_update_own on public.user_appliances
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy user_appliances_delete_own on public.user_appliances
  for delete to authenticated using (user_id = (select auth.uid()));

alter table public.calculation_history enable row level security;
revoke all on public.calculation_history from public, anon, authenticated, service_role;
grant select, delete on public.calculation_history to authenticated;

create policy calculation_history_select_own on public.calculation_history
  for select to authenticated using (user_id = (select auth.uid()));
create policy calculation_history_insert_own on public.calculation_history
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy calculation_history_update_own on public.calculation_history
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy calculation_history_delete_own on public.calculation_history
  for delete to authenticated using (user_id = (select auth.uid()));

alter table public.energy_reports enable row level security;
revoke all on public.energy_reports from public, anon, authenticated, service_role;
grant select, delete on public.energy_reports to authenticated;

create policy energy_reports_select_own on public.energy_reports
  for select to authenticated using (user_id = (select auth.uid()));
create policy energy_reports_insert_own on public.energy_reports
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy energy_reports_update_own on public.energy_reports
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy energy_reports_delete_own on public.energy_reports
  for delete to authenticated using (user_id = (select auth.uid()));

grant insert (id, preferences), update (preferences) on public.profiles to authenticated;
grant insert (user_id, name, configuration), update (name, configuration) on public.solar_systems to authenticated;
grant insert (user_id, name, watts, output_type, duty_fraction), update (name, watts, output_type, duty_fraction)
  on public.user_appliances to authenticated;
grant insert (user_id, configuration), update (configuration) on public.calculation_history to authenticated;
grant insert (user_id, history_id, title), update (title) on public.energy_reports to authenticated;

commit;
