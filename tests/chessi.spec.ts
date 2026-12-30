import { test, expect, type Page } from "@playwright/test";
import { initial, match } from "../lib/game";
function ui(page: Page) {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const square = (id: string) => page.locator('[data-square="' + id + '"]');
  async function snap(name: string) {
    if (!process.env.SNAPSHOTS) return;
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(750);
    await page.screenshot({
      path: process.env.SNAPSHOTS + "/" + name + ".png",
      fullPage: true,
    });
  }
  async function start() {
    await page.goto("/");
    await expect(button("Solve Puzzles")).toBeEnabled();
  }
  return { button, square, snap, start };
}
test("clean solve, review and progress survive a reload", async ({ page }) => {
  const { button, square, snap, start } = ui(page);
  await start();
  await snap("01-puzzles");
  await square("f3").click();
  await expect(page.locator(".capture").first()).toBeVisible();
  await snap("02-selection");
  await square("f7").click();
  await expect(square("d8")).toHaveAttribute("aria-label", "d8 black king");
  await snap("03-reply");
  await square("f7").dragTo(square("d7"));
  await expect(page.getByText("Puzzle solved!")).toBeVisible();
  await expect(page.getByText("+15 Elo · +100 points · +25 XP")).toBeVisible();
  await snap("04-solved");
  await button("Review").click();
  await button("Next move").click();
  await expect(page.locator("dialog [data-square=f7]")).toHaveAttribute(
    "aria-label",
    "f7 white queen",
  );
  await snap("05-review");
  await button("Close").click();
  await button("Next puzzle").click();
  await expect(page.getByText("Black to move")).toBeVisible();
  await snap("06-black");
  await page.reload();
  await expect(page.getByText("1,015").first()).toBeVisible();
  await expect(page.getByText("Black to move")).toBeVisible();
  await button("Stats").click();
  await page.locator("summary").click();
  await snap("07-statistics");
  await expect(page.getByText("Solution: Qxf7+ Kd8 Qxd7#")).toBeVisible();
});
test("Stockfish evaluates a miss and the player can retry", async ({
  page,
}) => {
  const { button, square, snap, start } = ui(page);
  const requests: string[] = [];
  page.on("request", (req) => requests.push(req.url()));
  await start();
  await square("e5").click();
  await square("c6").click();
  await expect(page.locator(".coach")).toContainText("Bxc6", {
    timeout: 30000,
  });
  expect(requests.some((url) => url.includes(".wasm"))).toBe(true);
  expect(
    requests.every((url) => url.startsWith("http://localhost:3000/")),
  ).toBe(true);
  await snap("08-stockfish");
  await button("Try again").click();
  await button("Hint").click();
  await expect(square("f3")).toHaveClass(/hint/);
  await snap("09-hint");
  await button("Show move").click();
  await expect(square("f7")).toHaveClass(/hint/);
  await snap("10-show-move");
  await square("f3").press("Enter");
  await square("f7").press("Enter");
  await expect(square("d8")).toHaveAttribute("aria-label", "d8 black king");
  await square("f7").click();
  await square("d7").click();
  await expect(page.getByText("-17 Elo · +25 points · +10 XP")).toBeVisible();
  await snap("11-assisted");
});
test("map navigation, settings, focus, skip and mobile", async ({ page }) => {
  const { button, square, snap, start } = ui(page);
  await start();
  await button("Stage 3 locked").click();
  await snap("12-locked-stage");
  await button("Stage 3 locked").click();
  await button("Map").click();
  await snap("13-map");
  await button("Next world").click();
  await expect(page.getByText("Frostpeak Pass")).toBeVisible();
  await snap("14-winter");
  await button("Next world").click();
  await expect(page.getByText("Amber Hills")).toBeVisible();
  await snap("15-amber");
  await button("Close").click();
  await button("Mute sound").click();
  await button("Settings").click();
  await snap("16-settings");
  await page.getByLabel("Board theme").selectOption("Ocean");
  await page.getByLabel("Coordinates").uncheck();
  await button("Close").click();
  await button("Flip board").click();
  await expect(page.locator(".square").first()).toHaveAttribute(
    "data-square",
    "h1",
  );
  await snap("17-flipped-ocean");
  await button("Focus mode").click();
  await snap("18-focus");
  await button("Exit focus mode").click();
  await button("Settings").click();
  await page.getByLabel("Board theme").selectOption("Walnut");
  await button("Close").click();
  await page.reload();
  await expect(button("Enable sound")).toBeVisible();
  await expect(square("a8")).toHaveText("");
  await snap("19-walnut");
  await button("Solve Puzzles").click();
  await button("Skip").click();
  await snap("20-skip");
  await button("Skip puzzle").click();
  await expect(
    page.locator("header").getByText("983", { exact: true }),
  ).toBeVisible();
  await snap("21-skipped");
  await page.evaluate(() => localStorage.clear());
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(button("Solve Puzzles")).toBeEnabled();
  await snap("22-mobile");
  await button("Map").click();
  await snap("27-mobile-map");
  await button("Close").click();
  await button("Solve Puzzles").click();
  await snap("28-mobile-controls");
  await button("Stats").click();
  await snap("23-empty-stats");
  await button("Close").click();
  for (const width of [320, 390, 768, 915, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});
test("underpromotion selector and queen promotion", async ({ page }) => {
  const s = {
    ...initial,
    rating: 1190,
    history: [
      {
        id: "slBiS",
        outcome: "clean" as const,
        points: 100,
        xp: 25,
        delta: 15,
      },
    ],
  };
  expect(match(s).id).toBe("JNCFh");
  await page.addInitScript(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    s,
  );
  const { button, square, start, snap } = ui(page);
  await start();
  await square("d7").click();
  await square("d8").click();
  await snap("24-promotion");
  await button("Promote to queen").click();
  await expect(square("d8")).toHaveAttribute("aria-label", "d8 black queen");
});
test("stage 15 map and local-only progress", async ({ page, browser }) => {
  const { snap, button } = ui(page);
  await page.goto("/");
  await page.evaluate(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    { ...initial, solved: 14, xp: 1450 },
  );
  await page.reload();
  await expect(button("Stage 15 current")).toBeVisible();
  await snap("25-map-stage-15");
  await button("View journey").click();
  await expect(page.getByText("14 / 20 stages complete")).toBeVisible();
  await snap("26-journey");
  const guest = await browser.newPage();
  await guest.goto("http://localhost:3000");
  await expect(ui(guest).button("Stage 1 current")).toBeVisible();
  await expect(guest.getByText("0 XP", { exact: true })).toBeVisible();
  await guest.close();
});
test("closing during engine analysis preserves the first miss", async ({
  page,
}) => {
  const { square, start, snap } = ui(page);
  await page.route("**/engine/*.js", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 4000));
    await route.abort();
  });
  await start();
  await square("e5").click();
  await square("c6").click();
  await expect(page.getByText("Analyzing move…")).toBeVisible();
  await snap("29-analysis");
  await page.reload();
  await expect(ui(page).button("Solve Puzzles")).toBeEnabled();
  await square("f3").click();
  await square("f7").click();
  await expect(square("d8")).toHaveAttribute("aria-label", "d8 black king");
  await square("f7").click();
  await square("d7").click();
  await expect(page.getByText("-17 Elo · +25 points · +10 XP")).toBeVisible();
});
