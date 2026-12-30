"use client";
import { useEffect, useState, useMemo, useRef } from "react";
import { gsap } from "gsap";
import {
  Settings,
  ArrowRightLeft,
  Lightbulb,
  ArrowRight,
  Check,
  RotateCcw,
  X,
  LoaderCircle,
  ChevronRight,
  Trophy,
  Gem,
  Flame,
  Star,
} from "lucide-react";
import { Board } from "../components/Board";
import Piece from "../components/Piece";
import { Atlas, Journey, stages, worldName } from "../components/Journey";
import { Stats } from "../components/Profile";
import { Dialog } from "../components/Dialog";
import {
  initial,
  loadProfile,
  match,
  position,
  finish,
  assist,
} from "../lib/game";
import { judge } from "../lib/engine";
import { Chess } from "chess.js";

const defaults = { sound: true, coords: true, theme: "Forest", focus: false };
type Modal = "" | "Map" | "Stats" | "Settings";
type Phase = "play" | "reply" | "thinking" | "mistake" | "won";

// Never supply the target square or play a move for the solver.
function clue(game: Chess, move: string) {
  const g = new Chess(game.fen());
  const m = g.move(move);
  if (m.san.endsWith("#")) return "Look for a check that leaves no escape.";
  if (m.san.endsWith("+")) return "Look for a forcing check.";
  if (m.promotion) return "Consider promoting a pawn.";
  if (m.captured) return "Look for a valuable capture.";
  return "Look for a quiet move that creates a threat.";
}
const key = "chessi.v1";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let audio: AudioContext | undefined;
function tick(win = false) {
  if (!window.AudioContext) return;
  const a = (audio ??= new AudioContext());
  for (const [i, f] of (win ? [523, 659, 784] : [270]).entries()) {
    const osc = a.createOscillator(),
      gain = a.createGain(),
      time = a.currentTime + 0.09 * i;
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0.08, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
    osc.connect(gain).connect(a.destination);
    osc.start(time);
    osc.stop(time + 0.12);
  }
}
export default function Home() {
  const [profile, setProfile] = useState(initial);
  const [p, setPuzzle] = useState(() => match(initial));
  const [prefs, setPrefs] = useState(defaults);
  const [modal, show] = useState<Modal>("");
  const [phase, setPhase] = useState<Phase>("play");
  const [index, setIndex] = useState(1);
  const [wrong, setWrong] = useState("");
  const [feedback, setFeedback] = useState("");
  const [hint, setHint] = useState("");
  const [invert, flip] = useState(false);

  const [storageError, warn] = useState(false);

  const [ready, setReady] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const game = useMemo(() => {
    const g = position(p, index);
    if (wrong) g.move(wrong);
    return g;
  }, [index, p, wrong]);
  const black = p.fen.split(" ")[1] === "w";
  const won = phase === "won",
    analyzing = phase === "thinking";
  const busy = phase === "thinking" || phase === "reply";
  const result = profile.history.at(-1);
  const missed = phase === "mistake" || phase === "thinking";
  useEffect(() => {
    try {
      const s = loadProfile(localStorage.getItem(key));
      setProfile(s);
      setPuzzle(match(s));
      const options = JSON.parse(
        localStorage.getItem(key + ".settings") || "{}",
      );
      setPrefs({ ...defaults, ...options });
    } catch {
      warn(true);
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(key, JSON.stringify(profile));
      localStorage.setItem(key + ".settings", JSON.stringify(prefs));
    } catch {
      warn(true);
    }
  }, [profile, prefs, ready]);
  useEffect(() => {
    if (
      panel.current &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const motion = gsap.fromTo(
        panel.current,
        { y: 5, opacity: 0.7 },
        { y: 0, opacity: 1, duration: 0.25 },
      );
      return () => {
        motion.kill();
      };
    }
  }, [phase, p]);
  const progress = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (won && !prefs.focus && innerWidth <= 800) {
      progress.current?.scrollIntoView({
        block: "nearest",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    }
  }, [won, prefs.focus]);
  function next() {
    if (innerWidth <= 800)
      window.scrollTo({
        top: 0,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    setPuzzle(match(profile));
    setIndex(1);
    setPhase("play");
    setHint("");
    setWrong("");
    flip(false);
  }
  async function play(uci: string) {
    if (phase !== "play") return;

    const test = position(p, index);
    test.move(uci);
    setHint("");
    if (prefs.sound) tick();
    if (uci !== p.moves[index] && !test.isCheckmate()) {
      setWrong(uci);
      setPhase("thinking");
      // Record the miss even if the tab closes while Stockfish is loading.
      setProfile(assist(profile, p));
      let credit = 0;
      try {
        const verdict = await judge(game.fen(), uci, p.moves[index]);
        setFeedback(verdict.text);
        credit = verdict.credit;
      } catch {
        setFeedback("Analysis unavailable. Retry or ask for a hint.");
      }
      setProfile(assist(profile, p, credit));
      setPhase("mistake");
      return;
    }
    if (index === p.moves.length - 1 || test.isCheckmate()) {
      if (uci === p.moves[index]) setIndex(index + 1);
      else setWrong(uci);
      setProfile(finish(profile, p));
      setPhase("won");
      if (prefs.sound) tick(true);
    } else {
      setPhase("reply");
      setIndex(index + 1);
      await wait(480);
      setIndex(index + 2);
      setPhase("play");
      if (prefs.sound) tick();
    }
  }
  function giveHint() {
    if (phase !== "play") return;
    setProfile(assist(profile, p));
    setHint(hint ? "piece" : "idea");
  }
  const turn = black ? "Black" : "White";
  const title = won
    ? profile.solved % stages === 0
      ? worldName(profile.solved) + " unlocked!"
      : "Puzzle solved!"
    : analyzing
      ? "Checking your move…"
      : missed
        ? "Try again"
        : phase === "reply"
          ? "Good move!"
          : turn + " to move";
  const subtitle =
    won && result
      ? `${result.delta >= 0 ? "+" : ""}${result.delta} Elo  ·  +${result.points} points  ·  +${result.xp} XP`
      : analyzing
        ? "Stockfish is analyzing locally."
        : missed
          ? feedback
          : phase === "reply"
            ? "Watch for the reply."
            : hint === "piece"
              ? "Find the move for the highlighted piece."
              : hint
                ? clue(game, p.moves[index])
                : index > 1
                  ? "Keep going. Find the next move."
                  : "Find the best move.";
  const stepHint = hint === "piece" ? p.moves[index].slice(0, 2) : "";
  return (
    <main className={"app " + prefs.theme + (prefs.focus ? " compact" : "")}>
      <Board
        key={p.id + "-" + index + "-" + wrong}
        game={game}
        flip={black !== invert}
        disabled={!ready || phase !== "play"}
        hint={stepHint}
        bad={missed ? wrong.slice(2, 4) : ""}
        coords={prefs.coords}
        play={play}
      />
      <aside>
        <div className="expedition" ref={progress}>
          <Journey solved={profile.solved} open={() => show("Map")} />
          <div className="xp">
            <span className="rankStar">
              <Star size={23} fill="#ffd864" stroke="#d48b29" />
              {1 + Math.floor(profile.xp / 100)}
            </span>
            <span className="track">
              <span style={{ width: (profile.xp % 100) + "%" }} />
            </span>
            <span>{profile.xp % 100} / 100 XP</span>
          </div>
        </div>
        <button
          className="scoreButton"
          aria-label="Statistics"
          onClick={() => show("Stats")}
        >
          <span title="Puzzle Elo">
            <Trophy color="#ffcd54" fill="#e5a52d" />
            {profile.rating.toLocaleString("en-US")}
          </span>
          <span title="Points">
            <Gem color="#81daff" fill="#358ad7" />
            {profile.points.toLocaleString("en-US")}
          </span>
          <span title="Streak">
            <Flame color="#ff9950" fill="#ff6938" />
            {profile.streak}
          </span>
          <ChevronRight size={19} />
        </button>
        <section className="console">
          <div className="feedback" ref={panel} aria-live="polite">
            <span
              className={"turnDisc " + (won ? "won" : missed ? "miss" : "")}
            >
              {won ? (
                <Check />
              ) : analyzing ? (
                <LoaderCircle className="motion-safe:animate-spin" />
              ) : missed ? (
                <X />
              ) : (
                <Piece type="p" color={black ? "b" : "w"} />
              )}
            </span>
            <div>
              <h2>{title}</h2>
              <p>{subtitle}</p>
            </div>
          </div>
          <div className="controls">
            {won ? (
              <button className="primary" onClick={next}>
                Next puzzle <ArrowRight />
              </button>
            ) : missed ? (
              <button
                className="primary"
                disabled={busy}
                onClick={() => {
                  setPhase("play");
                  setWrong("");
                }}
              >
                <RotateCcw />
                Retry
              </button>
            ) : (
              <button
                className="primary"
                disabled={!ready || busy || hint === "piece"}
                onClick={giveHint}
              >
                <Lightbulb />
                {hint === "piece" ? "Hint shown" : hint ? "Piece hint" : "Hint"}
              </button>
            )}
            <button
              className="tool"
              aria-label="Flip board"
              title="Flip board"
              onClick={() => flip(!invert)}
            >
              <ArrowRightLeft className="rotate-90" />
            </button>
            <button
              className="tool"
              aria-label="Settings"
              title="Settings"
              onClick={() => show("Settings")}
            >
              <Settings />
            </button>
          </div>
          {storageError && (
            <p role="alert">Storage unavailable. Results may be temporary.</p>
          )}
        </section>
      </aside>
      {modal && (
        <Dialog key={modal} label={modal} close={() => show("")}>
          {modal === "Stats" && (
            <>
              <Stats s={profile} />
              <p className="muted">
                Puzzle #{p.id} · {p.rating} Elo
              </p>
            </>
          )}
          {modal === "Map" && <Atlas solved={profile.solved} />}
          {modal === "Settings" && (
            <>
              <h2>
                <Settings />
                Settings
              </h2>
              <label>
                Board theme
                <select
                  value={prefs.theme}
                  onChange={(e) =>
                    setPrefs({ ...prefs, theme: e.target.value })
                  }
                >
                  {["Forest", "Ocean", "Walnut"].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                Hide map
                <input
                  type="checkbox"
                  checked={prefs.focus}
                  onChange={() => setPrefs({ ...prefs, focus: !prefs.focus })}
                />
              </label>
              <label>
                Coordinates
                <input
                  type="checkbox"
                  checked={prefs.coords}
                  onChange={() => setPrefs({ ...prefs, coords: !prefs.coords })}
                />
              </label>
              <label>
                Sound effects
                <input
                  type="checkbox"
                  checked={prefs.sound}
                  onChange={() => setPrefs({ ...prefs, sound: !prefs.sound })}
                />
              </label>
              <p className="muted">
                Progress saves on this device. Using a hint ends your streak and
                reduces your Elo. Assisted solves still earn 25 points and 10
                XP.
              </p>
              <p className="credits">
                <a href="https://database.lichess.org/#puzzles">
                  Lichess puzzles · CC0
                </a>{" "}
                ·{" "}
                <a href="https://github.com/nmrugg/stockfish.js/tree/93c994592dcf3b4b21052ab925e9b534df9c0918">
                  Stockfish 18 source
                </a>{" "}
                · <a href="/engine/Copying.txt">GPLv3</a>
                <br />
                <a href="/merida/NOTICE.txt">
                  Merida by Armando Hernandez Marroquin
                </a>{" "}
                · <a href="/merida/COPYING.txt">GPLv2+</a>
              </p>
            </>
          )}
        </Dialog>
      )}
    </main>
  );
}
