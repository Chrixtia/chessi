export const tileXP = 25;
export const stages = 20;
export const worldXP = stages * tileXP;
export const worlds = [
  ["Pinecrest", "#358cc6", "#adeeff"],
  ["Cactus Canyon", "#d6633c", "#ffdb8d"],
  ["Snowcap Summit", "#5578c6", "#c7f6ff"],
  ["Cherry Grove", "#bf6897", "#ffe4d8"],
  ["Crystal Caves", "#5541a3", "#d8a0ff"],
  ["Palm Island", "#138fa7", "#adfff5"],
  ["Autumn Woods", "#b85842", "#ffc36a"],
  ["Mushroom Vale", "#24768b", "#afe4cb"],
  ["Rook Heights", "#435575", "#c6ceef"],
  ["Ember Ridge", "#78263c", "#ffa256"],
  ["Wisteria Way", "#865ab5", "#ffd5e4"],
  ["Coral Coast", "#206fb7", "#83ffff"],
  ["Ancient Ruins", "#815644", "#f4deb0"],
  ["Moonlit Pines", "#282563", "#807bc8"],
  ["Crown Citadel", "#d16639", "#ffec9e"],
] as const;
export function progress(xp: number) {
  const step = Math.floor(xp / tileXP);
  return {
    step,
    world: Math.floor(xp / worldXP) % worlds.length,
    stage: step % stages,
    remainder: xp % tileXP,
    lap: Math.floor(step / (stages * worlds.length)),
  };
}
