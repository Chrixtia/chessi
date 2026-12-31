import { memo, useLayoutEffect, useRef } from "react";
import { stages, worlds, worldAtlas } from "../lib/trail";

// Orthographic projection in percentages of the landscape. Each point
// rotates around the horizontal axis at a radius set by its distance from it.
const radius = 69;
const centerY = 94.8;
const horizon = Math.PI / 2;
const angle = (step: number, view: number) => 0.42 + (step - view) * 0.265;
function surface(x: number, a: number) {
  return centerY - Math.sqrt(radius ** 2 - x ** 2) * Math.sin(a);
}
export function tile(step: number, view: number) {
  const a = Math.min(1.52, angle(step, view));
  const x = [0, 16, 0, -16][(step + 4) % 4];
  return { x: 50 + x, y: surface(x, a), scale: Math.cos(a) };
}

// Keep the projection continuous across all 300 stages, including a lap
// rollover. Rows either side of a border share one camera and horizon.
export const worldAt = (step: number) =>
  Math.floor(Math.max(0, step) / stages) % worlds.length;

export function scenery(view: number) {
  const world = worldAt(view);
  const next = (world + 1) % worlds.length;
  const blend = Math.max(0, (view % stages) - (stages - 1));
  return { world, next, blend };
}

// Each row references the five-column Blender sheet in art/landmarks.py.
// The first four are landmarks, the rest smaller details along the path.
const landmarks = [
  [0, 3, 10, 11, 15, 12, 19, 18],
  [6, 10, 11, 8, 21, 12, 14, 9],
  [1, 7, 10, 0, 20, 18, 24, 13],
  [5, 2, 11, 3, 16, 13, 15, 18],
  [6, 7, 10, 8, 24, 14, 17, 13],
  [4, 11, 0, 23, 22, 15, 14, 12],
  [3, 0, 11, 10, 18, 19, 9, 15],
  [10, 2, 0, 11, 19, 17, 16, 13],
  [7, 6, 8, 3, 18, 12, 14, 13],
  [8, 6, 10, 7, 9, 21, 14, 12],
  [2, 5, 3, 11, 17, 16, 13, 15],
  [23, 4, 8, 6, 22, 24, 14, 16],
  [6, 8, 11, 10, 21, 15, 12, 14],
  [1, 10, 7, 2, 13, 24, 17, 9],
  [8, 7, 5, 11, 14, 13, 15, 18],
];

function paint(
  ctx: CanvasRenderingContext2D,
  atlases: Map<number, HTMLImageElement>,
  details: HTMLImageElement | null,
  view: number,
) {
  ctx.setTransform(ctx.canvas.width / 100, 0, 0, ctx.canvas.height / 100, 0, 0);
  ctx.clearRect(0, 0, 100, 100);
  const { world, next, blend } = scenery(view);
  function sky(index: number, opacity: number) {
    const atlas = atlases.get(index);
    if (!atlas?.naturalWidth || opacity === 0) return;
    const size = atlas.naturalWidth;
    ctx.globalAlpha = opacity;
    ctx.drawImage(atlas, 0, 0, size, size / 2, 0, 0, 100, 50);
    ctx.globalAlpha = 1;
  }
  sky(world, 1 - blend);
  sky(next, blend);

  // Trace the curved edges of a latitude band, including the partial row
  // disappearing behind the crest. A solid base avoids subpixel seams.
  function edge(left: number, right: number, a: number) {
    const segments = Math.ceil(Math.abs(right - left) / 3);
    for (let i = 0; i <= segments; i++) {
      const x = left + ((right - left) * i) / segments;
      ctx.lineTo(50 + x, surface(x, a));
    }
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(50, centerY, radius, 0, 2 * Math.PI);
  ctx.clip();
  const first = Math.floor(view) - 3;
  const lapLength = stages * worlds.length;
  const lastStage = (Math.floor(view / lapLength) + 1) * lapLength - 1;
  const last = Math.floor(view) + 6;
  for (let row = first; row <= last; row++) {
    const bottom = angle(row - 0.5, view);
    if (bottom >= horizon) break;
    const [, , , light, dark] = worlds[worldAt(Math.min(row, lastStage))];
    // Paint each incoming biome up to the rim. Its leading edge rolls
    // down the sphere with its first stage, in either scroll direction.
    if (
      row === first ||
      (row <= lastStage && worldAt(row) !== worldAt(row - 1))
    ) {
      ctx.beginPath();
      edge(-50, 50, bottom);
      ctx.lineTo(100, 0);
      ctx.lineTo(0, 0);
      ctx.fillStyle = light;
      ctx.fill();
    }
    ctx.fillStyle = dark;
    const top = Math.min(horizon, angle(row + 0.5, view));
    ctx.beginPath();
    for (let col = -3; col <= 3; col++) {
      if ((col + row) % 2) continue;
      const left = col * 16 - 8;
      ctx.moveTo(50 + left, surface(left, top));
      edge(left, left + 16, top);
      edge(left + 16, left, bottom);
      ctx.closePath();
    }
    ctx.fill();
  }
  const shade = ctx.createRadialGradient(56, 36, 3, 54, 42, 61);
  shade.addColorStop(0, "#ffffbe55");
  shade.addColorStop(0.6, "#ffffbe00");
  shade.addColorStop(1, "#13224760");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 100, 100);
  ctx.restore();

  // Draw back to front. Trees emerge over the rim and lean outwards.
  for (let row = Math.min(last, lastStage); row >= first; row--) {
    const biome = worldAt(row);
    const atlas = atlases.get(biome);
    if (!atlas?.naturalWidth) continue;
    const size = atlas.naturalWidth;
    // Derive the layout from the stage so scrolling back restores every prop.
    const stage = ((row % stages) + stages) % stages;
    const group = stage + biome * 7;
    const objects = landmarks[biome];
    for (const side of [-1, 1]) {
      const key = group + (side === 1 ? 3 : 0);
      const village = [1, -1, -1, 1, -1][group % 5] === side;
      for (const lane of [2, 1, 0]) {
        if (lane === 2 && key % 3 === 0) continue;
        if (lane === 0 && key % 7 === 2) continue;
        const seed = row * 13 + lane * 7 + side * 5 + biome;
        const x = side * (27 + lane * 8 + 1.8 * Math.sin(seed));
        const a = angle(row + 0.3 * Math.cos(seed), view);
        if (a > horizon + 0.18 || a < -0.5) continue;
        const near = Math.max(0, Math.cos(a));
        const y = surface(x, Math.min(horizon, a));
        const scale =
          (0.36 + near * 0.73) *
          (lane === 0 ? 0.48 : lane === 2 ? 0.72 : 0.88) *
          (1 + 0.12 * Math.sin(seed * 3)) *
          Math.min(1, (horizon + 0.18 - a) / 0.18);
        const landmark = lane === 1 && village && group % 5 !== 3;
        const detail = lane === 0 && key % 3 !== 1;
        ctx.save();
        ctx.translate(50 + x, y);
        ctx.scale(side * scale, scale);
        ctx.beginPath();
        ctx.ellipse(0, 0, 6, near * 2.4, 0, 0, 2 * Math.PI);
        ctx.fillStyle = "#17243642";
        ctx.fill();
        if (details?.naturalWidth && (landmark || detail)) {
          const cell = details.naturalWidth / 5;
          const id = objects[landmark ? group % 4 : 4 + (key % 4)];
          ctx.rotate(0.09);
          const width = landmark ? 21 : 19;
          ctx.drawImage(
            details,
            (id % 5) * cell,
            Math.floor(id / 5) * cell,
            cell,
            cell,
            -width / 2,
            -width * 0.855,
            width,
            width,
          );
        } else {
          const sprite = lane === 0 ? 2 : (key + lane) % 2;
          ctx.rotate(0.19 + Math.sin(seed) * 0.1);
          ctx.drawImage(
            atlas,
            (sprite * size) / 3,
            size / 2,
            size / 3,
            size / 2,
            -100 / 6,
            -34,
            100 / 3,
            50,
          );
        }
        ctx.restore();
      }
    }
  }
}

export const Globe = memo(function Globe({ view }: { view: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const details = useRef<HTMLImageElement>(null);
  const atlases = useRef(new Map<number, HTMLImageElement>());
  const world = worldAt(Math.round(view));
  // Coalesce image loads. A fast pan uses a smaller buffer until it settles.
  const latest = useRef(view);
  const sizes = useRef({ rest: 900, moving: 540 });
  const frame = useRef(0);
  const settle = useRef<number | undefined>(undefined);
  function draw() {
    cancelAnimationFrame(frame.current);
    const el = canvas.current;
    if (!el) return;
    const size =
      sizes.current[settle.current === undefined ? "rest" : "moving"];
    if (el.width !== size) el.width = el.height = size;
    const ctx = el.getContext("2d");
    if (ctx) paint(ctx, atlases.current, details.current, latest.current);
  }
  function schedule() {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(draw);
  }
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      const rest = Math.min(900, Math.ceil(width * devicePixelRatio));
      if (!rest) return;
      sizes.current = { rest, moving: Math.min(rest, 540, Math.ceil(width)) };
      schedule();
    });
    observer.observe(canvas.current!);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
      clearTimeout(settle.current);
    };
  }, []);
  useLayoutEffect(() => {
    if (latest.current !== view) {
      latest.current = view;
      clearTimeout(settle.current);
      settle.current = window.setTimeout(() => {
        settle.current = undefined;
        draw();
      }, 130);
    }
    draw();
  }, [view]);
  return (
    <>
      {[-1, 0, 1].map((delta) => {
        const index = (world + delta + worlds.length) % worlds.length;
        return (
          <img
            hidden
            key={index}
            data-current={delta === 0 ? "" : undefined}
            ref={(img) => {
              if (img) atlases.current.set(index, img);
              else atlases.current.delete(index);
            }}
            alt=""
            src={worldAtlas(index)}
            decoding="async"
            onLoad={schedule}
          />
        );
      })}
      <img
        hidden
        ref={details}
        alt=""
        src="/map/world-landmarks.webp"
        onLoad={schedule}
      />
      <canvas aria-hidden ref={canvas} width={900} height={900} />
    </>
  );
});
