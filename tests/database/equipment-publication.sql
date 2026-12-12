-- Apply both migrations to a disposable database before running this fixture.
begin;
insert into public.equipment_publications (version, payload)
values (2, '{"version":2,"records":[],"archivedIds":[]}');

do $$
begin
  if not has_column_privilege('anon', 'public.equipment_publications', 'payload', 'select')
    or not has_column_privilege('authenticated', 'public.equipment_publications', 'version', 'select')
    or has_column_privilege('anon', 'public.equipment_publications', 'published_at', 'select')
    or has_table_privilege('anon', 'public.equipment_publications', 'insert,update,delete')
    or has_table_privilege('authenticated', 'public.equipment_publications', 'insert,update,delete')
    or has_table_privilege('service_role', 'public.equipment_publications', 'insert,update,delete')
  then
    raise exception 'unexpected catalog privileges';
  end if;
  begin
    insert into public.equipment_publications (version, payload)
    values (3, '{"version":4,"records":[],"archivedIds":[]}');
    raise exception 'version mismatch accepted';
  exception when check_violation then
    null;
  end;
end $$;

set local role anon;
select version, payload from public.equipment_publications where version = 2;
reset role;
set local role authenticated;
select version, payload from public.equipment_publications where version = 2;
reset role;
rollback;
