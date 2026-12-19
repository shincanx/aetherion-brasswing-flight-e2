// world.js — the sky-island archipelago of Aetherion: floating islands with
// pine forests, lamp-lit towns, waterfalls and lighthouses, the sequential
// brass ring course, and the runway island where every sortie must end.
// Everything is generated from fixed seeds, so the world is identical on
// every load and every screenshot is a real render of the same place.

export function makeRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const ISLAND_DEFS = [
  // x, z, radius, top altitude, kind
  [-520, -350, 300, 430, 'waterfall'],
  [760, -520, 240, 385, 'town'],
  [-180, -1050, 360, 520, 'pines'],
  [980, -1250, 280, 460, 'lighthouse'],
  [-420, -1750, 300, 560, 'waterfall'],
  [1500, -1650, 340, 500, 'town'],
  [420, -2350, 260, 470, 'pines'],
  [1150, -2850, 560, 320, 'runway'],
  [2150, -2400, 300, 540, 'lighthouse'],
  [-950, -900, 430, 610, 'pines'],
  [2450, -700, 390, 585, 'town'],
  [-720, 320, 285, 405, 'pines'],
  [640, 260, 225, 365, 'waterfall'],
  [1950, -3250, 430, 625, 'pines'],
  [-460, -3500, 370, 585, 'waterfall'],
  [2650, -1800, 310, 525, 'pines'],
  [-1250, -2100, 360, 660, 'lighthouse'],
  [-150, -3850, 330, 640, 'town'],
];

function buildIsland(def, index) {
  const [x, z, radius, top, kind] = def;
  const rng = makeRng(9100 + index * 733);
  const rim = [];
  const segments = 20;
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const rr = radius * (0.86 + rng() * 0.26);
    rim.push({ a, x: x + Math.cos(a) * rr, z: z + Math.sin(a) * rr, y: top + (rng() - 0.5) * 14 });
  }
  const trees = [];
  const treeCount = kind === 'runway' ? 16 : 30;
  for (let i = 0; i < treeCount; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * radius * 0.8;
    const tx = x + Math.cos(a) * d;
    const tz = z + Math.sin(a) * d;
    if (kind === 'runway' && Math.abs(tz - z) < 95 && Math.abs(tx - x) < 470) continue;
    trees.push({ x: tx, z: tz, y: top, h: 26 + rng() * 30, tone: rng() });
  }
  const houses = [];
  if (kind === 'town' || kind === 'runway') {
    const n = kind === 'runway' ? 9 : 16;
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const d = (0.25 + rng() * 0.6) * radius * 0.78;
      const hx = x + Math.cos(a) * d;
      const hz = z + Math.sin(a) * d;
      if (kind === 'runway' && Math.abs(hz - z) < 110) continue;
      houses.push({ x: hx, z: hz, y: top, w: 26 + rng() * 22, h: 20 + rng() * 26, tone: rng(), lit: 0.55 + rng() * 0.45 });
    }
  }
  const rocks = [];
  for (let i = 0; i < 9; i++) {
    const a = rng() * Math.PI * 2;
    const d = (0.55 + rng() * 0.38) * radius;
    rocks.push({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, y: top, s: 12 + rng() * 26, tone: rng() });
  }
  return {
    x, z, radius, top, kind, rim, trees, houses, rocks,
    fallAngle: rng() * Math.PI * 2,
    seed: index * 37 + 11,
  };
}

export const ISLANDS = ISLAND_DEFS.map(buildIsland);

// The ring course: eight brass rings threading the archipelago in order.
// Each ring faces the pilot who flies the course from the previous one.
export const RINGS = [
  { x: 150, y: 655, z: -250, r: 52 },
  { x: 480, y: 715, z: -850, r: 50 },
  { x: 260, y: 795, z: -1450, r: 48 },
  { x: 720, y: 845, z: -2000, r: 47 },
  { x: 1280, y: 805, z: -2350, r: 46 },
  { x: 1750, y: 725, z: -2050, r: 45 },
  { x: 2050, y: 665, z: -1500, r: 44 },
  { x: 1900, y: 605, z: -950, r: 43 },
].map((ring, i, all) => {
  const prev = i === 0 ? { x: -60, y: 655, z: 460 } : all[i - 1];
  const dx = ring.x - prev.x;
  const dz = ring.z - prev.z;
  const len = Math.hypot(dx, dz) || 1;
  return { ...ring, nx: dx / len, nz: dz / len, index: i };
});

// The runway: an east-west strip on the big southern island, with a tower,
// hangars and threshold lights. Heading 090 lands eastbound, 270 westbound.
export const RUNWAY = {
  x: 1150, z: -2850, y: 322, length: 780, width: 66, headingDeg: 90,
};

export function runwayLocal(px, pz) {
  // Returns along-track / across-track metres from the runway centre.
  return { along: px - RUNWAY.x, across: pz - RUNWAY.z };
}

export function islandAt(px, pz) {
  let best = null;
  for (const isl of ISLANDS) {
    const d = Math.hypot(px - isl.x, pz - isl.z);
    if (d < isl.radius * 0.92 && (!best || isl.top > best.top)) best = isl;
  }
  return best;
}

// Deterministic cloud-sea puffs and sky clouds, tiled around the camera.
export function cloudPuffs(seed, count, spread) {
  const rng = makeRng(seed);
  const puffs = [];
  for (let i = 0; i < count; i++) {
    puffs.push({
      x: (rng() - 0.5) * spread,
      z: (rng() - 0.5) * spread,
      r: 130 + rng() * 320,
      tone: rng(),
    });
  }
  return puffs;
}

export const SEA_PUFFS = cloudPuffs(4242, 240, 5200);
export const SKY_CLOUDS = cloudPuffs(777, 42, 7000).map((c, i) => ({
  ...c, y: 900 + (i % 7) * 130, r: c.r * 1.7,
}));
