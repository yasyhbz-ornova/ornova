import { catalogMediaLimits, type CatalogProductInput } from "./product-input";
import type { GalleryRender } from "../constants/gallery-renders";
import { resolveCatalogSelection, type CatalogCategoryId } from "../constants/catalog";
import { galleryArchivePhotoSource, galleryTrayCutout } from "../constants/gallery-tray-cutouts";
import { findConflictingBirthMonthPhoto, findGalleryBirthMonth } from "../constants/collections";

type PhotoOwner = Pick<CatalogProductInput, "slug" | "name" | "image_path" | "stand_image_path" | "gallery">;
export const monthPhotoSlots = [
  { categoryId: "bracelets", photoKey: "braceletImage", designKey: "bracelet", label: "دستبند زودیاک" },
  { categoryId: "jewelry-sets", photoKey: "constellationImage", designKey: "constellation", label: "نیم‌ست صورت فلکی" },
  { categoryId: "pendants", photoKey: "flowerImage", designKey: "flowerPendant", label: "آویز گل فیبوناچی" },
] as const;
const monthPhotoTitles: Partial<Record<CatalogCategoryId, string>> = {
  bracelets: "دستبند",
  "jewelry-sets": "صورت فلکی",
  pendants: "فیبوناچی",
};

export function archiveMonthDossier(photo: GalleryRender) {
  const month = findGalleryBirthMonth(photo);
  const slot = monthPhotoSlots.find(({ categoryId }) => categoryId === photo.categoryId);
  if (!month || !slot) return null;
  return { birth_month_id: month.id, description: month[slot.designKey] };
}

export function reviewCatalogPhotos(photos: readonly GalleryRender[], works: readonly PhotoOwner[]) {
  const readyByNumber = new Map(photos.filter((photo) => photo.status === "ready").map((photo) => [photo.number, photo.src]));
  const duplicatePaths = new Map<string, string>();
  for (const photo of photos) {
    const canonical = photo.duplicateOf && readyByNumber.get(photo.duplicateOf);
    if (photo.status === "duplicate" && canonical) duplicatePaths.set(photo.src, canonical);
  }
  const claims = new Map<string, { slug: string; name: string }[]>();
  for (const work of works) {
    const paths = new Set([work.image_path, work.stand_image_path, ...work.gallery.map(({ src }) => src)]);
    for (const path of paths) {
      if (!path) continue;
      const source = galleryArchivePhotoSource(path);
      const canonical = duplicatePaths.get(source) ?? source;
      const owners = claims.get(canonical) ?? [];
      if (!owners.some(({ slug }) => slug === work.slug)) owners.push({ slug: work.slug, name: work.name });
      claims.set(canonical, owners);
    }
  }
  const available: GalleryRender[] = [];
  const assigned: { photo: GalleryRender; owners: { slug: string; name: string }[] }[] = [];
  const excluded: GalleryRender[] = [];
  for (const photo of photos) {
    const owners = claims.get(photo.src);
    if (photo.status !== "ready" || !photo.categoryId) excluded.push(photo);
    else if (owners) assigned.push({ photo, owners });
    else available.push(photo);
  }
  return { available, assigned, excluded };
}

export function appendCatalogPhotoView(form: CatalogProductInput, photo: GalleryRender): CatalogProductInput | null {
  if (photo.status !== "ready" || !form.slug.trim() || photo.categoryId !== form.category_id
    || form.gallery.length >= catalogMediaLimits.gallery || form.gallery.some(({ src }) => galleryArchivePhotoSource(src) === photo.src)) return null;
  return { ...form, gallery: [...form.gallery, { src: photo.src, alt: photo.title }] };
}

/** Copy an exact, matched archive view into a blank photo slot without approving it. */
export function prepareBirthMonthPhoto(form: CatalogProductInput, photo: GalleryRender): CatalogProductInput | null {
  const collectionTitle = photo.categoryId ? monthPhotoTitles[photo.categoryId] : undefined;
  if (!form.birth_month_id || form.status !== "review" || form.image_path || form.stand_image_path || form.gallery.length
    || !collectionTitle || !photo.title.includes(collectionTitle) || photo.needsCompleteView
    || findConflictingBirthMonthPhoto(form.birth_month_id, form.category_id, [photo.src])) return null;
  const cutout = galleryTrayCutout(photo);
  if (!cutout) return null;
  const attached = appendCatalogPhotoView(form, photo);
  return attached ? { ...attached, image_path: photo.src, stand_image_path: cutout.src, gallery_placement_verified: false } : null;
}

/** Start a review record from the exact supplied photo, without claiming it is sale-ready. */
export function draftCatalogFormFromPhoto(photo: GalleryRender): CatalogProductInput | null {
  if (photo.status !== "ready") return null;
  const category = resolveCatalogSelection(photo.categoryId, null).category;
  if (!category) return null;
  return {
    slug: `ornova-gallery-${photo.number}`,
    revision: 0,
    name: photo.title,
    category_id: category.id,
    category_label: category.label,
    subtype_id: null,
    description: "",
    ...archiveMonthDossier(photo),
    image_path: photo.src,
    stand_image_path: galleryTrayCutout(photo)?.src ?? null,
    gallery: [{ src: photo.src, alt: photo.title }],
    details: [],
    packaging_gallery: [],
    turntable_video_path: null,
    image_fit: "contain",
    gallery_placement_verified: false,
    status: "review",
  };
}
