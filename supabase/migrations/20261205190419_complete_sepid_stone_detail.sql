-- The original sanjagh model and catalog photo confirm the Sepid brooch has no stone.
update public.catalog_products
set details = details || '[{"label":"سنگ","value":"بدون سنگ"}]'::jsonb,
    revision = revision + 1,
    updated_at = now()
where slug = 'sepid-brooch'
  and status = 'published'
  and image_path = '/images/ornova/gallery/final-renders/07-7d31d155.webp'
  and stand_image_path = '/images/ornova/gallery/tray-cutouts/07-7d31d155.webp'
  and details = '[{"label":"جنس","value":"نقره"}]'::jsonb;
