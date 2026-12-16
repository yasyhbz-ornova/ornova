import Link from "next/link";
import { GalleryFolio } from "@/components/ornova/GalleryFolio";
import styles from "@/components/ornova/GalleryFolio.module.css";
import { createPageMetadata } from "@/lib/seo/page-metadata";
import { featuredReadingPages, readingPages } from "@/lib/seo/reading-content";

export const metadata = createPageMetadata({ title: "راهنما و مقاله‌های جواهرات نقره | اُرنوا", description: "از انتخاب و اندازه‌گیری انگشتر نقره تا مراقبت از جواهر و ثبت ایدهٔ طراحی اختصاصی در اُرنوا.", canonical: "/read" });

const entries = [...featuredReadingPages, ...readingPages.filter((page) => !page.article)];

export default function ReadingIndex() {
  return <GalleryFolio title="راهنما و مقاله‌ها" summary="راهنمای انتخاب جواهر نقره، اندازه‌گیری انگشتر و مراقبت از آثاری که هر روز می‌پوشی." back={{ href: "/?galleryPanel=magazine", label: "بازگشت به مجلهٔ اُرنوا" }}>
    <ul className={styles.index}>{entries.map((page) => <li key={page.slug}>
      <Link className={styles.entry} href={"/read/" + page.slug} prefetch={false}>
        <div><h2>{page.title}</h2><p>{page.description}</p></div>
      </Link>
    </li>)}</ul>
  </GalleryFolio>;
}
