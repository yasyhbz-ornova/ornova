import "server-only";
import Image from "next/image";
import { redirect } from "next/navigation";
import { AdminAccessDenied } from "@/components/admin/AdminAccessDenied";
import { GalleryFolio } from "@/components/ornova/GalleryFolio";
import styles from "@/components/ornova/GalleryFolio.module.css";
import { readInternalArtworkAtlas } from "@/lib/catalog/gallery-artwork-atlas";
import { isOrnovaStaff } from "@/lib/auth/authorization";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "دفتر فنی آثار | اُرنوا", robots: { index: false, follow: false } };

const number = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 2 });

export default async function ArtworkAtlas() {
  const client = await createSupabaseServerClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) redirect("/?galleryPanel=account&next=%2Fadmin%2Fartwork-atlas");
  if (!isOrnovaStaff(user)) return <AdminAccessDenied returnTo="/admin/artwork-atlas" />;

  const atlas = readInternalArtworkAtlas();
  return <GalleryFolio title="دفتر فنی آثار" summary={atlas.length ? number.format(atlas.length) + " پرونده برای بررسی داخلی فرم، وزن و ابعاد." : undefined}
    back={{ href: "/admin/catalog", label: "میز آثار" }}>
    {atlas.length === 0 ? <p role="status">پروندهٔ فنی برای این محیط ثبت نشده است.</p> : <ul className={styles.index} aria-label="پرونده‌های فنی">
      {atlas.map((work) => <li key={work.reference} className={styles.privateEntry}>
        <span className={styles.thumbnail}><Image src={work.image} alt="" fill sizes="76px" unoptimized /></span>
        <div>
          <h2>{/^\d+$/.test(work.reference) ? number.format(Number(work.reference)) : work.reference} · {work.title}</h2>
          {typeof work.grams === "number" && <p>وزن تقریبی {number.format(work.grams)} گرم{work.designerReviewed && "، بازبینی‌شده توسط طراح"}</p>}
          {work.dimensions && <p>ابعاد پیشنهادی {work.dimensions} میلی‌متر</p>}
          {work.form && <p>{work.form}</p>}
        </div>
      </li>)}
    </ul>}
  </GalleryFolio>;
}
