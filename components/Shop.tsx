import { Gem, ShoppingBag } from "lucide-react";
import { boards, catalog, type Item } from "../lib/shop";
import type { Profile } from "../lib/game";

export function Shop({
  s,
  theme,
  choose,
}: {
  s: Profile;
  theme: string;
  choose: (name: Item | "Pine") => void;
}) {
  return (
    <>
      <h2>
        <ShoppingBag />
        Style shop
      </h2>
      <p className="wallet" role="status">
        <Gem size={18} />
        {s.points} gems available
      </p>
      <p className="muted">
        Buy once and equip instantly. Switch back to free boards in Settings.
      </p>
      {(["Board themes", "Map pawns"] as const).map((group) => (
        <section className="shelf" key={group}>
          <h3>{group}</h3>
          {(Object.keys(catalog) as Item[])
            .filter((name) => name in boards === (group === "Board themes"))
            .map((name) => {
              const item = catalog[name];
              const owned = s.owned?.includes(name);
              const active = (name in boards ? theme : s.pawn) === name;
              return (
                <div className="shopItem" key={name}>
                  {"light" in item ? (
                    <i
                      style={{
                        background: `conic-gradient(${item.light} 25%, ${item.dark} 0 50%, ${item.light} 0 75%, ${item.dark} 0) center/50% 50%`,
                      }}
                    />
                  ) : (
                    <img
                      alt=""
                      src="/map/pawn.webp"
                      style={{ filter: item.filter }}
                    />
                  )}
                  <b>{name}</b>
                  <button
                    disabled={active || (!owned && s.points < item.cost)}
                    aria-label={
                      active
                        ? name + " equipped"
                        : owned
                          ? "Equip " + name
                          : "Buy " + name + " for " + item.cost + " gems"
                    }
                    data-sound={owned ? "toggle" : "reward"}
                    onClick={() => choose(name)}
                  >
                    {active ? (
                      "Equipped"
                    ) : owned ? (
                      "Equip"
                    ) : (
                      <>
                        {" "}
                        <Gem size={15} />
                        {item.cost}
                      </>
                    )}
                  </button>
                </div>
              );
            })}
        </section>
      ))}
      {s.pawn && (
        <button className="cancel" onClick={() => choose("Pine")}>
          Restore green pawn
        </button>
      )}
    </>
  );
}
