import { Map } from "lucide-react";
import { stages, worlds } from "../lib/trail";

export function MapLink({
  world,
  stage,
  open,
}: {
  world: number;
  stage: number;
  open: () => void;
}) {
  const name = worlds[world][0];
  return (
    <button
      className="tool mapLink"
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
      title={"Explore maps · " + name}
      onClick={open}
    >
      <Map aria-hidden="true" />
      <span>Map</span>
    </button>
  );
}
