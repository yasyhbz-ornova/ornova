import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/seo/gallery-search";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteOrigin();

  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/account", "/admin", "/login", "/request-basket"] },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
