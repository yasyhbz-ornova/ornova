import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isQuoteDocumentId } from "@/lib/account/quote-document";
import { parseSettledInvoice, renderSettledInvoice } from "@/lib/account/settled-invoice";

const noStore = { "Cache-Control": "private, no-store" };
type Context = { params: Promise<{ id: string }> };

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
    return new Response(request.method === "HEAD" ? null : renderSettledInvoice(invoice), { headers: {
      ...noStore,
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="ornova-invoice-${invoice.id}.html"`,
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    } });
  } catch {
    return new Response(null, { status: 503, headers: noStore });
  }
}

export const GET = serveInvoice;
export const HEAD = serveInvoice;
