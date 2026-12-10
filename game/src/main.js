import { createGame, step } from './world.js';
import { keyToCommand } from './input.js';
import { drawBanner, drawEnd, drawHeader, drawPanel } from './hud.js';
import { drawMap, fill } from './render.js';
import { PALETTE } from './glyphs.js';
import { currentRegion, foeName, intentOf } from './enemies.js';
import { listActions, nearestFoe } from './encounter.js';
import { stageShot, SHOT_SEED } from './shots.js';

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const status = document.querySelector('[role=status]');
const query = new URLSearchParams(location.search);
let shot = query.get('shot') ?? '';
const staged = shot ? stageShot(shot, query.get('seed') ?? SHOT_SEED) : null;
const game = staged?.game ?? createGame(query.get('seed'));
let banner = staged?.banner ?? '';

function describe() {
  const region = currentRegion(game);
  const foe = nearestFoe(game);
  return {
    seed: game.label, region: game.region, coordinates: game.pos, biome: region.biome,
    turn: game.turn, hp: game.hp, stamina: game.sta, inventory: game.inv,
    gear: [...game.gear], quest: game.pass.quest.kind, questDone: game.questDone,
    foe: foe ? { name: foeName(foe), ...intentOf(foe, game) } : null,
    actions: listActions(game), log: game.log, outcome: game.over, banner
  };
}

function paint() {
  fill(ctx, PALETTE.snow, 0, 0, 1280, 720);
  drawHeader(ctx, game);
  if (game.over) drawEnd(ctx, game);
  else {
    drawMap(ctx, game);
    drawPanel(ctx, game, shot);
    drawBanner(ctx, banner || game.log.at(-1), Boolean(banner));
  }
  const foe = nearestFoe(game);
  const encounter = foe ? ` ${foeName(foe)}. Next ${intentOf(foe, game).kind}.` : '';
  status.textContent = game.over
    ? `${game.over.kind}. ${game.over.cause}. R restarts, N changes seed.`
    : `Region ${game.region}, ${currentRegion(game).biome}. Turn ${game.turn}. ${game.hp} HP.${encounter} ${game.log.at(-1)}`;
}

window.addEventListener('keydown', event => {
  const command = keyToCommand(event, Boolean(game.over));
  if (!command) return;
  event.preventDefault();
  const region = game.region;
  const turn = game.turn;
  step(game, command);
  if (turn !== game.turn || command === 'R' || command === 'New') {
    shot = '';
    banner = region !== game.region && currentRegion(game).change && game.questDone
      ? 'The pass has changed behind you' : '';
    paint();
  }
});

window.render_game_to_text = () => JSON.stringify(describe());
window.advanceTime = () => paint();
paint();
