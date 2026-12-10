import { currentRegion, intentOf, live, shifted } from './enemies.js';
import { listActions, nearestFoe } from './encounter.js';
import { canEnter } from './gear.js';
import { DIRECTIONS, distance, samePoint } from './regiongen.js';
import { TUNING } from './tuning.js';

const distanceFields = new WeakMap();

function fieldTo(region, target, gear) {
  const { w, h } = region;
  const targetIndex = target.y * w + target.x;
  const key = targetIndex * 2 + Number(gear.has('rope'));
  let cached = distanceFields.get(region);
  if (!cached || cached.change !== region.change) {
    cached = { change: region.change, fields: new Map() };
    distanceFields.set(region, cached);
  }
  if (cached.fields.has(key)) return cached.fields.get(key);
  const steps = new Int16Array(w * h).fill(-1);
  const queue = [targetIndex];
  steps[targetIndex] = 0;
  for (let i = 0; i < queue.length; i++) {
    const index = queue[i];
    const x = index % w, y = (index / w) | 0;
    for (const [dx, dy] of DIRECTIONS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
      const next = ny * w + nx;
      if (steps[next] >= 0 || !canEnter(region.tiles[ny][nx], gear)) continue;
      steps[next] = steps[index] + 1;
      queue.push(next);
    }
  }
  cached.fields.set(key, steps);
  return steps;
}

export function toward(game, target, avoid = () => false) {
  const region = currentRegion(game);
  const steps = fieldTo(region, target, game.gear);
  let best = Infinity;
  let move = '.';
  for (const dir of DIRECTIONS) {
    const p = shifted(game.pos, dir);
    if (p.x < 0 || p.x >= region.w || p.y < 0 || p.y >= region.h || avoid(p)) continue;
    if (region.foes.some(foe => live(foe) && samePoint(p, foe))) continue;
    if ((samePoint(p, region.entry) || samePoint(p, region.exit)) && !samePoint(p, target)) continue;
    const value = steps[p.y * region.w + p.x];
    if (value < 0) continue;
    const score = value + Math.abs(p.y - target.y) / 100;
    if (score < best) {
      best = score;
      move = dir;
    }
  }
  return move;
}

export function resourceCost({ hp, sta, rations, pitons, oil }) {
  return hp + 3 * rations + 1.5 * pitons + oil + 0.5 * sta;
}

function turnRoll(game) {
  let n = game.seed ^ Math.imul(game.turn + 1, 0x9E3779B9);
  n = Math.imul(n ^ n >>> 16, 0x21F0AAAD);
  return ((n ^ n >>> 15) >>> 0) / 4294967296;
}

function destination(game, useShortcut) {
  const region = currentRegion(game);
  const quest = game.pass.quest;
  const { from, to, gear } = game.pass.shortcut;
  if (game.questDone) {
    return useShortcut && game.region === to && game.region > from && game.gear.has(gear) ? region.shortcutPoint : region.entry;
  }
  return region.entities.find(entity => entity.type === 'gear' || entity.type === 'clue') ??
    (game.region === quest.region ? quest.landmark : region.entities.find(entity =>
      entity.type === 'ration' || entity.type === 'piton')) ?? region.exit;
}

export function choosePlay(game, useShortcut = true) {
  if (game.over) return '.';
  const target = destination(game, useShortcut);
  const foe = nearestFoe(game);
  const gap = foe ? distance(foe, game.pos) : Infinity;
  const intent = foe ? intentOf(foe, game) : null;
  if (game.inv.rations && game.hp <= TUNING.pilotHealAt && (gap > 1 || !intent.dmg)) return 'E';
  const options = gap <= 5 ? listActions(game) : [];
  const adjacentStrike = options.some(action => action.key === 'F');
  if (adjacentStrike && turnRoll(game) < TUNING.rushChance) return 'F';

  const ranked = options.filter(action => {
    if (action.outcome === 'kill' || action.outcome === 'flee' && action.key === 'B') return true;
    if (action.key === 'T') return foe.hp <= 2 || foe.kind === 'B';
    if (action.key === 'L') return 'wmB'.includes(foe.kind) && !foe.fear && gap <= 2;
    if (action.key === 'B') return !foe.eat && gap === 1;
    return action.key === 'F';
  }).sort((a, b) => resourceCost(a.cost) - resourceCost(b.cost));
  if (ranked[0] && !(foe.eat && ranked[0].outcome !== 'kill' && Array.isArray(toward(game, target)))) {
    return ranked[0].key;
  }
  if (samePoint(game.pos, target)) return game.questDone && target === currentRegion(game).shortcutPoint ? 'Enter' : '.';
  if (intent?.kind === 'charge' && foe.line) {
    const [dx, dy] = foe.line;
    const dodge = toward(game, target, p => (p.x - foe.x) * dy === (p.y - foe.y) * dx);
    if (Array.isArray(dodge)) return dodge;
  }
  return toward(game, target);
}
