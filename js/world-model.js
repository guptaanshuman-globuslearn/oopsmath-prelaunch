/*
  Builds the world model from WORLD (js/world.js): every tile, every object, the roads between zones,
  and the ball's paths. Shared by the site (index.html) and the blueprint (blueprint/).
*/
(function (root) {
  "use strict";
  /* ---------- model ---------- */
  function buildModel(world) {
    const S = world.zoneSize;
    const key = (i, j) => i + "," + j;
    const cells = new Map();      // every tile: zone tiles and road tiles
    const blocked = new Set();    // tiles an object stands on
    const blocks = [];
    const zones = world.zones.map((z, k) => {
      const i0 = z.center[0] - (S >> 1), j0 = z.center[1] - (S >> 1);
      for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) cells.set(key(i0 + a, j0 + b), { i: i0 + a, j: j0 + b, zone: z.id, road: false });
      z.elements.forEach(e => {
        const walk = e.kind === "pad" || e.kind === "belt";
        const bl = Object.assign({}, e, { gi: i0 + e.at[0], gj: j0 + e.at[1], w: e.size[0], d: e.size[1], zone: z.id, tint: z.tint, walk });
        blocks.push(bl);
        if (!walk) for (let a = 0; a < e.size[0]; a++) for (let b = 0; b < e.size[1]; b++) blocked.add(key(bl.gi + a, bl.gj + b));
      });
      const stop = [i0 + z.stop[0], j0 + z.stop[1]];
      const demo = z.demo.map(c => [i0 + c[0], j0 + c[1]]);
      return { z, k, i0, j0, stop, demo };
    });

    // bounds for road search
    let mi = Infinity, mj = Infinity, xi = -Infinity, xj = -Infinity;
    cells.forEach(c => { mi = Math.min(mi, c.i); mj = Math.min(mj, c.j); xi = Math.max(xi, c.i); xj = Math.max(xj, c.j); });
    mi -= 2; mj -= 2; xi += 2; xj += 2;

    // shortest road between two tiles, preferring existing tiles, never through objects
    function route(from, to) {
      const start = key(...from), goal = key(...to);
      const dist = new Map([[start, 0]]), prev = new Map();
      const open = [[0, from]];
      while (open.length) {
        open.sort((a, b) => a[0] - b[0]);
        const [d, c] = open.shift();
        const ck = key(...c);
        if (ck === goal) break;
        if (d > dist.get(ck)) continue;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const n = [c[0] + di, c[1] + dj], nk = key(...n);
          if (n[0] < mi || n[1] < mj || n[0] > xi || n[1] > xj || blocked.has(nk)) continue;
          const step = cells.has(nk) ? 1 : 1.35; // new road tiles cost a little more
          const nd = d + step;
          if (nd < (dist.has(nk) ? dist.get(nk) : Infinity)) { dist.set(nk, nd); prev.set(nk, c); open.push([nd, n]); }
        }
      }
      const out = [];
      let c = to;
      while (c && key(...c) !== start) { out.unshift(c); c = prev.get(key(...c)); }
      return out;
    }

    // the full journey: road to each stop, then that zone's demo there and back
    const path = [zones[0].stop.slice()];
    const stopIndex = [0];
    const zoneAt = [zones[0].z.id];
    zones.forEach((zz, k) => {
      if (k > 0) {
        route(path[path.length - 1], zz.stop).forEach(c => {
          path.push(c); zoneAt.push(cells.has(key(...c)) && !cells.get(key(...c)).road ? cells.get(key(...c)).zone : null);
          if (!cells.has(key(...c))) cells.set(key(...c), { i: c[0], j: c[1], zone: null, road: true });
          else if (cells.get(key(...c)).zone == null) cells.get(key(...c)).road = true;
        });
        stopIndex.push(path.length - 1);
      }
      const demo = zz.demo.concat(zz.demo.slice(0, -1).reverse(), [zz.stop]);
      demo.forEach(c => { path.push(c); zoneAt.push(zz.z.id); });
    });
    // mark road tiles that cross between zones
    const roadCells = new Set();
    for (let k = 0; k < zones.length - 1; k++) route(zones[k].stop, zones[k + 1].stop).forEach(c => { const ck = key(...c); if (!cells.get(ck) || cells.get(ck).road) roadCells.add(ck); });

    // the road alone, stop to stop, for scroll-driven movement on the site
    const roadPath = [zones[0].stop.slice()], roadStops = [0];
    for (let k = 1; k < zones.length; k++) { route(roadPath[roadPath.length - 1], zones[k].stop).forEach(c => roadPath.push(c)); roadStops.push(roadPath.length - 1); }

    return { world, cells, blocks, zones, path, stopIndex, roadCells, roadPath, roadStops, key, route, blocked };
  }

  root.OpsWorldModel = { buildModel };
})(typeof window !== "undefined" ? window : globalThis);
