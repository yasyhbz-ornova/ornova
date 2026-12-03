import type { SupabaseClient } from "@supabase/supabase-js";
import { isCanonicalRial } from "@/lib/commerce/quote-money";

export type CatalogPriceReview = {
  product_slug: string;
  low_rial: string;
  high_rial: string;
  weight_low_mg: number;
  weight_high_mg: number;
  silver_rial_per_gram: string;
  silver_rate_date: string;
  review_note: string;
};

function isPriceReview(row: CatalogPriceReview): boolean {
  return typeof row?.product_slug === "string" && isCanonicalRial(row.low_rial) && isCanonicalRial(row.high_rial)
    && isCanonicalRial(row.silver_rial_per_gram) && row.low_rial !== "0" && row.silver_rial_per_gram !== "0"
    && BigInt(row.low_rial) <= BigInt(row.high_rial)
    && Number.isInteger(row.weight_low_mg) && Number.isInteger(row.weight_high_mg)
    && row.weight_low_mg > 0 && row.weight_high_mg >= row.weight_low_mg
    && /^\d{4}-\d{2}-\d{2}$/.test(row.silver_rate_date) && Number.isFinite(Date.parse(row.silver_rate_date))
    && typeof row.review_note === "string" && Boolean(row.review_note.trim());
}

export async function readCatalogPriceReview(client: SupabaseClient): Promise<CatalogPriceReview[]> {
  try {
    const { data, error } = await client.from("catalog_price_reviews")
      .select("product_slug,low_rial,high_rial,weight_low_mg,weight_high_mg,silver_rial_per_gram,silver_rate_date,review_note")
      .order("product_slug");
    return error || !Array.isArray(data) ? [] : data.filter(isPriceReview);
  } catch {
    return [];
  }
}
