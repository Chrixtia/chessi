import { seededProfile, seedMotion } from "./fixture";
import { test, expect, type Page } from "@playwright/test";
import { initial, match } from "../lib/game";
import { worlds } from "../lib/trail";

// These tests intercept individual asset requests. The offline suite runs with a real worker.
test.use({ storageState: seededProfile, serviceWorkers: "block" });

function ui(page: Page) {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const square = (id: string) => page.locator('[data-square="' + id + '"]');
  async function snap(name: string, delay = 380) {
    if (!process.env.SNAPSHOTS) return;
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(delay);
    const path =
      process.env.SNAPSHOTS +
      "/" +
      test.info().project.name +
      "/" +
      name +
      ".png";
    await page.screenshot({ path, fullPage: true });
  }
  async function start() {
    await page.goto("/");
    await button("Start").click();
    await expect(button("Hint")).toBeEnabled();
  }
  async function solve() {
    await square("f3").click();
    await square("f7").click();
    await expect(square("d8")).toHaveAttribute("aria-label", "d8 black king");
    await expect(square("f7")).toBeEnabled();
    await square("f7").dragTo(square("d7"));
    await expect(button("Next puzzle")).toBeEnabled();
    await page.waitForTimeout(1250);
  }
  return { button, square, snap, start, solve };
}
test("solve by click and drag, advance the pawn, keep history private", async ({
  page,
}) => {
  const { button, square, snap } = ui(page);
  const capture = Boolean(process.env.SNAPSHOTS);
  const now = Date.now();
  if (capture) await page.clock.install({ time: now });
  await page.goto("/");
  await expect(button("Start")).toBeEnabled();
  await expect(page.locator(".board img.piece")).toHaveCount(32);
  await expect(square("e1")).toHaveAttribute("aria-label", "e1 white king");
  await expect(square("e8")).toHaveAttribute("aria-label", "e8 black king");
  await expect(page.locator(".marked")).toHaveCount(0);
  await snap("00-start");
  await button("Start").click();
  await expect(button("Hint")).toBeEnabled();
  await expect(square("e4")).toHaveAttribute("aria-label", "e4 black knight");
  await expect(page.locator(".journey")).toHaveCount(0);
  await expect(page.locator("header")).toContainText("Chessi");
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

  await square("f3").click();
  await expect(page.locator(".capture").first()).toBeVisible();
  await snap("02-selection");
  // Freeze short transitions for deterministic captures on slow renderers.
  if (capture)
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 300);
  await square("f7").click();
  if (capture) {
    await page.clock.runFor(320);
    await expect(page.getByText("Good move!")).toBeVisible();
    await snap("03-reply", 0);
    await page.clock.runFor(600);
  }
  await expect(square("d8")).toHaveAttribute("aria-label", "d8 black king");
  await snap("04-continuation");
  await expect(square("f7")).toBeEnabled();
  await square("f7").dragTo(square("d7"));
  await expect(page.locator(".mapCard .eloChange")).toHaveText("+378 Elo");
  await expect(page.locator(".mapCard")).toContainText("+4 gems");
  await expect(page.locator(".mapCard")).toContainText("+25 XP");
  await expect(button("Stage 2 current")).toBeVisible();
  if (capture) {
    await page.clock.runFor(830);
    await snap("05-hop", 0);
    await page.clock.resume();
  }
  await page.waitForTimeout(1400);
  await snap("06-solved");
  await expect(page.locator(".board,dialog")).toHaveCount(0);
  await expect(page.locator(".walker")).toBeVisible();
  await button("Next puzzle").click();
  await expect(page.getByText("White to move")).toBeVisible();
  await expect(page.locator(".turnDisc img")).toHaveAttribute(
    "src",
    "/merida/wP.svg",
  );
  await snap("07-next");
  await page.reload();
  await button("Explore maps").click();
  await expect(button("Stage 2 current")).toBeVisible();
  await button("Back to start").click();
  await button("Continue").click();
  await expect(page.getByText("White to move")).toBeVisible();
  await button("Statistics").click();
  await snap("08-stats-overview");
  await page.locator("summary").click();
  await expect(page.locator("dialog")).not.toContainText(/Qxf7|solution|Qxd7/i);
  await snap("08-statistics");
});
test("the queen slides, the king replies and falls before the journey opens", async ({
  page,
}) => {
  const { start, square, button } = ui(page);
  await start();
  // Observe rendered frames, including the king's sideways resting pose.
  const frames = page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const seen = new Set<string>();
        function sample() {
          for (const id of ["f7", "d8", "d7"]) {
            const image = document.querySelector(`[data-square="${id}"] img`);
            if (!image) continue;
            const matrix = new DOMMatrix(getComputedStyle(image).transform);
            if (
              Math.abs(matrix.e) + Math.abs(matrix.f) > 1 &&
              Math.abs(matrix.b) < 0.01
            )
              seen.add(id);
            if (id === "d8" && Math.abs(matrix.a) < 0.01 && matrix.b > 0.99)
              seen.add("down");
          }
          if (document.querySelector(".journey")) resolve([...seen]);
          else requestAnimationFrame(sample);
        }
        sample();
      }),
  );
  for (const id of ["f3", "f7", "f7", "d7"]) await square(id).click();
  await expect(button("Next puzzle")).toBeVisible();
  expect(await frames).toEqual(["f7", "d8", "d7", "down"]);
});

test("a winning capture without mate leaves the king standing", async ({
  page,
}) => {
  const s = {
    ...initial,
    placementSeed: 47,
    rating: 953,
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
  expect(match(s).id).toBe("g2uTF");
  await page.addInitScript(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    s,
  );
  const { start, square, button } = ui(page);
  await start();
  for (const id of ["d3", "h7", "d2", "d4"]) await square(id).click();
  await expect(page.getByText("Solved!", { exact: true })).toBeVisible();
  await expect(square("h7").locator("img")).toHaveCSS("transform", "none");
  await expect(button("Next puzzle")).toBeVisible();
});

test("a miss fails once and the second hint reveals only the current move", async ({
  page,
}) => {
  const { button, square, snap, start } = ui(page);
  const requests: string[] = [];
  page.on("request", (req) => requests.push(req.url()));
  await start();
  await square("e5").click();
  await square("c6").click();
  await expect(page.getByTitle("Puzzle Elo")).toContainText("≈693");
  await expect(page.locator(".training .eloChange")).toHaveText("−307 Elo");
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
  await expect(page.locator(".hint")).toHaveCount(1);
  await expect(square("f3")).toHaveClass(/hint/);
  await expect(page.locator(".moveArrow")).toHaveCount(0);
  await expect(page.locator(".feedback")).not.toContainText("f7");
  await snap("10-idea");
  await button("Hint").click();
  await expect(button("Hint")).toBeDisabled();
  await expect(square("f3")).toHaveClass(/hint/);
  await expect(page.locator(".hint")).toHaveCount(2);
  await expect(square("f7")).toHaveClass(/hint/);
  await expect(page.locator(".moveArrow")).toBeVisible();
  await expect(page.locator(".feedback")).toContainText("Move f3 → f7");
  await expect(page.locator(".feedback")).not.toContainText("d7");
  await snap("11-piece-hint");
  await square("f3").press("Enter");
  await square("f7").press("Enter");
  await expect(square("d8")).toHaveAttribute("aria-label", "d8 black king");
  await square("f7").click();
  await square("d7").click();
  await expect(page.locator(".mapCard .eloChange")).toHaveText("−307 Elo");
  await expect(page.locator(".mapCard")).not.toContainText("+0");
  await page.waitForTimeout(1300);
  await expect(button("Stage 1 current")).toBeVisible();
  await expect(page.locator(".mapXP")).toContainText("0 / 25 XP");
  await expect(page.locator(".mapXP")).not.toContainText("to hop");
  await snap("12-assisted");
  await button("Statistics").click();
  await page.locator("summary").click();
  await expect(page.locator("details")).toContainText("Stockfish");
  await snap("12-engine-stats");
});
test("settings, board themes and responsive layout", async ({ page }) => {
  const { button, square, snap, start } = ui(page);
  await start();
  await button("Settings").click();
  const socials = page.getByRole("region", { name: "Connect with Chrixtia" });
  await expect(socials.getByRole("link")).toHaveCount(4);
  for (const [name, url] of [
    ["Instagram", "https://www.instagram.com/chrixtia_/"],
    ["GitHub", "https://github.com/chrixtia"],
    ["X", "https://x.com/Chrixtia_"],
    ["Facebook", "https://www.facebook.com/chrixtian.v/"],
  ]) {
    const link = socials.getByRole("link", {
      name: new RegExp("^" + name + " "),
    });
    await expect(link).toHaveAttribute("href", url);
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
  await snap("13-settings");
  await page.getByLabel("Board color").selectOption("Ocean");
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

  await page.getByLabel("Board color").selectOption("Walnut");
  await button("Close").click();
  await page.reload();
  await button("Continue").click();
  await expect(button("Hint")).toBeEnabled();
  await expect(square("a8")).toHaveText("");
  await expect(button("Explore maps")).not.toBeVisible();
  await snap("15-walnut");
  await button("Statistics").click();
  await snap("16-empty-stats");
  await button("Close").click();
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [820, 1180],
    [568, 320],
    [800, 600],
    [815, 800],
    [844, 390],
    [915, 800],
    [1024, 800],
    [1280, 720],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    const bounds = async (selector: string) =>
      (await page.locator(selector).boundingBox())!;
    const board = await bounds(".board");
    const header = await bounds("header");
    const player = await bounds(".player");
    const controls = await bounds("aside .controls");
    const feedback = await bounds(".console");
    expect(header.y + header.height).toBeLessThan(player.y);
    expect(feedback.y + feedback.height).toBeLessThan(controls.y);
    expect(controls.y + controls.height).toBeLessThanOrEqual(height);
    if (width > height || width > 960) {
      expect(player.x).toBeGreaterThan(board.x + board.width);
      expect(player.y).toBeCloseTo(board.y, 0);
      expect(feedback.y).toBeGreaterThan(player.y + player.height);
    } else {
      expect(player.y + player.height).toBeLessThan(board.y);
      expect(board.y + board.height).toBeLessThan(feedback.y);
      expect(board.x).toBeGreaterThanOrEqual(12);
      expect(controls.width).toBeCloseTo(board.width, 0);
    }
    expect(
      await page.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});
test("every biome has its own image and the selector wraps", async ({
  page,
}) => {
  const { button, snap } = ui(page);
  await page.goto("/");
  await button("Explore maps").click();
  const stage = button("Stage 3 locked");
  // During the transition the root snapshot covers the map. Retrying a
  // click can scroll the globe far enough to move this stage out of view.
  await expect
    .poll(() =>
      stage.evaluate((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return el.contains(
          document.elementFromPoint(x + width / 2, y + height / 2),
        );
      }),
    )
    .toBe(true);
  await stage.click();
  await expect(page.getByRole("status")).toContainText("50 XP");
  await snap("17-locked");
  await expect(
    page.getByRole("button", { name: /^(Previous|Next) square$/ }),
  ).toHaveCount(0);
  const map = page.locator(".scrollMap");
  const scrollTop = () => map.evaluate((el) => el.scrollTop);
  const { width, height } = page.viewportSize()!;
  const x = Math.round(width / 2);
  // Start on the terrain, then reverse over the fixed result card.
  async function scroll(y: number, distance: number) {
    if (test.info().project.name === "desktop") {
      await page.mouse.move(x, y);
      await page.mouse.wheel(0, distance);
      return;
    }
    const client = await page.context().newCDPSession(page);
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y }],
    });
    for (let i = 1; i <= 6; i++) {
      await client.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: y - Math.round((distance * i) / 6) }],
      });
    }
    // Hold the finger still before release so momentum doesn't affect the next gesture.
    await page.waitForTimeout(180);
    await client.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await client.detach();
  }
  const terrain = page.locator(".landscape canvas");
  const pixels = () =>
    terrain.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  const beforeRoll = await pixels();
  const initialTop = await scrollTop();
  await scroll(Math.round(height * 0.36), -280);
  await expect.poll(scrollTop).toBeLessThan(initialTop - 200);
  await expect(page.getByRole("status")).toHaveText(/Stage [3-9] of 20/);
  expect((await pixels()) !== beforeRoll).toBe(true);
  await snap("18-scrolled");
  const before = await scrollTop();
  await scroll(height - 155, 110);
  await expect.poll(scrollTop).toBeGreaterThan(before + 50);
  await button("Find my pawn").click();
  await expect(page.getByRole("status")).toContainText("Stage 1 of");
  await expect(page.locator("dialog")).toHaveCount(0);
  expect(worlds).toHaveLength(15);
  for (const [i, [title]] of worlds.entries()) {
    const image = "world-" + String(i + 1).padStart(2, "0");
    await expect(page.locator(".worldTitle")).toContainText(title);
    await page
      .locator(".landscape img[data-current]")
      .evaluate(async (img: HTMLImageElement, file) => {
        if (!img.src.includes(file)) throw new Error("Missing terrain " + file);
        await img.decode();
      }, image);
    await snap(
      "map-" +
        String(i + 1).padStart(2, "0") +
        "-" +
        title.replaceAll(" ", "-"),
      650,
    );
    if (i === worlds.length - 1) {
      await map.evaluate((el) => (el.scrollTop = 0));
      await expect(page.getByText("End of map", { exact: true })).toBeVisible();
      await expect(page.getByTitle("Travel to Pinecrest")).toHaveCount(0);
      await expect(button("Stage 20 locked")).toBeVisible();
    }
    await button("Next map").click();
  }
  await expect(page.locator(".worldTitle")).toContainText(worlds[0][0]);
});
test("500 XP unlocks map two and other browsers stay at one", async ({
  page,
  browser,
}) => {
  const { button, snap, solve } = ui(page);
  await page.addInitScript(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    { ...initial, solved: 31, xp: 475 },
  );
  await page.goto("/");
  await button("Explore maps").click();
  await expect(button("Stage 20 current")).toBeVisible();
  await snap("21-stage-20");
  const scroll = page.locator(".scrollMap");
  const canvas = page.locator(".landscape canvas");
  const globe = await canvas.elementHandle();
  const stage = button("Stage 20 current");
  const startY = (await stage.boundingBox())!.y;
  const destination = button("Stage 1 locked");
  await expect(destination).toBeVisible();
  // Both sides of the seam remain on the same globe when rolling forward
  // and back. The stage should advance continuously through the midpoint.
  await scroll.evaluate((el) => el.scrollBy(0, -55));
  await expect(page.locator(".worldTitle")).toContainText("Cactus Canyon");
  const midY = (await stage.boundingBox())!.y;
  expect(midY).toBeGreaterThan(startY);
  await scroll.evaluate((el) => el.scrollBy(0, -55));
  await expect
    .poll(async () => (await stage.boundingBox())!.y)
    .toBeGreaterThan(midY + 10);
  expect(await globe!.evaluate((el) => el.isConnected)).toBe(true);
  await scroll.evaluate((el) => el.scrollBy(0, 110));
  await expect
    .poll(async () => (await stage.boundingBox())!.y)
    .toBeCloseTo(startY, 0);
  await button("Back to start").click();
  await button("Start").click();
  const flight = page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const seen = new Set<string>();
        function sample() {
          const pawn = document.querySelector(".walker");
          const terrain = document.querySelector(".landscape");
          if (pawn && terrain) {
            const rect = terrain.getBoundingClientRect();
            const left =
              (pawn.getBoundingClientRect().x +
                pawn.getBoundingClientRect().width / 2 -
                rect.x) /
              rect.width;
            const y =
              (pawn.getBoundingClientRect().bottom - rect.y) / rect.height;
            if (left < 0.36 && y > 0.63) seen.add("launch");
            if (left > 0.36 && left < 0.48 && y < 0.56) seen.add("airborne");
            if (
              left > 0.49 &&
              y > 0.66 &&
              document
                .querySelector(".worldTitle")
                ?.textContent?.includes("Cactus Canyon")
            ) {
              seen.add("landed");
              resolve([...seen]);
              return;
            }
          }
          requestAnimationFrame(sample);
        }
        sample();
      }),
  );
  await solve();
  await expect(page.getByText("Cactus Canyon unlocked!")).toBeVisible();
  expect(await flight).toEqual(["launch", "airborne", "landed"]);
  await expect(page.locator(".worldTitle")).toContainText("Cactus Canyon");
  await snap("22-unlocked");
  await button("Previous map").click();
  await expect(page.getByRole("status")).toHaveText("Map complete");
  await snap("22-completed", 700);
  const guest = await browser.newPage();
  await guest.goto("http://localhost:3000");
  await ui(guest).button("Explore maps").click();
  await expect(ui(guest).button("Stage 1 current")).toBeVisible();
  await expect(guest.locator(".worldTitle")).toContainText("Pinecrest");
  await guest.close();
});
test("underpromotion selector and queen promotion", async ({ page }) => {
  const s = {
    ...initial,
    placementSeed: 21,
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
  await button("Hint").click();
  await button("Hint").click();
  await expect(page.locator(".feedback")).toContainText(
    "Move d7 → d8, promote to queen",
  );
  if (test.info().project.name === "mobile") {
    await square("d7").tap();
    await square("d8").tap();
  } else {
    await square("d7").click();
    await square("d8").click();
  }
  await expect(page.locator(".promotion img")).toHaveCount(4);
  await expect(button("Promote to queen").locator("img")).toHaveAttribute(
    "src",
    "/merida/wQ.svg",
  );
  await snap("23-promotion");
  await button("Cancel").click();
  await expect(page.locator("dialog")).toHaveCount(0);
  await square("d7").click();
  await square("d8").click();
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
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem("chessi.v1")!).rating,
      ),
    )
    .toBe(693);
  await expect(page.getByTitle("Puzzle Elo")).toContainText("≈693");
  await snap("24-analysis");
  await page.reload();
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem("chessi.v1")!).rating,
      ),
    )
    .toBe(693);
  await ui(page).button("Continue").click();
  await expect(ui(page).button("Hint")).toBeEnabled();
  await square("f3").click();
  await square("f7").click();
  await expect(square("d8")).toHaveAttribute("aria-label", "d8 black king");
  await square("f7").click();
  await square("d7").click();
  await expect(page.locator(".mapCard .eloChange")).toHaveText("−307 Elo");
  await expect(page.locator(".mapCard")).not.toContainText("+0");
});

test("engine fallback lets the player retry", async ({ page }) => {
  const { square, button, start, snap } = ui(page);
  await page.route("**/engine/*.js", (route) => route.abort());
  await start();
  await square("e5").click();
  await square("c6").click();
  await expect(page.getByText(/Analysis unavailable/)).toBeVisible();
  await snap("25-unavailable");
  await button("Retry").click();
  await expect(button("Hint")).toBeEnabled();
  await snap("26-retry");
});

test("an older failed save keeps its existing XP with reduced motion", async ({
  page,
}) => {
  await seedMotion(page, "reduced");
  await page.addInitScript(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    { ...initial, xp: 20, assisted: true, penalty: -17 },
  );
  const { solve, button, snap } = ui(page);
  await page.goto("/");
  await button("Continue").click();
  await expect(button("Hint")).toBeEnabled();
  await solve();
  await expect(button("Stage 1 current")).toBeVisible();
  await expect(page.locator(".mapXP")).toContainText("20 / 25 XP");
  await snap("27-carried-xp");
});
test("storage failure keeps play available", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("Storage unavailable");
      },
    }),
  );
  const { start, snap } = ui(page);
  await start();
  await expect(
    page.getByRole("alert").filter({ hasText: "Storage unavailable" }),
  ).toBeVisible();
  await snap("28-storage-warning");
});

test("the last world awards max level and starts another lap", async ({
  page,
}) => {
  await page.addInitScript(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    { ...initial, xp: 17975 },
  );
  const { start, solve, button } = ui(page);
  await start();
  await solve();
  await expect(page.getByText("Level 76 reached!")).toBeVisible();
  await expect(page.locator(".worldTitle")).toContainText("Lap 2");
  await button("Statistics").click();
  await expect(page.locator("dialog .level")).toContainText("Max level");
});

test("opening formation moves pieces before the first turn", async ({
  page,
}) => {
  const { button, square } = ui(page);
  await page.goto("/");
  await expect(button("Start")).toBeEnabled();
  const motion = page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const moved = new Set<string>();
        function frame() {
          const piece = document.querySelector('[data-square="f3"] img');
          if (piece && getComputedStyle(piece).transform !== "none")
            moved.add("queen");
          const knight = document.querySelector(
            '[aria-label="e4 black knight"] img',
          );
          if (knight && getComputedStyle(knight).transform !== "none")
            moved.add("knight");
          if (document.querySelector('[data-square="e4"]:enabled'))
            resolve([...moved]);
          else requestAnimationFrame(frame);
        }
        frame();
      }),
  );
  await button("Start").click();
  await expect(square("f3")).toBeEnabled();
  expect(await motion).toEqual(["queen", "knight"]);
});
test("equip a free board and buy a pawn, then keep both after reload", async ({
  page,
}) => {
  const { button } = ui(page);
  await page.goto("/");
  await expect(button("Shop")).toBeEnabled();
  await page.evaluate(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    { ...initial, points: 250 },
  );
  await page.reload();
  await button("Shop").click();
  await expect(button("Equip Eclipse")).toBeEnabled();
  await button("Equip Aurora").click();
  await expect(button("Aurora equipped")).toBeDisabled();
  await button("Buy Sapphire for 150 gems").click();
  await expect(page.getByRole("status")).toHaveText("100 gems available");
  await page.reload();
  await expect(button("Start")).toBeEnabled();
  await expect(page.locator(".boardSurface")).toHaveAttribute(
    "src",
    "/boards/aurora.webp",
  );
  await expect(page.getByTitle("Gems")).toHaveText("100Gems");
  await button("Explore maps").click();
  await expect(page.locator(".walker")).toHaveCSS("filter", /hue-rotate/);
});

test("leaving a puzzle overnight preserves only active solving time", async ({
  page,
}) => {
  const { start, button, solve } = ui(page);
  const timer = page.getByLabel("Solving time");
  await seedMotion(page, "reduced");
  const today = new Date("2026-06-10T20:00:00Z");
  const tomorrow = new Date("2026-06-11T08:00:00Z");
  await page.clock.setFixedTime(today);
  await start();
  await page.clock.setFixedTime(new Date(today.getTime() + 7000));
  await expect(timer).toHaveText("0:07");
  await page.goto("about:blank");

  await page.clock.setFixedTime(tomorrow);
  await page.goto("/");
  await button("Continue").click();
  await expect(button("Hint")).toBeEnabled();
  await expect(timer).toHaveText("0:07");
  await page.clock.setFixedTime(new Date(tomorrow.getTime() + 4000));
  await expect(timer).toHaveText("0:11");
  await solve();
  await expect(page.locator(".mapCard")).toContainText("+25 XP");
});

test("hiding the tab pauses the clock and a wrong move stops it on retry", async ({
  page,
}) => {
  const { start, button, square } = ui(page);
  const timer = page.getByLabel("Solving time");
  const now = Date.now();
  await seedMotion(page, "reduced");
  await page.route("**/engine/*.js", (route) => route.abort());
  await page.clock.setFixedTime(now);
  await start();
  // Headless tabs do not reliably become hidden when another tab opens.
  const hide = (hidden: boolean) =>
    page.evaluate((value) => {
      Object.defineProperty(document, "hidden", { configurable: true, value });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await page.clock.setFixedTime(now + 3000);
  await hide(true);
  await page.clock.setFixedTime(now + 63000);
  await hide(false);
  await page.clock.setFixedTime(now + 65000);
  await expect(timer).toHaveText("0:05");

  await square("e5").click();
  await square("c6").click();
  await button("Retry").click();
  await expect(button("Hint")).toBeEnabled();
  await page.clock.setFixedTime(now + 75000);
  await button("Chessi home").click();
  await button("Continue").click();
  await expect(button("Hint")).toBeEnabled();
  await expect(timer).toHaveText("0:05");
});

test("a failed puzzle stays stopped through hints, reload and pass", async ({
  page,
}) => {
  const { start, button } = ui(page);
  const timer = page.getByLabel("Solving time");
  await seedMotion(page, "reduced");
  const now = Date.now();
  await page.clock.setFixedTime(now);
  await start();
  await page.clock.setFixedTime(now + 5000);
  await button("Hint").click();
  await expect(page.locator(".training")).toContainText("Failed");
  await page.clock.setFixedTime(now + 15000);
  await expect(timer).toHaveText("0:05");
  await page.reload();
  await button("Continue").click();
  await expect(button("Hint")).toBeEnabled();
  await page.clock.setFixedTime(now + 43200000);
  await button("Hint").click();
  await expect(timer).toHaveText("0:05");
  await button("Pass").click();
  await expect(button("Next puzzle")).toBeEnabled();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("chessi.v1")!).history[0].seconds,
    ),
  ).toBe(5);
});

test("a longer solve keeps Elo but earns fewer points and XP on the same puzzle", async ({
  page,
}) => {
  const { start, solve } = ui(page);
  await start();
  // Move only the wall clock. Animation timing and reply delays stay real.
  await page.clock.setFixedTime(
    new Date(await page.evaluate(() => Date.now() + 120000)),
  );
  await solve();
  await expect(page.locator(".mapCard .eloChange")).toHaveText("+378 Elo");
  await expect(page.locator(".mapCard")).toContainText("+3 gems");
  await expect(page.locator(".mapCard")).toContainText("+15 XP");
});

test("the next world's flag travels to its first stage and the crosshair returns", async ({
  page,
}) => {
  const { button } = ui(page);
  await page.addInitScript(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    { ...initial, xp: 475 },
  );
  await page.goto("/");
  await button("Explore maps").click();
  const flag = page.getByTitle("Travel to Cactus Canyon");
  await expect
    .poll(() =>
      flag.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return el.contains(
          document.elementFromPoint(
            rect.x + rect.width / 2,
            rect.y + rect.height / 2,
          ),
        );
      }),
    )
    .toBe(true);
  await flag.click();
  await expect(page.locator(".worldTitle")).toContainText("Cactus Canyon");
  await expect(page.getByRole("status")).toHaveText("25 XP to unlock");
  await button("Find my pawn").click();
  await expect(page.getByRole("status")).toHaveText("Stage 20 of 20");
});

test("Pass appears after two hints and advances without a second penalty or a reward", async ({
  page,
}) => {
  const { start, button, square } = ui(page);
  await start();
  await expect(button("Hint")).toHaveAccessibleDescription(/307 Elo/);
  const pass = button("Pass");
  await expect(pass).toHaveCount(0);
  await button("Hint").click();
  await expect(pass).toHaveCount(0);
  await expect(page.locator(".training .eloChange")).toHaveText("−307 Elo");
  await expect(button("Hint")).toHaveAccessibleDescription(/no further/i);
  await button("Hint").click();
  await expect(page.locator(".training .eloChange")).toHaveText("−307 Elo");
  await expect(page.getByRole("heading", { name: "Best move" })).toBeVisible();
  await expect(pass).toBeEnabled();
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem("chessi.v1")!).rating,
      ),
    )
    .toBe(693);
  await square("f3").click();
  await expect(page.locator(".selected")).toHaveCount(1);
  await pass.click();
  await expect(page.getByText("Puzzle failed")).toBeVisible();
  await expect(button("Retry")).toBeVisible();
  expect(
    await button("Retry").evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  await button("Next puzzle").click();
  await expect(button("Hint")).toBeEnabled();
  await expect(pass).toHaveCount(0);
  await expect(page.locator(".training")).not.toContainText("#slBiS");
  await expect(page.locator(".selected, .hint")).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem("chessi.v1")!).rating,
      ),
    )
    .toBe(693);
  await button("Statistics").click();
  await expect(page.locator("summary")).toContainText("#slBiS");
  await expect(page.locator("summary")).toContainText("Failed (pass)");
  await expect(page.locator("summary .eloChange")).toHaveText("−307 Elo");
  await expect(page.locator(".summary").first()).toContainText("Solved 0");
  await page.locator("summary").click();
  await expect(page.locator("details")).toContainText("No rewards");
});

test("five placements include passes and ignore a replay", async ({ page }) => {
  await seedMotion(page, "reduced");
  const { start, solve, button } = ui(page);
  const saved = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("chessi.v1")!));
  await start();
  await expect(page.getByTitle("Puzzle Elo")).toContainText("≈1000");
  await expect(page.getByTitle("Puzzle Elo")).toContainText("Placement 1/5");
  await solve();
  const first = await saved();
  await button("Retry").click();
  await expect(page.getByText("Unrated retry")).toBeVisible();
  await expect(button("Hint")).toBeEnabled();
  await expect(button("Hint")).not.toContainText("Elo");
  await solve();
  await expect(page.getByText("Practice complete")).toBeVisible();
  await expect(page.locator(".eloChange")).toHaveCount(0);
  expect(await saved()).toEqual(first);
  for (let i = 2; i <= 5; i++) {
    await button("Next puzzle").click();
    await expect(page.getByTitle("Puzzle Elo")).toContainText(
      `Placement ${i}/5`,
    );
    await button("Hint").click();
    await expect(page.locator(".training")).toContainText("Failed");
    await button("Hint").click();
    await button("Pass").click();
    await expect(button("Next puzzle")).toBeEnabled();
    const current = await saved();
    expect(current.history).toHaveLength(i);
    expect(current.placementEnd ?? 0).toBe(i === 5 ? 5 : 0);
    if (i === 5) break;
    await expect(page.locator(".ratingProgress")).toContainText(
      `Placement ${i}/5 · ≈`,
    );
  }
  const final = await saved();
  expect(final.history).toHaveLength(5);
  expect(final.placementEnd).toBe(final.history.length);
  expect(final.solved).toBe(1);
  await expect(
    page.getByText(
      "Estimated puzzle Elo · " + final.rating.toLocaleString("en-US"),
    ),
  ).toBeVisible();
  await button("Next puzzle").click();
  await expect(page.getByTitle("Puzzle Elo")).toContainText(
    final.rating.toLocaleString("en-US"),
  );
});

test("rated losses reconcile the displayed totals and the floor shows no change", async ({
  page,
}) => {
  await seedMotion(page, "reduced");
  const { button } = ui(page);
  const history = ["slBiS", "KxNQA", "06YCj", "I4Cm8", "nX5OX"].map((id) => ({
    id,
    outcome: "clean",
    delta: 15,
    points: 20,
    xp: 25,
  }));
  await page.goto("/");
  for (const rating of [1500, 100]) {
    await expect(button("Start")).toBeEnabled();
    await page.evaluate(
      (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
      { ...initial, history, rating, streak: 5, solved: 5 },
    );
    await page.reload();
    await button("Start").click();
    await expect(button("Hint")).toBeEnabled();
    const cost = await page.locator(".hintCost").innerText();
    await button("Hint").click();
    await button("Hint").click();
    await button("Pass").click();
    await expect(button("Next puzzle")).toBeEnabled();
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("chessi.v1")!),
    );
    const card = page.locator(".mapCard");
    if (rating === 100) {
      expect(cost).toBe("Fails puzzle");
      await expect(card.locator(".eloChange")).toHaveText("Elo unchanged");
      await expect(card).not.toContainText("−0");
    } else {
      expect(saved.rating).toBeLessThan(rating);
      expect(cost).toBe(`−${rating - saved.rating} Elo`);
      await expect(card.locator(".eloChange")).toHaveText(cost);
      await expect(card.locator(".ratingProgress")).toContainText("1,500");
      await expect(card.locator(".ratingProgress")).toContainText(
        saved.rating.toLocaleString("en-US"),
      );
    }
    await page.reload();
  }
});

test("Home saves the result and leaves the next puzzle unstarted", async ({
  page,
}) => {
  const { start, solve, button } = ui(page);
  const saved = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("chessi.v1")!));
  await start();
  await solve();
  const solved = await saved();
  const home = button("Home");
  const before = await home.boundingBox();
  await button("Next map").click();
  await expect(page.getByRole("status")).toContainText("unlock");
  expect((await home.boundingBox())?.x).toBe(before?.x);
  await expect(home).toBeInViewport({ ratio: 1 });
  await home.click();
  await expect(button("Start")).toBeEnabled();
  expect(await saved()).toEqual(solved);
  await button("Start").click();
  await expect(button("Hint")).toBeEnabled();
  await expect(page.locator(".training")).not.toContainText("#slBiS");
  async function pass() {
    await button("Hint").click();
    await button("Hint").click();
    await button("Pass").click();
  }
  await pass();
  await expect(home).toBeVisible();
  await button("Retry").click();
  await pass();
  await expect(page.getByText("Practice complete")).toBeVisible();
  const replayed = await saved();
  await home.focus();
  await page.keyboard.press("Enter");
  await expect(button("Start")).toBeEnabled();
  await expect(page.getByText("Unrated retry")).toHaveCount(0);
  await expect(page.locator(".hint")).toHaveCount(0);
  expect(await saved()).toEqual(replayed);
  await button("Start").click();
  await expect(page.getByText("White to move")).toBeVisible();
});

test("the horse pauses a reply, then Continue restores the next move and streak", async ({
  page,
}) => {
  await page.addInitScript(
    (s) => {
      if (!JSON.parse(localStorage.getItem("chessi.v1") ?? "{}").attempt)
        localStorage.setItem("chessi.v1", JSON.stringify(s));
    },
    { ...initial, streak: 4 },
  );
  const { button, square, start } = ui(page);
  const saved = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("chessi.v1")!));
  await start();
  const flame = page.locator('[title="Streak"] svg');
  const before = await flame.evaluate((el) => getComputedStyle(el).color);
  await button("Flip board").click();
  await square("f3").click();
  await square("f7").click();
  await button("Chessi home").locator("img").click();
  await expect(button("Continue")).toBeEnabled();
  const paused = (await saved()).attempt;
  expect(paused.turn).toBe(3);
  expect(paused.since).toBeUndefined();
  await button("Explore maps").click();
  await button("Back to start").click();
  await page.reload();
  await expect(button("Continue")).toBeEnabled();
  expect((await saved()).attempt).toEqual(paused);
  await button("Continue").click();
  await expect(button("Hint")).toBeEnabled();
  await expect(page.locator(".square").first()).toHaveAttribute(
    "data-square",
    "h1",
  );
  await expect(square("f7")).toHaveAttribute("aria-label", "f7 white queen");
  await expect(square("d8")).toHaveAttribute("aria-label", "d8 black king");
  await square("f7").click();
  await square("d7").click();
  const overlay = page.locator(".streakOverlay");
  await expect(overlay.locator("strong")).toHaveText("5");
  await expect(overlay).toHaveCSS("background-image", "none");
  await expect(overlay.locator("svg")).toHaveCSS("filter", "none");
  await expect(page.locator(".streakOverlay")).toHaveCount(0);
  const badge = page.getByRole("img", { name: "5-puzzle streak" });
  await expect(badge).toBeVisible();
  await expect(badge.locator("svg")).not.toHaveCSS("color", before);
  await button("Home").click();
  await expect(flame).not.toHaveCSS("color", before);
  expect((await saved()).history).toHaveLength(1);
});

test("pausing a hinted puzzle retains the hint, pass and single loss", async ({
  page,
}) => {
  const { button, start } = ui(page);
  await start();
  await button("Hint").click();
  await button("Hint").click();
  await button("Chessi home").click();
  await button("Continue").click();
  await expect(page.locator('.feedback[data-hint="move"]')).toBeVisible();
  await button("Pass").click();
  await expect(page.locator(".mapCard .eloChange")).toHaveText("−307 Elo");
  await expect(page.locator(".streakBadge")).toHaveCount(0);
});

test("a delayed frame cannot skip the entire opening knight slide", async ({
  page,
}) => {
  await page.addInitScript(() => {
    // Delay frames longer than the 210 ms slide, as on a busy renderer.
    const frame = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) =>
      frame(() => setTimeout(() => callback(performance.now()), 240));
  });
  const { button, square } = ui(page);
  await page.goto("/");
  await expect(button("Start")).toBeEnabled();
  await page.evaluate(() => {
    function sample() {
      const knight = document.querySelector(
        '[aria-label="e4 black knight"] img',
      );
      if (knight) {
        const offset = Math.abs(
          new DOMMatrix(getComputedStyle(knight).transform).e,
        );
        const size = knight.closest("button")!.getBoundingClientRect().width;
        if (offset > 1 && offset < size - 1) {
          performance.mark("mid-slide");
          return;
        }
      }
      if (!document.querySelector('[data-square="e4"]:enabled'))
        requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  await button("Start").click();
  await expect(square("e4")).toBeEnabled({ timeout: 15000 });
  expect(
    await page.evaluate(() => performance.getEntriesByName("mid-slide").length),
  ).toBe(1);
});

test("a black placement shows the black turn indicator", async ({ page }) => {
  await page.addInitScript(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    { ...initial, placementSeed: 2 },
  );
  await ui(page).start();
  await expect(page.getByText("Black to move")).toBeVisible();
  await expect(page.locator(".turnDisc img")).toHaveAttribute(
    "src",
    "/merida/bP.svg",
  );
  await expect(page.locator(".turnDisc")).toHaveCSS(
    "background-color",
    "rgb(182, 186, 196)",
  );
});

test("an older four-game placement resumes an expanded puzzle after a download failure", async ({
  page,
}) => {
  const { button, square } = ui(page);
  const saved = {
    ...initial,
    placementEnd: 4,
    history: ["slBiS", "KxNQA", "06YCj", "I4Cm8"].map((id) => ({
      id,
      outcome: "clean",
      delta: 5,
      points: 4,
      xp: 25,
    })),
    attempt: { id: "1y4y4", elapsed: 100, mistakes: 0 },
  };
  await page.goto("/");
  await expect(button("Start")).toBeEnabled();
  await page.evaluate(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    saved,
  );
  await page.route("**/tactics/index.gz", (route) => route.abort(), {
    times: 1,
  });
  await page.reload();
  await expect(page.getByText(/Unable to load your puzzle pack/)).toBeVisible();
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem("chessi.v1")!)),
  ).toEqual(saved);
  await button("Retry").click();
  await button("Continue").click();
  await button("Hint").click();
  await expect(square("f4")).toHaveClass(/hint/);
  await button("Hint").click();
  await expect(square("e2")).toHaveClass(/hint/);
});

test("keyboard play uses one board tab stop and follows the displayed orientation", async ({
  page,
}) => {
  const { start, square, button } = ui(page);
  await start();
  await button("Statistics").focus();
  await page.keyboard.press("Tab");
  await expect(square("a8")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(square("a8")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button("Hint")).toBeFocused();
  await button("Flip board").click();
  await square("f3").press("Enter");
  await expect(square("f3")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(square("f3")).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Space");
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowDown");
  await expect(square("f7")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(square("d8")).toHaveAttribute("aria-label", "d8 black king");
  await expect(square("f7")).toBeEnabled();
  await expect(square("f7")).toBeFocused();
  await expect(page.locator(".recentMoves li")).toHaveText([
    "Nxe4",
    "Qxf7+",
    "Kd8",
  ]);
  await page.keyboard.press("Enter");
  for (let i = 0; i < 2; i++) await page.keyboard.press("ArrowRight");
  await expect(square("d7")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(button("Next puzzle")).toBeEnabled();
});

test("home shows the saved map and keeps actions in reach across screen sizes", async ({
  page,
}) => {
  await page.addInitScript(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    { ...initial, xp: 2483 },
  );
  const { button } = ui(page);
  await page.goto("/");
  await expect(button("Start")).toBeEnabled();
  const map = button("Explore maps");
  await expect(page.locator(".worldBanner")).toContainText("Cherry Grove");
  await expect(map).toHaveAccessibleDescription(
    "Cherry Grove, map 4, stage 18 of 20",
  );
  for (const [width, height] of [
    [320, 568],
    [360, 710],
    [390, 844],
    [412, 732],
    [768, 1024],
    [820, 1180],
    [568, 320],
    [800, 600],
    [1024, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(map).toBeInViewport({ ratio: 1 });
    for (const target of [
      button("Start"),
      map,
      button("Statistics"),
      button("Shop"),
      button("Settings"),
    ]) {
      const box = await target.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.width).toBeGreaterThanOrEqual(44);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
  await map.click();
  await expect(page.locator(".worldTitle")).toContainText("Cherry Grove");
});
