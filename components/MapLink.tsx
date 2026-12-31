import { ChevronRight, Map } from "lucide-react";
import { stages, worlds } from "../lib/trail";

// The top half of each world atlas holds the skyline. The bottom third
// contains three independent scenery sprites used by the journey.
export function MapLink({
  world,
  stage,
  open,
}: {
  world: number;
  stage: number;
  open: () => void;
}) {
  const [name, sky, horizon, grass, shade] = worlds[world];
  return (
    <div className="mapLink">
      <button
        className="rowAction"
        data-sound="travel"
        aria-label="Explore maps"
        aria-description={
          name +
          ", map " +
          (world + 1) +
          ", stage " +
          (stage + 1) +
          " of " +
          stages
        }
        onClick={open}
      >
        <ChevronRight className="mapArrow" />
      </button>
      <span
        className="mapArt"
        aria-hidden="true"
        style={
          {
            "--atlas":
              "url(/map/world-" + String(world + 1).padStart(2, "0") + ".webp)",
            "--sky": sky,
            "--horizon": horizon,
            "--grass": grass,
            "--shade": shade,
          } as React.CSSProperties
        }
      >
        <i />
        <i />
        <i />
      </span>
      <span className="mapLabel">
        <Map size={18} />
        Map
        <span>
          {" "}
          {world + 1} · Stage {stage + 1}/{stages}
        </span>
      </span>
      <b>{name}</b>
    </div>
  );
}
