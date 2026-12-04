import "server-only";

import { createClient } from "@supabase/supabase-js";
import { revalidateTag, unstable_cache } from "next/cache";
import { getPublishedProducts } from "@/lib/catalog/public-products";

const catalogTag = "ornova-public-catalog";
const catalogUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

export const readCachedPublicCatalog = unstable_cache(
  async () => {
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!catalogUrl || !anonKey) return getPublishedProducts();

    // The shared catalog is read with the public role and never uses visitor cookies.
    const client = createClient(catalogUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    return getPublishedProducts(AbortSignal.timeout(4_000), client);
  },
  // Changed catalog mappings take effect at deployment. Local QA runs have isolated fixtures.
  [catalogTag, catalogUrl ?? "", process.env.VERCEL_DEPLOYMENT_ID ?? String(process.pid)],
  { tags: [catalogTag], revalidate: 60 },
);

export function expirePublicCatalog() {
  revalidateTag(catalogTag, { expire: 0 });
}
