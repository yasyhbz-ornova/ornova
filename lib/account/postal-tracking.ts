import { toLatinDigits } from "@/lib/auth/inputs";

export type PostalTracking = { inquiry_id: string; tracking_code: string; updated_at: string };

export function normalizePostalCode(input: unknown) {
  if (typeof input !== "string" || input.length > 80) return null;
  const code = toLatinDigits(input).replace(/[\s\u200e\u200f-]/g, "");
  return /^[0-9]{10,40}$/.test(code) ? code : null;
}

export function isPostalTracking(value: unknown): value is PostalTracking {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row.inquiry_id === "string" && typeof row.tracking_code === "string"
    && normalizePostalCode(row.tracking_code) === row.tracking_code
    && typeof row.updated_at === "string" && Number.isFinite(Date.parse(row.updated_at));
}
