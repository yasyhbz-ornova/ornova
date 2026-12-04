import Image, { type ImageProps } from "next/image";
import { useState } from "react";
import { displayDossierField, incompleteDossierFields, type DossierFieldId } from "@/lib/catalog/dossier-fields";
import { formatRialAsToman, isCanonicalRial } from "@/lib/commerce/quote-money";
import { OrnovaSymbol } from "./OrnovaBrandMark";
import styles from "./GalleryShowcaseConcept.module.css";

const desktopTray = "/images/ornova/gallery/review/ornova-velvet-tray-desktop-v1.webp";
const portraitTrayAvifSmall = "/images/ornova/gallery/review/ornova-velvet-tray-mobile-v3-460.avif";
const portraitTrayAvifLarge = "/images/ornova/gallery/review/ornova-velvet-tray-mobile-v3-768.avif";
const portraitTrayWebpSmall = "/images/ornova/gallery/review/ornova-velvet-tray-mobile-v3-460.webp";
const portraitTrayWebpLarge = "/images/ornova/gallery/review/ornova-velvet-tray-mobile-v3-768.webp";
const portraitMedia = "(max-width: 700px) and (orientation: portrait)";

export const galleryAssetOrigin = process.env.NEXT_PUBLIC_ORNOVA_GALLERY_ASSET_ORIGIN ?? "";

export function GalleryPublicImage({ src, alt, onError, unoptimized, ...props }: ImageProps & { src: string }) {
  const [failedSource, setFailedSource] = useState<string>();
  const useAssetOrigin = galleryAssetOrigin && /^\/images\/ornova\/gallery\//.test(src) && failedSource !== src;
  return <Image {...props} alt={alt} src={useAssetOrigin ? galleryAssetOrigin + src : src} unoptimized={unoptimized || Boolean(useAssetOrigin)}
    onError={useAssetOrigin ? () => setFailedSource(src) : onError} />;
}

export function GalleryTrayBackdrop({ layout = "responsive" }: { layout?: "responsive" | "phone" | "desktop" }) {
  const [useLocalAsset, setUseLocalAsset] = useState(false);
  const origin = layout === "responsive" && !useLocalAsset ? galleryAssetOrigin : "";
  const media = layout === "responsive" ? portraitMedia : undefined;
  const sizes = layout === "phone" ? "390px" : "100vw";
  return <picture className={styles.seatedPicture}>
    {layout !== "desktop" && <>
      <source media={media} type="image/avif" srcSet={`${origin}${portraitTrayAvifSmall} 460w, ${origin}${portraitTrayAvifLarge} 768w`} sizes={sizes} />
      <source media={media} srcSet={`${origin}${portraitTrayWebpSmall} 460w, ${origin}${portraitTrayWebpLarge} 768w`} sizes={sizes} />
    </>}
    <Image className={styles.architecture} src={origin + (layout === "phone" ? portraitTrayWebpSmall : desktopTray)} alt="" fill sizes={sizes} unoptimized loading="eager" fetchPriority={layout === "responsive" ? "high" : undefined} onError={origin ? () => setUseLocalAsset(true) : undefined} />
  </picture>;
}

const archiveNumber = new Intl.NumberFormat("fa-IR", { minimumIntegerDigits: 2, useGrouping: false });
const trayFields: readonly { id: DossierFieldId; label: string }[] = [
  { id: "material", label: "جنس" },
  { id: "stone", label: "نوع سنگ" },
  { id: "stoneColor", label: "رنگ سنگ" },
  { id: "weight", label: "وزن" },
  { id: "dimensions", label: "ابعاد" },
];

export function GalleryTrayDossier({ name, details = [], priceRial, month, archive, heading: Heading = "h1", live }: {
  name: string;
  details?: readonly { label: string; value: string }[];
  priceRial?: string;
  month?: string;
  archive?: { number: string; category?: string; month?: string; design?: string };
  heading?: "h1" | "h2";
  live?: "off" | "polite";
}) {
  const pending = archive ? [] : incompleteDossierFields(details);
  const price = !archive && isCanonicalRial(priceRial) && priceRial !== "0" ? formatRialAsToman(priceRial) : null;
  const recorded = archive ? [] : trayFields.flatMap(({ id, label }) => {
    const value = displayDossierField(details, id);
    return value && !pending.includes(id) ? [{ id, label, value }] : [];
  });
  const archiveMetaClass = archive?.design && archive.category && archive.month ? undefined : styles.dossierWideDetail;

  return <article className={styles.dossier} data-archive-card={Boolean(archive) || undefined}
    data-archive-design={Boolean(archive?.design) || undefined}
    data-compact-catalog={!archive && recorded.length + Number(Boolean(month)) + Number(Boolean(price)) <= 2 || undefined}
    tabIndex={0} aria-live={live} aria-label="شناسنامهٔ اثر روی میز">
    <header className={styles.dossierHeader}>
      <span className={styles.dossierIdentity}>
        <OrnovaSymbol className={styles.dossierSymbol} />
        <span>شناسنامهٔ اثر</span>
      </span>
      {archive && <span className={styles.dossierArchiveNumber}>آرشیو {archiveNumber.format(Number(archive.number))}</span>}
    </header>
    <Heading className={styles.workTitle}>{name}</Heading>
    <dl className={styles.workDetails}>
      {price && <div className={styles.dossierWideDetail}><dt>قیمت اثر</dt><dd>{price}</dd></div>}
      {month && <div className={styles.dossierWideDetail}><dt>ماه تولد</dt><dd>{month}</dd></div>}
      {archive
        ? <>
            {archive.category && <div className={archiveMetaClass}><dt>دسته</dt><dd>{archive.category}</dd></div>}
            {archive.month && <div className={archiveMetaClass}><dt>ماه تولد</dt><dd>{archive.month}</dd></div>}
            {archive.design && <div className={styles.dossierWideDetail}><dt>طرح</dt><dd>{archive.design}</dd></div>}
          </>
        : recorded.map(({ id, label, value }) => <div key={id} className={id === "dimensions" ? styles.dossierWideDetail : undefined}>
            <dt>{label}</dt><dd>{value}</dd>
          </div>)}
    </dl>
    {pending.length > 0 && <p className={styles.dossierPending}>مشخصات تکمیلی پس از بررسی</p>}
  </article>;
}
