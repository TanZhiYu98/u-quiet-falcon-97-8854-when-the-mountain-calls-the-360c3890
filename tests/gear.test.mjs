import test from 'node:test';
import assert from 'node:assert/strict';
import { PALETTE, TILE } from '../game/src/glyphs.js';
import { canEnter, slides, gearVerbs } from '../game/src/gear.js';

test('gear changes traversal and available actions', () => {
  assert.equal(canEnter(':', new Set()), false);
  assert.equal(canEnter(':', new Set(['rope'])), true);
  assert.equal(canEnter('~', new Set()), true);
  assert.equal(slides('~', new Set()), true);
  assert.equal(slides('~', new Set(['crampons'])), false);
  assert.deepEqual(gearVerbs(new Set(['rope', 'axe', 'lantern'])).sort(), ['H', 'L', 'N']);
});

test('glyphs are printable ASCII and text has sufficient contrast', () => {
  for (const glyph of Object.values(TILE)) assert.match(glyph, /^[ -~]$/);
  const luminance = color => color.slice(1).match(/../g).reduce((sum, hex, i) => {
    const channel = parseInt(hex, 16) / 255;
    return sum + [0.2126, 0.7152, 0.0722][i] *
      (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  }, 0);
  for (const key of ['ink', 'ice', 'meadow', 'danger', 'quest', 'change']) {
    assert.ok((luminance(PALETTE.snow) + 0.05) / (luminance(PALETTE[key]) + 0.05) >= 4.5, key);
  }
});
