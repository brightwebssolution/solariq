-- Apply migrations using the disposable native PostgreSQL fixture before this test.
begin;
insert into solariq_internal.administrators values ('b83f66a8-bca8-4ce8-a445-5604ad2e0aa1');

set local role anon;
do $$ begin
  begin
    perform public.catalog_admin_read('overview');
    raise exception 'Anonymous admin RPC succeeded';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub','2ea02091-6170-48c0-843a-827785ad0bb2','aal','aal2')::text,true);
do $$ begin
  if public.catalog_admin_access()<>'denied' then raise exception 'User obtained administrator role'; end if;
  begin
    perform public.catalog_admin_write('settings','equipment-requests','{"open":false}');
    raise exception 'Ordinary account wrote settings';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claims',
  json_build_object('sub','b83f66a8-bca8-4ce8-a445-5604ad2e0aa1','aal','aal1')::text,true);
do $$ begin
  if public.catalog_admin_access()<>'mfa' then raise exception 'Missing MFA was not detected'; end if;
  begin
    perform public.catalog_admin_read('models');
    raise exception 'AAL1 administrator read private data';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claims',
  json_build_object('sub','b83f66a8-bca8-4ce8-a445-5604ad2e0aa1','aal','aal2')::text,true);
do $$ begin
  if public.catalog_admin_access()<>'allowed' then raise exception 'AAL2 administrator rejected'; end if;
  begin
    insert into solariq_internal.administrators select auth.uid();
    raise exception 'Role escalation succeeded';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from solariq_internal.catalog_audit;
    raise exception 'Audit deletion succeeded';
  exception when insufficient_privilege then null;
  end;
end $$;
select public.catalog_admin_write('manufacturer','fixture','{"name":"Fixture"}');
select public.catalog_admin_write('draft','fixture-station',
  jsonb_build_object('manufacturer','fixture','category','solar-generator','series','Test','model','Fixture station',
    'evidence','Manufacturer test sheet checked','spec',jsonb_build_object(
      'capacityWh',900,'continuousAcW',600,'source','https://example.test/spec',
      'verifiedOn',to_char(current_date,'YYYY-MM-DD')),
    'editorial',jsonb_build_object('title','Fixture station guide',
      'description',repeat('Fixture guide description. ',4),'guide',repeat('Fixture guidance paragraph. ',16),'index',true)));
select public.catalog_admin_write('media','fixture-station',jsonb_build_object(
  'png',encode(decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jW9kAAAAASUVORK5CYII=','base64'),'hex'),
  'rights','Disposable authorized fixture'));
do $$ begin
  if exists(select 1 from public.equipment_publications where payload->'records' @> '[{"id":"fixture-station"}]')
  then raise exception 'Draft leaked into public catalog'; end if;
  if exists(select 1 from public.equipment_pages) or exists(select 1 from public.equipment_media)
  then raise exception 'Draft editorial or media leaked'; end if;
  begin
    perform public.catalog_admin_write('publish','fixture-station');
    raise exception 'Unverified model published';
  exception when raise_exception then
    if sqlerrm <> 'Invalid lifecycle transition' then raise; end if;
  end;
end $$;
select public.catalog_admin_write('review','fixture-station');
select public.catalog_admin_write('verify','fixture-station');
select public.catalog_admin_write('publish','fixture-station');
do $$ begin
  if not exists (select 1 from public.equipment_pages where slug='fixture-station' and has_image)
    or not exists(select 1 from public.equipment_media where slug='fixture-station') then
    raise exception 'Equipment page or image was not published';
  end if;
end $$;
select public.catalog_admin_write('archive-starter','oraimo-powerstation-1000-ng');
select public.catalog_admin_write('archive','fixture-station');
do $$ begin
  if (select count(*) from public.equipment_publications) <> 1 then
    raise exception 'Old publication is publicly readable';
  end if;
  if not exists(select 1 from public.equipment_publications
    where payload->'archivedIds' ?& array['fixture-station','oraimo-powerstation-1000-ng']
      and not payload->'records' @> '[{"id":"fixture-station"}]')
  then raise exception 'Catalog archive projection incorrect'; end if;
  if exists(select 1 from public.equipment_pages) or exists(select 1 from public.equipment_media)
  then raise exception 'Archive left page or image public'; end if;
  if not (public.catalog_admin_read('versions')->0->'specification' @> '{"capacityWh":900}') then
    raise exception 'Published revision history lost';
  end if;
end $$;
select public.catalog_admin_write('restrict','2ea02091-6170-48c0-843a-827785ad0bb2');
select set_config('request.jwt.claims',
  json_build_object('sub','2ea02091-6170-48c0-843a-827785ad0bb2','aal','aal2')::text,true);
do $$ begin
  if public.workspace_access_allowed() then raise exception 'Restricted workspace granted'; end if;
  begin
    insert into public.personal_equipment(nickname,status,capacity_wh,continuous_ac_w)
    values ('restricted write','owned',500,300);
    raise exception 'Restricted account wrote equipment';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.submit_equipment_request('Fixture','Restricted request','',null,'');
    raise exception 'Restricted account submitted request';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
rollback;
