import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminAccessDenied } from "@/components/admin/AdminAccessDenied";
import { DiscountManager } from "@/components/admin/DiscountManager";
import { isOrnovaStaff } from "@/lib/auth/authorization";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "کدهای تخفیف | Ornova by Yas", robots: { index: false, follow: false } };

export default async function DiscountsAdminPage() {
  const client = await createSupabaseServerClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) redirect("/?galleryPanel=account&next=%2Fadmin%2Fdiscounts");
  if (!isOrnovaStaff(user)) return <AdminAccessDenied returnTo="/admin/discounts" />;
  return <main dir="rtl" className="account-space mx-auto max-w-5xl space-y-6 px-5 py-12 md:py-16">
    <Link href="/admin/catalog" prefetch={false} className="button-quiet">بازگشت به کاتالوگ</Link>
    <div>
      <h1 className="text-3xl text-graphite">کدهای تخفیف</h1>
      <p className="mt-2 text-sm leading-7 text-graphite/75">کد فعال را به مشتری بدهید تا آن را در دفتر سفارش وارد کند. مبلغ تخفیف هنگام بازبینی پیشنهاد قیمت مشخص می‌شود.</p>
    </div>
    <DiscountManager />
  </main>;
}
