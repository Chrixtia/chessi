import { useLayoutEffect, useRef } from "react";
import { worlds } from "../lib/trail";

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

function paint(
  ctx: CanvasRenderingContext2D,
  atlas: HTMLImageElement,
  world: number,
  view: number,
) {
  const [, , , light, dark] = worlds[world];
  const size = atlas.naturalWidth;
  ctx.setTransform(ctx.canvas.width / 100, 0, 0, ctx.canvas.height / 100, 0, 0);
  ctx.clearRect(0, 0, 100, 100);
  if (size) ctx.drawImage(atlas, 0, 0, size, size / 2, 0, 0, 100, 50);

  // Trace the curved edges of a latitude band, including the partial row
  // disappearing behind the crest. A solid base avoids subpixel seams.
  function edge(left: number, right: number, a: number) {
    for (let i = 0; i <= 10; i++) {
      const x = left + ((right - left) * i) / 10;
      ctx.lineTo(50 + x, surface(x, a));
    }
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(50, centerY, radius, 0, 2 * Math.PI);
  ctx.clip();
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 100, 100);
  ctx.fillStyle = dark;
  const first = Math.floor(view) - 3;
  const last = Math.floor(view) + 6;
  for (let row = first; row <= last; row++) {
    const bottom = angle(row - 0.5, view);
    if (bottom >= horizon) break;
    const top = Math.min(horizon, angle(row + 0.5, view));
    for (let col = -3; col <= 3; col++) {
      if ((col + row) % 2) continue;
      const left = col * 16 - 8;
      ctx.beginPath();
      edge(left, left + 16, top);
      edge(left + 16, left, bottom);
      ctx.fill();
    }
  }
  const shade = ctx.createRadialGradient(56, 36, 3, 54, 42, 61);
  shade.addColorStop(0, "#ffffbe55");
  shade.addColorStop(0.6, "#ffffbe00");
  shade.addColorStop(1, "#13224760");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 100, 100);
  ctx.restore();
  if (!size) return;

  // Draw back to front. Trees emerge over the rim and lean outwards.
  for (let row = last; row >= first; row--) {
    for (const side of [-1, 1]) {
      for (let lane = 0; lane < 3; lane++) {
        const seed = row * 13 + lane * 7 + side * 5 + world;
        const x = side * (27 + lane * 6 + 2.3 * Math.sin(seed));
        const a = angle(row + 0.43 * Math.cos(seed), view);
        if (a > horizon + 0.18 || a < -0.5) continue;
        const near = Math.max(0, Math.cos(a));
        const y = surface(x, Math.min(horizon, a));
        const scale =
          (0.36 + near * 0.73) *
          (lane === 0 ? 0.43 : 1) *
          Math.min(1, (horizon + 0.18 - a) / 0.18);
        const sprite = lane === 0 ? 2 : Math.abs(row + lane + side) % 2;
        ctx.save();
        ctx.translate(50 + x, y);
        ctx.scale(side * scale, scale);
        ctx.beginPath();
        ctx.ellipse(0, 0, 6, near * 2.4, 0, 0, 2 * Math.PI);
        ctx.fillStyle = "#17243642";
        ctx.fill();
        ctx.rotate(0.26);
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
        ctx.restore();
      }
    }
  }
}

export function Globe({ world, view }: { world: number; view: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const atlas = useRef<HTMLImageElement>(null);
  const path = "/map/world-" + String(world + 1).padStart(2, "0") + ".webp";
  function draw() {
    const ctx = canvas.current?.getContext("2d");
    if (ctx && atlas.current) paint(ctx, atlas.current, world, view);
  }
  useLayoutEffect(draw, [view, world]);
  return (
    <>
      <img hidden ref={atlas} alt="" src={path} onLoad={draw} />
      <canvas aria-hidden ref={canvas} width={900} height={900} />
    </>
  );
}
