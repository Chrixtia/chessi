import { test, expect, type Page } from "@playwright/test";
import { initial, match } from "../lib/game";
import { worlds } from "../components/Journey";
function ui(page: Page) {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const square = (id: string) => page.locator('[data-square="' + id + '"]');
  async function snap(name: string, selector?: string) {
    if (!process.env.SNAPSHOTS) return;
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(380);
    const path = process.env.SNAPSHOTS + "/" + name + ".png";
    if (selector) await page.locator(selector).screenshot({ path });
    else await page.screenshot({ path, fullPage: true });
  }
  async function start() {
    await page.goto("/");
    await expect(button("Hint")).toBeEnabled();
  }
  async function solve() {
    await square("f3").click();
    await square("f7").click();
    await expect(square("d8")).toHaveAttribute("aria-label", "d8 black king");
    await square("f7").dragTo(square("d7"));
    await expect(button("Next puzzle")).toBeEnabled();
    await page.waitForTimeout(1250);
  }
  return { button, square, snap, start, solve };
}
test("solve by click and drag, advance the pawn, keep history private", async ({
  page,
}) => {
  const { button, square, snap, start } = ui(page);
  await start();
  await expect(page.locator("nav,footer,header")).toHaveCount(0);
  await expect(page.getByText(/skip|show move|review|solution/i)).toHaveCount(
    0,
  );
  const pieces = await page
    .locator(".board img.piece")
    .evaluateAll(async (images) => {
      await Promise.all(
        images.map((img) => (img as HTMLImageElement).decode()),
      );
      return Array.from(
        new Set(images.map((img) => img.getAttribute("src"))),
      ).sort();
    });
  expect(pieces).toEqual(
    ["b", "w"].flatMap((side) =>
      [..."BKNPQR"].map((piece) => `/merida/${side}${piece}.svg`),
    ),
  );
  await expect(page.locator(".turnDisc img")).toHaveAttribute(
    "src",
    "/merida/wP.svg",
  );
  await snap("01-puzzles");
  await snap("02-board", ".board");
  await snap("03-journey", "aside");
  await square("f3").click();
  await expect(page.locator(".capture").first()).toBeVisible();
  await snap("04-selection");
  await square("f7").click();
  await expect(square("d8")).toHaveAttribute("aria-label", "d8 black king");
  await snap("05-reply");
  await square("f7").dragTo(square("d7"));
  await expect(page.getByText("+15 Elo · +100 points · +25 XP")).toBeVisible();
  await expect(button("Stage 2 current")).toBeVisible();
  await page.waitForTimeout(1300);
  await snap("06-solved");
  await button("Next puzzle").click();
  await expect(page.getByText("Black to move")).toBeVisible();
  await expect(page.locator(".turnDisc img")).toHaveAttribute(
    "src",
    "/merida/bP.svg",
  );
  await snap("07-black");
  await page.reload();
  await expect(page.getByText("Black to move")).toBeVisible();
  await expect(button("Stage 2 current")).toBeVisible();
  await button("Statistics").click();
  await page.locator("summary").click();
  await expect(page.locator("dialog")).not.toContainText(/Qxf7|solution|Qxd7/i);
  await snap("08-statistics");
});
test("a miss gives local feedback, forces a retry and never reveals the destination", async ({
  page,
}) => {
  const { button, square, snap, start } = ui(page);
  const requests: string[] = [];
  page.on("request", (req) => requests.push(req.url()));
  await start();
  await square("e5").click();
  await square("c6").click();
  await expect(page.locator(".feedback")).toContainText("Bxc6", {
    timeout: 30000,
  });
  expect(requests.some((url) => url.includes(".wasm"))).toBe(true);
  expect(
    requests.every((url) => url.startsWith("http://localhost:3000/")),
  ).toBe(true);
  await snap("09-stockfish");
  await expect(button("Next puzzle")).toHaveCount(0);
  await button("Retry").click();
  await expect(square("e5")).toHaveAttribute("aria-label", "e5 white knight");
  await button("Hint").click();
  await expect(page.locator(".hint")).toHaveCount(0);
  await snap("10-idea");
  await button("Piece hint").click();
  await expect(square("f3")).toHaveClass(/hint/);
  await expect(page.locator(".hint")).toHaveCount(1);
  await expect(page.locator(".feedback")).not.toContainText(/f7|d7/i);
  await snap("11-piece-hint");
  await square("f3").press("Enter");
  await square("f7").press("Enter");
  await expect(square("d8")).toHaveAttribute("aria-label", "d8 black king");
  await square("f7").click();
  await square("d7").click();
  await expect(page.getByText("-17 Elo · +25 points · +10 XP")).toBeVisible();
  await page.waitForTimeout(1300);
  await snap("12-assisted");
});
test("settings, focus, and phone play", async ({ page }) => {
  const { button, square, snap, start, solve } = ui(page);
  await start();
  await button("Settings").click();
  await snap("13-settings");
  await page.getByLabel("Board theme").selectOption("Ocean");
  await page.getByLabel("Coordinates").uncheck();
  await page.getByLabel("Sound effects").uncheck();
  await button("Close").click();
  await button("Flip board").click();
  await expect(page.locator(".square").first()).toHaveAttribute(
    "data-square",
    "h1",
  );
  await snap("14-flipped-ocean");
  await button("Settings").click();
  await page.getByLabel("Hide map").check();
  await page.getByLabel("Board theme").selectOption("Walnut");
  await button("Close").click();
  await page.reload();
  await expect(button("Hint")).toBeEnabled();
  await expect(square("a8")).toHaveText("");
  await expect(button("Explore maps")).not.toBeVisible();
  await snap("15-focus-walnut");
  await page.evaluate(() => localStorage.clear());
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(button("Hint")).toBeEnabled();
  await snap("16-phone");
  await button("Statistics").click();
  await snap("17-empty-stats");
  await button("Close").click();
  await solve();
  await snap("18-phone-solved");
  await button("Explore maps").click();
  await snap("19-phone-map");
  await button("Close").click();
  for (const width of [320, 390, 768, 815, 915, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});
test("every biome has its own image and the selector wraps", async ({
  page,
}) => {
  const { button, snap, start } = ui(page);
  await start();
  await button("Stage 3 locked").click();
  await snap("20-locked");
  await button("Explore maps").click();
  expect(worlds).toHaveLength(15);
  for (const [i, [title]] of worlds.entries()) {
    const image = "world-" + String(i + 1).padStart(2, "0");
    await expect(page.locator("dialog .worldTitle")).toContainText(title);
    await page.locator("dialog .landscape").evaluate(async (el, file) => {
      const url = getComputedStyle(el).backgroundImage.split('"')[1];
      if (!url.includes(file)) throw new Error("Missing terrain " + file);
      const img = new Image();
      img.src = url;
      await img.decode();
    }, image);
    await snap(
      "map-" +
        String(i + 1).padStart(2, "0") +
        "-" +
        title.replaceAll(" ", "-"),
      "dialog",
    );
    await button("Next map").click();
  }
  await expect(page.locator("dialog .worldTitle")).toContainText(worlds[0][0]);
});
test("twentieth solve unlocks map two and other browsers stay at one", async ({
  page,
  browser,
}) => {
  const { button, snap, solve, start } = ui(page);
  await page.addInitScript(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    { ...initial, solved: 19, xp: 475 },
  );
  await start();
  await expect(button("Stage 20 current")).toBeVisible();
  await snap("21-stage-20");
  await solve();
  await expect(page.locator(".worldTitle")).toContainText("Cactus Canyon");
  await expect(page.getByText("Cactus Canyon unlocked!")).toBeVisible();
  await snap("22-unlocked");
  const guest = await browser.newPage();
  await guest.goto("http://localhost:3000");
  await expect(ui(guest).button("Stage 1 current")).toBeVisible();
  await expect(guest.locator(".worldTitle")).toContainText("Pinecrest");
  await guest.close();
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
  await expect(page.locator(".promotion img")).toHaveCount(4);
  await expect(button("Promote to queen").locator("img")).toHaveAttribute(
    "src",
    "/merida/wQ.svg",
  );
  await snap("23-promotion");
  await button("Promote to queen").click();
  await expect(square("d8")).toHaveAttribute("aria-label", "d8 black queen");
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
  await expect(page.getByText("Checking your move…")).toBeVisible();
  await snap("24-analysis");
  await page.reload();
  await expect(ui(page).button("Hint")).toBeEnabled();
  await square("f3").click();
  await square("f7").click();
  await expect(square("d8")).toHaveAttribute("aria-label", "d8 black king");
  await square("f7").click();
  await square("d7").click();
  await expect(page.getByText("-17 Elo · +25 points · +10 XP")).toBeVisible();
});
