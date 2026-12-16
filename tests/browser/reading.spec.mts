import { expect, test } from "@playwright/test";

test("the magazine leads to a readable article with consistent search URLs", async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?galleryPanel=magazine");
  await page.getByText("صفحه‌های دیگر", { exact: true }).click();
  await page.getByRole("link", { name: "راهنما و مقاله‌ها", exact: true }).click();
  await expect(page.getByRole("heading", { name: "راهنما و مقاله‌ها", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: /راهنمای انتخاب انگشتر نقره/ }).click();
  await expect(page).toHaveURL(/\/read\/choosing-silver-ring$/);
  await expect(page.getByRole("heading", { name: "راهنمای انتخاب انگشتر نقره", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "اندازه‌گیری سایز انگشتر در خانه" })).toBeVisible();
  const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(horizontalOverflow).toBe(false);

  const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
  expect(canonical).toMatch(/\/read\/choosing-silver-ring$/);
  const structuredData = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? "");
  expect(structuredData["@graph"]).toEqual(expect.arrayContaining([
    expect.objectContaining({ "@type": "Article", mainEntityOfPage: canonical }),
    expect.objectContaining({ "@type": "BreadcrumbList" }),
  ]));
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBe(true);
  expect(await sitemap.text()).toContain(`<loc>${canonical}</loc>`);
});

test("the sterling silver guide is published and links back to the gallery", async ({ page, request }) => {
  await page.goto("/read/silver-care");
  await page.getByRole("link", { name: /نقرهٔ ۹۲۵ چیست/ }).click();
  await expect(page).toHaveURL(/\/read\/silver-properties$/);
  await expect(page.getByRole("heading", { name: /نقرهٔ ۹۲۵ چیست/, level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "فرق عیار و آبکاری چیست؟" })).toBeVisible();
  await expect(page.getByRole("link", { name: "دیدن آثار در مجلهٔ اُرنوا" })).toHaveAttribute("href", "/?galleryPanel=magazine");

  const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
  expect(canonical).toMatch(/\/read\/silver-properties$/);
  const structuredData = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? "");
  expect(structuredData["@graph"]).toContainEqual(expect.objectContaining({
    "@type": "Article",
    mainEntityOfPage: canonical,
    datePublished: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
  }));
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBe(true);
  expect(await sitemap.text()).toContain(`<loc>${canonical}</loc>`);
});
