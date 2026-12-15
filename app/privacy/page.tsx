import Link from "next/link";
import { createPageMetadata } from "@/lib/seo/page-metadata";

export const metadata = createPageMetadata({
  title: "حریم خصوصی | Ornova by Yas",
  description: "نحوهٔ استفاده از اطلاعات حساب، ورود با گوگل، سفارش و ارسال در اُرنوا.",
  canonical: "/privacy",
});

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-8 px-5 py-12 leading-8 text-graphite sm:py-16">
      <header className="border-b border-silver pb-6">
        <p className="text-sm text-sapphire">Ornova by Yas</p>
        <h1 className="mt-2 text-3xl font-semibold">حریم خصوصی</h1>
      </header>
      <section>
        <h2 className="text-xl font-semibold">حساب و ورود با گوگل</h2>
        <p className="mt-2">اُرنوا از ایمیل و اطلاعاتی که در دفتر شخصی وارد می‌کنید برای ورود، نمایش پرونده‌های شما و هماهنگی سفارش استفاده می‌کند. اگر ورود با گوگل را انتخاب کنید، گوگل نام، ایمیل و تصویر نمایه را در اختیار سرویس ورود اُرنوا قرار می‌دهد. اُرنوا از ایمیل برای شناسایی حساب و از نام نمایه برای نمایش نام در دفتر شخصی استفاده می‌کند. Supabase ورود و نشست حساب را مدیریت می‌کند.</p>
      </section>
      <section>
        <h2 className="text-xl font-semibold">سفارش و ارسال</h2>
        <p className="mt-2">نام، شمارهٔ تماس، نشانی، جزئیات سفارش و فایل‌هایی که در کارگاه ثبت می‌کنید برای رسیدگی به درخواست و هماهنگی ساخت و ارسال استفاده می‌شوند. فایل‌های خصوصی از طریق حساب صاحب درخواست و دسترسی کاری تیم اُرنوا قابل مشاهده‌اند. اطلاعات لازم برای تحویل در اختیار سرویس حمل قرار می‌گیرد.</p>
        <p className="mt-2">وقتی گزینهٔ استعلام پستی در حساب فعال باشد، با انتخاب آن فقط کد پستی یا کد رهگیری سفارش برای دریافت نشانی یا وضعیت مرسوله به api.ir ارسال می‌شود. می‌توانید نشانی را دستی وارد کنید و مرسوله را در سایت شرکت ملی پست بررسی کنید.</p>
      </section>
      <section>
        <h2 className="text-xl font-semibold">دسترسی و درخواست حذف</h2>
        <p className="mt-2">اطلاعات تماس و نشانی را در دفتر شخصی ویرایش کنید. برای درخواست حذف اطلاعات یا پرسش دربارهٔ نگهداری و استفاده از آن‌ها از مسیر ارتباط با اُرنوا پیام بدهید. می‌توانید دسترسی ورود گوگل را در تنظیمات حساب گوگل خود مدیریت کنید.</p>
      </section>
      <Link href="/contact" className="inline-flex min-h-11 items-center text-sapphire underline underline-offset-4">ارتباط با اُرنوا</Link>
    </article>
  );
}
