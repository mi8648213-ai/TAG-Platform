alter table public.profiles add column if not exists reward_points integer not null default 0;
create table if not exists public.daily_claims(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 claim_date date not null default current_date,
 points integer not null default 10,
 unique(user_id,claim_date)
);
alter table public.daily_claims enable row level security;
drop policy if exists "Members read own claims" on public.daily_claims;
create policy "Members read own claims" on public.daily_claims for select to authenticated using(user_id=auth.uid() or public.is_tag_admin());
grant select on public.daily_claims to authenticated;
create or replace function public.claim_daily_reward()
returns integer language plpgsql security definer set search_path=public as $$
declare total integer;
begin
 if auth.uid() is null then raise exception 'Please sign in'; end if;
 insert into public.daily_claims(user_id) values(auth.uid());
 update public.profiles set reward_points=reward_points+10 where id=auth.uid() returning reward_points into total;
 return total;
exception when unique_violation then raise exception 'You have already claimed today. Come back tomorrow.';
end; $$;
revoke all on function public.claim_daily_reward() from public;
grant execute on function public.claim_daily_reward() to authenticated;
create table if not exists public.deposit_requests(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 amount numeric(14,2) not null check(amount>=100),
 reference text not null,
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 created_at timestamptz not null default now()
);
alter table public.deposit_requests enable row level security;
drop policy if exists "Members manage own deposits" on public.deposit_requests;
create policy "Members manage own deposits" on public.deposit_requests for select to authenticated using(user_id=auth.uid() or public.is_tag_admin());
drop policy if exists "Members create deposits" on public.deposit_requests;
create policy "Members create deposits" on public.deposit_requests for insert to authenticated with check(user_id=auth.uid());
grant select,insert on public.deposit_requests to authenticated;
-- Unlimited signup: invalid referral no longer blocks account creation
create or replace function public.handle_new_tag_user()
returns trigger language plpgsql security definer set search_path=public as $$
declare ref_code text; referrer_id uuid;
begin
 ref_code:=nullif(upper(trim(coalesce(new.raw_user_meta_data->>'referral_code',''))),'');
 if ref_code is not null then select id into referrer_id from public.profiles where referral_code=ref_code; end if;
 insert into public.profiles(id,full_name,phone,referral_code,referred_by)
 values(new.id,coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'),''),'TAG Member'),coalesce(trim(new.raw_user_meta_data->>'phone'),''),'TAG-'||upper(substr(replace(new.id::text,'-',''),1,10)),referrer_id);
 return new;
end; $$;
