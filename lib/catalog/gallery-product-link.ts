import { galleryArchivePhotoSource } from "../constants/gallery-tray-cutouts";

type GalleryProduct = {
  slug: string;
  categoryId: string;
  publicationStatus: string;
  galleryPlacementVerified?: boolean;
  image?: string;
  standImage?: string;
  gallery: readonly { src: string }[];
};

type GalleryPhoto = { categoryId: string; src: string; trayImage?: string; productSlug?: string };

const withheldGalleryPhotos = new Set([
  "/images/ornova/gallery/products/goldan-khamoosh-stand-cutout-preview-v1.webp",
  "/images/ornova/gallery/final-renders/01-2ae32afd.webp",
  "/images/ornova/gallery/tray-cutouts/01-2ae32afd.webp",
]);

export function isWithheldGalleryPhoto(path: string | null | undefined) {
  return Boolean(path && withheldGalleryPhotos.has(path));
}

export function isPublicGalleryProduct(product: Pick<GalleryProduct, "publicationStatus" | "galleryPlacementVerified" | "standImage">) {
  return product.publicationStatus === "published" && product.galleryPlacementVerified === true
    && Boolean(product.standImage) && !isWithheldGalleryPhoto(product.standImage);
}

/** Link an archive photo only when one reviewed public product claims its source or derivative. */
export function findGalleryProduct<T extends GalleryProduct>(products: readonly T[], photo: GalleryPhoto): T | null {
  if (isWithheldGalleryPhoto(photo.src) || isWithheldGalleryPhoto(photo.trayImage)) return null;
  const source = galleryArchivePhotoSource(photo.src);
  const traySource = photo.trayImage && galleryArchivePhotoSource(photo.trayImage);
  const matches = products.filter((product) =>
    product.categoryId === photo.categoryId &&
    isPublicGalleryProduct(product) &&
    (photo.productSlug
      ? product.slug === photo.productSlug && product.standImage === photo.src
      : (product.standImage && galleryArchivePhotoSource(product.standImage) === (traySource ?? source))
        || (product.image && galleryArchivePhotoSource(product.image) === source)
        || product.gallery.some((image) => galleryArchivePhotoSource(image.src) === source)),
  );
  return matches.length === 1 ? matches[0] : null;
}
