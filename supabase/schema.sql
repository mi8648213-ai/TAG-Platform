-- TAG starter schema for Supabase. Run in the Supabase SQL Editor.
-- This schema intentionally does NOT implement deposits, withdrawals, payouts or returns.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  referral_code text not null unique,
  referred_by uuid references public.profiles(id),
  current_level integer not null default 0 check (current_level between 0 and 10),
  wallet_balance numeric(14,2) not null default 0 check (wallet_balance >= 0),
  role text not null default 'member' check (role in ('member','admin','super_admin')),
  created_at timestamptz not null default now()
);

create index if not exists profiles_referred_by_idx on public.profiles(referred_by);

create or replace function public.is_tag_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin','super_admin')
  );
$$;

create or replace function public.handle_new_tag_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  ref_code text;
  referrer_id uuid;
begin
  ref_code := nullif(upper(trim(coalesce(new.raw_user_meta_data->>'referral_code',''))), '');
  if ref_code is not null then
    select id into referrer_id from public.profiles where referral_code = ref_code;
    if referrer_id is null then
      raise exception 'Referral code is invalid';
    end if;
  end if;

  insert into public.profiles (id, full_name, phone, referral_code, referred_by)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), 'TAG Member'),
    coalesce(trim(new.raw_user_meta_data->>'phone'), ''),
    'TAG-' || upper(substr(replace(new.id::text, '-', ''), 1, 10)),
    referrer_id
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_tag on auth.users;
create trigger on_auth_user_created_tag
after insert on auth.users
for each row execute procedure public.handle_new_tag_user();

alter table public.profiles enable row level security;

drop policy if exists "Members can read own profile" on public.profiles;
create policy "Members can read own profile"
on public.profiles for select
to authenticated
using (id = auth.uid() or public.is_tag_admin());

-- No public insert/update/delete policy is provided. Profile creation is handled by
-- the trusted auth trigger. Role changes must be performed by a trusted project owner.

grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;

-- After creating your own account and confirming its email, promote it manually:
-- update public.profiles set role = 'admin' where id = 'YOUR_AUTH_USER_UUID';
-- Never put a Supabase service_role key in the website.


-- Admin-managed website content (text, photos and programming examples).
create table if not exists public.tag_content (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  kind text not null check (kind in ('announcement','image','code')),
  body text not null default '',
  language text not null default '',
  image_url text,
  published boolean not null default true,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.tag_content enable row level security;
drop policy if exists "Public can read published TAG content" on public.tag_content;
create policy "Public can read published TAG content" on public.tag_content for select to anon, authenticated using (published = true or public.is_tag_admin());
drop policy if exists "Admins can manage TAG content" on public.tag_content;
create policy "Admins can manage TAG content" on public.tag_content for all to authenticated using (public.is_tag_admin()) with check (public.is_tag_admin());
grant select on public.tag_content to anon, authenticated;
grant insert, update, delete on public.tag_content to authenticated;

-- Public image bucket; only authenticated admins can upload or delete files.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('tag-media','tag-media',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
drop policy if exists "Public can view TAG media" on storage.objects;
create policy "Public can view TAG media" on storage.objects for select using (bucket_id='tag-media');
drop policy if exists "Admins can upload TAG media" on storage.objects;
create policy "Admins can upload TAG media" on storage.objects for insert to authenticated with check (bucket_id='tag-media' and public.is_tag_admin());
drop policy if exists "Admins can delete TAG media" on storage.objects;
create policy "Admins can delete TAG media" on storage.objects for delete to authenticated using (bucket_id='tag-media' and public.is_tag_admin());


-- Super Admin governance. Run this section after the original schema on existing projects too.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('member','admin','super_admin'));

create or replace function public.is_tag_super_admin()
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.profiles where id=auth.uid() and role='super_admin');
$$;

-- Only the Super Admin can grant/revoke ordinary admin access. Super Admin accounts
-- cannot be created, demoted or deleted through this website function.
create or replace function public.set_tag_admin(target_user uuid, make_admin boolean)
returns void language plpgsql security definer set search_path=public as $$
declare target_role text;
begin
  if not public.is_tag_super_admin() then raise exception 'Only the Super Admin can manage administrators'; end if;
  if target_user is null or target_user=auth.uid() then raise exception 'You cannot change your own role'; end if;
  select role into target_role from public.profiles where id=target_user for update;
  if target_role is null then raise exception 'User profile not found'; end if;
  if target_role='super_admin' then raise exception 'Super Admin accounts are protected'; end if;
  update public.profiles set role=case when make_admin then 'admin' else 'member' end where id=target_user;
end; $$;
revoke all on function public.set_tag_admin(uuid,boolean) from public;
grant execute on function public.set_tag_admin(uuid,boolean) to authenticated;


-- Live Code Manager. Apply this section to existing projects as well.
create table if not exists public.tag_code (
  kind text primary key check (kind in ('html','css','javascript')),
  code text not null default '',
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
alter table public.tag_code enable row level security;
drop policy if exists "Public can read active TAG code" on public.tag_code;
create policy "Public can read active TAG code" on public.tag_code
 for select to anon, authenticated using (active = true or public.is_tag_admin());
drop policy if exists "Admins manage HTML CSS code" on public.tag_code;
create policy "Admins manage HTML CSS code" on public.tag_code
 for all to authenticated using (public.is_tag_admin() and kind in ('html','css'))
 with check (public.is_tag_admin() and kind in ('html','css'));
drop policy if exists "Super Admin manages all TAG code" on public.tag_code;
create policy "Super Admin manages all TAG code" on public.tag_code
 for all to authenticated using (public.is_tag_super_admin())
 with check (public.is_tag_super_admin());
grant select on public.tag_code to anon, authenticated;
grant insert, update, delete on public.tag_code to authenticated;


-- Official bank account details managed by TAG administrators.
create table if not exists public.tag_bank_account (
  id integer primary key default 1 check (id = 1),
  bank_name text not null check (char_length(bank_name) between 2 and 80),
  account_name text not null check (char_length(account_name) between 2 and 120),
  account_number text not null check (account_number ~ '^[0-9]{10}$'),
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
alter table public.tag_bank_account enable row level security;
drop policy if exists "Public can view active TAG bank account" on public.tag_bank_account;
create policy "Public can view active TAG bank account" on public.tag_bank_account
  for select to anon, authenticated using (active = true or public.is_tag_admin());
drop policy if exists "Admins manage TAG bank account" on public.tag_bank_account;
create policy "Admins manage TAG bank account" on public.tag_bank_account
  for all to authenticated using (public.is_tag_admin()) with check (public.is_tag_admin());
grant select on public.tag_bank_account to anon, authenticated;
grant insert, update, delete on public.tag_bank_account to authenticated;
