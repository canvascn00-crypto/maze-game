// Lumen Hollow — maze generation, level definitions and grid helpers.
// Everything is seeded, so a given seed always builds the same five depths.

export const TILE = 46;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Stable per-tile hash for decoration (pebbles, runes, cracks) — same tile,
// same look, every frame, no stored state.
export function tileHash(x, y, salt = 0) {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(salt + 7, 974634211);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const LEVELS = [
  {
    name: 'Mosslight Hollow', w: 21, h: 15, keys: 1, shards: 6, wisps: 1, wispSpeed: 88,
    theme: { floorA: '#1d2f28', floorB: '#17261f', wallTop: '#3f7057', wallFace: '#26493a', wallEdge: '#8fd0a8', accent: '#ffd166', glow: '#ffe9a8', mote: '#b7f0c9' },
  },
  {
    name: 'Violet Hollow', w: 25, h: 17, keys: 2, shards: 8, wisps: 2, wispSpeed: 96,
    theme: { floorA: '#251c38', floorB: '#1d162d', wallTop: '#5f4c96', wallFace: '#3c3064', wallEdge: '#b79cff', accent: '#f0abfc', glow: '#f5d0fe', mote: '#d8b4fe' },
  },
  {
    name: 'Ember Hollow', w: 29, h: 21, keys: 2, shards: 10, wisps: 3, wispSpeed: 104,
    theme: { floorA: '#2e2016', floorB: '#251910', wallTop: '#82502c', wallFace: '#54331d', wallEdge: '#f5a65b', accent: '#fbbf24', glow: '#fde68a', mote: '#fdba74' },
  },
  {
    name: 'Frost Hollow', w: 33, h: 23, keys: 3, shards: 12, wisps: 4, wispSpeed: 112,
    theme: { floorA: '#182a33', floorB: '#13222a', wallTop: '#41707f', wallFace: '#294b57', wallEdge: '#8fd8f2', accent: '#a5f3fc', glow: '#cffafe', mote: '#bae6fd' },
  },
  {
    name: 'Gilded Hollow', w: 37, h: 25, keys: 3, shards: 14, wisps: 5, wispSpeed: 120,
    theme: { floorA: '#2c2513', floorB: '#231d0e', wallTop: '#94742f', wallFace: '#614b1e', wallEdge: '#fde68a', accent: '#facc15', glow: '#fef08a', mote: '#fde68a' },
  },
];

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Recursive-backtracker maze on an odd-sized grid (1 = wall, 0 = floor),
// then "braided": a few extra walls knocked through so the maze has loops
// to dodge wisps in instead of only dead ends.
export function generateMaze(w, h, rng, braid = 0.1) {
  const grid = new Uint8Array(w * h).fill(1);
  const at = (x, y) => y * w + x;
  const stack = [[1, 1]];
  grid[at(1, 1)] = 0;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx * 2, ny = cy + dy * 2;
      if (nx > 0 && ny > 0 && nx < w - 1 && ny < h - 1 && grid[at(nx, ny)] === 1) options.push([nx, ny, dx, dy]);
    }
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = options[Math.floor(rng() * options.length)];
    grid[at(cx + dx, cy + dy)] = 0;
    grid[at(nx, ny)] = 0;
    stack.push([nx, ny]);
  }
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (grid[at(x, y)] !== 1) continue;
      const horiz = grid[at(x - 1, y)] === 0 && grid[at(x + 1, y)] === 0;
      const vert = grid[at(x, y - 1)] === 0 && grid[at(x, y + 1)] === 0;
      if ((horiz || vert) && rng() < braid) grid[at(x, y)] = 0;
    }
  }
  return grid;
}

// Breadth-first distances over floor tiles from (sx, sy); -1 = unreachable.
export function bfsDistances(grid, w, h, sx, sy) {
  const dist = new Int32Array(w * h).fill(-1);
  const queue = [sy * w + sx];
  dist[sy * w + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cx = cur % w, cy = (cur / w) | 0;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx;
      if (grid[ni] === 0 && dist[ni] === -1) { dist[ni] = dist[cur] + 1; queue.push(ni); }
    }
  }
  return dist;
}

// Shortest floor path from (sx, sy) to (tx, ty) as a list of [x, y] tiles.
export function bfsPath(grid, w, h, sx, sy, tx, ty) {
  const prev = new Int32Array(w * h).fill(-2);
  const queue = [sy * w + sx];
  prev[sy * w + sx] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur === ty * w + tx) break;
    const cx = cur % w, cy = (cur / w) | 0;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx;
      if (grid[ni] === 0 && prev[ni] === -2) { prev[ni] = cur; queue.push(ni); }
    }
  }
  const path = [];
  let cur = ty * w + tx;
  if (prev[cur] === -2) return path;
  while (cur !== -1) { path.push([cur % w, (cur / w) | 0]); cur = prev[cur]; }
  return path.reverse();
}

function deadEnd(grid, w, h, x, y) {
  let open = 0;
  for (const [dx, dy] of DIRS) {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < w && ny < h && grid[ny * w + nx] === 0) open++;
  }
  return open === 1;
}

// Build one depth: maze plus placed exit gate, ember keys, star shards,
// wisp spawns and wall torches. Placement favours far, spread-out tiles so
// every key is a real detour worth mapping.
export function buildLevel(index, seed) {
  const def = LEVELS[index];
  const rng = mulberry32((seed * 2654435761 + index * 40503 + 12345) >>> 0);
  const { w, h } = def;
  const grid = generateMaze(w, h, rng);
  const start = { x: 1, y: 1 };
  const dist = bfsDistances(grid, w, h, start.x, start.y);
  let maxDist = 0;
  for (let i = 0; i < dist.length; i++) if (dist[i] > maxDist) maxDist = dist[i];

  // Exit: the farthest reachable tile, preferring the far corner on ties.
  let exit = { x: w - 2, y: h - 2 }, bestScore = -1;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const d = dist[y * w + x];
    if (d < 0) continue;
    const score = d * 100 + x + y;
    if (score > bestScore) { bestScore = score; exit = { x, y }; }
  }

  const floors = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (grid[y * w + x] === 0) floors.push({ x, y, d: dist[y * w + x] });
  }
  const taken = new Set([start.y * w + start.x, exit.y * w + exit.x]);
  const farFrom = (p, list) => Math.min(...list.map((q) => Math.abs(p.x - q.x) + Math.abs(p.y - q.y)));

  // Ember keys: deep in the maze, dead ends preferred, spread apart.
  const keys = [];
  const keyPool = floors.filter((f) => f.d > maxDist * 0.38 && !taken.has(f.y * w + f.x));
  keyPool.sort((a, b) => (deadEnd(grid, w, h, b.x, b.y) - deadEnd(grid, w, h, a.x, a.y)) || (b.d - a.d));
  while (keys.length < def.keys && keyPool.length) {
    let pick = keyPool[0], pickScore = -1;
    for (const c of keyPool.slice(0, 40)) {
      const spread = farFrom(c, [start, exit, ...keys]);
      const score = spread * 2 + c.d * 0.35 + rng() * 6;
      if (score > pickScore) { pickScore = score; pick = c; }
    }
    keys.push({ x: pick.x, y: pick.y, taken: false });
    taken.add(pick.y * w + pick.x);
    keyPool.splice(keyPool.indexOf(pick), 1);
  }

  // Star shards: optional score, scattered off the direct route.
  const shards = [];
  const shardPool = floors.filter((f) => f.d > 5 && !taken.has(f.y * w + f.x));
  for (let i = shardPool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shardPool[i], shardPool[j]] = [shardPool[j], shardPool[i]];
  }
  for (const c of shardPool) {
    if (shards.length >= def.shards) break;
    if (shards.length && farFrom(c, shards) < 3) continue;
    shards.push({ x: c.x, y: c.y, taken: false });
    taken.add(c.y * w + c.x);
  }

  // Wisps spawn far from the entrance so the first steps are safe.
  const wispSpawns = [];
  const wispPool = floors.filter((f) => f.d > maxDist * 0.5 && !taken.has(f.y * w + f.x));
  for (let i = wispPool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [wispPool[i], wispPool[j]] = [wispPool[j], wispPool[i]];
  }
  for (const c of wispPool) {
    if (wispSpawns.length >= def.wisps) break;
    if (wispSpawns.length && farFrom(c, wispSpawns) < 6) continue;
    wispSpawns.push({ x: c.x, y: c.y });
  }

  // Wall torches: a wall tile with floor below it, sparse and spaced, so
  // pools of firelight mark corridors you have not reached yet.
  const torches = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (grid[y * w + x] !== 1 || grid[(y + 1) * w + x] !== 0) continue;
    if (tileHash(x, y, index * 31 + 5) > 0.16) continue;
    if (torches.length && farFrom({ x, y }, torches) < 5) continue;
    torches.push({ x, y, phase: tileHash(x, y, 99) * Math.PI * 2 });
  }

  return {
    index, def, name: def.name, theme: def.theme, grid, w, h,
    start, exit, keys, shards, wispSpawns, torches,
    totalFloor: floors.length, maxDist,
    solution: bfsPath(grid, w, h, start.x, start.y, exit.x, exit.y),
  };
}
