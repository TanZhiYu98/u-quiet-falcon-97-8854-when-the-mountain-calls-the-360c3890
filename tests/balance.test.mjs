import test from 'node:test';
import assert from 'node:assert/strict';
import { resourceCost } from '../game/src/autopilot.js';
import { listActions, resolveAction } from '../game/src/encounter.js';
import { mulberry32 } from '../game/src/rng.js';
import { makeFoe } from '../game/src/regiongen.js';

function fixture(kind, gap, tile, phase, hp, inventory, gear = []) {
  const tiles = Array.from({ length: 10 }, () => Array(12).fill('.'));
  const foe = { ...makeFoe(kind, 1, 4 + gap, 5), seen: true, phase, line: [-1, 0] };
  tiles[foe.y][foe.x + 1] = tile;
  return {
    pass: { regions: [{ tiles, foes: [foe] }], quest: { weakness: 'light' } },
    region: 1, pos: { x: 4, y: 5 }, hp, sta: 6,
    inv: { rations: inventory[0], pitons: inventory[1], oil: inventory[2] }, gear: new Set(gear)
  };
}

test('T2 and T3 measure strike-only HP and a low-HP alternative', t => {
  const results = {};
  for (const kind of 'wgbm') {
    const start = fixture(kind, 1, ':', 1, 12, [0, 1, 0]);
    if (kind === 'm') start.pass.regions[0].foes.push({ ...makeFoe('m', 2, 4, 4), seen: true });
    let current = start;
    while (current.hp > 0) {
      const next = resolveAction(current, 'F').game;
      if (next === current) break;
      current = next;
    }
    const alternative = listActions(start).find(action => action.key === 'S');
    results[kind] = [start.hp - current.hp, alternative.cost.hp, alternative.cost.sta];
  }
  t.diagnostic(JSON.stringify(results));
  for (const [kind, [strike, alternative, spend]] of Object.entries(results)) {
    assert.ok(strike >= 3 && strike <= 7.2, `${kind} strike-only HP ${strike}`);
    assert.ok(alternative <= 2.4 && spend >= 1, `${kind} alternative ${alternative} HP / ${spend} stamina`);
  }
});

test('T4 and T5 measure strictly cheapest actions and distinct trade-offs', t => {
  const rng = mulberry32(4409);
  const draw = n => Math.floor(rng() * n);
  const cheapest = {};
  let tradeoffs = 0;
  for (let i = 0; i < 1000; i++) {
    const gear = ['axe', 'rope', 'lantern'].filter(() => draw(2));
    const game = fixture('wgbm'[draw(4)], 1 + draw(4), ':.#~%'[draw(5)], draw(2),
      3 + draw(10), [draw(3), draw(3), draw(4)], gear);
    const ranked = listActions(game).map(action => ({
      ...action, weight: resourceCost(action.cost),
      wallet: Object.keys(action.cost).filter(key => action.cost[key] > 0).join(',')
    })).sort((a, b) => a.weight - b.weight);
    const [best, other] = ranked;
    if (!best) continue;
    if (!other || best.weight < other.weight) cheapest[best.key] = (cheapest[best.key] ?? 0) + 1;
    if (other && other.weight - best.weight >= 1 && other.wallet !== best.wallet) tradeoffs++;
  }
  t.diagnostic(JSON.stringify({ cheapest, tradeoffs, samples: 1000 }));
  const unmet = [];
  for (const [key, count] of Object.entries(cheapest)) if (count > 550) unmet.push(`T4 ${key} ${count / 10}% > 55%`);
  for (const key of ['F', 'S', 'T', 'B']) {
    if ((cheapest[key] ?? 0) < 80) unmet.push(`T4 ${key} ${(cheapest[key] ?? 0) / 10}% < 8%`);
  }
  if (tradeoffs < 700) unmet.push(`T5 ${tradeoffs / 10}% < 70%`);
  assert.deepEqual(unmet, []);
});
