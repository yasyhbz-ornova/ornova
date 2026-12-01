import Link from "next/link";
import type { ReactNode } from "react";
import { OrnovaSymbol } from "./OrnovaBrandMark";
import styles from "./GalleryFolio.module.css";

export function GalleryFolio({ title, back, summary, children }: {
  title: string;
  back: { href: string; label: string };
  summary?: string;
  children: ReactNode;
}) {
  return <section className={styles.stage} aria-labelledby="folio-title" dir="rtl">
    <div className={styles.paper}>
      <div className={styles.toolbar}>
        <Link href={back.href} prefetch={false}><span aria-hidden="true">→</span> {back.label}</Link>
        <OrnovaSymbol className={styles.symbol} />
      </div>
      <header className={styles.heading}>
        <h1 id="folio-title">{title}</h1>
        {summary && <p>{summary}</p>}
      </header>
      {children}
    </div>
  </section>;
}
