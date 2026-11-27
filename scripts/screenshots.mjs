/**
 * Screenshots for the weekly report, saved in docs/screenshots/.
 *
 *   npm run build && npm run start      # in one terminal
 *   npm run screenshots                 # in another (BASE_URL to override)
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const out = "docs/screenshots";

const shots = [
  // Required for the Week 3 report
  { file: "homepage.png", path: "/", width: 1280, height: 900, fullPage: true },
  { file: "phys-101-week-1.png", path: "/courses/phys-101?week=1", width: 1280, height: 900, fullPage: true },
  { file: "phys-101-mobile.png", path: "/courses/phys-101?week=1", width: 390, height: 844, fullPage: false },
  // Extra evidence: search, restricted and syllabus-only courses
  { file: "homepage-search.png", path: "/", width: 1280, height: 800, fullPage: false, type: "phys101" },
  { file: "phys-101-mobile-full.png", path: "/courses/phys-101?week=1", width: 390, height: 844, fullPage: true },
  { file: "mbg-206-week-3.png", path: "/courses/mbg-206?week=3", width: 1280, height: 900, fullPage: true },
  { file: "beng-427-syllabus-only.png", path: "/courses/beng-427?week=2", width: 1280, height: 900, fullPage: false },
];

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
for (const shot of shots) {
  const context = await browser.newContext({
    viewport: { width: shot.width, height: shot.height },
    deviceScaleFactor: 2,
    locale: "en-US",
  });
  const page = await context.newPage();
  await page.goto(base + shot.path, { waitUntil: "networkidle" });
  if (shot.type) {
    await page.fill('input[type="search"]', shot.type);
    await page.waitForTimeout(200);
  }
  if (shot.fullPage) {
    // Scroll to the bottom and back so lazy-loaded video players appear.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 150));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
  }
  await page.screenshot({ path: `${out}/${shot.file}`, fullPage: shot.fullPage });
  console.log(`saved ${out}/${shot.file}`);
  await context.close();
}
await browser.close();
