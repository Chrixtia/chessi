import type { Page } from "@playwright/test";
import { initial } from "../lib/game";

// Tests that play specific moves need a repeatable draw from the placement pool.
export const seededProfile = {
  cookies: [],
  origins: [
    {
      origin: "http://localhost:3000",
      localStorage: [
        {
          name: "chessi.v1",
          value: JSON.stringify({ ...initial, placementSeed: 0 }),
        },
      ],
    },
  ],
};

// Seed a saved preference once so a choice made during the test survives reloads.
export async function seedMotion(page: Page, motion: "system" | "reduced") {
  await page.addInitScript((motion) => {
    const key = "chessi.v1.settings";
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({ motion }));
  }, motion);
}
