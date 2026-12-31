<h1 align="center">
  <img src="./assets/chessi-banner.webp" alt="Chessi" width="100%" />
</h1>

<p align="center">
  <a href="https://chessi-mu.vercel.app/"><img src="https://img.shields.io/badge/Play-Chessi-9cdb56?labelColor=173f34" alt="Play Chessi" /></a>
  <a href="#puzzle-pack"><img src="https://img.shields.io/badge/Lichess-1%2C000_puzzles-f3c75b?labelColor=173f34" alt="1,000 Lichess puzzles" /></a>
  <a href="#offline-play"><img src="https://img.shields.io/badge/Stockfish_18-on_device-7cd3ff?labelColor=173f34" alt="Stockfish 18 on device" /></a>
</p>

<p align="center">
  <strong>Find the tactic. Climb the map.</strong><br />
  Five puzzles set your starting Elo. Stockfish explains mistakes in your browser.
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

[**Play Chessi**](https://chessi-mu.vercel.app/) and choose **Start**. Watch the opening move, then tap or drag a piece to play the best continuation. Chessi plays the replies. An alternative immediate checkmate wins too.

1. **Play five rated puzzles.** The next position follows your estimated strength. A clean solve earns gems and XP.
2. **Explore a mistake.** Stockfish checks your move locally at depth 12. Try the position again or use **Hint** for a tactical idea. A second hint shows the current move and unlocks **Pass**.
3. **Choose what comes next.** **Retry** replays the line for practice. **Next puzzle** starts another rated position. Tap the knight to pause and **Continue** to pick up where you left off.

No account required. Your browser saves your progress, purchases and settings on this device.

## Showcase

<p align="center">
  <img src="./assets/placement.jpg" alt="White to move in the first placement puzzle, with the queen selected" width="31%" />
  <img src="./assets/journey.jpg" alt="The green pawn on stage 16 of the Pinecrest map" width="31%" />
  <img src="./assets/statistics.jpg" alt="Statistics with an interactive puzzle Elo graph" width="31%" />
</p>

| Explore | What to try |
| --- | --- |
| **Board** | Right-drag to draw an orange arrow or right-click a square to mark it. Hold Shift, Ctrl or Alt for green, red or blue. Repeat to remove a mark or left-click to clear. |
| **Maps** | Follow your pawn through 15 worlds, each with 20 stages. Swipe down or scroll up to look ahead. Use the crosshair to return to your pawn. |
| **Shop** | Spend gems on eight map pawns or matching Alpine, Jade and Regal chess sets. Rotate a 3D preview before buying. All eleven board colors are free. |
| **Statistics** | Inspect the last 30 completed ratings with a pointer or the arrow keys. Expand a recent result to review time, mistakes, rewards and engine feedback. |
| **Settings** | Choose the board color, coordinates, sound and animation level. The New Year theme runs from December 30 through January 7 in local time. |

## Puzzle Elo

Chessi starts near **1,000**. The **≈** marks a provisional estimate. Each of the first five rated puzzles contributes once, with its difficulty taken into account. A clean solve raises the estimate. The first wrong move or hint lowers it immediately, even while Stockfish is still analyzing.

For example, on a 989-rated opening puzzle, a clean solve moves the estimate to **1,378**. A first-move mistake moves it to **693**. The next draw targets that new estimate. Further mistakes, hints and a pass on the same puzzle cost nothing extra.

The fifth completed result sets your starting puzzle Elo and the first point on your graph. From puzzle six onward, each result changes your Elo by **2–7** with a floor of 100. Existing players keep their completed placement and graph. Puzzle Elo measures performance in Chessi and has no direct conversion to a FIDE rating.

<details>
<summary><strong>How matching and rating work</strong></summary>

[The rating model](./lib/game.ts) evaluates candidate ratings `R` from 100 to 3,000 in steps of 25. It starts with a normal prior centered at 1,000 with a standard deviation of 550. For a puzzle rated `P`, the expected score is `E = 1 / (1 + 10^((P − R) / 400))`.

During placement, each clean solve multiplies the candidate weight by `E`. A loss multiplies it by `1 − E`. The rounded weighted mean becomes the new estimate. A saved seed keeps the draw stable across reloads. The draw allows a gap up to 25 Elo wider than the closest unseen match.

After placement, Chessi picks the closest unseen puzzle and cycles through all 1,000 before repeating. At equal ratings, each side stands to gain or lose five points.

```text
win   = +(2 + round(5 × (1 − E)))
loss  = −(2 + round(5 × E))
```

A pending loss enters the graph when the puzzle ends. Practice, elapsed time and Stockfish evaluations never change Elo.

</details>

<details>
<summary><strong>Gems, XP and streaks</strong></summary>

A clean solve earns 3–5 gems and XP. A mistake or hint resets the streak and forfeits rewards for that puzzle. Practice leaves the streak, rewards and rated history untouched.

- The target is 15 seconds per solver move. Replies and analysis pause the clock. Beyond the target the speed factor falls to `sqrt(target / elapsed)`, with a minimum of 0.6.
- Multiply the speed factor by `1.5 − E` rounded to the nearest 0.05. Apply that multiplier to 25 XP and to 4 gems plus 0.1 per consecutive prior solve, up to 1 bonus gem. Round both awards to whole numbers and limit gems to 3–5.
- Each stage costs 25 XP in Pinecrest, rising by 5 XP per world to 95 in Crown Citadel. Every four stages grant a level. At 18,000 XP the level caps at 76 and the route repeats.

</details>

## Offline play

Open the production site over HTTPS or localhost. Wait for **Settings → Ready for offline play** before disconnecting. The service worker caches the complete game, including the puzzles, fonts, maps, collectible sets and Stockfish WebAssembly. Close older tabs to activate an update. External links need a connection.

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

Verification checks TypeScript, replays all puzzle lines, tests scoring, builds the static export and runs Playwright on desktop and mobile. Use `CHROMIUM_PATH=/usr/bin/chromium npm run verify` with an installed browser. Set `SNAPSHOTS=./test-results/screens` to capture the tested flows.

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

The [Lichess database](https://database.lichess.org/#puzzles) provides the CC0 puzzles. To rebuild the pack, download the five Lua files from the [pinned Ink Knight mirror](https://github.com/beater-studios/ink_knight.koplugin/tree/817e8722e7401251907c0086efcdf68da1813831/ink_knight/data/puzzles), then run `node scripts/import.mjs /path/to/directory`. The [importer](./scripts/import.mjs) reads the files as text, selects 200 puzzles per difficulty and validates every move with chess.js.

## Artwork

The [banner scene](./art/banner.py) uses Blender to model the knight, pawn, rook, chessboard, Pinecrest scenery and raised lettering. The [app icon](./art/studio.py) shares the knight model. The showcase uses screenshots of the running app.

<details>
<summary><strong>Rebuild the Blender assets</strong></summary>

Use Blender 4.3 on Linux. For the banner, run `npm ci` first to install Nunito. Make FontTools, Brotli and skia-pathops available to Blender’s Python. For example, with a matching Python version, run the following from the project root.

```sh
python3 -m pip install --target /tmp/chessi-fonts fonttools brotli skia-pathops
PYTHONPATH=/tmp/chessi-fonts SAVE=1 blender --python-use-system-env -b --python-exit-code 1 -P art/banner.py
```

This writes `assets/chessi-banner.webp` and an editable `art/banner.blend`. Omit `SAVE=1` for just the image. Use `SCALE=50 SAMPLES=4` for a quick preview.

Run `sh art/render.sh` with ImageMagick 6 to rebuild the game artwork. For a smaller change, run an individual script with `blender -b --python-exit-code 1 -P art/boards.py`, replacing the script as needed.

| Script | Output |
| --- | --- |
| [Boards](./art/boards.py) | Eleven board colors and previews. Use `BOARD=walnut` for one finish. |
| [Collectible sets](./art/collections3d.py) | GLB mesh, board texture and thumbnail. Set `SET=alpine`, `SET=jade` or `SET=regal`. |
| [Pieces](./art/pieces.py) | 36 flat chess pieces for the three collectible sets. |
| [Worlds](./art/worlds.py) · [Landmarks](./art/landmarks.py) · [Pawns](./art/pawn.py) | World atlases, scenery and player tokens. |

</details>

## Credits

- [Stockfish.js 18 lite](https://github.com/nmrugg/stockfish.js/tree/93c994592dcf3b4b21052ab925e9b534df9c0918) by Nathan Rugg and contributors ships unmodified from `stockfish@18.0.8` under GPLv3. Settings links to its license and corresponding source.
- [Merida](./public/merida/NOTICE.txt) by Armando Hernandez Marroquin uses [GPLv2 or later](./public/merida/COPYING.txt). Nunito and DM Sans use the [SIL Open Font License](./public/fonts-license.txt).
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
