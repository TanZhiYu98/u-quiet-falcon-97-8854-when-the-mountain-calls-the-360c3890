import test from 'node:test';
import assert from 'node:assert/strict';
import { generatePass, GATES } from '../game/src/passgen.js';
import { canEnter } from '../game/src/gear.js';
import { DIRECTIONS, tileAt } from '../game/src/regiongen.js';
import { parseSeed } from '../game/src/rng.js';

test('five hundred passes have reachable key caches, quest and exits', () => {
  const kinds = {};
  for (let i = 1; i <= 500; i++) {
    const pass = generatePass(parseSeed(i).seed);
    const gear = new Set();
    for (const [biome, id] of Object.entries(GATES)) {
      assert.ok(pass.gearAt[id] <= pass.biomes.indexOf(biome));
    }
    for (const [index, region] of pass.regions.entries()) {
      const queue = [region.entry];
      const seen = new Set([region.entry.y * region.w + region.entry.x]);
      for (const p of queue) {
        for (const [dx, dy] of DIRECTIONS) {
          const next = { x: p.x + dx, y: p.y + dy };
          const key = next.y * region.w + next.x;
          if (seen.has(key) || !canEnter(tileAt(region, next), gear)) continue;
          seen.add(key);
          queue.push(next);
        }
      }
      for (const p of [region.exit, ...region.caches]) assert.ok(seen.has(p.y * region.w + p.x), `${i}/${index + 1}`);
      if (pass.quest.region === index + 1) {
        const p = pass.quest.landmark;
        assert.ok(seen.has(p.y * region.w + p.x));
      }
      for (const cache of region.caches) gear.add(cache.id);
    }
    assert.ok([2, 3].includes(pass.quest.clue.region));
    assert.match(pass.quest.clue.text, new RegExp(`R${pass.quest.region}\\b`));
    if (i <= 300) kinds[pass.quest.kind] = (kinds[pass.quest.kind] ?? 0) + 1;
  }
  for (const kind of ['relic', 'curse', 'beast']) assert.ok(kinds[kind] >= 75);
  assert.deepEqual(generatePass(7), generatePass(7));
});
