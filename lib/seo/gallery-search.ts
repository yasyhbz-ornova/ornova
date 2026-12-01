import "server-only";
import { cache } from "react";
import { getPublishedProducts } from "@/lib/catalog/public-products";
import { isPublicGalleryProduct } from "@/lib/catalog/gallery-product-link";
import { catalogCategories } from "@/lib/constants/catalog";
import { galleryCollections } from "@/lib/constants/collections";

const displayedCategories = ["rings", "earrings", "pendants", "bracelets", "brooches-pins", "jewelry-sets"];
export const magazineCategories = catalogCategories.filter(({ id }) => displayedCategories.includes(id));

export const readSearchCatalog = cache(async () => {
  try {
    return await getPublishedProducts(AbortSignal.timeout(4_000));
  } catch {
    console.warn("ORNOVA gallery: public catalog unavailable, showing the archive.");
    return null;
  }
});

export function getSiteOrigin() {
  const url = new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://www.ornova.ir");
  if (url.hostname === "ornova.ir") url.hostname = "www.ornova.ir";
  return url.origin;
}

export function magazineSearchPath(section?: { category: string } | { collection: string }) {
  return "/?" + new URLSearchParams({ galleryPanel: "magazine", ...section });
}

export function publicProductPath(slug: string) {
  return "/?" + new URLSearchParams({ galleryPanel: "product", product: slug });
}

export function gallerySearchPaths(products: Awaited<ReturnType<typeof readSearchCatalog>>) {
  return [
    { path: magazineSearchPath(), priority: 0.9 },
    ...magazineCategories.map(({ id }) => ({ path: magazineSearchPath({ category: id }), priority: 0.8 })),
    ...galleryCollections.map(({ id }) => ({ path: magazineSearchPath({ collection: id }), priority: 0.8 })),
    ...(products ?? []).filter(isPublicGalleryProduct).map(({ slug }) => ({ path: publicProductPath(slug), priority: 0.8 })),
  ];
}
