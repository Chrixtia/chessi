export const defaultMotion = "full";
export const motionQuery = "(prefers-reduced-motion: reduce)";

// The launch script resolves the same setting before the first paint.
export function watchMotion(preference: string) {
  const root = document.documentElement;
  if (preference === "full" || preference === "reduced") {
    root.dataset.motion = preference;
    return;
  }
  let system: MediaQueryList | undefined;
  try {
    system = window.matchMedia?.(motionQuery);
  } catch {
    // Some browsers restrict access to device preferences.
  }
  function sync() {
    root.dataset.motion = system?.matches ? "reduced" : "full";
  }
  sync();
  if (system?.addEventListener) {
    system.addEventListener("change", sync);
    return () => system.removeEventListener("change", sync);
  }
  system?.addListener?.(sync);
  return () => system?.removeListener?.(sync);
}

export function reducedMotion() {
  return document.documentElement.dataset.motion === "reduced";
}
