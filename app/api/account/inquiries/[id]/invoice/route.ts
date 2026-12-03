import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isQuoteDocumentId } from "@/lib/account/quote-document";
import { parseSettledInvoice, renderSettledInvoice } from "@/lib/account/settled-invoice";

const noStore = { "Cache-Control": "private, no-store" };
type Context = { params: Promise<{ id: string }> };

async function readInvoiceArt() {
  const [paper, lettering] = await Promise.all([
    readFile(join(process.cwd(), "public", "images", "ornova", "gallery", "review", "ornova-cotton-paper-192.webp")).catch(() => undefined),
    readFile(join(process.cwd(), "app", "fonts", "NotoNastaliqUrdu-arabic-400.woff2")).catch(() => undefined),
  ]);
  return { paper: paper?.toString("base64"), lettering: lettering?.toString("base64") };
}

async function serveInvoice(request: Request, { params }: Context) {
  const { id } = await params;
  if (!isQuoteDocumentId(id)) return new Response(null, { status: 404, headers: noStore });
  const inquiryId = id.toLowerCase();
  try {
    const client = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (!user || authError) return new Response(null, { status: 401, headers: noStore });
    const { data, error } = await client.rpc("get_settled_order_invoice", { p_inquiry_id: inquiryId });
    if (error) return new Response(null, { status: 503, headers: noStore });
    if (!data) return new Response(null, { status: 404, headers: noStore });
    const invoice = parseSettledInvoice(data, inquiryId);
    if (!invoice) return new Response(null, { status: 503, headers: noStore });
    const download = new URL(request.url).searchParams.get("download") === "1";
    const body = request.method === "HEAD" ? null : renderSettledInvoice(invoice, await readInvoiceArt());
    return new Response(body, { headers: {
      ...noStore,
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="ornova-invoice-${invoice.id}.html"`,
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; frame-ancestors 'none'; base-uri 'none'",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    } });
  } catch {
    return new Response(null, { status: 503, headers: noStore });
  }
}

export const GET = serveInvoice;
export const HEAD = serveInvoice;
