begin;

create table public.inquiry_postal_tracking (
  inquiry_id uuid primary key references public.inquiries(id) on delete cascade,
  tracking_code text not null check (tracking_code ~ '^[0-9]{10,40}$'),
  updated_at timestamptz not null default now()
);
alter table public.inquiry_postal_tracking enable row level security;
revoke all on public.inquiry_postal_tracking from public, anon, authenticated;
grant select on public.inquiry_postal_tracking to authenticated;
create policy inquiry_postal_tracking_read on public.inquiry_postal_tracking for select to authenticated
  using ((select public.is_ornova_staff()) or exists (
    select 1 from public.inquiries i where i.id = inquiry_id and i.user_id = (select auth.uid())
  ));

create function public.save_inquiry_postal_tracking(p_inquiry_id uuid,p_tracking_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare saved public.inquiry_postal_tracking;
begin
  if not exists (select 1 from auth.users u where u.id=(select auth.uid()) and u.raw_app_meta_data->>'ornova_role'='staff')
    or not public.is_ornova_staff() then raise exception 'TRACKING_FORBIDDEN'; end if;
  if p_tracking_code is null or p_tracking_code !~ '^[0-9]{10,40}$' then raise exception 'TRACKING_INVALID'; end if;
  if not exists (select 1 from public.inquiries i where i.id=p_inquiry_id) then return null; end if;
  insert into public.inquiry_postal_tracking (inquiry_id,tracking_code) values (p_inquiry_id,p_tracking_code)
    on conflict (inquiry_id) do update set tracking_code=excluded.tracking_code,
      updated_at=case when inquiry_postal_tracking.tracking_code=excluded.tracking_code then inquiry_postal_tracking.updated_at else now() end
    returning * into saved;
  return jsonb_build_object('inquiry_id',saved.inquiry_id,'tracking_code',saved.tracking_code,'updated_at',saved.updated_at);
end;
$$;
revoke all on function public.save_inquiry_postal_tracking(uuid,text) from public, anon, authenticated;
grant execute on function public.save_inquiry_postal_tracking(uuid,text) to authenticated;
notify pgrst, 'reload schema';
commit;
