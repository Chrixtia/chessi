import { seededProfile } from "./fixture";
import { expect, test, type Page } from "@playwright/test";
import { initial, finish, match, assist } from "../lib/game";

// These tests intercept individual asset requests. The offline suite runs with a real worker.
test.use({ storageState: seededProfile, serviceWorkers: "block" });

function controls(page: Page) {
  return {
    button: (name: string) => page.getByRole("button", { name, exact: true }),
    async capture(name: string) {
      if (!process.env.SNAPSHOTS) return;
      await page.waitForTimeout(500);
      await page.screenshot({
        path:
          process.env.SNAPSHOTS +
          "/" +
          test.info().project.name +
          "/" +
          name +
          ".png",
        fullPage: true,
      });
    },
  };
}
test("home shows the current world, stage and adaptive placement guidance", async ({
  page,
}) => {
  let player = initial;
  for (let i = 0; i < 4; i++) player = finish(player, match(player));
  await page.addInitScript(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    { ...player, xp: 1135, pawn: "Fox", owned: ["Fox"] },
  );
  const { button } = controls(page);
  await page.goto("/");
  await expect(button("Start")).toBeEnabled();
  const banner = page.locator(".worldBanner");
  await expect(banner).toContainText("Snowcap Summit");
  await expect(banner).toContainText("Stage 2 of 20");
  await expect(banner.locator('image[href="/map/fox.webp"]')).toBeVisible();
  await expect(page.locator(".feedback")).toContainText(
    "Puzzle difficulty adapts as you play.",
  );
  await button("Explore maps").click();
  await expect(page.locator(".worldTitle")).toContainText("Snowcap Summit");
  await expect(page.getByRole("status")).toHaveText("Stage 2 of 20");
});

test("short screens retain level progress and both hints leave room for Pass", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { button } = controls(page);
  await page.goto("/");
  await button("Start").click();
  await button("Hint").click();
  await button("Hint").click();
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [375, 667],
    [568, 320],
    [768, 1024],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator(".player .level")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".board")).toBeInViewport({ ratio: 1 });
    await expect(button("Pass")).toBeInViewport({ ratio: 1 });
    await expect(button("Flip board")).toBeInViewport({ ratio: 1 });
  }
});

test("shop previews, equipped pieces, board and pawn survive reload", async ({
  page,
}) => {
  const { button, capture } = controls(page);
  await page.goto("/");
  await expect(button("Shop")).toBeEnabled();
  await page.evaluate(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    { ...initial, points: 450 },
  );
  await page.reload();
  await page.evaluate(() => {
    document.addEventListener("animationstart", (event) => {
      const item = event.target as Element;
      if (item.matches(".piecePreview img"))
        item.setAttribute("data-animated", "true");
    });
  });
  await button("Shop").click();
  await expect(page.locator(".piecePreview img[data-animated]")).toHaveCount(
    12,
  );
  await expect(page.locator(".shopItem")).toHaveCount(24);
  await page
    .locator(".shopItem img")
    .evaluateAll((images) =>
      Promise.all(images.map((img) => (img as HTMLImageElement).decode())),
    );
  await capture("30-shop");
  await button("Buy Regal for 160 gems").click();
  await expect(
    page.locator(".shopToast").getByText("Regal equipped"),
  ).toBeVisible();
  await button("Map pawns").click();
  await capture("31-pawns");
  await button("Buy Fox for 40 gems").click();
  await button("Colors").click();
  await capture("32-boards");
  await button("Equip Lagoon").click();
  await expect(page.getByRole("status")).toHaveText("250 gems available");
  await page.reload();
  await expect(page.locator('.board img[src^="/pieces/regal/"]')).toHaveCount(
    32,
  );
  await expect(button("Start")).toBeEnabled();
  await expect(page.locator(".boardSurface")).toHaveAttribute(
    "src",
    "/sets/regal.webp",
  );
  await expect(page.locator("main")).toHaveClass(/Lagoon/);
  await capture("33-regal");
  await button("Explore maps").click();
  await expect(page.locator(".walker")).toHaveCSS(
    "background-image",
    /fox.webp/,
  );
  await capture("34-fox");
  await button("Back to start").click();
  await button("Shop").click();
  await button("Equip Merida").click();
  await button("Equip Regal").click();
  await expect(page.getByRole("status")).toHaveText("250 gems available");
  await button("Close").click();
  await button("Start").click();
  await expect(button("Hint")).toBeEnabled();
  await expect(page.locator(".turnDisc img")).toHaveAttribute(
    "src",
    "/pieces/regal/wP.webp",
  );
});

test("arrow gestures and hint arrows respect board orientation", async ({
  page,
}) => {
  const { button, capture } = controls(page);
  await page.goto("/");
  await button("Start").click();
  await expect(button("Hint")).toBeEnabled();
  async function point(s: string) {
    const box = (await page
      .locator('[data-square="' + s + '"]')
      .boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  }
  await point("f5");
  await page.mouse.down({ button: "right" });
  await point("g7");
  await page.mouse.up({ button: "right" });
  await expect(page.locator(".moveArrow g path").first()).toHaveAttribute(
    "d",
    "M5.5 3.5 L5.5 1.5 L6.14 1.5",
  );
  await capture("35-knight");
  await button("Flip board").click();
  await expect(page.locator(".moveArrow g path").first()).toHaveAttribute(
    "d",
    /^M2.5 4.5 L2.5 6.5 /,
  );
  await button("Flip board").click();

  await page.locator('[data-square="d3"]').click();
  await expect(page.locator(".moveArrow")).toHaveCount(0);
  await button("Hint").click();
  await button("Hint").click();
  await expect(page.locator(".moveArrow g path").first()).toHaveAttribute(
    "d",
    /^M5.5 5.5 /,
  );
  await button("Flip board").click();
  await expect(page.locator(".moveArrow g path").first()).toHaveAttribute(
    "d",
    /^M2.5 2.5 /,
  );
  await capture("36-flipped");
});

test("the graph exposes actual Elo values and supports keyboard inspection", async ({
  page,
}) => {
  let s = initial;
  for (let i = 0; i < 22; i++) {
    const p = match(s);
    s = finish([1, 4, 6, 7, 10, 13, 14, 19].includes(i) ? assist(s, p) : s, p);
  }
  await page.addInitScript(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    s,
  );
  const { button, capture } = controls(page);
  await page.goto("/");
  await expect(button("Start")).toBeEnabled();
  await button("Statistics").click();
  const slider = page.getByRole("slider");
  await expect(slider).toHaveAttribute(
    "aria-valuetext",
    "Puzzle 22, " + s.rating + " Elo",
  );
  await capture("37-statistics");
  await slider.press("Home");
  await expect(slider).toHaveAttribute(
    "aria-valuetext",
    new RegExp("^Puzzle " + s.placementEnd + ","),
  );
});

test("New Year theme expires on a live tab", async ({ page }) => {
  const { button, capture } = controls(page);
  await page.clock.install({ time: new Date("2027-01-07T23:59:00") });
  await page.goto("/");
  await expect(button("Start")).toBeEnabled();
  await expect(page.locator(".yearBadge")).toContainText("2027");
  await page.clock.fastForward(2000);
  await capture("38-new-year");
  await page.clock.fastForward(61000);
  await expect(page.locator(".yearBadge,.fireworks")).toHaveCount(0);
  await capture("39-standard");
});
test("large map buffers shrink only during camera motion", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const { button } = controls(page);
  await page.goto("/");
  await button("Explore maps").click();
  const canvas = page.locator(".landscape canvas");
  await expect(canvas).toHaveAttribute("width", "900");
  // Resolve on the actual resize instead of polling for a short-lived frame.
  const moving = await canvas.evaluate(
    (el) =>
      new Promise<string | null>((resolve) => {
        const observer = new MutationObserver(() => {
          observer.disconnect();
          resolve(el.getAttribute("width"));
        });
        observer.observe(el, { attributes: true, attributeFilter: ["width"] });
        document.querySelector(".scrollMap")!.scrollBy(0, -180);
      }),
  );
  expect(moving).toBe("540");
  await expect(canvas).toHaveAttribute("width", "900");
});

test("each Blender set loads all twelve pieces on the board", async ({
  page,
}) => {
  const { button, capture } = controls(page);
  await page.addInitScript(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    { ...initial, owned: ["Regal", "Jade", "Alpine"] },
  );
  await page.goto("/");
  for (const name of ["Alpine", "Regal", "Jade"]) {
    await button("Shop").click();
    await button("Equip " + name).click();
    await button("Close").click();
    const pieces = page.locator(".board img.piece");
    await expect(pieces).toHaveCount(32);
    const files = await pieces.evaluateAll(async (nodes) => {
      const images = nodes as HTMLImageElement[];
      await Promise.all(images.map((img) => img.decode()));
      return [...new Set(images.map((img) => img.getAttribute("src")))].sort();
    });
    expect(files).toEqual(
      ["b", "w"].flatMap((side) =>
        [..."BKNPQR"].map(
          (type) => `/pieces/${name.toLowerCase()}/${side}${type}.webp`,
        ),
      ),
    );
    await capture("40-" + name.toLowerCase());
  }
});

test("shop header stays aligned and visible while browsing on narrow phones", async ({
  page,
}) => {
  const { button, capture } = controls(page);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.addInitScript(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    { ...initial, points: 6417 },
  );
  await page.goto("/");
  await button("Shop").click();
  await expect(page.getByRole("status")).toHaveText("6,417 gems available");
  const header = page.locator(".shopHeader");
  const list = page.locator(".shopCatalog");
  await expect(button("Chess sets")).toHaveAttribute(
    "aria-current",
    "location",
  );
  await capture("41-phone-shop");
  await page
    .locator("dialog")
    .evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const before = await header.boundingBox();
  expect(before?.width).toBe(
    await page
      .locator("dialog .inner")
      .evaluate((el) => el.getBoundingClientRect().width),
  );
  for (const heading of ["Colors", "Map pawns", "Chess sets"]) {
    await button(heading).click();
    await expect(button(heading)).toHaveAttribute("aria-current", "location");
    await expect(list.getByRole("heading", { name: heading })).toBeInViewport();
    expect(await header.boundingBox()).toEqual(before);
    expect(await list.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
    if (heading === "Colors") await capture("42-phone-boards");
  }
  await button("Close").click();
  await expect(page.locator("dialog")).toHaveCount(0);
});

test("every board color is available with zero gems in the shop and settings", async ({
  page,
}) => {
  const { button } = controls(page);
  await page.goto("/");
  await button("Shop").click();
  await button("Colors").click();
  await expect(page.locator(".boardPreview")).toHaveCount(11);
  await expect(page.locator("#Pine")).not.toBeInViewport();
  await expect(page.locator("#Forest button:enabled")).toHaveCount(10);
  await button("Equip Eclipse").click();
  await expect(page.getByRole("status")).toHaveText("0 gems available");
  await button("Close").click();
  await button("Settings").click();
  const picker = page.getByLabel("Board color");
  await expect(picker).toHaveValue("Eclipse");
  const options = await picker.locator("option").allTextContents();
  expect(options).toHaveLength(11);
  for (const name of options) {
    await picker.selectOption(name);
    const board = page.locator(".boardSurface");
    await expect(board).toHaveAttribute(
      "src",
      "/boards/" + name.toLowerCase() + ".webp",
    );
    await board.evaluate((img: HTMLImageElement) => img.decode());
  }
  await button("Close").click();
  const frame = (await page.locator(".boardSurface").boundingBox())!;
  const tile = (await page.locator('[data-square="h1"]').boundingBox())!;
  expect(tile.width).toBeCloseTo(frame.width / 8.64, 1);
  expect(frame.x + frame.width - tile.x - tile.width).toBeCloseTo(
    tile.width * 0.32,
    1,
  );
  expect(frame.y + frame.height - tile.y - tile.height).toBeCloseTo(
    tile.height * 0.32,
    1,
  );
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("chessi.v1")!),
  );
  expect(saved.points).toBe(0);
  expect(saved.owned ?? []).toEqual([]);
});

test("inspect a 3D set, buy it once, then recolor it for free", async ({
  page,
}) => {
  const { button, capture } = controls(page);
  await page.goto("/");
  await expect(button("Shop")).toBeEnabled();
  await page.evaluate(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    { ...initial, points: 75 },
  );
  await page.reload();
  await button("Shop").click();
  await expect(button("Buy Regal for 160 gems")).toBeDisabled();
  await expect(page.getByRole("dialog")).not.toContainText("3D");
  await expect(button("Preview Jade").locator(".piecePreview")).toBeVisible();
  await button("Preview Jade").click();
  const turn = page.getByRole("slider", { name: "Rotate board" });
  await expect(turn).toBeVisible({ timeout: 20000 });
  await turn.press("ArrowRight");
  await expect(turn).toHaveValue("25");
  await expect(button("Buy Jade for 75 gems")).toBeInViewport({ ratio: 1 });
  await capture("43-jade-model");
  await button("Buy Jade for 75 gems").click();
  await expect(page.getByRole("status")).toHaveText("0 gems available");
  await button("← Back to sets").click();
  await expect(button("Jade equipped")).toBeDisabled();
  await button("Colors").click();
  await button("Equip Blossom").click();
  await button("Close").click();
  await page.reload();
  await expect(page.locator("main")).toHaveClass(/Blossom/);
  await expect(
    page.locator('.board[data-set="Jade"] .boardModel'),
  ).toHaveAttribute("data-ready", "true", { timeout: 20000 });
  await expect(page.locator('.board img[src^="/pieces/jade/"]')).toHaveCount(
    32,
  );
  await capture("44-blossom-jade");
  const frame = (await page.locator(".board").boundingBox())!;
  const tile = (await page.locator('[data-square="a8"]').boundingBox())!;
  expect(tile.width).toBeCloseTo(frame.width / 9, 1);
  expect(tile.x - frame.x).toBeCloseTo(tile.width / 2, 1);
  await button("Shop").click();
  await button("Equip Merida").click();
  await button("Equip Jade").click();
  await expect(page.getByRole("status")).toHaveText("0 gems available");
  await button("Close").click();
  await button("Start").click();
  await expect(button("Hint")).toBeEnabled();
  await page
    .locator('[data-square="f3"]')
    .dragTo(page.locator('[data-square="f7"]'));
  await expect(page.locator('[data-square="d8"]')).toHaveAttribute(
    "aria-label",
    "d8 black king",
  );
});

test("existing sets include their matching board with a fallback if the model is unavailable", async ({
  page,
}) => {
  const { button } = controls(page);
  await page.addInitScript(
    (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
    { ...initial, owned: ["Alpine"], pieces: "Alpine" },
  );
  await page.route("**/sets/alpine.glb", (route) => route.abort());
  await page.goto("/");
  await expect(button("Start")).toBeEnabled();
  const image = page.locator(".boardSurface");
  await expect(image).toHaveAttribute("src", "/sets/alpine.webp");
  await image.evaluate((img: HTMLImageElement) => img.decode());
  await expect(page.locator(".tileTint")).toBeVisible();
  await expect(page.locator(".boardModel")).toHaveAttribute(
    "data-ready",
    "false",
  );
  await button("Start").click();
  await expect(button("Hint")).toBeEnabled();
});

test("statistics animate on open and keep the full history scrollable without a scrollbar", async ({
  page,
}) => {
  const { button } = controls(page);
  let player = initial;
  for (let i = 0; i < 12; i++) player = finish(player, match(player));
  await page.addInitScript((s) => {
    localStorage.setItem("chessi.v1", JSON.stringify(s));
    const observer = new MutationObserver(() => {
      const score = document.querySelector(".scores b");
      if (!score) return;
      const elo = Number(score.textContent?.replaceAll(",", ""));
      if (elo > 0 && elo < s.rating) performance.mark("counting");
    });
    observer.observe(document, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    document.addEventListener("animationstart", (event) => {
      if (event.animationName === "draw-rating") performance.mark("drawing");
    });
  }, player);
  await page.goto("/");
  await button("Statistics").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveCSS("scrollbar-width", "none");
  await expect(dialog).not.toContainText("Stockfish 18");
  const elo = dialog.locator(".scores b").first();
  await expect(elo).toHaveText(player.rating.toLocaleString("en-US"));
  const animations = () =>
    page.evaluate(() =>
      ["counting", "drawing"].map(
        (name) => performance.getEntriesByName(name).length > 0,
      ),
    );
  await expect.poll(animations).toEqual([true, true]);
  const oldest = dialog.locator("summary").last();
  await oldest.scrollIntoViewIfNeeded();
  await expect(oldest).toBeInViewport();
  await page.keyboard.press("Escape");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => performance.clearMarks());
  await button("Statistics").click();
  await expect(elo).toHaveText(player.rating.toLocaleString("en-US"));
  expect(await animations()).toEqual([false, false]);
});

test("short landscape result map keeps the pawn clear of the controls", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { button } = controls(page);
  await page.goto("/");
  for (const action of ["Start", "Hint", "Hint", "Pass"])
    await button(action).click();
  await expect(button("Home")).toBeVisible();
  await page.setViewportSize({ width: 568, height: 320 });
  const pawn = await page.locator(".walker").boundingBox();
  const panel = await page.locator(".mapCard").boundingBox();
  expect(pawn!.x + pawn!.width).toBeLessThan(panel!.x);
  await button("Home").click();
  await expect(button("Start")).toBeEnabled();
});

test("home and statistics use the same flame colors as a streak builds", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { button } = controls(page);
  await page.goto("/");
  for (const [streak, color] of [
    [1, "rgb(255, 65, 57)"],
    [3, "rgb(255, 135, 31)"],
    [5, "rgb(255, 207, 41)"],
    [10, "rgb(255, 250, 240)"],
    [20, "rgb(50, 154, 255)"],
  ] as const) {
    await expect(button("Start")).toBeEnabled();
    await page.evaluate(
      (s) => localStorage.setItem("chessi.v1", JSON.stringify(s)),
      { ...initial, streak },
    );
    await page.reload();
    await expect(page.locator('[title="Streak"] svg')).toHaveCSS(
      "color",
      color,
    );
    await button("Statistics").click();
    const flame = page.locator("dialog .streakFlame");
    await expect(flame).toHaveCSS("color", color);
    await expect(flame).toHaveCSS("filter", "none");
    await button("Close").click();
  }
});

test("Full animations override reduced device motion across reload and animate Pass without native transitions", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    Object.defineProperty(Element.prototype, "animate", { value: undefined });
    Object.defineProperty(document, "startViewTransition", {
      value: undefined,
    });
    document.addEventListener("animationstart", ({ animationName }) =>
      performance.mark(animationName),
    );
  });
  const { button } = controls(page);
  await page.goto("/");
  const flame = page.locator(".flameBody").first();
  await expect(button("Start")).toBeEnabled();
  await expect(flame).toHaveCSS("animation-name", "none");
  await button("Settings").click();
  await page.getByLabel("Animations").selectOption("full");
  await expect(flame).toHaveCSS("animation-name", "flicker");
  await page.reload();
  await expect(button("Start")).toBeEnabled();
  expect(
    await page.evaluate(
      () => performance.getEntriesByName("launch-land").length,
    ),
  ).toBe(32);
  await page.evaluate(() => {
    const sample = () => {
      const map = document.querySelector("main.mapPage");
      if (map) {
        const opacity = Number(getComputedStyle(map).opacity);
        if (opacity > 0 && opacity < 1) performance.mark("map-fade");
        if (opacity === 1) return;
      }
      const knight = document.querySelector('[data-square="e4"] img');
      if (
        knight &&
        Math.abs(new DOMMatrix(getComputedStyle(knight).transform).e) > 1
      )
        performance.mark("knight-slide");
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  for (const action of ["Start", "Hint", "Hint", "Pass"])
    await button(action).click();
  await expect(button("Home")).toBeEnabled();
  await expect
    .poll(() =>
      page.evaluate(() =>
        ["knight-slide", "map-fade"].map(
          (key) => performance.getEntriesByName(key).length > 0,
        ),
      ),
    )
    .toEqual([true, true]);
  await button("Home").click();
  await button("Settings").click();
  const motion = page.getByLabel("Animations");
  await motion.selectOption("reduced");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(flame).toHaveCSS("animation-name", "none");
  await motion.selectOption("system");
  await expect(flame).toHaveCSS("animation-name", "flicker");
});

test("the home screen can enable full motion when the browser asks for reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { button } = controls(page);
  await page.goto("/");
  await expect(button("Start")).toBeEnabled();
  const enable = button("Enable animations");
  await expect(enable).toBeInViewport();
  await enable.click();
  await expect(page.locator(".flameBody").first()).toHaveCSS(
    "animation-name",
    "flicker",
  );
  await expect(enable).toBeHidden();
  await page.reload();
  await button("Settings").click();
  await expect(page.getByLabel("Animations")).toHaveValue("full");
  await page.getByLabel("Animations").selectOption("reduced");
  await button("Close").click();
  await expect(enable).toBeHidden();
  await expect(page.locator(".flameBody").first()).toHaveCSS(
    "animation-name",
    "none",
  );
});

test("Map and Home still animate if the browser blocks or skips a snapshot", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    let first = true;
    Object.defineProperty(document, "startViewTransition", {
      value: (update: () => void) => {
        if (first) {
          first = false;
          throw new DOMException("Snapshots blocked", "NotSupportedError");
        }
        return {
          ready: Promise.reject(new DOMException("Skipped", "AbortError")),
          updateCallbackDone: Promise.resolve().then(update),
        };
      },
    });
    function sample() {
      const screen = document.querySelector("main");
      if (screen) {
        const opacity = Number(getComputedStyle(screen).opacity);
        if (opacity > 0 && opacity < 1)
          performance.mark(
            screen.matches(".mapPage") ? "map-fade" : "home-fade",
          );
      }
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  const { button } = controls(page);
  await page.goto("/");
  await expect(button("Start")).toBeEnabled();
  for (const [action, mark] of [
    ["Explore maps", "map-fade"],
    ["Back to start", "home-fade"],
  ]) {
    await button(action).click();
    await expect
      .poll(() =>
        page.evaluate((key) => performance.getEntriesByName(key).length, mark),
      )
      .toBeGreaterThan(0);
    await expect(page.locator("main")).toHaveCSS("opacity", "1");
  }
  await expect(button("Start")).toBeEnabled();
  expect(errors).toEqual([]);
});

test("Settings links directly to the creator's profiles", async ({ page }) => {
  await page.goto("/");
  await controls(page).button("Settings").click();
  const social = page.getByRole("navigation", {
    name: "Chrixtia on social media",
  });
  for (const [name, href] of [
    ["Instagram", "https://www.instagram.com/chrixtia_/"],
    ["GitHub", "https://github.com/chrixtia"],
    ["X", "https://x.com/Chrixtia_"],
    ["Facebook", "https://www.facebook.com/profile.php?id=100023033084765"],
  ]) {
    const link = social.getByRole("link", { name, exact: true });
    await expect(link).toHaveAttribute("href", href);
    await expect(link).toHaveAttribute("target", "_blank");
    await link.scrollIntoViewIfNeeded();
    await expect(link).toBeInViewport({ ratio: 1 });
  }
  expect(await social.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
});
