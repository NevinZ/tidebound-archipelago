// Tidebound Archipelago — the chart itself.
//
// The world is one continuous sea, 3800 x 2800 world units, far larger than
// any screen. Six named islands anchor it, each with its own silhouette,
// palette and landmark, so a player can navigate by eye the way a sailor
// would: the smoking cone of Emberfall in the north-west, white Frostveil
// in the north-east, green Bamboo Hollow mid-chart, golden Dunehaven in
// the south-east, the violet Mushroom Shoals in the south, and Port Haven —
// home, with its docks, cranes and red roofs — in the south-west.
//
// Five of the islands carry a lighthouse on their shore. Lighting all five
// is the first leg of the voyage. Star shells glitter in the shallows and
// along the buoy channels between islands. Reefs lurk as dark rock teeth:
// hit one and the brig shudders and slows. Buoys bob along the safe routes
// a thoughtful captain would actually sail.

export const WORLD = { w: 3800, h: 2800 };

export const ISLANDS = [
  {
    id: 'port', name: 'Port Haven', kind: 'port',
    x: 620, y: 2050, rx: 330, ry: 250, seed: 11,
    sand: '#f2d492', land: '#7ec850', landDark: '#4e9a3d', rim: '#ffe9b0',
    blurb: 'Home port: red roofs, cranes, and the harbour bell.',
  },
  {
    id: 'volcano', name: 'Emberfall', kind: 'volcano',
    x: 980, y: 620, rx: 360, ry: 290, seed: 23,
    sand: '#a87f63', land: '#7d5f4c', landDark: '#574134', rim: '#c98a5e',
    blurb: 'A smoking cone with a lava heart and black-sand beaches.',
  },
  {
    id: 'snow', name: 'Frostveil', kind: 'snow',
    x: 3050, y: 560, rx: 340, ry: 270, seed: 37,
    sand: '#eaf6ff', land: '#ffffff', landDark: '#bcd9ee', rim: '#ffffff',
    blurb: 'Snow peaks, dark pines and a frozen lagoon.',
  },
  {
    id: 'bamboo', name: 'Bamboo Hollow', kind: 'bamboo',
    x: 1900, y: 1150, rx: 320, ry: 255, seed: 41,
    sand: '#f6df9e', land: '#58b368', landDark: '#2f7d46', rim: '#ffeec0',
    blurb: 'A whispering bamboo forest around a jade pond.',
  },
  {
    id: 'desert', name: 'Dunehaven', kind: 'desert',
    x: 3150, y: 2050, rx: 370, ry: 285, seed: 53,
    sand: '#f7cf7d', land: '#eeb85c', landDark: '#cf9438', rim: '#ffe3a1',
    blurb: 'Golden dunes, cacti and a half-buried temple gate.',
  },
  {
    id: 'mushroom', name: 'Mushroom Shoals', kind: 'mushroom',
    x: 2050, y: 2280, rx: 300, ry: 235, seed: 67,
    sand: '#d9c7f2', land: '#7a5fa8', landDark: '#543d7d', rim: '#efe4ff',
    blurb: 'Giant violet mushrooms that glow after dark.',
  },
];

// One lighthouse per outlying island, planted on the shore facing the
// open sea so the approach is a small piece of navigation in itself.
export const LIGHTHOUSES = [
  { id: 'lh-ember', island: 'volcano', name: 'Emberfall Light', x: 700, y: 880 },
  { id: 'lh-frost', island: 'snow', name: 'Frostveil Light', x: 2820, y: 800 },
  { id: 'lh-bamboo', island: 'bamboo', name: 'Bamboo Light', x: 1900, y: 1440 },
  { id: 'lh-dune', island: 'desert', name: 'Dunehaven Light', x: 2880, y: 1880 },
  { id: 'lh-shoal', island: 'mushroom', name: 'Shoals Light', x: 1780, y: 2120 },
];

// Star shells: sixteen scattered through shallows and channels; the
// quest asks for eight, so every captain charts a slightly different route.
export const SHELLS = [
  [1120, 1180], [1450, 760], [2050, 620], [2520, 980], [3300, 1120],
  [1180, 1680], [1560, 1980], [2380, 1620], [2720, 2280], [3450, 1620],
  [420, 1420], [860, 2380], [1500, 2520], [2620, 420], [700, 320],
  [3380, 2480],
].map(([x, y], i) => ({ id: i, x, y, taken: false, phase: i * 1.37 }));

// Reef teeth. Each cluster slows and bumps the brig; the minimap does not
// mark them, so the chart rewards looking where you sail.
export const REEFS = [
  [1300, 1420, 46], [1380, 1480, 34], [1240, 1500, 30],
  [2320, 900, 44], [2400, 960, 32],
  [1620, 560, 40], [1700, 610, 28],
  [2560, 1900, 48], [2650, 1970, 32], [2480, 1990, 28],
  [1020, 2050, 38], [1100, 2120, 28],
  [3000, 1420, 42], [3080, 1490, 30],
  [480, 980, 36], [560, 1040, 26],
].map(([x, y, r], i) => ({ id: i, x, y, r, seed: i * 7 + 3 }));

// Buoy channels: dotted safe-water routes between the islands.
const CHANNELS = [
  [[880, 1880], [1180, 1620], [1480, 1420], [1720, 1330]],
  [[1600, 980], [1900, 880], [2240, 800], [2580, 780]],
  [[2240, 1300], [2560, 1500], [2820, 1720]],
  [[980, 2260], [1380, 2320], [1720, 2300]],
  [[900, 980], [1020, 760]],
  [[2360, 2100], [2620, 2120], [2840, 2080]],
];
export const BUOYS = CHANNELS.flatMap((line, c) =>
  line.map(([x, y], i) => ({ x, y, channel: c, phase: (c * 3 + i) * 0.9 })),
);

// Deterministic pseudo-random from an integer seed, so every island's
// trees, houses and rocks sit in the same place on every visit and in
// every screenshot. No assets are loaded: the whole chart is procedural.
export function rng(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Scatter decoration points inside an island ellipse, kept off the rim.
export function scatter(island, count, margin = 0.72) {
  const rand = rng(island.seed * 131 + count);
  const pts = [];
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * margin;
    pts.push({
      x: island.x + Math.cos(a) * island.rx * d,
      y: island.y + Math.sin(a) * island.ry * d,
      s: 0.7 + rand() * 0.7,
      a: rand() * Math.PI * 2,
      v: rand(),
    });
  }
  return pts.sort((p, q) => p.y - q.y);
}

// Signed "how deep inside the island" test used for collision: returns
// the normalised elliptical distance (1 = shoreline).
export function islandDist(island, x, y) {
  const dx = (x - island.x) / island.rx;
  const dy = (y - island.y) / island.ry;
  return Math.hypot(dx, dy);
}
