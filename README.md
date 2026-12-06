<p align="center"><img src="public/icon-192.png" width="96" alt="Chess of the Nine Peaks icon"></p>

<h1 align="center">Chess of the Nine Peaks</h1>

<p align="center">
  Offline-first chess with a murim / manhwa soul. Duel across seven realms, from frozen peaks to an obsidian underworld.<br>
  <a href="https://sarin-jacob.github.io/chess/"><b>▶ Play now</b></a>
</p>

---

## Features

- **Seven realms.** Every match is played in a living scene with its own board, palette and weather:

  | Realm | | Season | Weather |
  |---|---|---|---|
  | Frozen Peak Sect | 冰峰 *Ice Peak* | Winter | snow |
  | Maple Grove Pavilion | 枫林 *Maple Forest* | Autumn | falling leaves |
  | Molten Flame Valley | 炎谷 *Flame Valley* | Summer | rising embers |
  | Spring Blossom Court | 春庭 *Spring Courtyard* | Spring | petals |
  | Sunken Jade Temple | 沉玉殿 *Sunken Jade Hall* | Rains | bubbles |
  | Obsidian Underworld | 冥渊 *Abyss of the Dead* | Night | spirit wisps |
  | White Salt Plateau | 白盐原 *White Salt Plain* | Day | salt glints |

  By default the realm is **random every match** ("Wandering Fate"); pick one in *Realms* to stay there.
  Every Chinese glyph has an English label or tooltip, and there's a full glossary in *Settings*.
- **Three ways to play**
  - **Vs the Sect**: built-in engine in a Web Worker, eight ranks from *Outer Disciple* to *Martial Sovereign*.
  - **Same device**: pass-and-play; the board can turn to face whoever moves (on by default on phones, off on desktop).
  - **LAN duel**: two browsers talk directly over WebRTC. No server, no account: share an invite (QR / link / code, about 140 characters) and get the reply back by scanning its QR, clicking the reply link, or pasting it. Rivals you've met before join with just the link, with no reply at all. Draw offers, resignation, rematches (colours swap, new realm) and a handful of salutes (☺) included.
- **Practise an opening.** *Start from* in the Play tab begins a game with any of the named openings already on the board, against the sect or on one device. The Moves tab names the opening as it is played.
- **House rules and clocks.** Before a match pick a time control (untimed, bullet to 30 min, with increments) and whether hints and takebacks are allowed. Clocks are synced in LAN duels; in LAN each player always sits at the bottom of their own board.
- **Optional 3D board.** Each realm carves its own set (ice and glacier glass, maple and walnut, temple gold and lava-veined basalt, porcelain and red lacquer, jade and bronze, moon-silver and obsidian, rose salt and sandstone) with fixed Player / Overhead / Low camera angles (`v` to switch) and a full-screen view.
- **Three piece sets, in 2D and 3D.** Staunton, Minimal (flat geometric silhouettes) and Xiangqi discs (lacquered discs with brushed 王 后 车 象 马 兵/卒 glyphs that face their owner). Pick one in Settings.
- **Your archive, in your browser.** Every game is saved to IndexedDB as you play: resume unfinished matches, open any game (finished or not) to study or review it, see your win/loss record and which realms you've conquered, import/export PGN, or paste a PGN from any site to have it reviewed. The app says so when it picks an unfinished match back up, and *Your progress* charts your cultivation and your accuracy across reviewed games.
- **Share a game.** ↗ Share in the Moves tab sends a link that opens the game, ready for the Elder's review, on any device with the app (the whole game travels in the link), or a picture of the board in the realm's colours.
- **Feels good to play.** Tap-to-move or drag-and-drop, premoves (queue your reply while the opponent thinks; touch the board to cancel), legal-move hints, promotion picker, piece outlines that keep dark pieces visible on dark squares, right-click arrows and circles for planning (Shift/Alt change colour), synthesized wood-knock and temple-bell sounds, haptics on supported phones, keyboard review (← → ↑ ↓, `f` to flip), a ticking clock in the last ten seconds.
- **Playable without a mouse.** Focus the board and play with the arrow keys and Enter, or type moves (`e4`, `Nf3`, `O-O`, `g1f3`) in the Moves tab. Screen readers hear each square and every move played.
- **Phone friendly.** Tap the realm at the top to step through the realms. *Edge-to-edge board* (Settings) gives the board the page's side margins. The screen stays awake during a match (Settings), and ⛶ fills the screen with the 2D board so a stray swipe can't scroll the page. The 3D full view does the same.
- **Advantage bar** (Settings): the engine's score for the position on the board, in pawns or as mate-in-N.
- **Review with the Elder.** After a game (or any game from the archive), every move is scored and graded, from *Heaven-Defying* (a brilliant sacrifice) and *Heavenly* (best move) to *Qi Deviation* (blunder), with accuracy for each side and an advantage graph. Lost and won positions are graded fairly too, and a mate hunt finds forced mates by checks up to four moves deep, so a missed mate in three is shown with its line. Moves are named: the opening and its book moves, forks, pins, skewers, discovered and double checks, sacrifices, and mate patterns from smothered and back-rank to Arabian and Boden's. The Elder then walks the game on the board, halting before each turning point with the move played and the stronger one drawn as arrows; with *Find it yourself* on (Settings) the answer stays hidden while you try the better move on the board, or tap *Show the answer* to skip; then play on. Moves are graded as the analysis comes in (several workers at once), so the walk starts within seconds. It works in 2D and 3D, and in full view. Then comes advice drawn from your patterns: hanging pieces, missed tactics, early queen sorties, an uncastled king, a weak game phase. Chess terms link to a glossary and to references (can be turned off in Settings). Export the game as an annotated PGN (grades as ?/??/!!, the Elder's notes, engine evals) for lichess or any chess app, or share it straight from the phone.
- **Heart Demons (心魔).** Every clear mistake a review finds in your own games becomes a heart demon: the position, waiting in the Archive. Face today's demon on the board until you find the move, or pick a kind (mates, forks, pins and skewers, sacrifices and more); forced mates are played out to the end, the Elder answering for the other side.
- **Cultivation (修为).** Games against the sect move an Elo-style rating, shown as a cultivator's path: Mortal, Qi Refining, Foundation Establishment, Golden Core, Nascent Soul and on to Tribulation Crossing, nine layers to each stage. The result card shows what a duel gained or cost, and a breakthrough when you reach a new stage; the Play tab suggests the fairest foe.
- **Openings you have walked.** The Archive groups your finished games by opening, with wins, draws and losses.
- **A path not on any map.** <details><summary>Spoiler</summary>A faint 邪 at the bottom of Settings leads to the Heterodox Paths (`#/heresy`): eight anarchy-chess variants on their own rules engine and AI, playable against the AI, on one device, or as LAN duels (the host picks the path; invite links open straight onto the page), on the 2D or 3D board, each with a full view, and reviewed by the Elder with the same walk-through, with notes on what each path's own rule did to a move. Matches are kept in their own archive (Forbidden scrolls) to resume or review later, can be played on a clock, and offer hints. Unorthodox Sects: Holy Hell (forced en passant), Il Vaticano Conclave, Bongcloud Order (striding kings, no castling, ascend to win), Three Palms (three-check). Demonic Cult: Blood Furnace (atomic), Reversed Heart (antichess), Thousand Faces (a random back rank, mirrored, no castling) and Soul Devourer (a capturing piece becomes what it captured).</details>
- **Installable & offline.** PWA manifest + service worker that caches the whole build on install, so everything (3D board and hidden paths included) works without a network once the app has loaded.
- **Works in Firefox and Chromium** (desktop and mobile).

## Develop

```bash
npm install
npm run dev      # http://localhost:5173 (also exposed on your LAN for testing duels between devices)
npm run check    # svelte-check + tsc
npm test         # engine, grading and variant-rule tests (Node's test runner)
npm run build    # static site in dist/
```

Stack: [Svelte 5](https://svelte.dev) + TypeScript + [Vite](https://vite.dev), [chess.js](https://github.com/jhlywa/chess.js) for rules. No backend.

```
src/
  App.svelte            layout, player bars, start gate, result dialog
  lib/Board.svelte      board UI (pointer/touch, drag, promotion, animation, arrows)
  lib/pieceSets.ts      piece sets: Minimal and Xiangqi-disc SVGs, set list
  lib/review.svelte.ts  game review: grading, accuracy, the Elder's counsel, the walk-through
  lib/ReviewWalk.svelte the walk-through card and controls under the board
  lib/Veil.svelte       painted gate over an idle board (Mural.svelte draws each realm's scene)
  lib/glossary.ts       chess terms and reference links for reviews
  lib/EvalBar.svelte    advantage bar
  lib/screen.ts         wake lock and browser full screen
  lib/heresy/           variant rules, their search (hsearch.ts) and worker, review, archive and the hidden page
  lib/share.ts          game links, board pictures, PGN import
  lib/glyphs.ts         brush glyph outlines for the disc set (generated)
  lib/Board3D.svelte    3D board (three.js, loaded only when switched on)
  lib/three/            3D scene, piece geometry and per-realm materials
  lib/Scenery.svelte    sky, mountains and canvas weather per realm
  lib/game.svelte.ts    game state, rules and clocks, AI turns, persistence, LAN protocol
  lib/search.ts         engine: principal variation search, transposition table, null-move pruning,
                        killer/history ordering, check extension, mate hunt (run by engine.worker.ts)
  lib/drill.ts          judging a move tried at a known position (walk retries, heart demons)
  lib/trials.svelte.ts  heart demon trials
  lib/cultivation.svelte.ts  rating against the sect, as cultivation stages
  lib/analysis.ts       review grading, and names for tactics and mate patterns
  lib/openings.ts       named openings, matched by position
  lib/lan.ts            WebRTC data channel, compressed manual signalling, remembered rivals
  lib/QrScanner.svelte  camera QR reader (BarcodeDetector, falling back to jsQR)
  lib/db.ts             IndexedDB archive
  lib/realms.ts         realm palettes, particles and glossary
```

### Branches & releases

Work happens on `dev`. Merging a good release into `main` triggers CI, which type-checks, runs the tests, builds and deploys to GitHub Pages.

### LAN notes

Both devices should be on the same network. With no internet, browsers connect using local candidates only; the
optional public STUN helper (Settings) can help when local discovery is blocked. Invite codes are single-use.

Getting the reply back to the host:

- **Phone host:** tap *Scan reply* and point the camera at the guest's reply QR.
- **Computer host:** open the guest's reply link in the same browser. The new tab hands the reply to the tab
  holding the invite and closes itself. *Paste reply* reads the clipboard in one click, and once Chrome has
  clipboard permission, switching back to the tab with a copied reply connects by itself.

**Remembered rivals.** Each device keeps one long-lived WebRTC certificate in IndexedDB. After a duel the host
knows the rival's certificate fingerprint, so a later invite can carry the ICE login the guest must use. The host
writes the guest's answer in advance, and the guest only has to open the link. If the guest's browser data was
cleared, or the link reaches a different device, the guest is told to ask for a regular invite.

## Roadmap

- Stockfish (WASM) as an optional stronger opponent
- Ambient music per realm

## Credits

- Piece set: *cburnett* by Colin M.L. Burnett (BSD / GPL / GFDL), via Wikimedia Commons. The Minimal and Xiangqi-disc sets are drawn for this project; the disc glyphs are traced from Ma Shan Zheng (`scripts/glyph-paths.py`).
- Fonts: [Cinzel](https://fonts.google.com/specimen/Cinzel) and [Ma Shan Zheng](https://fonts.google.com/specimen/Ma+Shan+Zheng) (SIL OFL); the latter is subset to the glyphs used (`scripts/subset-font.py`).

## License

[MIT](LICENSE)
