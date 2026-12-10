import { regionRng } from './rng.js';
import { live } from './enemies.js';
import { makeFoe } from './regiongen.js';
import { TUNING } from './tuning.js';

export function closestObjective(game, region) {
  switch (game.pass.quest.kind) {
    case 'relic': return game.relicFound;
    case 'curse': return game.shrineTurns >= 3;
    case 'beast': return !region.foes.some(foe => foe.kind === 'B' && live(foe));
  }
}

export function transformPass(game) {
  if (game.journal.length) return;
  for (let n = 1; n < game.pass.quest.region; n++) {
    const region = game.pass.regions[n - 1];
    const rng = regionRng(game.seed, n, 'return');
    const x0 = 26;
    const y0 = region.route[x0].y;
    const strip = () => region.tiles[y0].slice(x0 - 9, x0 + 10).join('');
    const before = strip();
    const write = (x, y, tile) => {
      region.tiles[y][x] = tile;
      region.changed[y][x] = true;
    };
    let change = ['Fresh snow', 'Rockslide', 'Pack returned'][Math.floor(rng() * 3)];
    if (region.biome === 'Glacier Tongue') change = 'Thaw';
    if (region.biome === 'Rope Gorge' && game.gear.has('rope')) change = 'Bridge down';
    for (let x = x0 - 8; x <= x0 + 8; x++) {
      for (let y = y0 - 2; y <= y0 + 2; y++) {
        if (!'. ,~%'.includes(region.tiles[y][x])) continue;
        if (change === 'Thaw' && region.tiles[y][x] === '~') write(x, y, ',');
        else if (change !== 'Thaw') write(x, y, change === 'Rockslide' ? '%' : '*');
      }
    }
    if (change === 'Rockslide') {
      for (let y = 1; y < region.h - 1; y++) {
        if ('. ,%*'.includes(region.tiles[y][x0])) write(x0, y, '#');
      }
      for (let x = x0 - 1; x <= x0 + 1; x++) write(x, y0 + 3, '.');
      for (let y = y0; y < y0 + 3; y++) {
        write(x0 - 1, y, '.');
        write(x0 + 1, y, '.');
      }
    }
    if (change === 'Bridge down') {
      const y = region.tiles.findIndex(row => row[27] === '=');
      write(27, y, ':');
      write(28, y, ':');
    }
    if (change === 'Pack returned') {
      const p = region.route[31];
      region.foes.push({ ...makeFoe('w', 100 + n, p.x, p.y), hp: TUNING.returnLeaderHp, leader: true });
    }
    region.change = { name: change, before, after: strip() };
    game.journal.push(`R${n}  ${change}`);
  }
}
