import { parseSeed, fnv1a32 } from './rng.js';
import { generatePass } from './passgen.js';
import { canEnter, GEAR, slides } from './gear.js';
import { closestObjective, transformPass } from './changes.js';
import { distance, samePoint, tileAt } from './regiongen.js';
import { currentRegion, foeAct, hurt, live, shifted } from './enemies.js';
import { nearestFoe, resolveAction } from './encounter.js';
import { TUNING } from './tuning.js';

export function createGame(seedLabel) {
  const { label, seed } = parseSeed(seedLabel);
  const pass = generatePass(seed);
  const maxHp = TUNING.player.hp - (pass.quest.kind === 'curse' ? 3 : 0);
  return {
    label, seed, pass, region: 1, pos: { ...pass.regions[0].entry },
    hp: maxHp, maxHp, sta: TUNING.player.sta,
    inv: { rations: TUNING.player.rations, pitons: TUNING.player.pitons, oil: 0 },
    gear: new Set(), visited: new Set([1]), turn: 0, log: ['Follow the trail east to >.'],
    journal: [], questDone: false, shrineTurns: 0, ropeBusy: 0,
    tally: {}, encounters: new Set(), over: null
  };
}

function enterRegion(game, index, endpoint, events) {
  game.region = index;
  const region = currentRegion(game);
  game.pos = { ...region[endpoint] };
  game.visited.add(index);
  for (const foe of region.foes) {
    foe.seen = false;
    foe.phase = 0;
  }
  events.push(`R${index} / ${region.biome}`);
  if (region.change) events.push('The pass has changed behind you.');
}

function finish(game, kind, cause) {
  game.over = {
    kind, cause, region: game.region, turn: game.turn,
    stats: { ...game.tally }
  };
}

function collect(game, region, events) {
  const index = region.entities.findIndex(entity => samePoint(entity, game.pos));
  if (index < 0) return;
  const entity = region.entities[index];
  region.entities.splice(index, 1);
  switch (entity.type) {
    case 'gear':
      game.gear.add(entity.id);
      if (entity.id === 'lantern') game.inv.oil = 3;
      events.push(`${GEAR[entity.id].name} found. ${GEAR[entity.id].use}.`);
      break;
    case 'ration': game.inv.rations++; events.push('Packed one ration.'); break;
    case 'piton': game.inv.pitons++; events.push('Packed one piton.'); break;
    case 'clue':
      game.clueRead = true;
      events.push(game.pass.quest.clue.text);
      break;
    case 'rumor': game.rumorRead = true; events.push(game.pass.quest.rumor.text); break;
    case 'relic': game.relicFound = true; break;
  }
}

function slidePlayer(game, region, vector, events) {
  while (slides(tileAt(region, game.pos), game.gear)) {
    const next = shifted(game.pos, vector);
    if (!canEnter(tileAt(region, next), game.gear) ||
      region.foes.some(foe => live(foe) && samePoint(next, foe))) {
      hurt(game, 2, 'slid into rock on the glacier');
      events.push('Ice slide ends in a collision. −2 HP.');
      break;
    }
    Object.assign(game.pos, next);
  }
}

function move(game, vector, events) {
  const region = currentRegion(game);
  const next = shifted(game.pos, vector);
  if (!canEnter(tileAt(region, next), game.gear) ||
    region.foes.some(foe => live(foe) && samePoint(next, foe))) return false;
  game.pos = next;
  if (slides(tileAt(region, next), game.gear)) {
    events.push('Your boots slip on the ice.');
    slidePlayer(game, region, vector, events);
  }
  return true;
}

function transition(game, events) {
  const region = currentRegion(game);
  if (samePoint(game.pos, region.exit) && game.region < 9) {
    enterRegion(game, game.region + 1, 'entry', events);
    return true;
  }
  if (!samePoint(game.pos, region.entry)) return false;
  if (game.region > 1) {
    enterRegion(game, game.region - 1, 'exit', events);
    return true;
  }
  if (game.questDone) finish(game, 'victory', 'The objective is complete and the trailhead is reached.');
  return false;
}

function updateQuest(game, events) {
  if (game.questDone || game.region !== game.pass.quest.region) return;
  const quest = game.pass.quest;
  const region = currentRegion(game);
  if (quest.kind === 'curse') {
    game.shrineTurns = samePoint(game.pos, quest.landmark) ? game.shrineTurns + 1 : 0;
    if (game.shrineTurns && game.shrineTurns < 3) events.push(`Hold the shrine · ${game.shrineTurns}/3`);
  }
  if (!closestObjective(game, region)) return;
  game.questDone = true;
  game.maxHp = TUNING.player.hp;
  game.hp = Math.min(game.maxHp, game.hp + 4);
  transformPass(game);
  events.push('Objective complete. Head back to the trailhead.');
}

export function step(game, cmd) {
  if (cmd === 'R' || cmd === 'New') {
    const label = cmd === 'R' ? game.label : String(fnv1a32(`${game.seed}:${game.turn}:next`));
    for (const key of Object.keys(game)) delete game[key];
    Object.assign(game, createGame(label));
    return game.log;
  }
  if (game.over) return [];
  const events = [];
  const regionBefore = currentRegion(game);
  const liveBefore = regionBefore.foes.filter(live).map(foe => foe.id);
  let moved = false;
  let switched = false;
  if (Array.isArray(cmd)) {
    if (!move(game, cmd, events)) return [];
    moved = true;
  } else if (cmd === 'E' && game.inv.rations > 0 && game.hp < game.maxHp) {
    game.inv.rations--;
    const healed = Math.min(TUNING.eatHeal, game.maxHp - game.hp);
    game.hp += healed;
    events.push(`Ate a ration. +${healed} HP.`);
  } else if (cmd === 'Enter') {
    const { from, to, gear } = game.pass.shortcut;
    if (game.region !== to || !game.questDone || !game.gear.has(gear) ||
      !regionBefore.shortcutPoint || !samePoint(game.pos, regionBefore.shortcutPoint)) return [];
    enterRegion(game, from, 'shortcutPoint', events);
    switched = true;
  } else if (cmd !== '.') {
    const target = nearestFoe(game);
    const result = resolveAction(game, cmd ?? '');
    if (result.game === game) return [];
    Object.assign(game, result.game);
    if (target) game.encounters.add(target.id);
    events.push(...result.events);
  }
  game.turn++;
  if (cmd !== 'S') game.sta = Math.min(TUNING.player.sta, game.sta + 1);
  if (game.ropeBusy) game.ropeBusy--;
  if (game.hp > 0 && moved) {
    collect(game, regionBefore, events);
    switched = transition(game, events);
  }
  const region = currentRegion(game);
  if (!game.over && (Array.isArray(cmd) || ['E', '.', 'Enter'].includes(cmd))) {
    for (const foe of region.foes) {
      foeAct(foe, game, events);
      if (foe.seen && distance(foe, game.pos) <= 5) game.encounters.add(foe.id);
    }
  }
  if (game.slid) {
    slidePlayer(game, region, game.slid, events);
    delete game.slid;
  }
  if (!switched) {
    const settled = liveBefore.filter(id => region.foes.some(foe => foe.id === id && !live(foe))).length;
    if (settled) {
      const method = Array.isArray(cmd) ? 'Step' : cmd;
      game.tally[method] = (game.tally[method] ?? 0) + settled;
    }
  }
  if (region.cold && !game.gear.has('cloak') && game.turn % TUNING.coldEvery === 0 && !game.over) {
    hurt(game, 1, 'succumbed to the cold');
    events.push('Bitter cold. −1 HP.');
  }
  if (game.hp <= 0) finish(game, 'death', game.cause);
  else if (!game.over) updateQuest(game, events);
  if (events.length) game.log = [...game.log, ...events].slice(-6);
  return events;
}

export function hashGame(game) {
  return fnv1a32(JSON.stringify(game, (_, value) => value instanceof Set ? [...value] : value)).toString(16);
}
