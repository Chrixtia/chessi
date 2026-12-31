export const motionQuery = "(prefers-reduced-motion: reduce)";

// The launch script resolves the same setting before the first paint.
export function watchMotion(preference: string) {
  const system = matchMedia(motionQuery);
  function sync() {
    document.documentElement.dataset.motion =
      preference === "full" || preference === "reduced"
        ? preference
        : system.matches
          ? "reduced"
          : "full";
  }
  sync();
  system.addEventListener("change", sync);
  return () => system.removeEventListener("change", sync);
}

export function reducedMotion() {
  return document.documentElement.dataset.motion === "reduced";
}
