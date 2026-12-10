import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, parseSeed, regionRng } from '../game/src/rng.js';

test('seed labels survive parsing and produce stable unsigned hashes', () => {
  assert.equal(parseSeed(null).label, '4417');
  for (const label of ['abc', '-1', '99999999999']) {
    const parsed = parseSeed(label);
    assert.equal(parsed.label, label);
    assert.equal(parsed.seed >>> 0, parsed.seed);
    assert.deepEqual(parsed, parseSeed(label));
  }
});

test('fixed generator sequence and independent region streams', () => {
  const next = mulberry32(1);
  assert.deepEqual(Array.from({ length: 5 }, next), [
    0.6270739405881613, 0.002735721180215478, 0.5274470399599522,
    0.9810509674716741, 0.9683778982143849,
  ]);
  assert.notEqual(regionRng(8, 3)(), regionRng(8, 4)());
});
