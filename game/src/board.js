// Ashen Banner — grid geometry, Dijkstra movement, ranges and line of tiles.
'use strict';

AB.COLS = 12; AB.ROWS = 9; AB.TILE = 62;
AB.BOARD_X = 24; AB.BOARD_Y = 96;

AB.inBounds = (x, y) => x >= 0 && y >= 0 && x < AB.COLS && y < AB.ROWS;
AB.tileKey = (x, y) => x + ',' + y;
AB.manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
AB.terrainAt = (state, x, y) => AB.TERRAIN[state.rows[y][x]];
AB.unitAt = (state, x, y) => state.units.find(u => !u.dead && u.x === x && u.y === y) || null;
AB.aliveUnits = (state, team) => state.units.filter(u => !u.dead && (!team || u.team === team));

// Dijkstra over terrain costs. Enemy-occupied tiles block; ally tiles can be
// passed through but not stopped on. Returns Map key -> {x,y,cost,prev}.
AB.reachableTiles = function (state, unit) {
  const dist = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null };
  dist.set(AB.tileKey(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > dist.get(AB.tileKey(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!AB.inBounds(nx, ny)) continue;
      const terr = AB.terrainAt(state, nx, ny);
      if (!terr.pass) continue;
      const occ = AB.unitAt(state, nx, ny);
      if (occ && occ.team !== unit.team) continue;
      const cost = cur.cost + terr.cost;
      if (cost > unit.move) continue;
      const k = AB.tileKey(nx, ny);
      if (!dist.has(k) || cost < dist.get(k).cost) {
        const node = { x: nx, y: ny, cost, prev: cur };
        dist.set(k, node); queue.push(node);
      }
    }
  }
  // Cannot stop on an ally.
  for (const [k, node] of [...dist]) {
    const occ = AB.unitAt(state, node.x, node.y);
    if (occ && occ !== unit) dist.delete(k);
  }
  return dist;
};

// Reconstruct the tile path to a reachable node (start..dest inclusive).
AB.pathTo = function (node) {
  const path = [];
  for (let n = node; n; n = n.prev) path.unshift({ x: n.x, y: n.y });
  return path;
};

// All tiles a unit could attack after moving (union over reachable tiles).
AB.threatenedTiles = function (state, unit, reachable) {
  const set = new Set();
  const origins = reachable ? [...reachable.values()] : [{ x: unit.x, y: unit.y }];
  for (const o of origins)
    for (let x = 0; x < AB.COLS; x++) for (let y = 0; y < AB.ROWS; y++) {
      const d = AB.manhattan(o.x, o.y, x, y);
      if (d >= unit.minR && d <= unit.maxR) set.add(AB.tileKey(x, y));
    }
  return set;
};

// Tiles within [minR,maxR] of a point (for targeting overlays).
AB.ringTiles = function (cx, cy, minR, maxR) {
  const out = [];
  for (let x = 0; x < AB.COLS; x++) for (let y = 0; y < AB.ROWS; y++) {
    const d = AB.manhattan(cx, cy, x, y);
    if (d >= minR && d <= maxR) out.push({ x, y });
  }
  return out;
};

// Tiles hit by an area ability centred on (cx,cy): volley = plus of radius 1,
// fireball = cross arms. Both are the centre plus orthogonal neighbours.
AB.areaTiles = function (cx, cy) {
  return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => ({ x: cx + dx, y: cy + dy }))
    .filter(t => AB.inBounds(t.x, t.y));
};
