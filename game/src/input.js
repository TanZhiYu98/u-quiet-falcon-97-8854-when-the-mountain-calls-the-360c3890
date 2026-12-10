const moves = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  h: [-1, 0], l: [1, 0], k: [0, -1], j: [0, 1],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
  '1': [-1, 1], '2': [0, 1], '3': [1, 1], '4': [-1, 0], '6': [1, 0],
  '7': [-1, -1], '8': [0, -1], '9': [1, -1]
};

export function keyToCommand(event, over = false) {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return null;
  const { key } = event;
  if (key.toUpperCase() === 'R') return 'R';
  if (over) return key.toUpperCase() === 'N' ? 'New' : null;
  if (Object.hasOwn(moves, key)) return moves[key];
  if (key === '5' || key === '.') return '.';
  if (key === 'Enter') return key;
  if (key.length === 1 && 'FSTE'.includes(key.toUpperCase())) return key.toUpperCase();
  if (key.length === 1 && 'BLHN'.includes(key)) return key;
  return null;
}
