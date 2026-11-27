/**
 * Accessibility check (NFR-5): runs axe-core against the main pages at a
 * desktop and a phone width and fails on any WCAG 2.1 A/AA violation.
 *
 *   npm run build && npm run start      # in one terminal
 *   npm run check:a11y                  # in another (BASE_URL to override)
 */
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const pages = [
  "/",
  "/?q=xyz",
  "/courses/phys-101?week=1",
  "/courses/mbg-206?week=10",
  "/courses/beng-427",
  "/courses/math-151",
  "/courses/does-not-exist",
];

const browser = await chromium.launch();
let total = 0;
for (const width of [1280, 390]) {
  for (const path of pages) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    await page.goto(base + path, { waitUntil: "networkidle" });
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"])
      .exclude("iframe") // embedded YouTube players are third-party content
      .analyze();
    total += result.violations.length;
    console.log(`${width}px ${path}: ${result.violations.length} violation(s)`);
    for (const v of result.violations) {
      console.log(`  [${v.impact}] ${v.id}: ${v.help}`);
      for (const node of v.nodes.slice(0, 3)) console.log(`    ${node.target.join(" ")}`);
    }
    await context.close();
  }
}
await browser.close();
if (total > 0) process.exitCode = 1;
