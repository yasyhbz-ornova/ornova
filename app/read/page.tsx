import Link from "next/link";
import { GalleryFolio } from "@/components/ornova/GalleryFolio";
import styles from "@/components/ornova/GalleryFolio.module.css";
import { createPageMetadata } from "@/lib/seo/page-metadata";
import { readingPages } from "@/lib/seo/reading-content";

export const metadata = createPageMetadata({ title: "دفتر راهنما | اُرنوا", description: "راهنمای نگهداری نقره، اندازهٔ انگشتر و ثبت ایده در گالری اُرنوا.", canonical: "/read" });

export default function ReadingIndex() {
  return <GalleryFolio title="دفتر راهنما" back={{ href: "/?galleryPanel=guide", label: "راهنمای گالری" }}>
    <ul className={styles.index}>{readingPages.map((page) => <li key={page.slug}>
      <Link className={styles.entry} href={"/read/" + page.slug} prefetch={false}>
        <div><h2>{page.title}</h2><p>{page.description}</p></div>
      </Link>
    </li>)}</ul>
    <nav className={styles.links} aria-label="دفترهای اُرنوا"><Link href="/?galleryPanel=magazine" prefetch={false}>مجلهٔ گالری</Link></nav>
  </GalleryFolio>;
}
