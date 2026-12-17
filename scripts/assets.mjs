/**
 * Generates static brand assets:
 *   apps/web/app/apple-icon.png  (180×180)
 *   apps/web/public/og.png       (1200×630 social preview)
 *
 * Run against a running server:  node scripts/assets.mjs
 */
import { chromium } from "playwright";
import { mkdir, readFile } from "node:fs/promises";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
await mkdir("apps/web/public", { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });

// ── apple touch icon ─────────────────────────────────────────────────────────
{
  const svg = await readFile("apps/web/app/icon.svg", "utf8");
  const context = await browser.newContext({ viewport: { width: 180, height: 180 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.setContent(
    `<html><body style="margin:0;background:#F5F2EA"><div style="width:180px;height:180px;display:grid;place-items:center">${svg.replace(
      "<svg ",
      '<svg width="164" height="164" ',
    )}</div></body></html>`,
  );
  await page.screenshot({ path: "apps/web/app/apple-icon.png" });
  await context.close();
  console.log("apps/web/app/apple-icon.png");
}

// ── Open Graph card: the real landing hero, cropped to 1200×630 ──────────────
{
  const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({
    content: `
      header, footer { display: none !important; }
      main > div > section:not(:first-child) { display: none !important; }
      main > div > section:first-child {
        min-height: 630px !important;
        display: flex !important;
        align-items: center !important;
        padding-top: 0 !important;
        padding-bottom: 0 !important;
      }
      main > div > section:first-child > div { width: 100%; gap: 12px !important; }
      html { scroll-behavior: auto !important; }
    `,
  });
  await page.waitForTimeout(500);
  // drop the age gate if it is showing
  const gate = page.getByRole("button", { name: /18 or older/i });
  if (await gate.count()) await gate.click().catch(() => {});
  await page.waitForTimeout(200);
  await page.screenshot({ path: "apps/web/public/og.png" });
  await context.close();
  console.log("apps/web/public/og.png");
}

await browser.close();
