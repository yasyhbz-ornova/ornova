begin;

create table public.catalog_price_reviews (
  product_slug text primary key references public.catalog_products(slug) on delete cascade,
  low_rial text not null,
  high_rial text not null,
  weight_low_mg integer not null check (weight_low_mg between 1 and 1000000),
  weight_high_mg integer not null check (weight_high_mg between weight_low_mg and 1000000),
  silver_rial_per_gram text not null check (silver_rial_per_gram ~ '^[1-9][0-9]{0,15}$'),
  silver_rate_date date not null,
  review_note text not null check (char_length(btrim(review_note)) between 1 and 320),
  check (case
    when low_rial ~ '^[1-9][0-9]{0,18}$' and high_rial ~ '^[1-9][0-9]{0,18}$'
    then low_rial::numeric <= high_rial::numeric and high_rial::numeric <= 9223372036854775807
    else false
  end)
);

alter table public.catalog_price_reviews enable row level security;
revoke all on public.catalog_price_reviews from public, anon, authenticated, service_role;
grant select on public.catalog_price_reviews to authenticated;
create policy catalog_price_reviews_owner_read on public.catalog_price_reviews for select to authenticated
  using ((select public.is_ornova_pricing_owner()));
notify pgrst, 'reload schema';
commit;
