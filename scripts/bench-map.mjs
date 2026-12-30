// Compare local production builds with the same Chromium, viewport and load.
// This is a measurement, not a pass threshold on shared machines.
import { chromium } from "@playwright/test";

const port = Number(process.argv[2] ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("Expected a local server port");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  await page.goto("http://localhost:" + port);
  await page.getByRole("button", { name: "Explore maps" }).click();
  await page
    .locator(".landscape img[data-current]")
    .evaluate((img) => img.decode());
  await page.waitForTimeout(1200);
  const results = await page.evaluate(async () => {
    const scroll = document.querySelector(".scrollMap");
    const canvas = document.querySelector(".landscape canvas");
    const initial = scroll.scrollTop;
    const sizes = new Set([canvas.width]);
    const intervals = [];
    let previous;
    let farthest = 0;
    for (let i = 0; i < 100; i++) {
      const time = await new Promise(requestAnimationFrame);
      if (previous !== undefined) intervals.push(time - previous);
      previous = time;
      sizes.add(canvas.width);
      farthest = Math.max(farthest, initial - scroll.scrollTop);
      scroll.scrollBy(0, i < 50 ? -22 : 22);
    }
    if (farthest < 1000) throw new Error("The map did not scroll");
    intervals.sort((a, b) => a - b);
    const mean = intervals.reduce((sum, n) => sum + n, 0) / intervals.length;
    return {
      meanMs: mean.toFixed(1),
      medianMs: intervals[49].toFixed(1),
      p95Ms: intervals[94].toFixed(1),
      bufferSizes: [...sizes],
    };
  });
  console.log(results);
} finally {
  await browser.close();
}
