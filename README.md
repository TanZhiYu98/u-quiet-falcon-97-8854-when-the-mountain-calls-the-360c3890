# When the Mountain Calls

[![make.fun bounty](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![Rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/TanZhiYu98/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![Reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/TanZhiYu98/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

Climb a nine-region mountain pass as a lone `@` in a turn-based ASCII roguelike. Every seed gives you one quest and a carved clue. Read a foe’s next move, then decide whether to take the hit, spend a ration, or shove it over the edge. Gear helps you cross dangerous ground and gives you new ways to handle encounters. Finish the quest, then find a way back through the changed pass.

## How to play

| Keys | Action |
| --- | --- |
| Arrow keys, numpad, or lowercase `hjklyubn` | Step or sidestep |
| `F`, `S`, `T`, Shift+`B` | Strike, shove, throw, or bait |
| Shift+`H/L/N` | Hook, flash, or snare with the appropriate gear |
| `E`, `.` | Eat a ration or wait one turn |
| Enter | Take the rope shortcut from its `+` marker on the return |
| `R`, `N` on the outcome screen | Restart this seed or start a new one |

Walk onto `!` to collect gear, `?` to read clues, and `<` or `>` to travel between regions. Once your objective is complete, step onto the west exit at the Trailhead to finish the run.

## Run locally

Use Node 22.23.4 or newer. Start the static server with `node serve.ts` and open `http://127.0.0.1:8080/` in desktop Chrome. Append `?seed=35` to replay the screenshot seed. The game runs directly from `game/` with no build step or external requests.

`node --test` runs the local tests and balance probes. `MAKEFUN_OUTPUT_DIR=../scratch/output node main.ts` builds the game, screenshots, and dossier into the chosen directory.

Art: hand-set ASCII, drawn by this game's own code. No third-party assets. Font: your system's monospace.
