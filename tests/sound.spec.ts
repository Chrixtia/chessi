import { seededProfile } from "./fixture";
import { test, expect } from "@playwright/test";

test.use({ storageState: seededProfile });

test("sound follows actions, respects mute across reloads and resumes on demand", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  // Count sources on the real Web Audio graph, including keyboard actions.
  await page.addInitScript(() => {
    const ramp = AudioParam.prototype.linearRampToValueAtTime;
    AudioParam.prototype.linearRampToValueAtTime = function (value, endTime) {
      document.documentElement.dataset.peak = String(value);
      return ramp.call(this, value, endTime);
    };
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      document.documentElement.dataset.sounds = String(
        Number(document.documentElement.dataset.sounds ?? 0) + 1,
      );
      start.call(this, when);
    };
  });
  const count = () =>
    page.evaluate(() => Number(document.documentElement.dataset.sounds ?? 0));
  async function audible(action: () => Promise<unknown>) {
    const before = await count();
    await action();
    await expect.poll(count).toBeGreaterThan(before);
  }
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const square = (name: string) => page.locator('[data-square="' + name + '"]');
  await page.goto("/");
  expect(await count()).toBe(0);
  await audible(() => button("Settings").click());
  await expect(page.locator("html")).toHaveAttribute("data-peak", "0.24");
  await audible(() => page.getByLabel("Board color").selectOption("Ocean"));
  await audible(() => page.getByLabel("Coordinates").uncheck());
  await page.getByLabel("Sound effects").uncheck();
  const muted = await count();
  await page.keyboard.press("Escape");
  await button("Start").click();
  await expect(button("Hint")).toBeEnabled();
  await square("f3").click();
  await square("f7").click();
  await expect(square("d8")).toHaveAttribute("aria-label", "d8 black king");
  expect(await count()).toBe(muted);
  await page.reload();
  await button("Settings").click();
  await expect(page.getByLabel("Sound effects")).not.toBeChecked();
  expect(await count()).toBe(0);
  await audible(() => page.getByLabel("Sound effects").check());
  await audible(() => page.keyboard.press("Escape"));
  await audible(() => button("Continue").click());
  await expect(button("Hint")).toBeEnabled();
  await audible(() => button("Flip board").click());
  await audible(() => square("f7").press("Enter"));
  await audible(() => button("Hint").click());
  await audible(() => button("Hint").click());
  await audible(() => button("Pass").click());
  await audible(() => button("Statistics").click());
  await audible(() => page.locator("summary").press("Enter"));
  await audible(() => button("Close").click());
  await audible(() => button("Next map").click());
  await audible(() => button("Retry").click());
});

test("unavailable audio never blocks a move or a result", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "AudioContext", {
      value: class {
        constructor() {
          throw Error("Audio unavailable");
        }
      },
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  for (const square of ["f3", "f7", "f7", "d7"])
    await page
      .locator('[data-square="' + square + '"]')
      .click({ timeout: 7000 });
  await expect(page.getByRole("button", { name: "Next puzzle" })).toBeEnabled();
});

test("board impacts and map animations generate their own local effects", async ({
  page,
}) => {
  await page.addInitScript(() => {
    // Reading frequency.value inside start() returns the oscillator's 440 Hz
    // default until the next audio quantum. Inspect the scheduled value.
    const scheduled = new WeakMap<AudioParam, number>();
    const set = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function (value, when) {
      scheduled.set(this, value);
      return set.call(this, value, when);
    };
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      start.call(this, when);
      document.documentElement.dataset.cues =
        (document.documentElement.dataset.cues ?? "") +
        scheduled.get(this.frequency) +
        ",";
    };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  for (const square of ["f3", "f7", "f7", "d7"])
    await page
      .locator('[data-square="' + square + '"]')
      .click({ timeout: 10000 });
  await expect(page.getByRole("button", { name: "Next puzzle" })).toBeEnabled();
  const sounds = () =>
    page.evaluate(
      () => document.documentElement.dataset.cues?.split(",").map(Number) ?? [],
    );
  await expect
    .poll(sounds)
    .toEqual(expect.arrayContaining([160, 180, 156, 340, 410, 950]));

  await page.getByRole("button", { name: "Next puzzle" }).click();
  await expect(
    page.getByRole("button", { name: "Hint", exact: true }),
  ).toBeEnabled();
  expect((await sounds()).filter((hz) => hz === 160)).toHaveLength(2);
});
