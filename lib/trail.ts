export const stages = 20;
export const worlds = [
  ["Pinecrest", "#358cc6", "#adeeff", "#abda64", "#88c44c"],
  ["Cactus Canyon", "#d6633c", "#ffdb8d", "#e5b275", "#d89254"],
  ["Snowcap Summit", "#5578c6", "#c7f6ff", "#cee5fa", "#a2ccec"],
  ["Cherry Grove", "#bf6897", "#ffe4d8", "#d4e58a", "#c0d26c"],
  ["Crystal Caves", "#5541a3", "#d8a0ff", "#a997e7", "#9280ce"],
  ["Palm Island", "#138fa7", "#adfff5", "#fee59b", "#fcd378"],
  ["Autumn Woods", "#b85842", "#ffc36a", "#d9ad59", "#c69749"],
  ["Mushroom Vale", "#24768b", "#afe4cb", "#7ec4a4", "#63ac94"],
  ["Rook Heights", "#435575", "#c6ceef", "#aac1cb", "#93a2b6"],
  ["Ember Ridge", "#78263c", "#ffa256", "#de8a5c", "#b86144"],
  ["Wisteria Way", "#865ab5", "#ffd5e4", "#c5e285", "#99cf72"],
  ["Coral Coast", "#206fb7", "#83ffff", "#75d7d9", "#52b7c3"],
  ["Ancient Ruins", "#815644", "#f4deb0", "#d7bea2", "#bf9677"],
  ["Moonlit Pines", "#282563", "#807bc8", "#7796d1", "#6279bc"],
  ["Crown Citadel", "#d16639", "#ffec9e", "#f6df99", "#edbf65"],
] as const;

export function worldAtlas(index: number) {
  return "/map/world-" + String(index + 1).padStart(2, "0") + ".webp";
}

const squaresPerLevel = 4;
export const maxLevel = 1 + (worlds.length * stages) / squaresPerLevel;
export const squareCost = (world: number) => 25 + 5 * world;

// Store cumulative thresholds so the map, unlock labels and level meter agree.
const thresholds = [0];
for (let world = 0; world < worlds.length; world++) {
  thresholds.push(thresholds[world] + stages * squareCost(world));
}
export const lapXP = thresholds[worlds.length];
export function xpAt(world: number, stage = 0) {
  return thresholds[world] + stage * squareCost(world);
}

export function progress(xp: number) {
  const lap = Math.floor(xp / lapXP);
  const localXP = xp % lapXP;
  const world = thresholds.findIndex((value) => value > localXP) - 1;
  const earned = localXP - thresholds[world];
  const cost = squareCost(world);
  const stage = Math.floor(earned / cost);
  return {
    step: (lap * worlds.length + world) * stages + stage,
    world,
    stage,
    remainder: earned % cost,
    lap,
  };
}

export function levelProgress(xp: number) {
  const { step, world, stage, remainder, lap } = progress(xp);
  if (lap > 0) return { level: maxLevel, earned: lapXP, required: lapXP };
  const cost = squareCost(world);
  return {
    level: 1 + Math.floor(step / squaresPerLevel),
    earned: (stage % squaresPerLevel) * cost + remainder,
    required: squaresPerLevel * cost,
  };
}
