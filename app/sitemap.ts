import type { MetadataRoute } from "next";
import { gallerySearchPaths, getSiteOrigin, readSearchCatalog } from "@/lib/seo/gallery-search";
import { featuredReadingPages } from "@/lib/seo/reading-content";

export const revalidate = 900;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteOrigin();
  const entries = gallerySearchPaths(await readSearchCatalog());
  return [
    { url: base + "/", priority: 1 },
    { url: base + "/read" },
    ...featuredReadingPages.map(({ slug, article }) => ({
      url: base + "/read/" + slug,
      lastModified: article?.modified,
    })),
    // Next’s sitemap serializer inserts URL strings verbatim.
    ...entries.map(({ path, priority }) => ({ url: base + path.replaceAll("&", "&amp;"), priority })),
  ];
}
