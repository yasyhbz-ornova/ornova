import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { galleryOrderHistory, galleryQA, galleryStaffCatalog, galleryStaffSession } from "../tests/browser/gallery-fixture.mjs";

const command = process.argv[2] ?? "start";
if (command !== "build" && command !== "start") throw new Error("Expected build or start");
const monthAssignment = process.env.ORNOVA_QA_MONTH_ASSIGNMENT === "1";
const financePreview = process.env.ORNOVA_QA_FINANCE === "1";
const financeQuote = galleryOrderHistory.quotes[0];
const financeAcceptance = {
  ...financeQuote, accepted_at: "2026-11-25T12:05:00Z", accepted_total_rial: financeQuote.payload.total_rial,
  payload: {
    version: 1, source_quote_no: financeQuote.source_quote_no, source_order_no: financeQuote.source_order_no,
    source_revision: financeQuote.source_revision, ...financeQuote.payload,
  },
};
let postalTracking = null;
const pricedWork = { ...galleryStaffCatalog[0], display_price_rial: "72000000" };
const assignedFlower = {
  ...galleryStaffCatalog[0],
  slug: "test-birth-month-flower",
  name: "آویز آزمایشی مجموعه",
  category_id: "pendants",
  category_label: "آویز گردنبند",
  birth_month_id: "shahrivar",
  image_path: "/images/ornova/gallery/final-renders/08-3f570c5c.webp",
  stand_image_path: "/images/ornova/gallery/tray-cutouts/08-3f570c5c.webp",
  gallery: [{ src: "/images/ornova/gallery/final-renders/08-3f570c5c.webp", alt: "عکس آزمایشی" }],
  details: [{ label: "جنس", value: "نقره" }],
};
const weightAtlas = {
  version: "1.1",
  unit: "g",
  basis: "estimated silver metal weight; excludes stones, chain and non-silver strap",
  publication_status: "internal_only",
  records: [{
    reference: "L", name_fa: "نام آزمایشی بانک خصوصی وزن", estimated_weight_g: 6.37,
    status: "estimated", cad_weight_g: null, actual_weight_g: null, public_price_eligible: false,
  }],
};

const artworkAtlas = [{
  reference: "L", title: "پروندهٔ آزمایشی دفتر فنی", grams: 6.37, designerReviewed: false,
  image: "/images/ornova/gallery/products/lajvard-shab-stand-cutout-preview-v1.webp",
  dimensions: "12 × 20", form: "فرم آزمایشی",
}];

// The test process is isolated from the configured Supabase project and never sends real email.
const fixture = createServer(async (request, response) => {
  const { pathname, searchParams } = new URL(request.url, galleryQA.backend);
  const authorized = request.headers.authorization === `Bearer ${galleryQA.session.access_token}`;
  const staffAuthorized = request.headers.authorization === `Bearer ${galleryStaffSession.access_token}`;
  response.setHeader("Access-Control-Allow-Origin", galleryQA.app);
  response.setHeader("Access-Control-Allow-Headers", request.headers["access-control-request-headers"] ?? "authorization,apikey,content-type");
  response.setHeader("Access-Control-Allow-Methods", "GET,HEAD,OPTIONS,POST");
  function send(status, body) {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(body === undefined ? undefined : JSON.stringify(body));
  }

  if (request.method === "OPTIONS") return send(204);
  if (request.method === "POST" && pathname === "/rest/v1/rpc/is_ornova_pricing_owner") return send(200, staffAuthorized);
  if (financePreview && request.method === "POST" && pathname === "/rest/v1/rpc/save_inquiry_postal_tracking") {
    if (!staffAuthorized) return send(403);
    const body = await new Response(request).json();
    if (body.p_inquiry_id !== financeQuote.inquiry_id || !/^[0-9]{10,40}$/.test(body.p_tracking_code)) return send(400);
    postalTracking = { inquiry_id: body.p_inquiry_id, tracking_code: body.p_tracking_code, updated_at: "2026-12-03T08:30:00Z" };
    return send(200, postalTracking);
  }
  if (financePreview && request.method === "POST" && pathname === "/rest/v1/rpc/get_settled_order_invoice") {
    if (!authorized) return send(401);
    const body = await new Response(request).json();
    const quote = galleryOrderHistory.quotes[0];
    return send(200, body.p_inquiry_id === quote.inquiry_id ? {
      inquiry_id: quote.inquiry_id, invoice_id: quote.id, settled_at: "2026-12-01T10:00:00Z",
      customer_name: "مشتری آزمایشی اُرنوا", weight_mg: "6370",
      quote: financeAcceptance.payload,
    } : null);
  }
  if (request.method === "POST" && (pathname === "/auth/v1/otp" || pathname === "/auth/v1/token")) {
    let data;
    try { data = JSON.parse(await new Response(request).text()); }
    catch { return send(400, { message: "Invalid fixture auth request" }); }
    if (pathname === "/auth/v1/otp" && data.email === galleryQA.user.email && data.create_user === true && data.code_challenge_method === "s256") return send(200, {});
    if (pathname === "/auth/v1/token" && searchParams.get("grant_type") === "pkce" && data.auth_code === galleryQA.authCode && /^[A-Za-z0-9._~-]{43,128}$/.test(data.code_verifier ?? "")) return send(200, galleryQA.session);
    return send(400, { message: "Invalid fixture registration or code" });
  }
  if (request.method !== "GET" && request.method !== "HEAD") return send(405);
  if (pathname === "/rest/v1/catalog_price_reviews" && staffAuthorized) return send(200, [{
    product_slug: "draft-pricing-qa", low_rial: "17200000", high_rial: "17200000",
    weight_low_mg: 6370, weight_high_mg: 6370, silver_rial_per_gram: "4049610",
    silver_rate_date: "2026-12-02", review_note: "نمونهٔ خصوصی برآورد پیش‌نویس",
  }]);
  if (pathname === "/auth/v1/user") {
    if (staffAuthorized) return send(200, galleryStaffSession.user);
    return authorized ? send(200, galleryQA.user) : send(401);
  }
  if (financePreview && (authorized || staffAuthorized)) {
    if (pathname === "/rest/v1/inquiry_postal_tracking") return send(200, postalTracking ? [postalTracking] : []);
    if (pathname === "/rest/v1/customer_inquiry_quotes") return send(200, [financeAcceptance]);
    if (staffAuthorized && pathname === "/rest/v1/staff_inquiry_payments") {
      response.setHeader("Content-Range", "0-0/1");
      return send(200, [{
        id: "c2d5a5a8-d39b-4dd0-9116-a8844923df1a", inquiry_id: financeQuote.inquiry_id, amount_rial: financeQuote.payload.total_rial,
        reference: "QA-TRANSFER", paid_at: "2026-12-01T10:00:00Z", recorded_at: "2026-12-01T10:10:00Z", note: null, reversed_at: null, reversal_reason: null,
      }]);
    }
    if (staffAuthorized && pathname === "/rest/v1/inquiries" && searchParams.get("select") === "customer_name")
      return send(200, { customer_name: "مشتری آزمایشی اُرنوا" });
    if (authorized && pathname === "/rest/v1/inquiries" && searchParams.get("user_id") === `eq.${galleryQA.user.id}`) {
      const id = searchParams.get("id");
      return send(200, galleryOrderHistory.inquiries.filter((inquiry) => !id || id === `eq.${inquiry.id}`));
    }
    if (authorized && pathname === "/rest/v1/inquiry_items") {
      const ids = searchParams.get("inquiry_id");
      return send(200, galleryOrderHistory.items
        .filter((item) => !ids || ids.slice(4, -1).split(",").includes(item.inquiry_id))
        .map((item) => ({ ...item, id: "c774bbd6-0d97-42ec-b8e9-20eb1e61b7b2", product_slug: pricedWork.slug })));
    }
    if (authorized && pathname === "/rest/v1/inquiry_files") return send(200, []);
  }
  if (pathname === "/rest/v1/catalog_products" && staffAuthorized && searchParams.get("select") === "*") {
    if (financePreview) return send(200, [pricedWork]);
    return send(200, monthAssignment ? [{ ...galleryStaffCatalog[0], birth_month_id: null }, assignedFlower] : galleryStaffCatalog);
  }
  if (pathname === "/rest/v1/catalog_products" && staffAuthorized && searchParams.has("slug")) {
    const candidates = monthAssignment ? [...galleryStaffCatalog, assignedFlower] : galleryStaffCatalog;
    return send(200, candidates.filter(({ slug }) => searchParams.get("slug") === `eq.${slug}`));
  }
  if (pathname === "/rest/v1/catalog_products") {
    if (financePreview) return send(200, [pricedWork]);
    if (process.env.ORNOVA_QA_CATALOG_FAULT === "error") return send(500, { code: "QA500", message: "Catalog test error" });
    if (process.env.ORNOVA_QA_CATALOG_FAULT === "stall") {
      const deadline = setTimeout(() => send(504, { code: "QA504", message: "Catalog test delay" }), 15_000);
      response.on("close", () => clearTimeout(deadline));
      return;
    }
    if (monthAssignment) return send(200, [{ ...galleryStaffCatalog[0], birth_month_id: null }, assignedFlower]);
    return send(404, { code: "PGRST205", message: "Use the bundled catalog" });
  }
  if (!authorized) return send(401);
  if (pathname === "/rest/v1/profiles") {
    const profile = {
      display_name: "بازدیدکنندهٔ آزمایشی", phone: "+989120000000", province: "تهران", city: "تهران",
      postal_code: null, address_line: "نشانی آزمایشی", design_note: null,
    };
    return send(200, searchParams.get("id") === `eq.${galleryQA.user.id}` ? [profile] : []);
  }
  if (pathname === "/rest/v1/inquiries") return send(200, []);
  return send(404);
});

const address = new URL(galleryQA.backend);
fixture.listen(Number(address.port), address.hostname, () => {
  const flags = command === "start" ? ["--hostname", "127.0.0.1", "--port", "3108"] : [];
  const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", command, ...flags], {
    stdio: "inherit",
    env: {
      ...process.env,
      ORNOVA_PREVIEW: "1",
      NEXT_PUBLIC_SUPABASE_URL: galleryQA.backend,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "gallery-qa-public-fixture",
      NEXT_PUBLIC_AUTH_GOOGLE_ENABLED: "false",
      SUPABASE_SERVICE_ROLE_KEY: "",
      ORNOVA_INTERNAL_ARTWORK_ATLAS: process.env.ORNOVA_INTERNAL_ARTWORK_ATLAS ?? JSON.stringify(artworkAtlas),
      ORNOVA_INTERNAL_WEIGHT_ATLAS: process.env.ORNOVA_INTERNAL_WEIGHT_ATLAS ?? JSON.stringify(weightAtlas),
    },
  });
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => { fixture.close(); next.kill(); });
  next.on("error", (error) => { console.error(error); fixture.close(); process.exitCode = 1; });
  next.on("exit", (code) => { fixture.close(); process.exitCode = code ?? 1; });
});
