"use client";

import { useState } from "react";
import { careNotes, properties, questions } from "@/lib/seo/reading-content";
import styles from "./GalleryGuidePanel.module.css";

export type GuideChapter = "overview" | "faq" | "silver-care" | "silver-properties";
const number = new Intl.NumberFormat("fa-IR");

const chapters: { id: GuideChapter; number: string; title: string }[] = [
  { id: "overview", number: "۰۱", title: "فهرست راهنما" },
  { id: "faq", number: "۰۲", title: "پرسش‌های رایج" },
  { id: "silver-care", number: "۰۳", title: "مراقبت از نقره" },
  { id: "silver-properties", number: "۰۴", title: "ویژگی‌های نقره" },
];

export function GalleryGuidePanel({ initialChapter, onContact, onSizeGuide }: { initialChapter: GuideChapter; onContact(): void; onSizeGuide(): void }) {
  const [chapter, setChapter] = useState<GuideChapter>(initialChapter);
  const selected = chapters.find((item) => item.id === chapter) ?? chapters[0];
  const content = chapter === "silver-care" ? careNotes : chapter === "silver-properties" ? properties : [];

  return <section className={styles.guide} aria-label="دفتر راهنمای گالری اُرنوا">
    <p className={styles.intro}>راهنمای سفارش، انتخاب سایز انگشتر و مراقبت از جواهرات نقره.</p>
    <nav className={styles.index} aria-label="فصل‌های دفتر راهنما">
      {chapters.map((item) => <button key={item.id} type="button" aria-current={chapter === item.id ? "page" : undefined} onClick={() => setChapter(item.id)}>
        <span>{item.number}</span><strong>{item.title}</strong><i aria-hidden="true">↙</i>
      </button>)}
    </nav>

    {chapter === "overview" ? <div className={styles.chapter}>
      <p className={styles.chapterNumber}>{selected.number} <span>·</span> دفتر اُرنوا</p>
      <h2>پیش از انتخاب</h2>
      <p className={styles.chapterIntro}>اگر قصد سفارش انگشتر داری، راهنمای سایز را ببین تا اندازهٔ تقریبی را در درخواست بنویسی.</p>
      <button type="button" className={styles.action} onClick={onSizeGuide}>راهنمای سایز انگشتر <span aria-hidden="true">↖</span></button>
    </div> : chapter === "faq" ? <div className={styles.chapter}>
      <p className={styles.chapterNumber}>{selected.number} <span>·</span> پیش از شروع</p>
      <h2>پرسش‌های رایج</h2>
      <div className={styles.questions}>{questions.map(([question, answer]) => <details key={question}>
        <summary>{question}<span aria-hidden="true">＋</span></summary><p>{answer}</p>
      </details>)}</div>
    </div> : <div className={styles.chapter}>
      <p className={styles.chapterNumber}>{selected.number} <span>·</span> {chapter === "silver-care" ? "در طول همراهی" : "برای شناخت ماده"}</p>
      <h2>{chapter === "silver-care" ? "مراقبت از نقره" : "ویژگی‌های نقره"}</h2>
      <p className={styles.chapterIntro}>{chapter === "silver-care" ? "نگهداری درست به جنس قطعه، سنگ و پوشش آن بستگی دارد. این نکته‌ها برای مراقبت روزمره‌اند." : "پرداخت سطح، وزن و تعادل قطعه روی ظاهر جواهر و حس استفاده از آن اثر دارند."}</p>
      <ol className={styles.notes}>{content.map(([title, text], index) => <li key={title}><span>{number.format(index + 1).padStart(2, "۰")}</span><div><h3>{title}</h3><p>{text}</p></div></li>)}</ol>
    </div>}

    {chapter !== "overview" && <button type="button" className={styles.back} onClick={() => setChapter("overview")}>بازگشت به فهرست راهنما <span aria-hidden="true">←</span></button>}
    {chapter !== "overview" && chapter !== "faq" && <button type="button" className={styles.contact} onClick={onContact}>پرسش دربارهٔ قطعه <span aria-hidden="true">←</span></button>}
    {chapter === "faq" && <button type="button" className={styles.contact} onClick={onContact}>پرسش دیگری دارم <span aria-hidden="true">←</span></button>}
  </section>;
}
