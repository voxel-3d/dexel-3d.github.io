begin;

create schema if not exists private;

create or replace function private.is_workshop_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users
    where id = auth.uid() and lower(email) = 'igorkruk747@gmail.com'
      and email_confirmed_at is not null and deleted_at is null
  );
$$;
revoke all on function private.is_workshop_owner() from public, anon;
grant execute on function private.is_workshop_owner() to authenticated;


create table if not exists public.workshop_portfolio (
  id integer primary key check (id = 1),
  revision uuid not null default gen_random_uuid(),
  works jsonb check (jsonb_typeof(works) = 'array')
);
insert into public.workshop_portfolio (id) values (1) on conflict do nothing;
alter table public.workshop_portfolio enable row level security;
revoke all on public.workshop_portfolio from anon, authenticated;
grant select on public.workshop_portfolio to anon, authenticated;
grant update (revision, works) on public.workshop_portfolio to authenticated;
drop policy if exists "Public portfolio" on public.workshop_portfolio;
create policy "Public portfolio" on public.workshop_portfolio for select using (true);
drop policy if exists "Owner edits portfolio" on public.workshop_portfolio;
create policy "Owner edits portfolio" on public.workshop_portfolio for update to authenticated
using ((select private.is_workshop_owner()))
with check ((select private.is_workshop_owner()));
notify pgrst, 'reload schema';
commit;
