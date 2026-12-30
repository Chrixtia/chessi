import { useRef, useState } from "react";
import { Check, Gem, ShoppingBag } from "lucide-react";
import {
  boards,
  pawnStyle,
  pawns,
  pieceSets,
  pieceSource,
  type Style,
} from "../lib/shop";
import type { Profile } from "../lib/game";

const groups = [
  { heading: "Piece sets", base: "Merida", items: pieceSets },
  { heading: "Map pawns", base: "Pine", items: pawns },
  { heading: "Boards", base: "Forest", items: boards },
] as const;

function Preview({ name, base }: { name: Style; base: string }) {
  if (base === "Merida")
    return (
      <div className="piecePreview">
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
  const { light, dark } = boards[name as keyof typeof boards] ?? {
    light: "#eeeed2",
    dark: "#779656",
  };
  return (
    <i
      style={{
        background: `conic-gradient(${light} 25%, ${dark} 0 50%, ${light} 0 75%, ${dark} 0) center/50% 50%`,
      }}
    />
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
  const catalog = useRef<HTMLDivElement>(null);
  const [category, setCategory] = useState<string>(groups[0].base);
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
      <div className="shopHeader">
        <h2>
          <ShoppingBag /> Style shop
        </h2>
        <p className="wallet" role="status">
          <Gem size={18} />
          {s.points.toLocaleString("en-US")} gems available
        </p>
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
      </div>
      <div className="shopCatalog" ref={catalog} onScroll={trackCategory}>
        <p className="muted">
          Buy once and equip instantly. Earn gems with clean solves.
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
                    return (
                      <button
                        key={name}
                        className="shopItem"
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
                        onClick={() => choose(name)}
                      >
                        <Preview base={base} name={name} />
                        <b>{name}</b>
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
                  })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
