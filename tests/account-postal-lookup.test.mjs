import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const ts = require("typescript");

function load(path, imports = {}) {
  const source = readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const loadedModule = { exports: {} };
  new Function("require", "exports", "module", outputText)(
    (name) => name === "server-only" ? {} : imports[name] ?? require(name), loadedModule.exports, loadedModule,
  );
  return loadedModule.exports;
}

const inputs = load("lib/auth/inputs.ts");
const shared = load("lib/account/postal-lookup.ts", { "@/lib/auth/inputs": inputs });
const provider = load("lib/account/postal-provider.ts", {
  "@/lib/auth/inputs": inputs,
  "@/lib/account/postal-lookup": shared,
});
const tracking = load("lib/account/postal-tracking.ts", { "@/lib/auth/inputs": inputs });
const authorization = load("lib/auth/authorization.ts");
const quoteRequest = load("lib/commerce/quote-request.ts");

test("postal code accepts Persian and Arabic numerals and preserves leading zero", () => {
  assert.equal(shared.normalizeIranianPostalCode("۰١۲۳ ۴۵-۶۷۸۹"), "0123456789");
  assert.equal(shared.normalizeIranianPostalCode("۱۲۳۴۵۱٢٣۴"), null);
});

test("address lookup sends only the code and returns only usable profile fields", async () => {
  const result = await provider.lookupPostalAddress("test-key", "0123456789", async (url, init) => {
    assert.equal(url, "https://s.api.ir/api/sw1/PostalCodeInfo");
    assert.equal(init.redirect, "error");
    assert.equal(init.headers.Authorization, "Bearer test-key");
    assert.deepEqual(JSON.parse(init.body), { postalCode: "0123456789" });
    return Response.json({ success: true, code: "200", data: { province: "تهران", city: null, town: "تهران", address: "نشانی نمونه", mapUrl: "private" } });
  });
  assert.deepEqual(result, { province: "تهران", city: "تهران", addressLine: "نشانی نمونه" });
});

test("shipment status is latest first and drops unrelated identity and address fields", async () => {
  const events = await provider.lookupPostalTracking("test-key", "123456789012345678901234", async (url, init) => {
    assert.match(url, /\/PostalTracking$/);
    assert.deepEqual(JSON.parse(init.body), { trackingCode: "123456789012345678901234" });
    return Response.json({
      success: true,
      data: { receiverName: "private", details: [
        { date: "۱۴۰۵/۹/۲", time: "۱۱:۰۰", event: "ثبت مرسوله", postalNode: "private" },
        { date: "۱۴۰۵/۹/۱۰", time: null, event: "تحویل مرسوله", postalNode: "private" },
      ] },
    });
  });
  assert.deepEqual(events, [
    { date: "۱۴۰۵/۹/۱۰", time: "", event: "تحویل مرسوله" },
    { date: "۱۴۰۵/۹/۲", time: "۱۱:۰۰", event: "ثبت مرسوله" },
  ]);
});

const requestOrigin = "https://www.ornova.ir";
const inquiryId = "c6097941-27f0-40b1-8207-ec12d3a6dbcd";
function request(body, origin = requestOrigin) {
  return new Request(`${requestOrigin}/api/account/postal`, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("postal route queries only an owned order and only after reserving a lookup", async (t) => {
  const previous = process.env.APIIR_TOKEN;
  process.env.APIIR_TOKEN = "test-key";
  t.after(() => {
    if (previous === undefined) delete process.env.APIIR_TOKEN;
    else process.env.APIIR_TOKEN = previous;
  });

  let owned = false;
  let allowed = true;
  let authenticated = true;
  let upstreamCalls = 0;
  const supabase = {
    auth: { getUser: async () => ({ data: { user: authenticated ? { id: "customer" } : null } }) },
    from(table) {
      const filters = {};
      return {
        select() { return this; },
        eq(name, value) { filters[name] = value; return this; },
        async maybeSingle() {
          if (table === "inquiries") {
            assert.deepEqual(filters, { id: inquiryId, user_id: "customer" });
            return { data: owned ? { id: inquiryId } : null };
          }
          assert.equal(table, "inquiry_postal_tracking");
          assert.deepEqual(filters, { inquiry_id: inquiryId });
          return { data: { tracking_code: "123456789012345678901234" } };
        },
      };
    },
    async rpc(name, data) {
      assert.equal(name, "reserve_postal_lookup");
      assert.deepEqual(data, { p_kind: "tracking" });
      return { data: allowed };
    },
  };
  const { POST } = load("app/api/account/postal/route.ts", {
    "@/lib/account/postal-lookup": { ...shared, postalLookupEnabled: true },
    "@/lib/account/postal-provider": {
      async lookupPostalTracking(key, code) {
        assert.equal(key, "test-key");
        assert.equal(code, "123456789012345678901234");
        upstreamCalls++;
        return [{ date: "۱۴۰۵/۰۹/۱۰", time: "۱۲:۰۰", event: "در مسیر" }];
      },
    },
    "@/lib/account/postal-tracking": tracking,
    "@/lib/auth/authorization": authorization,
    "@/lib/supabase/server": { createSupabaseServerClient: async () => supabase },
    "@/lib/commerce/quote-request": quoteRequest,
  });
  assert.equal((await POST(request({ kind: "tracking", inquiryId }, "https://other.invalid"))).status, 403);
  authenticated = false;
  assert.equal((await POST(request({ kind: "tracking", inquiryId }))).status, 401);
  authenticated = true;
  assert.equal((await POST(request({ kind: "tracking", inquiryId }))).status, 404);
  owned = true;
  allowed = false;
  assert.equal((await POST(request({ kind: "tracking", inquiryId }))).status, 429);
  assert.equal(upstreamCalls, 0);
  allowed = true;
  const response = await POST(request({ kind: "tracking", inquiryId }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal((await response.json()).events[0].event, "در مسیر");
  assert.equal(upstreamCalls, 1);
});
