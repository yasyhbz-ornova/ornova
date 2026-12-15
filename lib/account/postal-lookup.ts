import { z } from "zod";
import { toLatinDigits } from "@/lib/auth/inputs";

export const postalLookupEnabled = process.env.NEXT_PUBLIC_ORNOVA_POSTAL_LOOKUP_ENABLED === "true";

export function normalizeIranianPostalCode(input: string) {
  const code = toLatinDigits(input).replace(/[\s\u200e\u200f-]/g, "");
  return /^\d{10}$/.test(code) ? code : null;
}

export const postalAddressSchema = z.object({
  province: z.string().trim().min(1).max(80),
  city: z.string().trim().min(1).max(80),
  addressLine: z.string().trim().min(1).max(500),
});

export const postalEventSchema = z.object({
  date: z.string().trim().max(20),
  time: z.string().trim().max(12),
  event: z.string().trim().min(1).max(240),
});

export const postalEventsSchema = z.array(postalEventSchema).min(1).max(6);

export type PostalAddress = z.infer<typeof postalAddressSchema>;
export type PostalEvent = z.infer<typeof postalEventSchema>;
