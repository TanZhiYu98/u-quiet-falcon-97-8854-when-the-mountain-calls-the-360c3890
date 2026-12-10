import { PALETTE as C } from './glyphs.js';
import { GEAR } from './gear.js';
import { currentRegion, foeName, intentOf } from './enemies.js';
import { listActions, nearestFoe } from './encounter.js';
import { clueLines, questStatus } from './quest.js';
import { fill, type } from './render.js';

export const CREDITS = "Art: hand-set ASCII, drawn by this game's own code. No third-party assets. Font: your system's monospace.";

function right(ctx, value, x, y, size, color = C.ink, bold = false) {
  ctx.textAlign = 'right';
  type(ctx, value, x, y, size, color, bold);
  ctx.textAlign = 'left';
}

function wrap(ctx, value, x, y, width, size, color = C.ink, bold = false) {
  let line = '';
  type(ctx, '', x, y, size, color, bold);
  for (const word of value.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      type(ctx, line, x, y, size, color, bold);
      y += size + 4;
      line = word;
    } else line = next;
  }
  type(ctx, line, x, y, size, color, bold);
  return y;
}

export function drawMinimap(ctx, game, x, y) {
  const coords = [0, 1, 2, 5, 4, 3, 6, 7, 8].map(cell => [
    x + cell % 3 * 39, y + Math.floor(cell / 3) * 27
  ]);
  ctx.strokeStyle = C.rule;
  ctx.lineWidth = 2;
  ctx.beginPath();
  coords.forEach(([px, py], i) => i === 0 ? ctx.moveTo(px + 13, py + 10) : ctx.lineTo(px + 13, py + 10));
  ctx.stroke();
  coords.forEach(([px, py], i) => {
    const n = i + 1;
    const changed = game.pass.regions[i].change;
    const active = n === game.region;
    const goal = game.clueRead && n === game.pass.quest.region;
    const color = changed ? C.change : goal ? C.quest : C.ink;
    fill(ctx, active ? color : goal ? C.halo : C.snow, px, py, 26, 22);
    ctx.strokeStyle = changed || goal || game.visited.has(n) ? color : C.rule;
    ctx.lineWidth = changed || goal ? 2 : 1;
    ctx.strokeRect(px + 0.5, py + 0.5, 25, 21);
    type(ctx, String(n), px + 7, py + 17, 17, active ? C.paper : color, true);
  });
}

export function drawHeader(ctx, game) {
  fill(ctx, C.ink, 0, 0, 1280, 56);
  type(ctx, 'When the Mountain Calls', 19, 38, 32, C.paper, true);
  right(ctx, `SEED ${game.label.length > 19 ? game.label.slice(0, 18) + '…' : game.label}`, 1088, 34, 19, C.paper);
  fill(ctx, C.rule, 1111, 16, 1, 24);
  right(ctx, `TURN ${game.turn}`, 1260, 34, 19, C.paper);
}

function actionCost(action) {
  const tokens = { hp: 'HP', sta: 'STA', rations: 'ration', pitons: 'piton', oil: 'oil' };
  return Object.entries(action.cost).filter(([, value]) => value).map(([key, n]) => `${n} ${tokens[key]}`).join(' + ') || '0';
}

export function drawPanel(ctx, game, shot = '') {
  const x = 878;
  const region = currentRegion(game);
  fill(ctx, C.rule, 868, 66, 1, 600);
  type(ctx, `REGION ${game.region} / 9`, x, 89, 20, C.ink, true);
  wrap(ctx, region.biome, x, 117, 244, 24, C.ink, true);
  type(ctx, game.questDone ? 'RETURN TO TRAILHEAD' : `${game.pass.quest.kind.toUpperCase()} QUEST`, x, 163, 20,
    game.questDone ? C.change : C.quest, true);
  drawMinimap(ctx, game, 1151, 73);
  const [clue, rumor] = clueLines(game);
  const detail = game.questDone ? questStatus(game) : clue;
  let y = wrap(ctx, detail, x, 190, 380, 17, game.questDone ? C.change : C.ink) + 25;
  if (rumor && !game.questDone) {
    const refuted = rumor.includes(' / false');
    const base = y - 3;
    y = wrap(ctx, rumor, x, base, 380, 16, C.quest) + 18;
    if (refuted) fill(ctx, C.quest, x + 140, base - 6, Math.min(230, ctx.measureText(rumor).width - 140), 1);
  }
  fill(ctx, C.rule, x, y - 13, 382, 1);
  const gearText = [
    ['axe', 'Axe'], ['rope', 'Rope'], ['crampons', 'Crampons'],
    ['lantern', 'Lantern'], ['cloak', 'Cloak']
  ];
  let gx = x;
  for (const [id, label] of gearText) {
    const owned = game.gear.has(id);
    const width = label.length * 10 + 12;
    if (owned) fill(ctx, C.halo, gx, y - 3, width, 22);
    type(ctx, label, gx + 5, y + 13, 16, owned ? C.quest : C.ink, owned);
    gx += width + 3;
  }
  y += 43;
  type(ctx, `HP ${game.hp}/${game.maxHp}   STA ${game.sta}/6`, x, y, 19, C.ink, true);
  const status = !game.questDone && game.pass.quest.kind === 'curse' ? 'Cursed −3 max HP' :
    game.gear.has('rope') && game.ropeBusy ? `Rope busy ${game.ropeBusy}` : '';
  right(ctx, status, 1260, y, 16, C.danger);
  type(ctx, `Rations ${game.inv.rations}   Pitons ${game.inv.pitons}   Oil ${game.inv.oil}`, x, y + 24, 17);
  y += 45;
  fill(ctx, C.rule, x, y - 10, 382, 1);
  const foe = nearestFoe(game);
  if (foe && shot !== 'return' && shot !== 'gate') {
    const intent = intentOf(foe, game);
    type(ctx, `${foeName(foe)}  ${foe.hp} HP`, x, y + 12, 23, C.danger, true);
    type(ctx, `NEXT  ${intent.kind.toUpperCase()}${intent.dmg ? ` ${intent.dmg} HP` : ''}`, x, y + 37, 19, C.danger, true);
    const options = listActions(game);
    const step = options.length > 5 ? 30 : 37;
    options.forEach((action, i) => {
      const baseline = y + 65 + i * step;
      fill(ctx, i % 2 ? C.paper : C.shade, x, baseline - 19, 382, step - 3);
      type(ctx, action.key, x + 6, baseline, 18, C.ink, true);
      type(ctx, action.verb, x + 27, baseline, 17, C.ink, true);
      type(ctx, action.text, x + 97, baseline, 16);
      right(ctx, actionCost(action), x + 376, baseline, 16, C.danger, true);
    });
    if (options.length <= 5) type(ctx, 'Arrows / Step, flank or retreat', x, y + 74 + options.length * step, 16);
    return;
  }
  if (region.change) {
    type(ctx, region.change.name, x, y + 16, 25, C.change, true);
    type(ctx, 'OUTBOUND', x, y + 53, 16);
    type(ctx, region.change.before, x, y + 81, 23);
    type(ctx, 'RETURN', x, y + 114, 16, C.change, true);
    fill(ctx, '#E7DEF0', x, y + 124, 382, 30);
    type(ctx, region.change.after, x, y + 148, 23, C.change);
    for (const [i, line] of game.journal.slice(-4).entries()) {
      type(ctx, line, x, y + 183 + i * 24, 18, C.change);
    }
    if (foe) type(ctx, `${foeName(foe)} · ${intentOf(foe, game).kind.toUpperCase()}`, x, 650, 17, C.danger);
    else if (game.region === game.pass.shortcut.to && game.gear.has(game.pass.shortcut.gear)) {
      type(ctx, `Enter at + / Rope shortcut to R${game.pass.shortcut.from}`, x, 650, 17, C.change);
    }
    return;
  }
  const glyph = region.biome === 'Glacier Tongue' ? '~' : region.biome === 'Rope Gorge' ? ':' : '?';
  const fields = {
    '~': ['Glacier ice', 'Crampons grip the ice.', 'Bare boots slide into rock.'],
    ':': ['Rope gorge', '= is the bridge. Rope crosses :.'],
    '?': ['Carved stone', 'Step onto ? to read a clue.', 'Step onto ! to collect gear.']
  };
  type(ctx, glyph, x + 3, y + 27, 32, C.quest, true);
  type(ctx, fields[glyph][0], x + 39, y + 27, 23, C.ink, true);
  for (const [i, line] of fields[glyph].slice(1).entries()) type(ctx, line, x, y + 66 + i * 26, 18);
  const cache = region.caches.find(item => !game.gear.has(item.id));
  if (cache || game.gear.has('crampons')) {
    const id = cache?.id ?? 'crampons';
    const found = game.gear.has(id);
    fill(ctx, C.halo, x, y + 111, 382, 60);
    type(ctx, `${GEAR[id].name} ${found ? 'equipped' : 'cache'}`, x + 10, y + 135, 20, C.quest, true);
    type(ctx, GEAR[id].use, x + 10, y + 159, 17, C.quest);
  }
  type(ctx, '<  Trailhead     >  Summit', x, 628, 18);
  type(ctx, 'Arrows / Step     E / Eat ration', x, 653, 17);
}

export function drawBanner(ctx, message, staged = false) {
  fill(ctx, C.ink, 0, 679, 1280, 41);
  type(ctx, '', 0, 0, staged ? 40 : 20, C.paper, staged);
  let size = staged ? 40 : 20;
  while (ctx.measureText(message).width > 1240 && size > 16) {
    size--;
    type(ctx, '', 0, 0, size, C.paper, staged);
  }
  type(ctx, message, 18, staged ? 712 : 706, size, C.paper, staged);
}

export function drawEnd(ctx, game) {
  const dead = game.over.kind === 'death';
  const color = dead ? C.danger : C.change;
  const region = currentRegion(game);
  fill(ctx, C.shade, 16, 74, 1248, 262);
  for (let i = 0; i < 12; i++) {
    const ridge = Array.from({ length: 51 }, (_, x) => {
      const height = Math.max(0, 12 - Math.min(Math.abs(x - 17), Math.abs(x - 33) + 2));
      return i < 12 - height ? ' ' : i === 12 - height ? '^' : (x + i) % 5 ? '.' : '#';
    }).join('');
    type(ctx, ridge, 637, 98 + i * 20, 19, C.ink);
  }
  type(ctx, dead ? 'FALLEN' : 'THE MOUNTAIN IS QUIET', 42, 193, dead ? 91 : 46, color, true);
  type(ctx, `${region.biome} / Region ${game.region} / Turn ${game.turn}`, 45, 242, 23, C.ink, true);
  type(ctx, game.over.cause, 45, 280, 20);
  fill(ctx, C.rule, 16, 353, 1248, 1);
  const headings = ['Quest & route', 'Gear carried', 'Encounters settled'];
  const x = [36, 446, 852];
  headings.forEach((label, i) => type(ctx, label, x[i], 394, 24, C.ink, true));
  type(ctx, `${game.pass.quest.kind.toUpperCase()} / ${game.questDone ? 'Complete' : 'Unfinished'}`, x[0], 435, 21, color, true);
  type(ctx, `Objective in region ${game.pass.quest.region}`, x[0], 473, 19);
  type(ctx, `Regions visited ${game.visited.size}/9`, x[0], 507, 19);
  type(ctx, `Clue ${game.clueRead ? 'found' : 'unread'}`, x[0], 541, 19);
  const carried = [...game.gear].map(id => GEAR[id].name);
  for (const [i, label] of (carried.length ? carried : ['None']).entries()) {
    type(ctx, label, x[1], 435 + i * 28, 19, C.quest);
  }
  const actionNames = { F: 'Struck', S: 'Shoved', T: 'Thrown at', B: 'Baited', L: 'Flashed', H: 'Hooked', Step: 'Outmaneuvered', '.': 'Outlasted' };
  const entries = Object.entries(game.over.stats);
  type(ctx, `${entries.reduce((sum, [, n]) => sum + n, 0)} foes driven off`, x[2], 435, 21, color, true);
  for (const [i, [key, n]] of entries.entries()) {
    type(ctx, `${actionNames[key] ?? key} ${n}`, x[2] + Math.floor(i / 4) * 181, 470 + i % 4 * 25, 18);
  }
  fill(ctx, C.rule, 16, 579, 1248, 1);
  type(ctx, CREDITS, 36, 620, 18);
  drawBanner(ctx, 'R  Restart this seed      N  New seed');
}
