// Land routes (#527): how long fiber between two cities really runs over land, on a grid made from the game's own
// coastline (COAST_LL, Natural Earth 1:50m). Used by scripts/land-routes.js, which writes the answers into the page
// (src/game/20-world/68-land-routes.js): the game itself never builds the grid.
//
// The model:
// - A grid of LG_D degrees (0.5°: about 55 km) between LG_N and LG_S. A cell is land when any of its LG_K × LG_K sample
//   points lies inside a coastline ring, so narrow land (Panama, the Sinai, the Malay peninsula, the Bosporus) stays
//   joined; a cell with a city in it is land too. A few straits and lakes are set by hand (LG_JOIN, LG_CUT,
//   LG_WATER).
// - One Dijkstra from each city over land cells, 8 neighbours, each step its great-circle length in whole metres
//   (ties go to the lower cell number, so every run gives the same path).
// - The path to each other city is pulled tight: from each corner, the furthest point further along that a straight
//   segment reaches over land only. A route that is land all the way is the straight line itself.
// - Its length is the sum of the segments' great-circle lengths, never less than the straight line.
const LG_D = 0.5, LG_K = 3, LG_N = 84, LG_S = -60;
// Beyond this many times the straight line, a route is written as none: the game never sells one that long.
const LG_MAX = 2;
// Narrow water the grid would get wrong at its size, as [lon, lat] lines. Joins: real fibre crosses there, so the land
// on both sides is joined. Cuts: no land route crosses, though the cells on both shores touch.
const LG_JOIN = [
  [[15.55, 38.19], [15.66, 38.24]], // the Strait of Messina, 3 km: Sicily's fibre crosses to Calabria
];
const LG_CUT = [
  [[55.4, 26.25], [56.2, 26.62], [56.75, 26.45], [57.05, 25.9], [57.4, 25.2]], // the Strait of Hormuz: Iran is not Arabia
  [[41.9, 15.6], [42.5, 14.5], [42.95, 13.6], [43.35, 12.75], [43.6, 12.3], [44.3, 11.9]], // Bab-el-Mandeb and the Red Sea's narrows: Yemen is not Eritrea or Djibouti
  [[-6.2, 36.0], [-5.6, 35.95], [-5.0, 36.0]], // the Strait of Gibraltar: Spain is not Morocco
  [[48.75, 29.95], [48.6, 29.6], [49.5, 28.6], [50.6, 27.4], [51.8, 26.6], [53.5, 26.2], [55.4, 26.25]], // the Persian Gulf: round by Basra
  [[34.2, 27.6], [34.45, 28.1], [34.65, 28.7], [34.85, 29.35]], // the Gulf of Aqaba: round its head
  [[34.0, 27.5], [33.5, 28.3], [32.9, 29.0], [32.6, 29.8]], // the Gulf of Suez: round by Suez
  [[-58.5, -33.6], [-58.1, -34.3], [-57.2, -34.8], [-56.0, -35.2], [-55.0, -35.5]], // the Río de la Plata: round by Fray Bentos
  [[-47.8, -0.4], [-48.9, -0.9], [-49.8, -0.2], [-50.6, 0.3], [-51.6, -0.6], [-52.6, -1.5], [-54.5, -2.4]], // the Amazon mouth: no bridge
  [[103.8, 51.6], [104.6, 51.7], [105.6, 52.4], [106.8, 53.0], [108.3, 54.0], [109.4, 55.5]], // Lake Baikal
  [[29.3, -3.4], [29.4, -4.6], [29.6, -5.8], [30.1, -6.8], [30.6, -7.6], [31.0, -8.6]], // Lake Tanganyika
  [[34.0, -9.6], [34.3, -10.8], [34.5, -12.0], [34.5, -13.0], [34.8, -14.2]], // Lake Malawi
];
// Big lakes and inland seas the coastline leaves out, as rough rings: a cell mostly inside one is water.
const LG_WATER = [
  [[47.0, 44.8], [49.0, 46.6], [51.5, 47.0], [53.2, 46.7], [53.0, 45.3], [51.3, 44.5], [50.3, 44.3], [51.3, 43.2], [52.7, 42.5], [52.9, 41.0], [53.0, 40.0], [53.9, 39.0], [53.9, 37.4], [51.0, 36.7], [49.0, 37.6], [48.9, 38.4], [49.3, 39.6], [49.6, 40.3], [50.3, 40.4], [49.3, 40.8], [48.6, 41.8], [47.6, 42.9], [47.5, 43.9]], // the Caspian
  [[-92.0, 46.7], [-89.5, 48.0], [-88.2, 48.9], [-86.5, 48.7], [-84.8, 47.5], [-84.6, 46.5], [-86.5, 46.4], [-88.5, 47.2], [-90.5, 46.6]], // Superior
  [[-87.8, 41.7], [-87.5, 43.5], [-87.6, 44.9], [-86.2, 45.9], [-85.0, 45.9], [-85.6, 44.8], [-86.3, 43.5], [-86.5, 42.2]], // Michigan
  [[-84.6, 45.8], [-83.5, 46.1], [-81.0, 46.0], [-80.0, 45.0], [-81.3, 44.3], [-81.7, 43.3], [-82.4, 43.0], [-83.4, 43.9], [-83.3, 44.8], [-84.0, 45.5]], // Huron
  [[-83.4, 41.7], [-81.5, 41.6], [-79.2, 42.5], [-78.9, 42.9], [-80.5, 42.6], [-82.5, 42.0]], // Erie
  [[-79.8, 43.3], [-79.2, 43.4], [-77.0, 43.3], [-76.2, 43.5], [-76.3, 44.1], [-77.5, 44.0], [-79.4, 43.7]], // Ontario
  [[31.6, -0.3], [33.0, 0.4], [34.1, 0.0], [34.2, -1.0], [33.5, -2.1], [32.6, -2.6], [31.7, -1.8], [31.8, -1.0]], // Victoria
  [[29.9, 60.0], [31.3, 59.9], [32.9, 60.5], [32.6, 61.2], [31.5, 61.6], [30.3, 61.3], [30.0, 60.6]], // Ladoga
];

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
  // A line of cells, thick enough that no diagonal step slips past it.
  const line = (pts, v) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / d * 8) + 1;
      for (let k = 0; k <= n; k++) {
        const lon = x0 + (x1 - x0) * k / n, lat = y0 + (y1 - y0) * k / n;
        for (const [dx, dy] of [[0, 0], [d / 2, 0], [0, d / 2]]) land[cell(lon + dx, lat + dy)] = v;
      }
    }
  };
  for (const L of LG_JOIN) line(L, 1);
  for (const L of LG_CUT) line(L, 0);
  const inRing = (x, y, r) => { let o = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const P = r[i], Q = r[j]; if ((P[1] > y) !== (Q[1] > y) && x < (Q[0] - P[0]) * (y - P[1]) / (Q[1] - P[1]) + P[0]) o = !o; } return o; };
  for (const r of LG_WATER) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (let lat = Math.floor(y0 / d) * d; lat < y1; lat += d) for (let lon = Math.floor(x0 / d) * d; lon < x1; lon += d) {
      let n = 0;
      for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) if (inRing(lon + (a + 0.5) * d / k, lat + (b + 0.5) * d / k, r)) n++;
      if (n * 2 > k * k) land[cell(lon + d / 2, lat + d / 2)] = 0;
    }
  }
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
