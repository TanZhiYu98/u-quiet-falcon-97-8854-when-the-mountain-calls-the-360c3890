import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../game/src/world.js';
import { transformPass } from '../game/src/changes.js';
import { canEnter } from '../game/src/gear.js';
import { DIRECTIONS, tileAt } from '../game/src/regiongen.js';

test('the return changes at least four regions and leaves a route home', () => {
  for (let seed = 1; seed <= 80; seed++) {
    const game = createGame(seed);
    game.gear.add('rope');
    transformPass(game);
    transformPass(game);
    assert.equal(game.journal.length, game.pass.quest.region - 1);
    assert.ok(game.journal.length >= 4);
    for (const region of game.pass.regions.slice(0, game.journal.length)) {
      assert.ok(region.changed.flat().filter(Boolean).length >= 12, `${seed} ${region.biome}`);
      const queue = [region.exit];
      const seen = new Set();
      for (const { x, y } of queue) {
        for (const [dx, dy] of DIRECTIONS) {
          const p = { x: x + dx, y: y + dy };
          const key = p.y * region.w + p.x;
          if (seen.has(key) || !canEnter(tileAt(region, p), game.gear)) continue;
          seen.add(key);
          queue.push(p);
        }
      }
      assert.ok(seen.has(region.entry.y * region.w), `${seed} ${region.biome}`);
    }
  }
});
