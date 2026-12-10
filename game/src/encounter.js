import { currentRegion, direction, displace, foeAct, live, shifted, sight, terrainAfterTurn } from './enemies.js';
import { DIRECTIONS, distance, tileAt } from './regiongen.js';
import { TUNING } from './tuning.js';

const VERBS = { F: 'Strike', S: 'Shove', T: 'Throw', B: 'Bait', L: 'Flash', H: 'Hook', N: 'Snare' };
const rockNear = game => tileAt(currentRegion(game), game.pos) === '%' ||
  DIRECTIONS.some(dir => tileAt(currentRegion(game), shifted(game.pos, dir)) === '%');

export function nearestFoe(game) {
  const range = Math.min(5, sight(game));
  let best;
  for (const foe of currentRegion(game).foes) {
    const gap = distance(foe, game.pos);
    if (live(foe) && gap <= range && (!best || gap < distance(best, game.pos))) best = foe;
  }
  return best;
}

function available(game, foe) {
  if (!foe || game.over) return [];
  const gap = distance(game.pos, foe);
  const keys = [];
  if (gap === 1) {
    keys.push('F');
    if (game.sta >= TUNING.shoveSta) keys.push('S');
  }
  if (game.inv.pitons || rockNear(game)) keys.push('T');
  if (game.inv.rations && 'wgb'.includes(foe.kind)) keys.push('B');
  if (game.gear.has('lantern') && game.inv.oil) keys.push('L');
  if (game.gear.has('axe') && gap > 1 && gap <= 2) keys.push('H');
  if (game.gear.has('rope') && !game.ropeBusy && gap <= 2) keys.push('N');
  return keys;
}

function apply(game, foe, key) {
  const { inv, gear } = game;
  const before = foe.hp;
  let outcome = 'damage';
  let text;
  switch (key) {
    case 'F':
      foe.hp -= TUNING.strike + Number(gear.has('axe')) * TUNING.axeBonus;
      break;
    case 'S':
      game.sta -= TUNING.shoveSta;
      outcome = displace(game, foe, direction(game.pos, foe));
      text = { fall: 'Over the edge', stun: 'Pinned against rock', slide: 'Slides on ice', push: 'Pushed one tile' }[outcome];
      break;
    case 'T':
      if (inv.pitons) {
        inv.pitons--;
        foe.hp -= 2;
      } else foe.hp--;
      break;
    case 'B':
      inv.rations--;
      outcome = foe.kind === 'b' ? 'flee' : 'pacify';
      if (foe.kind === 'b') foe.gone = true;
      else foe.eat = TUNING.baitTurns;
      text = foe.gone ? 'Bandit leaves' : `Feeds for ${TUNING.baitTurns} turns`;
      break;
    case 'L':
      inv.oil--;
      outcome = 'flee';
      for (const other of currentRegion(game).foes) {
        if (!live(other) || distance(other, game.pos) > 5) continue;
        if (other.kind === 'B' && game.pass.quest.weakness === 'light') other.gone = true;
        if ('wm'.includes(other.kind)) other.fear = TUNING.flashTurns;
      }
      text = foe.gone ? 'Beast driven out' : foe.fear ? `Flees for ${TUNING.flashTurns} turns` : 'Lights the passage';
      break;
    case 'H':
      outcome = displace(game, foe, direction(foe, game.pos));
      text = outcome === 'fall' ? 'Pulled into the gap' : outcome === 'stun' ? 'Foe staggered' : 'Pulled toward you';
      break;
    case 'N':
      foe.root = 2;
      game.ropeBusy = 6;
      outcome = 'stun';
      text = 'Rooted for two turns';
  }
  if (foe.kind === 'B' && foe.hp <= 7 && foe.hp > 0) {
    foe.gone = true;
    outcome = 'flee';
    text = 'Beast driven out';
  }
  if (foe.hp <= 0) {
    foe.hp = 0;
    outcome = 'kill';
  }
  return { outcome, text: text ?? `Foe ${before} to ${foe.hp} HP` };
}

export function simulate(game, action) {
  const foe = nearestFoe(game);
  const key = typeof action === 'string' ? action : action.key;
  if (!available(game, foe).includes(key)) return { game, events: [] };
  const regions = game.pass.regions.slice();
  const oldRegion = currentRegion(game);
  const region = { ...oldRegion, foes: oldRegion.foes.map(enemy => ({ ...enemy })) };
  regions[game.region - 1] = region;
  const next = {
    ...game, pos: { ...game.pos }, inv: { ...game.inv }, pass: { ...game.pass, regions }
  };
  const result = apply(next, region.foes.find(enemy => enemy.id === foe.id), key);
  const events = [`${VERBS[key]}. ${result.text}.`];
  for (const enemy of region.foes) foeAct(enemy, next, events);
  terrainAfterTurn(next, game.turn + 1, events);
  return { game: next, events, ...result };
}

export const resolveAction = simulate;

export function listActions(game) {
  const foe = nearestFoe(game);
  return available(game, foe).map(key => {
    const result = simulate(game, key);
    const next = result.game;
    return {
      key, verb: key === 'T' ? (game.inv.pitons ? 'Piton' : 'Rock') : VERBS[key],
      foeId: foe.id, text: result.text, outcome: result.outcome,
      cost: {
        hp: game.hp - next.hp, sta: game.sta - next.sta,
        rations: game.inv.rations - next.inv.rations, pitons: game.inv.pitons - next.inv.pitons,
        oil: game.inv.oil - next.inv.oil
      }
    };
  });
}
