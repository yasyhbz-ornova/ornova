import assert from "node:assert/strict";
import test from "node:test";
import { loadTs } from "./helpers/load-ts.mjs";
const marker = () => null;
function page(user, error = null, inquiryResult = { data: null, error: null }, pricingOwner = true, catalog = null) {
  return loadTs("app/admin/pricing/page.tsx", {
    "next/navigation": { notFound() { throw Error("not-found"); }, redirect(url) { throw Error(`redirect:${url}`); } },
    "next/link": { default: "a" },
    "@/components/admin/AdminAccessDenied": { AdminAccessDenied: "denied" },
    "@/components/admin/PricingCalculator": { PricingCalculator: marker },
    "@/lib/supabase/server": { createSupabaseServerClient: async () => ({
      auth: { getUser: async () => ({ data: { user }, error }) },
      rpc: async () => ({ data: pricingOwner, error: null }),
      from(name) {
        return { select: () => ({ eq: (field, value) => ({ maybeSingle: async () => {
          if (name === "catalog_products") {
            assert.equal(field, "slug");
            return { data: catalog?.slug === value ? catalog : null, error: null };
          }
          assert.equal(name, "inquiries");
          return inquiryResult;
        } }) }) };
      },
    }) },
    "@/lib/catalog/gallery-weight-estimates": { readInternalWeightEstimates: () => [{ reference: "L", name: "لاجورد شب", grams: 6.37 }] },
    "@/lib/pricing/client": { pricingConfig: () => null },
    "@/lib/pricing/records-store": { pricingRecordsConfigured: () => false },
  });
}
test("staff calculator page denies anonymous, forged claims and failed session", async () => {
  await assert.rejects(() => page(null).default({}), /redirect:\/\?galleryPanel=account&next=%2Fadmin%2Fpricing/);
  for (const user of [{ app_metadata: {} }, { user_metadata: { ornova_role: "staff" } }]) {
    const tree = await page(user).default({});
    assert.equal(tree.type, "denied");
  }
  await assert.rejects(() => page({ app_metadata: { ornova_role: "staff" } }, { message: "invalid token" }).default({}), /redirect:\/\?galleryPanel=account&next=%2Fadmin%2Fpricing/);
  assert.equal((await page({ app_metadata: { ornova_role: "staff" } }, null, undefined, false).default({})).type, "denied");
});
test("staff calculator page sends only disabled availability and is not indexable", async () => {
  const loaded = page({ app_metadata: { ornova_role: "staff" } });
  assert.equal(typeof loaded.default, "function");
  const tree = await loaded.default({});
  function nodes(node) { return !node || typeof node !== "object" ? [] : [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)]; }
  const props=nodes(tree).find(n => n.type === marker).props;
  assert.equal(props.enabled,false);assert.ok(!Object.keys(props).some(key=>/token|secret|key/i.test(key)));
  assert.equal(loaded.metadata.robots.index, false);
});
test("staff pricing page binds an explicit inquiry, canonicalizes identity and rejects missing/invalid context",async()=>{
  const id="a1111111-abcd-4111-8111-a11111111111",user={id:"33333333-3333-4333-8333-333333333333",app_metadata:{ornova_role:"staff"}};
  const loaded=page(user,null,{data:{id,customer_name:"پروندهٔ آزمایشی",status:"closed"},error:null});
  const tree=await loaded.default({searchParams:Promise.resolve({inquiry:id.toUpperCase()})});
  function nodes(node){return !node||typeof node!=="object"?[]:[node,...[node.props?.children].flat(Infinity).flatMap(nodes)];}
  const calc=nodes(tree).find(n=>n.type===marker);
  assert.deepEqual(calc.props.inquiry,{id,label:"پروندهٔ آزمایشی",closed:true});assert.equal(calc.props.storageEnabled,false);assert.match(calc.key,new RegExp(id));
  for(const inquiry of ["invalid",[id,id]])await assert.rejects(()=>loaded.default({searchParams:Promise.resolve({inquiry})}),/not-found/);
  await assert.rejects(()=>page(user).default({searchParams:Promise.resolve({inquiry:id})}),/not-found/);
});

test("the owner can review the exact catalog work with its estimate, without a customer inquiry", async () => {
  const user = { id: "staff", app_metadata: { ornova_role: "staff" } };
  const slug = "lajvard-shab-ring";
  const catalog = { slug, name: "انگشتر نقره «لاجورد شب»", category_id: "rings", image_path: "/images/ornova/lajvard-shab-01.jpg", gallery: [], status: "review" };
  const open = (row, work = slug, inquiry) => page(user, null, undefined, true, row).default({ searchParams: Promise.resolve({ work, inquiry }) });
  function nodes(node) { return !node || typeof node !== "object" ? [] : [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)]; }
  const tree = nodes(await open(catalog));
  const calculator = tree.find((node) => node.type === marker);
  assert.equal(calculator.props.isCatalogWork, true);
  assert.equal(calculator.props.inquiry, undefined);
  assert.equal(calculator.props.estimatedSilverGrams, 6.37);
  assert.ok(tree.some(({ props }) => props?.href === `/admin/catalog?work=${slug}`));
  const replaced = nodes(await open({ ...catalog, image_path: "/images/ornova/unknown.jpg" }));
  assert.equal(replaced.find((node) => node.type === marker).props.estimatedSilverGrams, undefined);
  await assert.rejects(() => open({ ...catalog, status: "archived" }), /not-found/);
  await assert.rejects(() => open(catalog, ["first", slug]), /not-found/);
  await assert.rejects(() => open(catalog, slug, "a1111111-abcd-4111-8111-a11111111111"), /not-found/);
  assert.equal((await page(user, null, undefined, false, catalog).default({ searchParams: Promise.resolve({ work: slug }) })).type, "denied");
});

test("empty admin desk exposes only the owner's calculator without needing a customer record", async () => {
  let pricingOwner = true;
  const loaded = loadTs("app/admin/page.tsx", {
    "next/navigation": { notFound() { throw Error("not-found"); } }, "next/link": { default: "a" },
    "@/components/admin/InquiryDesk": { InquiryDesk: marker },
    "@/lib/account/inquiry-quotes": { readInquiryQuotes: () => assert.fail("no quote read for empty desk") },
    "@/lib/supabase/server": { createSupabaseServerClient: async () => ({ auth: { getUser: async () => ({ data: { user: { app_metadata: { ornova_role: "staff" } } } }) }, rpc: async () => ({data:pricingOwner,error:null}), from(name) { assert.equal(name, "inquiries"); return { select: () => ({ order: async () => ({ data: [], error: null }) }) }; } }) },
  });
  const tree = await loaded.default({});
  function nodes(node) { return !node || typeof node !== "object" ? [] : [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)]; }
  assert.ok(nodes(tree).some(n => n.props?.href === "/admin/pricing"));
  pricingOwner = false;
  assert.ok(!nodes(await loaded.default({})).some(n => n.props?.href === "/admin/pricing"));
});
