import Link from "next/link";
import { notFound } from "next/navigation";
import { GalleryFolio } from "@/components/ornova/GalleryFolio";
import styles from "@/components/ornova/GalleryFolio.module.css";
import { createPageMetadata } from "@/lib/seo/page-metadata";
import { findReadingPage, readingPages } from "@/lib/seo/reading-content";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() { return readingPages.map(({ slug }) => ({ slug })); }

export async function generateMetadata({ params }: Props) {
  const entry = findReadingPage((await params).slug);
  if (!entry) return {};
  return createPageMetadata({ title: entry.title + " | اُرنوا", description: entry.description, canonical: "/read/" + entry.slug });
}

export default async function ReadingPage({ params }: Props) {
  const entry = findReadingPage((await params).slug);
  if (!entry) notFound();
  return <GalleryFolio title={entry.title} summary={entry.intro} back={{ href: "/read", label: "فهرست راهنما" }}>
    <div className={styles.text}>{entry.sections.map(([title, text]) => <section key={title}>
      <h2>{title}</h2><p>{text}</p>
    </section>)}</div>
    <nav className={styles.links} aria-label="ادامه در گالری"><Link href={entry.panel} prefetch={false}>ادامه در گالری</Link></nav>
  </GalleryFolio>;
}
