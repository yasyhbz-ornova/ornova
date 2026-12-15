begin;

create table public.account_postal_lookup_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('address', 'tracking')),
  hour_bucket timestamptz not null,
  request_count integer not null check (request_count > 0),
  primary key (user_id, kind)
);

alter table public.account_postal_lookup_limits enable row level security;
revoke all on public.account_postal_lookup_limits from public, anon, authenticated;

create function public.reserve_postal_lookup(p_kind text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  subject uuid := auth.uid();
  current_bucket timestamptz := pg_catalog.date_trunc('hour', pg_catalog.now());
  max_requests integer;
begin
  if subject is null or p_kind is null or p_kind not in ('address', 'tracking') then
    return false;
  end if;
  max_requests := case when p_kind = 'address' then 5 else 12 end;

  insert into public.account_postal_lookup_limits as limits (user_id, kind, hour_bucket, request_count)
  values (subject, p_kind, current_bucket, 1)
  on conflict (user_id, kind) do update
  set hour_bucket = excluded.hour_bucket,
      request_count = case when limits.hour_bucket = excluded.hour_bucket then limits.request_count + 1 else 1 end
  where limits.hour_bucket < excluded.hour_bucket
     or (limits.hour_bucket = excluded.hour_bucket and limits.request_count < max_requests);

  return found;
end;
$$;

revoke all on function public.reserve_postal_lookup(text) from public, anon, authenticated;
grant execute on function public.reserve_postal_lookup(text) to authenticated;
notify pgrst, 'reload schema';
commit;
