import "server-only";
import { z } from "zod";
import { toLatinDigits } from "@/lib/auth/inputs";
import { postalAddressSchema, postalEventSchema } from "@/lib/account/postal-lookup";

const providerResult = z.object({ success: z.boolean(), data: z.unknown(), code: z.union([z.number(), z.string()]).nullish() });
const providerAddress = z.object({
  province: z.string().nullish(),
  city: z.string().nullish(),
  town: z.string().nullish(),
  address: z.string().nullish(),
});
const providerTracking = z.object({ details: z.array(z.unknown()).max(300) });
const providerEvent = z.object({
  date: z.string().nullish(),
  time: z.string().nullish(),
  event: z.string(),
}).transform(({ date, time, event }) => ({ date: date ?? "", time: time ?? "", event })).pipe(postalEventSchema);

type ProviderRequest = { postalCode: string } | { trackingCode: string };

async function lookup(token: string, request: ProviderRequest, fetcher: typeof fetch = fetch) {
  const endpoint = "postalCode" in request ? "PostalCodeInfo" : "PostalTracking";
  const response = await fetcher(`https://s.api.ir/api/sw1/${endpoint}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(8_000),
    cache: "no-store",
    redirect: "error",
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Postal provider unavailable");
  const result = providerResult.parse(await response.json());
  if (String(result.code) === "404" || (result.success && result.data == null)) return null;
  if (!result.success) throw new Error("Postal provider rejected the lookup");
  return result.data;
}

export async function lookupPostalAddress(token: string, postalCode: string, fetcher?: typeof fetch) {
  const result = await lookup(token, { postalCode }, fetcher);
  if (!result) return null;
  const { province, city, town, address } = providerAddress.parse(result);
  const parsed = postalAddressSchema.safeParse({ province, city: city?.trim() || town, addressLine: address });
  return parsed.success ? parsed.data : null;
}

function eventDateKey(date: string, time: string) {
  const parts = toLatinDigits(date).match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  const clock = toLatinDigits(time).match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!parts) return "";
  const [, year, month, day] = parts;
  const [, hour = "0", minute = "00", second = "00"] = clock ?? [];
  return [year, month, day, hour, minute, second].map((part) => part.padStart(2, "0")).join("");
}

export async function lookupPostalTracking(token: string, trackingCode: string, fetcher?: typeof fetch) {
  const result = await lookup(token, { trackingCode }, fetcher);
  if (!result) return [];
  return providerTracking.parse(result).details
    .map((detail) => providerEvent.safeParse(detail))
    .flatMap((detail) => detail.success ? [detail.data] : [])
    .sort((a, b) => eventDateKey(b.date, b.time).localeCompare(eventDateKey(a.date, a.time)))
    .slice(0, 6);
}
