-- Run against the disposable database with native-prelude and all migrations applied.
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b83f66a8-bca8-4ce8-a445-5604ad2e0aa1","role":"authenticated"}', true);
insert into public.personal_equipment(nickname,status,capacity_wh,continuous_ac_w)
values ('private station','owned',500,200);
select public.submit_equipment_request('Fixture','Private station','','https://example.test/station','');
select public.submit_equipment_request('fixture','Private station','','https://example.test/station','');
do $$
begin
  if (select count(*) from public.equipment_requests) <> 1 then
    raise exception 'request deduplication failed';
  end if;
end $$;
select set_config('request.jwt.claims', '{"sub":"2ea02091-6170-48c0-843a-827785ad0bb2","role":"authenticated"}', true);
do $$
begin
  if exists(select from public.personal_equipment) or exists(select from public.equipment_requests) then
    raise exception 'cross-account workspace disclosure';
  end if;
  update public.personal_equipment set nickname = 'unexpected';
  if found then raise exception 'cross-account update'; end if;
  delete from public.personal_equipment;
  if found then raise exception 'cross-account delete'; end if;
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$
begin
  if not public.submit_equipment_request('Fixture','Anonymous station','',null,'') then
    raise exception 'guest request failed';
  end if;
  if has_table_privilege('anon','public.equipment_requests','select') or
     has_table_privilege('anon','public.personal_equipment','select') or
     has_table_privilege('authenticated','public.equipment_requests','insert,update,delete') then
    raise exception 'unexpected workspace privileges';
  end if;
  for counter in 1..19 loop
    if not public.submit_equipment_request('Fixture','Guest model ' || counter,'',null,'') then
      raise exception 'rate limiter rejected request too early';
    end if;
  end loop;
  if public.submit_equipment_request('Fixture','Guest model over limit','',null,'') then
    raise exception 'guest rate limiter failed';
  end if;
end $$;
reset role;
delete from auth.users where id in (select user_id from public.personal_equipment where nickname = 'private station');
do $$
begin
  if exists(select from public.personal_equipment) or
    exists(select from public.equipment_requests where user_id is not null) then
    raise exception 'workspace cascade failed';
  end if;
end $$;
rollback;
