#!/usr/bin/env node
/* Builds src/game/20-world/35-state-lines.js, the first-level borders (states, provinces, regions) drawn on the map,
   from Natural Earth GeoJSON (public domain, https://www.naturalearthdata.com), downloaded by hand, never committed:

     node scripts/build-states.mjs ne_50m_admin_1_states_provinces_lines.geojson \
       ne_10m_admin_1_states_provinces_lines.geojson ne_50m_admin_0_boundary_lines_land.geojson

   Admin-1 files: every country's lines, each country from the first file that has it (the 1:50m layer has only a
   few countries; the rest come from 1:10m). A file without ADM0_A3 is the land boundary layer: only the US-Canada
   and US-Mexico borders are kept (by their boxes). Lines that meet end to end are chained, simplified with
   Douglas-Peucker in lon/lat (TOL_NA degrees over North America, where the map is busiest, TOL elsewhere), lines
   shorter than MIN_LEN degrees (a few map px) dropped, and rounded to 2 decimals like COAST_LL. No dependencies. */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const TOL_NA = 0.04, TOL = 0.3, MIN_LEN = 1;
const OUT = fileURLToPath(new URL('../src/game/20-world/35-state-lines.js', import.meta.url));
const files = process.argv.slice(2);
if (!files.length) { console.error('usage: node scripts/build-states.mjs ADMIN1.geojson [...] [BOUNDARY_LINES_LAND.geojson]'); process.exit(1); }

const lines = (g) => !g ? [] : g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
const inNA = ([x, y]) => x >= -170 && x <= -50 && y >= 14 && y <= 75;
// The US land borders: with Canada (49th parallel, the lakes, Maine; Alaska and Yukon/BC) and with Mexico.
const usBorder = ([x, y]) => (x >= -141.1 && x <= -66 && y >= 41 && y <= 70 && !(x > -130 && y > 60)) || (x >= -117.2 && x <= -97 && y >= 25.8 && y <= 32.8);
const raw = [], from = {};
for (const f of files) {
  const g = JSON.parse(readFileSync(f, 'utf8'));
  const adm = (p) => p.ADM0_A3 || p.adm0_a3;
  if (!g.features.some((x) => adm(x.properties))) {
    for (const x of g.features) for (const l of lines(x.geometry)) if (l.every(usBorder)) raw.push(l);
    continue;
  }
  const here = new Set();
  for (const x of g.features) {
    const a = adm(x.properties);
    if (!a || (from[a] && from[a] !== f)) continue;
    here.add(a);
    for (const l of lines(x.geometry)) raw.push(l);
  }
  for (const a of here) from[a] = from[a] || f;
}
for (const a of ['USA', 'CAN', 'MEX', 'AUS', 'BRA']) if (!from[a]) { console.error('no lines for ' + a); process.exit(1); }

// Chain lines whose ends meet where only two ends meet (a junction of three states stays a break).
const key = (q) => q[0].toFixed(4) + ',' + q[1].toFixed(4);
const ends = new Map();
const L = raw.filter((l) => l.length > 1).map((l) => l.map((q) => [q[0], q[1]]));
L.forEach((l, i) => { for (const e of [key(l[0]), key(l[l.length - 1])]) { if (!ends.has(e)) ends.set(e, []); ends.get(e).push(i); } });
const used = new Uint8Array(L.length), chains = [];
for (let i = 0; i < L.length; i++) {
  if (used[i]) continue;
  used[i] = 1; let c = L[i].slice();
  for (const tail of [true, false]) {
    for (;;) {
      const e = key(tail ? c[c.length - 1] : c[0]), at = ends.get(e);
      const j = at.length === 2 ? at.find((k) => !used[k]) : undefined;
      if (j === undefined) break;
      used[j] = 1; let m = L[j]; if (key(m[0]) !== e) m = m.slice().reverse();
      c = tail ? c.concat(m.slice(1)) : m.slice(1).reverse().concat(c);
    }
  }
  chains.push(c);
}

function dp(P, tol) {
  const n = P.length; if (n < 3) return P;
  const keep = new Uint8Array(n), st = [0, n - 1], t2 = tol * tol; keep[0] = keep[n - 1] = 1;
  while (st.length) {
    const b = st.pop(), a = st.pop(), ax = P[a][0], ay = P[a][1], dx = P[b][0] - ax, dy = P[b][1] - ay, l2 = dx * dx + dy * dy || 1e-12;
    let m = -1, md = t2;
    for (let i = a + 1; i < b; i++) {
      let t = ((P[i][0] - ax) * dx + (P[i][1] - ay) * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = ax + t * dx - P[i][0], ey = ay + t * dy - P[i][1], d = ex * ex + ey * ey;
      if (d > md) { md = d; m = i; }
    }
    if (m >= 0) { keep[m] = 1; st.push(a, m, m, b); }
  }
  return P.filter((_, i) => keep[i]);
}
const r2 = (v) => Math.round(v * 100) / 100;
const len = (l) => l.reduce((a, q, i) => i ? a + Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) : 0, 0);
const out = [];
for (const c of chains) {
  if (len(c) < MIN_LEN) continue;
  const tol = c.some(inNA) ? TOL_NA : TOL;
  const s = dp(c, tol).map((q) => [r2(q[0]), r2(q[1])]).filter((q, i, a) => !i || q[0] !== a[i - 1][0] || q[1] !== a[i - 1][1]);
  if (s.length > 1) out.push(s);
}
out.sort((a, b) => a[0][0] - b[0][0] || a[0][1] - b[0][1]);
const pts = out.reduce((a, l) => a + l.length, 0);
const body = '// First-level borders (states, provinces, regions) of every country, and the US land borders: Natural Earth admin-1\n' +
  '// lines (1:50m where it has the country, else 1:10m), simplified, lon/lat polylines. Built by scripts/build-states.mjs.\n' +
  'const STATE_LL=[\n' + out.map((l) => JSON.stringify(l)).join(',\n') + '];\n' +
  'const STATE_LINES=STATE_LL.map(l=>l.map(q=>proj(q[0],q[1])));\n';
writeFileSync(OUT, body);
console.log(`${out.length} lines, ${pts} points (${Object.keys(from).length} countries, ${raw.length} source lines, ${chains.length} chains), ${body.length} bytes -> ${OUT}`);
