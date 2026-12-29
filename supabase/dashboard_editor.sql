create table if not exists public.tag_dashboard_settings (
  id integer primary key default 1 check (id = 1),
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
insert into public.tag_dashboard_settings (id, config)
values (1, '{}'::jsonb) on conflict (id) do nothing;
alter table public.tag_dashboard_settings enable row level security;
drop policy if exists "Public can read dashboard settings" on public.tag_dashboard_settings;
create policy "Public can read dashboard settings" on public.tag_dashboard_settings
 for select to anon, authenticated using (true);
drop policy if exists "Admins manage dashboard settings" on public.tag_dashboard_settings;
create policy "Admins manage dashboard settings" on public.tag_dashboard_settings
 for all to authenticated using (public.is_tag_admin())
 with check (public.is_tag_admin());
grant select on public.tag_dashboard_settings to anon, authenticated;
grant insert, update, delete on public.tag_dashboard_settings to authenticated;
