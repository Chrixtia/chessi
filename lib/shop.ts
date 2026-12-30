import type { Profile } from "./game";

export const boards = {
  Forest: { cost: 0, light: "#eeeed2", dark: "#779656" },
  Ocean: { cost: 0, light: "#e1eaf2", dark: "#6487a5" },
  Walnut: { cost: 0, light: "#f1dbbb", dark: "#ac7856" },
  Lagoon: { cost: 0, light: "#dcffef", dark: "#328376" },
  Sienna: { cost: 0, light: "#ffebca", dark: "#ae5743" },
  Aurora: { cost: 0, light: "#cdf9ef", dark: "#367b86" },
  Glacier: { cost: 0, light: "#eeffff", dark: "#5571b1" },
  Blossom: { cost: 0, light: "#ffead8", dark: "#b46881" },
  Eclipse: { cost: 0, light: "#ddd7fc", dark: "#594d86" },
  Midnight: { cost: 0, light: "#ffdfa3", dark: "#303254" },
  Slate: { cost: 0, light: "#e3e8ee", dark: "#575e6b" },
};
export const pawns = {
  Panda: { cost: 65, src: "/map/panda.webp" },
  Bear: { cost: 110, src: "/map/bear.webp" },
  Fox: { cost: 40, src: "/map/fox.webp" },
  Orbit: { cost: 90, src: "/map/orbit.webp" },
  Monarch: { cost: 180, src: "/map/monarch.webp" },
  Sapphire: { cost: 150, filter: "hue-rotate(125deg) saturate(1.6)" },
  Ruby: { cost: 300, filter: "hue-rotate(-92deg) saturate(1.8)" },
  Gold: {
    cost: 600,
    filter: "hue-rotate(-44deg) saturate(2.3) brightness(1.24)",
  },
};
export const pieceSets = {
  Alpine: {
    cost: 30,
    dir: "alpine",
    color: "Glacier",
    material: "Faceted ice · silver trim",
  },
  Jade: {
    cost: 75,
    dir: "jade",
    color: "Lagoon",
    material: "Veined stone · carved lotus",
  },
  Regal: {
    cost: 160,
    dir: "regal",
    color: "Midnight",
    material: "Rosewood · brass and garnet",
  },
} as const;

export type SetName = keyof typeof pieceSets;
export function isSet(name?: string): name is SetName {
  return !!name && Object.hasOwn(pieceSets, name);
}

export const catalog = { ...pawns, ...pieceSets };
export type Item = keyof typeof catalog;
export type Style = Item | "Pine" | "Merida" | keyof typeof boards;

export function isBoard(name: string): name is keyof typeof boards {
  return Object.hasOwn(boards, name);
}

export function boardSource(name: string, size: "full" | "preview" = "full") {
  const finish = isBoard(name) ? name.toLowerCase() : "forest";
  return `/boards/${size === "preview" ? "previews/" : ""}${finish}.webp`;
}

export function pieceSource(
  set: string | undefined,
  color: string,
  type: string,
) {
  const file = color + type.toUpperCase();
  if (isSet(set)) {
    const { dir } = pieceSets[set];
    return `/pieces/${dir}/${file}.webp`;
  }
  return `/merida/${file}.svg`;
}
export function pawnStyle(name?: string) {
  const pawn = pawns[name as keyof typeof pawns];
  return {
    src: pawn && "src" in pawn ? pawn.src : "/map/pawn.webp",
    filter: pawn && "filter" in pawn ? pawn.filter : undefined,
  };
}
export function purchase(s: Profile, item: Item): Profile {
  const { cost } = catalog[item];
  if (s.points < cost || s.owned?.includes(item)) return s;
  return { ...s, points: s.points - cost, owned: [...(s.owned ?? []), item] };
}
