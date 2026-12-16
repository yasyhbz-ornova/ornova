import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GalleryFolio } from "@/components/ornova/GalleryFolio";
import styles from "@/components/ornova/GalleryFolio.module.css";
import { createPageMetadata } from "@/lib/seo/page-metadata";
import { getSiteOrigin } from "@/lib/seo/gallery-search";
import { findReadingPage, readingPages } from "@/lib/seo/reading-content";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() { return readingPages.map(({ slug }) => ({ slug })); }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const entry = findReadingPage((await params).slug);
  if (!entry) return {};
  const image = entry.article?.image;
  const metadata = createPageMetadata({
    title: entry.title + " | اُرنوا",
    description: entry.description,
    canonical: "/read/" + entry.slug,
    image: image && { url: image.url, alt: image.alt },
  });
  if (!entry.article) return metadata;
  return {
    ...metadata,
    openGraph: {
      ...metadata.openGraph,
      type: "article",
      publishedTime: entry.article.published,
      modifiedTime: entry.article.modified,
    },
  };
}

export default async function ReadingPage({ params }: Props) {
  const entry = findReadingPage((await params).slug);
  if (!entry) notFound();
  const article = entry.article;
  const image = article?.image;
  const origin = getSiteOrigin();
  const canonical = `${origin}/read/${entry.slug}`;
  const breadcrumbs = {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "گالری اُرنوا", item: origin + "/" },
      { "@type": "ListItem", position: 2, name: "راهنما و مقاله‌ها", item: origin + "/read" },
      { "@type": "ListItem", position: 3, name: entry.title, item: canonical },
    ],
  };
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      breadcrumbs,
      ...(article ? [{
        "@type": "Article",
        headline: entry.title,
        description: entry.description,
        inLanguage: "fa",
        mainEntityOfPage: canonical,
        datePublished: article.published,
        dateModified: article.modified,
        ...(image ? { image: new URL(image.url, origin).href } : {}),
        author: { "@type": "Organization", name: "Ornova by Yas", url: origin },
      }] : []),
    ],
  };

  return <GalleryFolio title={entry.title} summary={entry.intro} back={{ href: "/read", label: "فهرست راهنما" }}>
    <article>
      {article && <p className="mb-4 text-xs leading-6 text-graphite/75">
        اُرنوا · <time dateTime={article.modified}>{new Intl.DateTimeFormat("fa-IR", { dateStyle: "long", timeZone: "UTC" }).format(new Date(article.modified))}</time>
      </p>}
      {image && <figure className="mb-5 w-fit max-w-full">
        <Image src={image.url} alt={image.alt} width={image.width} height={image.height} sizes="(max-width: 500px) 85vw, 260px" className="h-auto w-64 max-w-full rounded-sm" />
        <figcaption className="mt-2 text-xs text-graphite/75">{image.alt}</figcaption>
      </figure>}
      <div className={styles.text}>{entry.sections.map(([title, text]) => <section key={title}>
        <h2>{title}</h2><p>{text}</p>
      </section>)}</div>
      {article?.sources && <section className="mt-5">
        <h2 className="text-sm font-semibold">منابع</h2>
        <ul className={styles.links}>{article.sources.map(({ href, label }) => <li key={href}><a href={href}>{label}</a></li>)}</ul>
      </section>}
    </article>
    <nav className={styles.links} aria-label="ادامه در گالری و راهنما">
      <Link href={entry.panel} prefetch={false}>{entry.panelLabel ?? "ادامه در گالری"}</Link>
      {article?.related.map(findReadingPage).filter((page) => page !== undefined).map((page) =>
        <Link key={page.slug} href={"/read/" + page.slug} prefetch={false}>{page.title}</Link>)}
    </nav>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
  </GalleryFolio>;
}
