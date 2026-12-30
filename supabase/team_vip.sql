drop function if exists public.my_team();
create function public.my_team()
returns table(full_name text, phone text, referral_code text, joined_at timestamptz, is_vip boolean)
language sql stable security definer set search_path=public as $$
 select p.full_name, p.phone, p.referral_code, p.created_at,
  coalesce((select sum(d.amount) from public.deposit_requests d
            where d.user_id=p.id and d.status='approved'),0)
   >= coalesce((select min(price) from public.reward_levels where is_open),15000)
 from public.profiles p
 where p.referred_by=auth.uid()
 order by p.created_at desc;
$$;
revoke all on function public.my_team() from public;
grant execute on function public.my_team() to authenticated;
