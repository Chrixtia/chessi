import { useEffect, useState } from "react";

export function useOfflineStatus(loading: boolean) {
  const [status, setStatus] = useState("Saving puzzles for offline play…");
  useEffect(() => {
    if (loading) return;
    let live = true;
    async function prepare() {
      if (process.env.NODE_ENV !== "production" || !navigator.serviceWorker) {
        setStatus("Offline play is unavailable in this browser.");
        return;
      }
      const registration = await navigator.serviceWorker.register("/sw.js");
      const installing = registration.installing;
      if (installing && !registration.active) {
        installing.addEventListener("statechange", () => {
          if (live && installing.state === "redundant")
            setStatus(
              "Offline download failed. Reload when connected to retry.",
            );
        });
      }
      await navigator.serviceWorker.ready;
      if (live) setStatus("Ready for offline play");
    }
    prepare().catch(() => {
      if (live) setStatus("Offline play is unavailable in this browser.");
    });
    return () => {
      live = false;
    };
  }, [loading]);
  return status;
}
