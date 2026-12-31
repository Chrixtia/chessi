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
