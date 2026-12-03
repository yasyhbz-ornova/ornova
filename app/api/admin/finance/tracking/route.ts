import { NextResponse } from "next/server";
import { z } from "zod";
import { normalizePostalCode, isPostalTracking } from "@/lib/account/postal-tracking";
import { isOrnovaStaff, isSameOriginRequest } from "@/lib/auth/authorization";
import { readQuoteBody } from "@/lib/commerce/quote-request";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const requestSchema = z.object({ inquiryId: z.string().uuid(), code: z.string().max(80) }).strict();
const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return json({}, 403);
  try {
    const client = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (authError || !user) return json({}, 401);
    if (!isOrnovaStaff(user)) return json({}, 403);
    const body = await readQuoteBody(request);
    if (body.status) return json({}, body.status);
    const parsed = requestSchema.safeParse(body.value);
    if (!parsed.success) return json({}, 400);
    const code = normalizePostalCode(parsed.data.code);
    if (!code) return json({}, 400);
    const inquiryId = parsed.data.inquiryId.toLowerCase();
    const { data, error } = await client.rpc("save_inquiry_postal_tracking", { p_inquiry_id: inquiryId, p_tracking_code: code });
    if (error) return json({}, error.message === "TRACKING_FORBIDDEN" ? 403 : 503);
    if (!data) return json({}, 404);
    return isPostalTracking(data) && data.inquiry_id === inquiryId && data.tracking_code === code ? json({ tracking: data }) : json({}, 503);
  } catch {
    return json({}, 503);
  }
}
