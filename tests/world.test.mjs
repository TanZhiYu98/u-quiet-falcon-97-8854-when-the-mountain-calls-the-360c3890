import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, hashGame, step } from '../game/src/world.js';

test('cold can end a run and ended runs accept only restart commands', () => {
  const game = createGame('snow');
  game.region = 9;
  const home = game.pass.regions[8];
  game.pos = { ...home.entry };
  game.turn = 5;
  game.hp = 2;
  step(game, '.');
  assert.equal(game.hp, 1);
  game.gear.add('cloak');
  for (let i = 0; i < 6; i++) step(game, '.');
  assert.equal(game.hp, 1);
  game.gear.delete('cloak');
  for (let i = 0; i < 6; i++) step(game, '.');
  assert.equal(game.over.kind, 'death');
  const hash = hashGame(game);
  assert.deepEqual(step(game, [1, 0]), []);
  assert.equal(hashGame(game), hash);
  step(game, 'R');
  assert.equal(game.label, 'snow');
  assert.equal(game.turn, 0);
  step(game, 'New');
  assert.notEqual(game.label, 'snow');
});

test('the final exit requires the objective and a step to the west marker', () => {
  const game = createGame(19);
  step(game, [1, 0]);
  step(game, [-1, 0]);
  assert.equal(game.over, null);
  game.questDone = true;
  step(game, '.');
  assert.equal(game.over, null);
  step(game, [1, 0]);
  step(game, [-1, 0]);
  assert.equal(game.over.kind, 'victory');
});

test('500 keyboard turns reproduce the same state', () => {
  const run = () => {
    const game = createGame(4417);
    for (let i = 0; i < 500; i++) step(game, i % 4 === 0 ? '.' : [i % 2 ? 1 : -1, 0]);
    return hashGame(game);
  };
  assert.equal(run(), run());
});
