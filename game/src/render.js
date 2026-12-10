import { FONT, PALETTE as C } from './glyphs.js';
import { currentRegion, intentOf, live, sight } from './enemies.js';
import { distance } from './regiongen.js';

export function fill(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

export function type(ctx, value, x, y, size = 18, color = C.ink, bold = false) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
  ctx.fillText(value, x, y);
}

const terrainInk = {
  '.': C.ink, ',': C.meadow, '~': C.ice, ':': C.ice, '=': C.quest,
  '%': C.meadow, '+': C.quest, '?': C.quest, '_': C.quest, '<': C.ink,
  '>': C.ink, '*': C.change, '#': C.rule, '^': C.ink
};
const itemGlyphs = { gear: '!', ration: 'r', piton: 'p', relic: '0' };

export function drawMap(ctx, game) {
  const region = currentRegion(game);
  const x0 = 16, y0 = 66;
  const cw = 15, ch = 25;
  fill(ctx, C.shade, x0, y0, 840, 600);
  for (let y = 0; y < region.h; y++) {
    for (let x = 0; x < region.w; x++) {
      const tile = region.tiles[y][x];
      const px = x0 + x * cw, py = y0 + y * ch;
      const changed = region.changed[y][x];
      if (region.dark && distance({ x, y }, game.pos) > sight(game)) {
        if ((x + y) % 4 === 0) type(ctx, '.', px + 1, py + 19, 17, C.rule);
        continue;
      }
      fill(ctx, changed ? '#E7DEF0' : '#^'.includes(tile) ? C.shade : tile === ':' ? '#D6E4ED' : C.paper,
        px, py, cw, ch);
      if (tile === '#' && (x + y * 3) % 5 > 2) continue;
      const marker = '<>=?+_'.includes(tile);
      if (marker) fill(ctx, C.halo, px, py, cw, ch);
      type(ctx, tile, px + 1, py + 20, 22, changed ? C.change : terrainInk[tile], marker);
    }
  }
  const visible = p => !region.dark || distance(p, game.pos) <= sight(game);
  for (const item of region.entities) {
    if (!visible(item) || !itemGlyphs[item.type]) continue;
    const x = x0 + item.x * cw, y = y0 + item.y * ch;
    if (item.type === 'gear' || item.type === 'relic') fill(ctx, C.halo, x, y, cw, ch);
    type(ctx, itemGlyphs[item.type], x + 1, y + 20, 22, C.quest, true);
  }
  for (const foe of region.foes) {
    if (!live(foe) || !visible(foe)) continue;
    const x = x0 + foe.x * cw, y = y0 + foe.y * ch;
    const intent = intentOf(foe, game);
    fill(ctx, '#F1D8C7', x, y, cw, ch);
    type(ctx, foe.leader ? 'W' : foe.kind, x + 1, y + 20, 22, C.danger, true);
    if (foe.seen && foe.y > 0) {
      const marker = { lunge: '!', charge: '!', horns: '^', circle: 'o', grab: '?', flee: '<', feed: '.' };
      type(ctx, marker[intent.kind] ?? '.', x + 1, y - 4, 21, C.danger, true);
    }
  }
  const x = x0 + game.pos.x * cw, y = y0 + game.pos.y * ch;
  fill(ctx, C.halo, x - 1, y - 1, cw + 2, ch + 2);
  ctx.strokeStyle = C.quest;
  ctx.strokeRect(x - 1.5, y - 1.5, cw + 3, ch + 3);
  type(ctx, '@', x, y + 21, 24, C.ink, true);
}
