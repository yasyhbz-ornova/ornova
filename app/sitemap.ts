import type { MetadataRoute } from "next";
import { gallerySearchPaths, getSiteOrigin, readSearchCatalog } from "@/lib/seo/gallery-search";

export const revalidate = 900;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteOrigin();
  const entries = gallerySearchPaths(await readSearchCatalog());
  return [
    { url: base + "/", priority: 1 },
    // Next’s sitemap serializer inserts URL strings verbatim.
    ...entries.map(({ path, priority }) => ({ url: base + path.replaceAll("&", "&amp;"), priority })),
  ];
}
