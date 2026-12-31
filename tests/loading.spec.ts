import { test, expect } from "@playwright/test";
import { initial } from "../lib/game";
import { seedMotion } from "./fixture";

for (const day of [-1, 1, 7, 8]) {
  test(
    "first paint and playable board on " +
      (day === -1 ? "December 30" : "January " + day),
    async ({ page }, info) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await page.clock.setFixedTime(new Date(2027, 0, day, 10));
      const festive = day <= 7;
      if (day === 1) await seedMotion(page, "reduced");
      if (day === 7) await page.emulateMedia({ reducedMotion: "reduce" });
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
        await expect(launch).not.toHaveCSS(
          "background-image",
          /radial-gradient/,
        );
        await expect(page.locator("main")).toHaveAttribute("inert", "");
        await expect(
          page.getByRole("button", { name: "Start", exact: true }),
        ).toHaveCount(0);
        await expect(launch.locator(".launchGreeting")).toBeVisible({
          visible: festive,
        });
        if (festive) await expect(launch).toHaveAttribute("data-year", "2027");
        await expect(launch.locator("strong")).toHaveText("Chessi");
        const letters = launch.locator("strong span");
        await expect(letters).toHaveCount(6);
        await expect(letters.last()).toHaveCSS(
          "animation-name",
          day === 1 ? "none" : "letter-land",
        );
        await expect(launch.locator(".launchKnight")).toHaveCount(0);
        await expect(launch.locator(".launchMeter")).toBeVisible();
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

test("delayed equipped art cannot trap the player", async ({ page }) => {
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

test("the splash fills for 0.8 seconds before the pieces land", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (!document.querySelector(".launch[data-revealing]")) {
        performance.mark("chessi-launch");
        return;
      }
      // Capture the reveal before getAnimations forces style and layout.
      const startTime = performance.now();
      const sections = [".identity", ".player", ".console", ".controls"];
      performance.mark("homeMotion", {
        detail: sections.map(
          (selector) =>
            document.querySelector(selector)!.getAnimations({ subtree: true })
              .length > 0,
        ),
      });
      performance.mark("reveal", {
        startTime,
        detail: document
          .querySelector(".board")!
          .getAnimations({ subtree: true })
          .filter((anim) => !(anim instanceof CSSTransition))
          .map((anim) =>
            anim instanceof CSSAnimation ? anim.animationName : "other",
          ),
      });
      observer.disconnect();
    });
    observer.observe(document, {
      attributes: true,
      subtree: true,
      attributeFilter: ["data-loading", "data-revealing"],
    });
  });
  // A delayed app bundle must not extend the 0.8-second splash.
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/_next/static/**/*.js", async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  try {
    await expect(page.locator(".launchMeter span")).toHaveCSS(
      "animation-duration",
      "0.8s",
    );
    await expect(page.locator(".launch")).toHaveAttribute(
      "data-revealing",
      "true",
    );
    await expect(page.locator("main")).toHaveAttribute("inert", "");
    expect(
      await page.evaluate(
        () =>
          (performance.getEntriesByName("reveal")[0] as PerformanceMark).detail,
      ),
    ).toEqual(Array(32).fill("launch-land"));
    expect(
      await page.evaluate(
        () =>
          (performance.getEntriesByName("homeMotion")[0] as PerformanceMark)
            .detail,
      ),
    ).toEqual([true, true, true, true]);
    const duration = await page.evaluate(
      () => performance.measure("intro", "chessi-launch", "reveal").duration,
    );
    expect(duration).toBeGreaterThanOrEqual(798);
    expect(duration).toBeLessThan(1300);
  } finally {
    release();
  }
  const piece = page.locator(".square .piece").first();
  await expect(
    page.getByRole("button", { name: "Start", exact: true }),
  ).toBeEnabled();
  await expect(piece).toHaveCSS("animation-name", "none");
  await expect(page.locator("main")).not.toContainText("Stockfish 18");
});

test("the entrance plays without User Timing marks or media query listeners", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(performance, "mark", { value: undefined });
    const match = window.matchMedia.bind(window);
    window.matchMedia = (query) =>
      query.includes("prefers-reduced-motion")
        ? ({ matches: false } as MediaQueryList)
        : match(query);
    let landed = 0;
    document.addEventListener("animationstart", ({ animationName }) => {
      if (animationName === "launch-land")
        document.documentElement.dataset.landed = String(++landed);
    });
  });
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Start", exact: true }),
  ).toBeEnabled();
  await expect(page.locator("html")).toHaveAttribute("data-landed", "32");
  expect(errors).toEqual([]);
});
