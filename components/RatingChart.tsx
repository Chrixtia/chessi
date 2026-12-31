import { useState } from "react";
import { TrendingUp } from "lucide-react";
import type { Profile } from "../lib/game";
import { ratingHistory } from "../lib/ratings";
import { sound } from "../lib/sound";

export function RatingChart({ s }: { s: Profile }) {
  const ratings = ratingHistory(s);
  const [selected, select] = useState<number>();
  const last = ratings.length - 1;
  const index = Math.min(last, selected ?? last);
  const start = s.history.length - last;
  const high = Math.max(...ratings),
    low = Math.min(...ratings);
  const padding = Math.max(2, Math.ceil((high - low) * 0.1));
  const min = low - padding,
    max = high + padding;
  const x = (i: number) => 52 + (i * 316) / Math.max(1, last);
  const y = (rating: number) => 12 + (92 * (max - rating)) / (max - min);
  const path = ratings
    .map((v, i) => (i ? "L" : "M") + x(i) + " " + y(v))
    .join(" ");
  const label = "Puzzle " + (start + index);
  return (
    <section className="trend">
      <h3>
        <TrendingUp size={19} /> Elo history
      </h3>
      {last < 1 ? (
        <p className="muted">
          {last < 0
            ? "Finish five placement puzzles to start your graph."
            : "Starting Elo " +
              ratings[0] +
              ". Finish another puzzle to see the change."}
        </p>
      ) : (
        <>
          <div className="reading">
            <span>{label}</span>
            <b>{ratings[index]} Elo</b>
          </div>
          <div
            className="plot"
            data-inspected={selected !== undefined || undefined}
          >
            <svg
              viewBox="0 0 380 132"
              role="img"
              aria-label={`Puzzle Elo from ${ratings[0]} to ${ratings[last]} over ${ratings.length} results. Low ${low}, high ${high}.`}
            >
              <defs>
                <linearGradient id="area" x2="0" y2="1">
                  <stop stopColor="#a8da6b" stopOpacity=".38" />
                  <stop offset="1" stopColor="#a8da6b" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[max, Math.round((high + low) / 2), min].map((v) => (
                <g key={v}>
                  <text x="40" y={y(v) + 5} textAnchor="end">
                    {v}
                  </text>
                  <path
                    d={`M52 ${y(v)}H368`}
                    stroke="#ffffff26"
                    strokeDasharray="4 4"
                  />
                </g>
              ))}
              <path
                className="chartArea"
                d={path + " V106 H52 Z"}
                fill="url(#area)"
              />
              <path
                className="chartLine"
                pathLength="1"
                d={path}
                fill="none"
                stroke="var(--lime)"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path
                className="chartCursor"
                d={`M${x(index)} 12V104`}
                stroke="#ffda85"
                strokeDasharray="3 3"
              />
              <circle
                className="chartCursor"
                cx={x(index)}
                cy={y(ratings[index])}
                r="5"
                stroke="#292d32"
                strokeWidth="2"
                fill="#ffda85"
              />
              <text x="52" y="127">
                #{start}
              </text>
              <text x="368" y="127" textAnchor="end">
                #{s.history.length}
              </text>
            </svg>
            <input
              type="range"
              aria-label="Inspect puzzle Elo"
              aria-valuetext={label + ", " + ratings[index] + " Elo"}
              min={0}
              max={last}
              value={index}
              onChange={(e) => {
                select(Number(e.target.value));
                sound("step");
              }}
            />
          </div>
        </>
      )}
    </section>
  );
}
