import type { Profile } from "./game";

export const boards = {
  Aurora: { cost: 100, light: "#cdf9ef", dark: "#367b86" },
  Blossom: { cost: 250, light: "#ffead8", dark: "#b46881" },
  Eclipse: { cost: 500, light: "#ddd7fc", dark: "#594d86" },
};
export const pawns = {
  Sapphire: { cost: 150, filter: "hue-rotate(125deg) saturate(1.6)" },
  Ruby: { cost: 300, filter: "hue-rotate(-92deg) saturate(1.8)" },
  Gold: {
    cost: 600,
    filter: "hue-rotate(-44deg) saturate(2.3) brightness(1.24)",
  },
};
export type Item = keyof typeof boards | keyof typeof pawns;
export const catalog = { ...boards, ...pawns };

export function purchase(s: Profile, item: Item): Profile {
  const { cost } = catalog[item];
  if (s.points < cost || s.owned?.includes(item)) return s;
  return { ...s, points: s.points - cost, owned: [...(s.owned ?? []), item] };
}
