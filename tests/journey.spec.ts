import { expect, test, type Page } from "@playwright/test";
import { seededProfile, seedMotion } from "./fixture";

function controls(page: Page) {
  return {
    button: (name: string) => page.getByRole("button", { name, exact: true }),
    square: (name: string) => page.locator(`[data-square="${name}"]`),
  };
}

test.use({ storageState: seededProfile });
test("Next puzzle keeps the final board and moves its pieces into the next position", async ({
  page,
}) => {
  const { button, square } = controls(page);
  await page.goto("/");
  await button("Start").click();
  await expect(button("Hint")).toBeEnabled();
  await button("Flip board").click();
  for (const name of ["f3", "f7", "f7", "d7"]) await square(name).click();
  await expect(button("Next puzzle")).toBeEnabled();
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      const board = document.querySelector(".playfield");
      if (!board) return;
      const squares = board.querySelectorAll(".square");
      if (!performance.getEntriesByName("returned").length)
        performance.mark("returned", {
          detail: [
            squares[0].getAttribute("data-square"),
            board
              .querySelector('[data-square="d7"]')
              ?.getAttribute("aria-label"),
            board
              .querySelector('[data-square="d8"]')
              ?.getAttribute("aria-label"),
          ],
        });
      if (board.querySelectorAll(".square img").length === 32)
        performance.mark("reset");
      if (board.querySelector(".departing")) {
        performance.mark("regroup");
        observer.disconnect();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await button("Next puzzle").click();
  await expect(button("Hint")).toBeEnabled({ timeout: 15000 });
  expect(
    await page.evaluate(
      () =>
        (performance.getEntriesByName("returned")[0] as PerformanceMark).detail,
    ),
  ).toEqual(["h1", "d7 white queen", "d8 black king"]);
  expect(
    await page.evaluate(() => performance.getEntriesByName("reset").length),
  ).toBe(0);
  expect(
    await page.evaluate(() => performance.getEntriesByName("regroup").length),
  ).toBe(1);
  await expect(page.locator(".departing")).toHaveCount(0);
  await expect(page.locator(".square").first()).toHaveAttribute(
    "data-square",
    "a8",
  );
  await expect(square("d7")).not.toHaveAttribute(
    "aria-label",
    "d7 white queen",
  );
});

test("offline restart loads unseen scenery, Stockfish and saved play", async ({
  page,
  context,
}) => {
  await seedMotion(page, "reduced");
  await page.goto("/");
  const { button, square } = controls(page);
  await button("Settings").click();
  await expect(
    page.getByText("Ready for offline play", { exact: true }),
  ).toBeVisible({ timeout: 60000 });
  await context.setOffline(true);
  await page.goto("/?offline=1");
  await button("Settings").click();
  await expect(
    page.getByText("Ready for offline play", { exact: true }),
  ).toBeVisible();
  await expect(
    page.evaluate(async () => (await fetch("/engine/Copying.txt")).text()),
  ).resolves.toContain("GNU GENERAL PUBLIC LICENSE");
  await button("Close").click();
  await button("Start").click();
  await square("e5").click();
  await square("c6").click();
  await expect(page.locator(".feedback")).toContainText("Bxc6", {
    timeout: 30000,
  });
  await page.reload();
  await button("Continue").click();
  await button("Hint").click();
  await button("Hint").click();
  await button("Pass").click();
  await expect(button("Next puzzle")).toBeEnabled();
  await button("Next map").click();
  await expect(page.locator(".worldTitle")).toContainText("Cactus Canyon");
  await page
    .locator(".landscape img[data-current]")
    .evaluate((image: HTMLImageElement) => image.decode());
  await page
    .locator('img[src="/map/world-landmarks.webp"]')
    .evaluate((image: HTMLImageElement) => image.decode());
  const model = await page.evaluate(async () => {
    const data = await fetch("/sets/regal.glb").then((r) => r.arrayBuffer());
    return new TextDecoder().decode(data.slice(0, 4));
  });
  expect(model).toBe("glTF");
  await button("Next puzzle").click();
  await expect(button("Hint")).toBeEnabled();
  await expect(square("e4")).not.toHaveAttribute(
    "aria-label",
    "e4 black knight",
  );
});

test("offline rated play loads a million-pack puzzle and restores it after a restart", async ({
  page,
  context,
}) => {
  const { button } = controls(page);
  await page.goto("/");
  await button("Settings").click();
  await expect(
    page.getByText("Ready for offline play", { exact: true }),
  ).toBeVisible({ timeout: 60000 });
  await context.setOffline(true);
  await page.evaluate(() => {
    const player = JSON.parse(localStorage.getItem("chessi.v1")!);
    player.history = ["slBiS", "KxNQA", "06YCj", "I4Cm8", "nX5OX"].map(
      (id) => ({ id, outcome: "clean", delta: 5, points: 4, xp: 25 }),
    );
    player.rating = 1000;
    localStorage.setItem("chessi.v1", JSON.stringify(player));
  });
  const batches = new Set<string>();
  page.on("response", (r) => {
    if (r.ok() && /\/tactics\/\d+\.gz$/.test(r.url())) batches.add(r.url());
  });
  await page.reload();
  await button("Start").click();
  await button("Hint").click();
  const before = await page.locator(".square.hint").getAttribute("data-square");
  const readId = () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem("chessi.v1")!).attempt.id,
    );
  const id = await readId();
  await expect(page.locator(".training")).toContainText("Failed");
  await page.reload();
  await button("Continue").click();
  await expect(page.locator(".square.hint")).toHaveAttribute(
    "data-square",
    before!,
  );
  expect(await readId()).toBe(id);
  expect(batches.size).toBe(1);
});
