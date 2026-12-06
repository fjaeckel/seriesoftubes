// Land routes (#527): how long fiber between two cities really runs over land, on a grid made from the game's own
// coastline (COAST_LL, Natural Earth 1:50m). Used by scripts/land-routes.js, which writes the answers into the page
// (src/game/20-world/68-land-routes.js): the game itself never builds the grid.
//
// The model:
// - A grid of LG_D degrees (0.5°: about 55 km) between LG_N and LG_S. A cell is land when any of its LG_K × LG_K sample
//   points lies inside a coastline ring, so narrow land (Panama, the Sinai, the Malay peninsula, the Bosporus) stays
//   joined; a cell with a city in it is land too.
// - One Dijkstra from each city over land cells, 8 neighbours, each step its great-circle length in whole metres
//   (ties go to the lower cell number, so every run gives the same path).
// - The path to each other city is pulled tight: from each corner, the furthest point further along that a straight
//   segment reaches over land only. A route that is land all the way is the straight line itself.
// - Its length is the sum of the segments' great-circle lengths, never less than the straight line.
const LG_D = 0.5, LG_K = 3, LG_N = 84, LG_S = -60;
// Beyond this many times the straight line, a route is written as none: the game never sells one that long.
const LG_MAX = 2;

const hav = (lo1, la1, lo2, la2) => {
  const r = Math.PI / 180, dLa = (la2 - la1) * r, dLo = (lo2 - lo1) * r;
  const a = Math.sin(dLa / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dLo / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
};

function grid(rings, cities) {
  const d = LG_D, k = LG_K, w = Math.round(360 / d), h = Math.round((LG_N - LG_S) / d), sw = w * k, land = new Uint8Array(w * h), xs = [];
  for (const ring of rings) {
    let y0 = Infinity, y1 = -Infinity;
    for (const p of ring) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    const r0 = Math.max(0, Math.floor((LG_N - y1) / d * k)), r1 = Math.min(h * k - 1, Math.ceil((LG_N - y0) / d * k));
    for (let r = r0; r <= r1; r++) {
      const lat = LG_N - (r + 0.5) * d / k;
      xs.length = 0;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const P = ring[i], Q = ring[j];
        if ((P[1] > lat) !== (Q[1] > lat)) xs.push(P[0] + (lat - P[1]) * (Q[0] - P[0]) / (Q[1] - P[1]));
      }
      if (xs.length < 2) continue;
      xs.sort((a, b) => a - b);
      const row = Math.floor(r / k) * w;
      for (let m = 0; m + 1 < xs.length; m += 2) {
        const c0 = Math.ceil((xs[m] + 180) / d * k - 0.5), c1 = Math.floor((xs[m + 1] + 180) / d * k - 0.5);
        for (let c = c0; c <= c1; c++) land[row + Math.floor((((c % sw) + sw) % sw) / k)] = 1;
      }
    }
  }
  const cell = (lon, lat) => {
    const i = ((Math.floor((lon + 180) / d) % w) + w) % w, j = Math.min(h - 1, Math.max(0, Math.floor((LG_N - lat) / d)));
    return j * w + i;
  };
  for (const C of cities) land[cell(C.lon, C.lat)] = 1;
  // Step lengths by row, in whole metres: along the row, to the row below, and diagonally to the row below.
  const H = new Float64Array(h), V = new Float64Array(h), G = new Float64Array(h);
  for (let j = 0; j < h; j++) {
    const la = LG_N - (j + 0.5) * d, lb = la - d;
    H[j] = Math.round(hav(0, la, d, la) * 1000); V[j] = Math.round(hav(0, la, 0, lb) * 1000); G[j] = Math.round(hav(0, la, d, lb) * 1000);
  }
  return { w, h, d, land, cell, H, V, G };
}

// Dijkstra over land from cell s, up to limit metres.
function run(g, s, limit) {
  const { w, h, land, H, V, G } = g, N = w * h, dist = new Float64Array(N).fill(Infinity), par = new Int32Array(N).fill(-1);
  let hk = new Float64Array(4096), hv = new Int32Array(4096), n = 0;
  const less = (k1, v1, k2, v2) => k1 < k2 || (k1 === k2 && v1 < v2);
  const push = (key, v) => {
    if (n === hk.length) { const a = new Float64Array(n * 2); a.set(hk); hk = a; const b = new Int32Array(n * 2); b.set(hv); hv = b; }
    let i = n++;
    while (i > 0) { const p = (i - 1) >> 1; if (!less(key, v, hk[p], hv[p])) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; }
    hk[i] = key; hv[i] = v;
  };
  const pop = () => {
    const top = hv[0], K = hk[--n], X = hv[n];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && less(hk[c + 1], hv[c + 1], hk[c], hv[c])) c++;
      if (!less(hk[c], hv[c], K, X)) break;
      hk[i] = hk[c]; hv[i] = hv[c]; i = c;
    }
    hk[i] = K; hv[i] = X;
    return top;
  };
  dist[s] = 0; push(0, s);
  while (n) {
    const kd = hk[0], u = pop();
    if (kd > dist[u]) continue;
    if (kd > limit) break;
    const j = (u / w) | 0, i = u - j * w;
    for (let dj = -1; dj <= 1; dj++) {
      const jj = j + dj;
      if (jj < 0 || jj >= h) continue;
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const v = jj * w + (i + di + w) % w;
        if (!land[v]) continue;
        const c = dj === 0 ? H[j] : di === 0 ? (dj > 0 ? V[j] : V[jj]) : (dj > 0 ? G[j] : G[jj]), nd = kd + c;
        if (nd < dist[v]) { dist[v] = nd; par[v] = u; push(nd, v); }
      }
    }
  }
  return { dist, par };
}

// A straight segment in grid units (x unwrapped) that stays on land.
function los(g, x0, y0, x1, y1) {
  const { w, h, land } = g, n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 3));
  for (let k = 0; k <= n; k++) {
    const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n, i = ((Math.floor(x) % w) + w) % w, j = Math.floor(y);
    if (j < 0 || j >= h || !land[j * w + i]) return false;
  }
  return true;
}
const xy = (g, C) => [(C.lon + 180) / g.d, (LG_N - C.lat) / g.d];
const seg = (g, p, q) => hav(p[0] * g.d - 180, LG_N - p[1] * g.d, q[0] * g.d - 180, LG_N - q[1] * g.d);

// The land route from A to B in km (unrounded), given a run from A; null when there is none.
function pathKm(g, r, A, B) {
  const pa = xy(g, A), pb = xy(g, B);
  if (Math.abs(pb[0] - pa[0]) > g.w / 2) pb[0] += pb[0] < pa[0] ? g.w : -g.w;
  if (los(g, pa[0], pa[1], pb[0], pb[1])) return hav(A.lon, A.lat, B.lon, B.lat);
  const sa = g.cell(A.lon, A.lat), sb = g.cell(B.lon, B.lat);
  if (r.dist[sb] === Infinity) return null;
  const pts = [pb];
  let u = r.par[sb], px = pb[0];
  while (u >= 0 && u !== sa) {
    const j = (u / g.w) | 0;
    let x = u - j * g.w + 0.5;
    x += g.w * Math.round((px - x) / g.w);
    pts.push([x, j + 0.5]); px = x; u = r.par[u];
  }
  const ax = pa[0] + g.w * Math.round((px - pa[0]) / g.w);
  pts.push([ax, pa[1]]);
  const L = pts.length - 1, see = (i, j) => los(g, pts[i][0], pts[i][1], pts[j][0], pts[j][1]);
  let km = 0, i = 0;
  while (i < L) {
    // Gallop out while the segment stays on land, then bisect back to the last point it reaches.
    let lo = i + 1, st = 1;
    while (i + st * 2 <= L && see(i, i + st * 2)) { st *= 2; lo = i + st; }
    let hi = Math.min(i + st * 2, L);
    if (hi > lo && see(i, hi)) lo = hi;
    else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (see(i, m)) lo = m; else hi = m; }
    km += seg(g, pts[i], pts[lo]);
    i = lo;
  }
  return km;
}

/* Every pair the page asks about: cities [{id, lon, lat}], pairs [[a, b]] (a < b by id, both on one landmass).
   Returns Map "a|b" → km (whole km, at least the straight line), 0 where land does not join them within LG_MAX times
   the straight line. One run per city that starts a pair, bounded by its farthest pair's limit. */
function landRoutes(rings, cities, pairs) {
  const g = grid(rings, cities), C = new Map(cities.map((c) => [c.id, c])), by = new Map(), out = new Map();
  for (const [a, b] of pairs) { let L = by.get(a); if (!L) by.set(a, L = []); L.push(b); }
  for (const a of [...by.keys()].sort()) {
    const A = C.get(a), T = by.get(a), st = new Map(T.map((b) => [b, hav(A.lon, A.lat, C.get(b).lon, C.get(b).lat)]));
    const r = run(g, g.cell(A.lon, A.lat), Math.max(...st.values()) * LG_MAX * 1000 + 200000);
    for (const b of T) {
      const s = st.get(b), km = pathKm(g, r, A, C.get(b));
      out.set(a + '|' + b, km === null || km > s * LG_MAX ? 0 : Math.max(Math.round(km), Math.round(s)));
    }
  }
  return out;
}

module.exports = { landRoutes, grid, LG_D, LG_K, LG_MAX };
