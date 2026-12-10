# Target brief — When the Mountain Calls (u-quiet-falcon-97-8854-…-360c3890)

Stage 1 (design), session started 2026-12-10, after the opening (2026-12-10T16:06:33Z).
Anchor (kit init): `makefun anchor f1f5d9d17dea89b544e6175a37f2a70426bc7802 round 34705500`. It was echoed into this session's tool output, and `.makefun/freshness.json` holds drand round 34705500, wallet GjPMN4UC…VqWki.

## Bounty facts (from kit/competition.yaml, RULES.txt)
- $8, 1 paid place, no fee, program/v1, Games. Deadline 2026-12-16T13:00Z (21:00 SGT).
- Three blind rounds. Next cutoff is 2026-12-12T15:04:22Z (Sat 23:04 SGT), then a third, then the final at the deadline.
- Judge: z-ai/glm-5.3-flash. It gets at most 1,536 input tokens per entry: one contact sheet (cover large, the rest small) plus a source outline (path, size, first declarations). It never plays the game.
- Score: pairwise calls in both orders, each worth 0.5 + margin/10. The first criterion that differs decides, unless a later one differs by much more.
- The field includes 4 fixed house games, weak to strong. If a house game finishes first, it holds the place and the prize is refunded.

## Live leaderboard: UNVERIFIED
- `GET https://make.fun/api/competitions/<slug>/leaderboard` was not fetched. The curl call needed approval that this session didn't have.
- The bounty is blind anyway, so no public standings are expected until the final. Rank and score per round come only from `/rounds` and `/rounds/board`, and those need sign-in.
- **The gap to the leader is unknown.** I'm not assuming any rival's quality.

## The margin the design has to win (proxy judge)
Without standings, the target is to beat the kit starter, and the weakest house game it stands for, by margin ≥ 4 on criteria 1–2 in both call orders. We should also be able to state why we beat a competent generic ASCII roguelike on criterion 2.
1. **C1 completeness, shown on screen.** Every required noun must be readable at the contact-sheet thumbnail size (about 320 px wide): seed, region n/9, quest type, the true clue, gear, the changed pass, death with its outcome, and credits. A rival that shows only a map with `@` loses C1 to us outright.
2. **C2 an ordinary encounter with a real choice.** The cover shows a common enemy, not a boss, with ≥ 4 listed actions. Each action shows its own predicted outcome and cost, which differ (HP versus stamina versus a consumable versus terrain), and the enemy's next move is telegraphed. This is the first-place measure. Most rival entries will show "bump to attack".
3. C3–C5 are tie-breakers: a 9-node pass minimap, gear tags shown on actions, a before→after strip for the return, ASCII-only art with a credits line, and src/ split into one-job files.

## Reference bar (kit starter "Block Dodger")
- This is a canvas dodge game: a paddle, falling red blocks and coins, a score, level and lives. Three 1280×720 JPEGs: 1-start (25 KB), 2-play (14 KB), 3-end (25 KB).
- What the judge would see: coloured rectangles. No `@`, no ASCII, no regions, quest, clue, gear or turns.
- Weakness on the five criteria:
  - C1 fails, so it is "not a roguelike" and loses to any complete entry.
  - C2: it has no encounters at all.
  - C3: the HUD is readable, but there's no map or quest to read.
  - C4: no ASCII.
  - C5 is good: config/input/main/random/render/shots/world are split by job. Match or beat this.
- Starter main.ts timing: **NOT MEASURED.** Running `node main.ts`, with or without MAKEFUN_OUTPUT_DIR, needed approval this session didn't have. `work/bench-starter.sh <starter-dir>` is ready to run: it does two runs, times each in ms, and does a byte-diff. Expected cost is low (copy plus buildDossier over about 25 KB of source), but that's unverified.

## Reference benchmark (measured by the coordinator after Stage 1, via work/bench-starter.sh)
- Starter main.ts run a: 303 ms; run b: 263 ms. Outputs byte-identical (dossier.json sha256 e66bada6bc5c08632fdf95555a0a0b709548d7560403d81e1b54290e4d49cedb both runs). dossier.json 109,574 bytes; 12 files in /output. Well under the 10 s wall; determinism confirmed.
