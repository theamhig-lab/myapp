import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";

const prefix = "/daftar-zendegi-man/";
const mime = { html: "text/html", js: "text/javascript", webmanifest: "application/manifest+json", woff2: "font/woff2", png: "image/png", svg: "image/svg+xml" };
const server = createServer(async (request, response) => {
  const pathname = new URL(request.url, "http://localhost").pathname;
  if (!pathname.startsWith(prefix)) { response.writeHead(404).end(); return; }
  const relative = pathname.slice(prefix.length) || "index.html";
  if (relative.includes("..")) { response.writeHead(403).end(); return; }
  try {
    const body = await readFile(join(process.cwd(), "dist", relative));
    const extension = relative.split(".").pop();
    response.writeHead(200, { "Content-Type": mime[extension] || "application/octet-stream" }).end(body);
  } catch { response.writeHead(404).end(); }
});

let browser;
try {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  await page.goto(`${origin}${prefix}`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "سلام، امروزت رو بساز" }).waitFor();
  assert.equal(await page.evaluate(() => document.fonts.check("14px Vazirmatn")), true);
  const pwa = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    return {
      worker: navigator.serviceWorker.controller?.scriptURL,
      manifest: await (await fetch("./manifest.webmanifest")).json(),
      urls: (await (await caches.open("daftar-zendegi-man-shell-v1")).keys()).map((request) => request.url),
    };
  });
  assert.equal(pwa.worker, `${origin}${prefix}sw.js`);
  assert.equal(pwa.manifest.start_url, "./");
  assert.equal(pwa.urls.every((url) => url.startsWith(`${origin}${prefix}`)), true);
  assert.equal(pwa.urls.some((url) => url.endsWith("vazirmatn-arabic-400-normal.woff2")), true);
  const cdp = await context.newCDPSession(page);
  assert.deepEqual((await cdp.send("Page.getInstallabilityErrors")).installabilityErrors, []);

  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "سلام، امروزت رو بساز" }).waitFor();
  await page.locator(".main-action").click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("label.field").filter({ hasText: "عنوان فعالیت" }).locator("input").fill("ثبت آفلاین در گیت‌هاب پیجز");
  await dialog.getByRole("button", { name: "ذخیره اطلاعات" }).click();
  await page.getByText("ثبت آفلاین در گیت‌هاب پیجز").first().waitFor();
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByText("ثبت آفلاین در گیت‌هاب پیجز").first().waitFor();
  assert.deepEqual(errors, []);
  console.log("PASS: GitHub Pages project subpath, local font, PWA installability, scoped cache, offline reload and IndexedDB persistence.");
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.close(resolve));
}