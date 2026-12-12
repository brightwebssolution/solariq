-- Execute only on the disposable fixture database after the direct API tests.
begin;

do $$
declare
  removed constant uuid := 'b83f66a8-bca8-4ce8-a445-5604ad2e0aa1';
  preserved constant uuid := '2ea02091-6170-48c0-843a-827785ad0bb2';
begin
  delete from auth.users where id = removed;

  if exists (select 1 from public.profiles where id = removed)
    or exists (select 1 from public.solar_systems where user_id = removed)
    or exists (select 1 from public.user_appliances where user_id = removed)
    or exists (select 1 from public.calculation_history where user_id = removed)
    or exists (select 1 from public.energy_reports where user_id = removed)
    or not exists (select 1 from public.profiles where id = preserved)
    or not exists (select 1 from public.solar_systems where user_id = preserved)
    or not exists (select 1 from public.user_appliances where user_id = preserved)
    or not exists (select 1 from public.calculation_history where user_id = preserved)
    or not exists (select 1 from public.energy_reports where user_id = preserved)
  then
    raise exception 'Account cascade did not preserve owner isolation';
  end if;
end;
$$;

rollback;
