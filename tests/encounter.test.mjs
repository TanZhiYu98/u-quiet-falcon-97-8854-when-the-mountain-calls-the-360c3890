import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFoe } from '../game/src/regiongen.js';
import { foeAct, intentOf } from '../game/src/enemies.js';
import { listActions, resolveAction } from '../game/src/encounter.js';

export function encounterFixture(kind = 'w', behind = ':', gear = [], n = 0) {
  const tiles = Array.from({ length: 9 }, () => Array(12).fill('.'));
  tiles[5][6] = behind;
  const foe = { ...makeFoe(kind, 1, 5, 5), seen: true, phase: 1, line: [-1, 0] };
  return {
    pass: { regions: [{ tiles, foes: [foe] }], quest: { weakness: 'light' } },
    region: 1, pos: { x: 4, y: 5 }, hp: 12, sta: 6 - n % 4,
    inv: { rations: n % 3 || 1, pitons: 2, oil: 3 }, gear: new Set(gear)
  };
}

test('previews reproduce all resource costs across 1,000 encounters', () => {
  for (let i = 0; i < 1000; i++) {
    const game = encounterFixture('wgbmB'[i % 5], ':~#%.'[Math.floor(i / 5) % 5],
      i % 2 ? ['axe', 'rope', 'lantern'] : [], i);
    for (const action of listActions(game)) {
      const before = JSON.stringify(game);
      const result = resolveAction(game, action);
      assert.equal(JSON.stringify(game), before);
      assert.equal(action.text, result.text);
      assert.equal(action.outcome, result.outcome);
      for (const resource of Object.keys(action.cost)) {
        const read = state => state[resource] ?? state.inv[resource];
        assert.equal(action.cost[resource], read(game) - read(result.game));
      }
    }
  }
});

test('the wolf at a gap offers four distinct costs', () => {
  const choices = listActions(encounterFixture());
  assert.deepEqual(choices.map(a => a.key), ['F', 'S', 'T', 'B']);
  assert.deepEqual(choices.map(a => Object.values(a.cost)), [
    [3, 0, 0, 0, 0], [0, 2, 0, 0, 0], [3, 0, 0, 1, 0], [0, 0, 1, 0, 0]
  ]);
  assert.equal(choices[1].outcome, 'kill');
  assert.equal(listActions(encounterFixture('b')).find(a => a.key === 'B').outcome, 'flee');
  assert.equal(listActions(encounterFixture('m')).some(a => a.key === 'B'), false);
});

test('wolf and goat notice, telegraph, then hit', () => {
  for (const kind of ['w', 'g']) {
    const game = encounterFixture(kind);
    const [foe] = game.pass.regions[0].foes;
    Object.assign(foe, { seen: false, phase: 0 });
    foeAct(foe, game, []);
    assert.equal(game.hp, 12);
    assert.equal(intentOf(foe, game).kind, kind === 'w' ? 'circle' : 'horns');
    foeAct(foe, game, []);
    assert.equal(game.hp, 12);
    assert.equal(intentOf(foe, game).kind, kind === 'w' ? 'lunge' : 'charge');
    foeAct(foe, game, []);
    assert.ok(game.hp < 12);
  }
});
