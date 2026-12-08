-- Prepare private drafts for the 29 identity-matched works in lib/constants/collections.ts.
-- Brand-approved archive metadata is carried over. Physical and price fields wait for review.
with matched(slug, name, category_id, category_label, description, photo, tray, birth_month_id) as (
  values
    ('ornova-gallery-09', 'آویز گل فیبوناچی مرداد', 'pendants', 'آویز گردنبند', 'گل با نگین زرد', '/images/ornova/gallery/final-renders/09-bdf057dd.webp', '/images/ornova/gallery/tray-cutouts/09-bdf057dd.webp', 'mordad'),
    ('ornova-gallery-14', 'نیم‌ست صورت فلکی آذر', 'jewelry-sets', 'ست و نیم‌ست', 'طرح هفت‌ستاره‌ای', '/images/ornova/gallery/final-renders/14-8af3284b.webp', '/images/ornova/gallery/tray-cutouts/14-8af3284b.webp', 'azar'),
    ('ornova-gallery-16', 'نیم‌ست صورت فلکی اسفند', 'jewelry-sets', 'ست و نیم‌ست', 'طرح مثلث و خوشهٔ نگین‌های گرد', '/images/ornova/gallery/final-renders/16-10439ecf.webp', '/images/ornova/gallery/tray-cutouts/16-10439ecf.webp', 'esfand'),
    ('ornova-gallery-20', 'دستبند حوت · اسفند', 'bracelets', 'دستبند', 'حوت؛ دو ماهی', '/images/ornova/gallery/final-renders/20-916a01d1.webp', '/images/ornova/gallery/tray-cutouts/20-916a01d1.webp', 'esfand'),
    ('ornova-gallery-23', 'آویز گل فیبوناچی اسفند', 'pendants', 'آویز گردنبند', 'سنبل با نگین صورتی ملایم', '/images/ornova/gallery/final-renders/23-38ed1cf5.webp', '/images/ornova/gallery/tray-cutouts/23-38ed1cf5.webp', 'esfand'),
    ('ornova-gallery-24', 'آویز گل فیبوناچی مهر', 'pendants', 'آویز گردنبند', 'گل با نگین سرخابی', '/images/ornova/gallery/final-renders/24-6a9574f9.webp', '/images/ornova/gallery/tray-cutouts/24-6a9574f9.webp', 'mehr'),
    ('ornova-gallery-25', 'آویز گل فیبوناچی فروردین', 'pendants', 'آویز گردنبند', 'نرگس با نگین سبز', '/images/ornova/gallery/final-renders/25-7ac39b2e.webp', '/images/ornova/gallery/tray-cutouts/25-7ac39b2e.webp', 'farvardin'),
    ('ornova-gallery-26', 'آویز گل فیبوناچی خرداد', 'pendants', 'آویز گردنبند', 'زنبق با نگین آبی مایل به بنفش', '/images/ornova/gallery/final-renders/26-fde51f49.webp', '/images/ornova/gallery/tray-cutouts/26-fde51f49.webp', 'khordad'),
    ('ornova-gallery-28', 'آویز گل فیبوناچی تیر', 'pendants', 'آویز گردنبند', 'نیلوفر آبی با نگین آبی یخی', '/images/ornova/gallery/final-renders/28-6e05b2bc.webp', '/images/ornova/gallery/tray-cutouts/28-6e05b2bc.webp', 'tir'),
    ('ornova-gallery-29', 'آویز گل فیبوناچی آبان', 'pendants', 'آویز گردنبند', 'داوودی با نگین کهربایی', '/images/ornova/gallery/final-renders/29-628823d7.webp', '/images/ornova/gallery/tray-cutouts/29-628823d7.webp', 'aban'),
    ('ornova-gallery-31', 'آویز گل فیبوناچی اردیبهشت', 'pendants', 'آویز گردنبند', 'گل شش‌پر با نگین شفاف', '/images/ornova/gallery/final-renders/31-c6a13e54.webp', '/images/ornova/gallery/tray-cutouts/31-c6a13e54.webp', 'ordibehesht'),
    ('ornova-gallery-33', 'نیم‌ست صورت فلکی فروردین', 'jewelry-sets', 'ست و نیم‌ست', 'سه نگین از درشت به ریز، با شکست کوتاه در انتها', '/images/ornova/gallery/final-renders/33-f70baa44.webp', '/images/ornova/gallery/tray-cutouts/33-f70baa44.webp', 'farvardin'),
    ('ornova-gallery-35', 'نیم‌ست صورت فلکی خرداد', 'jewelry-sets', 'ست و نیم‌ست', 'دو شاخهٔ متصل با دو نگین شاخص در بالا', '/images/ornova/gallery/final-renders/35-01b87d89.webp', '/images/ornova/gallery/tray-cutouts/35-01b87d89.webp', 'khordad'),
    ('ornova-gallery-36', 'نیم‌ست صورت فلکی تیر', 'jewelry-sets', 'ست و نیم‌ست', 'فرم سه‌شاخهٔ جمع‌وجور با چهار نگین', '/images/ornova/gallery/final-renders/36-b3fd7fc3.webp', '/images/ornova/gallery/tray-cutouts/36-b3fd7fc3.webp', 'tir'),
    ('ornova-gallery-38', 'نیم‌ست صورت فلکی شهریور', 'jewelry-sets', 'ست و نیم‌ست', 'نیم‌ست شاخه‌دار با نگین آویز', '/images/ornova/gallery/final-renders/38-5384e9f7.webp', '/images/ornova/gallery/tray-cutouts/38-5384e9f7.webp', 'shahrivar'),
    ('ornova-gallery-40', 'نیم‌ست صورت فلکی مهر', 'jewelry-sets', 'ست و نیم‌ست', 'سه نگین در یک زاویهٔ باز، با نگین درشت‌تر در رأس', '/images/ornova/gallery/final-renders/40-6156af94.webp', '/images/ornova/gallery/tray-cutouts/40-6156af94.webp', 'mehr'),
    ('ornova-gallery-41', 'نیم‌ست صورت فلکی آبان', 'jewelry-sets', 'ست و نیم‌ست', 'مسیر کشیده و زاویه‌دار با چهار نگین', '/images/ornova/gallery/final-renders/41-4c746a8e.webp', '/images/ornova/gallery/tray-cutouts/41-4c746a8e.webp', 'aban'),
    ('ornova-gallery-42', 'نیم‌ست صورت فلکی بهمن', 'jewelry-sets', 'ست و نیم‌ست', 'فرم چهارنگین با یک شاخهٔ بلند و دو شاخهٔ کوتاه', '/images/ornova/gallery/final-renders/42-c6efa868.webp', '/images/ornova/gallery/tray-cutouts/42-c6efa868.webp', 'bahman'),
    ('ornova-gallery-43', 'دستبند حَمَل · فروردین', 'bracelets', 'دستبند', 'حَمَل؛ سر قوچ با شاخ‌های پیچ‌خورده', '/images/ornova/gallery/final-renders/43-e33d7f40.webp', '/images/ornova/gallery/tray-cutouts/43-e33d7f40.webp', 'farvardin'),
    ('ornova-gallery-44', 'دستبند سرطان · تیر', 'bracelets', 'دستبند', 'سرطان؛ خرچنگ', '/images/ornova/gallery/final-renders/44-b2a154ae.webp', '/images/ornova/gallery/tray-cutouts/44-b2a154ae.webp', 'tir'),
    ('ornova-gallery-45', 'دستبند ثور · اردیبهشت', 'bracelets', 'دستبند', 'ثور؛ سر گاو نر', '/images/ornova/gallery/final-renders/45-feb7a8a0.webp', '/images/ornova/gallery/tray-cutouts/45-feb7a8a0.webp', 'ordibehesht'),
    ('ornova-gallery-46', 'دستبند جوزا · خرداد', 'bracelets', 'دستبند', 'جوزا؛ دو نیم‌رخ دوقلو', '/images/ornova/gallery/final-renders/46-c304e541.webp', '/images/ornova/gallery/tray-cutouts/46-c304e541.webp', 'khordad'),
    ('ornova-gallery-47', 'دستبند سنبله · شهریور', 'bracelets', 'دستبند', 'سنبله؛ نیم‌رخ زن با خوشهٔ گندم', '/images/ornova/gallery/final-renders/47-a3aed3a8.webp', '/images/ornova/gallery/tray-cutouts/47-a3aed3a8.webp', 'shahrivar'),
    ('ornova-gallery-48', 'دستبند دلو · بهمن', 'bracelets', 'دستبند', 'دلو؛ کوزه و جریان آب', '/images/ornova/gallery/final-renders/48-13dee177.webp', '/images/ornova/gallery/tray-cutouts/48-13dee177.webp', 'bahman'),
    ('ornova-gallery-49', 'دستبند اسد · مرداد', 'bracelets', 'دستبند', 'اسد؛ سر شیر', '/images/ornova/gallery/final-renders/49-03fc240a.webp', '/images/ornova/gallery/tray-cutouts/49-03fc240a.webp', 'mordad'),
    ('ornova-gallery-50', 'دستبند قوس · آذر', 'bracelets', 'دستبند', 'قوس؛ کمان‌دار', '/images/ornova/gallery/final-renders/50-040f8e31.webp', '/images/ornova/gallery/tray-cutouts/50-040f8e31.webp', 'azar'),
    ('ornova-gallery-51', 'دستبند عقرب · آبان', 'bracelets', 'دستبند', 'عقرب؛ عقرب با دم برگشته', '/images/ornova/gallery/final-renders/51-21fbc57f.webp', '/images/ornova/gallery/tray-cutouts/51-21fbc57f.webp', 'aban'),
    ('ornova-gallery-52', 'دستبند میزان · مهر', 'bracelets', 'دستبند', 'میزان؛ ترازوی دوکفه‌ای', '/images/ornova/gallery/final-renders/52-98576685.webp', '/images/ornova/gallery/tray-cutouts/52-98576685.webp', 'mehr'),
    ('ornova-gallery-53', 'دستبند جدی · دی', 'bracelets', 'دستبند', 'جدی؛ بز دریایی با دم ماهی', '/images/ornova/gallery/final-renders/53-9c6e04f5.webp', '/images/ornova/gallery/tray-cutouts/53-9c6e04f5.webp', 'dey')
)
insert into public.catalog_products (
  slug, name, category_id, category_label, description, image_path, stand_image_path,
  birth_month_id, gallery, status
)
select matched.slug, matched.name, matched.category_id, matched.category_label, matched.description,
       matched.photo, matched.tray, matched.birth_month_id,
       jsonb_build_array(jsonb_build_object('src', matched.photo, 'alt', matched.name)), 'review'
from matched
where not exists (
  select 1
  from public.catalog_products as existing
  where (existing.category_id = matched.category_id and existing.birth_month_id = matched.birth_month_id)
     or existing.image_path = matched.photo
     or existing.stand_image_path = matched.tray
     or existing.gallery @> jsonb_build_array(jsonb_build_object('src', matched.photo))
)
on conflict (slug) do nothing;
