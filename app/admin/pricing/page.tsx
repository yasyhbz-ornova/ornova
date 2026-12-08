import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { PricingCalculator } from "@/components/admin/PricingCalculator";
import { AdminAccessDenied } from "@/components/admin/AdminAccessDenied";
import type { PricingInquiryContext } from "@/components/admin/PricingCalculationRecords";
import { isOrnovaPricingOwner } from "@/lib/auth/authorization";
import { findCatalogWeightEstimate } from "@/lib/catalog/editor-form";
import { readInternalWeightEstimates } from "@/lib/catalog/gallery-weight-estimates";
import { catalogProductSlug } from "@/lib/catalog/product-input";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { pricingConfig } from "@/lib/pricing/client";
import { pricingRecordsConfigured } from "@/lib/pricing/records-store";

export const dynamic = "force-dynamic";
export const metadata = { title: "محاسبهٔ قیمت | Ornova by Yas", robots: { index: false, follow: false } };

export default async function PricingPage({ searchParams }: { searchParams?: Promise<{ inquiry?: string | string[]; work?: string | string[] }> }) {
  const client = await createSupabaseServerClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) redirect("/?galleryPanel=account&next=%2Fadmin%2Fpricing");
  if (!await isOrnovaPricingOwner(client, user)) return <AdminAccessDenied returnTo="/admin" />;
  const query = await searchParams;
  let inquiry: PricingInquiryContext | undefined;
  let work: { slug: string; name: string; estimate?: number } | undefined;
  if (query?.inquiry !== undefined && query.work !== undefined) notFound();
  if (query?.inquiry !== undefined) {
    const parsed = z.string().uuid().safeParse(query.inquiry);
    if (!parsed.success) notFound();
    const id = parsed.data.toLowerCase();
    const { data, error: readError } = await client.from("inquiries").select("id,customer_name,status").eq("id", id).maybeSingle();
    if (readError) throw new Error("خواندن پرونده فعلاً ممکن نیست؛ دوباره تلاش کنید.");
    if (!data) notFound();
    inquiry = { id, label: data.customer_name?.trim() || "پروندهٔ انتخاب‌شده", closed: data.status === "closed" };
  }
  if (query?.work !== undefined) {
    const slug = catalogProductSlug.safeParse(query.work);
    if (!slug.success) notFound();
    const { data, error: readError } = await client.from("catalog_products").select("slug,name,category_id,image_path,gallery,status").eq("slug", slug.data).maybeSingle();
    if (readError) throw new Error("خواندن شناسنامهٔ اثر فعلاً ممکن نیست.");
    if (!data || data.slug !== slug.data || (data.status !== "review" && data.status !== "published")) notFound();
    const estimate = findCatalogWeightEstimate(data, readInternalWeightEstimates());
    work = { slug: data.slug, name: data.name, estimate: estimate?.grams };
  }
  const backHref = work ? `/admin/catalog?work=${encodeURIComponent(work.slug)}` : "/admin";
  return <div className="mx-auto max-w-6xl px-5 py-10 sm:py-14">
    <Link href={backHref} prefetch={false} className="text-sm text-sapphire underline underline-offset-4">{work ? "بازگشت به شناسنامهٔ اثر" : "بازگشت به میز بررسی"}</Link>
    <header className="mt-8 max-w-2xl"><h1 className="text-2xl font-medium text-graphite">{work ? `محاسبهٔ قیمت ${work.name}` : "محاسبهٔ قیمت"}</h1><p className="mt-3 text-sm leading-7 text-graphite">نرخ‌ها و هزینه‌های بررسی‌شده را وارد کنید. نتیجه برای بررسی داخلی شماست.</p></header>
    <PricingCalculator
      key={`${user.id}:${inquiry?.id ?? work?.slug ?? "standalone"}`}
      enabled={pricingConfig() !== null}
      inquiry={inquiry}
      storageEnabled={pricingRecordsConfigured()}
      isCatalogWork={Boolean(work)}
      estimatedSilverGrams={work?.estimate}
    />
  </div>;
}
