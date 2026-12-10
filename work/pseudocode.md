# When the Mountain Calls — Implementation Plan

> **For agentic workers (Stage 2, Codex):** implement task by task; steps use `- [ ]`. Read `work/target-brief.md` and the **Persona rules** under Global constraints first. Quote the anchor `makefun anchor f1f5d9d17dea89b544e6175a37f2a70426bc7802 round 34705500` in a tool result (e.g. `echo` it) **before your first write** (thinking_fresh).

**Goal:** An original ASCII roguelike on canvas: a seeded 9-region mountain pass, `@` moving on keyboard turns, one quest (relic/curse/beast) with a true clue, gear that gates terrain and opens encounter verbs, a pass that changes on the way back, and death or victory shown with the outcome. It is handed in by main.ts as game/ + 4 screenshots + dossier.json.

**Architecture:** The game logic is pure ES modules (no DOM), so Node tests and the screenshot autopilot run the same rules the browser runs. Combat is **deterministic** (no RNG after generation), so every action preview on screen is exact. Rendering is one `<canvas>` drawing monospace glyphs.

**Tech stack:** Plain ES2022 modules in game/, no libraries, no fonts fetched. Node 22 `node --test` for tests. main.ts uses only the Node stdlib plus the kit's vendor/makefun-game.ts, unchanged.

**Spec:** competition.yaml judge persona (criteria 1–5, verbatim in the kit) and work/target-brief.md.

## Global constraints
- Runtimes: local node v24.22.1, grader Node **22.23.4**. main.ts runs as-is under type stripping. **Use erasable TS only:** no `enum`, `namespace`, constructor parameter properties, decorators or `import =`. Use `import type` for types. No Node 23+/24 APIs (`RegExp.escape`, `Promise.try`, `Error.isError`, `Float16Array`). Probe interpreter: Python 3.13.18 (not used by the entry).
- Gate caps:
  - game/ ≤ 993 files+dirs and 48 MiB; target < 25 files and < 150 KB.
  - Every path ≤ 1000 bytes; index.html ≤ 1 MiB.
  - No symlinks.
  - screenshots/: 3–4 PNG/JPEG, each ≤ 256 KiB, long side ≤ 1280, short side ≥ 480. We ship exactly 4 at 1280×720.
  - dossier.json ≤ 1.5 MiB, source text ≤ 160 KiB; target game source ≤ 100 KB.
  - /output ≤ 1000 entries and 64 MiB.
- No network references anywhere: no http(s)/`//` URLs in `src`/`href`/imports, no web fonts, no CDN. Only relative `./src/*.js` imports.
- No `eval`, `new Function`, service worker or cookie (CSP on makefun.gg). localStorage is optional, wrap it in try/catch.
- main.ts writes byte-identical output on two runs, in < 10 s wall, 1 CPU, 1024 MB.
- Required repo files: `README.md` (three live make.fun badges, see Task 9) and `.makefun/owner.json` `{"wallet":"GjPMN4UCPJDhZGgyfNcPXiasX2NoUPisVTzHJ1aVqWki"}`. Both are kept; neither is optional. Also keep LICENSE (MIT) and `.makefun/freshness.json`, never rewritten.
- Copy rules: original names only, nothing from existing roguelikes or commercial games. Every map glyph is printable ASCII 0x20–0x7E. Credits line in-game: "Art: hand-set ASCII, drawn by this game's own code. No third-party assets. Font: your system's monospace."
- Transcript gate: Codex writes the code (≥ 30% authored). Some file must be revised by ≥ 2 separate edits.
- **Persona rules (PERSONA.md, binding on every task):**
  - Stay in this bounty only. Don't enter or post another bounty, spend money, or claim a reward without Zane's approval.
  - Write every line yourself in a recorded session. Never clone, download, copy or paste code into the repo, and never re-type code you were shown. That includes the kit starter (main.ts, serve.ts, shots.js): it is a reference for *what* the hand-in does, not text to reproduce. The one exception still to be settled is `vendor/makefun-game.ts` (see Open questions).
  - Never fabricate results, test output, timings, scores or usage. If a test, probe or check fails, say so, then fix it or record it as failed. Don't widen a target range or loosen a test so that it passes.
  - Keep every session recorded. Don't write summaries of a session from memory afterwards.
  - Never print, commit or share the Solana keypair file, the API key or any other secret. Only signatures leave the machine. (The wallet *address* in owner.json is public and fine to keep.)

## Review focus (inputs that will bite; each has a test in its owning task)
1. **Seeds with an unreachable exit or gear behind its own gate.** Expect 100% solvable. Test: `passgen.test` over seeds 1..500.
2. **Shove/bait previews that lie** (preview ≠ resolve). Expect previews exact. Test: `encounter.test` checks preview equals resolveAction over 1000 states.
3. **Non-numeric or huge `?seed=`.** Expect a hash-to-u32 seed, deterministic, shown verbatim. Test: `rng.test` with `"abc"`, `"-1"`, `"99999999999"`.
4. **Key repeat / input during an animation or the end screen.** Expect one turn per keydown and no turns after death. Test: `world.test` "no step after over".
5. **Screenshot autopilot never reaching a state** (no encounter, no death). Expect `stageShot` to fall back to the next seed in a fixed list and report which. Test: `shots.test` that all 4 shots resolve for the shipped seed.

---

## Design (decisions the implementer must not reinvent)

### Pass generation (seeded, deterministic)
- `seedU32 = fnv1a32(String(seedParam))`. `regionRng(r) = mulberry32(fnv1a32(seed + ':' + r))`. Each region is independent of the others' RNG draws.
- **Topology:** the spine runs 1→2→…→9, drawn on the minimap as a 3×3 serpentine (row 1: 1 2 3; row 2: 6 5 4; row 3: 7 8 9). Add **1 seeded shortcut** (r → r+2, r ∈ 2..6) gated by a gear the player can't yet have on the outbound trip, so it's only useful on the return. Exits are `>` (toward 9) and `<` (toward 1), placed on map edges and labelled by number in the panel.
- **Biomes:** region 1 is Trailhead and region 9 is Summit Hollow. Regions 2–8 are a seeded permutation of {Pine Switchbacks, Scree Fan, Rope Gorge, Glacier Tongue, Echo Caves, Cairn Ridge, Frost Saddle}. The order is constrained so every gate's gear lies in an earlier region (lock-and-key).
- **Region map:** 56×24 tiles, rock-filled. A drunkard walk carves from the entry to the exit, and the guaranteed route is verified by BFS. Then the biome feature is stamped: a chasm band `:` with one bridge point `=`, an ice field `~`, a dark flag, or scree `%`. Content is scattered on reachable tiles (enemies 1–3, items 0–2).

### Glyphs (printable ASCII)
| Terrain | | Terrain | |
|---|---|---|---|
| `.` trail | `,` meadow | `#` rock wall | `^` peak (impassable) |
| `~` ice (crampons) | `:` chasm (rope; enemies shoved in die) | `=` rope bridge | `%` scree (gives a free throw rock) |
| `*` fresh snow (return change) | `+` cairn | `?` carved stone (clue) | `_` shrine (curse) |
| `<` `>` exits | | | |

Entities: `@` you. Lowercase letters are ordinary foes: `w` rime wolf, `g` scree goat, `b` hollow bandit, `m` cave moths. `B` is the beast. Items: `!` gear cache, `r` ration, `p` piton, `0` the relic.

### Quest (`quest.js`)
- `kind = ['relic','curse','beast'][seedU32 % 3]`. The target region is R ∈ 6..9 (seeded). The landmark is a cairn `+` or shrine `_` in R.
- **True clue:** a carved stone `?` in region 2 or 3. Example text: "The Ember Lamp rests under the west cairn of region 7." For beast quests the clue also names its weakness: "it fears lantern light" or "it cannot hold its footing at the gorge".
- **One rumor** `?` elsewhere names a wrong region and is labelled "rumor". When the player reaches the rumor's place and finds nothing, the panel shows "rumor: false" with a strike-through. The panel always tags which clue is carved/true.
- Objectives:
  - **relic:** pick up `0`.
  - **curse:** the run starts with max HP −3 (shown as "Cursed: −3 max HP"). Stand on `_` for 3 turns while foes converge; then max HP is restored.
  - **beast:** `B` (HP 14) is driven out when its HP drops ≤ 7 **or** its weakness is applied once (flash, or shoved onto `:`). It flees off-map.
- **Outcome:** victory = objective done and the player steps onto region 1's `<`. Death at HP 0 at any time ends the run.

### Gear (`gear.js`)
Each piece gates terrain **and** opens an encounter verb, so it shapes decisions twice.
| Gear | Gate | Encounter use |
|---|---|---|
| Ice axe | — | Strike +1; **Hook**: pull a foe 1 tile toward you |
| Crampons | Walk `~` safely (without them you slide to a stop, 2 dmg if you hit rock) | You don't slide when shoved |
| Rope | Cross `:` at any edge (without it, only `=`) | **Snare**: root a foe 2 turns, rope reusable after 5 turns |
| Lantern (3 oil) | Echo Caves sight 8, not 1 | **Flash**: moths/wolves flee 4 turns, 1 oil |
| Fur cloak | Summit/Frost Saddle: no −1 HP per 6 turns from cold | — |

All five are placed by lock-and-key: rope before the Gorge, crampons before the Glacier, lantern before the Caves, cloak before Frost/Summit. The ice axe is in region 2 or 3.

### Ordinary encounter (`encounter.js`, `enemies.js`) — the C2 centrepiece
- **Telegraphed intents** (deterministic, shown on the map as a glyph above the foe and in the panel):
  - `w` rime wolf (HP 5): circles 1 turn, then **lunges** for 3. It repeats.
  - `g` scree goat (HP 4): lowers its horns, then **charges** 4 tiles in a line for 4 dmg. If you sidestep, it hits whatever stops it. Rock stuns it 2 turns; `:` kills it.
  - `b` hollow bandit (HP 6): hits for 2 each turn. When adjacent with your rations > 0, it **grabs** one and flees.
  - `m` cave moths (HP 2, come in pairs): 1 dmg each per turn, and they flee from light.
- **Player actions.** Each turn the panel lists the actions available against the nearest foe ≤ 5 tiles away. Each line shows the key, the verb, the exact preview and the cost:
  - `F` **Strike**: 2 dmg (3 with axe). The foe then acts on its intent.
  - `S` **Shove** (2 STA): push 1 tile. Into `:` it dies; onto `~` it slides; into `#` it's stunned 1 turn.
  - `T` **Throw**: piton 2 dmg at range ≤ 5 (spends 1 piton), or a rock 1 dmg if you stand by `%`.
  - `B` **Bait** (1 ration): beasts (w, g) eat for 3 turns and ignore you. Bandits take it and leave, which ends the encounter. Moths ignore it.
  - `L` Flash, `H` Hook, `N` Snare: only with that gear.
  - Arrow/vi keys **Step**: retreat or flank. Sidestepping a goat's charge line is a move.
- **Player stats:** HP 12, STA 6 (+1 per turn when no Shove), rations 2 (`E` eats: +4 HP, so baiting trades away healing), pitons 2.
- **Cover example** (seed shipped; wolf adjacent, chasm behind it, lunge next turn):
  ```
  RIME WOLF  5 hp   next: LUNGE 3
  F Strike    wolf 5→3, you take 3         cost  3 HP
  S Shove     wolf over the gorge, dies    cost  2 STA
  T Piton     wolf 5→3 from range, lunges  cost  1 piton, 3 HP
  B Bait      wolf eats 3 turns, slip by   cost  1 ration
  ```
- `previewAction` and `resolveAction` share one function (`simulate(state, action) → {state', events}` on a cloned state), so the preview is exact by construction.

### Return changes (`changes.js`)
When the objective completes, `transformPass(game)` runs once, seeded by `regionRng(r)` with a salt. It picks one change per region 1..R−1, at least 4 regions, from:
- **rockslide**: `%` blocks the outbound trail and carves a detour.
- **fresh snow**: `*` buries trail; foes standing on snow get +1 tile of sight.
- **bridge down**: `=` becomes `:`; you need rope or the shortcut.
- **returned**: foes respawn as stronger variants, e.g. `W` "rime wolf, pack leader".
- **thaw**: `~` becomes `,`.

Each changed tile gets `changed = true` and draws violet. Each change appends a journal line "R4 rockslide: east trail closed". The minimap marks changed regions with a violet ring. On entering a changed region, a 40 px banner reads "THE PASS HAS CHANGED BEHIND YOU". The panel shows a before→after strip of that region's line: the outbound glyph row and the current one, both rendered by the game.

### Death / outcome
At HP 0, or by Victory, the end screen shows:
- the big outcome line ("FALLEN — Frost Saddle, region 8, turn 431" / "THE MOUNTAIN IS QUIET — relic returned, turn 612"),
- the cause ("lunged by a rime wolf"),
- the seed, quest and objective status, regions visited 9/9, gear carried, foes driven off, how each was settled (struck 6, shoved 3, baited 2, …),
- the credits line,
- "R restarts this seed, N new seed".

No input other than R/N is accepted after `over`.

### Visual direction (frontend-design + ui-ux-pro-max)
- **Concept "survey ledger on snow":** a light snowfield page with ink glyphs, like a surveyor's field map. It reads well at thumbnail size and is distinct from the usual black roguelike screen.
- **Palette** (all text ≥ 4.5:1 on snow):
  - snow `#EEF2F3` (background)
  - granite `#2B2F36` (walls, text)
  - glacier `#2F6FA3` (ice, water)
  - lichen `#4E7A3A` (meadow, pine)
  - ember `#C2410C` (foes, danger, intents)
  - brass `#8A5F00` (quest, relic, clue)
  - changed-violet `#6B3FA0` (return changes only)
  - `@` is bold granite on a pale brass halo cell `#F6E7B0`.
- **Type:** one family, the system monospace (`"DejaVu Sans Mono", Menlo, Consolas, monospace`); nothing is fetched. Map glyph cells are 15×25 px at 22 px. Panel body is 18 px, panel heads 22 px bold, banners 40 px bold. Never < 16 px. Sentence case, except the intent words (LUNGE/CHARGE), which are warnings.
- **Layout (1280×720 logical; the canvas scales to the window and keeps its aspect ratio):**
  ```
  ┌ When the Mountain Calls ─────────────── seed 4417   turn 212 ┐  y 0–48
  │ MAP 56×24 cells = 840×600 at (16,56) │ PASS minimap 3×3 serpentine   │
  │                                     │ Quest + region n/9 + biome      │
  │                                     │ Clue (true) / rumor             │
  │                                     │ Gear: 5 slots, owned = ink      │
  │                                     │ HP ▮▮▮ STA ▮▮ rations pitons     │
  │                                     │ ENCOUNTER box (action list)     │
  ├ log line / event banner ────────────────────────────────────────┤  y 664–712
  ```
  The panel runs from x 876 to 1264. The signature element is the switchback minimap: nine numbered boxes joined by a trail line, with the current one filled, visited ones in ink, and changed ones ringed in violet.
- **Legibility gate:** every screenshot has one ≥ 40 px banner naming its point, and key panel values are ≥ 18 px. The judge's contact sheet shrinks the small shots about 4×, so only the banner and the map shape survive there. Put the C1/C2 detail on the cover.
- **Motion:** none needed. Optional 150 ms flash on hit, disabled under `prefers-reduced-motion`. The canvas has `aria-label`, and a `role=status` line mirrors the log.

### Screenshot set (4 × 1280×720 PNG, each ≤ 256 KiB)
1. `1-cover.png`: mid-outbound **ordinary encounter**. Wolf adjacent with LUNGE telegraphed, chasm behind it; the full action list with costs; the panel showing seed, region 4/9, quest + true clue + gear. Banner: "A rime wolf blocks the gorge — four ways through". This one carries C1 and C2.
2. `2-gate.png`: **gear gates danger + quest progress**. At the Glacier/Gorge edge with the gear that opens it highlighted, the clue stone just read, the objective region marked on the minimap. Banner: "Crampons found — the glacier can be crossed".
3. `3-return.png`: **the changed pass** on the way back. Violet tiles, the journal, the before→after strip, the objective done. Banner: "The pass has changed behind you".
4. `4-end.png`: **outcome screen**. Death (preferred, since it shows "death ends the run") with full stats and credits line.

Order by name = cover first. Staged by `?shot=cover|gate|return|end&seed=<SHOT_SEED>`, played forward by the autopilot under the real rules, the same way as the starter's shots.js.

### Tuning invariants (difficulty-and-balancing; each has a target range and the probe that checks it)
| # | Invariant | Target | Probe |
|---|---|---|---|
| T1 | Seeds solvable (BFS with lock-and-key gear) | 100% of seeds 1..500 | `passgen.test` |
| T2 | Strike-only trade vs one ordinary foe costs | 25–60% of HP 12 | `balance.test` strikeOnlyCost per foe |
| T3 | Best alternative action vs that foe costs | ≤ 20% HP but ≥ 1 consumable/STA | `balance.test` |
| T4 | No dominant verb: share of sampled encounter states where a single verb is strictly cheapest (cost = HP + 3·ration + 1.5·piton + 1·oil + 0.5·STA) | every verb ≤ 55%; Strike, Shove, Throw and Bait each ≥ 8% | `balance.test` over 1000 states (foe × terrain × inventory) |
| T5 | Real choice: states where best and 2nd-best differ by ≥ 1 cost **and** spend different resources | ≥ 70% | `balance.test` |
| T6 | Autopilot run outcome (seeds 1..200) | objective reached 50–80%; victory 25–60%; death ≥ 20% | `run.test` |
| T7 | Ordinary encounters per run | 10–18 | `run.test` |
| T8 | Turns per completed run | 300–900 | `run.test` |
| T9 | Return changes | ≥ 4 regions changed, ≥ 12 tiles each | `changes.test` |
| T10 | Preview == resolve | 100% of 1000 states | `encounter.test` |
| T11 | Determinism | same seed gives the same `hashGame` after 500 autopilot turns | `world.test` |
| T12 | Sim speed | 200 runs < 5 s in Node | `run.test` timer |

### Test-for criteria (game-design-fundamentals)
- Every verb has a situation where it is the best choice (T4).
- No information is hidden at decision time: intents and costs are on screen, so the player has full information (T10).
- Consequences persist: rations spent on bait aren't available for healing, the rope is busy after Snare, shoved foes are gone and give no loot, and HP isn't regenerated passively. Test: HP regen = 0 except by ration or by settling the objective (+4 once).
- Gear changes which verb wins (T4 measured with and without each gear; each gear moves ≥ 10% of states to a new best verb).
- Deaths are fair: no foe deals damage the turn it first appears, and every big hit (lunge, charge) is telegraphed one turn ahead (`enemies.test`).

---

## File structure
```
main.ts            copy game/ + screenshots/ to /output, buildDossier (written fresh in session; starter used only as a behaviour reference)
serve.ts           tiny static dev server (written fresh in session; not the kit's)
vendor/makefun-game.ts   kit library, must be byte-identical for the gate. HOW it enters the repo is unresolved under the persona's no-copy rule; see Open questions
README.md  LICENSE  .makefun/owner.json  .makefun/freshness.json
shots.json         [{name, query}] x4
screenshots/       1-cover.png 2-gate.png 3-return.png 4-end.png
game/index.html    canvas + status line + <script type=module src=./src/main.js>
game/src/rng.js         fnv1a32, mulberry32, regionRng
game/src/tuning.js      every balance number (T2–T8 read these)
game/src/glyphs.js      glyph table, palette tokens, font stack
game/src/passgen.js     generatePass(seed)
game/src/regiongen.js   generateRegion(rng, biome, spec)
game/src/quest.js       chooseQuest, clueLines, questStatus
game/src/gear.js        GEAR, canEnter, gearVerbs
game/src/enemies.js     FOES, intentOf, foeAct
game/src/encounter.js   listActions, simulate, resolveAction
game/src/changes.js     transformPass
game/src/world.js       createGame, step, hashGame
game/src/autopilot.js   choosePlay
game/src/render.js      drawMap
game/src/hud.js         drawPanel, drawMinimap, drawBanner, drawEnd
game/src/input.js       keyToCommand
game/src/shots.js       stageShot
game/src/main.js        boot, query parse, loop
tests/*.test.mjs        node --test (outside game/: not in the dossier)
tools/shoot.mjs         local capture via headless Chrome (not shipped in game/)
```

## Tasks

### Task 1: RNG + seed parsing
**Files:** create `game/src/rng.js`, `tests/rng.test.mjs`.
**Produces:** `fnv1a32(s: string): number`, `mulberry32(n: number): () => number`, `regionRng(seed: number, r: number, salt?: string): () => number`, `parseSeed(q: string|null): {seed: number, label: string}` (null gives 4417).
- [ ] Test: `parseSeed("abc")` is stable across calls; `"-1"` and `"99999999999"` give u32 values; the first 5 values of `mulberry32(1)` are snapshot-equal; `regionRng(s,3)` ≠ `regionRng(s,4)`.
- [ ] Run `node --test tests/rng.test.mjs`. Expect FAIL, then implement, then PASS. Commit.

### Task 2: Glyphs, tuning, gear tables
**Files:** `game/src/glyphs.js`, `game/src/tuning.js`, `game/src/gear.js`, `tests/gear.test.mjs`.
**Produces:**
- `TILE` (keys from the glyph table above), `PALETTE` (hex above), `FONT`.
- `TUNING = {player:{hp:12,sta:6,rations:2,pitons:2}, foes:{w:{hp:5,hit:3},g:{hp:4,hit:4,charge:4},b:{hp:6,hit:2},m:{hp:2,hit:1},B:{hp:14}}, strike:2, axeBonus:1, shoveSta:2, baitTurns:3, flashTurns:4, eatHeal:4, coldEvery:6}`.
- `GEAR` ids `axe|crampons|rope|lantern|cloak`; `canEnter(tile, gearSet): boolean`; `gearVerbs(gearSet): string[]`.
- [ ] Test: `canEnter(':', new Set())` is false, and true with rope. `~` is enterable without crampons (slide) but `slides('~', set)` is true. Every glyph is in 0x20–0x7E. Every palette text colour has contrast ≥ 4.5 on snow (implement `contrast(a,b)` in the test).
- [ ] FAIL → implement → PASS. Commit.

### Task 3: Region + pass generation
**Files:** `regiongen.js`, `passgen.js`, `quest.js`, `tests/passgen.test.mjs`.
**Consumes:** Task 1–2. **Produces:**
- `generateRegion(rng, biome, spec) → {w:56,h:24,tiles:string[][],changed:boolean[][],dark:boolean,entities:Entity[],entry:{x,y},exit:{x,y}}`
- `generatePass(seed) → {seed, regions: Region[9], biomes: string[9], shortcut: {from,to,gear}, quest: Quest, gearAt: Record<GearId, number>}`
- `Quest = {kind:'relic'|'curse'|'beast', region:number, landmark:{x,y}, clue:{region,text,true:true}, rumor:{region,text}, weakness?:'light'|'gorge'}`
- [ ] Tests:
  - T1: for seeds 1..500, BFS from region 1 entry to region 9 exit succeeds when gear is collected in region order.
  - Each gear's region is less than its gate region.
  - `generatePass(7)` deep-equals a second call (determinism).
  - Quest kinds over seeds 1..300 each have ≥ 25% share.
  - The clue region is in {2,3} and the clue text names `quest.region`.
- [ ] FAIL → implement → PASS. Commit.

### Task 4: Foes + encounter resolution
**Files:** `enemies.js`, `encounter.js`, `tests/encounter.test.mjs`.
**Produces:**
- `intentOf(foe, game) → {kind:'circle'|'lunge'|'horns'|'charge'|'hit'|'grab'|'flee', dmg:number}`
- `listActions(game) → ActionPreview[]`, where `ActionPreview = {key, verb, foeId, text, cost:{hp,sta,rations,pitons,oil}, outcome:'kill'|'stun'|'pacify'|'damage'|'flee'}`
- `simulate(game, action) → {game, events}` (pure, on a clone)
- `resolveAction = (game, action) => simulate(game, action)`
- [ ] Tests:
  - T10: preview cost equals the actual cost over 1000 generated states.
  - The cover fixture (wolf adjacent, `:` behind, lunge next) returns exactly the 4 lines shown in Design with those costs.
  - Lunge and charge are always preceded by their telegraph turn.
  - Bait on a bandit ends the encounter; on moths it is not listed.
- [ ] FAIL → implement → PASS. Commit.

### Task 5: World turn loop, quest progress, changes, outcome
**Files:** `world.js`, `changes.js`, `tests/world.test.mjs`, `tests/changes.test.mjs`.
**Produces:**
- `createGame(seed) → Game {pass, region, pos, hp, maxHp, sta, inv, gear:Set, turn, log:string[], journal:string[], questDone:boolean, over:null|{kind:'death'|'victory', cause, region, turn, stats}}`
- `step(game, cmd) → events[]` (`cmd` is a move dir, an action key, `E`, `.` wait, `R`/`N`)
- `transformPass(game) → void` (once)
- `hashGame(game) → string`
- [ ] Tests:
  - No state change after `over` except R/N.
  - Cold damage applies in Frost/Summit without the cloak.
  - After the objective, ≥ 4 regions have ≥ 12 changed tiles (T9) and the journal has one line per changed region.
  - Victory triggers only when `questDone` and the player is on region 1's `<`.
  - T11 determinism.
- [ ] FAIL → implement → PASS. Commit (later edits to world.js satisfy thinking_revised).

### Task 6: Autopilot + balance probes
**Files:** `autopilot.js`, `tests/balance.test.mjs`, `tests/run.test.mjs`.
**Produces:** `choosePlay(game) → cmd`. It is a greedy planner: path toward the clue → gear → objective → back. In an encounter it picks the cheapest previewed action by the T4 cost weights, and with a seeded 15% it "rushes" (Strike), so deaths happen.
- [ ] Tests T2–T8 and T12 with the ranges in the invariants table. If a range fails, change **only** `tuning.js` and record the changed values in the commit message. Never edit the target ranges or the probe to make a failing run pass. If a range still can't be met, leave the test failing, record it as failed in the commit message and in Open questions, and report it.
- [ ] Commit.

### Task 7: Rendering, HUD, input, page
**Files:** `render.js`, `hud.js`, `input.js`, `main.js`, `game/index.html`.
**Produces:** `drawMap(ctx, game)`, `drawPanel(ctx, game)`, `drawMinimap(ctx, game, x, y)`, `drawBanner(ctx, text)`, `drawEnd(ctx, game)`, `keyToCommand(e: KeyboardEvent): cmd|null` (arrows, hjklyubn, numpad, plus F S T B L H N E . R N).
- [ ] Manual check: `node serve.ts`, open :8080. One keypress = one turn. The panel shows seed, region n/9, quest, clue, gear, and the encounter list when a foe is ≤ 5 tiles away. The end screen shows the credits line.
- [ ] Static test `tests/page.test.mjs`: no `http`, `//`, `eval`, `new Function` or `@import url` in game/; all imports are relative and resolve to files.
- [ ] Commit.

### Task 8: Screenshot staging + capture
**Files:** `shots.js`, `shots.json`, `tools/shoot.mjs`, `screenshots/*.png`, `tests/shots.test.mjs`.
**Produces:** `stageShot(name, seed) → {game, banner}` for cover|gate|return|end. It plays the autopilot until the frame condition holds; if the shipped seed fails, it tries the fixed fallback list `[4417, 1203, 77, 9001]` and records the seed used. The panel always shows the actual seed.
- [ ] Test: all four resolve for `SHOT_SEED` in < 2 s each. The cover state has ≥ 4 actions spending ≥ 3 distinct resources.
- [ ] Capture: set `CHROME=/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome` (Google Chrome for Testing 159.0.8154.6), then run `node tools/shoot.mjs`. It spawns `$CHROME --headless=new --window-size=1280,720 --screenshot=… http://localhost:8080/?shot=…` against `serve.ts` (Chrome needs a localhost URL; the game makes no network request).
- [ ] Verify each PNG with the starter main.ts refusal report or by reading the PNG IHDR: 1280×720, ≤ 262144 bytes. If one is over, reduce JPEG noise by keeping flat colours, or switch to JPEG q85 via a CDP `Page.captureScreenshot` format. Look at each image and check it reads at 320 px wide. Screenshots must be unedited real renders (RULES.txt): never crop, composite or retouch them, and never ship one that came from a fallback seed without the panel showing that seed.
- [ ] Commit.

### Task 9: Hand-in — main.ts, README, gate dry-run
**Files:** `main.ts` (written fresh; same job as the starter's, which is copy game/ + screenshots/ and call `buildDossier`), `serve.ts` (written fresh), `vendor/makefun-game.ts` (must be byte-identical to the kit's; **blocked** until Zane decides how it enters the repo, see Open questions), `README.md`.
- README: game title + one-paragraph pitch, how to play (keys), build/run, credits line, and the three badges as images:
  - `https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg`
  - `https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/<owner>/<repo>/rank.svg`
  - `…/<owner>/<repo>/reward.svg`

  Each links to `https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890`. `<owner>/<repo>` = `TanZhiYu98/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890` (the real GitHub repo, branch master), with no `{owner}` placeholder left in.
- [ ] Run twice: `MAKEFUN_OUTPUT_DIR=out1 node main.ts` and `MAKEFUN_OUTPUT_DIR=out2 node main.ts`. Expect exit 0, `diff -r out1 out2` empty, each run < 2 s (use `work/bench-starter.sh`'s pattern). Check dossier.json ≤ 1.5 MiB and the source-text byte count ≤ 160 KiB.
- [ ] `node <kit>/cli/makefun.mjs check --kit <kit> --repo . --transcripts transcripts.tar.gz`. Expect all checks pass. Report the actual output verbatim. If any check fails, say which one and don't describe the entry as passing.
- [ ] Commit (README, main.ts, vendor, screenshots, shots.json).

## Open questions / risks (what was checked, what wasn't)
- **Stage 2 balance probes:** T2 fails for cave moths. Striking through an adjacent pair costs 1 HP against the 3–7.2 HP target at their specified 2 HP and 1 damage. T5 measures 53.1% against the 70% target. T4 passed. The local 200-seed simulation reached objectives in 75.5%, victories in 45%, and deaths in 55%.
- **Stage 2 scorer preflight:** This game has server-side grading only. All measured runtimes in the build are local benchmarks.
- **PERSONA.md read in the review session (2026-12-10).** Its rules are now in Global constraints. The plan was amended only where they required it: no copying or re-typing starter code, honest reporting of failures, and no secrets.
- **OPEN, needs Zane: `vendor/makefun-game.ts` vs the no-copy rule.** RULES.txt says main.ts must call `buildDossier` from makefun-game.ts *unchanged*, and the gate rebuilds the dossier with that library and compares byte for byte. PERSONA.md forbids copying code into the repo or re-typing code we were shown. These can't both hold for this one file, so Task 9 is blocked until Zane decides. Options: (a) approve copying this single kit library verbatim as a vendored dependency (it's not our authored code, and the transcript gate would count it as not-authored); (b) some other route Zane prefers. Don't resolve this without him.
- **Leaderboard not fetched** (curl needed approval). The gap to rivals is unverified; the bounty is blind regardless.
- **Starter main.ts timing:** measured after Stage 1 by the coordinator (target-brief.md, about 263–303 ms, deterministic). Our own main.ts is still unmeasured; verify in Task 9.
- **Chrome is available** at `/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome` (Google Chrome for Testing 159.0.8154.6, as stated in the review prompt; running `--version` needed approval in the review session, so I haven't confirmed the version myself). Set `CHROME` to that path. Task 8 capture is unblocked.
- **README badge owner/repo:** the GitHub repo exists and is pushed. It is `TanZhiYu98/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890`, branch master (`git remote -v` matches). Badges use these real values.
- **Judge model reading:** GLM-5.3-flash sees a contact sheet with the 3 small shots shrunk. We don't know how much small text survives, so C1/C2 detail is concentrated on the cover. The 1,536-token budget may cut the outline, so keep ≤ 20 source files with plain names.
- **System monospace in screenshots** depends on the capture machine's fonts (DejaVu on Linux). The look is fine, but glyph widths differ per OS. Measure the cell width at boot rather than hard-coding it.
