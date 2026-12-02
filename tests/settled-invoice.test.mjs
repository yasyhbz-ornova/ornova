import assert from "node:assert/strict";
import test from "node:test";
import { loadTs } from "./helpers/load-ts.mjs";

const id = "11111111-1111-4111-8111-111111111111";
const invoiceId = "22222222-2222-4222-8222-222222222222";
const invoice = {
  inquiry_id: id, invoice_id: invoiceId, settled_at: "2026-12-01T10:00:00Z",
  customer_name: "یاس & همراه", weight_mg: "6370",
  quote: {
    version: 1, source_quote_no: "Q-TEST", source_order_no: "O-TEST", source_revision: 1,
    issued_at: "2026-11-27T10:00:00Z", valid_until: "2026-12-02T10:00:00Z",
    lines: [{description: "انگشتر & بسته‌بندی", quantity: 1, amount_rial: "9007199254740993"}],
    discount_rial: "0", tax_rial: "0", total_rial: "9007199254740993",
  },
};

function route({ user = { id }, data = invoice, error = null } = {}) {
  return loadTs("app/api/account/inquiries/[id]/invoice/route.ts", {
    "@/lib/supabase/server": { createSupabaseServerClient: async () => ({
      auth: { getUser: async () => ({ data: { user }, error: null }) },
      rpc: async (method, args) => {
        assert.equal(method, "get_settled_order_invoice");
        assert.deepEqual(args, { p_inquiry_id: id });
        return { data, error };
      },
    }) },
  });
}
const req = (method) => new Request(`https://www.ornova.ir/api/account/inquiries/${id}/invoice?download=1`, { method });
const ctx = { params: Promise.resolve({ id }) };

test("the invoice route serves only a verified exact settled document as a private download", async () => {
  const app = route();
  const download = await app.GET(req("GET"), ctx);
  assert.equal(download.status, 200);
  assert.equal(download.headers.get("Cache-Control"), "private, no-store");
  assert.match(download.headers.get("Content-Disposition"), /^attachment;/);
  const html = await download.text();
  assert.match(html, /تسویه شد/);
  assert.match(html, /انگشتر &amp; بسته‌بندی/);
  assert.match(html, /یاس &amp; همراه/);
  assert.match(html, /۶٫۳۷ گرم/);
  assert.match(html, /۹۰۰٬۷۱۹٬۹۲۵٬۴۷۴٬۰۹۹٫۳ تومان/);
  assert.equal(await (await app.HEAD(req("HEAD"), ctx)).text(), "");
});

test("unavailable, unauthenticated and differently identified invoices never return a document", async () => {
  assert.equal((await route({user:null}).GET(req("GET"), ctx)).status,401);
  assert.equal((await route({data:null}).GET(req("GET"), ctx)).status,404);
  assert.equal((await route({error:{code:"PGRST202"}}).GET(req("GET"), ctx)).status,503);
  assert.equal((await route({data:{...invoice,inquiry_id:invoiceId}}).GET(req("GET"), ctx)).status,503);
});
