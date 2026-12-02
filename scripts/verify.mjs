import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { toGregorian, toJalaali } from "jalaali-js";

const port = 4181;
const url = `http://127.0.0.1:${port}/`;
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { stdio: "ignore" });
let browser;

async function ready() {
  for (let attempt = 0; attempt < 60; attempt++) {
    try { if ((await fetch(url)).ok) return; } catch { /* Preview is starting. */ }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error("Production preview server did not start.");
}

const field = (dialog, label) => dialog.locator("label.field").filter({ hasText: label }).first().locator("input, textarea, select").first();
const nav = (page, text) => page.locator(".sidebar-nav .nav-item").filter({ hasText: text }).first().click();
const submit = (dialog) => dialog.getByRole("button", { name: "ذخیره اطلاعات" }).click();

try {
  await ready();
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  const externalRequests = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => { if (!request.url().startsWith(url) && !request.url().startsWith("data:")) externalRequests.push(request.url()); });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "سلام، امروزت رو بساز" }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.dir), "rtl");
  assert.equal(await page.evaluate(() => document.fonts.check("14px Vazirmatn")), true);
  assert.equal(toJalaali(2025, 3, 21).jy, 1404);
  assert.deepEqual(toGregorian(1404, 1, 1), { gy: 2025, gm: 3, gd: 21 });

  // Create an activity and confirm that the actual chart responds to stored records.
  await page.locator(".main-action").click();
  let dialog = page.getByRole("dialog");
  await field(dialog, "عنوان فعالیت").fill("تمرین برنامه‌ریزی");
  await submit(dialog);
  await page.locator(".activity-row").filter({ hasText: "تمرین برنامه‌ریزی" }).first().waitFor();
  await page.locator(".activity-row").filter({ hasText: "تمرین برنامه‌ریزی" }).first().locator(".activity-check").click();
  await page.getByText("۱ از ۱").first().waitFor();
  assert.equal(await page.locator(".bar-fill").count(), 7);

  await nav(page, "برنامه‌ریزی");
  assert.equal(await page.locator(".calendar-week-head span").first().textContent(), "شنبه");
  assert.equal(await page.locator(".calendar-week-head span").last().textContent(), "جمعه");
  await page.locator(".calendar-navigation .icon-button").first().click();
  assert.equal(await page.locator(".calendar-day").count() >= 28, true);
  await page.locator(".calendar-today").click();
  await page.locator(".calendar-toolbar .segmented-control button").filter({ hasText: "هفته" }).click();
  assert.equal(await page.locator(".week-day").count(), 7);
  assert.equal(await page.locator(".week-day").first().textContent().then((text) => text.includes("شنبه")), true);
  await page.locator(".calendar-toolbar .segmented-control button").filter({ hasText: "روز" }).click();
  await page.locator(".day-timeline .timeline-item").first().waitFor();
  await page.locator(".calendar-toolbar .segmented-control button").filter({ hasText: "ماه" }).click();

  // Study starts with a subject, and the saved session populates its statistics.
  await nav(page, "مطالعه و کنکور");
  await page.locator(".main-action").click();
  dialog = page.getByRole("dialog");
  await field(dialog, "نام درس").fill("ریاضی");
  await field(dialog, "مباحث درس").fill("تابع\nحد");
  await submit(dialog);
  await page.locator(".main-action").click();
  dialog = page.getByRole("dialog");
  await field(dialog, "مبحث").fill("تابع");
  await field(dialog, "مدت مطالعه").fill("120");
  await field(dialog, "تعداد تست").fill("20");
  await field(dialog, "پاسخ درست").fill("17");
  const reviewPicker = dialog.locator(".field").filter({ hasText: "تاریخ مرور بعدی" });
  await reviewPicker.locator(".date-input").click();
  await reviewPicker.locator(".date-today-link").click();
  await submit(dialog);
  await page.getByText("ریاضی · تابع").first().waitFor();
  assert.equal(await page.locator(".bar-fill").count(), 7);
  await page.locator(".review-row").first().getByRole("button", { name: "مرور شد" }).click();
  await page.locator(".review-row").first().waitFor({ state: "detached" });
  await page.locator(".entry-row").filter({ hasText: "ریاضی · تابع" }).first().locator(".item-actions .icon-button").first().click();
  dialog = page.getByRole("dialog");
  await dialog.locator(".checkbox-field input").uncheck();
  await submit(dialog);
  await page.locator(".review-row").first().waitFor();

  await nav(page, "تغذیه");
  await page.locator(".main-action").click();
  dialog = page.getByRole("dialog");
  await field(dialog, "نام ماده غذایی").fill("غذای خانگی");
  await field(dialog, "مقدار مصرف‌شده").fill("۱۵۰");
  await field(dialog, "کالری").fill("100");
  await field(dialog, "پروتئین").fill("10");
  await dialog.getByText("۱۵۰ کالری").waitFor();
  await submit(dialog);
  await page.getByText("غذای خانگی").first().waitFor();

  await nav(page, "ورزش و سلامت");
  await page.locator(".main-action").click();
  dialog = page.getByRole("dialog");
  await field(dialog, "عنوان تمرین").fill("دویدن صبح");
  await field(dialog, "نوع تمرین").selectOption("run");
  await field(dialog, "مسافت").fill("3.5");
  await submit(dialog);
  await page.getByText("دویدن صبح").first().waitFor();

  await nav(page, "خواب و عادت‌ها");
  await page.locator(".main-action").click();
  dialog = page.getByRole("dialog");
  await dialog.getByText("مدت خواب:").waitFor();
  await submit(dialog);
  await page.locator(".entry-list .entry-row").first().waitFor();
  await page.locator(".widget-header-action").filter({ hasText: "عادت جدید" }).click();
  dialog = page.getByRole("dialog");
  await field(dialog, "نام عادت").fill("مطالعه روزانه");
  await submit(dialog);
  await page.locator(".habit-row").filter({ hasText: "مطالعه روزانه" }).locator(".habit-toggle").click();

  await nav(page, "هدف‌های من");
  await page.locator(".main-action").click();
  dialog = page.getByRole("dialog");
  await field(dialog, "عنوان هدف").fill("آمادگی آزمون");
  await field(dialog, "قدم‌های رسیدن").fill("مرور مباحث\nآزمون آزمایشی");
  await submit(dialog);
  await page.locator(".goal-steps button").first().click();
  await page.getByText("۵۰٪").first().waitFor();

  await nav(page, "ژورنال روزانه");
  await page.locator(".main-action").click();
  dialog = page.getByRole("dialog");
  await field(dialog, "امروز چه گذشت؟").fill("امروز برای خودم وقت گذاشتم.");
  await submit(dialog);
  await page.getByText("امروز برای خودم وقت گذاشتم.").first().waitFor();

  // The layout can be resized, dragged, moved between pages, and survives reload.
  await nav(page, "نمای کلی");
  await page.getByRole("button", { name: "شخصی‌سازی چیدمان" }).click();
  const summaryWidget = page.locator("article.widget").filter({ has: page.getByRole("heading", { name: "خلاصه امروز" }) });
  await summaryWidget.locator(".widget-edit-tools button", { hasText: "نیمه" }).click();
  await summaryWidget.locator(".widget-edit-tools select").selectOption("study");
  await page.locator("article.widget").filter({ has: page.getByRole("heading", { name: "برنامه امروز" }) }).dragTo(page.locator("article.widget").filter({ has: page.getByRole("heading", { name: "مرور این هفته" }) }));
  await nav(page, "مطالعه و کنکور");
  await page.getByRole("heading", { name: "خلاصه امروز" }).waitFor();
  await page.reload({ waitUntil: "networkidle" });
  await nav(page, "مطالعه و کنکور");
  assert.equal(await page.locator("article.widget").filter({ has: page.getByRole("heading", { name: "خلاصه امروز" }) }).count(), 1);
  assert.equal(await page.locator("article.widget").filter({ has: page.getByRole("heading", { name: "خلاصه امروز" }) }).getAttribute("class").then((name) => name.includes("widget-half")), true);

  // Backup includes every collection and restores records after deletion.
  await nav(page, "تنظیمات");
  const downloadPromise = page.waitForEvent("download");
  await page.locator(".backup-actions .button-primary").click();
  const download = await downloadPromise;
  const backup = JSON.parse(await readFile(await download.path(), "utf8"));
  assert.equal(backup.app, "daftar-zendegi-man");
  assert.equal(backup.stores.activities.length, 1);
  assert.equal(backup.stores.studySessions.length, 1);
  assert.equal(backup.stores.habitLogs.length, 1);
  assert.equal(backup.stores.settings.some((item) => item.id === "layout"), true);
  const corrupt = structuredClone(backup);
  corrupt.stores.goals[0].steps = null;
  await page.locator('input[type="file"]').setInputFiles({ name: "invalid.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(corrupt)) });
  await page.getByRole("status").getByText("ساختار اطلاعات بخش goals در فایل پشتیبان معتبر نیست.").waitFor();
  assert.equal(await page.getByRole("dialog", { name: "تایید بازیابی اطلاعات" }).count(), 0);
  await nav(page, "برنامه‌ریزی");
  page.once("dialog", (prompt) => prompt.accept());
  await page.locator(".activity-row").filter({ hasText: "تمرین برنامه‌ریزی" }).last().locator(".delete-action").click();
  await page.locator(".activity-row").filter({ hasText: "تمرین برنامه‌ریزی" }).first().waitFor({ state: "detached" });
  await nav(page, "تنظیمات");
  await page.locator('input[type="file"]').setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
  await page.getByRole("dialog", { name: "تایید بازیابی اطلاعات" }).getByRole("button", { name: "بازیابی اطلاعات" }).click();
  await nav(page, "برنامه‌ریزی");
  await page.locator(".activity-row").filter({ hasText: "تمرین برنامه‌ریزی" }).first().waitFor();

  // The installed shell and IndexedDB remain available in airplane mode.
  await page.reload({ waitUntil: "networkidle" });
  const sw = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    return { controlled: Boolean(navigator.serviceWorker.controller), cache: await caches.keys(), manifest: await (await fetch("/manifest.webmanifest")).json() };
  });
  assert.equal(sw.controlled, true);
  assert.equal(sw.cache.some((key) => key.startsWith("daftar-zendegi-man-shell")), true);
  assert.equal(sw.manifest.display, "standalone");
  assert.equal(sw.manifest.icons.length, 2);
  const cdp = await context.newCDPSession(page);
  assert.deepEqual((await cdp.send("Page.getAppManifest")).errors, []);
  assert.deepEqual((await cdp.send("Page.getInstallabilityErrors")).installabilityErrors, []);
  const cachedAssets = await page.evaluate(async () => (await (await caches.open("daftar-zendegi-man-shell-v1")).keys()).map((request) => request.url));
  assert.equal(cachedAssets.some((asset) => asset.endsWith("/index.html")), true);
  assert.equal(cachedAssets.some((asset) => asset.endsWith("/fonts/vazirmatn-arabic-400-normal.woff2")), true);
  await page.getByRole("button", { name: "تغییر حالت روشن و تاریک" }).click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
  await page.getByRole("button", { name: "تغییر حالت روشن و تاریک" }).click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "سلام، امروزت رو بساز" }).waitFor();
  await nav(page, "برنامه‌ریزی");
  await page.locator(".activity-row").filter({ hasText: "تمرین برنامه‌ریزی" }).first().waitFor();
  await page.locator(".main-action").click();
  dialog = page.getByRole("dialog");
  await field(dialog, "عنوان فعالیت").fill("فعالیت بدون اینترنت");
  await submit(dialog);
  await page.getByText("فعالیت بدون اینترنت").first().waitFor();
  await page.reload({ waitUntil: "domcontentloaded" });
  await nav(page, "برنامه‌ریزی");
  await page.getByText("فعالیت بدون اینترنت").first().waitFor();
  await context.setOffline(false);
  assert.deepEqual(errors, []);
  assert.deepEqual(externalRequests, []);
  await context.close();

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 1 });
  const mobilePage = await mobile.newPage();
  await mobilePage.goto(url, { waitUntil: "networkidle" });
  await mobilePage.getByRole("heading", { name: "سلام، امروزت رو بساز" }).waitFor();
  assert.equal(await mobilePage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await mobilePage.getByRole("button", { name: "باز کردن منو" }).click();
  await mobilePage.locator(".sidebar.mobile-open .nav-item").filter({ hasText: "تغذیه" }).click();
  await mobilePage.getByRole("heading", { name: "تغذیه", exact: true }).waitFor();
  await mobilePage.locator(".main-action").click();
  assert.equal(await mobilePage.getByRole("dialog").isVisible(), true);
  assert.equal(await mobilePage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await mobilePage.getByRole("dialog").getByRole("button", { name: "بستن" }).click();
  await mobilePage.getByRole("button", { name: "باز کردن منو" }).click();
  await mobilePage.locator(".sidebar.mobile-open .nav-item").filter({ hasText: "تنظیمات" }).click();
  await mobilePage.getByRole("button", { name: "ویرایش چیدمان" }).click();
  await mobilePage.locator(".widget-edit-tools select").first().selectOption("dashboard");
  await mobilePage.locator(".customize-bar").waitFor();
  await mobile.close();

  console.log("PASS: Jalali conversion, Saturday calendar, major forms and review queue, Persian numbers, real charts, widget drag/resize/move/persistence, IndexedDB, validated backup/restore, persistent dark mode, mobile, PWA installability diagnostics, cached shell, offline CRUD, no external requests.");
} finally {
  if (browser) await browser.close();
  server.kill("SIGTERM");
}