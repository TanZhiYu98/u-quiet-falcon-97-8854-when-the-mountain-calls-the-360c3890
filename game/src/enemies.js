import { DIRECTIONS, distance, samePoint, tileAt } from './regiongen.js';
import { TUNING } from './tuning.js';
import { canEnter, slides } from './gear.js';

const names = { w: 'Rime wolf', g: 'Scree goat', b: 'Hollow bandit', m: 'Cave moth', B: 'Hollow beast' };
export const FOES = Object.fromEntries(Object.entries(names).map(([kind, name]) => [
  kind, { name, ...TUNING.foes[kind] }
]));
export const foeName = foe => foe.leader ? `${FOES[foe.kind].name} leader` : FOES[foe.kind].name;
export const currentRegion = game => game.pass.regions[game.region - 1];
export const live = foe => foe.hp > 0 && !foe.gone;
export const sight = game => currentRegion(game).dark ? (game.gear.has('lantern') ? 8 : 1) : 8;

export function direction(from, to) {
  return [Math.sign(to.x - from.x), Math.sign(to.y - from.y)];
}

export function shifted(p, [dx, dy]) {
  return { x: p.x + dx, y: p.y + dy };
}

export function intentOf(foe, game) {
  const { kind, phase } = foe;
  if (foe.stun) return { kind: 'stun', dmg: 0 };
  if (foe.eat) return { kind: 'feed', dmg: 0 };
  if (foe.fear) return { kind: 'flee', dmg: 0 };
  if (!foe.seen) return { kind: 'notice', dmg: 0 };
  const dmg = FOES[kind].hit + Number(Boolean(foe.leader));
  if (kind === 'g') return phase ? { kind: 'charge', dmg } : { kind: 'horns', dmg: 0 };
  if (kind === 'w' || kind === 'B') {
    return phase ? { kind: 'lunge', dmg } : { kind: 'circle', dmg: 0 };
  }
  if (kind === 'b' && !foe.stolen && game.inv.rations) return { kind: 'grab', dmg: 0 };
  return { kind: 'hit', dmg };
}

export function hurt(game, amount, cause) {
  game.hp = Math.max(0, game.hp - amount);
  game.cause = cause;
}

export function slidePlayer(game, region, vector, events) {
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

export function terrainAfterTurn(game, turn, events) {
  const region = currentRegion(game);
  if (game.slid && game.hp > 0) slidePlayer(game, region, game.slid, events);
  delete game.slid;
  if (game.hp > 0 && region.cold && !game.gear.has('cloak') && turn % TUNING.coldEvery === 0) {
    hurt(game, 1, 'succumbed to the cold');
    events.push('Bitter cold. −1 HP.');
  }
}

function openForFoe(region, foe, p) {
  const tile = tileAt(region, p);
  return Boolean(tile) && !'#^<>'.includes(tile) &&
    !region.foes.some(other => other !== foe && live(other) && samePoint(other, p));
}

export function displace(game, foe, vector) {
  const region = currentRegion(game);
  let next = shifted(foe, vector);
  if (!openForFoe(region, foe, next) || samePoint(game.pos, next)) {
    foe.stun = 1;
    return 'stun';
  }
  let tile = tileAt(region, next);
  while (tile === '~' && !foe.crampons) {
    Object.assign(foe, next);
    next = shifted(foe, vector);
    if (!openForFoe(region, foe, next) || samePoint(game.pos, next)) {
      foe.stun = 1;
      return 'slide';
    }
    tile = tileAt(region, next);
  }
  Object.assign(foe, next);
  if (tile === ':') {
    foe.hp = 0;
    return 'fall';
  }
  return 'push';
}

function pace(game, foe, away = false) {
  if (foe.root) return;
  const region = currentRegion(game);
  const prior = distance(foe, game.pos);
  const next = DIRECTIONS.map(dir => shifted(foe, dir)).find(p => {
    const gap = distance(p, game.pos);
    return gap > 0 && (away ? gap > prior : gap < prior) &&
      tileAt(region, p) !== ':' && openForFoe(region, foe, p);
  });
  if (next) Object.assign(foe, next);
}

export function foeAct(foe, game, events) {
  if (!live(foe) || game.hp <= 0) return;
  const region = currentRegion(game);
  const gap = distance(foe, game.pos);
  if (gap > (region.dark ? sight(game) : TUNING.sight) + Number(tileAt(region, foe) === '*')) {
    foe.seen = false;
    foe.phase = 0;
    return;
  }
  const intent = intentOf(foe, game);
  const name = foeName(foe).toLowerCase();
  switch (intent.kind) {
    case 'notice':
      foe.seen = true;
      events.push(`A ${name} spots you.`);
      break;
    case 'stun': foe.stun--; break;
    case 'feed': foe.eat--; break;
    case 'flee':
      foe.fear--;
      pace(game, foe, true);
      break;
    case 'horns':
      if (gap <= TUNING.foes.g.charge) {
        foe.line = direction(foe, game.pos);
        foe.phase = 1;
      } else pace(game, foe);
      break;
    case 'charge':
      if (!foe.root) {
        for (let i = 0; i < TUNING.foes.g.charge; i++) {
          const p = shifted(foe, foe.line);
          if (samePoint(p, game.pos)) {
            hurt(game, intent.dmg, `charged by a ${name}`);
            events.push(`Charge hits for ${intent.dmg} HP.`);
            if (!game.gear.has('crampons')) {
              const ice = shifted(p, foe.line);
              if (tileAt(region, ice) === '~') {
                Object.assign(game.pos, ice);
                game.slid = foe.line;
              }
            }
            break;
          }
          if (!openForFoe(region, foe, p)) {
            foe.stun = 2;
            break;
          }
          Object.assign(foe, p);
          if (tileAt(region, p) === ':') {
            foe.hp = 0;
            events.push('The goat charges into the gorge.');
            break;
          }
        }
      }
      foe.phase = 0;
      break;
    case 'circle':
      if (gap > 2 && !foe.ledge) pace(game, foe);
      if (gap <= 2) foe.phase = 1;
      break;
    case 'lunge':
      if (gap === 1) {
        hurt(game, intent.dmg, `lunged by a ${name}`);
        events.push(`Lunge hits for ${intent.dmg} HP.`);
        foe.phase = 0;
      } else if (gap > 2) {
        if (!foe.ledge) pace(game, foe);
        foe.phase = 0;
      }
      break;
    default:
      if (gap > 1) pace(game, foe);
      else if (intent.kind === 'grab') {
        game.inv.rations--;
        foe.stolen = true;
        foe.gone = true;
        events.push('The bandit takes a ration and runs.');
      } else {
        hurt(game, intent.dmg, `struck by a ${name}`);
        events.push(`${foeName(foe)} hits for ${intent.dmg} HP.`);
      }
  }
  if (foe.root) foe.root--;
}
