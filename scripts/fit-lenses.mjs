#!/usr/bin/env node
// Fits the map's magnifying lenses (LENSES in src/game/20-world/10-projection.js) to where the cities are: crowded
// places get room, oceans and empty land give it up, and the map never folds over itself.
// Plain node, no dependencies: it reads the cities from the source files, so rerun it after adding or moving cities.
//
//   node scripts/fit-lenses.mjs           propose LENSES (prints a line to paste into 10-projection.js)
//   node scripts/fit-lenses.mjs --check   check the LENSES in 10-projection.js: folds, edges and crowding per region
//
// Options: --lenses N (most lenses, default 20), --gap PX (two cities closer than this are crowded, default 16),
// --jmin F (how far any spot may be squeezed, as a share of its plain size; default 0.3), --fresh (start from no lenses),
// --weight K=F[,K=F] (crowding in a region or country counts F times: AM=2, or US=3,CA=2), --only (add and
// tune only lenses over the weighted places, so the rest of the map keeps its lenses as they are).
// After pasting new lenses, bump MAP_V there too (saved cameras are in map px) and run the tests.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
const WI = process.argv.indexOf('--weight'), REGW = WI > 0 ? Object.fromEntries(process.argv[WI + 1].split(',').map((s) => s.split('=')).map(([k, v]) => [k, +v])) : {};
const SHRINK = 2000, FLOOR = 0.85, CHECK = process.argv.includes('--check'), MAXL = arg('--lenses', 20), GAP = arg('--gap', 16), REPORT = 14;

// The plain projection, as in 10-projection.js (checked, so the two cannot drift apart unnoticed).
const PROJ = read('src/game/20-world/10-projection.js');
if (!PROJ.includes('(lon+180)/360*W,(84-lat)*6.4')) throw new Error('proj0() changed: update scripts/fit-lenses.mjs');
const [, W, H] = read('src/game/10-catalog/10-economy.js').match(/const W=(\d+), H=(\d+)/).map(Number);
const p0 = (lon, lat) => [(lon + 180) / 360 * W, (84 - lat) * 6.4];
const SX = W / 360, SY = 6.4;

// Cities: lon/lat from 40-city-coords.js, population weight and region from 50-cities.js (plus 48-cities-asia.js,
// which holds both for Asia's regional capitals).
const LL = {};
for (const m of (read('src/game/20-world/40-city-coords.js') + read('src/game/20-world/48-cities-asia.js')).matchAll(/^\s*"([a-z0-9]+)":\[(-?[\d.]+),\s*(-?[\d.]+)\]/gm)) LL[m[1]] = [+m[2], +m[3]];
const CITIES = [];
for (const m of (read('src/game/20-world/50-cities.js') + read('src/game/20-world/48-cities-asia.js')).matchAll(/^\s*\{id:'([a-z0-9]+)'([^\n]*)/gm)) {
  const q = LL[m[1]]; if (!q) continue;
  const P = +((m[2].match(/\bP:([\d.]+)/) || [])[1] || 10), reg = (m[2].match(/\breg:'([A-Z]+)'/) || [])[1] || '?', land = (m[2].match(/\bland:'([a-z0-9]+)'/) || [])[1], cc = (m[2].match(/\bcc:'([A-Z]+)'/) || [])[1];
  const [x, y] = p0(q[0], q[1]);
  CITIES.push({ id: m[1], lon: q[0], lat: q[1], P, reg, land, x0: x, y0: y, w: Math.log2(2 + P), rw: REGW[cc] || REGW[reg] || 1 });
}
const N = CITIES.length;
// Display nudges (CITY_NUDGE in 50-cities.js) count for the landmass check, as in the game.
const NUDGE = {};
for (const m of (read('src/game/20-world/50-cities.js').match(/const CITY_NUDGE=\{([\s\S]*?)\n\};/) || ['', ''])[1].matchAll(/^\s*([a-z0-9]+):\[(-?[\d.]+),\s*(-?[\d.]+)\]/gm)) NUDGE[m[1]] = [+m[2], +m[3]];
// Landmasses (20-landmasses.js): every city must stay inside its own outline (tests/game.test.js), whose edges are straight
// in map px, so a lens that bends the coast near a city can push it into the sea.
const LANDS = {};
for (const m of read('src/game/20-world/20-landmasses.js').matchAll(/\{id:'([a-z0-9]+)'[^\n]*?ll:\[(\[[^\n]*\])\]\}/g)) LANDS[m[1]] = JSON.parse(`[${m[2]}]`).map(([lo, la]) => p0(lo, la));
function inPoly(x, y, pts) {
  let ins = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins; }
  return ins;
}
const offLand = (LS) => {
  const pp = {}, off = [];
  for (const c of CITIES) {
    if (!LANDS[c.land]) continue;
    const pts = pp[c.land] || (pp[c.land] = LANDS[c.land].map(([x, y]) => projWith(LS, x, y))), q = projWith(LS, c.x0, c.y0), n = NUDGE[c.id] || [0, 0];
    if (!inPoly(q[0] + n[0], q[1] + n[1], pts)) off.push(c.id);
  }
  return off;
};
// Cities off their outline both on the plain map and with the lenses in 10-projection.js are the outline's problem
// (20-landmasses.js), not the lenses'.
let OFF0 = null;
const off0 = () => OFF0 || (OFF0 = ((cur) => new Set(offLand([]).filter((id) => cur.includes(id))))(offLand(prep(currentLenses()))));

// Lenses: Gaussian displacements in plain map px, wrapped around the date line like the game's proj().
const prep = (L) => L.map((l) => { const q = p0(l.lon, l.lat); return { ...l, x: q[0], y: q[1] }; });
function projWith(LS, x0, y0) {
  let dx = 0, dy = 0;
  for (const L of LS) { let ex = x0 - L.x; ex -= W * Math.round(ex / W); const ey = y0 - L.y, f = L.m * Math.exp(-(ex * ex + ey * ey) / (L.r * L.r)); dx += ex * f; dy += ey * f; }
  return [x0 + dx, y0 + dy];
}

// Crowding: every pair closer than gap px, weighted by the smaller city's size.
function crowd(LS, gap, by) {
  const X = new Float64Array(N), Y = new Float64Array(N), cell = new Map();
  for (let i = 0; i < N; i++) { const c = CITIES[i], q = projWith(LS, c.x0, c.y0); X[i] = ((q[0] % W) + W) % W; Y[i] = q[1]; }
  const G = Math.ceil(W / gap), key = (gx, gy) => (((gx % G) + G) % G) * 8192 + gy + 4096;
  for (let i = 0; i < N; i++) { const k = key(Math.floor(X[i] / gap), Math.floor(Y[i] / gap)); (cell.get(k) || cell.set(k, []).get(k)).push(i); }
  let cost = 0, pairs = 0; const per = by ? {} : null;
  for (let i = 0; i < N; i++) {
    const gx = Math.floor(X[i] / gap), gy = Math.floor(Y[i] / gap);
    for (let ax = -1; ax <= 1; ax++) for (let ay = -1; ay <= 1; ay++) {
      const list = cell.get(key(gx + ax, gy + ay));
      if (!list) continue;
      for (const j of list) {
        if (j <= i) continue;
        let dx = X[i] - X[j]; dx -= W * Math.round(dx / W); const d = Math.hypot(dx, Y[i] - Y[j]);
        if (d >= gap) continue;
        pairs++; cost += Math.min(CITIES[i].w, CITIES[j].w) * Math.max(CITIES[i].rw, CITIES[j].rw) * (gap - d) ** 2;
        if (by) { const r = CITIES[i].reg === CITIES[j].reg ? CITIES[i].reg : CITIES[i].reg + '/' + CITIES[j].reg; per[r] = (per[r] || 0) + 1; }
      }
    }
  }
  // A city whose surroundings shrink below their plain size costs too: room comes out of oceans and empty land.
  let shrunk = 0;
  for (let i = 0; i < N; i++) {
    const c = CITIES[i], A = projWith(LS, c.x0, c.y0), B = projWith(LS, c.x0 + 1, c.y0), C = projWith(LS, c.x0, c.y0 + 1);
    const sc = Math.sqrt(Math.max(0, (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])));
    if (sc < 1) shrunk++; if (sc < FLOOR) cost += SHRINK * c.w * (FLOOR - sc) ** 2;
  }
  return { cost, pairs, per, X, Y, shrunk };
}

// Folds: on a lon/lat grid, x must grow with lon, y must fall with lat, and no cell may turn over (Jacobian > jmin).
function folds(LS, step, jmin) {
  let min = Infinity, at = null, bad = 0, ymin = Infinity, ymax = -Infinity;
  for (let la = -72; la <= 84; la += step) {
    for (let lo = -180; lo < 180; lo += step) {
      const a = p0(lo, la), A = projWith(LS, a[0], a[1]), b = p0(lo + step, la), B = projWith(LS, b[0], b[1]), c = p0(lo, la - step), C = projWith(LS, c[0], c[1]);
      const jx = (B[0] - A[0]) / (step * SX), jy = (C[1] - A[1]) / (step * SY);
      const j = ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])) / (step * step * SX * SY);
      const m = Math.min(jx, jy, j);
      if (m < min) { min = m; at = [lo, la]; }
      if (m <= 0) bad++;
      if (la === 84) ymin = Math.min(ymin, A[1]);
      if (la <= -72 + step) ymax = Math.max(ymax, A[1]);
    }
  }
  return { min, at, bad, ymin, ymax };
}

// Room per region: the map area of each region's bounding box, against the plain projection.
const BOXES = { 'US east': [-90, 30, -70, 45], 'US west': [-125, 30, -100, 49], Mexico: [-117, 15, -87, 32], Canada: [-130, 45, -55, 55], Caribbean: [-90, 8, -60, 25],
  Brazil: [-55, -30, -35, -5], Europe: [-10, 36, 30, 60], Nigeria: [2, 4, 15, 14], Gulf: [45, 20, 60, 30], India: [68, 8, 90, 32], 'China east': [105, 20, 125, 42], Japan: [129, 31, 146, 45],
  Russia: [30, 50, 140, 70], Australia: [113, -40, 154, -10], Atlantic: [-60, 0, -15, 45], Pacific: [-180, 0, -130, 50] };
function area(LS, b) {
  let a = 0; const s = 1;
  for (let lo = b[0]; lo < b[2]; lo += s) for (let la = b[1]; la < b[3]; la += s) {
    const q = (o, l) => { const z = p0(o, l); return projWith(LS, z[0], z[1]); };
    const A = q(lo, la), B = q(lo + s, la), C = q(lo, la + s);
    a += Math.abs((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]));
  }
  return a / ((b[2] - b[0]) * (b[3] - b[1]) * SX * SY);
}

function currentLenses() {
  const m = PROJ.match(/const LENSES=\[([\s\S]*?)\];/);
  return (m[1].replace(/\/\/[^\n]*/g, '').match(/\{[^}]*\}/g) || []).map((s) => {
    const o = {}; for (const [, k, v] of s.matchAll(/(\w+):(-?[\d.]+)/g)) o[k] = +v; return o;
  });
}
const fmt = (L) => `{lon:${+L.lon.toFixed(1)},lat:${+L.lat.toFixed(1)},r:${Math.round(L.r)},m:${+L.m.toFixed(2)}}`;

function report(name, raw) {
  const LS = prep(raw), c = crowd(LS, REPORT, true), f = folds(LS, 0.25, 0);
  console.log(`${name}: ${raw.length} lenses, ${N} cities, ${c.pairs} pairs closer than ${REPORT} px, ${c.shrunk} cities on shrunk ground`);
  console.log('  per region:', Object.entries(c.per).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
  const off = offLand(LS);
  console.log(`  off their landmass: ${off.length ? off.join(', ') : 'none'}${off0().size ? ` (the outline's own problem, off with or without lenses: ${[...off0()].join(', ')})` : ''}`);
  console.log(`  folds: ${f.bad} grid cells turn over (0.25 deg grid), smallest stretch ${f.min.toFixed(3)} at ${f.at}; top edge y ${f.ymin.toFixed(0)}, bottom ${f.ymax.toFixed(0)} of ${H}`);
  console.log('  room (area against the plain map):', Object.entries(BOXES).map(([k, b]) => `${k} ${area(LS, b).toFixed(2)}`).join(', '));
  return { c, f };
}

if (CHECK) {
  const { f } = report('LENSES in 10-projection.js', currentLenses());
  process.exit(f.bad || offLand(prep(currentLenses())).some((id) => !off0().has(id)) ? 1 : 0);
}

// The fit starts from the lenses in 10-projection.js (or none, with --fresh) and:
// 1. weakens whichever lens folds the map until nothing turns over;
// 2. adds a wide lens on every dense region, then a small one on every crowded city, each kept only if it helps;
// 3. tunes every lens's centre, radius and strength in turn (pattern search), drops lenses that faded to nothing.
// "Helps" is the weighted crowding of every pair of cities closer than --gap px; the map must stay unfolded (every
// lon/lat cell keeps at least JMIN of its size in each direction) and on the page.
const JMIN = arg('--jmin', 0.3), TOP = -50, BOT = H;
const ok = (raw) => { const f = folds(prep(raw), 1, JMIN); return f.min >= JMIN && f.ymin >= TOP && f.ymax <= BOT; };
// A city off its landmass costs as much as a few hundred crowded pairs, more the further out it is.
const segDist = (x, y, [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - ax - t * dx, y - ay - t * dy); };
function landPen(LS) {
  const pp = {}; let pen = 0;
  for (const c of CITIES) {
    if (!LANDS[c.land] || off0().has(c.id)) continue;
    const pts = pp[c.land] || (pp[c.land] = LANDS[c.land].map(([x, y]) => projWith(LS, x, y))), q = projWith(LS, c.x0, c.y0), n = NUDGE[c.id] || [0, 0], x = q[0] + n[0], y = q[1] + n[1];
    if (inPoly(x, y, pts)) continue;
    let d = Infinity; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) d = Math.min(d, segDist(x, y, pts[j], pts[i]));
    pen += 50000 * (1 + d);
  }
  return pen;
}
const cost = (raw) => { const LS = prep(raw); return crowd(LS, GAP, false).cost + landPen(LS); };
const STEPS = { lon: 4, lat: 3, r: 0.3, m: 0.2 };
const LIM = { r: [12, 260], m: [0, 1.6], lat: [-60, 80] };
function tune(raw, k, rounds = 3) {
  let best = cost(raw);
  for (let round = 0; round < rounds; round++) {
    for (const p of ['m', 'r', 'lon', 'lat']) {
      for (let t = 0; t < 8; t++) {
        let pick = null;
        for (const dir of [1, -1]) {
          const L = { ...raw[k] }, s = STEPS[p] / 2 ** round;
          L[p] = p === 'r' ? L.r * (dir > 0 ? 1 + s : 1 / (1 + s)) : L[p] + dir * s;
          if (LIM[p] && (L[p] < LIM[p][0] || L[p] > LIM[p][1])) continue;
          if (p === 'lon') L.lon = ((L.lon + 540) % 360) - 180;
          if (ONLY && !mine(L)) continue;
          const cand = raw.slice(); cand[k] = L;
          const c = cost(cand);
          if (c < best - 1e-6 && (!pick || c < pick.c) && ok(cand)) pick = { c, cand };
        }
        if (!pick) break;
        best = pick.c; raw = pick.cand;
      }
    }
  }
  return { raw, best };
}
// Every city's weighted neighbours within rad plain px.
function density(rad) {
  const s = new Float64Array(N);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    let dx = CITIES[i].x0 - CITIES[j].x0; dx -= W * Math.round(dx / W);
    const d2 = dx * dx + (CITIES[i].y0 - CITIES[j].y0) ** 2; if (d2 < rad * rad) s[i] += CITIES[j].w * CITIES[j].rw * Math.exp(-d2 / (rad * rad / 4));
  }
  return s;
}
const t0 = Date.now(), log = (...a) => console.error(...a);
// With --only, a lens belongs to the region of the city nearest its centre.
const ONLY = process.argv.includes('--only');
const mine = (l) => {
  if (!ONLY) return true;
  const q = p0(l.lon, l.lat); let best = null, bd = Infinity;
  for (const c of CITIES) { let dx = c.x0 - q[0]; dx -= W * Math.round(dx / W); const d = dx * dx + (c.y0 - q[1]) ** 2; if (d < bd) { bd = d; best = c; } }
  return best.rw > 1;
};
const before = currentLenses();
report('Before', before);
let raw = process.argv.includes('--fresh') ? [] : before.map((l) => ({ lon: l.lon, lat: l.lat, r: l.r, m: l.m }));
// 1. Unfold.
for (let n = 0; n < 200; n++) {
  const f = folds(prep(raw), 1, JMIN);
  if (f.min >= JMIN && f.ymin >= TOP && f.ymax <= BOT) break;
  const q = f.min < JMIN ? p0(f.at[0], f.at[1]) : null;
  let k = 0, top = -1;
  raw.forEach((l, i) => { const c = p0(l.lon, l.lat), d2 = q ? (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2 : 0, g = l.m * Math.exp(-d2 / (l.r * l.r)) * (q ? 1 : l.r); if (g > top) { top = g; k = i; } });
  raw[k] = { ...raw[k], m: raw[k].m * 0.92 };
}
let cur = cost(raw);
log(`start: ${raw.length} lenses, crowding ${cur.toFixed(0)}`);
const tryAdd = (L, why) => {
  const cand = raw.concat([L]); if (!ok(cand)) return;
  const t = tune(cand, cand.length - 1, 3);
  if (t.best < cur * 0.99) { raw = t.raw; cur = t.best; log(`  + ${why}: ${fmt(raw[raw.length - 1])}, crowding ${cur.toFixed(0)}`); }
};
// 2a. Dense regions, widest first.
for (const rad of [160, 90, 45]) {
  const s = density(rad), used = [];
  const order = [...s.keys()].sort((a, b) => s[b] - s[a]);
  for (const i of order) {
    if (raw.length >= MAXL) break;
    const C = CITIES[i];
    if (ONLY && C.rw <= 1) continue;
    if (s[i] < 8 * Math.log2(12) || used.some((u) => Math.hypot(u.x0 - C.x0, u.y0 - C.y0) < rad)) continue;
    used.push(C);
    if (raw.some((l) => { const c = p0(l.lon, l.lat); return Math.hypot(c[0] - C.x0, c[1] - C.y0) < rad / 2 && l.r > rad / 2; })) continue;
    tryAdd({ lon: C.lon, lat: C.lat, r: rad, m: 0.3 }, `region around ${C.id} (${rad} px)`);
  }
}
// 2b. Crowded cities.
const tried = [];
for (let n = 0; raw.length < MAXL && n < MAXL * 3; n++) {
  const c = crowd(prep(raw), GAP, false), score = new Float64Array(N);
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    let dx = c.X[i] - c.X[j]; dx -= W * Math.round(dx / W); const d = Math.hypot(dx, c.Y[i] - c.Y[j]);
    if (d < GAP) { const s = Math.min(CITIES[i].w, CITIES[j].w) * Math.max(CITIES[i].rw, CITIES[j].rw) * (GAP - d) ** 2; score[i] += s; score[j] += s; }
  }
  let bi = -1;
  for (let i = 0; i < N; i++) if (score[i] && (!ONLY || CITIES[i].rw > 1) && !tried.some((t) => Math.hypot(t.lon - CITIES[i].lon, t.lat - CITIES[i].lat) < 4) && (bi < 0 || score[i] > score[bi])) bi = i;
  if (bi < 0) break;
  tried.push(CITIES[bi]);
  tryAdd({ lon: CITIES[bi].lon, lat: CITIES[bi].lat, r: 30, m: 0.3 }, `crowd at ${CITIES[bi].id}`);
}
// 3. Tune everything, twice, and drop what faded.
for (let pass = 0; pass < 2; pass++) for (let k = 0; k < raw.length; k++) { if (!mine(raw[k])) continue; const t = tune(raw, k, 3); raw = t.raw; cur = t.best; }
raw = raw.filter((l) => l.m >= 0.05);
raw.sort((a, b) => a.lon - b.lon);
report('After', raw);
console.log(`\nconst LENSES=[\n${raw.map((l) => ' ' + fmt(l) + ',').join('\n')}\n];`);
log(`(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
