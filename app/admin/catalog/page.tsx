import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminAccessDenied } from "@/components/admin/AdminAccessDenied";
import { CatalogEditor } from "@/components/admin/CatalogEditor";
import { isOrnovaPricingOwner, isOrnovaStaff } from "@/lib/auth/authorization";
import { readInternalWeightEstimates } from "@/lib/catalog/gallery-weight-estimates";
import { readCatalogPriceReview } from "@/lib/catalog/price-review";
import { catalogProductSlug } from "@/lib/catalog/product-input";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "مدیریت آثار | Ornova by Yas", robots: { index: false, follow: false } };

export default async function CatalogAdminPage({ searchParams }: { searchParams?: Promise<{ work?: string | string[] }> }) {
  const client = await createSupabaseServerClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) redirect("/?galleryPanel=account&next=%2Fadmin%2Fcatalog");
  if (!isOrnovaStaff(user)) return <AdminAccessDenied returnTo="/admin/catalog" />;
  const canCalculate = await isOrnovaPricingOwner(client, user);
  const priceReview = canCalculate ? await readCatalogPriceReview(client) : [];
  const work = catalogProductSlug.safeParse((await searchParams)?.work);
  return <main dir="rtl" className="account-space mx-auto max-w-6xl px-5 py-12 md:py-16">
    <p className="ritual-label">میز آثار / Ornova by Yas</p>
    <h1 className="mt-3 text-3xl text-graphite">کاتالوگ گالری</h1>
    <p className="mt-3 max-w-3xl text-sm leading-8 text-graphite/75">هر اثر ابتدا در بازبینی می‌ماند. انتشار آن، رسانهٔ اصلی، تصویر روی استند و تأیید جای‌گذاری را لازم دارد. مشخصات و قیمت تأییدنشده وارد نکنید.</p>
    <nav className="mt-4 flex flex-wrap gap-3" aria-label="مدیریت کاتالوگ">
      <Link href="/admin/artwork-atlas" prefetch={false} className="button-quiet">دفتر فنی آثار</Link>
      <Link href="/admin/discounts" prefetch={false} className="button-quiet">کدهای تخفیف</Link>
    </nav>
    <CatalogEditor key={work.data} initialWork={work.data} canCalculate={canCalculate} weightEstimates={readInternalWeightEstimates()} priceReview={priceReview} />
  </main>;
}
