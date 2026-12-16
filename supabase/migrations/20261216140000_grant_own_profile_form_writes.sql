begin;

-- saveProfile uses PostgREST's merge upsert; its conflict update includes id.
-- The existing own-row INSERT/UPDATE policies check auth.uid() against id.
grant insert (id, display_name, phone, design_note, province, city, postal_code, address_line, updated_at)
  on table public.profiles to authenticated;

grant update (id, display_name, phone, design_note, province, city, postal_code, address_line, updated_at)
  on table public.profiles to authenticated;

notify pgrst, 'reload schema';
commit;
