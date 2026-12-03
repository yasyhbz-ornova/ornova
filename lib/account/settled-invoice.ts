import { formatRialAsToman } from "@/lib/commerce/quote-money";
import { parseQuoteSnapshot, type QuoteSnapshot } from "@/lib/commerce/quote-snapshot";
import { ORNOVA_SYMBOL_MARKUP } from "@/lib/constants/ornova-symbol";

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

type InvoiceArt = { paper?: string; lettering?: string };

export function renderSettledInvoice({ id, settledAt, customerName, weightMg, quote }: SettledInvoice, art: InvoiceArt = {}) {
  const rows = quote.lines.map((line) => `<tr><th scope="row">${escapeText(line.description)}</th><td>${number.format(line.quantity)}</td><td>${formatRialAsToman(line.amount_rial)}</td></tr>`).join("");
  const orderNumber = escapeText(quote.source_order_no);
  const settlementDate = day.format(new Date(settledAt));
  const paper = art.paper ? `background-image:linear-gradient(#fff8e9ae,#fffaf0ea),url(data:image/webp;base64,${art.paper});` : "";
  const lettering = art.lettering ? `@font-face{font-family:"Ornova Nastaliq";src:url(data:font/woff2;base64,${art.lettering}) format("woff2");font-display:swap}` : "";
  return `<!doctype html>
<html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>فاکتور تسویهٔ اُرنوا</title><style>
${lettering}
:root { color-scheme: light; --ink:#37352e; --navy:#264760; --rule:#b6a68c; --soft-rule:#d9ccb5; }
* { box-sizing:border-box; }
body { margin:0; padding:clamp(10px,4vw,40px); background:#e9dfcf; color:var(--ink); font:14px/1.9 Tahoma,Arial,sans-serif; }
main { max-width:650px; margin:auto; padding:clamp(14px,5vw,40px); border:1px solid #c7b89d; border-radius:3px; background-color:#f8eedb; ${paper} box-shadow:0 12px 30px #4c3b271f; }
.receipt-header { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:.75rem; border-bottom:3px double var(--rule); padding-bottom:.95rem; }
.identity { display:flex; align-items:center; gap:.55rem; color:var(--navy); }
.ornova-symbol { width:2.55rem; height:2.75rem; flex:none; }
.wordmark { font:600 1.15rem/1.3 Georgia,serif; }
h1 { margin:.6rem 0 1rem; color:var(--navy); font:400 clamp(1.3rem,4vw,1.8rem)/2 "Ornova Nastaliq",Tahoma,serif; }
dl { margin:0; }
dt { color:#625746; font-size:.84em; }
dd { margin:0; min-width:0; overflow-wrap:anywhere; }
.facts { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.65rem 1rem; }
.facts div { border-bottom:1px solid var(--soft-rule); padding-bottom:.4rem; }
table { width:100%; table-layout:fixed; margin:1.5rem 0 1rem; border-collapse:collapse; text-align:right; }
thead th { border-top:1px solid var(--rule); border-bottom:1px solid var(--rule); color:var(--navy); font-size:.88em; }
thead th:nth-child(2) { width:16%; }
thead th:nth-child(3) { width:34%; }
th,td { padding:.55rem .22rem; vertical-align:top; overflow-wrap:anywhere; }
tbody td,tbody th { border-bottom:1px solid var(--soft-rule); }
tbody th { font-weight:400; }
tr { break-inside: avoid; }
th:nth-child(2),td:nth-child(2) { text-align:center; }
th:last-child,td:last-child { text-align:left; font-variant-numeric:tabular-nums; }
.totals div { display:flex; justify-content:space-between; align-items:baseline; gap:.7rem; border-bottom:1px solid var(--soft-rule); padding:.3rem .1rem; }
.totals .paid { margin-top:.4rem; border-top:1px solid var(--rule); padding:.6rem .1rem; color:var(--navy); }
.paid dt { color:inherit; font-weight:700; font-size:1em; }
.paid dd { font-size:1.08em; }
.receipt-footer { display:flex; align-items:end; justify-content:space-between; gap:1rem; flex-wrap:wrap; padding-top:1rem; break-inside:avoid; }
.receipt-id { color:#625746; font-size:.72rem; overflow-wrap:anywhere; }
.stamp { display:flex; align-items:center; gap:.45rem; margin:.4rem 0; padding:.15rem .65rem; border:3px double currentColor; border-radius:50%; color:var(--navy); font-weight:700; transform:rotate(-8deg); }
.stamp .ornova-symbol { width:1.5rem; height:1.7rem; }
@page { size:A5; margin:11mm; }
@media print {
  body { padding:0; background:#fff; font-size:11pt; }
  main { max-width:none; padding:5mm; box-shadow:none; print-color-adjust:exact; }
  .facts,.totals { break-inside:avoid; }
}
</style></head><body>
<main>
  <header class="receipt-header">
    <div class="identity">${ORNOVA_SYMBOL_MARKUP}<span lang="en" dir="ltr" class="wordmark">Ornova by Yas</span></div>
    <dl><div><dt>شمارهٔ سفارش</dt><dd><bdi>${orderNumber}</bdi></dd></div></dl>
  </header>
  <h1>فاکتور تسویهٔ سفارش</h1>
  <dl class="facts">
    ${customerName ? `<div><dt>نام مشتری</dt><dd><bdi>${escapeText(customerName)}</bdi></dd></div>` : ""}
    <div><dt>تاریخ تسویه</dt><dd><time datetime="${escapeText(settledAt)}">${settlementDate}</time></dd></div>
    ${weightMg ? `<div><dt>وزن مبنای قیمت‌گذاری</dt><dd><bdi>${formatWeight(weightMg)}</bdi></dd></div>` : ""}
  </dl>
  <table><thead><tr><th scope="col">شرح اثر</th><th scope="col">تعداد</th><th scope="col">مبلغ ردیف</th></tr></thead><tbody>${rows}</tbody></table>
  <dl class="totals">
    <div><dt>تخفیف</dt><dd>${formatRialAsToman(quote.discount_rial)}</dd></div>
    <div><dt>مالیات ثبت‌شده</dt><dd>${formatRialAsToman(quote.tax_rial)}</dd></div>
    <div class="paid"><dt>جمع پرداخت‌شده</dt><dd><strong>${formatRialAsToman(quote.total_rial)}</strong></dd></div>
    <div><dt>مانده</dt><dd>۰ تومان</dd></div>
  </dl>
  <footer class="receipt-footer">
    <p class="stamp">${ORNOVA_SYMBOL_MARKUP}<span>اُرنوا · تسویه شد</span></p>
    <div class="receipt-id">شناسهٔ فاکتور <bdi>${escapeText(id)}</bdi></div>
  </footer>
</main></body></html>`;
}
