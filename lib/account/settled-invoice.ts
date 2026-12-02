import { formatRialAsToman } from "@/lib/commerce/quote-money";
import { parseQuoteSnapshot, type QuoteSnapshot } from "@/lib/commerce/quote-snapshot";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const day = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeZone: "Asia/Tehran" });
const number = new Intl.NumberFormat("fa-IR");

type SettledInvoice = {
  id: string;
  settledAt: string;
  customerName: string | null;
  weightMg: string | null;
  quote: QuoteSnapshot;
};

export function parseSettledInvoice(value: unknown, inquiryId: string): SettledInvoice | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (record.inquiry_id !== inquiryId || typeof record.invoice_id !== "string" || !uuid.test(record.invoice_id)
    || typeof record.settled_at !== "string" || !Number.isFinite(Date.parse(record.settled_at))) return null;
  const quote = parseQuoteSnapshot(record.quote);
  if (!quote.success) return null;
  const name = typeof record.customer_name === "string" ? record.customer_name.trim() : "";
  const weight = typeof record.weight_mg === "string" && /^[1-9]\d{0,18}$/.test(record.weight_mg) ? record.weight_mg : null;
  return {
    id: record.invoice_id,
    settledAt: record.settled_at,
    customerName: name && name.length <= 160 ? name : null,
    weightMg: weight,
    quote: quote.value,
  };
}

function escapeText(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]!));
}

function formatWeight(weightMg: string) {
  const grams = BigInt(weightMg);
  const scale = BigInt(1000);
  const fraction = String(grams % scale).padStart(3, "0").replace(/0+$/, "");
  const decimals = fraction ? `٫${[...fraction].map((digit) => number.format(Number(digit))).join("")}` : "";
  return `${number.format(grams / scale)}${decimals} گرم`;
}

export function renderSettledInvoice({ id, settledAt, customerName, weightMg, quote }: SettledInvoice) {
  const rows = quote.lines.map((line) => `<tr><td>${escapeText(line.description)}</td><td>${number.format(line.quantity)}</td><td>${formatRialAsToman(line.amount_rial)}</td></tr>`).join("");
  return `<!doctype html>
<html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>فاکتور تسویهٔ اُرنوا</title><style>
*{box-sizing:border-box}body{margin:0;padding:24px;background:#e8e1d3;color:#36322d;font:16px/1.9 Tahoma,Arial,sans-serif}main{max-width:760px;margin:auto;padding:clamp(18px,5vw,44px);background:#faf4e5;border:1px solid #baad96;border-radius:4px}header{border-bottom:3px double #b6a48b;padding-bottom:12px}h1{font-size:clamp(20px,4vw,27px);margin:0}p{margin:.35em 0}table{width:100%;margin:1.2em 0;border-collapse:collapse;text-align:right;font-size:.92em}th,td{padding:9px 5px;border-bottom:1px solid #cfc0a7;vertical-align:top}td:last-child{white-space:nowrap}tr{break-inside:avoid}dl{margin:0}dl div{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;border-bottom:1px solid #cfc0a7;padding:.25em 0}dd{margin:0}.seal{width:max-content;margin:1.25em 0 0;padding:.3em .85em;border:3px double #314968;border-radius:48%;color:#314968;transform:rotate(-5deg);font-weight:bold}@media print{body{padding:0;background:#fff}main{border:0}}
</style></head><body><main><header><p lang="en" dir="ltr">Ornova by Yas</p><h1>فاکتور تسویهٔ سفارش</h1></header>
<p>شمارهٔ سفارش <bdi>${escapeText(quote.source_order_no)}</bdi></p><p>شمارهٔ فاکتور <bdi>${escapeText(id)}</bdi></p>
<p>تاریخ تسویه <time datetime="${escapeText(settledAt)}">${day.format(new Date(settledAt))}</time></p>
${customerName ? `<p>نام مشتری <bdi>${escapeText(customerName)}</bdi></p>` : ""}
${weightMg ? `<p>وزن مبنای قیمت‌گذاری <bdi>${formatWeight(weightMg)}</bdi></p>` : ""}
<table><thead><tr><th>شرح</th><th>تعداد</th><th>مبلغ ردیف</th></tr></thead><tbody>${rows}</tbody></table>
<dl><div><dt>تخفیف</dt><dd>${formatRialAsToman(quote.discount_rial)}</dd></div><div><dt>مالیات ثبت‌شده</dt><dd>${formatRialAsToman(quote.tax_rial)}</dd></div><div><dt>جمع پرداخت‌شده</dt><dd><strong>${formatRialAsToman(quote.total_rial)}</strong></dd></div><div><dt>مانده</dt><dd>۰ تومان</dd></div></dl>
<p class="seal">اُرنوا · تسویه شد</p></main></body></html>`;
}
