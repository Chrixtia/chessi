import { useState, useLayoutEffect, useRef, type CSSProperties } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Expand,
  Flag,
  LockKeyhole,
  Map as MapIcon,
} from "lucide-react";
import { gsap } from "gsap";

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
export const stages = 20;
export const currentWorld = (solved: number) =>
  Math.floor(solved / stages) % worlds.length;
export const worldName = (solved: number) => worlds[currentWorld(solved)][0];
const tau = Math.PI * 2;

// Project each point onto the same sphere as the Blender camera (radius 69%, horizon 25.8%).
function point(step: number, camera: number, world: number) {
  const latitude = Math.min(Math.PI / 2, 0.21 + 0.222 * (step - camera));
  const longitude =
    0.294 *
    Math.sin((step - 0.58) * (1.63 + 0.12 * Math.sin(world)) + world * 2.1);
  const scale = Math.max(0.1, Math.cos(latitude));
  return {
    x: 50 + 69 * Math.sin(longitude) * scale,
    y: 94.8 - 69 * Math.sin(latitude),
    scale,
  };
}
function trail(camera: number, world: number) {
  const edge = (side: number) =>
    Array.from({ length: 101 }, (_, i) => {
      const { x, y, scale } = point(camera - 2 + i * 0.085, camera, world);
      return (x + side * scale * 5).toFixed(2) + "," + y.toFixed(2);
    });
  return "M" + edge(1).join(" L") + " L" + edge(-1).reverse().join(" L") + " Z";
}

export function Journey({
  solved,
  open,
  preview,
}: {
  solved: number;
  open?: () => void;
  preview?: number;
}) {
  const active = currentWorld(solved);
  const world = preview ?? active;
  const [title, sky, mist] = worlds[world];
  const count = solved % stages;
  const done = solved >= worlds.length * stages || world < active;
  const stage = world === active ? count : done ? stages : 0;
  const prior = useRef(solved);
  const [travel, setTravel] = useState(1);
  const [note, tell] = useState("");
  useLayoutEffect(() => {
    tell("");
    if (
      preview !== undefined ||
      prior.current + 1 !== solved ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      prior.current = solved;
      setTravel(1);
      return;
    }
    prior.current = solved;
    const frame = { progress: 0 };
    setTravel(0);
    const move = gsap.to(frame, {
      progress: 1,
      duration: 1.15,
      ease: "power2.inOut",
      onUpdate: () => setTravel(frame.progress),
    });
    return () => {
      move.kill();
    };
  }, [solved, preview]);
  const camera = Math.min(stage, stages - 1) - 1 + travel;
  const path = trail(camera, world);
  const jump = Math.min(1, travel * 1.7);
  const pawn = point(stage - 1 + jump, camera, world);
  return (
    <section
      className="journey"
      aria-label={title + " map"}
      style={{ "--sky": sky, "--mist": mist } as CSSProperties}
    >
      <div
        className="landscape"
        key={world}
        style={{
          backgroundImage:
            "url(/map/world-" + String(world + 1).padStart(2, "0") + ".webp)",
          transform: "scale(" + (1 + Math.sin(travel * Math.PI) * 0.028) + ")",
        }}
      />
      <svg
        viewBox="0 0 100 100"
        className="trail"
        preserveAspectRatio="none"
        aria-hidden
      >
        <path
          d={path}
          fill="#b67930"
          stroke="#744217"
          strokeWidth=".65"
          opacity=".48"
        />
        <path
          d={path}
          transform="translate(0 -.3)"
          fill="#fce29a"
          stroke="#ffefb2"
          strokeWidth=".35"
        />
      </svg>
      <div className="steps">
        {Array.from({ length: stages + 6 }, (_, i) => {
          if (i < camera - 0.94 || i > camera + 5.4) return null;
          const { x, y, scale } = point(i, camera, world);
          const current = stage === i && active === world;
          const reached = i < stage;
          const level = (i % stages) + 1;
          const label =
            "Stage " +
            level +
            (current ? " current" : reached ? " complete" : " locked");
          return (
            <button
              key={i}
              className={
                "medal " +
                (current
                  ? "here"
                  : reached
                    ? "earned"
                    : i >= stages
                      ? "beyond"
                      : "")
              }
              aria-label={label}
              style={
                {
                  "--factor": scale,
                  left: x + "%",
                  top: y + "%",
                  opacity: Math.min(1, (94 - y) / 9),
                  zIndex: 30 - i,
                } as CSSProperties
              }
              onClick={() => tell(note ? "" : label)}
            >
              <span>{reached ? <Check strokeWidth={4} /> : level}</span>
            </button>
          );
        })}
        {active === world && (
          <div
            className="walker"
            style={{
              left: pawn.x + "%",
              top: pawn.y - Math.sin((jump * tau) / 2) * 7 + "%",
              width: 22 * pawn.scale + "%",
              height: "min(21%,24cqw)",
              transform:
                "translate(-50%,-84%) rotate(" +
                Math.sin(jump * tau) * 9 +
                "deg)",
            }}
          />
        )}
      </div>
      <div className="worldTitle">
        <span className="worldNo">
          <Flag size={17} fill="currentColor" />
          {preview === undefined ? count + 1 + "/" + stages : world + 1}
        </span>
        <h2>{title}</h2>
        {open && (
          <button className="seeMaps" aria-label="Explore maps" onClick={open}>
            <Expand size={19} />
          </button>
        )}
      </div>
      {note && (
        <button className="note" onClick={() => tell("")}>
          {note}
        </button>
      )}
    </section>
  );
}

export function Atlas({ solved }: { solved: number }) {
  const active = currentWorld(solved);
  const [index, show] = useState(active);
  const completed = solved >= stages * worlds.length || index < active;
  return (
    <>
      <h2>
        <MapIcon />
        Maps
      </h2>
      <Journey solved={solved} preview={index} />
      <div className="worldChooser">
        <button
          className="tool"
          aria-label="Previous map"
          onClick={() => show((index + worlds.length - 1) % worlds.length)}
        >
          <ChevronLeft />
        </button>
        <div>
          <b>
            Map {index + 1} of {worlds.length}
          </b>
          <p>
            {index === active ? (
              "Stage " + ((solved % stages) + 1) + " of " + stages
            ) : completed ? (
              "Completed"
            ) : (
              <>
                <LockKeyhole size={13} /> {index * stages - solved} solves to
                unlock
              </>
            )}
          </p>
        </div>
        <button
          className="tool"
          aria-label="Next map"
          onClick={() => show((index + 1) % worlds.length)}
        >
          <ChevronRight />
        </button>
      </div>
      {index !== active && (
        <button className="backTo" onClick={() => show(active)}>
          Return to {worldName(solved)}
        </button>
      )}
    </>
  );
}
