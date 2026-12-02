import { z } from "zod";
import { NextResponse } from "next/server";
import { isOrnovaStaff, isSameOriginRequest } from "@/lib/auth/authorization";
import { readQuoteBody } from "@/lib/commerce/quote-request";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const code = z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9_-]{2,31}$/);
const uuid = z.string().uuid();
const payload = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("save"), code, percent: z.number().int().min(1).max(99), active: z.boolean() }).strict(),
  z.object({ operation: z.literal("assign"), code, inquiryId: uuid }).strict(),
]);
const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET(request: Request) {
  try {
    const client = await createSupabaseServerClient();
    const { data: { user }, error: sessionError } = await client.auth.getUser();
    if (sessionError || !user) return json({}, 401);
    const inquiry = new URL(request.url).searchParams.get("inquiry");
    if (!inquiry) {
      if (!isOrnovaStaff(user)) return json({}, 403);
      const { data, error } = await client.from("discount_codes").select("code,percent,active").order("code").limit(250);
      return error ? json({}, 503) : json({ codes: data });
    }
    if (!uuid.safeParse(inquiry).success) return json({}, 400);
    const { data, error } = await client.from("inquiry_discounts").select("code").eq("inquiry_id", inquiry).maybeSingle();
    if (error) return json({}, 503);
    if (!data || !isOrnovaStaff(user)) return json({ code: data?.code ?? null });
    const resolved = await client.from("discount_codes").select("percent,active").eq("code", data.code).maybeSingle();
    if (resolved.error) return json({}, 503);
    return json({ code: data.code, percent: resolved.data?.active ? resolved.data.percent : null });
  } catch {
    return json({}, 503);
  }
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return json({}, 403);
  try {
    const client = await createSupabaseServerClient();
    const { data: { user }, error: sessionError } = await client.auth.getUser();
    if (sessionError || !user) return json({}, 401);
    const body = await readQuoteBody(request);
    if (body.status) return json({}, body.status);
    const parsed = payload.safeParse(body.value);
    if (!parsed.success) return json({}, 400);
    const value = parsed.data;
    if (value.operation === "assign") {
      const { data, error } = await client.rpc("request_inquiry_discount", { p_inquiry_id: value.inquiryId, p_code: value.code });
      if (error) return json({}, 503);
      return data === value.code ? json({ code: data }) : json({}, 422);
    }
    if (!isOrnovaStaff(user)) return json({}, 403);
    const { data, error } = await client.from("discount_codes").upsert({
      code: value.code, percent: value.percent, active: value.active,
    }).select("code,percent,active").single();
    return error ? json({}, 503) : json({ code: data });
  } catch {
    return json({}, 503);
  }
}
