export const motionQuery = "(prefers-reduced-motion: reduce)";

// The launch script resolves the same setting before the first paint.
export function watchMotion(preference: string) {
  const system = window.matchMedia?.(motionQuery);
  function sync() {
    document.documentElement.dataset.motion =
      preference === "full" || preference === "reduced"
        ? preference
        : system?.matches
          ? "reduced"
          : "full";
  }
  sync();
  if (!system || preference !== "system") return;
  if (!system.addEventListener) {
    system.addListener(sync);
    return () => system.removeListener(sync);
  }
  system.addEventListener("change", sync);
  return () => system.removeEventListener("change", sync);
}

export function reducedMotion() {
  return document.documentElement.dataset.motion === "reduced";
}
