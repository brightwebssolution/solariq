-- Only for a new disposable PostgreSQL database used with the native PostgREST test runner.
-- A Supabase project supplies its own Auth schema and roles.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create role solariq_gateway login noinherit password :'gateway_password';
grant anon, authenticated to solariq_gateway;

create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable set search_path = ''
as $$
  select (nullif(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
$$;
revoke all on function auth.uid() from public;
grant usage on schema auth to authenticated;
grant execute on function auth.uid() to authenticated;

insert into auth.users (id) values
  ('b83f66a8-bca8-4ce8-a445-5604ad2e0aa1'),
  ('2ea02091-6170-48c0-843a-827785ad0bb2');
