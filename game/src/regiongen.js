import { canEnter } from './gear.js';
import { TUNING } from './tuning.js';

export const CARDINAL = [[1, 0], [0, -1], [0, 1], [-1, 0]];
export const DIRECTIONS = [...CARDINAL, [1, -1], [1, 1], [-1, -1], [-1, 1]];
export const distance = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
export const samePoint = (a, b) => a.x === b.x && a.y === b.y;
export const tileAt = (region, p) => region.tiles[p.y]?.[p.x];

export function makeFoe(kind, id, x, y) {
  return { kind, id, x, y, hp: TUNING.foes[kind].hp, phase: 0, seen: false };
}

export function generateRegion(rng, biome, { number, gear, quest, shortcut }) {
  const w = 56, h = 24;
  const tiles = Array.from({ length: h }, () => Array(w).fill('#'));
  const changed = Array.from({ length: h }, () => Array(w).fill(false));
  const gorge = biome === 'Rope Gorge';
  const route = [];
  let y = 11 + Math.floor(rng() * 4);
  let wide = 3;
  for (let x = 0; x < w; x++) {
    const shelf = x > 5 && x < 50;
    if (!(gorge && x >= 20 && x <= 31) && rng() < 0.53) {
      y = Math.max(6, Math.min(17, y + (rng() < 0.5 ? -1 : 1)));
    }
    wide = Math.max(2, Math.min(6, wide + (rng() < 0.5 ? -1 : 1)));
    const upper = shelf ? wide + Math.floor(rng() * 3) : 1;
    const lower = shelf ? 3 + Math.floor(rng() * 4) : 1;
    for (let row = Math.max(1, y - upper); row <= Math.min(h - 2, y + lower); row++) {
      const roll = rng();
      tiles[row][x] = roll < 0.15 ? ',' : roll < 0.2 && shelf ? '%' : ' ';
    }
    tiles[y][x] = '.';
    route.push({ x, y });
    for (let row = 0; row < h; row++) {
      if (tiles[row][x] === '#' && rng() < 0.16) tiles[row][x] = '^';
    }
  }
  const entities = [];
  const entry = route[0], exit = route.at(-1);
  tiles[entry.y][0] = '<';
  tiles[exit.y][w - 1] = '>';
  if (gorge) {
    for (let row = 0; row < h; row++) {
      tiles[row][27] = ':';
      tiles[row][28] = ':';
    }
    const bridgeY = route[27].y + 2;
    tiles[bridgeY][27] = tiles[bridgeY][28] = '=';
  }
  if (biome === 'Glacier Tongue') {
    for (let row = 0; row < h; row++) {
      for (let x = 22; x < 33; x++) {
        if (canEnter(tiles[row][x], new Set())) tiles[row][x] = '~';
      }
    }
  }
  if (biome === 'Scree Fan') {
    for (let x = 17; x < 26; x++) tiles[route[x].y][x] = '%';
  }
  const mark = (x, tile) => {
    const p = { ...route[x] };
    tiles[p.y][p.x] = tile;
    return p;
  };
  const caches = gear.map((id, i) => ({ ...mark(7 + i * 4, '!'), type: 'gear', id }));
  entities.push(...caches);
  const clues = [];
  if (quest.clue.region === number) clues.push({ ...mark(19, '?'), type: 'clue' });
  if (quest.rumor.region === number) clues.push({ ...mark(16, '?'), type: 'rumor' });
  entities.push(...clues);

  const landmarkX = 36;
  if (quest.region === number) {
    Object.assign(quest.landmark, mark(landmarkX, quest.kind === 'curse' ? '_' : '+'));
    if (quest.kind === 'relic') entities.push({ ...quest.landmark, type: 'relic' });
  }
  const special = { 'Rope Gorge': 'w', 'Scree Fan': 'g', 'Echo Caves': 'm', 'Cairn Ridge': 'b' };
  const fauna = ['w', 'g', 'b'];
  const kind = special[biome] ?? fauna[Math.floor(rng() * fauna.length)];
  const foes = [];
  if (number > 1) {
    const x = gorge ? 26 : 23;
    foes.push(makeFoe(kind, number * 10, x, route[x].y));
    if (gorge) foes[0].ledge = true;
    if (kind === 'm') foes.push(makeFoe('m', number * 10 + 1, x + 1, route[x + 1].y));
    else if (!gorge && rng() < TUNING.secondFoeChance) {
      foes.push(makeFoe(fauna[Math.floor(rng() * fauna.length)], number * 10 + 1, 43, route[43].y));
    }
  }
  if (quest.region === number && quest.kind === 'beast') {
    foes.push(makeFoe('B', number * 10 + 2, landmarkX, quest.landmark.y));
    if (quest.weakness === 'gorge') {
      tiles[quest.landmark.y][landmarkX + 1] = ':';
      tiles[quest.landmark.y + 1][landmarkX + 1] = ':';
    }
  }
  if (number % TUNING.rationSpacing === 1) entities.push({ ...route[49], type: 'ration' });
  else if (number % TUNING.pitonSpacing === 0) entities.push({ ...route[49], type: 'piton' });
  const shortcutPoint = [shortcut.from, shortcut.to].includes(number)
    ? mark(number === shortcut.from ? 45 : 5, '+') : null;
  return {
    w, h, tiles, changed, route, biome, entry, exit, entities, foes, caches,
    dark: biome === 'Echo Caves', cold: ['Frost Saddle', 'Summit Hollow'].includes(biome),
    shortcutPoint
  };
}
