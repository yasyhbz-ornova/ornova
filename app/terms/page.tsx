import Link from "next/link";
import { createPageMetadata } from "@/lib/seo/page-metadata";

export const metadata = createPageMetadata({
  title: "شرایط استفاده و سفارش | Ornova by Yas",
  description: "نحوهٔ ثبت درخواست، تأیید سفارش، پیگیری و ارسال در اُرنوا.",
  canonical: "/terms",
});

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-8 px-5 py-12 leading-8 text-graphite sm:py-16">
      <header className="border-b border-silver pb-6">
        <p className="text-sm text-sapphire">Ornova by Yas</p>
        <h1 className="mt-2 text-3xl font-semibold">شرایط استفاده و سفارش</h1>
      </header>
      <section>
        <h2 className="text-xl font-semibold">ثبت و بررسی درخواست</h2>
        <p className="mt-2">با ثبت درخواست، مشخصات اثر و اطلاعات تماس برای بررسی به اُرنوا می‌رسد و رسید درخواست در دفتر شخصی نمایش داده می‌شود. مبلغ، مشخصات نهایی و زمان آماده‌سازی هر سفارش در پیشنهاد همان سفارش برای بررسی شما ثبت می‌شود.</p>
      </section>
      <section>
        <h2 className="text-xl font-semibold">طراحی اختصاصی و ارسال</h2>
        <p className="mt-2">برای طراحی اختصاصی، ایده و ابعاد یا سایز موردنیاز را در کارگاه ثبت کنید. فقط فایل‌هایی را بارگذاری کنید که اجازهٔ استفاده از آن‌ها را دارید. برای ارسال، نشانی و شمارهٔ تماس را در دفتر شخصی بررسی کنید. کد رهگیری بعد از ثبت توسط اُرنوا در پروندهٔ سفارش نمایش داده می‌شود.</p>
      </section>
      <section>
        <h2 className="text-xl font-semibold">تغییر یا پیگیری سفارش</h2>
        <p className="mt-2">برای تغییر جزئیات، لغو یا پیگیری مشکل سفارش، از پروندهٔ همان درخواست با اُرنوا در ارتباط باشید. وضعیت ساخت یا ارسال برای بررسی تغییرات اهمیت دارد.</p>
      </section>
      <div className="flex flex-wrap gap-5">
        <Link href="/contact" className="inline-flex min-h-11 items-center text-sapphire underline underline-offset-4">ارتباط با اُرنوا</Link>
        <Link href="/privacy" className="inline-flex min-h-11 items-center text-sapphire underline underline-offset-4">حریم خصوصی</Link>
      </div>
    </article>
  );
}
