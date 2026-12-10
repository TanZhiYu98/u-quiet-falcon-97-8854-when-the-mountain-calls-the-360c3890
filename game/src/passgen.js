import { regionRng } from './rng.js';
import { generateRegion } from './regiongen.js';
import { chooseQuest } from './quest.js';

export const GATES = {
  'Rope Gorge': 'rope', 'Glacier Tongue': 'crampons',
  'Echo Caves': 'lantern', 'Frost Saddle': 'cloak'
};

export function generatePass(seed) {
  const rng = regionRng(seed, 0);
  const middle = ['Pine Switchbacks', 'Scree Fan', 'Rope Gorge', 'Glacier Tongue',
    'Echo Caves', 'Cairn Ridge', 'Frost Saddle'];
  for (let i = middle.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [middle[i], middle[j]] = [middle[j], middle[i]];
  }
  const biomes = ['Trailhead', ...middle, 'Summit Hollow'];
  const gearAt = { axe: 2 + Math.floor(rng() * 2) };
  for (const [biome, gear] of Object.entries(GATES)) {
    gearAt[gear] = biomes.indexOf(biome);
  }
  const from = 2 + Math.floor(rng() * 5);
  const shortcut = { from, to: from + 2, gear: 'rope' };
  const quest = chooseQuest(seed, rng);
  const regions = biomes.map((biome, i) => generateRegion(regionRng(seed, i + 1), biome, {
    number: i + 1, gear: Object.keys(gearAt).filter(id => gearAt[id] === i + 1), quest, shortcut
  }));
  return { seed, biomes, regions, shortcut, quest, gearAt };
}
