export function fnv1a32(value) {
  let hash = 2166136261;
  for (const byte of new TextEncoder().encode(value)) {
    hash = Math.imul(hash ^ byte, 16777619);
  }
  return hash >>> 0;
}

export function mulberry32(seed) {
  let cursor = seed;
  return () => {
    cursor = (cursor + 0x6d2b79f5) | 0;
    let mixed = Math.imul(cursor ^ (cursor >>> 15), cursor | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function regionRng(seed, region, salt = '') {
  const key = salt ? `${seed}:${region}:${salt}` : `${seed}:${region}`;
  return mulberry32(fnv1a32(key));
}

export function parseSeed(query) {
  const label = String(query ?? 4417);
  return { label, seed: fnv1a32(label) };
}
