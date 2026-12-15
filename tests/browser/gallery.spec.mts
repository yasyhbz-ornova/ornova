import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { galleryOrderHistory, galleryQA, galleryStaffCatalog, galleryStaffCookie, galleryTestCookie } from "./gallery-fixture.mjs";

const tray = (page: Page) => page.getByRole("group", { name: "سینی مخمل آبی افغانی", exact: true });
const drawer = (page: Page) => page.getByRole("dialog");
const magazine = (page: Page) => page.getByRole("link", { name: "باز کردن کتاب فهرست همهٔ آثار" });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("ornova.gallery.guide.v1", "5"));
});

test("browser Back returns focus to the room object that opened the panel", async ({ page }) => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const targets = [
      { link: magazine(page), panel: "magazine" },
      { link: page.getByRole("link", { name: "باز کردن صندوق درخواست‌ها", exact: true }), panel: "basket" },
      { link: page.getByRole("link", { name: "ارتباط با اُرنوا از تلفن گالری", exact: true }), panel: "phone" },
      { link: page.getByRole("link", { name: "ورود به کارگاه طراحی", exact: true }), panel: "studio" },
    ];
    for (const { link, panel } of targets) {
      await link.press("Enter");
      await expect(page).toHaveURL(`/?galleryPanel=${panel}`);
      await expect(drawer(page)).toBeVisible();
      if (panel === "phone") await expect(drawer(page).getByRole("heading", { name: "دفتر تلفن اُرنوا" })).toBeFocused();
      await page.goBack();
      await expect(page).toHaveURL("/");
      await expect(drawer(page)).toBeHidden();
      await expect(link).toBeFocused();
    }
    await page.goForward();
    await expect(page).toHaveURL("/?galleryPanel=studio");
    await expect(drawer(page)).toBeVisible();
    await expect(drawer(page).locator(":focus")).toHaveCount(1);
  }
});

test("the magazine opens personal designs and ring builder links and restores the index focus", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?galleryPanel=magazine");
  await drawer(page).getByText("صفحه‌های دیگر", { exact: true }).press("Enter");
  for (const { label, title, panel } of [
    { label: "دفتر طرح‌های شخصی", title: "گالری من", panel: "library" },
    { label: "طراحی انگشتر", title: "فرمِ یک خاطره را پیدا کن.", panel: "ring-builder" },
  ]) {
    const link = drawer(page).getByRole("link", { name: label, exact: true });
    await link.press("Enter");
    await expect(page).toHaveURL(new RegExp(`galleryPanel=${panel}&from=magazine$`));
    await expect(drawer(page)).toHaveAccessibleName(title);
    await expect(drawer(page).getByRole("heading", { name: title, exact: true })).toBeFocused();
    if (panel === "library") await page.goBack();
    else await drawer(page).getByRole("link", { name: "بازگشت به مجله" }).press("Enter");
    await expect(page).toHaveURL(/galleryPanel=magazine$/);
    await expect(link).toBeFocused();
  }
});

for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 740, height: 400 }, { width: 1440, height: 900 }]) {
  test(`the personal ledger fills a ${viewport.width}px viewport`, async ({ page, context }) => {
    await page.setViewportSize(viewport);
    await context.addCookies([galleryTestCookie()]);
    await page.goto("/?galleryPanel=studio");
    const cover = page.getByRole("button", { name: "دفتر شخصی اُرنوا", exact: true });
    await expect(cover).toBeInViewport({ ratio: 1 });
    expect((await cover.boundingBox())?.width).toBeGreaterThan(Math.min(viewport.width * .62, viewport.height * .45, 250));
    if (viewport.width === 390) await expect(page).toHaveScreenshot("ledger-cover.png");
    await cover.click();
    const paper = page.locator('[data-personal-ledger="open"]');
    const leaves = page.getByRole("navigation", { name: "برگ‌های دفتر مشتری" });
    await expect(leaves).toBeVisible();
    const bounds = await paper.boundingBox();
    expect(bounds?.x).toBe(0);
    expect(bounds?.width).toBe(viewport.width);
    expect((bounds?.y ?? 0) + (bounds?.height ?? 0)).toBeGreaterThanOrEqual(viewport.height - 1);
    await expect(drawer(page)).toHaveCSS("backdrop-filter", /blur\(/);
    const sheet = page.getByRole("region", { name: "دفتر شخصی اُرنوا" });
    expect(await sheet.evaluate((node) => node.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    if (viewport.width <= 560) expect((await sheet.boundingBox())?.width).toBe(viewport.width);
    if (viewport.width === 390) {
      await expect(page).toHaveScreenshot("ledger-open.png");
      await page.getByLabel("نام", { exact: true }).fill("بازدیدکنندهٔ اُرنوا");
      await page.getByRole("button", { name: "ادامه به اطلاعات تکمیلی" }).click();
      await expect(page.getByRole("heading", { name: "۲. اطلاعات تکمیلی" })).toBeFocused();
      await expect(page.getByLabel("نشانی کامل")).toBeVisible();
      await page.getByRole("button", { name: "بازگشت به اطلاعات پایه" }).click();
      await expect(page.getByLabel("نام", { exact: true })).toHaveValue("بازدیدکنندهٔ اُرنوا");
    }
    const orders = leaves.getByRole("button", { name: "سفارش‌های من" });
    await orders.click();
    await expect(orders).toHaveAttribute("aria-current", "page");
    await expect(orders).toBeFocused();
    await expect(page.getByRole("heading", { name: "درخواست‌های من" })).toBeVisible();
    await page.getByRole("button", { name: "بستن دفتر" }).click();
    await expect(cover).toBeVisible();
  });
}

test("a guest can open the ledger cover and is asked to sign in", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?galleryPanel=studio");
  await page.getByRole("button", { name: "دفتر شخصی اُرنوا", exact: true }).click();
  await expect(page.locator('input[autocomplete="email"]')).toBeVisible();
  await expect(page.getByRole("navigation", { name: "برگ‌های دفتر مشتری" })).toHaveCount(0);
});

test("email registration resumes the workshop after an incomplete link and a successful retry", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?galleryPanel=studio");
  await page.getByRole("button", { name: "دفتر شخصی اُرنوا", exact: true }).click();
  const form = drawer(page);
  await expect(form.getByRole("heading", { name: "ورود به حساب" })).toBeVisible();
  await expect(form.getByLabel("نام", { exact: true })).toHaveCount(0);
  await form.getByRole("button", { name: "ثبت‌نام", exact: true }).click();
  await expect(form.getByRole("heading", { name: "ساخت حساب اُرنوا" })).toBeFocused();
  const sendLink = async () => {
    await form.getByLabel("نام", { exact: true }).fill("بازدیدکنندهٔ اُرنوا");
    await form.getByLabel("ایمیل", { exact: true }).fill(galleryQA.user.email);
    const sent = page.waitForRequest((request) => new URL(request.url()).pathname === "/auth/v1/otp" && request.method() === "POST");
    await form.getByRole("button", { name: "ارسال لینک تأیید ایمیل", exact: true }).click();
    const request = await sent;
    expect(request.postDataJSON()).toMatchObject({ email: galleryQA.user.email, create_user: true, code_challenge_method: "s256", data: { display_name: "بازدیدکنندهٔ اُرنوا" } });
    await expect(form.getByRole("status").filter({ hasText: "لینک را در همین مرورگر باز کن" })).toBeVisible();
    return new URL(new URL(request.url()).searchParams.get("redirect_to")!);
  };

  const destination = "/?galleryPanel=studio&customerPage=profile";
  const incomplete = await sendLink();
  expect(incomplete.pathname).toBe("/auth/callback");
  expect(incomplete.searchParams.get("next")).toBe(destination);
  expect(incomplete.searchParams.get("auth")).toBe("signup");
  await page.goto(incomplete.href);
  await expect(page).toHaveURL(`${destination}&error=missing_code&auth=signup`);
  await expect(form.getByRole("alert").filter({ hasText: "پیوند ورود کامل نیست" })).toBeVisible();
  const retry = await sendLink();
  retry.searchParams.set("code", galleryQA.authCode);
  await page.goto(retry.href);
  await expect(page).toHaveURL(destination);
  await expect(form.getByRole("heading", { name: "مشخصات من", exact: true })).toBeVisible();
  await expect(form.getByRole("navigation", { name: "برگ‌های دفتر مشتری" })).toBeVisible();
  await expect(form.getByText(galleryQA.user.email, { exact: true })).toBeVisible();
});

test("direct login and registration show their forms in the first response", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  try {
    const page = await context.newPage();
    for (const { path, title, action } of [
      { path: "/login", title: "ورود به حساب", action: "ارسال لینک ورود" },
      { path: "/register", title: "ساخت حساب اُرنوا", action: "ارسال لینک تأیید ایمیل" },
    ]) {
      await page.goto(path);
      const form = drawer(page).getByRole("form", { name: title, exact: true });
      await expect(form.getByRole("heading", { name: title, exact: true })).toBeVisible();
      await expect(form.getByRole("textbox", { name: "ایمیل", exact: true })).toBeVisible();
      await expect(form.getByRole("button", { name: action, exact: true })).toBeDisabled();
    }

    await page.goto("/login?auth=signup&error=missing_code");
    const retry = drawer(page).getByRole("form", { name: "ساخت حساب اُرنوا", exact: true });
    await expect(retry).toBeVisible();
    await expect(drawer(page).getByRole("alert")).toContainText("پیوند ورود کامل نیست");

    await context.addCookies([galleryTestCookie()]);
    await page.goto("/login");
    await expect(drawer(page).getByText("در حال بررسی حساب…")).toBeVisible();
    await expect(drawer(page).getByRole("form", { name: "ورود به حساب", exact: true })).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("the direct login and registration pages open separate forms and keep a safe return", async ({ page }) => {
  await page.goto("/login");
  await expect(drawer(page).getByRole("form", { name: "ورود به حساب" })).toBeVisible();
  await expect(drawer(page).getByRole("button", { name: "ارسال لینک ورود", exact: true })).toBeEnabled();
  await expect(drawer(page).getByLabel("نام", { exact: true })).toHaveCount(0);
  await page.goto("/register?next=%2F%2Fexample.invalid");
  await expect(drawer(page).getByRole("form", { name: "ساخت حساب اُرنوا" })).toBeVisible();
  await expect(drawer(page).getByRole("button", { name: "ارسال لینک تأیید ایمیل", exact: true })).toBeEnabled();
  await expect(drawer(page).getByLabel("نام", { exact: true })).toBeVisible();
  expect(new URL(page.url()).searchParams.get("next")).toBe("/?galleryPanel=studio&customerPage=profile");
});

test("mobile order summaries preserve the conversation through quote acceptance and invoice access", async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await context.addCookies([galleryTestCookie()]);
  let reads = 0;
  const messages: string[] = [];
  const [quote] = galleryOrderHistory.quotes;
  const invoicePath = `/api/account/inquiries/${quote.inquiry_id}/invoice`;
  let acceptances = 0;
  await page.route(`**/api/account/inquiries/${quote.inquiry_id}/quotes/${quote.id}/accept`, async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({ confirmed: true });
    acceptances++;
    await route.fulfill({ json: { accepted_at: galleryOrderHistory.quoteReadAt } });
  });
  await page.route(`**${invoicePath}`, async (route) => {
    expect(route.request().method()).toBe("HEAD");
    expect(acceptances).toBe(1);
    await route.fulfill({ status: 200 });
  });
  await page.route("**/api/account/inquiries", async (route) => {
    reads++;
    if (reads === 1) await route.fulfill({ status: 503, json: { error: "Fixture read failure" } });
    else await route.fulfill({ json: galleryOrderHistory });
  });
  await page.route("**/api/inquiries/*/messages", async (route) => {
    messages.push(route.request().url());
    await route.fulfill({ json: { events: [], messages: [] } });
  });
  await page.goto("/?galleryPanel=studio");
  await page.getByRole("button", { name: "دفتر شخصی اُرنوا", exact: true }).click();
  await expect(page.getByRole("heading", { name: "مشخصات من", exact: true })).toBeVisible();
  expect(reads).toBe(0);
  const leaves = page.getByRole("navigation", { name: "برگ‌های دفتر مشتری" });
  await leaves.getByRole("button", { name: "سفارش‌های من", exact: true }).click();
  await page.getByRole("button", { name: "تلاش دوباره", exact: true }).click();
  const first = page.locator("details > summary").filter({ hasText: "انگشتر نقره «لاجورد شب»" });
  await expect(first).toBeVisible();
  await expect(first).toContainText("پیشنهاد قیمت");
  await expect(page.locator("details > summary").filter({ hasText: "آویز نقره با طرح اختصاصی" })).toBeVisible();
  await expect(page.locator("details > summary").getByText("سنجاق‌سینهٔ نواری مشبک", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "گفت‌وگو و روند درخواست" })).toHaveCount(0);
  expect(messages).toHaveLength(0);
  await first.click();
  const draft = page.getByRole("textbox", { name: "پیام تازه درباره‌ی این درخواست" });
  await draft.fill("پرسش تمرینی دربارهٔ سفارش");
  await expect.poll(() => messages.length).toBe(1);
  expect(messages[0]).toContain(galleryOrderHistory.inquiries[0].id);
  const openQuote = page.getByRole("button", { name: "بازکردن پیشنهاد قیمت", exact: true });
  await openQuote.click();
  await expect(page.getByRole("heading", { name: "پیشنهاد قیمت", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "بازگشت به سوابق حساب", exact: true }).click();
  await expect(openQuote).toBeFocused();
  await expect(draft).toHaveValue("پرسش تمرینی دربارهٔ سفارش");
  await openQuote.click();
  const acceptance = page.getByRole("button", { name: "ثبت پذیرش همین نسخه" });
  await expect(acceptance).toBeDisabled();
  await page.getByRole("checkbox", { name: /مبلغ و جزئیات همین نسخه/ }).check();
  await acceptance.click();
  await expect(page.getByRole("status").filter({ hasText: "پذیرش مالی همین نسخه" })).toBeVisible();
  await page.getByRole("button", { name: "بازگشت به سوابق حساب", exact: true }).click();
  await expect(openQuote).toBeFocused();
  await expect(draft).toHaveValue("پرسش تمرینی دربارهٔ سفارش");
  await expect(page.getByRole("link", { name: "دیدن فاکتور تسویه" })).toHaveAttribute("href", invoicePath);
  await expect(page.getByRole("link", { name: "دانلود فاکتور تسویه" })).toHaveAttribute("href", `${invoicePath}?download=1`);
  expect(acceptances).toBe(1);
  await first.click();
  await expect(draft).toBeHidden();
  await leaves.getByRole("button", { name: "ایده و سفارش اختصاصی", exact: true }).click();
  await expect(page.getByRole("heading", { name: "ایده و سفارش اختصاصی", exact: true })).toBeVisible();
  await leaves.getByRole("button", { name: "سفارش‌های من", exact: true }).click();
  await first.click();
  await expect(draft).toHaveValue("پرسش تمرینی دربارهٔ سفارش");
  expect(reads).toBe(2);
  expect(messages).toHaveLength(1);
});

test("an archive order uses the full-screen checkout ledger", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await context.addCookies([galleryTestCookie()]);
  await page.goto("/?galleryPanel=account&complete=1&archive=05");
  await expect(drawer(page).getByRole("heading", { name: "دفتر شخصی اُرنوا" })).toBeVisible();
  const review = drawer(page).getByRole("button", { name: /بازبینی و ثبت سفارش/ });
  await expect(review).toBeVisible();
  const bounds = await drawer(page).locator("aside").boundingBox();
  expect(bounds).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  await review.click();
  await expect(drawer(page).getByRole("heading", { name: "انگشتر با نگین اشکی" })).toBeVisible();
});

test("magazine filters preserve the exact work and its focus on return", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await magazine(page).click();
  await drawer(page).getByText("جست‌وجوی آثار", { exact: true }).click();
  const search = drawer(page).getByRole("searchbox", { name: "نام اثر" });
  const category = drawer(page).getByRole("combobox", { name: "دسته", exact: true });
  const collection = drawer(page).getByRole("combobox", { name: "مجموعه", exact: true });
  const result = drawer(page).getByRole("link", { name: "نمایش انگشتر با نگین اشکی روی سینی", exact: true });
  await search.fill("اشكي");
  await category.selectOption("rings");
  await expect(result).toBeVisible();
  await result.click();
  const firstWork = tray(page).locator('[data-gallery-product-number="05"]');
  await expect(firstWork).toBeVisible();
  await expect(page).toHaveURL(/galleryPanel=product&archive=05&from=magazine$/);
  const next = page.getByRole("button", { name: "اثر بعدی", exact: true });
  await next.click();
  await expect(firstWork).toHaveCount(0);
  await expect(next).toBeFocused();
  const selected = await tray(page).getByRole("heading", { level: 1 }).innerText();
  const shared = await page.context().newPage();
  try {
    await shared.goto(page.url());
    await expect(tray(shared).getByRole("heading", { level: 1 })).toHaveText(selected);
    await shared.reload();
    await expect(tray(shared).getByRole("heading", { level: 1 })).toHaveText(selected);
  } finally {
    await shared.close();
  }
  await page.getByRole("button", { name: /بازگشت به نتایج/ }).click();
  await expect(result).toBeFocused();
  await expect(search).toHaveValue("اشكي");
  await collection.selectOption("birth-months");
  await expect(drawer(page).getByText("اثری با این جست‌وجو پیدا نشد.")).toBeVisible();
  await drawer(page).getByRole("button", { name: "پاک‌کردن فیلترها" }).click();
  await expect(search).toBeFocused();
  await category.selectOption("pendants");
  await collection.selectOption("fibonacci-birth-month");
  await expect(drawer(page).getByRole("list", { name: "نتیجهٔ جست‌وجوی آثار" }).getByRole("listitem").first()).toBeVisible();
  await expect(page).toHaveScreenshot("magazine-filtered.png");
});

test.describe("phone tray navigation", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("a horizontal touch swipe changes works and the corner controls stay reachable", async ({ page, context }) => {
    await page.goto("/?galleryPanel=tray&category=rings");
    const piece = tray(page).locator("[data-tray-category=rings]");
    const title = tray(page).getByRole("heading", { level: 1 });
    const first = await title.innerText();
    const bounds = (await piece.boundingBox())!;
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height / 2;
    const cdp = await context.newCDPSession(page);
    async function swipe(dx: number, dy: number) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + dx / 2, y: y + dy / 2 }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + dx, y: y + dy }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }
    await swipe(-65, 2);
    await expect(title).not.toHaveText(first);
    const second = await title.innerText();
    await swipe(0, 55);
    await expect(title).toHaveText(second);
    await swipe(65, -2);
    await expect(title).toHaveText(first);

    const back = page.getByRole("link", { name: "بازگشت به گالری", exact: true });
    const next = page.getByRole("link", { name: "اثر بعدی", exact: true });
    const previous = page.getByRole("link", { name: "اثر قبلی", exact: true });
    await expect(back).toHaveText("←");
    expect((await back.boundingBox())!.x).toBeLessThan(40);
    expect((await next.boundingBox())!.x).toBeLessThan(60);
    expect((await previous.boundingBox())!.x).toBeGreaterThan(285);
    await back.tap();
    await expect(tray(page)).toHaveCount(0);
  });
});

test("the compact magazine puts six category bookmarks and both collections in the first phone view", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await magazine(page).click();
  const bookmarks = drawer(page).getByRole("navigation", { name: "نشانک‌های دسته‌های اصلی" });
  await expect(bookmarks.getByRole("link")).toHaveCount(6);
  for (const link of await bookmarks.getByRole("link").all()) await expect(link).toBeInViewport({ ratio: 1 });
  await expect(drawer(page).getByRole("link", { name: "ماه‌های تولد", exact: true })).toBeInViewport({ ratio: 1 });
  await expect(drawer(page).getByRole("link", { name: "فیبوناچی", exact: true })).toBeInViewport({ ratio: 1 });
  await bookmarks.getByRole("link", { name: "دستبند", exact: true }).click();
  await expect(bookmarks.getByRole("link", { name: "دستبند", exact: true })).toHaveAttribute("aria-current", "page");
  await drawer(page).getByRole("link", { name: "بازگشت به فهرست" }).click();
  await expect(bookmarks.getByRole("link", { name: "دستبند", exact: true })).toBeFocused();
});

test("magazine chapters show the same cutouts as the tray and retain the selected month", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await magazine(page).click();
  await drawer(page).getByRole("link", { name: "انگشتر", exact: true }).click();
  await expect(page).toHaveURL(/galleryPanel=magazine&category=rings$/);
  const rings = drawer(page).getByRole("region", { name: "انگشتر", exact: true });
  const lapis = rings.getByRole("link", { name: /نمایش انگشتر نقره «لاجورد شب» روی سینی/ });
  const archiveCutout = /15-f1e14d13\.webp$/;
  await expect(rings.locator("header img")).toHaveAttribute("src", archiveCutout);
  await expect(lapis.locator("img")).toHaveAttribute("src", /15-f1e14d13-magazine-224\.webp$/);
  const previewSize = await lapis.locator("img").evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    return Math.max(image.naturalWidth, image.naturalHeight);
  });
  expect(previewSize).toBeLessThanOrEqual(224);
  await lapis.click();
  await expect(tray(page).locator("[data-table-product] img")).toHaveAttribute("src", archiveCutout);
  await page.getByRole("button", { name: /بازگشت به صفحهٔ مجله/ }).click();
  await expect(lapis).toBeFocused();
  await expect(page).toHaveURL(/galleryPanel=magazine&category=rings$/);
  await drawer(page).getByRole("link", { name: /بازگشت به فهرست/ }).click();
  await drawer(page).getByRole("link", { name: "ماه‌های تولد", exact: true }).click();
  await expect(page).toHaveURL(/galleryPanel=magazine&collection=birth-months$/);
  await page.reload();

  const leaf = drawer(page).getByRole("region", { name: "ماه‌های تولد", exact: true });
  const picker = leaf.getByRole("group", { name: "انتخاب ماه تولد" });
  const monthLinks = await picker.getByRole("link").all();
  expect(monthLinks).toHaveLength(12);
  const photos = new Set<string>();
  let pending = 0;
  for (const month of monthLinks) {
    await month.click();
    const cutouts = await leaf.locator("[data-collection-photo] img").all();
    for (const cutout of cutouts) {
      const source = await cutout.evaluate(async (img: HTMLImageElement) => { await img.decode(); return img.getAttribute("src")!; });
      expect(source).toMatch(/\/gallery\/(?:tray-cutouts|review\/fibonacci-connectors\/tray)\//);
      photos.add(source);
    }
    pending += await leaf.getByText("عکس این طرح در حال تطبیق است.", { exact: true }).count();
  }
  expect(photos.size).toBe(29);
  expect(pending).toBe(7);
  const esfand = picker.getByRole("link", { name: "اسفند", exact: true });
  const bracelet = leaf.locator('[data-collection-photo="20"]');
  const braceletSrc = await bracelet.locator("img").getAttribute("src");
  await bracelet.click();
  await expect(tray(page).locator('[data-gallery-product-number="20"] img')).toHaveAttribute("src", braceletSrc!);
  await page.getByRole("button", { name: /بازگشت به دفتر/ }).click();
  await expect(esfand).toHaveAttribute("aria-current", "true");
  await expect(bracelet).toBeFocused();
  await expect(page).toHaveURL(/galleryPanel=magazine&collection=birth-months&month=esfand$/);
});

test.describe("magazine before client scripts load", () => {
  test.use({ javaScriptEnabled: false });

  test("the room link, chapter links and return work as server-rendered pages", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await magazine(page).click();
    await expect(drawer(page).getByRole("heading", { name: "فهرست آثار", exact: true })).toBeVisible();
    await drawer(page).getByRole("link", { name: "فیبوناچی", exact: true }).click();
    await expect(page).toHaveURL(/galleryPanel=magazine&collection=fibonacci-birth-month$/);
    await expect(drawer(page).getByRole("region", { name: "گل‌های ماه تولد", exact: true }).getByRole("listitem")).toHaveCount(8);
    await drawer(page).getByRole("link", { name: /بازگشت به فهرست/ }).click();
    await drawer(page).getByRole("link", { name: "انگشتر", exact: true }).click();
    await expect(page).toHaveURL(/galleryPanel=magazine&category=rings$/);
    await expect(drawer(page).getByRole("heading", { name: "انگشتر", exact: true })).toBeVisible();
    await drawer(page).getByRole("link", { name: "بستن پنل" }).click();
    await expect(drawer(page)).toHaveCount(0);
  });

  test("the magazine's other pages remain addressable and return to the open index without scripts", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?galleryPanel=magazine");
    await drawer(page).getByText("صفحه‌های دیگر", { exact: true }).click();
    const ringBuilder = drawer(page).getByRole("link", { name: "طراحی انگشتر", exact: true });
    await ringBuilder.click();
    const heading = drawer(page).getByRole("heading", { name: "فرمِ یک خاطره را پیدا کن.", exact: true });
    await expect(heading).toBeVisible();
    await expect(drawer(page).getByText("برای استفاده از این صفحه، جاوااسکریپت مرورگر را فعال کن.")).toBeVisible();
    await page.reload();
    await expect(heading).toBeVisible();
    await drawer(page).getByRole("link", { name: "بازگشت به مجله" }).click();
    await expect(ringBuilder).toBeVisible();
    await drawer(page).getByRole("link", { name: "دفتر طرح‌های شخصی", exact: true }).click();
    await expect(drawer(page).getByRole("heading", { name: "گالری من", exact: true })).toBeVisible();
    await drawer(page).getByRole("link", { name: "بستن پنل" }).click();
    await expect(drawer(page)).toHaveCount(0);
  });

  test("the phone notebook opens with its first leaf before scripts load", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/?galleryPanel=phone");
    const notebook = drawer(page);
    await expect(notebook.getByRole("heading", { name: "دفتر تلفن اُرنوا" })).toBeVisible();
    await expect(notebook.getByRole("tab", { name: "دربارهٔ اُرنوا" })).toHaveAttribute("aria-selected", "true");
    await expect(notebook.getByRole("tabpanel", { name: "دربارهٔ اُرنوا" })).toBeVisible();
  });

  test("all six room shelves open their tray and link to the next work without scripts", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const categories = ["rings", "brooches-pins", "earrings", "jewelry-sets", "pendants", "bracelets"];
    for (const category of categories) {
      const href = `/?galleryPanel=tray&category=${category}`;
      const shelf = page.locator('a[data-stand-id][href^="' + href + '"]');
      const start = new URL(await shelf.getAttribute("href") ?? "", page.url());
      await expect(shelf.locator("img")).toHaveAttribute("data-showcase-work", category);
      await shelf.click();
      await expect(tray(page).locator(`[data-tray-category="${category}"] img`)).toBeVisible();
      const title = tray(page).getByRole("heading", { level: 1 });
      const first = await title.textContent();
      expect(first?.trim()).toBeTruthy();
      await page.getByRole("link", { name: "اثر بعدی", exact: true }).click();
      await expect(title).not.toHaveText(first!);
      const position = Number(start.searchParams.get("position") ?? 0) + 1;
      await expect(page).toHaveURL(href + "&position=" + position);
      await page.getByRole("link", { name: "اثر قبلی", exact: true }).click();
      await expect(title).toHaveText(first!);
      await page.getByRole("link", { name: "بازگشت به گالری", exact: true }).click();
      await expect(tray(page)).toHaveCount(0);
    }
    await page.goto("/?galleryPanel=tray&category=unknown&position=999");
    await expect(tray(page)).toHaveCount(0);
  });

  test("the full tray opens exact catalog and archive works and restores the source chapter", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?galleryPanel=magazine&category=rings");
    const lapis = drawer(page).getByRole("link", { name: /نمایش انگشتر نقره «لاجورد شب» روی سینی/ });
    await expect(lapis.locator("img")).toHaveAttribute("src", /15-f1e14d13-magazine-224\.webp$/);
    await lapis.click();
    await expect(tray(page).locator("[data-table-product] img")).toHaveAttribute("src", /15-f1e14d13\.webp$/);
    await expect(tray(page).getByRole("heading", { name: /لاجورد شب/ })).toBeVisible();
    const backToChapter = page.getByRole("link", { name: /بازگشت به صفحهٔ مجله/ });
    await expect(backToChapter).toBeInViewport();
    await page.reload();
    await expect(tray(page).getByRole("heading", { name: /لاجورد شب/ })).toBeVisible();
    await backToChapter.click();
    await expect(lapis).toBeVisible();

    await page.goto("/?galleryPanel=magazine&collection=birth-months");
    const esfand = drawer(page).getByRole("link", { name: "اسفند", exact: true });
    await esfand.click();
    const bracelet = drawer(page).locator('[data-collection-photo="20"]');
    const braceletSource = await bracelet.locator("img").getAttribute("src");
    await bracelet.click();
    const archiveImage = tray(page).locator('[data-gallery-product-number="20"] img');
    await expect(archiveImage).toHaveAttribute("src", braceletSource!);
    await expect(archiveImage).toBeInViewport();
    const dossier = tray(page).getByRole("article", { name: "شناسنامهٔ اثر روی میز" });
    await expect(dossier).toContainText("اسفند");
    await expect(dossier.getByText("حوت؛ دو ماهی", { exact: true })).toBeInViewport({ ratio: 1 });
    const workName = await tray(page).getByRole("heading", { level: 1 }).innerText();
    await page.getByRole("link", { name: "اثر بعدی", exact: true }).click();
    await expect(tray(page).getByRole("heading", { level: 1 })).not.toHaveText(workName);
    await expect(page).toHaveURL(/collection=birth-months&month=esfand$/);
    await page.getByRole("link", { name: /بازگشت به دفتر/ }).click();
    await expect(esfand).toHaveAttribute("aria-current", "true");
    await expect(bracelet).toBeVisible();

    await page.goto("/?galleryPanel=product&archive=01");
    await expect(tray(page)).toHaveCount(0);
  });
});

test("the Fibonacci leaf opens each matched flower and keeps unconfirmed months unlabeled on the tray", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/?galleryPanel=magazine");
  await drawer(page).getByRole("link", { name: "فیبوناچی", exact: true }).click();
  const leaf = drawer(page).getByRole("region", { name: "فیبوناچی", exact: true });
  await expect(leaf.getByText(/نام به خط میخی روی مکعب.*عدد روز تولد.*برجسته/)).toBeVisible();
  const matched = leaf.getByRole("region", { name: "گل‌های ماه تولد", exact: true });
  const pending = leaf.getByRole("region", { name: "عکس‌های در حال تطبیق", exact: true });
  await expect(matched.getByRole("link")).toHaveCount(8);
  await expect(pending.getByRole("listitem")).toHaveText([
    "شهریورآستر با نگین یاسی", "آذرکاملیا با نگین قرمز تیره", "دیگل برف با نگین شفاف", "بهمنبنفشه با نگین بنفش پررنگ",
  ]);
  await expect(pending.getByRole("link")).toHaveCount(0);
  const matchNumbers = ["25", "31", "26", "28", "09", "24", "29", "23"];
  for (const number of matchNumbers) {
    const work = matched.locator(`[data-archive-photo="${number}"]`);
    const source = await work.locator("img").getAttribute("src");
    expect(source).toMatch(/-magazine-224\.webp$/);
    await work.click();
    await expect(tray(page).locator(`[data-gallery-product-number="${number}"] img`)).toHaveAttribute("src", source!.replace(/-magazine-224\.webp$/, ".webp"));
    const dossier = tray(page).getByRole("article", { name: "شناسنامهٔ اثر روی میز" });
    await expect(dossier).toContainText("ماه تولد");
    await expect(dossier.getByText("طرح", { exact: true })).toBeInViewport({ ratio: 1 });
    expect(await dossier.evaluate((item) => item.scrollHeight - item.clientHeight)).toBeLessThanOrEqual(1);
    await page.getByRole("button", { name: /بازگشت به دفتر/ }).click();
    await expect(work).toBeFocused();
  }
  const archive = leaf.getByRole("region", { name: "آویزهای آرشیوی مجموعه", exact: true });
  await expect(archive.getByRole("link")).toHaveCount(1);
  await expect(archive.locator('[data-archive-photo="27"], [data-archive-photo="30"]')).toHaveCount(0);
  await archive.locator('[data-archive-photo="08"]').click();
  await expect(tray(page).locator('[data-gallery-product-number="08"]')).toBeVisible();
  const dossier = tray(page).getByRole("article", { name: "شناسنامهٔ اثر روی میز" });
  await expect(dossier).not.toContainText("ماه تولد");
  await expect(dossier.getByText("طرح", { exact: true })).toHaveCount(0);

  await page.goto("/?galleryPanel=product&archive=33");
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await expect(dossier.getByText("اثر ۳۳", { exact: true })).toBeVisible();
  await expect(dossier.getByText("نوع اثر", { exact: true })).toBeVisible();
  await expect(dossier.getByText("استعلامی", { exact: true })).toBeInViewport({ ratio: 1 });
  const design = dossier.getByText("سه نگین از درشت به ریز، با شکست کوتاه در انتها", { exact: true });
  await expect(design).toBeInViewport({ ratio: 1 });
  for (const viewport of [{ width: 568, height: 320 }, { width: 320, height: 568 }]) {
    await page.setViewportSize(viewport);
    await expect(design).toBeInViewport({ ratio: 1 });
    await expect(dossier.getByText("استعلامی", { exact: true })).toBeInViewport({ ratio: 1 });
    expect(await dossier.evaluate((item) => item.scrollHeight - item.clientHeight)).toBeLessThanOrEqual(1);
  }
});

test("the current work stays on the tray until the next cutout has decoded", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const release = Promise.withResolvers<void>();
  const hold = /\/tray-cutouts\/04-5fd8f6b5\.webp$/;
  await page.route(hold, async (route) => {
    await release.promise;
    await route.continue();
  });
  await page.goto("/?galleryPanel=product&archive=05");
  const title = tray(page).getByRole("heading", { level: 1 });
  const first = tray(page).locator('[data-gallery-product-number="05"] img');
  await first.evaluate((image: HTMLImageElement) => image.decode());
  const initialTitle = await title.innerText();
  const next = page.getByRole("link", { name: "اثر بعدی", exact: true });
  try {
    await next.click();
    await expect(page.getByText("عکس اثر در حال بارگیری است.", { exact: true })).toBeVisible();
    await expect(title).toHaveText(initialTitle);
    await expect(first).toHaveJSProperty("complete", true);
    await expect(page).toHaveURL(/archive=05$/);
  } finally {
    release.resolve();
  }
  await expect(page).toHaveURL(/archive=04$/);
  const loaded = tray(page).locator('[data-gallery-product-number="04"] img');
  expect(await loaded.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(title).toHaveText("انگشتر مُهر گاو");
  await expect(page.getByText("عکس اثر در حال بارگیری است.", { exact: true })).toHaveCount(0);
});

test("repeated tray navigation ignores stale photo loads and a failed photo can be retried", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const release = Promise.withResolvers<void>();
  const delayed = /\/tray-cutouts\/04-5fd8f6b5\.webp$/;
  await page.route(delayed, async (route) => {
    await release.promise;
    await route.fulfill({ status: 404 });
  });
  await page.goto("/?galleryPanel=product&archive=05");
  const next = page.getByRole("link", { name: "اثر بعدی", exact: true });
  const previous = page.getByRole("link", { name: "اثر قبلی", exact: true });
  try {
    await next.click();
    await expect(page.getByText("عکس اثر در حال بارگیری است.", { exact: true })).toBeVisible();
    await next.click();
    await expect(page).toHaveURL(/archive=19$/);
  } finally {
    release.resolve();
  }
  await expect(tray(page).locator('[data-gallery-product-number="19"]')).toBeVisible();
  const error = page.getByText("عکس باز نشد. دوباره ورق بزنید.", { exact: true });
  await expect(error).toHaveCount(0);
  await previous.click();
  await expect(error).toBeVisible();
  await expect(page).toHaveURL(/archive=19$/);
  await page.unroute(delayed);
  await previous.click();
  await expect(page).toHaveURL(/archive=04$/);
  await expect(error).toHaveCount(0);
});

test("keyboard tray navigation announces the chosen work without announcing automatic changes", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page.clock.install();
  await page.getByRole("link", { name: "نمایش انگشتر روی میز", exact: true }).click();
  const heading = tray(page).getByRole("heading");
  const status = tray(page).getByRole("status");
  const initialTitle = await heading.innerText();
  await expect(status).toBeEmpty();

  const next = page.getByRole("button", { name: "اثر بعدی" });
  await next.press("Enter");
  await expect(heading).not.toHaveText(initialTitle);
  const selectedTitle = await heading.innerText();
  expect(selectedTitle).not.toBe(initialTitle);
  await expect(next).toBeFocused();
  await expect(status).toHaveText(selectedTitle);

  await page.clock.fastForward(13_000);
  await expect(heading).not.toHaveText(selectedTitle);
  await expect(status).toBeEmpty();
});

test("the camera reaches the tray in one short motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page.locator("[data-room-art-ready]").waitFor();
  await page.getByRole("link", { name: "نمایش انگشتر روی میز", exact: true }).click();
  const table = page.getByRole("region", { name: "نمای نزدیک میز و سینی" });
  await expect(table).toBeVisible();
  const animation = await table.evaluate((element) => {
    const style = getComputedStyle(element);
    return { name: style.animationName, totalMs: 1000 * (parseFloat(style.animationDuration) + parseFloat(style.animationDelay)) };
  });
  expect(animation.name).not.toBe("none");
  expect(animation.totalMs).toBeLessThanOrEqual(750);
  await expect(tray(page).getByRole("heading", { level: 1 })).toBeVisible();
});

for (const { viewport, variant } of [
  { viewport: { width: 390, height: 844 }, variant: "mobile" },
  { viewport: { width: 1440, height: 900 }, variant: "desktop" },
]) {
  test(`the ${variant} tray keeps its backdrop while the full photo loads`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const roomImages: string[] = [];
    page.on("request", (request) => {
      if (/sculpture-work-|ornova-central-gallery-|ornova-sculpture-room-|ornova-cashier-notebook-/.test(request.url())) {
        roomImages.push(request.url());
      }
    });
    const fullPhoto = /ornova-velvet-tray-(?:desktop-v1|mobile-v3-\d+)\.(?:webp|avif)$/;
    const loadFullPhoto = Promise.withResolvers<void>();
    await page.route(fullPhoto, async (route) => {
      await loadFullPhoto.promise;
      await route.continue();
    });
    const preview = page.waitForResponse((response) => response.url().endsWith(`ornova-velvet-tray-${variant}-placeholder.webp`));
    const roomPhoto = page.locator("img[alt^='سالن اُرنوا']");
    const backdrop = page.getByRole("region", { name: "نمای نزدیک میز و سینی" }).locator("picture");
    try {
      await page.goto("/?galleryPanel=product&archive=05", { waitUntil: "domcontentloaded" });
      await expect(tray(page).getByRole("heading", { level: 1 })).toBeVisible();
      expect((await preview).ok()).toBe(true);
      await expect(roomPhoto).toHaveCount(0);
      await expect(backdrop.locator("img")).toHaveJSProperty("naturalWidth", 0);
    } finally {
      loadFullPhoto.resolve();
    }
    expect(await backdrop.locator("img").evaluate(async (img: HTMLImageElement) => {
      await img.decode();
      return img.currentSrc;
    })).toMatch(fullPhoto);
    expect(roomImages).toEqual([]);

    await page.getByRole("link", { name: "بازگشت به گالری", exact: true }).click();
    await expect(page).toHaveURL("/");
    await expect(roomPhoto).toBeVisible();
    await roomPhoto.evaluate((img: HTMLImageElement) => img.decode());
    const gallerySymbols = page.locator("img[data-showcase-work]");
    await expect(gallerySymbols).toHaveCount(6);
    await Promise.all((await gallerySymbols.all()).map((symbol) => symbol.evaluate((img: HTMLImageElement) => img.decode())));
  });
}

test("mobile tray and cashier retain their layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const showcaseWorks = page.locator('img[data-showcase-work][src*="sculpture-work-"]');
  await expect(showcaseWorks).toHaveCount(6);
  await Promise.all((await showcaseWorks.all()).map((work) => work.evaluate((img: HTMLImageElement) => img.decode())));
  const welcome = page.getByRole("link", { name: "ورود به کارگاه طراحی", exact: true }).getByText("خوش آمدی", { exact: true });
  await expect(welcome).toBeVisible();
  expect(await welcome.evaluate((element) => parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(9);
  await page.getByRole("link", { name: "نمایش انگشتر روی میز", exact: true }).click();
  await expect(tray(page)).toBeVisible();
  await expect(page.getByRole("button", { name: "اثر بعدی" })).toBeVisible();
  await expect(page).toHaveScreenshot("tray.png");
  await page.getByRole("button", { name: /بازگشت به گالری/ }).click();
  await page.getByRole("link", { name: "باز کردن صندوق درخواست‌ها" }).click();
  await expect(drawer(page).getByRole("button", { name: /پاکت صندوق/ })).toBeVisible();
  await expect(page).toHaveScreenshot("cashier.png");
});

test("the empty cashier opens a short note inside its envelope and returns to the magazine", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/?galleryPanel=basket");
  const register = drawer(page);
  const pocket = register.getByRole("button", { name: "بازکردن پاکت صندوق", exact: true });
  const note = register.getByRole("region", { name: "صندوق درخواست خالی است." });
  await expect(note).toBeInViewport({ ratio: 1 });
  await expect(register.getByLabel("رسید موقت صندوق اُرنوا")).toHaveCount(0);
  const openPocket = register.getByRole("button", { name: "بستن پاکت صندوق" });
  const openPosition = await openPocket.boundingBox();
  await openPocket.click();
  await expect(pocket).toHaveAttribute("aria-expanded", "false");
  await expect(note).toHaveCount(0);
  expect((await pocket.boundingBox())?.y).toBeCloseTo(openPosition!.y, 0);
  await pocket.click();
  await expect(note).toBeInViewport({ ratio: 1 });
  await note.getByRole("button", { name: /دیدن آثار در مجله/ }).click();
  await expect(register.getByRole("heading", { name: "فهرست آثار", exact: true })).toBeVisible();
});

test("a portrait phone shows the complete room and opens all six sculptural shelves", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await expect(page.getByRole("group", { name: "دسته‌های ویترین" })).toHaveCount(0);
  await expect(page.getByRole("complementary", { name: "راهنمای بازدید" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "راهنمای بازدید", exact: true })).toHaveCSS("width", "44px");
  const room = page.getByRole("img", { name: /سالن اُرنوا/ });
  const image = await room.evaluate(async (element: HTMLImageElement) => {
    await element.decode();
    const bounds = element.getBoundingClientRect();
    return { src: element.currentSrc, left: bounds.left, right: bounds.right, top: bounds.top, bottom: bounds.bottom };
  });
  expect(image.src).toContain("ornova-central-gallery-portrait-v1-");
  expect(image.left).toBeLessThanOrEqual(0);
  expect(image.right).toBeGreaterThanOrEqual(320);
  expect(image.top).toBeLessThanOrEqual(0);
  expect(image.bottom).toBeGreaterThanOrEqual(568);

  const boxes = await page.locator("[data-stand-id]").all();
  expect(boxes).toHaveLength(6);
  const leftShelf = await boxes[0].boundingBox();
  const phone = await page.getByRole("link", { name: "ارتباط با اُرنوا از تلفن گالری" }).boundingBox();
  expect(leftShelf!.x + leftShelf!.width).toBeLessThan(160);
  expect(phone!.x).toBeGreaterThan(160);
  for (const box of boxes) {
    expect(await box.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      return bounds.width >= 24 && bounds.height >= 24 && element.contains(document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2));
    })).toBe(true);
    await box.click();
    await expect(tray(page)).toBeVisible();
    await page.getByRole("button", { name: "بازگشت به گالری" }).click();
  }
});

test("the ring tray lens stays centered on the selected detail and opens the complete stand photo", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?galleryPanel=tray&category=rings");
  const source = tray(page).locator('[data-gallery-product-number="15"]');
  const inspect = source.getByRole("link", { name: /نمای نزدیک/ });
  const work = inspect.getByRole("img", { includeHidden: true });
  await work.evaluate((image: HTMLImageElement) => image.decode());
  const point = await work.evaluate((image: HTMLImageElement) => {
    const box = image.getBoundingClientRect();
    const width = Math.min(box.width, box.height * image.naturalWidth / image.naturalHeight);
    return { x: Math.round(box.left + box.width / 2 + width * .22), y: Math.round(box.top + box.height / 2) };
  });
  await page.mouse.move(point.x, point.y);
  const lens = inspect.locator("span[data-visible]");
  await expect(lens).toBeVisible();
  const box = await lens.boundingBox();
  expect(Math.abs(box!.x + box!.width / 2 - point.x)).toBeLessThan(1.5);
  expect(Math.abs(box!.y + box!.height / 2 - point.y)).toBeLessThan(1.5);
  await expect(lens).toHaveCSS("background-image", /tray-cutouts.*15-f1e14d13/);
  await page.mouse.click(point.x, point.y);
  const photo = page.getByRole("dialog", { name: /لاجورد شب/ });
  await expect(photo).toBeVisible();
  await expect(photo.getByRole("img")).toHaveAttribute("src", /final-renders.*15-f1e14d13/);
  await photo.getByRole("img").evaluate((image: HTMLImageElement) => image.decode());
  await page.keyboard.press("Escape");
  await expect(photo).toHaveCount(0);
  await expect(inspect).toBeFocused();
  await expect(tray(page)).toBeVisible();
});

test("a published work keeps its stand view first and loads each extra photo on request", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const extraRequests = new Set<string>();
  page.on("request", (request) => {
    const url = new URL(request.url());
    const source = url.searchParams.get("url") ?? url.pathname;
    if (/lajvard-shab-\d+\.(?:jpg|png)$/.test(source)) extraRequests.add(source);
  });
  await page.goto("/?galleryPanel=tray&category=rings");

  const inspect = tray(page).getByRole("link", { name: /نمای نزدیک.*لاجورد شب/ });
  await inspect.click();
  const album = page.getByRole("dialog", { name: /لاجورد شب/ });
  const photo = album.getByRole("img");
  await photo.evaluate((image: HTMLImageElement) => image.decode());
  await expect(photo).toHaveAttribute("src", /final-renders.*15-f1e14d13/);
  expect(extraRequests.size).toBe(0);
  const next = album.getByRole("button", { name: "عکس بعدی اثر" });
  await expect(next).toBeInViewport({ ratio: 1 });
  await next.click();
  await expect(photo).toHaveAttribute("src", /lajvard-shab-01\.jpg/);
  await photo.evaluate((image: HTMLImageElement) => image.decode());
  expect(extraRequests.size).toBe(1);
  await expect(album.getByText("۲ از ۵", { exact: true })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(photo).toHaveAttribute("src", /final-renders.*15-f1e14d13/);
  await page.keyboard.press("ArrowLeft");
  await expect(photo).toHaveAttribute("src", /lajvard-shab-01\.jpg/);
  await page.keyboard.press("Escape");
  await expect(inspect).toBeFocused();
  await inspect.press("Enter");
  await expect(photo).toHaveAttribute("src", /final-renders.*15-f1e14d13/);

  await next.click();
  await expect(photo).toHaveAttribute("src", /lajvard-shab-01\.jpg/);
  await inspect.evaluate((link) => {
    document.querySelector<HTMLDialogElement>("dialog[open]")?.close();
    (link as HTMLElement).click();
  });
  await expect(photo).toHaveAttribute("src", /final-renders.*15-f1e14d13/);
  await photo.evaluate((image: HTMLImageElement) => image.decode());
});

test("swiping from the product changes work and a fresh tap opens its photo", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    await page.goto("/?galleryPanel=tray&category=rings");
    const original = tray(page).locator('[data-gallery-product-number="15"]');
    const inspect = original.getByRole("link", { name: /نمای نزدیک/ });
    const point = await inspect.boundingBox();
    const x = Math.floor(point!.x + point!.width / 2);
    const y = Math.floor(point!.y + point!.height / 2);
    const session = await context.newCDPSession(page);
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - 66, y }] });
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(original).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await tray(page).getByRole("link", { name: /نمای نزدیک/ }).tap();
    await expect(page.getByRole("dialog")).toBeInViewport({ ratio: 1 });
    await page.getByRole("button", { name: "بستن عکس اثر" }).tap();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("touch album swipes change only the photo and magnified photos pan at original resolution", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    await page.goto("/?galleryPanel=tray&category=rings");
    const work = tray(page).locator('[data-gallery-product-number="15"]');
    const inspect = work.getByRole("link", { name: /نمای نزدیک/ });
    await inspect.tap();
    const album = page.getByRole("dialog", { name: /لاجورد شب/ });
    const viewport = album.locator("[data-photo-viewport]");
    const photo = album.getByRole("img");
    const zoom = album.getByRole("button", { name: "بزرگ‌نمایی عکس" });
    const session = await context.newCDPSession(page);

    async function swipePhoto() {
      const box = await viewport.boundingBox();
      expect(box).toBeTruthy();
      const x = Math.round(box!.x + box!.width * .67);
      const y = Math.round(box!.y + box!.height / 2);
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      for (const distance of [30, 60, 100]) {
        await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - distance, y }] });
      }
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }

    await expect(photo).toHaveAttribute("src", /15-f1e14d13/);
    await zoom.tap();
    await expect(zoom).toHaveAttribute("aria-pressed", "true");
    await zoom.tap();
    await expect(zoom).toHaveAttribute("aria-pressed", "false");
    await swipePhoto();
    await expect(album.getByText("۲ از ۵", { exact: true })).toBeVisible();
    await zoom.click();
    await expect(zoom).toHaveAttribute("aria-pressed", "true");
    await expect(viewport).toBeFocused();
    await expect(photo).toHaveAttribute("src", "/images/ornova/lajvard-shab-01.jpg");
    await photo.evaluate((image: HTMLImageElement) => image.decode());
    const atCenter = await viewport.evaluate((element) => element.scrollLeft);
    expect(atCenter).toBeGreaterThan(0);
    await swipePhoto();
    await expect.poll(() => viewport.evaluate((element) => element.scrollLeft)).toBeGreaterThan(atCenter);
    await expect(album.getByText("۲ از ۵", { exact: true })).toBeVisible();
    await album.getByRole("button", { name: "عکس بعدی اثر" }).click();
    await expect(zoom).toHaveAttribute("aria-pressed", "false");
    await expect(album.getByText("۳ از ۵", { exact: true })).toBeVisible();
    await album.getByRole("button", { name: "بستن عکس اثر" }).click();
    await expect(inspect).toBeFocused();
    await expect(work).toBeVisible();
  } finally {
    await context.close();
  }
});

test("the Fibonacci stand close-up identifies the name and birth day while plain flower pendants have no callout", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/?galleryPanel=tray&category=pendants");
  const open = () => tray(page).getByRole("link", { name: /نمای نزدیک/ }).click();
  const photo = page.getByRole("dialog");
  const next = page.getByRole("link", { name: "اثر بعدی", exact: true });

  await expect(tray(page).getByRole("link", { name: /نمای نزدیک/ }).locator("img")).toHaveAttribute("src", /fibonacci-connectors\/tray\/08/);
  await open();
  await expect(photo).toBeInViewport({ ratio: 1 });
  await expect(photo).toHaveAccessibleDescription(/نام به خط میخی.*روز تولد.*برجسته/);
  await expect(photo.getByRole("img")).toHaveAttribute("src", /fibonacci-connectors\/detail\/08/);
  await expect(photo.getByText("پلاک نام", { exact: true })).toBeVisible();
  await expect(photo.getByText("عدد روز تولد", { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(photo.locator("svg path")).toHaveCount(2);
  const zoom = photo.getByRole("button", { name: "بزرگ‌نمایی عکس" });
  await zoom.click();
  const magnified = photo.getByRole("region", { name: "عکس بزرگ‌شدهٔ اثر" });
  expect(await magnified.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  await expect(magnified.locator("svg path")).toHaveCount(2);
  await zoom.click();
  await page.setViewportSize({ width: 568, height: 320 });
  await expect(photo.getByText("پلاک نام", { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(photo.getByText("عدد روز تولد", { exact: true })).toBeInViewport({ ratio: 1 });
  const imageFrame = await photo.locator("[data-photo-viewport]").boundingBox();
  const caption = await photo.locator("figcaption").boundingBox();
  expect(imageFrame!.height).toBeGreaterThan(200);
  expect(caption!.x + caption!.width).toBeLessThan(imageFrame!.x);
  await expect(photo).toBeInViewport({ ratio: 1 });
  await photo.getByRole("button", { name: "بستن عکس اثر" }).click();

  await next.click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await open();
  await expect(photo.getByRole("img")).toHaveAttribute("src", /09-bdf057dd/);
  await expect(photo.getByText("پلاک نام", { exact: true })).toBeInViewport();
  await page.keyboard.press("Escape");

  await next.click();
  await open();
  await expect(photo.getByRole("img")).toHaveAttribute("src", /10-90a43642/);
  await expect(photo.getByText("پلاک نام", { exact: true })).toHaveCount(0);
});

test("narrow phones fit the enlarged slim brooch, earrings, and sun set above their dossiers", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const checks = [
    { group: "brooches-pins", index: 0, number: "07", axis: "height", minimum: 110 },
    { group: "earrings", index: 1, number: "21", axis: "width", minimum: 138 },
    { group: "earrings", index: 3, number: "32", axis: "height", minimum: 115 },
    { group: "jewelry-sets", index: 3, number: "17", axis: "height", minimum: 115 },
  ];
  for (const check of checks) {
    await page.goto(`/?galleryPanel=tray&category=${check.group}&position=${check.index}`);
    const tableau = tray(page);
    const art = tableau.locator(`[data-gallery-product-number="${check.number}"] a img`);
    await expect(art).toBeVisible();
    const bounds = await art.evaluate(async (element: HTMLImageElement) => {
      await element.decode();
      const rect = element.getBoundingClientRect();
      const scale = Math.min(rect.width / element.naturalWidth, rect.height / element.naturalHeight);
      const height = element.naturalHeight * scale;
      return {
        width: element.naturalWidth * scale,
        height,
        bottom: rect.top + (rect.height + height) / 2,
        centre: rect.left + rect.width / 2,
      };
    });
    expect(bounds[check.axis as "width" | "height"]).toBeGreaterThanOrEqual(check.minimum);
    expect(Math.abs(bounds.centre - 160)).toBeLessThan(1);
    const card = tableau.getByRole("article");
    const cardBox = await card.boundingBox();
    expect(cardBox!.y - bounds.bottom).toBeGreaterThanOrEqual(5);
    await expect(card).toBeInViewport({ ratio: 1 });
    expect(await card.evaluate((item) => item.scrollHeight - item.clientHeight)).toBeLessThanOrEqual(1);
  }
});

test("the narrow mobile tray fits the full catalog card beneath the product", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await page.getByRole("link", { name: "نمایش انگشتر روی میز", exact: true }).click();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const ring = tray(page).locator('[data-table-product="lajvard-shab-ring"]');
  const image = await ring.locator("img").evaluate(async (element: HTMLImageElement) => {
    await element.decode();
    const displayWidth = Math.min(element.clientWidth, element.clientHeight * element.naturalWidth / element.naturalHeight);
    const slot = element.closest<HTMLElement>('[data-tray-category="rings"]');
    return { source: element.currentSrc, displayWidth, slotWidth: slot?.clientWidth ?? 0 };
  });
  expect(image.source).toContain("/tray-cutouts/15-f1e14d13.webp");
  expect(image.displayWidth / image.slotWidth).toBeGreaterThan(.68);
  expect(image.displayWidth / image.slotWidth).toBeLessThan(.76);
  const product = await ring.boundingBox();
  const card = tray(page).getByRole("article");
  const position = await card.boundingBox();
  expect(position!.y).toBeGreaterThan(product!.y + product!.height);
  expect(await card.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);
  await expect(card.getByText("آبی شبانه", { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(card.getByText("شناسنامهٔ اثر", { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(card.getByText("ثبت نشده", { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(card.getByText("استعلامی", { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(card.getByText("پس از بررسی", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "ثبت سفارش", exact: true })).toBeInViewport({ ratio: 1 });

  await page.setViewportSize({ width: 568, height: 320 });
  await expect(card.getByText("آبی شبانه", { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(card.getByText("استعلامی", { exact: true })).toBeInViewport({ ratio: 1 });
  expect(await card.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);

  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/?galleryPanel=product&product=sepid-brooch");
  const brooch = tray(page).locator('[data-table-product="sepid-brooch"] img');
  const broochHeight = await brooch.evaluate(async (element: HTMLImageElement) => {
    await element.decode();
    return Math.min(element.clientHeight, element.clientWidth * element.naturalHeight / element.naturalWidth);
  });
  expect(broochHeight).toBeGreaterThan(100);
  await expect(card.getByRole("heading", { name: /نواری مشبک/ })).toBeInViewport({ ratio: 1 });
  await expect(card.getByText("نقره", { exact: true })).toBeVisible();
  await expect(card.getByText("بدون سنگ", { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(card.getByText("ثبت نشده", { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(card.getByText("استعلامی", { exact: true })).toBeInViewport({ ratio: 1 });
  expect(await card.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);
});

test("staff preview the uploaded dossier photo and can save its caption at the album limit", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await context.addCookies([galleryStaffCookie()]);
  const uploaded = "/images/ornova/catalog-media/43ac8e1e-e7e6-413a-b782-743f684f53c8.png";
  const pixels = await sharp({ create: { width: 32, height: 24, channels: 3, background: "#d2d6d9" } }).png().toBuffer();
  const original = galleryStaffCatalog[0];
  let record = { ...original, gallery: Array.from({ length: 11 }, () => original.gallery[0]) };
  const saves: { gallery: { src: string; label?: string }[] }[] = [];
  let uploads = 0;
  await page.route(`**${uploaded}`, (route) => route.fulfill({ contentType: "image/png", body: pixels }));
  await page.route("**/api/admin/catalog/media", (route) => {
    uploads++;
    return route.fulfill({ status: 201, json: { path: uploaded } });
  });
  await page.route("**/api/admin/catalog", (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: { products: [record] } });
    const change = route.request().postDataJSON();
    saves.push(change);
    record = { ...record, ...change, revision: record.revision + 1 };
    return route.fulfill({ json: { product: record } });
  });

  await page.goto("/admin/catalog");
  await page.getByRole("button").filter({ hasText: original.name }).click();
  const gallery = page.getByRole("group", { name: "تصاویر شناسنامه", exact: true });
  const file = gallery.getByLabel("بارگذاری تصویر", { exact: true });
  await file.setInputFiles({ name: "rear-view.png", mimeType: "image/png", buffer: pixels });
  const preview = gallery.locator(`img[src="${uploaded}"]`);
  await preview.scrollIntoViewIfNeeded();
  expect(await preview.evaluate(async (image: HTMLImageElement) => { await image.decode(); return image.naturalWidth; })).toBe(32);
  await expect(gallery.getByRole("link", { name: original.name, exact: true })).toHaveAttribute("href", uploaded);
  await expect(gallery.getByRole("button", { name: "افزودن تصویر", exact: true })).toBeDisabled();
  await expect(file).toBeDisabled();
  expect(uploads).toBe(1);
  expect(saves).toHaveLength(0);

  await gallery.getByRole("textbox", { name: "عنوان کوتاه در گالری" }).last().fill("نمای پشت");
  await page.getByRole("button", { name: "ذخیرهٔ اثر", exact: true }).click();
  await expect.poll(() => saves[0]?.gallery.at(-1)).toMatchObject({ src: uploaded, label: "نمای پشت" });
});

test("staff see the toman preview and save an explicit positive rial display price", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await context.addCookies([galleryStaffCookie()]);
  const record = { ...galleryStaffCatalog[0], display_price_rial: null };
  const prices: unknown[] = [];
  await page.route("**/api/admin/catalog", (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: { products: [record], hasDisplayPriceField: true } });
    const body = route.request().postDataJSON();
    prices.push(body.display_price_rial);
    return route.fulfill({ json: { product: { ...record, ...body, revision: 2 } } });
  });
  await page.goto("/admin/catalog");
  await page.getByRole("button", { name: /لاجورد شب/ }).click();
  const price = page.getByLabel("قیمت عمومی به ریال");
  const save = page.getByRole("button", { name: "ذخیرهٔ اثر", exact: true });
  await price.fill("۰");
  await save.click();
  await expect(page.getByText("قیمت عمومی را به‌صورت مبلغ صحیح و مثبتِ ریالی وارد کنید.")).toBeVisible();
  expect(prices).toHaveLength(0);
  await price.fill("۷۲٬۰۰۰٬۰۰۰");
  await expect(page.getByText("نمایش در گالری: ۷٬۲۰۰٬۰۰۰ تومان", { exact: true })).toBeVisible();
  const card = page.getByRole("figure", { name: "پیش‌نمایش سینی در گالری" }).getByRole("article");
  await expect(card.getByText("۷٬۲۰۰٬۰۰۰ تومان", { exact: true })).toBeVisible();
  await save.click();
  await expect.poll(() => prices).toEqual(["72000000"]);
});

test("staff can update a dossier while its old tray photo stays withdrawn, then approve a replacement", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await context.addCookies([galleryStaffCookie()]);
  const withdrawn = "/images/ornova/gallery/products/goldan-khamoosh-stand-cutout-preview-v1.webp";
  const replacement = "/images/ornova/catalog-media/43ac8e1e-e7e6-413a-b782-743f684f53c8.png";
  let record = { ...galleryStaffCatalog[0], slug: "silent-vase-pin", name: "گلدان خاموش", revision: 2, category_id: "brooches-pins", category_label: "سنجاق سینه", stand_image_path: withdrawn };
  const saves: { stand_image_path: string; gallery_placement_verified: boolean; gallery: { label?: string }[] }[] = [];
  const pixels = await sharp({ create: { width: 36, height: 36, channels: 4, background: { r: 170, g: 190, b: 210, alpha: 1 } } })
    .extend({ top: 12, bottom: 12, left: 12, right: 12, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  await page.route(`**${replacement}`, (route) => route.fulfill({ contentType: "image/png", body: pixels }));
  await page.route("**/api/admin/catalog/media", (route) => route.fulfill({ status: 201, json: { path: replacement } }));
  await page.route("**/api/admin/catalog", (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: { products: [record] } });
    const update = route.request().postDataJSON();
    saves.push(update);
    record = { ...record, ...update, revision: record.revision + 1 };
    return route.fulfill({ json: { product: record } });
  });

  await page.goto("/admin/catalog");
  await page.getByRole("button", { name: /^گلدان خاموش/ }).click();
  const checkbox = page.getByRole("checkbox", { name: /جای‌گذاری اثر روی سینی/ });
  const save = page.getByRole("button", { name: "ذخیرهٔ اثر", exact: true });
  await expect(page.getByText(/این عکس از سینی کنار گذاشته شده است/)).toBeVisible();
  await expect(page.getByRole("group", { name: "تنظیم عکس روی سینی" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "خواندن اندازهٔ عکس استند" })).toHaveCount(0);
  await expect(checkbox).not.toBeChecked();
  await expect(checkbox).toBeDisabled();
  await page.locator('[name="dossier-stone"]').fill("بدون سنگ");
  const photoTitle = page.getByRole("textbox", { name: "عنوان کوتاه در گالری" }).first();
  await photoTitle.fill("نمای سه‌رخ");
  await save.click();
  await expect(page.getByText("شناسنامه ذخیره شد. عکس سینی همچنان کنار گذاشته شده است.", { exact: true })).toBeVisible();
  expect(saves[0]).toMatchObject({ stand_image_path: withdrawn, gallery_placement_verified: true });
  expect(saves[0].gallery[0].label).toBe("نمای سه‌رخ");
  await expect(photoTitle).toHaveValue("نمای سه‌رخ");
  await expect(checkbox).not.toBeChecked();

  await page.getByLabel("بارگذاری برش سینی", { exact: true }).setInputFiles({ name: "replacement.png", mimeType: "image/png", buffer: pixels });
  await expect(page.getByRole("img", { name: "پیش‌نمایش تصویر اثر روی سینی" })).toBeVisible();
  await expect(checkbox).toBeEnabled();
  await expect(checkbox).not.toBeChecked();
  await checkbox.check();
  await save.click();
  await expect.poll(() => saves.length).toBe(2);
  expect(saves[1]).toMatchObject({ stand_image_path: replacement, gallery_placement_verified: true });
});

test("staff preview matches both public tray layouts and flags a scrolling card before saving", async ({ page, context }) => {
  async function measure(surface: Locator) {
    return surface.evaluate(async (element: HTMLElement) => {
      const backdrop = element.querySelector<HTMLImageElement>("picture img")!;
      const work = element.querySelector<HTMLImageElement>('img[alt]:not([alt=""])')!;
      const dossier = element.querySelector<HTMLElement>("article")!;
      await Promise.all([backdrop.decode(), work.decode(), document.fonts.ready]);
      const origin = element.getBoundingClientRect();
      const placement = (item: HTMLElement) => {
        const box = item.getBoundingClientRect();
        return [
          (box.left - origin.left) / origin.width, (box.top - origin.top) / origin.height,
          box.width / origin.width, box.height / origin.height,
        ].map((value) => Math.round(value * 1000));
      };
      return { frame: [element.offsetWidth, element.offsetHeight], backdrop: backdrop.currentSrc, work: work.currentSrc, composition: [placement(work), placement(dossier)] };
    });
  }

  const openRing = () => page.getByRole("link", { name: "نمایش انگشتر روی میز", exact: true }).click();
  const publicTray = page.getByRole("region", { name: "نمای نزدیک میز و سینی" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await openRing();
  const phone = await measure(publicTray);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect.poll(() => publicTray.locator("picture img").evaluate((image: HTMLImageElement) => image.currentSrc)).toContain("velvet-tray-desktop-v1.webp");
  const desktop = await measure(publicTray);

  await context.addCookies([galleryStaffCookie()]);
  await page.goto("/admin/catalog");
  await page.getByRole("button", { name: /^انگشتر نقره «لاجورد شب»/ }).click();
  const preview = page.getByRole("figure", { name: "پیش‌نمایش سینی در گالری" });
  await expect(preview.getByRole("img", { name: "پیش‌نمایش تصویر اثر روی سینی" })).toBeVisible();
  expect(await measure(preview.locator('[data-tray-preview="phone"]'))).toEqual(phone);
  await preview.getByRole("button", { name: "دسکتاپ", exact: true }).click();
  expect(await measure(preview.locator('[data-tray-preview="desktop"]'))).toEqual(desktop);
  await preview.getByRole("button", { name: "گوشی", exact: true }).click();
  const weight = page.getByRole("textbox", { name: "وزن تقریبی", exact: true });
  const dimensions = page.getByRole("textbox", { name: "ابعاد تقریبی", exact: true });
  await weight.fill("۳٫۲ گرم");
  await dimensions.fill("۱۲ × ۸ میلی‌متر");
  const card = preview.getByRole("article");
  await expect(card.getByText("وزن تقریبی", { exact: true })).toBeVisible();
  await expect(card.getByText("۳٫۲ گرم", { exact: true })).toBeVisible();
  await expect(card.getByText("ابعاد تقریبی", { exact: true })).toHaveCount(0);
  await expect(card.getByText("۱۲ × ۸ میلی‌متر", { exact: true })).toHaveCount(0);
  expect(await card.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);

  await page.getByRole("textbox", { name: "رنگ سنگ", exact: true }).fill("آبی تیره و بنفش با رگه‌های روشن و تیره ".repeat(6));
  await expect(preview.getByRole("status")).toContainText("داخل کارت پیمایش کنید");
  const overflow = await card.evaluate((element) => element.scrollHeight - element.clientHeight);
  expect(overflow).toBeGreaterThan(1);
});

test("switching catalog drafts keeps the selected tray view and renders each dossier", async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await context.addCookies([galleryStaffCookie()]);
  const [base] = galleryStaffCatalog;
  const rows = [
    { ...base, status: "review", slug: "first-draft", name: "انگشتر اول", stand_image_path: "/images/ornova/gallery/tray-cutouts/05-3a602d9e.webp" },
    { ...base, status: "review", slug: "second-draft", name: "انگشتر دوم", stand_image_path: "/images/ornova/gallery/tray-cutouts/04-5fd8f6b5.webp" },
  ];
  await page.route("**/api/admin/catalog", (route) => route.fulfill({ json: { products: rows } }));
  await page.goto("/admin/catalog");

  const preview = page.getByRole("figure", { name: "پیش‌نمایش سینی در گالری" });
  const stage = preview.locator('[data-tray-preview="desktop"]');
  const card = stage.getByRole("article");
  await page.getByRole("button", { name: /^انگشتر اول/ }).click();
  await preview.getByRole("button", { name: "دسکتاپ", exact: true }).click();
  for (const row of [rows[1], rows[0], rows[1]]) {
    await page.getByRole("button", { name: new RegExp(`^${row.name}`) }).click();
    await expect(preview.getByRole("button", { name: "دسکتاپ", exact: true })).toHaveAttribute("aria-pressed", "true");
    const work = stage.locator('img[alt="پیش‌نمایش تصویر اثر روی سینی"]');
    await expect(work).toHaveAttribute("src", new RegExp(`${row.stand_image_path}$`));
    await work.evaluate((image: HTMLImageElement) => image.decode());
    await stage.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(card).toBeInViewport();
    await expect(work).toBeInViewport();
    await expect(card.getByRole("heading")).toHaveText(row.name);
  }
});

test("the owner opens a saved work in the calculator and explicitly imports its private estimate", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await context.addCookies([galleryStaffCookie()]);
  const [work] = galleryStaffCatalog;
  const writes: string[] = [];
  await page.route("**/api/admin/**", async (route) => {
    if (route.request().method() !== "GET") {
      writes.push(route.request().url());
      await route.abort();
      return;
    }
    if (new URL(route.request().url()).pathname === "/api/admin/catalog") {
      await route.fulfill({ json: { products: [work], hasDisplayPriceField: true } });
      return;
    }
    await route.continue();
  });
  await page.goto(`/admin/catalog?work=${work.slug}`);
  const editor = page.getByRole("textbox", { name: "نام اثر", exact: true });
  await expect(editor).toHaveValue(work.name);
  await page.getByRole("link", { name: "محاسبهٔ قیمت همین اثر" }).click();
  await expect(page).toHaveURL(`/admin/pricing?work=${work.slug}`);
  await expect(page.getByRole("heading", { name: `محاسبهٔ قیمت ${work.name}` })).toBeVisible();
  await page.getByRole("combobox", { name: "روش محاسبه", exact: true }).selectOption("gram-sale");
  const weight = page.getByRole("textbox", { name: "وزن · گرم", exact: true });
  await expect(weight).toHaveValue("");
  await page.getByRole("button", { name: "استفاده از وزن تخمینی در محاسبه" }).click();
  await expect(weight).toHaveValue("6.37");
  await expect(page.getByRole("textbox", { name: "نرخ فروش هر گرم · ریال" })).toHaveValue("");
  await page.getByRole("link", { name: "بازگشت به شناسنامهٔ اثر" }).click();
  await expect(page).toHaveURL(`/admin/catalog?work=${work.slug}`);
  await expect(editor).toHaveValue(work.name);
  await expect(page.getByRole("textbox", { name: "قیمت عمومی به ریال" })).toHaveValue("");
  expect(writes).toEqual([]);
});

test("the pricing owner can review a draft estimate without filling its public price", async ({ page, context }) => {
  const draft = { ...galleryStaffCatalog[0], slug: "draft-pricing-qa", name: "اثر آزمایشی در بازبینی", status: "review", display_price_rial: null };
  await context.addCookies([galleryStaffCookie()]);
  await page.route("**/api/admin/catalog", (route) => route.fulfill({
    json: { products: [draft], hasDisplayPriceField: true },
  }));
  await page.goto("/admin/catalog");
  await page.getByRole("button", { name: /^اثر آزمایشی در بازبینی/ }).click();
  const estimate = page.getByRole("region", { name: "برآورد خصوصی قیمت" });
  await expect(estimate).toContainText("نمونهٔ خصوصی برآورد پیش‌نویس");
  await expect(estimate).toContainText("۱٬۷۲۰٬۰۰۰ تومان");
  await expect(page.getByRole("textbox", { name: "قیمت عمومی به ریال" })).toHaveValue("");
});

test("the weight atlas is staff-only and its estimates stay out of the public dossier field", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const marker = "نام آزمایشی بانک خصوصی وزن";
  const publicPage = await page.request.get("/?galleryPanel=product&product=lajvard-shab-ring");
  expect(await publicPage.text()).not.toContain(marker);
  const guestPage = await page.request.get("/admin/catalog", { maxRedirects: 0 });
  expect(guestPage.status()).toBe(307);
  expect(await guestPage.text()).not.toContain(marker);
  await context.addCookies([galleryTestCookie()]);
  const customerPage = await page.request.get("/admin/catalog");
  expect(await customerPage.text()).not.toContain(marker);
  await page.goto("/admin/catalog");
  await expect(page.getByText(/بانک داخلی برآورد وزن/)).toHaveCount(0);

  await context.addCookies([galleryStaffCookie()]);
  await page.goto("/admin/catalog");
  await page.getByText("بانک داخلی برآورد وزن (۱ اثر)", { exact: true }).click();
  await expect(page.getByRole("list", { name: "برآورد وزن آثار" })).toContainText(marker);
  await page.getByRole("button", { name: /^انگشتر نقره «لاجورد شب»/ }).click();
  await expect(page.getByText(/برآورد داخلی وزن نقره/)).toContainText("۶٫۳۷ گرم");
  await expect(page.getByRole("textbox", { name: "وزن تقریبی", exact: true })).toHaveValue("پس از طراحی مشخص می‌شود");
  await expect(page.getByRole("figure", { name: "پیش‌نمایش سینی در گالری" })).not.toContainText("۶٫۳۷ گرم");
});

test("staff can open an existing month draft or prepare a missing work without saving", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await context.addCookies([galleryStaffCookie()]);
  const flower = { ...galleryStaffCatalog[0], category_id: "pendants", category_label: "آویز گردنبند", birth_month_id: "shahrivar", slug: "flower-test", name: "آویز ثبت‌شدهٔ شهریور" };
  const halfSet = { ...flower, category_id: "jewelry-sets", category_label: "نیم‌ست", birth_month_id: "ordibehesht", slug: "halfset-test", name: "پیش‌نویس نیم‌ست اردیبهشت", status: "review" };
  const mismatched = { ...flower, birth_month_id: "dey", slug: "mismatched-flower", image_path: "/images/ornova/gallery/final-renders/25-7ac39b2e.webp" };
  let saves = 0;
  await page.route("**/api/admin/catalog", async (route) => {
    if (route.request().method() === "POST") {
      saves++;
      return route.fulfill({ status: 400 });
    }
    await route.fulfill({ json: { products: [flower, halfSet, mismatched], hasBirthMonthField: true } });
  });
  await page.goto("/admin/catalog");
  await page.getByText("عکس‌های نیازمند تطبیق (۲)", { exact: true }).click();
  for (const label of [
    "عکس ۲۷ · در انتظار تطبیق", "عکس ۲۶ · نمای تأییدشده",
    "عکس ۳۰ · در انتظار تطبیق", "عکس ۲۳ · نمای تأییدشده",
  ]) {
    const figure = page.getByRole("figure").filter({ hasText: label });
    await expect(figure).toBeVisible();
    await figure.getByRole("img").evaluate((image: HTMLImageElement) => image.decode());
  }
  await page.getByText("عکس‌های ماه تولد در انتظار تکمیل (۶)", { exact: true }).click();
  const queue = page.getByRole("list", { name: "جای خالی عکس ماه‌های تولد" });
  await expect(queue.getByRole("listitem")).toHaveCount(6);
  await expect(queue).not.toContainText("شهریور");
  await expect(queue).toContainText("آویز گل فیبوناچی دی");
  const name = page.getByRole("textbox", { name: "نام اثر", exact: true });
  const month = page.getByRole("combobox", { name: "ماه تولد در دفتر مجموعه" });
  await queue.getByRole("listitem").filter({ hasText: "نیم‌ست صورت فلکی اردیبهشت" }).getByRole("button", { name: "باز کردن اثر" }).click();
  const editorHeading = page.getByRole("heading", { name: "ویرایش اثر", exact: true });
  await expect(editorHeading).toBeFocused();
  await expect(editorHeading).toBeInViewport({ ratio: 1 });
  await expect(name).toHaveValue(halfSet.name);
  await expect(month).toHaveValue("ordibehesht");
  await queue.getByRole("listitem").filter({ hasText: "آویز گل فیبوناچی آذر" }).getByRole("button", { name: "آماده‌سازی پیش‌نویس" }).click();
  await expect(name).toHaveValue("آویز گل فیبوناچی آذر");
  await expect(name).toBeFocused();
  await expect(month).toHaveValue("azar");
  await expect(page.getByRole("combobox", { name: "وضعیت", exact: true })).toHaveValue("review");
  await page.getByText("مقایسهٔ عکس‌های هم‌دسته برای آذر", { exact: true }).click();
  const photos = page.getByRole("list", { name: "عکس‌های آرشیو برای مقایسه" });
  await expect(photos.getByRole("link", { name: /عکس ۲۶/ })).toHaveCount(0);
  await expect(photos.getByRole("link", { name: /عکس ۱۱/ })).toHaveCount(0);
  await photos.getByRole("listitem").filter({ hasText: "عکس ۸" }).getByRole("button", { name: "آماده‌سازی با این عکس" }).click();
  await expect(page.getByRole("textbox", { name: "تصویر اصلی", exact: true })).toHaveValue(/final-renders\/08-/);
  await expect(page.getByRole("textbox", { name: "تصویر اثر روی سینی", exact: true })).toHaveValue(/tray-cutouts\/08-/);
  await expect(month).toHaveValue("azar");
  await expect(page.getByRole("combobox", { name: "وضعیت", exact: true })).toHaveValue("review");
  expect(saves).toBe(0);
});

test("archive photos carry their confirmed month into new and existing review drafts", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await context.addCookies([galleryStaffCookie()]);
  const existing = {
    ...galleryStaffCatalog[0],
    slug: "flower-test", name: "آویز نرگس", status: "review", category_id: "pendants", category_label: "آویز گردنبند",
    description: "توضیح ثبت‌شدهٔ آویز نرگس", birth_month_id: null, gallery_placement_verified: false,
    image_path: "/images/ornova/gallery/review/fibonacci-connectors/detail/25-7ac39b2e.webp",
    stand_image_path: "/images/ornova/gallery/tray-cutouts/25-7ac39b2e.webp", gallery: [],
  };
  const writes: unknown[] = [];
  await page.route("**/api/admin/catalog", async (route) => {
    if (route.request().method() === "POST") {
      const body = route.request().postDataJSON();
      writes.push(body);
      return route.fulfill({ json: { product: { ...body, revision: body.revision + 1 } } });
    }
    await route.fulfill({ json: { products: [existing], hasBirthMonthField: true } });
  });
  await page.goto("/admin/catalog");
  const month = page.getByRole("combobox", { name: "ماه تولد در دفتر مجموعه" });
  const description = page.getByRole("textbox", { name: "توضیح تأییدشده" });
  await page.getByRole("button", { name: /^آویز نرگس/ }).click();
  await page.getByRole("button", { name: "انتخاب فروردین از روی عکس آرشیو" }).click();
  await expect(month).toHaveValue("farvardin");
  await expect(month).toBeFocused();
  await expect(description).toHaveValue(existing.description);
  await page.getByRole("button", { name: "ذخیرهٔ اثر" }).click();
  await expect(page.getByText("تغییرات اثر ذخیره شد.", { exact: true })).toBeVisible();
  expect(writes[0]).toMatchObject({ slug: existing.slug, birth_month_id: "farvardin", status: "review" });

  await page.getByText(/بازبینی عکس‌ها/).click();
  const photo = page.getByRole("listitem").filter({ has: page.getByRole("link", { name: /^دیدن عکس شمارهٔ 43،/ }) });
  await photo.getByRole("button", { name: "پیش‌نویس تازه" }).click();
  await expect(month).toHaveValue("farvardin");
  await expect(description).toHaveValue("حَمَل؛ سر قوچ با شاخ‌های پیچ‌خورده");
  await expect(page.getByRole("combobox", { name: "وضعیت", exact: true })).toHaveValue("review");
  await expect(page.getByRole("textbox", { name: "وزن تقریبی", exact: true })).toHaveValue("");
  expect(writes).toHaveLength(1);
});

test("staff can preview turns, retry and apply a separate transparent tray image", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await context.addCookies([galleryStaffCookie()]);
  const uploadedPath = "/images/ornova/catalog-media/43ac8e1e-e7e6-413a-b782-743f684f53c8.png";
  let uploaded: Buffer | undefined;
  let uploadAttempts = 0;
  let catalogWrites = 0;
  await page.route(`**${uploadedPath}`, (route) => route.fulfill({ contentType: "image/png", body: uploaded }));
  await page.route("**/api/admin/catalog", (route) => {
    if (route.request().method() === "POST") catalogWrites++;
    return route.continue();
  });
  await page.route("**/api/admin/catalog/media", async (route) => {
    uploadAttempts++;
    if (uploadAttempts === 1) return route.fulfill({ status: 503, json: { error: "بارگذاری آزمایشی انجام نشد." } });
    const request = route.request();
    const data = await new Request(request.url(), {
      method: "POST", headers: request.headers(), body: new Uint8Array(request.postDataBuffer()!),
    }).formData();
    const file = data.get("file");
    expect(data.get("purpose")).toBe("tray");
    expect(file).toBeInstanceOf(File);
    if (!(file instanceof File)) throw new Error("Missing rotated image");
    expect(file.type).toBe("image/png");
    uploaded = Buffer.from(await file.arrayBuffer());
    return route.fulfill({ status: 201, json: { path: uploadedPath } });
  });

  await page.goto("/admin/catalog");
  await page.getByRole("button", { name: /^انگشتر نقره «لاجورد شب»/ }).click();
  const preview = page.getByRole("figure", { name: "پیش‌نمایش سینی در گالری" });
  const work = preview.getByRole("img", { name: "پیش‌نمایش تصویر اثر روی سینی" });
  const rotation = preview.getByRole("group", { name: "تنظیم عکس روی سینی" });
  const tilt = () => work.evaluate((element) => getComputedStyle(element.parentElement!).rotate);
  const pathInput = page.getByRole("textbox", { name: "تصویر اثر روی سینی", exact: true });
  await rotation.getByRole("button", { name: "۹۰° چپ", exact: true }).click();
  expect(await tilt()).toBe("270deg");
  await rotation.getByRole("button", { name: "بازنشانی زاویه", exact: true }).click();
  expect(await tilt()).toBe("0deg");
  await rotation.getByRole("button", { name: "۹۰° راست", exact: true }).click();
  await preview.getByRole("button", { name: "دسکتاپ", exact: true }).click();
  expect(await tilt()).toBe("90deg");
  await expect(pathInput).toHaveValue(/lajvard-shab-stand-cutout-preview-v1\.webp$/);
  expect(uploadAttempts).toBe(0);

  const apply = rotation.getByRole("button", { name: "استفاده از این چرخش", exact: true });
  await apply.click();
  await expect(page.getByRole("alert").filter({ hasText: "بارگذاری آزمایشی انجام نشد." })).toBeVisible();
  expect(await tilt()).toBe("90deg");
  await apply.click();
  await expect(pathInput).toHaveValue(uploadedPath);
  await expect(work).toBeVisible();
  expect(await tilt()).toBe("0deg");
  expect(await work.evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])).toEqual([194, 495]);
  await expect(page.getByRole("checkbox", { name: /جای‌گذاری اثر روی سینی/ })).not.toBeChecked();
  expect(catalogWrites).toBe(0);

  const image = await sharp(uploaded!).ensureAlpha().raw().toBuffer();
  const original = await sharp("public/images/ornova/gallery/tray-cutouts/15-f1e14d13.webp").rotate(90).raw().toBuffer();
  expect(image.length).toBe(original.length);
  let changedPixels = 0;
  for (let index = 3; index < image.length; index += 4) {
    if (image[index] !== original[index] || (image[index] === 255 && image.readUInt32BE(index - 3) !== original.readUInt32BE(index - 3))) changedPixels++;
  }
  expect(changedPixels).toBe(0);
});

test("staff can remove asymmetric transparent margins and keep the crop during a turn", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await context.addCookies([galleryStaffCookie()]);
  const loadedPath = "/images/ornova/catalog-media/ef84ff23-2ba9-4813-8b7c-03624b555643.png";
  const adjustedPath = "/images/ornova/catalog-media/da23678f-ab11-431f-b9ad-c2136958bd08.png";
  const piece = Buffer.alloc(79 * 35 * 4);
  for (let y = 0; y < 35; y++) {
    for (let x = 0; x < 79; x++) {
      const offset = (y * 79 + x) * 4;
      piece.set(x === 0 || y === 0 ? [48, 104, 160, 16] : [24, 96, 144, 255], offset);
    }
  }
  const background = { r: 0, g: 0, b: 0, alpha: 0 };
  const native = await sharp(piece, { raw: { width: 79, height: 35, channels: 4 } }).png().toBuffer();
  const padded = await sharp({ create: { width: 410, height: 244, channels: 4, background } }).composite([{ input: native, left: 281, top: 196 }]).png().toBuffer();
  let uploaded: Buffer | undefined;
  let requests = 0;
  await page.route(`**${loadedPath}`, (route) => route.fulfill({ contentType: "image/png", body: padded }));
  await page.route(`**${adjustedPath}`, (route) => route.fulfill({ contentType: "image/png", body: uploaded }));
  await page.route("**/api/admin/catalog/media", async (route) => {
    requests++;
    const request = route.request();
    const fields = await new Request(request.url(), { method: "POST", headers: request.headers(), body: new Uint8Array(request.postDataBuffer()!) }).formData();
    const file = fields.get("file");
    expect(fields.get("purpose")).toBe("tray");
    if (!(file instanceof File)) throw new Error("Missing adjusted tray image");
    uploaded = Buffer.from(await file.arrayBuffer());
    return route.fulfill({ status: 201, json: { path: adjustedPath } });
  });

  await page.goto("/admin/catalog");
  await page.getByRole("button", { name: /^انگشتر نقره «لاجورد شب»/ }).click();
  const pathInput = page.getByRole("textbox", { name: "تصویر اثر روی سینی", exact: true });
  await pathInput.fill(loadedPath);
  const preview = page.getByRole("figure", { name: "پیش‌نمایش سینی در گالری" });
  const work = preview.getByRole("img", { name: "پیش‌نمایش تصویر اثر روی سینی" });
  const center = preview.getByRole("button", { name: "وسط‌چین کردن اثر", exact: true });
  await center.click();
  await expect(work).toHaveJSProperty("width", 81);
  await expect(work).toHaveJSProperty("height", 37);
  await preview.getByRole("button", { name: "بازنشانی کادر", exact: true }).click();
  await expect(work).toHaveJSProperty("naturalWidth", 410);
  await center.click();
  await preview.getByRole("button", { name: "۹۰° راست", exact: true }).click();
  await preview.getByRole("button", { name: "دسکتاپ", exact: true }).click();
  expect(await work.evaluate((element) => getComputedStyle(element.parentElement!).rotate)).toBe("90deg");
  await expect(work).toHaveJSProperty("width", 81);
  await expect(pathInput).toHaveValue(loadedPath);
  expect(requests).toBe(0);

  await preview.getByRole("button", { name: "استفاده از این کادر", exact: true }).click();
  await expect(pathInput).toHaveValue(adjustedPath);
  await expect(work).toHaveJSProperty("naturalWidth", 37);
  await expect(work).toHaveJSProperty("naturalHeight", 81);
  await center.click();
  await expect(preview.getByRole("status").filter({ hasText: "حاشیه‌ای برای برش ندارد" })).toBeVisible();
  expect(requests).toBe(1);

  const { data: pixels, info } = await sharp(uploaded!).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const paddedPixels = await sharp(padded).ensureAlpha().raw().toBuffer();
  expect([info.width, info.height]).toEqual([37, 81]);
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const output = (y * info.width + x) * 4;
      const source = ((231 - x) * 410 + 280 + y) * 4;
      expect(pixels[output + 3]).toBe(paddedPixels[source + 3]);
      if (pixels[output + 3] === 255) expect(pixels.readUInt32BE(output)).toBe(paddedPixels.readUInt32BE(source));
    }
  }
});

test("the brooch label stays beside the cabinet and the first work is upright", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const brooch = page.getByRole("link", { name: "نمایش سنجاق‌سینه روی میز", exact: true });
  await brooch.hover();
  const tooltip = page.getByRole("tooltip");
  await expect(tooltip).toBeVisible();
  const [label, box] = await Promise.all([tooltip.boundingBox(), brooch.boundingBox()]);
  expect(label!.x).toBeGreaterThan(box!.x + box!.width);
  await brooch.click();
  await expect(tray(page).getByRole("heading")).toHaveText("سنجاق‌سینهٔ نواری مشبک");
  await expect(tray(page).getByRole("img", { name: "سنجاق‌سینهٔ نواری مشبک" })).toHaveCSS("transform", "none");
  const next = page.getByRole("button", { name: "اثر بعدی" });
  const heading = tray(page).getByRole("heading");
  const titles = new Set<string>();
  for (let index = 0; index < 3; index++) {
    const title = (await heading.textContent())!;
    titles.add(title);
    await next.click();
    await expect(heading).not.toHaveText(title);
  }
  expect(titles).toEqual(new Set(["سنجاق‌سینهٔ نواری مشبک", "سنجاق‌سینهٔ دندان تاج‌دار", "نشان سینهٔ ترازوی عدالت"]));
  await expect(page.locator("[data-tray-category]")).toHaveAttribute("data-tray-category", "earrings");
  await page.getByRole("button", { name: "اثر قبلی" }).click();
  await expect(page.locator("[data-tray-category]")).toHaveAttribute("data-tray-category", "brooches-pins");
});

test("the visit guide marks its objects and restores keyboard focus on finish and replay", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  const replay = page.getByRole("button", { name: "راهنمای بازدید", exact: true });
  const guide = page.getByRole("complementary", { name: "راهنمای بازدید" });
  const next = guide.getByRole("button", { name: "بخش بعدی", exact: true });
  await replay.press("Enter");
  await expect(next).toBeFocused();

  for (const [stop, target] of [
    ["showcase", page.getByRole("link", { name: "نمایش انگشتر روی میز", exact: true })],
    ["magazine", magazine(page)],
    ["cashier", page.getByRole("link", { name: "باز کردن صندوق درخواست‌ها", exact: true })],
    ["phone", page.getByRole("link", { name: "ارتباط با اُرنوا از تلفن گالری", exact: true })],
    ["studio", page.getByRole("link", { name: "ورود به کارگاه طراحی", exact: true })],
  ] as const) {
    await expect(guide).toHaveAttribute("data-guide-stop", stop);
    await expect(guide).toBeInViewport({ ratio: 1 });
    await expect(target).toHaveAttribute("data-guide-current", "true");
    if (stop === "studio") await guide.getByRole("button", { name: "پایان راهنما" }).press("Enter");
    else await next.press("Enter");
  }
  await expect(replay).toBeFocused();
  await replay.press("Enter");
  await expect(next).toBeFocused();
  await guide.getByRole("button", { name: "رد کردن راهنما" }).press("Enter");
  await expect(replay).toBeFocused();
});

test.describe("touch gallery orientation", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "no-preference" });

  test("lights each object in turn while keeping its touch target usable", async ({ page }) => {
    let releaseArt!: () => void;
    const artResponse = new Promise<void>((resolve) => { releaseArt = resolve; });
    await page.route(/\/ornova-central-gallery-portrait-v1-\d+\.(?:avif|webp)$/, async (route) => {
      await artResponse;
      await route.continue();
    });
    try {
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await expect.poll(() => magazine(page).evaluate((element) => getComputedStyle(element, "::before").animationPlayState)).toBe("paused");
      expect(await magazine(page).evaluate((element) => getComputedStyle(element, "::before").visibility)).toBe("hidden");
    } finally {
      releaseArt();
    }
    await expect(page.locator('[data-room-art-ready="true"]')).toBeAttached();
    const targets = [
      magazine(page),
      page.getByRole("link", { name: "باز کردن صندوق درخواست‌ها", exact: true }),
      page.getByRole("link", { name: "ارتباط با اُرنوا از تلفن گالری", exact: true }),
      page.getByRole("link", { name: "ورود به کارگاه طراحی", exact: true }),
    ];
    const cues = await Promise.all(targets.map((target) => target.evaluate(async (element) => {
      const animation = element.getAnimations({ subtree: true })[0];
      const timing = animation.effect!.getTiming();
      const delay = timing.delay ?? 0;
      const duration = Number(timing.duration);
      animation.pause();
      animation.currentTime = delay + 290;
      await new Promise(requestAnimationFrame);
      const cue = getComputedStyle(element, "::before");
      const peakOpacity = Number(cue.opacity);
      const pointerEvents = cue.pointerEvents;
      animation.currentTime = delay + duration + 1;
      await new Promise(requestAnimationFrame);
      return { delay, duration, iterations: timing.iterations, peakOpacity, pointerEvents, endOpacity: Number(getComputedStyle(element, "::before").opacity) };
    })));
    for (const [index, cue] of cues.entries()) {
      expect(cue.peakOpacity).toBeGreaterThan(.75);
      expect(cue.pointerEvents).toBe("none");
      expect(cue.endOpacity).toBe(0);
      expect(cue.iterations).toBe(1);
      const previous = cues[index - 1];
      if (previous) expect(cue.delay).toBeGreaterThan(previous.delay + previous.duration);
    }

    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await targets[0].evaluate((element) => getComputedStyle(element, "::before").animationName)).toBe("none");
    await page.getByRole("button", { name: "راهنمای بازدید", exact: true }).tap();
    await expect(page.getByRole("complementary", { name: "راهنمای بازدید" })).toBeVisible();
    expect(await targets[0].evaluate((element) => getComputedStyle(element, "::before").visibility)).toBe("hidden");
    await page.getByRole("button", { name: "رد کردن راهنما", exact: true }).tap();

    await targets[0].tap();
    await expect(drawer(page).getByRole("heading", { name: "فهرست آثار", exact: true })).toBeVisible();
    await drawer(page).getByRole("link", { name: "بستن پنل", exact: true }).tap();
    await targets[1].tap();
    await expect(drawer(page).getByRole("button", { name: /پاکت صندوق/ })).toBeVisible();
    await drawer(page).getByRole("button", { name: "بستن پنل", exact: true }).tap();
    await targets[2].tap();
    await expect(drawer(page).getByRole("tab", { name: "دربارهٔ اُرنوا" })).toBeVisible();
    await drawer(page).getByRole("button", { name: "بستن پنل", exact: true }).tap();
    await targets[3].tap();
    await expect(drawer(page).getByRole("button", { name: "دفتر شخصی اُرنوا", exact: true })).toBeVisible();
  });
});

test("the tray selection stays attached to the order and its named receipt", async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await context.addCookies([galleryTestCookie()]);
  const receiptId = "39fe816c-5c30-4cde-8200-611bcfb2afd0";
  const catalogReceiptId = "41111111-4444-4444-8444-411111111111";
  const date = "2026-11-24T10:00:00Z";
  const title = "انگشتر با نگین اشکی";
  let submissions = 0;
  await page.route("**/api/inquiries", async (route) => {
    expect(route.request().method()).toBe("POST");
    const sent = route.request().postDataJSON();
    expect(sent.archive_photo).toBe("05");
    expect(sent.items).toEqual([]);
    submissions++;
    await route.fulfill({ status: 201, json: { id: receiptId } });
  });
  await page.route("**/api/account/inquiries?view=receipts&*", async (route) => {
    const id = new URL(route.request().url()).searchParams.get("receiptId");
    if (id) {
      expect(id).toBe(receiptId);
      await route.fulfill({ json: {
        receipt: { id, items: [] }, archiveTitle: title, archiveNumber: "05", registeredAt: date,
        status: "received", price: { kind: "pending" },
      } });
      return;
    }
    await route.fulfill({ json: { receipts: [
      { id: receiptId, status: "received", created_at: date, workName: title, additionalWorks: 0, archiveNumber: "05" },
      { id: catalogReceiptId, status: "reviewing", created_at: date, workName: "انگشتر نقره «لاجورد شب»", additionalWorks: 1, archiveNumber: null },
    ], hasMore: false } });
  });

  await page.goto("/");
  await page.clock.install();
  await page.getByRole("link", { name: "نمایش انگشتر روی میز", exact: true }).click();
  const selected = tray(page).locator('[data-gallery-product-number="05"]');
  const heading = tray(page).getByRole("heading", { level: 1 });
  for (let step = 0; step < 12 && !(await selected.count()); step++) {
    const currentTitle = await heading.innerText();
    await page.getByRole("button", { name: "اثر بعدی" }).click();
    await expect(heading).not.toHaveText(currentTitle);
  }
  await expect(selected).toBeVisible();
  await tray(page).getByRole("heading", { name: title }).scrollIntoViewIfNeeded();
  await page.getByRole("link", { name: "ثبت سفارش", exact: true }).click();
  await expect(page).toHaveURL(/galleryPanel=account&complete=1&archive=05$/);
  await page.clock.fastForward(25_000);
  await drawer(page).getByRole("button", { name: /بازبینی و ثبت سفارش/ }).click();
  await expect(drawer(page).getByRole("heading", { name: title, exact: true })).toBeVisible();
  await drawer(page).getByRole("textbox", { name: "نام", exact: true }).fill("مشتری آزمایشی");
  await drawer(page).getByRole("textbox", { name: "راه ارتباطی", exact: true }).fill("receipt-test@example.test");
  await drawer(page).getByRole("button", { name: "ارسال درخواست برای Ornova", exact: true }).click();
  await drawer(page).getByRole("button", { name: /دیدن رسید در صندوق/ }).click();
  await expect(page).toHaveURL(new RegExp(`receipt=${receiptId}$`));
  const issued = drawer(page).getByRole("article", { name: "رسید ثبت درخواست اُرنوا" });
  await expect(issued).toContainText(`${title} · عکس ۰۵`);
  const backToList = drawer(page).getByRole("button", { name: "بازگشت به فهرست رسیدها" });
  await backToList.click();
  await expect(page).toHaveURL(/view=receipts$/);
  const archiveRow = drawer(page).getByRole("button", { name: new RegExp(title) });
  await expect(archiveRow).toBeFocused();
  await expect(archiveRow).toContainText("عکس ۰۵");
  await expect(drawer(page).getByRole("button", { name: /لاجورد شب.*و ۱ اثر دیگر/ })).toBeVisible();
  await archiveRow.click();
  await expect(backToList).toBeFocused();
  await expect(page).toHaveURL(new RegExp(`receipt=${receiptId}$`));
  await expect(issued).toContainText(title);
  await backToList.click();
  await expect(archiveRow).toBeFocused();
  await expect(page).toHaveURL(/view=receipts$/);
  await drawer(page).getByRole("button", { name: "بستن پنل" }).click();
  await expect(selected).toBeVisible();
  await page.goto("/?galleryPanel=basket&view=receipts");
  await expect(archiveRow).toBeVisible();
  await archiveRow.click();
  await page.reload();
  await expect(issued).toContainText(title);
  expect(submissions).toBe(1);
});

test("the cashier surfaces settled invoices above the receipt and keeps the return to the magazine", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const [paidId, awaitingId] = galleryOrderHistory.inquiries.map(({ id }) => id);
  const { quoteReadAt: date, quotes: [quote] } = galleryOrderHistory;
  const receipts = [
    { id: paidId, workName: "انگشتر لاجورد شب", archiveNumber: "15" },
    { id: awaitingId, workName: "انگشتر مُهر گاو", archiveNumber: "04" },
  ];
  await page.route("**/api/account/inquiries?view=receipts&*", async (route) => {
    const id = new URL(route.request().url()).searchParams.get("receiptId");
    const row = receipts.find((receipt) => receipt.id === id);
    await route.fulfill({ json: row ? {
      receipt: { id: row.id, items: [] }, archiveTitle: row.workName, archiveNumber: row.archiveNumber, registeredAt: date,
      status: "quoted", price: { kind: "accepted", quoteId: quote.id, totalRial: quote.payload.total_rial },
    } : {
      receipts: receipts.map((receipt) => ({ ...receipt, status: "quoted", created_at: date, additionalWorks: 0 })),
      hasMore: false,
    } });
  });
  await page.route("**/api/account/inquiries/*/invoice", async (route) => {
    expect(route.request().method()).toBe("HEAD");
    await route.fulfill({ status: route.request().url().includes(paidId) ? 200 : 404 });
  });

  await page.goto("/?galleryPanel=magazine");
  await drawer(page).getByText("صفحه‌های دیگر", { exact: true }).click();
  const cashier = drawer(page).getByRole("link", { name: "صندوق درخواست", exact: true });
  await cashier.click();
  await drawer(page).getByRole("button", { name: "رسیدها و فاکتورها" }).click();
  await expect(page).toHaveURL(/galleryPanel=basket&from=magazine&view=receipts$/);
  await drawer(page).getByRole("button", { name: /انگشتر لاجورد شب/ }).click();
  const invoice = drawer(page).getByRole("region", { name: "فاکتور تسویه" });
  const view = invoice.getByRole("link", { name: /دیدن فاکتور تسویه/ });
  await expect(view).toBeInViewport({ ratio: 1 });
  await expect(invoice.getByRole("link", { name: "دانلود فاکتور تسویه" })).toHaveAttribute("href", `/api/account/inquiries/${paidId}/invoice?download=1`);
  const envelope = drawer(page).getByRole("button", { name: "بستن پاکت صندوق" });
  await expect(envelope).toBeVisible();
  expect((await view.boundingBox())!.y).toBeLessThan((await envelope.boundingBox())!.y);

  await drawer(page).getByRole("button", { name: "بازگشت به فهرست رسیدها" }).click();
  const outstanding = page.waitForResponse((response) =>
    response.request().method() === "HEAD" && response.url().endsWith(`/${awaitingId}/invoice`));
  await drawer(page).getByRole("button", { name: /انگشتر مُهر گاو/ }).click();
  expect((await outstanding).status()).toBe(404);
  await expect(invoice).toHaveCount(0);
  await expect(drawer(page).getByRole("link", { name: "بازکردن برگهٔ مبلغ تأییدشده" })).toBeVisible();
  await drawer(page).getByRole("link", { name: "بازگشت به مجله" }).click();
  await expect(cashier).toBeFocused();
});

test("downloaded archive receipts include the stamp and only their confirmed amount", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const acceptedId = "39fe816c-5c30-4cde-8200-611bcfb2afd0";
  const pendingId = "41111111-4444-4444-8444-411111111111";
  const quoteId = "02222222-2222-4222-8222-222222222222";
  const totalRial = "9007199254740993";
  const totalLabel = "۹٬۰۰۷٬۱۹۹٬۲۵۴٬۷۴۰٬۹۹۳";
  await page.route("**/api/account/inquiries?view=receipts&receiptId=*", async (route) => {
    const id = new URL(route.request().url()).searchParams.get("receiptId");
    const accepted = id === acceptedId;
    await route.fulfill({ json: {
      receipt: { id, items: [] },
      archiveTitle: "آویز دندان",
      archiveNumber: "02",
      registeredAt: "2026-11-24T10:00:00Z",
      status: "received",
      price: accepted ? { kind: "accepted", quoteId, totalRial } : { kind: "pending" },
    } });
  });

  for (const [id, accepted] of [[acceptedId, true], [pendingId, false]] as const) {
    await page.goto(`/?galleryPanel=basket&view=receipts&receipt=${id}`);
    const receipt = page.getByRole("article", { name: "رسید ثبت درخواست اُرنوا" });
    await expect(receipt.getByText("ثبت شد", { exact: true })).toBeVisible();
    await expect(receipt).toContainText("آویز دندان · عکس ۰۲");
    if (accepted) await expect(receipt).toContainText(`${totalLabel} ریال`);
    else await expect(receipt.locator("[data-receipt-total]")).toHaveCount(0);

    const downloadButton = page.getByRole("button", { name: "دریافت رسید" });
    const pocket = await page.getByRole("button", { name: "بستن پاکت صندوق" }).boundingBox();
    const action = await downloadButton.boundingBox();
    if (!pocket || !action) throw new Error("The receipt download controls are missing");
    expect(action.y).toBeGreaterThan(pocket.y + pocket.height);
    const [download] = await Promise.all([page.waitForEvent("download"), downloadButton.click()]);
    expect(download.suggestedFilename()).toBe(`ornova-receipt-${id}.html`);
    const path = await download.path();
    if (!path) throw new Error("The receipt file was not saved");
    const html = await readFile(path, "utf8");
    expect(html).toContain("<html lang=\"fa\" dir=\"rtl\">");
    expect(html).toContain('data-receipt-stamp="true"');
    expect(html).toContain("عکس ۰۲");
    expect(html.includes(totalLabel)).toBe(accepted);
    expect(html.includes("مبلغ تأییدشده")).toBe(accepted);
  }
});
