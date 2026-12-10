import test from 'node:test';
import assert from 'node:assert/strict';
import { choosePlay } from '../game/src/autopilot.js';
import { createGame, hashGame, step } from '../game/src/world.js';

function play(seed, cap) {
  const game = createGame(seed);
  for (let i = 0; i < cap && !game.over; i++) step(game, choosePlay(game));
  return game;
}

test('200 local runs measure outcome proportions, encounters, turns and runtime', t => {
  const start = performance.now();
  const runs = Array.from({ length: 200 }, (_, i) => play(i + 1, 950));
  const ms = Math.round(performance.now() - start);
  const wins = runs.filter(g => g.over?.kind === 'victory');
  const win = wins.length / runs.length;
  const goal = runs.filter(g => g.questDone).length / runs.length;
  const death = runs.filter(g => g.over?.kind === 'death').length / runs.length;
  const mean = (list, read) => list.reduce((sum, item) => sum + read(item), 0) / list.length;
  const encounters = mean(runs, g => g.encounters.size);
  const turns = mean(wins, g => g.turn);
  t.diagnostic(JSON.stringify({ goal, win, death, encounters, turns, localMs: ms }));
  assert.ok(goal >= 0.5 && goal <= 0.8, `objective ${goal}`);
  assert.ok(win >= 0.25 && win <= 0.6, `victory ${win}`);
  assert.ok(death >= 0.2, `death ${death}`);
  assert.ok(encounters >= 10 && encounters <= 18, `encounters ${encounters}`);
  assert.ok(turns >= 300 && turns <= 900, `turns ${turns}`);
  assert.ok(ms < 5000, `local milliseconds ${ms}`);
});

test('autopilot reproduces the game after 500 inputs', () => {
  assert.equal(hashGame(play(4417, 500)), hashGame(play(4417, 500)));
});
