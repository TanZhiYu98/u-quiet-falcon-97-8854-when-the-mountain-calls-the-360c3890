import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { keyToCommand } from '../game/src/input.js';

test('browser code is offline and all module and page references resolve', () => {
  const root = new URL('../game/', import.meta.url);
  for (const file of readdirSync(root, { recursive: true }).filter(name => /\.(html|js)$/.test(name))) {
    const url = new URL(file, root);
    const source = readFileSync(url, 'utf8');
    assert.doesNotMatch(source, /https?:|\/\/|\beval\s*\(|new Function|@import\s+url|serviceWorker|document\.cookie/, file);
    for (const [, reference] of source.matchAll(/(?:from\s+|src=)['"]([^'"]+)['"]/g)) {
      assert.ok(reference.startsWith('./') && existsSync(new URL(reference, url)), reference);
    }
  }
});

test('key repeats are filtered and lowercase vi keys coexist with combat', () => {
  assert.deepEqual(keyToCommand({ key: 'ArrowRight' }), [1, 0]);
  assert.deepEqual(keyToCommand({ key: 'h' }), [-1, 0]);
  assert.equal(keyToCommand({ key: 'H' }), 'H');
  assert.equal(keyToCommand({ key: 'ArrowRight', repeat: true }), null);
  assert.equal(keyToCommand({ key: 'ArrowRight' }, true), null);
  assert.equal(keyToCommand({ key: 'n' }, true), 'New');
});
