begin;

-- This one-row table is configured by the database operator after confirming
-- the owner's existing Auth account. No account is authorized by default.
create table public.pricing_owner_account (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null references auth.users(id) on delete cascade
);
alter table public.pricing_owner_account enable row level security;
revoke all on public.pricing_owner_account from public, anon, authenticated, service_role;

create function public.is_ornova_pricing_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.pricing_owner_account a
    join auth.users u on u.id = a.user_id
    where u.id = (select auth.uid()) and u.raw_app_meta_data->>'ornova_role' = 'staff'
  );
$$;
revoke all on function public.is_ornova_pricing_owner() from public, anon, authenticated, service_role;
grant execute on function public.is_ornova_pricing_owner() to authenticated;

alter policy pricing_calculations_staff_read on public.inquiry_pricing_calculations
  using ((select public.is_ornova_pricing_owner()));
alter policy quote_calculations_staff_read on public.inquiry_quote_calculations
  using ((select public.is_ornova_pricing_owner()));

alter function public.publish_calculated_inquiry_quote(uuid,text,jsonb) rename to publish_calculated_inquiry_quote_internal;
revoke all on function public.publish_calculated_inquiry_quote_internal(uuid,text,jsonb) from public, anon, authenticated, service_role;
create function public.publish_calculated_inquiry_quote(p_inquiry_id uuid,p_source_key text,p_request jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_ornova_pricing_owner() then raise exception 'QUOTE_FORBIDDEN'; end if;
  return public.publish_calculated_inquiry_quote_internal(p_inquiry_id,p_source_key,p_request);
end;
$$;
revoke all on function public.publish_calculated_inquiry_quote(uuid,text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.publish_calculated_inquiry_quote(uuid,text,jsonb) to authenticated;

alter function public.save_inquiry_pricing_calculation(uuid,uuid,uuid,text,jsonb) rename to save_inquiry_pricing_calculation_internal;
revoke all on function public.save_inquiry_pricing_calculation_internal(uuid,uuid,uuid,text,jsonb) from public, anon, authenticated, service_role;
create function public.save_inquiry_pricing_calculation(p_inquiry_id uuid,p_expected_owner_id uuid,p_actor_id uuid,p_source_key text,p_snapshot jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.pricing_owner_account where user_id = p_actor_id) then
    raise exception 'CALC_FORBIDDEN';
  end if;
  return public.save_inquiry_pricing_calculation_internal(p_inquiry_id,p_expected_owner_id,p_actor_id,p_source_key,p_snapshot);
end;
$$;
revoke all on function public.save_inquiry_pricing_calculation(uuid,uuid,uuid,text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.save_inquiry_pricing_calculation(uuid,uuid,uuid,text,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
