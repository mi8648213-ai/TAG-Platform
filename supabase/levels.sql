create table if not exists public.reward_levels(
 level integer primary key check(level between 1 and 10),
 price integer not null,
 daily_reward integer not null,
 is_open boolean not null default true
);
insert into public.reward_levels(level,price,daily_reward,is_open) values
(1,15000,500,true),(2,20000,700,true),(3,30000,1000,true),(4,40000,1300,true),
(5,50000,1500,false),(6,60000,1700,false),(7,72000,2000,false),(8,84000,2300,false),
(9,96000,3000,false),(10,108000,3600,false)
on conflict(level) do update set price=excluded.price,daily_reward=excluded.daily_reward;
alter table public.reward_levels enable row level security;
drop policy if exists "Members read levels" on public.reward_levels;
create policy "Members read levels" on public.reward_levels for select to authenticated using(true);
drop policy if exists "Admins manage levels" on public.reward_levels;
create policy "Admins manage levels" on public.reward_levels for update to authenticated using(public.is_tag_admin()) with check(public.is_tag_admin());
grant select,update on public.reward_levels to authenticated;
drop function if exists public.claim_daily_reward();
create function public.claim_daily_reward()
returns integer language plpgsql security definer set search_path=public as $$
declare total_deposit numeric; lvl record;
begin
 if auth.uid() is null then raise exception 'Please sign in'; end if;
 select coalesce(sum(amount),0) into total_deposit from public.deposit_requests where user_id=auth.uid() and status='approved';
 select * into lvl from public.reward_levels where is_open and price<=total_deposit order by level desc limit 1;
 if lvl is null then raise exception 'No open level yet. Your approved deposit is %, minimum Level 1 is 15000.', total_deposit; end if;
 insert into public.daily_claims(user_id,points) values(auth.uid(),lvl.daily_reward);
 update public.profiles set wallet_balance=wallet_balance+lvl.daily_reward, reward_points=reward_points+lvl.daily_reward, current_level=lvl.level where id=auth.uid();
 return lvl.daily_reward;
exception when unique_violation then raise exception 'You have already claimed today. Come back tomorrow.';
end; $$;
revoke all on function public.claim_daily_reward() from public;
grant execute on function public.claim_daily_reward() to authenticated;
