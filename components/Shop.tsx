import { useEffect, useRef, useState } from "react";
import { BoardModel } from "./BoardModel";
import { Check, Gem, ShoppingBag } from "lucide-react";
import {
  boards,
  isSet,
  type SetName,
  boardSource,
  pawnStyle,
  pawns,
  pieceSets,
  pieceSource,
  type Style,
} from "../lib/shop";
import type { Profile } from "../lib/game";

const groups = [
  { heading: "Chess sets", base: "Merida", items: pieceSets },
  { heading: "Map pawns", base: "Pine", items: pawns },
  { heading: "Colors", base: "Forest", items: boards },
] as const;

function Preview({ name, base }: { name: Style; base: string }) {
  if (base === "Merida")
    return (
      <div className="piecePreview">
        <img
          className="setBase"
          src={
            isSet(name)
              ? "/sets/" + pieceSets[name].dir + "-view.webp"
              : boardSource("Forest", "preview")
          }
          alt=""
        />
        {(["r", "n", "q"] as const).map((type, i) => (
          <img
            key={type}
            src={pieceSource(name, i === 1 ? "w" : "b", type)}
            alt=""
          />
        ))}
      </div>
    );
  if (base === "Pine") {
    const { src, filter } = pawnStyle(name);
    return <img className="pawnPreview" alt="" src={src} style={{ filter }} />;
  }
  return (
    <img className="boardPreview" src={boardSource(name, "preview")} alt="" />
  );
}

export function Shop({
  s,
  theme,
  choose,
}: {
  s: Profile;
  theme: string;
  choose: (name: Style) => void;
}) {
  const [preview, inspect] = useState<SetName>();
  const opener = useRef<HTMLButtonElement>(null);
  const catalog = useRef<HTMLDivElement>(null);
  const [category, setCategory] = useState<string>(groups[0].base);
  const [equipped, setEquipped] = useState<Style>();
  function equip(name: Style) {
    choose(name);
    setEquipped(name);
  }
  useEffect(() => {
    if (!equipped) return;
    const timer = window.setTimeout(() => setEquipped(undefined), 1500);
    return () => clearTimeout(timer);
  }, [equipped]);
  // Include the set wrappers as well as the standalone pawn and color buttons.
  useEffect(() => {
    const list = catalog.current!;
    const reveal = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("arrived");
          reveal.unobserve(entry.target);
        }
      },
      { root: list },
    );
    list
      .querySelectorAll(".collection > *, .shelf h3")
      .forEach((item) => reveal.observe(item));
    return () => reveal.disconnect();
  }, []);
  function trackCategory() {
    const list = catalog.current!;
    const shelves = Array.from(list.querySelectorAll("section"));
    const bottom = list.scrollTop + list.clientHeight >= list.scrollHeight - 1;
    const visible = bottom
      ? shelves.at(-1)
      : shelves.findLast((s) => s.offsetTop <= list.scrollTop + 24);
    setCategory(visible?.id ?? groups[0].base);
  }
  return (
    <>
      <div aria-live="polite" className="shopToast">
        {equipped && (
          <span key={equipped}>
            <Check size={16} />
            {equipped} equipped
          </span>
        )}
      </div>
      <div className="shopHeader">
        <h2>
          <ShoppingBag /> Style shop
        </h2>
        <p className="wallet" role="status">
          <Gem size={18} />
          {s.points.toLocaleString("en-US")} gems available
        </p>
        {!preview && (
          <div className="categories">
            {groups.map(({ heading, base }) => (
              <button
                key={base}
                aria-current={category === base ? "location" : undefined}
                aria-controls={base}
                data-sound="select"
                onClick={() =>
                  document
                    .getElementById(base)
                    ?.scrollIntoView({ block: "start" })
                }
              >
                {heading}
              </button>
            ))}
          </div>
        )}
      </div>
      {preview && (
        <div className="setViewer">
          <button
            autoFocus
            className="backToSets"
            onClick={() => {
              inspect(undefined);
              requestAnimationFrame(() => opener.current?.focus());
            }}
          >
            ← Back to sets
          </button>
          <h3>{preview}</h3>
          <p>{pieceSets[preview].material}</p>
          <div className="modelStage">
            <img
              alt={preview + " board"}
              src={"/sets/" + pieceSets[preview].dir + "-view.webp"}
            />
            <BoardModel name={preview} preview />
          </div>
          <div className="setLineup">
            {["k", "q", "r", "b", "n", "p"].map((type, i) => (
              <img
                key={type}
                alt=""
                src={pieceSource(preview, i % 2 ? "b" : "w", type)}
              />
            ))}
          </div>
          <p>
            Includes the board and matching pieces. All 11 board colors are
            free.
          </p>
          <button
            className="primary"
            disabled={
              s.pieces === preview ||
              (!s.owned?.includes(preview) &&
                s.points < pieceSets[preview].cost)
            }
            onClick={() => equip(preview)}
            data-sound={s.owned?.includes(preview) ? "equip" : "reward"}
          >
            {s.pieces === preview
              ? "Equipped"
              : s.owned?.includes(preview)
                ? "Equip " + preview
                : "Buy " +
                  preview +
                  " for " +
                  pieceSets[preview].cost +
                  " gems"}
          </button>
        </div>
      )}
      <div
        className="shopCatalog"
        hidden={!!preview}
        ref={catalog}
        onScroll={trackCategory}
      >
        <p className="muted">
          Select the artwork to preview a collectible set. All 11 colors are
          free.
        </p>
        {groups.map(({ heading, base, items }) => {
          const selected =
            base === "Pine"
              ? (s.pawn ?? base)
              : base === "Merida"
                ? (s.pieces ?? base)
                : theme;
          const shelf = { [base]: { cost: 0 }, ...items };
          return (
            <section className="shelf" key={base} id={base}>
              <h3>{heading}</h3>
              <div className="collection">
                {(Object.entries(shelf) as [Style, { cost: number }][])
                  .sort((a, b) => a[1].cost - b[1].cost)
                  .map(([name, { cost }]) => {
                    const active = selected === name;
                    const owned = !cost || s.owned?.includes(name);
                    const collectible = isSet(name);
                    const card = (
                      <button
                        key={name}
                        className={collectible ? "setAction" : "shopItem"}
                        aria-description={
                          collectible ? pieceSets[name].material : undefined
                        }
                        aria-pressed={active}
                        disabled={active || (!owned && s.points < cost)}
                        aria-label={
                          active
                            ? name + " equipped"
                            : owned
                              ? "Equip " + name
                              : "Buy " + name + " for " + cost + " gems"
                        }
                        data-sound={owned ? "equip" : "reward"}
                        onClick={() => equip(name)}
                      >
                        {!collectible && (
                          <>
                            <Preview base={base} name={name} />
                            <b>{name}</b>
                          </>
                        )}
                        <span>
                          {active ? (
                            <>
                              <Check size={15} /> Equipped
                            </>
                          ) : owned ? (
                            "Equip"
                          ) : (
                            <>
                              <Gem size={15} />
                              {cost}
                            </>
                          )}
                        </span>
                      </button>
                    );
                    if (!collectible) return card;
                    return (
                      <div className="shopItem setCard" key={name}>
                        <button
                          className="previewSet"
                          aria-label={"Preview " + name}
                          title={"Preview " + name}
                          data-sound="open"
                          onClick={(event) => {
                            opener.current = event.currentTarget;
                            inspect(name);
                          }}
                        >
                          <Preview base={base} name={name} />
                          <b>{name}</b>
                        </button>
                        <small>{pieceSets[name].material}</small>
                        {card}
                      </div>
                    );
                  })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
