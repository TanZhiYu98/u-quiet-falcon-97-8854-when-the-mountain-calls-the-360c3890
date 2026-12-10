import test from 'node:test';
import assert from 'node:assert/strict';
import { stageShot, SHOT_SEED } from '../game/src/shots.js';
import { listActions } from '../game/src/encounter.js';

test('all four frames can be played from the same seed', t => {
  for (const name of ['cover', 'gate', 'return', 'end']) {
    const start = performance.now();
    const { game } = stageShot(name);
    const ms = Math.round(performance.now() - start);
    t.diagnostic(`${name}: seed ${game.label}, R${game.region}, turn ${game.turn}, ${ms} ms local`);
    assert.equal(game.label, SHOT_SEED);
    assert.ok(ms < 2000);
    if (name === 'cover') {
      const options = listActions(game);
      const costs = new Set(options.flatMap(action => Object.keys(action.cost).filter(k => action.cost[k])));
      assert.ok(options.length >= 4);
      assert.ok(costs.size >= 3);
    }
  }
});
