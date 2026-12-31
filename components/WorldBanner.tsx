import { Flag } from "lucide-react";
import type { pawnStyle } from "../lib/shop";
import { stages, worlds, worldAtlas } from "../lib/trail";

export function WorldBanner({
  world,
  stage,
  pawn,
}: {
  world: number;
  stage: number;
  pawn: ReturnType<typeof pawnStyle>;
}) {
  const [name, sky, mist, light, dark] = worlds[world];
  return (
    <div className="worldBanner">
      <svg className="panorama" viewBox="0 0 480 200" aria-hidden="true">
        <defs>
          <image id="biome" width="480" height="480" href={worldAtlas(world)} />
          <linearGradient id="sky" x2="0" y2="1">
            <stop stopColor={sky} />
            <stop offset=".7" stopColor={mist} />
          </linearGradient>
          <clipPath id="hill">
            <ellipse cx="335" cy="272" rx="290" ry="164" />
          </clipPath>
        </defs>
        <rect width="480" height="200" fill="url(#sky)" />
        <use href="#biome" y="-14" />
        <g clipPath="url(#hill)">
          <rect width="480" height="200" fill={light} />
          <path
            fill={dark}
            d="M250 101H480V129Q340 94 250 117Z M210 156Q340 121 480 156V200H210Z"
          />
          <path
            fill={light}
            d="M299 139Q340 131 381 139L413 200H267Z M314 105H366L370 115Q340 112 310 115Z"
          />
          <path
            fill={dark}
            d="M310 115 Q340 112 370 115 L381 139Q340 131 299 139Z"
          />
        </g>
        {/* The lower half of each atlas holds three scenery sprites. */}
        <svg x="136" y="30" width="148" height="180" viewBox="0 240 160 240">
          <use href="#biome" />
        </svg>
        <svg x="369" y="-10" width="180" height="240" viewBox="0 240 160 240">
          <use href="#biome" />
        </svg>
        <svg x="354" y="50" width="143" height="170" viewBox="160 240 160 240">
          <use href="#biome" />
        </svg>
        <svg x="169" y="16" width="156" height="229" viewBox="160 240 160 240">
          <use href="#biome" />
        </svg>
        <ellipse cx="341" cy="167" rx="58" ry="15" fill="#133e3950" />
        <rect x="293" y="141" width="94" height="33" rx="15" fill="#bd701a" />
        <rect
          x="293"
          y="133"
          width="94"
          height="32"
          rx="15"
          fill="#ffc541"
          stroke="#fff2a9"
          strokeWidth="4"
        />
        <ellipse cx="340" cy="148" rx="30" ry="10" fill="#a1602c80" />
        <image
          href={pawn.src}
          style={{ filter: pawn.filter }}
          x="264"
          y="9"
          width="152"
          height="166"
        />
      </svg>
      <div>
        <span>
          <Flag size={16} fill="currentColor" /> Stage {stage + 1} of {stages}
        </span>
        <b>{name}</b>
      </div>
    </div>
  );
}
