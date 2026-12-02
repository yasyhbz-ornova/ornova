begin;

create table public.quote_invoice_weights (
  snapshot_id uuid primary key references public.inquiry_quote_snapshots(id),
  weight_mg bigint not null check (weight_mg > 0)
);
alter table public.quote_invoice_weights enable row level security;
revoke all on public.quote_invoice_weights from public,anon,authenticated;

create function public.publish_inquiry_quote_with_weight(
  p_inquiry_id uuid, p_source_key text, p_snapshot jsonb, p_weight_mg text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare saved jsonb; previous bigint; weight bigint;
begin
  if p_weight_mg is null or p_weight_mg !~ '^[1-9][0-9]{0,18}$'
    or p_weight_mg::numeric > 9223372036854775807 then
    raise exception 'QUOTE_INVALID';
  end if;
  weight := p_weight_mg::bigint;
  saved := public.publish_inquiry_quote(p_inquiry_id,p_source_key,p_snapshot);
  if (saved->>'created')::boolean then
    insert into public.quote_invoice_weights (snapshot_id,weight_mg) values ((saved->>'id')::uuid,weight);
  else
    select weight_mg into previous from public.quote_invoice_weights where snapshot_id=(saved->>'id')::uuid;
    if weight is distinct from previous then raise exception 'QUOTE_CONFLICT'; end if;
  end if;
  return saved;
end;
$$;
revoke all on function public.publish_inquiry_quote_with_weight(uuid,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.publish_inquiry_quote_with_weight(uuid,text,jsonb,text) to authenticated;

-- The owner receives the accepted document and the settlement date.
create function public.get_settled_order_invoice(p_inquiry_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'inquiry_id', a.inquiry_id,
    'invoice_id', a.snapshot_id,
    'settled_at', payment.paid_at,
    'customer_name', i.customer_name,
    'weight_mg', coalesce(case when c.snapshot->>'method' = 'gram-sale'
      then c.snapshot #>> '{input,weight_mg}' end, w.weight_mg::text),
    'quote', a.accepted_payload
  )
  from public.inquiry_quote_acceptances a
  join public.inquiries i on i.id = a.inquiry_id
  left join public.inquiry_quote_calculations link on link.snapshot_id = a.snapshot_id
  left join public.inquiry_pricing_calculations c on c.id = link.calculation_id
    and c.inquiry_id = a.inquiry_id and c.owner_id = a.owner_id
  left join public.quote_invoice_weights w on w.snapshot_id = a.snapshot_id
  join lateral (
    select sum(r.amount_rial) as received, max(r.paid_at) as paid_at
    from public.inquiry_payment_records r
    where r.inquiry_id = a.inquiry_id
      and not exists (select 1 from public.inquiry_payment_reversals x where x.record_id = r.id)
  ) payment on payment.received = a.accepted_total_rial
  where a.inquiry_id = p_inquiry_id
    and a.owner_id = (select auth.uid())
    and i.user_id = (select auth.uid());
$$;
revoke all on function public.get_settled_order_invoice(uuid) from public,anon,authenticated;
grant execute on function public.get_settled_order_invoice(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
