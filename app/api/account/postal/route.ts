import { NextResponse } from "next/server";
import { z } from "zod";
import { normalizeIranianPostalCode, postalLookupEnabled } from "@/lib/account/postal-lookup";
import { lookupPostalAddress, lookupPostalTracking } from "@/lib/account/postal-provider";
import { normalizePostalCode } from "@/lib/account/postal-tracking";
import { isSameOriginRequest } from "@/lib/auth/authorization";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readQuoteBody } from "@/lib/commerce/quote-request";

const requestSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("address"), postalCode: z.string().max(40) }).strict(),
  z.object({ kind: z.literal("tracking"), inquiryId: z.string().uuid() }).strict(),
]);
const unavailable = "ارتباط با سرویس پست فعلاً برقرار نشد. کمی بعد دوباره تلاش کنید.";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return json({ error: "درخواست معتبر نیست." }, 403);
  try {
    const client = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (authError || !user) return json({ error: "برای استعلام وارد حساب شوید." }, 401);
    const body = await readQuoteBody(request);
    if (body.status) return json({ error: "اطلاعات استعلام معتبر نیست." }, body.status);
    const parsed = requestSchema.safeParse(body.value);
    if (!parsed.success) return json({ error: "اطلاعات استعلام معتبر نیست." }, 400);

    const token = process.env.APIIR_TOKEN?.trim();
    if (!postalLookupEnabled || !token) return json({ error: unavailable }, 503);
    const lookup = parsed.data;
    let code: string | null;
    if (lookup.kind === "address") {
      code = normalizeIranianPostalCode(lookup.postalCode);
      if (!code) return json({ error: "کد پستی باید ۱۰ رقم داشته باشد." }, 400);
    } else {
      const { data: order, error: orderError } = await client.from("inquiries")
        .select("id").eq("id", lookup.inquiryId).eq("user_id", user.id).maybeSingle();
      if (orderError) return json({ error: unavailable }, 503);
      if (!order) return json({ error: "سفارش پیدا نشد." }, 404);
      const { data: tracking, error: trackingError } = await client.from("inquiry_postal_tracking")
        .select("tracking_code").eq("inquiry_id", order.id).maybeSingle();
      if (trackingError) return json({ error: unavailable }, 503);
      code = normalizePostalCode(tracking?.tracking_code);
      if (!code) return json({ error: "کد رهگیری این سفارش هنوز ثبت نشده است." }, 404);
    }

    const { data: allowed, error: limitError } = await client.rpc("reserve_postal_lookup", { p_kind: lookup.kind });
    if (limitError) return json({ error: unavailable }, 503);
    if (allowed !== true) return json({ error: "تعداد استعلام‌ها زیاد است. کمی بعد دوباره تلاش کنید." }, 429);

    if (lookup.kind === "address") {
      const address = await lookupPostalAddress(token, code);
      return address ? json({ address }) : json({ error: "نشانی پیدا نشد. کد پستی را بررسی کنید یا نشانی را بنویسید." }, 404);
    }
    const events = await lookupPostalTracking(token, code);
    return events.length ? json({ events }) : json({ error: "وضعیت این مرسوله هنوز در سامانهٔ پست ثبت نشده است." }, 404);
  } catch {
    return json({ error: unavailable }, 503);
  }
}
