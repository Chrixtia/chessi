<h1 align="center">
  <a href="https://chessi-web.vercel.app/"><img src="./assets/chessi-banner.webp" alt="Play Chessi" width="100%" /></a>
</h1>

<p align="center">
  <strong>Find the tactic. Climb the map.</strong><br />
  Train with 1,001,000 unique puzzles. Five set your starting Elo. Stockfish explains mistakes in your browser.
</p>

<p align="center">
  <a href="#quick-start"><strong>Quick&nbsp;start</strong></a> ·
  <a href="#showcase">Showcase</a> ·
  <a href="#puzzle-elo">Puzzle&nbsp;Elo</a> ·
  <a href="#offline-play">Offline&nbsp;play</a> ·
  <a href="#local-development">Development</a> ·
  <a href="#artwork">Artwork</a> ·
  <a href="#credits">Credits</a>
</p>

## Quick start

[**Play Chessi**](https://chessi-web.vercel.app/) and choose **Start**. Watch the opening move, then tap or drag a piece to play the best continuation. Chessi plays the replies. An alternative immediate checkmate wins too.

1. **Play five rated puzzles.** The next position follows your estimated strength. A clean solve earns gems and XP.
2. **Explore a mistake.** Stockfish checks your move locally at depth 12. Try the position again or use **Hint** to highlight the piece to move. A second hint shows the current move and unlocks **Pass**.
3. **Choose what comes next.** **Retry** replays the line for practice. **Next puzzle** starts another rated position. Tap the knight to pause and **Continue** to pick up where you left off.

No account required. Your browser saves your progress, purchases and settings on this device.

Use the arrow keys to move between squares, Enter or Space to select, and Escape to cancel. The arrow keys follow the board when flipped. Recent moves appear below the controls when space permits.

## Showcase

<p align="center">
  <img src="./assets/placement.jpg" alt="White to move in the first placement puzzle, with the queen selected" width="31%" />
  <img src="./assets/journey.jpg" alt="The green pawn on stage 16 of the Pinecrest map" width="31%" />
  <img src="./assets/statistics.jpg" alt="Statistics with an interactive puzzle Elo graph" width="31%" />
</p>

| Explore | What to try |
| --- | --- |
| **Board** | Right-drag to draw an orange arrow or right-click a square to mark it. Hold Shift, Ctrl or Alt for green, red or blue. Repeat to remove a mark or left-click to clear. |
| **Maps** | Follow your pawn through 15 worlds, each with 20 stages. Swipe down or scroll up to look ahead. The **End of map** flag marks the finish at Crown Citadel. Use the crosshair to return to your pawn. |
| **Shop** | Spend gems on eight map pawns or matching Alpine, Jade and Regal chess sets. Rotate a 3D preview before buying. All eleven board colors are free. |
| **Statistics** | Inspect the last 30 completed ratings with a pointer or the arrow keys. Expand a recent result to review time, mistakes, rewards and engine feedback. |
| **Settings** | Animations default to **Full**. Choose **Reduced** for less motion or **Use device setting** to follow your system preference. You can also change the board color, coordinates and sound. The New Year theme runs from December 30 through January 7 in local time. |

## Puzzle Elo

Chessi starts near **1,000**. The **≈** marks a provisional estimate. Each of the first five rated puzzles contributes once, with its difficulty taken into account. A clean solve raises the estimate. The first wrong move or hint lowers it immediately, even while Stockfish is still analyzing.

For example, on a 989-rated opening puzzle, a clean solve moves the estimate to **1,378**. A first-move mistake moves it to **693**. The next draw targets that new estimate. Further mistakes, hints and a pass on the same puzzle cost nothing extra.

The fifth completed result sets your starting puzzle Elo and the first point on your graph. From puzzle six onward, each result changes your Elo by **2–7** with a floor of 100. Existing players keep their completed placement and graph. Puzzle Elo measures performance in Chessi and has no direct conversion to a FIDE rating.

<details>
<summary><strong>How matching and rating work</strong></summary>

[The rating model](./lib/game.ts) evaluates candidate ratings `R` from 100 to 3,000 in steps of 25. It starts with a normal prior centered at 1,000 with a standard deviation of 550. For a puzzle rated `P`, the expected score is `E = 1 / (1 + 10^((P − R) / 400))`.

During placement, each clean solve multiplies the candidate weight by `E`. A loss multiplies it by `1 − E`. The rounded weighted mean becomes the new estimate. A saved seed keeps the draw stable across reloads. The draw allows a gap up to 25 Elo wider than the closest unseen match.

After placement, Chessi picks the closest unseen puzzle from the full set of 1,001,000. It uses the history saved in this browser to avoid repeats. At equal ratings, each side stands to gain or lose five points.

```text
win   = +(2 + round(5 × (1 − E)))
loss  = −(2 + round(5 × E))
```

A pending loss enters the graph when the puzzle ends. Practice, elapsed time and Stockfish evaluations never change Elo.

</details>

<details>
<summary><strong>Gems, XP and streaks</strong></summary>

A clean solve earns 3–5 gems and XP. A mistake or hint resets the streak and forfeits rewards for that puzzle. Practice leaves the streak, rewards and rated history untouched.

- The target is 15 seconds per solver move. The clock pauses during replies and while the page is hidden or closed. A first mistake or hint stops the rated timer, even if you continue the puzzle. Beyond the target the speed factor falls to `sqrt(target / elapsed)`, with a minimum of 0.6.
- Multiply the speed factor by `1.5 − E` rounded to the nearest 0.05. Apply that multiplier to 25 XP and to 4 gems plus 0.1 per consecutive prior solve, up to 1 bonus gem. Round both awards to whole numbers and limit gems to 3–5.
- Each stage costs 25 XP in Pinecrest, rising by 5 XP per world to 95 in Crown Citadel. Every four stages grant a level. At 18,000 XP the level caps at 76 and the route repeats.

</details>

## Offline play

Open the production site over HTTPS or localhost. The complete offline download includes about 41 MiB of compressed puzzle data. Wait for **Settings → Ready for offline play** before disconnecting. The service worker caches the complete game, including the puzzles, fonts, maps, collectible sets and Stockfish WebAssembly. Close older tabs to activate an update. External links need a connection.

The profile and preferences live in local storage under `chessi.v1` and `chessi.v1.settings`. **Clearing site data removes progress and the offline copy.** There is no cloud database or account recovery.

## Local development

Use Node.js 24 and npm. Run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Stop the development server before running the production checks.

```sh
npx playwright install chromium
npm run verify
```

Verification checks TypeScript, replays the starter lines, checks the expanded pack for duplicate IDs and starting boards, tests scoring, builds the static export and runs Playwright on desktop and mobile. Use `CHROMIUM_PATH=/usr/bin/chromium npm run verify` with an installed browser. Set `SNAPSHOTS=./test-results/screens` to capture the tested flows.

| Area | Entry point |
| --- | --- |
| Session and board | [Next.js app](./app/page.tsx) · [Board](./components/Board.tsx) · [Stockfish worker](./lib/engine.ts) |
| Ratings and progression | [Game](./lib/game.ts) · [Chart](./components/RatingChart.tsx) · [Trail](./lib/trail.ts) |
| Journey and shop | [Globe](./components/Globe.tsx) · [Catalog](./lib/shop.ts) · [Three.js renderer](./lib/render-board.ts) |
| Offline bundle | [Postbuild](./scripts/offline.mjs) · [Service worker](./scripts/service-worker.js) |

<details>
<summary><strong>Production, Vercel and map performance</strong></summary>

Use `npm run build` followed by `npm start` to serve the static export in `out/`. The offline worker runs in production only. To measure map scrolling, run `node scripts/bench-map.mjs 3000` against the local production server on an idle machine.

For Vercel, import the repository root as a Next.js project. Keep the default npm installation, lifecycle scripts and output detection. [Vercel configuration](./vercel.json) sets the build command and cache headers. Postinstall copies the single-threaded Stockfish worker, WebAssembly and license. Postbuild versions the offline cache by content. No environment variables or backend services are needed.

</details>

### Puzzle pack

The [Lichess database](https://database.lichess.org/#puzzles) provides the CC0 puzzles. To rebuild the 1,000 placement puzzles, download the five Lua files from the [pinned Ink Knight mirror](https://github.com/beater-studios/ink_knight.koplugin/tree/817e8722e7401251907c0086efcdf68da1813831/ink_knight/data/puzzles), then run `node scripts/import.mjs /path/to/directory`. The [importer](./scripts/import.mjs) reads the files as text, selects 200 puzzles per difficulty and validates every move with chess.js.

For the original 100,000 rated puzzles, download `opening.csv`, `middlegame.csv` and `endgame.csv` from the [pinned Lichess CSV mirror](https://github.com/kelvindo/lichess_puzzles/tree/fe007dc16c8127b6ef46b13c535fea1ad2baaea9/puzzles). Run `node scripts/expand.mjs /path/to/csv-directory` after rebuilding the starter set. The importer writes `legacy.gz` alongside the CSV files.

To add 900,000 more positions, download `packs.json` and `more-1.sqlite.gz` through `more-5.sqlite.gz` from the [pinned CC0 Lichess mirror](https://github.com/Osu87/Chess-puzzle-app/tree/46fe379008f6888bcc96decbe5b5d7243fdd96e3). Run the following from the repository root with Python 3.11+ and SQLite deserialization support. Python is only needed to rebuild the data.

```sh
python3 -m venv /tmp/chessi-import
/tmp/chessi-import/bin/python -m pip install chess==1.11.2
/tmp/chessi-import/bin/python scripts/million.py /path/to/packs /path/to/csv-directory/legacy.gz
```

The [pack builder](./scripts/million.py) verifies each database checksum, replays each accepted move sequence and rejects duplicate IDs, starting boards and boards after the opening move across all three sources. It writes 100 files of 10,000 rated puzzles, a compact ID directory and the Elo ranges for selecting files.

The first puzzle uses the bundled starter set. After the first result, Chessi loads the directory. Rated play fetches the nearest Elo range and keeps up to three batches in memory. Saved attempts use the directory to find their original board. The service worker separately caches the full catalog for offline play.

## Artwork

<details>
<summary><strong>Rebuild the Blender assets</strong></summary>

Run `sh art/render.sh` with Blender 4.3 and ImageMagick 6 on Linux to rebuild the game artwork. For a smaller change, run an individual script with `blender -b --python-exit-code 1 -P art/boards.py`, replacing the script as needed.

| Script | Output |
| --- | --- |
| [Boards](./art/boards.py) | Eleven board colors and previews. Use `BOARD=walnut` for one finish. |
| [Collectible sets](./art/collections3d.py) | GLB mesh, board texture and thumbnail. Set `SET=alpine`, `SET=jade` or `SET=regal`. |
| [Pieces](./art/pieces.py) | 36 flat chess pieces for the three collectible sets. |
| [Worlds](./art/worlds.py) · [Landmarks](./art/landmarks.py) · [Pawns](./art/pawn.py) | World atlases, scenery and player tokens. |

</details>

## Credits

- [Stockfish.js 18 lite](https://github.com/nmrugg/stockfish.js/tree/93c994592dcf3b4b21052ab925e9b534df9c0918) by Nathan Rugg and contributors ships unmodified from `stockfish@18.0.8` under GPLv3. Settings links to its license and corresponding source.
- [Merida](./public/merida/NOTICE.txt) by Armando Hernandez Marroquin, with the dark outlines changed to black, uses [GPLv2 or later](./public/merida/COPYING.txt). Nunito and DM Sans use the [SIL Open Font License](./public/fonts-license.txt).
- The [UI Skills](https://github.com/ibelick/skills) use the [MIT license](./.agents/skills/LICENSE). Anthropic’s [Frontend Design](./.agents/skills/frontend-design/SKILL.md) uses [Apache 2.0](./.agents/skills/frontend-design/LICENSE.txt). [Pinned revisions](./skills-lock.json) cover all four skills.

---

<p align="center">
  <a href="https://github.com/chrixtia">Chrixtia</a> ·
  <a href="https://www.instagram.com/chrixtia_/">Instagram</a> ·
  <a href="https://x.com/Chrixtia_">X</a> ·
  <a href="https://www.facebook.com/chrixtian.v/">Facebook</a> ·
  <a href="https://discord.com/users/1443584667235389623">Discord</a> ·
  <a href="mailto:christian.pangan.viente@gmail.com">Email</a> ·
  <a href="./LICENSE">MIT license</a> ·
  <a href="#quick-start">Back to quick start ↑</a>
</p>
