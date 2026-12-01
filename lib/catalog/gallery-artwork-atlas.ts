import "server-only";
import { z } from "zod";

const artworkSchema = z.object({
  reference: z.string().regex(/^(?:0[1-9]|[1-4][0-9]|5[0-3]|L|V)$/),
  title: z.string().trim().min(1).max(120),
  image: z.string().regex(/^\/images\/ornova\/gallery\/(?:final-renders|products)\/[a-z0-9-]+\.webp$/),
  grams: z.number().positive().max(1000).nullable(),
  designerReviewed: z.boolean(),
  dimensions: z.string().trim().max(120),
  form: z.string().trim().max(240),
});

const atlasSchema = z.array(artworkSchema).max(54).refine(
  (works) => new Set(works.map((work) => work.reference)).size === works.length,
);

export function readInternalArtworkAtlas() {
  const atlas = process.env.ORNOVA_INTERNAL_ARTWORK_ATLAS;
  if (!atlas) return [];
  try {
    const result = atlasSchema.safeParse(JSON.parse(atlas));
    return result.success ? result.data : [];
  } catch {
    return [];
  }
}
