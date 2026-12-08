-- These exact cutouts were reviewed on the mobile and desktop tray previews.
-- Keep prices, physical specifications, and publication status unchanged.
-- The front-only study rings still need their complete photographic views.
with reviewed(slug, cover, tray) as (
  values
    ('ornova-gallery-02', '/images/ornova/gallery/final-renders/02-28a58529.webp', '/images/ornova/gallery/tray-cutouts/02-28a58529.webp'),
    ('ornova-gallery-03', '/images/ornova/gallery/final-renders/03-5ba0f400.webp', '/images/ornova/gallery/tray-cutouts/03-5ba0f400.webp'),
    ('ornova-gallery-08', '/images/ornova/gallery/final-renders/08-3f570c5c.webp', '/images/ornova/gallery/tray-cutouts/08-3f570c5c.webp'),
    ('ornova-gallery-09', '/images/ornova/gallery/final-renders/09-bdf057dd.webp', '/images/ornova/gallery/tray-cutouts/09-bdf057dd.webp'),
    ('ornova-gallery-10', '/images/ornova/gallery/final-renders/10-90a43642.webp', '/images/ornova/gallery/tray-cutouts/10-90a43642.webp'),
    ('ornova-gallery-11', '/images/ornova/gallery/final-renders/11-100964b7.webp', '/images/ornova/gallery/tray-cutouts/11-100964b7.webp'),
    ('ornova-gallery-12', '/images/ornova/gallery/final-renders/12-5afa9e2b.webp', '/images/ornova/gallery/tray-cutouts/12-5afa9e2b.webp'),
    ('ornova-gallery-13', '/images/ornova/gallery/final-renders/13-e160ec1c.webp', '/images/ornova/gallery/tray-cutouts/13-e160ec1c.webp'),
    ('ornova-gallery-14', '/images/ornova/gallery/final-renders/14-8af3284b.webp', '/images/ornova/gallery/tray-cutouts/14-8af3284b.webp'),
    ('ornova-gallery-16', '/images/ornova/gallery/final-renders/16-10439ecf.webp', '/images/ornova/gallery/tray-cutouts/16-10439ecf.webp'),
    ('ornova-gallery-17', '/images/ornova/gallery/final-renders/17-506cd1ef.webp', '/images/ornova/gallery/tray-cutouts/17-506cd1ef.webp'),
    ('ornova-gallery-18', '/images/ornova/gallery/final-renders/18-6b9ab99a.webp', '/images/ornova/gallery/tray-cutouts/18-6b9ab99a.webp'),
    ('ornova-gallery-20', '/images/ornova/gallery/final-renders/20-916a01d1.webp', '/images/ornova/gallery/tray-cutouts/20-916a01d1.webp'),
    ('ornova-gallery-21', '/images/ornova/gallery/final-renders/21-989df897.webp', '/images/ornova/gallery/tray-cutouts/21-989df897.webp'),
    ('ornova-gallery-22', '/images/ornova/gallery/final-renders/22-b92fbb99.webp', '/images/ornova/gallery/tray-cutouts/22-b92fbb99.webp'),
    ('ornova-gallery-23', '/images/ornova/gallery/final-renders/23-38ed1cf5.webp', '/images/ornova/gallery/tray-cutouts/23-38ed1cf5.webp'),
    ('ornova-gallery-24', '/images/ornova/gallery/final-renders/24-6a9574f9.webp', '/images/ornova/gallery/tray-cutouts/24-6a9574f9.webp'),
    ('ornova-gallery-25', '/images/ornova/gallery/final-renders/25-7ac39b2e.webp', '/images/ornova/gallery/tray-cutouts/25-7ac39b2e.webp'),
    ('ornova-gallery-26', '/images/ornova/gallery/final-renders/26-fde51f49.webp', '/images/ornova/gallery/tray-cutouts/26-fde51f49.webp'),
    ('ornova-gallery-28', '/images/ornova/gallery/final-renders/28-6e05b2bc.webp', '/images/ornova/gallery/tray-cutouts/28-6e05b2bc.webp'),
    ('ornova-gallery-29', '/images/ornova/gallery/final-renders/29-628823d7.webp', '/images/ornova/gallery/tray-cutouts/29-628823d7.webp'),
    ('ornova-gallery-31', '/images/ornova/gallery/final-renders/31-c6a13e54.webp', '/images/ornova/gallery/tray-cutouts/31-c6a13e54.webp'),
    ('ornova-gallery-32', '/images/ornova/gallery/final-renders/32-85d9d26e.webp', '/images/ornova/gallery/tray-cutouts/32-85d9d26e.webp'),
    ('ornova-gallery-33', '/images/ornova/gallery/final-renders/33-f70baa44.webp', '/images/ornova/gallery/tray-cutouts/33-f70baa44.webp'),
    ('ornova-gallery-34', '/images/ornova/gallery/final-renders/34-cde5f81d.webp', '/images/ornova/gallery/tray-cutouts/34-cde5f81d.webp'),
    ('ornova-gallery-35', '/images/ornova/gallery/final-renders/35-01b87d89.webp', '/images/ornova/gallery/tray-cutouts/35-01b87d89.webp'),
    ('ornova-gallery-36', '/images/ornova/gallery/final-renders/36-b3fd7fc3.webp', '/images/ornova/gallery/tray-cutouts/36-b3fd7fc3.webp'),
    ('ornova-gallery-37', '/images/ornova/gallery/final-renders/37-c9073c1e.webp', '/images/ornova/gallery/tray-cutouts/37-c9073c1e.webp'),
    ('ornova-gallery-38', '/images/ornova/gallery/final-renders/38-5384e9f7.webp', '/images/ornova/gallery/tray-cutouts/38-5384e9f7.webp'),
    ('ornova-gallery-39', '/images/ornova/gallery/final-renders/39-4bd216d9.webp', '/images/ornova/gallery/tray-cutouts/39-4bd216d9.webp'),
    ('ornova-gallery-40', '/images/ornova/gallery/final-renders/40-6156af94.webp', '/images/ornova/gallery/tray-cutouts/40-6156af94.webp'),
    ('ornova-gallery-41', '/images/ornova/gallery/final-renders/41-4c746a8e.webp', '/images/ornova/gallery/tray-cutouts/41-4c746a8e.webp'),
    ('ornova-gallery-42', '/images/ornova/gallery/final-renders/42-c6efa868.webp', '/images/ornova/gallery/tray-cutouts/42-c6efa868.webp'),
    ('ornova-gallery-43', '/images/ornova/gallery/final-renders/43-e33d7f40.webp', '/images/ornova/gallery/tray-cutouts/43-e33d7f40.webp'),
    ('ornova-gallery-44', '/images/ornova/gallery/final-renders/44-b2a154ae.webp', '/images/ornova/gallery/tray-cutouts/44-b2a154ae.webp'),
    ('ornova-gallery-45', '/images/ornova/gallery/final-renders/45-feb7a8a0.webp', '/images/ornova/gallery/tray-cutouts/45-feb7a8a0.webp'),
    ('ornova-gallery-46', '/images/ornova/gallery/final-renders/46-c304e541.webp', '/images/ornova/gallery/tray-cutouts/46-c304e541.webp'),
    ('ornova-gallery-47', '/images/ornova/gallery/final-renders/47-a3aed3a8.webp', '/images/ornova/gallery/tray-cutouts/47-a3aed3a8.webp'),
    ('ornova-gallery-48', '/images/ornova/gallery/final-renders/48-13dee177.webp', '/images/ornova/gallery/tray-cutouts/48-13dee177.webp'),
    ('ornova-gallery-49', '/images/ornova/gallery/final-renders/49-03fc240a.webp', '/images/ornova/gallery/tray-cutouts/49-03fc240a.webp'),
    ('ornova-gallery-50', '/images/ornova/gallery/final-renders/50-040f8e31.webp', '/images/ornova/gallery/tray-cutouts/50-040f8e31.webp'),
    ('ornova-gallery-51', '/images/ornova/gallery/final-renders/51-21fbc57f.webp', '/images/ornova/gallery/tray-cutouts/51-21fbc57f.webp'),
    ('ornova-gallery-52', '/images/ornova/gallery/final-renders/52-98576685.webp', '/images/ornova/gallery/tray-cutouts/52-98576685.webp'),
    ('ornova-gallery-53', '/images/ornova/gallery/final-renders/53-9c6e04f5.webp', '/images/ornova/gallery/tray-cutouts/53-9c6e04f5.webp')
)
update public.catalog_products as product
set gallery_placement_verified = true,
    revision = product.revision + 1,
    updated_at = now()
from reviewed
where product.slug = reviewed.slug
  and product.revision = 1
  and product.status = 'review'
  and not product.gallery_placement_verified
  and product.image_path = reviewed.cover
  and product.stand_image_path = reviewed.tray;
