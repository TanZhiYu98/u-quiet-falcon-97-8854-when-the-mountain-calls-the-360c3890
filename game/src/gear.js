export const GEAR = {
  axe: { name: 'Ice axe', verb: 'H', use: 'Strike +1 / Hook' },
  crampons: { name: 'Crampons', use: 'Safe footing on ice' },
  rope: { name: 'Rope', verb: 'N', use: 'Cross gaps / Snare' },
  lantern: { name: 'Lantern', verb: 'L', use: 'Cave sight / Flash' },
  cloak: { name: 'Fur cloak', use: 'Blocks cold damage' }
};

export function canEnter(tile, gear) {
  return Boolean(tile) && tile !== '#' && tile !== '^' && (tile !== ':' || gear.has('rope'));
}

export function slides(tile, gear) {
  return tile === '~' && !gear.has('crampons');
}

export function gearVerbs(gear) {
  return Object.keys(GEAR).filter(id => gear.has(id) && GEAR[id].verb).map(id => GEAR[id].verb);
}
