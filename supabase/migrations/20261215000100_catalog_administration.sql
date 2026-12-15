begin;

create table solariq_internal.administrators (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table solariq_internal.workspace_restrictions (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table solariq_internal.workspace_restrictions enable row level security;
create function public.workspace_access_allowed() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and not exists (
    select 1 from solariq_internal.workspace_restrictions where user_id=auth.uid()
  )
$$;
revoke all on function public.workspace_access_allowed() from public, anon, authenticated, service_role;
grant execute on function public.workspace_access_allowed() to authenticated;
do $$
declare relation text;
begin
  foreach relation in array array['profiles','solar_systems','calculation_history','energy_reports',
    'user_appliances','personal_equipment','equipment_requests']
  loop
    execute format('create policy workspace_restriction on public.%I as restrictive for all to authenticated
      using ((select public.workspace_access_allowed())) with check ((select public.workspace_access_allowed()))',relation);
  end loop;
end $$;
create table solariq_internal.catalog_audit (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  target text not null,
  occurred_at timestamptz not null default now()
);
create table solariq_internal.manufacturers (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 64),
  name text not null check (length(btrim(name)) between 1 and 64),
  website text check (length(website) <= 512 and website ~ '^https://[^/@[:space:]]+(/[^[:space:]]*)?$')
);
create unique index manufacturer_unique_name on solariq_internal.manufacturers(lower(btrim(name)));
create table solariq_internal.catalog_categories (
  id text primary key check (id in ('portable-power-station','solar-generator')),
  name text not null check (length(btrim(name)) between 1 and 64)
);
insert into solariq_internal.catalog_categories values
  ('portable-power-station','Portable power station'), ('solar-generator','Solar generator');
create table solariq_internal.catalog_models (
  id text primary key check(length(id) <= 96 and id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  manufacturer text not null references solariq_internal.manufacturers(slug),
  category text not null references solariq_internal.catalog_categories(id),
  series text not null check(length(btrim(series)) between 1 and 64),
  model text not null check(length(btrim(model)) between 1 and 96),
  model_number text not null check(length(model_number) <= 64),
  state text not null default 'discovery' check (state in ('discovery','draft','review','verified','published','archived')),
  spec jsonb not null default '{}',
  evidence text not null default '' check(length(evidence) <= 2000),
  editorial jsonb,
  revision int not null default 1 check(revision > 0)
);
create unique index catalog_model_identity on solariq_internal.catalog_models
  (manufacturer, lower(btrim(series)), lower(btrim(model)), lower(btrim(model_number)));
create table solariq_internal.catalog_revisions (
  model_id text not null references solariq_internal.catalog_models(id),
  revision int not null,
  specification jsonb not null,
  evidence text not null,
  editorial jsonb,
  primary key(model_id, revision)
);
create table solariq_internal.request_reviews (
  request_id uuid primary key references public.equipment_requests(id) on delete cascade,
  model_id text references solariq_internal.catalog_models(id),
  notes text not null check(length(notes) <= 2000),
  decision text not null check(decision in ('in_review','duplicate','rejected','completed'))
);
create table solariq_internal.starter_identities (
  id text primary key, manufacturer text not null, series text not null, model text not null, model_number text not null
);
alter table solariq_internal.starter_identities enable row level security;
insert into solariq_internal.starter_identities values
  ('ecoflow-river-2-ng', 'ecoflow', 'river', 'river 2', ''),
  ('ecoflow-river-2-max-ng', 'ecoflow', 'river', 'river 2 max', ''),
  ('ecoflow-river-2-pro-ng', 'ecoflow', 'river', 'river 2 pro', ''),
  ('ecoflow-river-3-plus-ng', 'ecoflow', 'river', 'river 3 plus', ''),
  ('ecoflow-delta-2-max-ng', 'ecoflow', 'delta', 'delta 2 max', ''),
  ('ecoflow-delta-3-ng', 'ecoflow', 'delta', 'delta 3', ''),
  ('ecoflow-delta-3-classic-ng', 'ecoflow', 'delta', 'delta 3 classic', ''),
  ('ecoflow-delta-3-max-ng', 'ecoflow', 'delta', 'delta 3 max', ''),
  ('ecoflow-delta-3-ultra-ng', 'ecoflow', 'delta', 'delta 3 ultra', ''),
  ('ecoflow-delta-3-1000-air-ng', 'ecoflow', 'delta', 'delta 3 1000 air', ''),
  ('bluetti-ac70-ng', 'bluetti', 'ac', 'ac70', ''),
  ('bluetti-ac70p-ng', 'bluetti', 'ac', 'ac70p', ''),
  ('bluetti-ac200max-ng', 'bluetti', 'ac', 'ac200max', ''),
  ('oraimo-powerstation-1000-ng', 'oraimo', 'powerstation', 'powerstation 1000', 'ops-7101u');

create table solariq_internal.catalog_settings (
  singleton boolean primary key default true check(singleton),
  requests_open boolean not null default true
);
insert into solariq_internal.catalog_settings default values;

alter table solariq_internal.administrators enable row level security;
alter table solariq_internal.catalog_audit enable row level security;
alter table solariq_internal.manufacturers enable row level security;
alter table solariq_internal.catalog_categories enable row level security;
alter table solariq_internal.catalog_models enable row level security;
alter table solariq_internal.catalog_revisions enable row level security;
alter table solariq_internal.request_reviews enable row level security;
alter table solariq_internal.catalog_settings enable row level security;

create function solariq_internal.log_role_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  insert into solariq_internal.catalog_audit(actor,action,target)
  values(auth.uid(), 'administrator_' || lower(tg_op), coalesce(new.user_id,old.user_id)::text);
  return null;
end $$;
create trigger administrator_change after insert or delete on solariq_internal.administrators
for each row execute function solariq_internal.log_role_change();

create function public.catalog_admin_access() returns text
language sql stable security definer set search_path = '' as $$
  select case when not public.workspace_access_allowed() or
    not exists (select 1 from solariq_internal.administrators where user_id = auth.uid())
    then 'denied'
    when (current_setting('request.jwt.claims', true)::jsonb->>'aal') = 'aal2' then 'allowed'
    else 'mfa' end
$$;
revoke all on function public.catalog_admin_access() from public, anon, authenticated, service_role;
grant execute on function public.catalog_admin_access() to authenticated;

create function solariq_internal.requests_accepting() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is not null and not public.workspace_access_allowed()
  then raise insufficient_privilege; end if;
  if not (select requests_open from solariq_internal.catalog_settings where singleton)
  then raise exception 'Equipment requests are paused'; end if;
  return new;
end $$;
create trigger equipment_request_availability before insert on public.equipment_requests
for each row execute function solariq_internal.requests_accepting();

create table public.equipment_pages (
  slug text primary key,
  publication_version int not null,
  has_image boolean not null,
  specification jsonb not null,
  editorial jsonb not null
);
alter table public.equipment_pages enable row level security;
revoke all on public.equipment_pages from public, anon, authenticated, service_role;
grant select on public.equipment_pages to anon, authenticated;
create policy equipment_pages_public on public.equipment_pages for select to anon, authenticated using (true);
create unique index equipment_page_indexed_title on public.equipment_pages(lower(btrim(editorial->>'title')))
  where editorial->'index' = 'true';

create table solariq_internal.equipment_media_revisions (
  model_id text references solariq_internal.catalog_models(id),
  revision int not null,
  png bytea not null check (octet_length(png) between 45 and 262144
    and substring(png for 8)=decode('89504e470d0a1a0a','hex')),
  rights text not null check(length(btrim(rights)) between 12 and 500),
  primary key(model_id,revision)
);
alter table solariq_internal.equipment_media_revisions enable row level security;
create table public.equipment_media (slug text primary key, png bytea not null);
alter table public.equipment_media enable row level security;
revoke all on public.equipment_media from public, anon, authenticated, service_role;
grant select on public.equipment_media to anon, authenticated;
create policy equipment_media_public on public.equipment_media for select to anon, authenticated using (true);

create function public.current_equipment_publication() returns int
language sql stable security definer set search_path = '' as $$
  select max(version) from public.equipment_publications
$$;
revoke all on function public.current_equipment_publication() from public, anon, authenticated, service_role;
grant execute on function public.current_equipment_publication() to anon, authenticated;
alter policy equipment_publication_read on public.equipment_publications
  using (version=(select public.current_equipment_publication()));

create function solariq_internal.publish_catalog(p_id text, p_record jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  previous jsonb;
  records jsonb;
  archived jsonb;
  next_version int;
begin
  perform pg_advisory_xact_lock(721609);
  select payload into previous from public.equipment_publications order by version desc limit 1;
  next_version := greatest(2,coalesce((previous->>'version')::int, 2)) + 1;
  select coalesce(jsonb_agg(item order by item->>'id'), '[]') into records
    from jsonb_array_elements(coalesce(previous->'records','[]')) item where item->>'id' <> p_id;
  select coalesce(jsonb_agg(item order by item), '[]') into archived
    from jsonb_array_elements_text(coalesce(previous->'archivedIds','[]')) item where item <> p_id;
  if p_record is null then
    archived := archived || to_jsonb(p_id);
    delete from public.equipment_pages where slug=p_id;
    delete from public.equipment_media where slug=p_id;
  else records := records || p_record; end if;
  if jsonb_array_length(records) > 180 or jsonb_array_length(archived) > 1000
    then raise exception 'Catalog capacity exceeded'; end if;
  insert into public.equipment_publications(version,payload)
  values(next_version,jsonb_build_object('version',next_version,'records',records,'archivedIds',archived));
end $$;

create function public.catalog_admin_write(p_action text, p_id text, p_data jsonb default '{}') returns void
language plpgsql security definer set search_path = '' as $$
declare
  model_row solariq_internal.catalog_models%rowtype;
  public_record jsonb;
  prior_revision int;
  decision text := p_data->>'decision';
begin
  if public.catalog_admin_access() <> 'allowed' then raise insufficient_privilege; end if;
  if length(p_id) > 96 or octet_length(p_data::text) > (case when p_action='media' then 526000 else 12000 end)
    then raise exception 'Invalid request'; end if;
  if p_action = 'manufacturer' then
    if exists(select 1 from solariq_internal.manufacturers m join solariq_internal.catalog_models e
      on e.manufacturer=m.slug where m.slug=p_id and m.name<>btrim(p_data->>'name')) then
      raise exception 'Manufacturer name is already in use';
    end if;
    insert into solariq_internal.manufacturers values(p_id,btrim(p_data->>'name'),nullif(p_data->>'website',''))
    on conflict(slug) do update set name=excluded.name,website=excluded.website;
  elsif p_action = 'category' then
    update solariq_internal.catalog_categories set name=btrim(p_data->>'name') where id=p_id;
    if not found then raise exception 'Category unavailable'; end if;
  elsif p_action = 'settings' then
    update solariq_internal.catalog_settings set requests_open=(p_data->>'open')::boolean where singleton;
  elsif p_action in ('restrict','unrestrict') then
    if p_id::uuid=auth.uid() or exists(select 1 from solariq_internal.administrators where user_id=p_id::uuid)
      then raise exception 'Administrator restrictions require a database operator'; end if;
    if p_action='restrict' then
      insert into solariq_internal.workspace_restrictions values(p_id::uuid) on conflict do nothing;
    else
      delete from solariq_internal.workspace_restrictions where user_id=p_id::uuid;
    end if;
  elsif p_action = 'request' then
    insert into solariq_internal.request_reviews values(p_id::uuid,nullif(p_data->>'model',''),coalesce(p_data->>'notes',''),decision)
    on conflict(request_id) do update set model_id=excluded.model_id, notes=excluded.notes, decision=excluded.decision;
    update public.equipment_requests set status=case when decision='in_review' then 'in_review' else 'closed' end where id=p_id::uuid;
  elsif p_action in ('media','remove-media') then
    select * into model_row from solariq_internal.catalog_models where id=p_id for update;
    if not found or model_row.state <> 'draft' then raise exception 'Images can only change in drafts'; end if;
    if p_action='remove-media' then
      delete from solariq_internal.equipment_media_revisions where model_id=p_id and revision=model_row.revision;
    else
      insert into solariq_internal.equipment_media_revisions
      values(p_id,model_row.revision,decode(p_data->>'png','hex'),p_data->>'rights')
      on conflict(model_id,revision) do update set png=excluded.png, rights=excluded.rights;
    end if;
  elsif p_action in ('draft','discover') then
    perform pg_advisory_xact_lock(721609);
    if exists(
      select 1 from solariq_internal.starter_identities s
      join solariq_internal.manufacturers m on m.slug=p_data->>'manufacturer'
      where (s.id=p_id) is distinct from (
        s.manufacturer=lower(btrim(m.name)) and s.series=lower(btrim(p_data->>'series'))
        and s.model=lower(btrim(p_data->>'model'))
        and s.model_number=lower(btrim(coalesce(p_data->>'modelNumber','')))
      )
    ) then raise exception 'Use the existing starter identity'; end if;
    select state,revision into model_row.state,model_row.revision from solariq_internal.catalog_models where id=p_id for update;
    if p_action='discover' and found then raise exception 'Model already exists'; end if;
    if model_row.state in ('review','verified') then raise exception 'Return the model to draft first'; end if;
    select max((item->>'specVersion')::int) into prior_revision from public.equipment_publications p,
      lateral jsonb_array_elements(p.payload->'records') item where item->>'id'=p_id;
    insert into solariq_internal.catalog_models(id,manufacturer,category,series,model,model_number,state,spec,evidence,editorial,revision)
    values(p_id,p_data->>'manufacturer',p_data->>'category',btrim(p_data->>'series'),btrim(p_data->>'model'),
      btrim(coalesce(p_data->>'modelNumber','')),case when p_action='discover' then 'discovery' else 'draft' end,
      coalesce(p_data->'spec','{}'),btrim(coalesce(p_data->>'evidence','')),
      nullif(p_data->'editorial','null'),greatest(2,coalesce(prior_revision,1)+1))
    on conflict(id) do update set manufacturer=excluded.manufacturer, category=excluded.category, series=excluded.series,
      model=excluded.model, model_number=excluded.model_number, state='draft', spec=excluded.spec, evidence=excluded.evidence,
      editorial=excluded.editorial, revision=case when catalog_models.state in ('published','archived')
        then greatest(excluded.revision,catalog_models.revision+1) else catalog_models.revision end;
    if p_data->>'request' is not null then
      insert into solariq_internal.request_reviews values((p_data->>'request')::uuid,p_id,'','in_review')
      on conflict(request_id) do update set model_id=excluded.model_id,decision=excluded.decision;
      update public.equipment_requests set status='in_review' where id=(p_data->>'request')::uuid;
      insert into solariq_internal.catalog_audit(actor,action,target) values(auth.uid(),'request_linked',p_data->>'request');
    end if;
  elsif p_action = 'archive-starter' then
    if not exists(select 1 from solariq_internal.starter_identities where id=p_id)
      then raise exception 'Unknown starter preset'; end if;
    perform pg_advisory_xact_lock(721609);
    if exists(select 1 from solariq_internal.catalog_models where id=p_id) then
      raise exception 'Use the managed model lifecycle';
    end if;
    perform solariq_internal.publish_catalog(p_id,null);
  elsif p_action in ('review','verify','publish','archive','return') then
    perform pg_advisory_xact_lock(721609);
    select * into model_row from solariq_internal.catalog_models where id=p_id for update;
    if not found then raise exception 'Model unavailable'; end if;
    if p_action='review' and model_row.state='draft' then
      update solariq_internal.catalog_models set state='review' where id=p_id;
    elsif p_action='return' and model_row.state in ('review','verified') then
      update solariq_internal.catalog_models set state='draft' where id=p_id;
    elsif p_action='archive' and (model_row.state='published' or exists(
      select 1 from public.equipment_publications p, lateral jsonb_array_elements(p.payload->'records') item
      where p.version=public.current_equipment_publication() and item->>'id'=p_id
    )) then
      perform solariq_internal.publish_catalog(p_id,null);
      update solariq_internal.catalog_models set state='archived' where id=p_id;
    elsif (p_action='verify' and model_row.state='review') or (p_action='publish' and model_row.state='verified') then
      if length(model_row.evidence)<10
        or coalesce((model_row.spec->>'capacityWh')::numeric,0) not between 0.000001 and 1000000
        or coalesce((model_row.spec->>'continuousAcW')::numeric,0) not between 0.000001 and 1000000
        or coalesce(model_row.spec->>'source','') !~ '^https://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,63}([/?#][^[:space:]]*)?$'
        or length(model_row.spec->>'source') > 512
        or coalesce(model_row.spec->>'verifiedOn','') !~ '^\d{4}-\d{2}-\d{2}$'
        or (model_row.spec->>'verifiedOn')::date > current_date
      then raise exception 'Complete the ratings, HTTPS source, verification date and evidence'; end if;
      if p_action='verify' then
        update solariq_internal.catalog_models set state='verified' where id=p_id;
      else
        select jsonb_strip_nulls(jsonb_build_object(
          'id',p_id,'specVersion',model_row.revision,'category','portable-power-station','region','NG',
          'manufacturer',name,'series',model_row.series,'model',model_row.model,
          'modelNumber',nullif(model_row.model_number,''),'capacityBasis','nominal',
          'capacityWh',(model_row.spec->>'capacityWh')::numeric,
          'continuousAcW',(model_row.spec->>'continuousAcW')::numeric,
          'sources',jsonb_build_array(model_row.spec->>'source'),'verifiedOn',model_row.spec->>'verifiedOn','status','published'
        )) into public_record from solariq_internal.manufacturers where slug=model_row.manufacturer;
        insert into solariq_internal.catalog_revisions values(p_id,model_row.revision,public_record,model_row.evidence,model_row.editorial);
        perform solariq_internal.publish_catalog(p_id,public_record);
        delete from public.equipment_media where slug=p_id;
        insert into public.equipment_media select p_id,png from solariq_internal.equipment_media_revisions
          where model_id=p_id and revision=model_row.revision;
        if model_row.editorial is not null then
          if jsonb_typeof(model_row.editorial) <> 'object'
            or coalesce(length(btrim(model_row.editorial->>'title')),0) not between 1 and 90
            or coalesce(length(btrim(model_row.editorial->>'description')),0) not between 70 and 180
            or coalesce(length(btrim(model_row.editorial->>'guide')),0) not between 350 and 4000
            or jsonb_typeof(model_row.editorial->'index') is distinct from 'boolean'
            or model_row.editorial - array['title','description','guide','index'] <> '{}'::jsonb
          then raise exception 'Incomplete equipment page'; end if;
          insert into public.equipment_pages values(p_id,public.current_equipment_publication(),
            exists(select 1 from public.equipment_media where slug=p_id),public_record,model_row.editorial)
          on conflict(slug) do update set publication_version=excluded.publication_version,
            has_image=excluded.has_image, specification=excluded.specification, editorial=excluded.editorial;
        else
          delete from public.equipment_pages where slug=p_id;
        end if;
        update solariq_internal.catalog_models set state='published' where id=p_id;
      end if;
    else raise exception 'Invalid lifecycle transition'; end if;
  else raise exception 'Unknown action'; end if;
  insert into solariq_internal.catalog_audit(actor,action,target) values(auth.uid(),p_action,p_id);
end $$;
revoke all on function public.catalog_admin_write(text,text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.catalog_admin_write(text,text,jsonb) to authenticated;

create function public.catalog_admin_read(p_section text, p_page int default 0, p_query text default '') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb; skip int := greatest(0,least(p_page,10000))*25;
begin
  if public.catalog_admin_access() <> 'allowed' then raise insufficient_privilege; end if;
  p_query := lower(left(p_query,120));
  case p_section
    when 'overview' then select jsonb_build_object(
      'accounts',(select count(*) from auth.users),
      'publishedOverrides',(select coalesce(jsonb_array_length(payload->'records'),0) from public.equipment_publications order by version desc limit 1),
      'publishedTotal',(
        select (select count(*) from solariq_internal.starter_identities s where
          not coalesce((p.payload->'archivedIds') ? s.id,false) and
          not exists(select 1 from jsonb_array_elements(coalesce(p.payload->'records','[]')) item where item->>'id'=s.id))
          + coalesce(jsonb_array_length(p.payload->'records'),0)
        from (select 1) anchor left join lateral (
          select payload from public.equipment_publications order by version desc limit 1
        ) p on true
      ),
      'requests',(select count(*) from public.equipment_requests where status<>'closed'),
      'configurations',(select count(*) from public.solar_systems),
      'byState',(select jsonb_object_agg(state,n) from (select state,count(*) n from solariq_internal.catalog_models group by state) s),
      'byManufacturer',(select jsonb_object_agg(manufacturer,n) from (select manufacturer,count(*) n from solariq_internal.catalog_models group by manufacturer) s),
      'byCategory',(select jsonb_object_agg(category,n) from (select category,count(*) n from solariq_internal.catalog_models group by category) s)
    ) into result;
    when 'models' then select jsonb_agg(to_jsonb(rows)) into result from (
      select * from solariq_internal.catalog_models where strpos(lower(concat_ws(' ',id,model,state)),p_query)>0
      order by id offset skip limit 25) rows;
    when 'versions' then select jsonb_agg(to_jsonb(rows)) into result from (
      select * from solariq_internal.catalog_revisions where strpos(model_id,p_query)>0
      order by model_id,revision desc offset skip limit 25) rows;
    when 'taxonomy' then select jsonb_build_object(
      'manufacturers',(select jsonb_agg(m) from (select * from solariq_internal.manufacturers order by slug offset skip limit 25) m),
      'categories',(select jsonb_agg(c order by id) from solariq_internal.catalog_categories c)) into result;
    when 'requests' then select jsonb_agg(to_jsonb(rows)) into result from (
      select r.id,r.manufacturer,r.product,r.model,r.product_url,r.notes,r.status,r.created_at,
        review.model_id,review.notes as internal_notes,review.decision,
        (select count(*) from public.equipment_requests other where other.id<>r.id
          and lower(other.manufacturer)=lower(r.manufacturer) and lower(other.product)=lower(r.product)
          and lower(other.model)=lower(r.model)) as matching_requests
      from public.equipment_requests r left join solariq_internal.request_reviews review on review.request_id=r.id
      where strpos(lower(concat_ws(' ',r.manufacturer,r.product,r.model,r.status,review.decision)),p_query)>0
      order by r.created_at desc,r.id offset skip limit 25) rows;
    when 'users' then select jsonb_agg(to_jsonb(rows)) into result from (
      select id,email_confirmed_at is not null as verified, created_at,
        exists(select 1 from solariq_internal.administrators a where a.user_id=u.id) as administrator,
        exists(select 1 from solariq_internal.workspace_restrictions r where r.user_id=u.id) as restricted
      from auth.users u where strpos(lower(concat_ws(' ',id,case when email_confirmed_at is null then 'pending' else 'verified' end)),p_query)>0
      order by created_at desc,id offset skip limit 25) rows;
    when 'audit' then select jsonb_agg(to_jsonb(rows)) into result from (
      select * from solariq_internal.catalog_audit where strpos(lower(concat_ws(' ',action,target,actor)),p_query)>0
      order by id desc offset skip limit 25) rows;
    when 'settings' then select jsonb_build_object('requestsOpen',requests_open) into result from solariq_internal.catalog_settings;
    else raise exception 'Unknown section';
  end case;
  return coalesce(result,'[]');
end $$;
revoke all on function public.catalog_admin_read(text,int,text) from public, anon, authenticated, service_role;
grant execute on function public.catalog_admin_read(text,int,text) to authenticated;

commit;
