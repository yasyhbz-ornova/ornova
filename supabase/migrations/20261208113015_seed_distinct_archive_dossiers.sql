-- Seed private dossiers for independently identifiable archive designs.
-- References 01, 07 and 15 are already represented by catalog works.
-- References 27 and 30 await identity review against similar pendants.
with matched(slug, name, category_id, category_label, description, photo, tray) as (
  values
    ('ornova-gallery-02', 'سنجاق‌سینهٔ دندان تاج‌دار', 'brooches-pins', 'بروچ و سنجاق سینه', 'سنجاق‌سینه‌ای با فرم دندان و تاجی مشبک در بالا.', '/images/ornova/gallery/final-renders/02-28a58529.webp', '/images/ornova/gallery/tray-cutouts/02-28a58529.webp'),
    ('ornova-gallery-03', 'گوشوارهٔ عنکبوتی', 'earrings', 'گوشواره', 'یک جفت گوشواره به شکل عنکبوت، با نگین‌های آبی در دو بخش بدنه.', '/images/ornova/gallery/final-renders/03-5ba0f400.webp', '/images/ornova/gallery/tray-cutouts/03-5ba0f400.webp'),
    ('ornova-gallery-04', 'انگشتر مُهر گاو', 'rings', 'انگشتر', 'انگشتری با نقش برجستهٔ سر گاو در میان صفحهٔ گرد مُهر.', '/images/ornova/gallery/final-renders/04-5fd8f6b5.webp', '/images/ornova/gallery/tray-cutouts/04-5fd8f6b5.webp'),
    ('ornova-gallery-05', 'انگشتر با نگین اشکی', 'rings', 'انگشتر', 'دو سر حلقه در دو سوی نگین اشکی قرار گرفته‌اند.', '/images/ornova/gallery/final-renders/05-3a602d9e.webp', '/images/ornova/gallery/tray-cutouts/05-3a602d9e.webp'),
    ('ornova-gallery-08', 'آویز فیبوناچی با نگین ارغوانی', 'pendants', 'آویز گردنبند', 'آویز مارپیچی با یک گل در انتهای منحنی و پلاکی کشیده در کنار آن.', '/images/ornova/gallery/final-renders/08-3f570c5c.webp', '/images/ornova/gallery/tray-cutouts/08-3f570c5c.webp'),
    ('ornova-gallery-10', 'آویز گل مارپیچ', 'pendants', 'آویز گردنبند', 'آویز گل با گلبرگ‌های پیچان و یک برگ در امتداد ساقه.', '/images/ornova/gallery/final-renders/10-90a43642.webp', '/images/ornova/gallery/tray-cutouts/10-90a43642.webp'),
    ('ornova-gallery-11', 'آویز گلبرگ باز', 'pendants', 'آویز گردنبند', 'آویز ساقه‌دار با گلبرگ‌های باز و دو برگ در دو سوی ساقه.', '/images/ornova/gallery/final-renders/11-100964b7.webp', '/images/ornova/gallery/tray-cutouts/11-100964b7.webp'),
    ('ornova-gallery-12', 'آویز گل با گلبرگ‌های حلقه‌ای', 'pendants', 'آویز گردنبند', 'حلقه‌های باز، گلبرگ‌های این آویز را می‌سازند. دو برگ کوچک در امتداد ساقه قرار دارند.', '/images/ornova/gallery/final-renders/12-5afa9e2b.webp', '/images/ornova/gallery/tray-cutouts/12-5afa9e2b.webp'),
    ('ornova-gallery-13', 'آویز گل زنگوله‌ای', 'pendants', 'آویز گردنبند', 'گل‌های زنگوله‌ای از شاخه‌ای باریک آویزان‌اند و دو برگ کشیده پایین آن دیده می‌شود.', '/images/ornova/gallery/final-renders/13-e160ec1c.webp', '/images/ornova/gallery/tray-cutouts/13-e160ec1c.webp'),
    ('ornova-gallery-17', 'نیم‌ست خورشیدی', 'jewelry-sets', 'ست و نیم‌ست', 'گردنبند و یک جفت گوشواره با نگین آبی در مرکز و پره‌های خورشیدی دور آن.', '/images/ornova/gallery/final-renders/17-506cd1ef.webp', '/images/ornova/gallery/tray-cutouts/17-506cd1ef.webp'),
    ('ornova-gallery-18', 'نشان سینهٔ ترازوی عدالت', 'brooches-pins', 'بروچ و سنجاق سینه', 'نشان سینه با نقش ترازوی عدالت در میان حلقه‌ای از برگ‌ها.', '/images/ornova/gallery/final-renders/18-6b9ab99a.webp', '/images/ornova/gallery/tray-cutouts/18-6b9ab99a.webp'),
    ('ornova-gallery-19', 'انگشتر مُهر با رویهٔ تیره', 'rings', 'انگشتر', 'انگشتر مُهر با صفحه‌ای گرد و تیره در میان قاب پهن.', '/images/ornova/gallery/final-renders/19-cc5bc68e.webp', '/images/ornova/gallery/tray-cutouts/19-cc5bc68e.webp'),
    ('ornova-gallery-21', 'گوشوارهٔ میخی نگین‌دار', 'earrings', 'گوشواره', 'یک جفت گوشوارهٔ میخی با نگین‌های روشن و گرد.', '/images/ornova/gallery/final-renders/21-989df897.webp', '/images/ornova/gallery/tray-cutouts/21-989df897.webp'),
    ('ornova-gallery-22', 'گوشوارهٔ میخی برف‌گون', 'earrings', 'گوشواره', 'یک جفت گوشوارهٔ میخی که شاخه‌های تیزشان نقش دانهٔ برف را می‌سازد.', '/images/ornova/gallery/final-renders/22-b92fbb99.webp', '/images/ornova/gallery/tray-cutouts/22-b92fbb99.webp'),
    ('ornova-gallery-32', 'گوشوارهٔ آویز خوشه‌ای', 'earrings', 'گوشواره', 'یک جفت گوشوارهٔ آویز با خوشه‌هایی از نگین‌های روشن و آویزهای کوتاه و بلند.', '/images/ornova/gallery/final-renders/32-85d9d26e.webp', '/images/ornova/gallery/tray-cutouts/32-85d9d26e.webp'),
    ('ornova-gallery-34', 'نیم‌ست صورت فلکی سه‌شاخه', 'jewelry-sets', 'ست و نیم‌ست', 'آویز گردنبند و دو گوشواره با فرم سه‌شاخه و چهار نگین.', '/images/ornova/gallery/final-renders/34-cde5f81d.webp', '/images/ornova/gallery/tray-cutouts/34-cde5f81d.webp'),
    ('ornova-gallery-37', 'نیم‌ست صورت فلکی لوزی', 'jewelry-sets', 'ست و نیم‌ست', 'آویز و گوشواره‌هایی با چهار نقطهٔ متصل که فرم لوزی می‌سازند.', '/images/ornova/gallery/final-renders/37-c9073c1e.webp', '/images/ornova/gallery/tray-cutouts/37-c9073c1e.webp'),
    ('ornova-gallery-39', 'نیم‌ست صورت فلکی با آویز زاویه‌دار', 'jewelry-sets', 'ست و نیم‌ست', 'آویز گردنبند و دو گوشواره با شاخه‌های زاویه‌دار و نگین آویز در انتهای شاخه.', '/images/ornova/gallery/final-renders/39-4bd216d9.webp', '/images/ornova/gallery/tray-cutouts/39-4bd216d9.webp')
)
insert into public.catalog_products (
  slug, name, category_id, category_label, description, image_path, stand_image_path, gallery, status
)
select matched.slug, matched.name, matched.category_id, matched.category_label, matched.description,
       matched.photo, matched.tray,
       jsonb_build_array(jsonb_build_object('src', matched.photo, 'alt', matched.name)), 'review'
from matched
where not exists (
  select 1
  from public.catalog_products as existing
  where existing.image_path in (matched.photo, matched.tray)
     or existing.stand_image_path in (matched.photo, matched.tray)
     or existing.gallery @> jsonb_build_array(jsonb_build_object('src', matched.photo))
     or existing.gallery @> jsonb_build_array(jsonb_build_object('src', matched.tray))
)
on conflict (slug) do nothing;
