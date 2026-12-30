import { test, expect } from "@playwright/test";
import { initial } from "../lib/game";

for (const day of [1, 7, 8]) {
  test(
    "first paint and playable board on January " + day,
    async ({ page }, info) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await page.clock.setFixedTime(new Date(2027, 0, day, 10));
      const festive = day <= 7;
      if (day === 1) await page.emulateMedia({ reducedMotion: "reduce" });
      // Hold the app bundle to inspect the actual exported HTML before React.
      let release!: () => void;
      const scripts = new Promise<void>((done) => {
        release = done;
      });
      await page.route("**/_next/static/**/*.js", async (route) => {
        await scripts;
        await route.continue();
      });
      try {
        await page.goto("/", { waitUntil: "commit" });
        const launch = page.getByRole("status", { name: "Loading Chessi" });
        await expect(launch).toBeVisible();
        await expect(page.locator("main")).toHaveAttribute("inert", "");
        await expect(
          page.getByRole("button", { name: "Start", exact: true }),
        ).toHaveCount(0);
        await expect(launch.locator(".launchGreeting")).toBeVisible({
          visible: festive,
        });
        if (festive) await expect(launch).toHaveAttribute("data-year", "2027");
        const knight = launch.locator(".launchKnight");
        await expect(knight).toHaveCSS(
          "background-image",
          festive ? /gold\.webp/ : /green\.webp/,
        );
        await knight.evaluate(async (el) => {
          const image = new Image();
          image.src = getComputedStyle(el).backgroundImage.split('"')[1];
          await image.decode();
        });
        if (day === 1)
          expect(
            await launch.evaluate(
              (el) => el.getAnimations({ subtree: true }).length,
            ),
          ).toBe(0);
        if (process.env.SNAPSHOTS && day !== 1) {
          await page.evaluate(() => document.fonts.ready);
          await page.screenshot({
            animations: "disabled",
            path:
              process.env.SNAPSHOTS +
              "/" +
              info.project.name +
              "/" +
              (festive ? "new-year" : "standard") +
              ".png",
          });
        }
      } finally {
        release();
      }
      await expect(page.locator(".launch")).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Start", exact: true }),
      ).toBeEnabled();
      await expect(page.locator(".yearBadge")).toHaveCount(festive ? 1 : 0);
      expect(errors).toEqual([]);
    },
  );
}

test("delayed equipped art holds the splash briefly and cannot trap the player", async ({
  page,
}) => {
  await page.addInitScript(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    { ...initial, owned: ["Jade"], pieces: "Jade" },
  );
  let release!: () => void;
  const piece = new Promise<void>((done) => {
    release = done;
  });
  await page.route("**/pieces/jade/wK.webp", async (route) => {
    await piece;
    await route.continue();
  });
  try {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(
      page.locator('.board img[src="/pieces/jade/wK.webp"]'),
    ).toHaveCount(1);
    await page.waitForTimeout(850);
    await expect(page.locator(".launch")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Start", exact: true }),
    ).toBeEnabled({ timeout: 5500 });
  } finally {
    release();
  }
  await page
    .locator('.board img[src="/pieces/jade/wK.webp"]')
    .evaluate((el) => (el as HTMLImageElement).decode());
  await expect(page.locator("main")).not.toHaveAttribute("inert", "");
});
