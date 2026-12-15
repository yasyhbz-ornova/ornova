"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { galleryPhotoComparisons, galleryRenders, isReferenceOnlyGalleryPhoto, type GalleryRender } from "@/lib/constants/gallery-renders";
import { galleryArchivePhotoSource, galleryTrayCutout, galleryWorkInspectionImage } from "@/lib/constants/gallery-tray-cutouts";
import { catalogCategories, normalizeSearch, resolveCatalogSelection } from "@/lib/constants/catalog";
import { catalogImagePath, catalogMediaLimits, type CatalogProductInput } from "@/lib/catalog/product-input";
import { birthMonthCategories, birthMonths, findBirthMonth, findConflictingBirthMonthPhoto } from "@/lib/constants/collections";
import type { InternalWeightEstimate } from "@/lib/catalog/gallery-weight-estimates";
import type { CatalogPriceReview } from "@/lib/catalog/price-review";
import { findCatalogWeightEstimate, toCatalogForm } from "@/lib/catalog/editor-form";
import { isPublicGalleryProduct, isWithheldGalleryPhoto } from "@/lib/catalog/gallery-product-link";
import { prepareTrayImage } from "@/lib/catalog/rotate-tray-image";
import { dossierFields, incompleteDossierFields, isDossierField, readDossierField, updateDossierField } from "@/lib/catalog/dossier-fields";
import { appendCatalogPhotoView, archiveMonthDossier, draftCatalogFormFromPhoto, monthPhotoSlots, prepareBirthMonthPhoto, reviewCatalogPhotos } from "@/lib/catalog/photo-draft";
import type { RoomPlacement } from "@/lib/catalog/room-placement";
import { GalleryTrayDossier } from "@/components/ornova/GalleryTray";
import trayStyles from "@/components/ornova/GalleryShowcaseConcept.module.css";
import { CatalogTrayPreview } from "./CatalogTrayPreview";
import { RoomPlacementEditor } from "./RoomPlacementEditor";
import { formatRialAsToman, parseRialInput } from "@/lib/commerce/quote-money";

type CatalogRow = CatalogProductInput & { room_placement?: RoomPlacement | null; created_at?: string; updated_at?: string };
type Media = CatalogProductInput["gallery"][number];
type Detail = CatalogProductInput["details"][number];
const blank = (): CatalogProductInput => ({ slug: "", revision: 0, name: "", category_id: "rings", category_label: "انگشتر", subtype_id: null, description: "", image_path: null, stand_image_path: null, gallery: [], details: [], packaging_gallery: [], turntable_video_path: null, image_fit: "contain", gallery_placement_verified: false, status: "review" });
const fieldClass = "w-full rounded-md border border-silver bg-ivory px-3 py-2 text-sm text-graphite outline-none focus-visible:border-sapphire focus-visible:ring-2 focus-visible:ring-sapphire/30";
const labelClass = "block text-sm leading-7 text-graphite";
const number = new Intl.NumberFormat("fa-IR");
const weightNumber = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 2, useGrouping: false });
const reviewDate = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeZone: "Asia/Tehran" });
const statuses = { published: "منتشرشده", review: "در بازبینی", archived: "بایگانی" } as const;

function formatReviewAmount(review: CatalogPriceReview) {
  const low = formatRialAsToman(review.low_rial);
  return review.low_rial === review.high_rial ? low : `${low.replace(/ تومان$/, "")} تا ${formatRialAsToman(review.high_rial)}`;
}

function hasVisibleCutout(image: HTMLImageElement): boolean {
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 256 / Math.max(image.naturalWidth, image.naturalHeight));
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) return false;

  try {
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let transparent = false;
    let visible = false;
    for (let index = 3; index < pixels.length; index += 4) {
      transparent ||= pixels[index] === 0;
      visible ||= pixels[index] > 0;
      if (transparent && visible) return true;
    }
  } catch { /* An unreadable preview still needs a replacement image. */ }
  return false;
}

export function CatalogEditor({ weightEstimates, priceReview = [], initialWork, canCalculate = false }: {
  weightEstimates: readonly InternalWeightEstimate[];
  priceReview?: readonly CatalogPriceReview[];
  initialWork?: string;
  canCalculate?: boolean;
}) {
  const [rows, setRows] = useState<CatalogRow[]>([]);
  const [form, setForm] = useState<CatalogProductInput>(blank);
  const [selected, setSelected] = useState("");
  const [photoCategory, setPhotoCategory] = useState("");
  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogStatus, setCatalogStatus] = useState("");
  const [onlyIncompleteDossiers, setOnlyIncompleteDossiers] = useState(false);
  const [trayPreview, setTrayPreview] = useState<{ path: string; transparent: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [catalogReadReady, setCatalogReadReady] = useState(false);
  const [hasBirthMonthField, setHasBirthMonthField] = useState(false);
  const [hasDisplayPriceField, setHasDisplayPriceField] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const operationInProgress = useRef(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/catalog", { cache: "no-store", signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("فهرست آثار بارگذاری نشد.");
      const result = await response.json() as { products: CatalogRow[]; hasBirthMonthField?: boolean; hasDisplayPriceField?: boolean };
      if (!controller.signal.aborted) {
        setRows(result.products ?? []);
        const work = initialWork && result.products?.find(({ slug }) => slug === initialWork);
        if (work) {
          setSelected(work.slug);
          setForm(toCatalogForm(work));
        }
        setHasBirthMonthField(result.hasBirthMonthField === true);
        setHasDisplayPriceField(result.hasDisplayPriceField === true);
        setCatalogReadReady(true);
      }
    }).catch(() => { if (!controller.signal.aborted) setError("فهرست آثار بارگذاری نشد. برای ویرایش، صفحه را دوباره باز کنید."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [initialWork]);
  const category = resolveCatalogSelection(form.category_id, form.subtype_id).category;
  const savedRow = rows.find((item) => item.slug === selected);
  const dossierGaps = useMemo(() => new Map(rows.map((row) => [row.slug, incompleteDossierFields(row.details).length])), [rows]);
  const incompleteRows = rows.filter((row) => row.status !== "archived" && (dossierGaps.get(row.slug) ?? 0) > 0);
  const queryTerms = normalizeSearch(catalogQuery).split(" ").filter(Boolean);
  const visibleRows = (onlyIncompleteDossiers ? incompleteRows : rows).filter((row) => {
    if (catalogStatus && row.status !== catalogStatus) return false;
    const text = normalizeSearch(`${row.name} ${row.slug} ${row.category_label}`);
    return queryTerms.every((term) => text.includes(term));
  });
  const formGaps = incompleteDossierFields(form.details);
  const referenceCover = isReferenceOnlyGalleryPhoto(form.image_path);
  const withheldTray = isWithheldGalleryPhoto(form.stand_image_path);
  const preservingWithheldTray = withheldTray && savedRow && savedRow.stand_image_path === form.stand_image_path && savedRow.status === form.status && savedRow.gallery_placement_verified;
  const trayPath = !withheldTray && form.stand_image_path?.startsWith("/images/ornova/") && !isReferenceOnlyGalleryPhoto(form.stand_image_path) ? form.stand_image_path : null;
  const trayReady = trayPath && trayPath === trayPreview?.path ? trayPreview.transparent : null;
  const previewName = form.name.trim() || "نام اثر";
  const previewMonth = findBirthMonth(form.birth_month_id)?.name;
  const rawDisplayPrice = form.display_price_rial?.trim() ?? "";
  const displayPrice = rawDisplayPrice ? parseRialInput(rawDisplayPrice) : null;
  const missingLabels = dossierFields.filter(({ id }) => formGaps.includes(id)).map(({ label }) => label).join("، ");
  const photoReview = useMemo(() => reviewCatalogPhotos(galleryRenders, rows), [rows]);
  const monthPhotoQueue = useMemo(() => birthMonths.flatMap((month) => monthPhotoSlots.flatMap((slot) => {
    if (month[slot.photoKey]) return [];
    const records = rows.filter((row) => row.birth_month_id === month.id && row.category_id === slot.categoryId);
    const covered = records.some((row) => row.status === "published" && !isReferenceOnlyGalleryPhoto(row.stand_image_path)
      && !findConflictingBirthMonthPhoto(month.id, row.category_id, [row.image_path, row.stand_image_path, ...row.gallery.map(({ src }) => src)])
      && isPublicGalleryProduct({ publicationStatus: row.status, galleryPlacementVerified: row.gallery_placement_verified, standImage: row.stand_image_path ?? undefined }));
    if (covered) return [];
    const slug = `birth-${month.id}-${slot.categoryId}`;
    const existing = records.find((row) => row.status !== "archived") ?? records[0];
    return [{ month, slot, slug, existing }];
  })), [rows]);
  const editorHeading = useRef<HTMLHeadingElement>(null);
  const productName = useRef<HTMLInputElement>(null);
  const birthMonthInput = useRef<HTMLSelectElement>(null);
  const formPhotoPaths = new Set([form.image_path, form.stand_image_path, ...form.gallery.map(({ src }) => src)]);
  const coverSource = form.image_path ? galleryArchivePhotoSource(form.image_path) : null;
  const archiveCover = galleryRenders.find((photo) =>
    photo.categoryId === form.category_id && photo.src === coverSource,
  );
  const archiveMonth = archiveCover && archiveMonthDossier(archiveCover);
  const suggestedMonth = hasBirthMonthField && form.status === "review" && !form.birth_month_id && archiveMonth
    && !findConflictingBirthMonthPhoto(archiveMonth.birth_month_id, form.category_id, [...formPhotoPaths]) ? archiveMonth : null;
  const unlinkedPhotos = photoReview.available.filter(({ src }) => !formPhotoPaths.has(src));
  const filteredPhotos = unlinkedPhotos.filter((photo) => !photoCategory || photo.categoryId === photoCategory);
  const sharedPhotos = photoReview.assigned.filter(({ owners }) => owners.length > 1);
  const ownPhotos = photoReview.assigned.filter(({ owners }) => owners.length === 1 && owners[0].slug === selected).map(({ photo }) => photo);
  const selectablePhotos = [...photoReview.available, ...ownPhotos];
  const monthPhotoChoices = previewMonth && form.status === "review" && !form.image_path && !form.stand_image_path && !form.gallery.length
    ? selectablePhotos.flatMap((photo) => {
      if (photo.categoryId !== form.category_id) return [];
      const draft = prepareBirthMonthPhoto(form, photo);
      return draft ? [{ photo, draft }] : [];
    }) : null;
  const conflictingMonthPhoto = findConflictingBirthMonthPhoto(form.birth_month_id, form.category_id, [...formPhotoPaths]);
  const availableViews = selectablePhotos.filter((photo) =>
    photo.categoryId === form.category_id && !form.gallery.some(({ src }) => src === photo.src)
    && !findConflictingBirthMonthPhoto(form.birth_month_id, form.category_id, [photo.src]),
  );
  const linkedPhotos = galleryRenders.filter((photo) => photo.categoryId === form.category_id && form.gallery.some(({ src }) => src === photo.src));
  const weightEstimate = findCatalogWeightEstimate(form, weightEstimates);
  const formMatchesSaved = savedRow ? JSON.stringify(form) === JSON.stringify(toCatalogForm(savedRow)) : false;
  const hasUnsavedChanges = savedRow ? !formMatchesSaved : JSON.stringify(form) !== JSON.stringify(blank());
  const canLeaveForm = () => !hasUnsavedChanges || window.confirm("تغییرات این شناسنامه ذخیره نشده است. از آن خارج می‌شوید؟");
  const update = <K extends keyof CatalogProductInput>(key: K, value: CatalogProductInput[K]) => setForm((current) => ({ ...current, [key]: value }));
  const select = (slug: string) => {
    if (operationInProgress.current || !canLeaveForm()) return;
    const row = rows.find((item) => item.slug === slug);
    setSelected(slug);
    setForm(row ? toCatalogForm(row) : blank());
    setNotice(""); setError("");
    window.requestAnimationFrame(() => editorHeading.current?.focus());
  };
  const pricedWorks = priceReview.flatMap((review) => {
    const row = rows.find((item) => item.slug === review.product_slug && item.status === "published");
    return row ? [{ review, row }] : [];
  });
  const draftPriceReview = canCalculate && savedRow?.status === "review"
    ? priceReview.find((review) => review.product_slug === savedRow.slug)
    : undefined;
  function openMonthPhoto({ month, slot, slug, existing }: (typeof monthPhotoQueue)[number]) {
    if (existing) {
      select(existing.slug);
      return;
    }
    if (operationInProgress.current || !canLeaveForm()) return;
    const slotCategory = resolveCatalogSelection(slot.categoryId, null).category;
    if (!slotCategory) return;
    let draftSlug = slug;
    let suffix = 2;
    while (rows.some((row) => row.slug === draftSlug)) draftSlug = `${slug}-${suffix++}`;
    setSelected("");
    setForm({
      ...blank(), slug: draftSlug, name: `${slot.label} ${month.name}`, description: month[slot.designKey],
      category_id: slot.categoryId, category_label: slotCategory.label, birth_month_id: month.id,
    });
    setNotice("");
    setError("");
    window.requestAnimationFrame(() => productName.current?.focus());
  }
  const updateMedia = (key: "gallery" | "packaging_gallery", index: number, field: "src" | "alt" | "label", value: string) => {
    setForm((current) => ({ ...current, [key]: current[key].map((item, position) => position === index ? { ...item, [field]: value } : item) }));
  };
  const removeMedia = (key: "gallery" | "packaging_gallery", index: number) => setForm((current) => ({ ...current, [key]: current[key].filter((_, position) => position !== index) }));
  const updateDetail = (index: number, field: keyof Detail, value: string) => update("details", form.details.map((item, position) => position === index ? { ...item, [field]: value } : item));
  const appendView = (photo: GalleryRender) => {
    if (operationInProgress.current || !availableViews.some(({ src }) => src === photo.src)) return;
    const next = appendCatalogPhotoView(form, photo);
    if (!next) return;
    setForm(next);
    setError("");
    setNotice("عکس به فرم اثر اضافه شد؛ برای ثبت پیوند، تغییرات را ذخیره کنید.");
  };
  const selectTrayPhoto = (photo: GalleryRender) => {
    const cutout = galleryTrayCutout(photo);
    if (operationInProgress.current || !cutout || !linkedPhotos.includes(photo) || !selectablePhotos.includes(photo)) return;
    setForm((current) => ({ ...current, stand_image_path: cutout.src, gallery_placement_verified: false }));
    setError("");
    setNotice("برش آمادهٔ اثر در فرم قرار گرفت. پیش‌نمایش را بررسی و جای‌گذاری را تأیید کنید.");
  };
  const uploadImage = async (file: File | undefined | (() => Promise<File>), target: "image_path" | "stand_image_path" | "gallery" | "packaging_gallery") => {
    if (!file || operationInProgress.current) return;
    if ((target === "gallery" || target === "packaging_gallery") && form[target].length >= catalogMediaLimits[target]) return;
    operationInProgress.current = true;
    setError(""); setNotice(""); setUploading(true);
    try {
      const image = typeof file === "function" ? await file() : file;
      if (image.size > 4 * 1024 * 1024) throw new Error("حجم تصویر باید کمتر از ۴ مگابایت باشد.");
      const data = new FormData(); data.set("file", image);
      if (target === "stand_image_path") data.set("purpose", "tray");
      const response = await fetch("/api/admin/catalog/media", { method: "POST", body: data });
      const result = await response.json() as { path?: string; error?: string };
      if (!response.ok || !result.path) throw new Error(result.error || "بارگذاری تصویر انجام نشد.");
      const path = result.path;
      setForm((current) => target === "image_path" || target === "stand_image_path"
        ? { ...current, [target]: path, gallery_placement_verified: false }
        : { ...current, [target]: [...current[target], { src: path, alt: current.name || "تصویر اثر" }] });
      setNotice("تصویر بارگذاری شد. برای ثبت آن در شناسنامه، اثر را ذخیره کنید.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "بارگذاری تصویر انجام نشد."); }
    finally { operationInProgress.current = false; setUploading(false); }
  };
  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (operationInProgress.current) return;
    if (hasDisplayPriceField && rawDisplayPrice && (!displayPrice || displayPrice === "0")) {
      setError("قیمت عمومی را به‌صورت مبلغ صحیح و مثبتِ ریالی وارد کنید.");
      return;
    }
    if (form.status === "published" && referenceCover) {
      setError("برای انتشار، نمای کامل اثر را به‌عنوان تصویر اصلی انتخاب کنید.");
      return;
    }
    if (form.status !== "archived" && form.gallery_placement_verified && trayReady !== true && !preservingWithheldTray) {
      setError("پیش از ذخیرهٔ جای‌گذاری، یک برش شفاف و خوانا برای سینی انتخاب کنید.");
      return;
    }
    operationInProgress.current = true;
    setError(""); setNotice(""); setSaving(true);
    try {
      const response = await fetch("/api/admin/catalog", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, display_price_rial: hasDisplayPriceField ? displayPrice : undefined, subtype_id: form.subtype_id || null, image_path: form.image_path || null, stand_image_path: form.stand_image_path || null, turntable_video_path: form.turntable_video_path || null }) });
      const body = await response.json() as { product?: CatalogRow; error?: string };
      if (!response.ok || !body.product) throw new Error(body.error || "ذخیرهٔ اثر تأیید نشد.");
      setRows((current) => [body.product!, ...current.filter((item) => item.slug !== body.product!.slug)]);
      setSelected(body.product.slug); setForm(toCatalogForm(body.product));
      setNotice(isWithheldGalleryPhoto(body.product.stand_image_path) ? "شناسنامه ذخیره شد. عکس سینی همچنان کنار گذاشته شده است." : body.product.status === "published" ? "اثر منتشر شد و در کاتالوگ عمومی قرار گرفت." : "تغییرات اثر ذخیره شد.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "ذخیرهٔ اثر تأیید نشد."); }
    finally { operationInProgress.current = false; setSaving(false); }
  };
  const busy = saving || uploading;
  const mediaEditor = (key: "gallery" | "packaging_gallery", title: string) => {
    const limit = catalogMediaLimits[key];
    const full = form[key].length >= limit;
    return <fieldset className="rounded-lg border border-silver p-4">
      <legend className="px-2 text-sm text-graphite">{title}</legend>
      {key === "gallery" && <p className="mb-3 text-xs leading-6 text-graphite/75">عکس‌های تکمیلی مثل نمای پشت یا سه‌رخ، پس از انتشار اثر در نمای بزرگ گالری دیده می‌شوند.</p>}
      {form[key].map((item: Media, index) => <div key={`${key}-${index}`} className="mb-3 grid gap-2 rounded-md bg-ivory-muted p-3 md:grid-cols-[4rem_1fr_1fr_auto]">
        {catalogImagePath.safeParse(item.src).success && <a href={item.src} target="_blank" rel="noopener" className="w-fit self-start rounded-sm focus-visible:outline-2 focus-visible:outline-sapphire">
          <Image src={item.src} alt={item.alt.trim() || `تصویر ${number.format(index + 1)}`} width={64} height={64} unoptimized className="h-16 w-16 rounded-sm border border-silver bg-ivory object-contain" />
        </a>}
        <label className={`${labelClass} md:col-start-2`}>مسیر تصویر<input className={fieldClass} dir="ltr" value={item.src} onChange={(event) => updateMedia(key, index, "src", event.target.value)} placeholder="مسیر کامل فایل تصویر" /></label>
        <label className={labelClass}>توضیح تصویر<input className={fieldClass} value={item.alt} onChange={(event) => updateMedia(key, index, "alt", event.target.value)} /></label>
        <button type="button" onClick={() => removeMedia(key, index)} className="self-end px-3 py-2 text-sm text-sapphire">حذف</button>
        {key === "gallery" && <label className={`${labelClass} md:col-span-2 md:col-start-2`}>عنوان کوتاه در گالری<input className={fieldClass} value={item.label ?? ""} maxLength={120} placeholder="مثلاً نمای پشت" onChange={(event) => updateMedia(key, index, "label", event.target.value)} /></label>}
      </div>)}
      <button type="button" disabled={full} onClick={() => update(key, [...form[key], { src: "", alt: "" }])} className="text-sm text-sapphire underline underline-offset-4 disabled:opacity-50">افزودن تصویر</button>
      <label className={`mr-4 inline-block text-sm text-sapphire underline underline-offset-4 ${full ? "opacity-50" : "cursor-pointer"}`}>بارگذاری تصویر<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy || full} className="sr-only" onChange={(event) => { void uploadImage(event.target.files?.[0], key); event.target.value = ""; }} /></label>
      {full && <p className="mt-2 text-xs leading-6 text-graphite/75">سقف این بخش {number.format(limit)} تصویر است. برای افزودن عکس تازه، یکی از تصاویر را حذف کنید.</p>}
    </fieldset>;
  };
  return <div className="mt-8 grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
    {pricedWorks.length > 0 && <section aria-labelledby="catalog-price-review" className="rounded-xl border border-silver bg-ivory-soft p-5 lg:col-span-2">
      <h2 id="catalog-price-review" className="text-xl text-graphite">قیمت‌های پیشنهادی</h2>
      <p className="mt-2 text-sm leading-7 text-graphite/75">یادداشت خصوصی برای بازبینی. مبالغ بر اساس الگوی استاندارد اُرنوا و پیش از ارسال و مالیات هستند.</p>
      <a href="https://www.tgju.org/profile/silver_925/history" target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-11 items-center text-sm text-sapphire underline underline-offset-4">آرشیو نرخ نقرهٔ ۹۲۵</a>
      <ul className="mt-4 grid gap-3 md:grid-cols-3">
        {pricedWorks.map(({ row, review }) => {
          const grams = weightNumber.format(review.weight_low_mg / 1000);
          const weight = review.weight_low_mg === review.weight_high_mg ? grams : `${grams} تا ${weightNumber.format(review.weight_high_mg / 1000)}`;
          return <li key={row.slug} className="grid min-w-0 content-start gap-2 rounded-md border border-silver bg-ivory p-4">
            <h3 className="text-sm font-semibold text-graphite">{row.name}</h3>
            <p className="text-base font-semibold leading-7 text-sapphire">{formatReviewAmount(review)}</p>
            <p className="text-xs leading-6 text-graphite/80">وزن تخمینی {weight} گرم</p>
            <p className="text-xs leading-6 text-graphite/80">{review.review_note}</p>
            <small className="text-xs leading-6 text-graphite/75">مبنای کنترل هزینه، هر گرم نقرهٔ ۹۲۵ به ارزش {formatRialAsToman(review.silver_rial_per_gram)} در {reviewDate.format(new Date(review.silver_rate_date))}</small>
            <button type="button" disabled={busy || selected === row.slug} onClick={() => select(row.slug)}
              className="min-h-11 w-fit text-sm text-sapphire underline underline-offset-4 disabled:opacity-60">باز کردن شناسنامه</button>
          </li>;
        })}
      </ul>
    </section>}
    <aside className="rounded-xl border border-silver bg-ivory-muted p-4" aria-label="فهرست آثار مدیر">
      {weightEstimates.length > 0 && <details className="mb-4 border-b border-silver pb-3">
        <summary className="cursor-pointer text-sm text-sapphire">بانک داخلی برآورد وزن ({number.format(weightEstimates.length)} اثر)</summary>
        <p className="mt-2 text-xs leading-6 text-graphite/75">فقط وزن تقریبی نقره، بدون سنگ، زنجیر و بند غیرنقره‌ای.</p>
        <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto text-xs text-graphite" aria-label="برآورد وزن آثار">
          {weightEstimates.map(({ reference, name, grams }) => <li key={reference} className="flex items-baseline justify-between gap-2 border-b border-silver py-1.5">
            <span>{name}{/^[0-9]/.test(reference) && <small className="mr-1 text-graphite/65">({number.format(Number(reference))})</small>}</span>
            <span className="shrink-0">{weightNumber.format(grams)} گرم</span>
          </li>)}
        </ul>
      </details>}
      {catalogReadReady && monthPhotoQueue.length > 0 && <details className="mb-4 border-b border-silver pb-3">
        <summary className="cursor-pointer text-sm text-sapphire">عکس‌های ماه تولد در انتظار تکمیل ({number.format(monthPhotoQueue.length)})</summary>
        {!hasBirthMonthField && <p className="mt-2 text-xs leading-6 text-graphite/75">باز کردن پیش‌نویس از این فهرست پس از به‌روزرسانی پایگاه داده فعال می‌شود.</p>}
        <ul className="mt-3 space-y-2" aria-label="جای خالی عکس ماه‌های تولد">
          {monthPhotoQueue.map((item) => <li key={item.slug} className="rounded-md border border-silver bg-ivory p-2 text-xs leading-6">
            <strong className="block font-medium">{item.slot.label} {item.month.name}</strong>
            <p>{item.month[item.slot.designKey]}</p>
            {hasBirthMonthField && <button type="button" disabled={busy} onClick={() => openMonthPhoto(item)} className="min-h-9 text-sapphire underline underline-offset-4 disabled:opacity-50">
              {item.existing ? "باز کردن اثر" : "آماده‌سازی پیش‌نویس"}
            </button>}
          </li>)}
        </ul>
      </details>}
      <button type="button" disabled={busy} onClick={() => select("")} className="mb-4 w-full rounded-md border border-sapphire px-3 py-2 text-sm text-sapphire disabled:opacity-50">اثر تازه</button>
      {rows.length > 0 && <label className="mb-3 flex items-start gap-2 text-xs leading-6 text-graphite">
        <input type="checkbox" className="mt-1" checked={onlyIncompleteDossiers} onChange={(event) => setOnlyIncompleteDossiers(event.target.checked)} />
        فقط شناسنامه‌های در انتظار تکمیل ({number.format(incompleteRows.length)})
      </label>}
      {catalogReadReady && <div className="mb-4 grid gap-2">
        <label className={labelClass}>نام یا کد اثر
          <input type="search" className={fieldClass} value={catalogQuery} onChange={(event) => setCatalogQuery(event.target.value)} />
        </label>
        <label className={labelClass}>وضعیت انتشار
          <select className={fieldClass} value={catalogStatus} onChange={(event) => setCatalogStatus(event.target.value)}>
            <option value="">همهٔ وضعیت‌ها</option>
            {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>}
      {loading ? <p role="status">در حال خواندن کاتالوگ…</p> : visibleRows.length === 0
        ? <p className="text-sm">{rows.length ? "اثری مطابق فیلترها پیدا نشد." : "هنوز اثری ثبت نشده است."}</p>
        : <ul className="space-y-2">{visibleRows.map((row) => {
          const gaps = dossierGaps.get(row.slug) ?? 0;
          return <li key={row.slug}>
            <button type="button" disabled={busy} onClick={() => select(row.slug)} aria-current={selected === row.slug ? "true" : undefined} className="w-full rounded-md border border-silver bg-ivory p-3 text-right text-sm hover:border-sapphire/50 aria-current:border-sapphire disabled:opacity-50">
              <strong className="block font-medium">{row.name}</strong>
              <span className="mt-1 block text-xs text-graphite/65">{statuses[row.status]} · نسخهٔ {number.format(row.revision)}</span>
              {isWithheldGalleryPhoto(row.stand_image_path) && <span className="mt-1 block text-xs text-sapphire">عکس فعلی از سینی کنار گذاشته شده</span>}
              {gaps > 0 && row.status !== "archived" && <span className="mt-1 block text-xs text-sapphire">{number.format(gaps)} فیلد شناسنامه در انتظار تکمیل</span>}
            </button>
          </li>;
        })}</ul>}
      {catalogReadReady && <details className="mt-6 border-t border-silver pt-4">
        <summary className="cursor-pointer text-sm text-graphite">عکس‌های نیازمند تطبیق ({number.format(galleryPhotoComparisons.length)})</summary>
        <p className="mt-2 text-xs leading-6 text-graphite/75">این عکس‌ها تا مشخص‌شدن هویت اثر از گالری کنار گذاشته شده‌اند.</p>
        <ul className="mt-3 space-y-3">
          {galleryPhotoComparisons.map(({ candidate, reference }) => <li key={candidate.number} className="grid grid-cols-2 gap-2 rounded-md border border-silver bg-ivory p-2">
            {[{ photo: candidate, label: "در انتظار تطبیق" }, { photo: reference, label: "نمای تأییدشده" }].map(({ photo, label }) => <figure key={photo.number}>
              <Image src={photo.src} alt={photo.title} width={144} height={180} className="aspect-[4/5] w-full rounded-sm object-contain" />
              <figcaption className="mt-1 text-xs leading-6 text-graphite">
                <span className="block text-sapphire">عکس {number.format(Number(photo.number))} · {label}</span>
                {photo.title}
              </figcaption>
            </figure>)}
          </li>)}
        </ul>
      </details>}
      {catalogReadReady && <details className="mt-6 border-t border-silver pt-4">
        <summary className="cursor-pointer text-sm text-graphite">بازبینی عکس‌ها · {new Intl.NumberFormat("fa-IR").format(unlinkedPhotos.length)} در صف</summary>
        <p className="mt-2 text-xs leading-6 text-graphite/70">اگر دو عکس از یک طرح هستند، برای نمای دوم «افزودن به اثر باز» را بزنید. فقط برای طرحی جدا پیش‌نویس تازه بسازید.</p>
        <p className="text-xs leading-6 text-graphite/70">{new Intl.NumberFormat("fa-IR").format(photoReview.assigned.length)} عکس پیوندِ ذخیره‌شده دارد؛ {new Intl.NumberFormat("fa-IR").format(photoReview.excluded.length)} عکس تکراری یا نیازمند بازبینی در صف نیست.</p>
        {sharedPhotos.length > 0 && <div className="my-3 rounded-md border border-silver bg-ivory p-2 text-xs leading-6" role="status">
          <p>این عکس‌ها به بیش از یک اثر وصل شده‌اند:</p>
          <ul>{sharedPhotos.map(({ photo, owners }) => <li key={photo.number}>{photo.title} · {owners.map(({ name }) => name).join("، ")}</li>)}</ul>
        </div>}
        <label className={`${labelClass} mt-3`}>دستهٔ عکس‌ها
          <select className={fieldClass} value={photoCategory} onChange={(event) => setPhotoCategory(event.target.value)}>
            <option value="">همهٔ دسته‌ها</option>
            {catalogCategories.filter(({ id }) => galleryRenders.some(({ categoryId }) => categoryId === id)).map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        {filteredPhotos.length ? <ul className="mt-3 max-h-[32rem] space-y-2 overflow-y-auto">
          {filteredPhotos.map((photo) => <li key={photo.number} className="rounded-md border border-silver bg-ivory px-2 py-3">
            <a href={photo.src} target="_blank" rel="noopener" className="flex items-center gap-2 text-xs text-graphite" aria-label={`دیدن عکس شمارهٔ ${photo.number}، ${photo.title}`}>
              <Image src={photo.src} alt="" width={40} height={48} className="h-12 w-10 shrink-0 object-contain" />
              <span>{new Intl.NumberFormat("fa-IR").format(Number(photo.number))} · {photo.title}</span>
            </a>
            {photo.needsCompleteView && <p className="mt-1 text-xs leading-6 text-graphite/75">نمای کامل برای سینی لازم است.</p>}
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-2 text-xs text-sapphire">
              <button type="button" disabled={busy} onClick={() => {
                if (operationInProgress.current || !canLeaveForm()) return;
                const draft = draftCatalogFormFromPhoto(photo);
                if (!draft) return;
                setSelected(""); setForm({ ...draft, birth_month_id: hasBirthMonthField ? draft.birth_month_id : undefined }); setNotice(""); setError("");
                window.requestAnimationFrame(() => productName.current?.focus());
              }} className="min-h-8 underline underline-offset-4 disabled:opacity-50">پیش‌نویس تازه</button>
              {form.slug && photo.categoryId === form.category_id && <button type="button" disabled={busy || form.gallery.length >= catalogMediaLimits.gallery} onClick={() => appendView(photo)} className="min-h-8 underline underline-offset-4 disabled:opacity-50">افزودن به اثر باز</button>}
            </div>
          </li>)}
        </ul> : <p className="mt-3 text-xs leading-6 text-graphite/70">در این دسته عکسی برای پیوند باقی نمانده است.</p>}
      </details>}
    </aside>
    <form onSubmit={save} aria-busy={busy} className="space-y-5 rounded-xl border border-silver bg-ivory p-5 md:p-7">
      <fieldset disabled={busy} className="min-w-0 space-y-5 border-0 p-0">
      <h2 ref={editorHeading} tabIndex={-1} className="text-xl text-graphite">{selected ? "ویرایش اثر" : "ثبت اثر تازه"}</h2>
      {hasDisplayPriceField && <fieldset className="rounded-lg border border-silver p-4">
        <legend className="px-2 text-sm text-graphite">قیمت روی سایت</legend>
        {draftPriceReview && <section aria-label="برآورد خصوصی قیمت" className="mb-4 grid gap-1 rounded-md bg-ivory-muted px-3 py-2">
          <h3 className="text-sm font-semibold text-graphite">برآورد خصوصی قیمت</h3>
          <p className="text-sm font-semibold text-sapphire">{formatReviewAmount(draftPriceReview)}</p>
          <p className="text-xs leading-6 text-graphite/80">{draftPriceReview.review_note}</p>
          <p className="text-xs leading-6 text-graphite/75">نرخ نقرهٔ مبنا در {reviewDate.format(new Date(draftPriceReview.silver_rate_date))}</p>
        </section>}
        <label className={labelClass}>قیمت عمومی به ریال<input dir="ltr" inputMode="numeric" maxLength={26} className={fieldClass} value={form.display_price_rial ?? ""} onChange={(event) => update("display_price_rial", event.target.value)} /></label>
        <p className="mt-2 text-xs leading-6 text-graphite/75">{displayPrice && displayPrice !== "0" ? `نمایش در گالری: ${formatRialAsToman(displayPrice)}` : "قیمت تأییدشدهٔ اثر را وارد کنید. اگر کادر خالی باشد، روی کارت «استعلامی» می‌آید."}</p>
        {canCalculate && !busy && savedRow && savedRow.status !== "archived" && <Link
          href={`/admin/pricing?work=${encodeURIComponent(savedRow.slug)}`}
          prefetch={false}
          onNavigate={(event) => { if (!canLeaveForm()) event.preventDefault(); }}
          className="mt-2 inline-flex min-h-11 items-center text-sm text-sapphire underline underline-offset-4"
        >محاسبهٔ قیمت همین اثر</Link>}
      </fieldset>}
      <div className="grid gap-4 md:grid-cols-2">
        <label className={labelClass}>نام اثر<input ref={productName} required maxLength={120} className={fieldClass} value={form.name} onChange={(event) => update("name", event.target.value)} /></label>
        <label className={labelClass}>شناسهٔ پایدار انگلیسی<input required disabled={form.revision > 0} pattern="[a-z0-9][a-z0-9-]{1,118}[a-z0-9]" className={fieldClass} dir="ltr" value={form.slug} onChange={(event) => update("slug", event.target.value)} /></label>
        <label className={labelClass}>دسته<select className={fieldClass} value={form.category_id} onChange={(event) => { const found = catalogCategories.find((item) => item.id === event.target.value); if (found) setForm((current) => ({ ...current, category_id: found.id, category_label: found.label, subtype_id: null, birth_month_id: hasBirthMonthField ? null : undefined })); }}>{catalogCategories.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <label className={labelClass}>زیرگروه<select className={fieldClass} value={form.subtype_id ?? ""} onChange={(event) => update("subtype_id", event.target.value || null)}><option value="">بدون زیرگروه</option>{category?.types.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        {hasBirthMonthField && category && birthMonthCategories.includes(category.id) && <label className={labelClass}>ماه تولد در دفتر مجموعه
          <select ref={birthMonthInput} className={fieldClass} value={form.birth_month_id ?? ""} onChange={(event) => update("birth_month_id", event.target.value || null)}>
            <option value="">بدون پیوند به ماه</option>
            {birthMonths.map((month) => <option key={month.id} value={month.id}>{month.name}</option>)}
          </select>
        </label>}
        {suggestedMonth && <button type="button" className="min-h-11 w-fit self-end text-sm text-sapphire underline underline-offset-4" onClick={() => {
          setForm((current) => ({
            ...current,
            birth_month_id: suggestedMonth.birth_month_id,
            description: current.description.trim() ? current.description : suggestedMonth.description,
          }));
          birthMonthInput.current?.focus();
        }}>انتخاب {findBirthMonth(suggestedMonth.birth_month_id)?.name} از روی عکس آرشیو</button>}
      </div>
      <label className={labelClass}>توضیح تأییدشده<textarea required rows={3} maxLength={2000} className={fieldClass} value={form.description} onChange={(event) => update("description", event.target.value)} /></label>
      {conflictingMonthPhoto && <p role="status" className="rounded-md border border-silver px-3 py-2 text-sm leading-7 text-sapphire">عکس «{conflictingMonthPhoto.title}» با ماه یا دستهٔ این شناسنامه هم‌خوانی ندارد. برای انتشار، عکس منطبق را انتخاب کنید.</p>}
      {catalogReadReady && monthPhotoChoices && <details className="rounded-lg border border-silver bg-ivory-muted p-3">
        <summary className="min-h-11 cursor-pointer py-2 text-sm text-sapphire">مقایسهٔ عکس‌های هم‌دسته برای {previewMonth}</summary>
        {monthPhotoChoices.length ? <>
          <p className="mb-3 text-xs leading-6 text-graphite/75">شکل و نگین را با توضیح اثر تطبیق دهید. انتخاب عکس، تصویر اصلی و برش سینی را در فرم آماده می‌کند.</p>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="عکس‌های آرشیو برای مقایسه">
            {monthPhotoChoices.map(({ photo, draft }) => <li key={photo.number} className="grid gap-2 rounded-md border border-silver bg-ivory p-2 text-sm">
              <a href={galleryWorkInspectionImage(photo.src)} target="_blank" rel="noopener" className="grid gap-2 rounded-sm focus-visible:outline focus-visible:outline-sapphire">
                <Image src={galleryWorkInspectionImage(photo.src)} alt="" width={240} height={180} className="h-32 w-full object-contain" />
                <span>{photo.title} · عکس {number.format(Number(photo.number))}</span>
              </a>
              <button type="button" disabled={busy} onClick={() => {
                setForm(draft);
                setError("");
                setNotice("تصویر اصلی و برش سینی در پیش‌نویس قرار گرفت. جانمایی را بررسی و شناسنامه را ذخیره کنید.");
              }} className="min-h-11 w-fit text-sm text-sapphire underline underline-offset-4">آماده‌سازی با این عکس</button>
            </li>)}
          </ul>
        </> : <p className="text-sm leading-7 text-graphite/75">در آرشیو این دسته عکسی برای مقایسه نمانده است. تصویر کامل اثر را بارگذاری کنید.</p>}
      </details>}
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className={labelClass}>تصویر اصلی<input className={fieldClass} dir="ltr" value={form.image_path ?? ""} onChange={(event) => update("image_path", event.target.value || null)} placeholder="مسیر کامل فایل تصویر" /></label>
          <label className="mt-2 inline-block cursor-pointer text-sm text-sapphire underline underline-offset-4">بارگذاری تصویر اصلی<input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading || saving} className="sr-only" onChange={(event) => { void uploadImage(event.target.files?.[0], "image_path"); event.target.value = ""; }} /></label>
          {referenceCover && <p className="mt-2 text-xs leading-6 text-sapphire">این عکس برای تطبیق اثر است. برای انتشار، نمای کامل را جایگزین کنید.</p>}
          {trayReady && trayPath && (!form.image_path || referenceCover) && <button type="button" onClick={() => update("image_path", trayPath)} className="mt-2 block min-h-9 text-sm text-sapphire underline underline-offset-4">استفاده از برش سینی برای تصویر اصلی</button>}
        </div>
        <div>
          <label className={labelClass}>تصویر اثر روی سینی<input className={fieldClass} dir="ltr" value={form.stand_image_path ?? ""} disabled={busy} onChange={(event) => { update("stand_image_path", event.target.value || null); update("gallery_placement_verified", false); }} placeholder="مسیر کامل فایل تصویر" /></label>
          <label className="mt-2 inline-block cursor-pointer text-sm text-sapphire underline underline-offset-4">بارگذاری برش سینی<input type="file" accept="image/png,image/webp" disabled={uploading || saving} className="sr-only" onChange={(event) => { void uploadImage(event.target.files?.[0], "stand_image_path"); event.target.value = ""; }} /></label>
        </div>
      </div>
      {form.stand_image_path && <p id="tray-file-review" role="status" className="text-xs leading-6 text-graphite/75">
        {withheldTray ? "این عکس از سینی کنار گذاشته شده است. برای نمایش اثر روی سینی، برش تازه‌ای از نمای کامل بارگذاری کنید." : !trayPath || trayReady === false ? "این تصویر برای سینی آماده نیست. یک برش شفاف PNG یا WebP انتخاب کنید." : trayReady ? "شفافیت تصویر بررسی شد. کامل‌بودن قطعه و جای آن را در پیش‌نمایش بررسی کنید." : "در حال بررسی پیش‌نمایش برش سینی…"}
      </p>}
      {!form.stand_image_path && linkedPhotos.some((photo) => photo.needsCompleteView) && <p className="text-sm leading-7 text-sapphire">بخشی از قطعه در عکس مرجع بریده است. برای سینی، برش شفافِ یک نمای کامل را انتخاب کنید.</p>}
      {catalogReadReady && galleryRenders.some((sample) => sample.categoryId === form.category_id) && <fieldset className="rounded-lg border border-silver p-4">
        <legend className="px-2 text-sm text-graphite">پیوند به عکس نهایی ویترین</legend>
        <p className="mb-3 text-xs leading-6 text-graphite/70">عکس اصلیِ همین اثر را به شناسنامه پیوند دهید. اگر برش آماده دارد، می‌توانید همان برش را برای نمایش روی سینی انتخاب کنید.</p>
        <label className={labelClass}>عکس نهایی
          <select className={fieldClass} value="" disabled={!form.slug.trim() || form.gallery.length >= catalogMediaLimits.gallery} onChange={(event) => {
            const sample = availableViews.find((item) => item.src === event.target.value);
            if (sample) appendView(sample);
          }}>
            <option value="">انتخاب عکس از همین دسته</option>
            {availableViews.map((sample) => <option key={sample.number} value={sample.src}>شمارهٔ {new Intl.NumberFormat("fa-IR").format(Number(sample.number))} · {sample.title}</option>)}
          </select>
        </label>
        {linkedPhotos.map((photo) => {
          const cutout = galleryTrayCutout(photo);
          const canUse = cutout && cutout.src !== form.stand_image_path && selectablePhotos.includes(photo);
          return <div key={photo.number} className="mt-3 flex flex-wrap items-center gap-3 rounded-md bg-ivory-muted p-2 text-xs">
            <Image src={photo.src} alt={photo.title} width={44} height={60} className="h-14 w-11 object-contain" />
            <span>عکس شمارهٔ {new Intl.NumberFormat("fa-IR").format(Number(photo.number))} به شناسنامه پیوند دارد.</span>
            {photo.needsCompleteView && <span className="text-sapphire">مرجع تطبیق اثر</span>}
            {canUse && <button type="button" disabled={busy} onClick={() => selectTrayPhoto(photo)} className="min-h-9 text-sapphire underline underline-offset-4 disabled:opacity-50">استفاده روی سینی</button>}
          </div>;
        })}
      </fieldset>}
      {mediaEditor("gallery", "تصاویر شناسنامه")}
      {mediaEditor("packaging_gallery", "تصاویر بسته‌بندی")}
      <fieldset className="rounded-lg border border-silver p-4">
        <legend className="px-2 text-sm">شناسنامهٔ روی میز</legend>
        <p className="mb-3 text-sm leading-7 text-graphite/75">مقدارهای تأییدشده را وارد کنید و وزن و ابعاد را همراه واحد بنویسید.</p>
        {weightEstimate && <p className="mb-3 rounded-md bg-ivory-muted px-3 py-2 text-xs leading-6 text-sapphire">
          برآورد داخلی وزن نقره <strong>{weightNumber.format(weightEstimate.grams)} گرم</strong> · جای ثبت وزن تأییدشده جداست.
        </p>}
        {form.slug && <p className="mb-3 rounded-md bg-ivory-muted px-3 py-2 text-xs leading-6 text-sapphire" role="status">
          {formGaps.length ? `برای تکمیل شناسنامه، ${missingLabels} را بررسی کنید.` : "همهٔ فیلدهای لازم برای این شناسنامه پر شده‌اند."}
        </p>}
        <div className="grid gap-3 md:grid-cols-2">
          {dossierFields.map((field) => <label className={labelClass} key={field.id}>
            {field.label}
            <input
              name={`dossier-${field.id}`}
              className={fieldClass}
              maxLength={240}
              placeholder={field.placeholder}
              value={readDossierField(form.details, field.id)}
              onChange={(event) => {
                const value = event.target.value;
                setForm((current) => ({ ...current, details: updateDossierField(current.details, field.id, value) }));
              }}
            />
          </label>)}
        </div>
        {(form.name.trim() || form.stand_image_path) && <>
          <CatalogTrayPreview
            name={previewName}
            categoryId={form.category_id}
            details={form.details}
            month={previewMonth}
            priceRial={displayPrice ?? undefined}
            path={trayPath}
            imageReady={trayReady === true}
            busy={busy}
            onApplyImage={(image, turns, crop) => uploadImage(() => prepareTrayImage(image, turns, crop), "stand_image_path")}
            onImageLoad={(image) => { if (trayPath) setTrayPreview({ path: trayPath, transparent: /\.(png|webp)$/.test(trayPath) && hasVisibleCutout(image) }); }}
            onImageError={() => { if (trayPath) setTrayPreview({ path: trayPath, transparent: false }); }}
          />
          <details className={trayStyles.staffDossierText}>
            <summary>متن شناسنامه</summary>
            <GalleryTrayDossier name={previewName} details={form.details} priceRial={displayPrice === "0" ? undefined : displayPrice ?? undefined} month={previewMonth} heading="h2" />
          </details>
        </>}
        <details className="mt-4 border-t border-silver pt-3">
          <summary className="cursor-pointer text-sm text-graphite">سایر مشخصات کاتالوگ</summary>
          {form.details.map((item, index) => (!isDossierField(item.label) || !item.value.trim()) && <div key={index} className="my-2 grid gap-2 md:grid-cols-[1fr_2fr_auto]">
            <input className={fieldClass} aria-label={`عنوان مشخصهٔ ${index + 1}`} value={item.label} onChange={(event) => updateDetail(index, "label", event.target.value)} />
            <input className={fieldClass} aria-label={`مقدار مشخصهٔ ${index + 1}`} value={item.value} onChange={(event) => updateDetail(index, "value", event.target.value)} />
            <button type="button" onClick={() => update("details", form.details.filter((_, position) => position !== index))} className="text-sm text-sapphire">حذف</button>
          </div>)}
          <button type="button" disabled={form.details.length >= 20} onClick={() => update("details", [...form.details, { label: "", value: "" }])} className="mt-2 text-sm text-sapphire underline underline-offset-4 disabled:opacity-50">افزودن مشخصه</button>
        </details>
      </fieldset>
      <label className={labelClass}>ویدیوی چرخش، در صورت آماده‌بودن<input className={fieldClass} dir="ltr" value={form.turntable_video_path ?? ""} onChange={(event) => update("turntable_video_path", event.target.value || null)} placeholder="مسیر کامل فایل ویدیو" /></label>
      <label className="flex items-start gap-3 text-sm leading-7"><input type="checkbox" checked={!withheldTray && form.gallery_placement_verified} disabled={busy || withheldTray || (!form.gallery_placement_verified && trayReady !== true)} aria-describedby={form.stand_image_path ? "tray-file-review" : undefined} onChange={(event) => update("gallery_placement_verified", event.target.checked)} className="mt-2" />جای‌گذاری اثر روی سینی و نسبت تصویر بررسی شده است.</label>
      <label className={labelClass}>وضعیت<select className={fieldClass} value={form.status} onChange={(event) => update("status", event.target.value as CatalogProductInput["status"])}><option value="review">در بازبینی</option><option value="published">انتشار عمومی</option><option value="archived">بایگانی</option></select></label>
      </fieldset>
      <p className="text-xs leading-6 text-graphite/65">فایل‌های PNG، JPEG و WebP تا ۴ مگابایت پذیرفته می‌شوند. برای نمایش مستقیم اثر روی سینی، برش شفاف PNG یا WebP را انتخاب و جای‌گذاری را بازبینی کنید.</p>
      {uploading && <p role="status" className="text-sm text-graphite">در حال بارگذاری تصویر…</p>}
      {error && <p role="alert" className="text-sm text-sapphire">{error}</p>}{notice && <p role="status" className="text-sm text-graphite">{notice}</p>}
      <button type="submit" disabled={saving || loading || uploading} className="rounded-md bg-sapphire px-5 py-3 text-sm text-ivory disabled:opacity-50">{saving ? "در حال ذخیره…" : "ذخیرهٔ اثر"}</button>
    </form>
    {savedRow && <div className="lg:col-start-2"><RoomPlacementEditor key={`${savedRow.slug}:${savedRow.revision}`} product={savedRow} disabled={busy || !formMatchesSaved} onSaved={(row) => {
      setRows((current) => [row, ...current.filter((item) => item.slug !== row.slug)]);
      setForm(toCatalogForm(row));
      setNotice(row.room_placement ? (row.status === "published" ? "عکس تأییدشده به چرخش ویترین اضافه شد." : "جای‌گذاری ثبت شد؛ عکس پس از انتشار اثر در ویترین دیده می‌شود.") : "عکس از چرخش ویترین برداشته شد.");
    }} /></div>}
  </div>;
}
