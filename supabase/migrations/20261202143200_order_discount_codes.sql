begin;

create table public.discount_codes (
  code text primary key check (code ~ '^[A-Z0-9][A-Z0-9_-]{2,31}$'),
  percent integer not null check (percent between 1 and 99),
  active boolean not null default true
);
alter table public.discount_codes enable row level security;
revoke all on public.discount_codes from public, anon, authenticated;
grant select, insert, update on public.discount_codes to authenticated;
create policy discount_codes_staff on public.discount_codes for all to authenticated
  using ((select public.is_ornova_staff()))
  with check ((select public.is_ornova_staff()));

create table public.inquiry_discounts (
  inquiry_id uuid primary key references public.inquiries(id) on delete cascade,
  code text not null references public.discount_codes(code) on update cascade
);
alter table public.inquiry_discounts enable row level security;
revoke all on public.inquiry_discounts from public, anon, authenticated;
grant select on public.inquiry_discounts to authenticated;
create policy inquiry_discount_read on public.inquiry_discounts for select to authenticated
  using ((select public.is_ornova_staff()) or exists (
    select 1 from public.inquiries i where i.id = inquiry_id and i.user_id = (select auth.uid())
  ));

create function public.request_inquiry_discount(p_inquiry_id uuid, p_code text)
returns text language plpgsql security definer set search_path = '' as $$
declare requested text;
begin
  perform 1 from public.inquiries where id=p_inquiry_id and user_id=(select auth.uid()) for update;
  if not found then return null; end if;
  if exists (select 1 from public.inquiry_quote_acceptances where inquiry_id=p_inquiry_id) then return null; end if;
  select code into requested from public.discount_codes where code=p_code and active for share;
  if requested is null then return null; end if;
  insert into public.inquiry_discounts (inquiry_id,code) values (p_inquiry_id,requested)
    on conflict (inquiry_id) do update set code=excluded.code;
  return requested;
end;
$$;
revoke all on function public.request_inquiry_discount(uuid,text) from public,anon,authenticated;
grant execute on function public.request_inquiry_discount(uuid,text) to authenticated;
notify pgrst, 'reload schema';
commit;
