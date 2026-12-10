import { createGame, step } from './world.js';
import { choosePlay, toward } from './autopilot.js';
import { currentRegion, intentOf, live } from './enemies.js';
import { listActions, nearestFoe } from './encounter.js';
import { distance, samePoint } from './regiongen.js';

export const SHOT_SEED = '35';
const fallbackSeeds = ['4417', '1203', '77', '9001'];
const messages = {
  cover: 'A rime wolf blocks the gorge — five ways through',
  gate: 'Crampons found — the glacier can be crossed',
  return: 'The pass has changed behind you',
  end: ''
};

function ready(name, game) {
  const region = currentRegion(game);
  if (name === 'end') return game.over?.kind === 'death';
  if (game.over) return false;
  if (name === 'return') {
    const glacier = game.pass.biomes.indexOf('Glacier Tongue') + 1;
    const visibleChange = glacier < game.pass.quest.region ? game.region === glacier : !region.dark;
    return game.questDone && visibleChange && region.change && game.pos.x >= 27 && game.pos.x <= 33 &&
      region.change.before !== region.change.after;
  }
  if (name === 'gate') {
    return game.clueRead && game.gear.has('crampons') && region.biome === 'Glacier Tongue' &&
      game.pos.x >= 19 && game.pos.x <= 21 && !game.questDone;
  }
  const foe = nearestFoe(game);
  if (!game.clueRead || region.biome !== 'Rope Gorge' || foe?.kind !== 'w' ||
      distance(game.pos, foe) !== 1 || intentOf(foe, game).kind !== 'lunge') return false;
  const actions = listActions(game);
  return ['F', 'S', 'T', 'B'].every(key => actions.some(action => action.key === key)) &&
    actions.some(action => action.key === 'S' && action.outcome === 'kill');
}

function stagingMove(name, game) {
  const region = currentRegion(game);
  if (name === 'cover' && region.biome === 'Rope Gorge' && region.foes.some(foe => live(foe) && foe.ledge)) {
    const wolf = region.foes.find(foe => live(foe) && foe.ledge);
    const ledge = { x: wolf.x - 1, y: wolf.y };
    const cache = region.entities.find(item => item.type === 'gear' && item.x < ledge.x);
    const target = cache ?? ledge;
    if (samePoint(game.pos, target)) return '.';
    return toward(game, target);
  }
  if (name === 'end' && game.questDone) {
    const foe = nearestFoe(game);
    if (foe && distance(foe, game.pos) === 1 && !foe.eat && !foe.fear && !(foe.kind === 'b' && game.inv.rations)) return '.';
  }
  return choosePlay(game, name !== 'return');
}

export function stageShot(name, seed = SHOT_SEED) {
  if (!Object.hasOwn(messages, name)) throw new Error(`Unknown frame ${name}`);
  for (const label of new Set([String(seed), ...fallbackSeeds])) {
    const game = createGame(label);
    for (let i = 0; i < 1000; i++) {
      if (ready(name, game)) return { game, banner: messages[name] };
      if (game.over) break;
      step(game, stagingMove(name, game));
    }
  }
  throw new Error(`Could not reach ${name} from ${seed} or the fallback seeds`);
}
