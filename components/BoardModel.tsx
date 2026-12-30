import { useEffect, useRef, useState } from "react";
import type { SetName } from "../lib/shop";

// Load WebGL only for collectible sets. Keep the prerendered surface visible
// until the first frame, and on devices that lose or lack a WebGL context.
export function BoardModel({
  name,
  preview = false,
}: {
  name: SetName;
  preview?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const draw = useRef<((angle: number) => void) | undefined>(undefined);
  const [ready, setReady] = useState(false);
  const [angle, setAngle] = useState(24);
  const drag = useRef<number | null>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const controller = new AbortController();
    const { signal } = controller;
    const fallback = () => {
      controller.abort();
      setReady(false);
    };
    canvas.addEventListener("webglcontextlost", fallback, { signal });
    import("../lib/render-board")
      .then(async ({ mountBoard }) => {
        if (signal.aborted) return;
        const render = await mountBoard(canvas, name, preview, signal);
        if (!signal.aborted && render) {
          draw.current = render;
          setReady(true);
        }
      })
      .catch(() => {
        if (!signal.aborted) fallback();
      });
    return () => controller.abort();
  }, [name, preview]);
  function rotate(value: number) {
    const turn = ((value % 360) + 360) % 360;
    setAngle(turn);
    draw.current?.(turn);
  }
  return (
    <>
      <canvas
        ref={ref}
        className="boardModel"
        aria-hidden="true"
        data-ready={ready}
        onPointerDown={(e) => {
          if (!preview || !ready) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = e.clientX - angle;
        }}
        onPointerMove={(e) => {
          if (drag.current !== null)
            rotate(Math.round(e.clientX - drag.current));
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      />
      {preview && ready && (
        <input
          className="turnBoard"
          type="range"
          min={0}
          max={359}
          value={angle}
          aria-label="Rotate board"
          aria-valuetext={angle + " degrees"}
          onChange={(e) => rotate(Number(e.target.value))}
        />
      )}
    </>
  );
}
