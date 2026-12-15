import { expect, test } from "@playwright/test";
import { galleryStaffCookie, galleryTestCookie } from "./gallery-fixture.mjs";

test("the magazine replaces the independent works folio, preserving exact older links", async ({ page, request }) => {
  const legacy = await request.get("/works", { maxRedirects: 0 });
  expect(legacy.status()).toBe(308);
  expect(legacy.headers().location).toBe("/?galleryPanel=magazine");
  await page.goto("/works");
  await expect(page.getByRole("heading", { name: "فهرست آثار", exact: true })).toBeVisible();

  await page.goto("/works/archive/19");
  await expect(page).toHaveURL(/galleryPanel=product&archive=19/);
  await expect(page.getByRole("group", { name: "سینی مخمل آبی افغانی" }).getByRole("heading", { name: /مُهر با رویه/ })).toBeVisible();

  await page.goto("/works/collections/fibonacci-birth-month");
  await expect(page).toHaveURL(/galleryPanel=magazine&collection=fibonacci-birth-month/);
  await expect(page.getByRole("heading", { name: "فیبوناچی", exact: true })).toBeVisible();
});

test("indexable gallery surfaces share their canonical with the sitemap", async ({ page, request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  await page.goto("/");
  await expect(page).toHaveTitle("گالری جواهرات نقرهٔ اُرنوا | Ornova by Yas");
  await expect(page.getByRole("heading", { name: "گالری جواهرات نقرهٔ اُرنوا", level: 1 })).toHaveCount(1);
  const homepageSchema = await page.locator('script[type="application/ld+json"]').evaluate((node) => JSON.parse(node.textContent ?? "{}"));
  expect(homepageSchema["@graph"].find((item: { "@type": string }) => item["@type"] === "WebSite")).toMatchObject({
    name: "اُرنوا", alternateName: "Ornova by Yas", url: "https://www.ornova.ir/",
  });
  const canonicalPaths = ["/?galleryPanel=magazine", "/?galleryPanel=magazine&category=bracelets", "/?galleryPanel=product&product=lajvard-shab-ring"];
  for (const address of canonicalPaths) {
    await page.goto(address);
    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveAttribute("href", "https://www.ornova.ir" + address);
    expect(xml).toContain(("https://www.ornova.ir" + address).replaceAll("&", "&amp;"));
  }
  await expect(page).toHaveTitle(/لاجورد شب/);
  const schema = await page.locator('script[type="application/ld+json"]').evaluate((node) => JSON.parse(node.textContent ?? "{}"));
  expect(schema["@graph"].find((item: { "@type": string }) => item["@type"] === "ItemPage")).toMatchObject({
    name: "انگشتر نقره «لاجورد شب»", url: "https://www.ornova.ir/?galleryPanel=product&product=lajvard-shab-ring",
  });
  expect(schema["@graph"]).not.toContainEqual(expect.objectContaining({ "@type": "Product" }));
  await page.goto("/?galleryPanel=product&product=silent-vase-pin");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  expect(xml).not.toContain("silent-vase-pin");
  expect(xml).not.toContain("/works");
  expect(xml).not.toContain("/shop");
});

test("the import’s artwork atlas is staff-only and excluded from indexing", async ({ page, context }) => {
  await page.goto("/admin/artwork-atlas");
  await expect(page).toHaveURL(/galleryPanel=account/);
  await expect(page.getByRole("list", { name: "پرونده‌های فنی" })).toHaveCount(0);
  await context.addCookies([galleryTestCookie()]);
  await page.goto("/admin/artwork-atlas");
  await expect(page.getByRole("list", { name: "پرونده‌های فنی" })).toHaveCount(0);

  await context.addCookies([galleryStaffCookie()]);
  await page.goto("/admin/catalog");
  await page.getByRole("link", { name: "دفتر فنی آثار", exact: true }).click();
  await expect(page.getByRole("heading", { name: "دفتر فنی آثار", exact: true })).toBeVisible();
  await expect(page.getByRole("list", { name: "پرونده‌های فنی" }).getByRole("heading", { name: /پروندهٔ آزمایشی دفتر فنی/ })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});


test("first mobile visit explains ordering and the welcome does not return on reload", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const welcome = page.getByRole("dialog", { name: "به گالری اُرنوا خوش آمدی" });
  await expect(welcome).toBeVisible();
  await expect(welcome.getByText(/ثبت سفارش/).last()).toBeVisible();
  await welcome.getByRole("button", { name: "ورود به گالری", exact: true }).click();
  await expect(welcome).toHaveCount(0);
  await expect(page.getByRole("complementary", { name: "راهنمای بازدید" })).toHaveAttribute("data-guide-stop", "showcase");
  await page.reload();
  await expect(welcome).toHaveCount(0);
});

for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test("the five visit notes are anchored beside their objects at " + viewport.width + "px", async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await page.getByRole("dialog", { name: "به گالری اُرنوا خوش آمدی" }).getByRole("button", { name: "ورود به گالری", exact: true }).click();
    const card = page.getByRole("complementary", { name: "راهنمای بازدید" });
    for (const step of ["showcase", "magazine", "cashier", "phone", "studio"]) {
      await expect(card).toHaveAttribute("data-guide-stop", step);
      await expect(card).toBeInViewport({ ratio: 1 });
      const distance = await card.evaluate((element) => {
        const card = element.getBoundingClientRect();
        const targets = Array.from(document.querySelectorAll('[data-guide-current="true"]')).map((node) => node.getBoundingClientRect());
        const bounds = {
          left: Math.min(...targets.map((target) => target.left)),
          right: Math.max(...targets.map((target) => target.right)),
          top: Math.min(...targets.map((target) => target.top)),
          bottom: Math.max(...targets.map((target) => target.bottom)),
        };
        return Math.hypot(
          Math.max(0, bounds.left - card.right, card.left - bounds.right),
          Math.max(0, bounds.top - card.bottom, card.top - bounds.bottom),
        );
      });
      expect(distance).toBeGreaterThan(5);
      expect(distance).toBeLessThan(19);
      await card.getByRole("button", { name: step === "studio" ? "پایان راهنما" : "بخش بعدی" }).click();
    }
  });
}

test("all six sculptures open their matching category trays and the cashier notebook is decorative", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "بدون راهنما ادامه بده", exact: true }).click();
  const models = page.locator("[data-showcase-work]");
  const categories = await models.evaluateAll((images) => images.map((image) => image.getAttribute("data-showcase-work")));
  expect(categories).toHaveLength(6);
  expect(new Set(categories).size).toBe(6);
  for (const category of categories) {
    await page.goto("/");
    const symbol = page.locator('[data-showcase-work=' + JSON.stringify(category) + ']');
    await expect(symbol).toHaveAttribute("alt", "");
    const mount = page.locator("[data-stand-id]").filter({ has: symbol });
    await mount.focus();
    await expect(mount).toBeVisible();
    await mount.press("Enter");
    const tray = page.getByRole("group", { name: "سینی مخمل آبی افغانی" });
    await expect(tray.locator('[data-tray-category=' + JSON.stringify(category) + '] img')).toBeVisible();
    await expect(tray.getByRole("heading", { level: 1 })).not.toBeEmpty();
  }
  await page.goto("/");
  const notebook = page.locator('img[src*="ornova-cashier-notebook"]');
  await notebook.evaluate((image: HTMLImageElement) => image.decode());
  await expect(notebook).toHaveAttribute("alt", "");
  await expect(page.getByRole("link", { name: "باز کردن صندوق درخواست‌ها" })).toBeInViewport();
});
