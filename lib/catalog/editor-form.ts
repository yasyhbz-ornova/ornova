import { galleryRenders } from "../constants/gallery-renders";
import { galleryArchivePhotoSource } from "../constants/gallery-tray-cutouts";
import type { InternalWeightEstimate } from "./gallery-weight-estimates";
import type { CatalogProductInput } from "./product-input";

type CatalogWeightIdentity = Pick<CatalogProductInput, "slug" | "image_path" | "category_id" | "gallery">;
const namedWeightReferences: Readonly<Record<string, { reference: string; source: string }>> = {
  "lajvard-shab-ring": { reference: "L", source: "/images/ornova/lajvard-shab-01.jpg" },
  "silent-vase-pin": { reference: "V", source: "/images/ornova/goldan-khamoosh-01.jpg" },
  "sepid-brooch": { reference: "07", source: "/images/ornova/gallery/final-renders/07-7d31d155.webp" },
};

export function findCatalogWeightEstimate(work: CatalogWeightIdentity, estimates: readonly InternalWeightEstimate[]) {
  if (!work.image_path) return undefined;
  const source = galleryArchivePhotoSource(work.image_path);
  const named = namedWeightReferences[work.slug];
  if (named?.source === source) return estimates.find(({ reference }) => reference === named.reference);

  const archive = galleryRenders.find((photo) => photo.status === "ready" && photo.src === source
    && photo.categoryId === work.category_id && work.slug === `ornova-gallery-${photo.number}`
    && work.gallery.some(({ src }) => galleryArchivePhotoSource(src) === source));
  return archive ? estimates.find(({ reference }) => reference === archive.number) : undefined;
}

/** Keep database-only columns out of the strict catalog write contract. */
export function toCatalogForm(row: CatalogProductInput): CatalogProductInput {
  return {
    slug: row.slug, revision: row.revision, name: row.name, category_id: row.category_id,
    category_label: row.category_label, subtype_id: row.subtype_id, birth_month_id: row.birth_month_id, description: row.description,
    ...(row.display_price_rial !== undefined ? { display_price_rial: row.display_price_rial } : {}),
    image_path: row.image_path, stand_image_path: row.stand_image_path,
    gallery: row.gallery.map((item) => ({ ...item })), details: row.details.map((item) => ({ ...item })),
    packaging_gallery: row.packaging_gallery.map((item) => ({ ...item })),
    turntable_video_path: row.turntable_video_path, image_fit: row.image_fit,
    gallery_placement_verified: row.gallery_placement_verified, status: row.status,
  };
}
