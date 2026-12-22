#!/usr/bin/env node
// Performance benchmark on a very large network (tests/fixtures/big-network.json).
//
//   node scripts/perf-bench.js                                  time this checkout
//   node scripts/perf-bench.js --base-ref origin/main           compare main with this checkout (builds main's page)
//   node scripts/perf-bench.js --base OLD.html                  compare a built page (e.g. a release's) with this checkout
//   node scripts/perf-bench.js --base OLD.html --md out.md --summary "$GITHUB_STEP_SUMMARY"
//   node scripts/perf-bench.js --save my-export.json --base OLD.html    a player's save (plain or exported from the menu)
//   node scripts/perf-bench.js --huge --base-ref origin/main             on tests/fixtures/huge-network.json (perf-fixture.js --huge)
//   node scripts/perf-bench.js --base OLD.html --browser        also in real Chromium, as a desktop and as a phone
//   node scripts/perf-bench.js --base OLD.html --webkit         also in WebKit (Safari, every iPhone browser)
//
// Both versions load the same save in one process and are timed in alternating turns, so a busy machine slows
// them equally. Each number is the median of several runs. It also says whether both versions route the save's
// traffic identically, which catches unintended gameplay changes in a "pure speed" PR.
// Headless (jsdom, a recording canvas): it measures our JavaScript, not the browser's painting. --browser adds the
// same workloads in Chromium (scripts/perf-browser.js), where DOM work, layout and canvas drawing are real.
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('../tests/harness');

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.join(__dirname, '..');
const page = require('./lib/page');
const { lit } = require('./lib/js-literal');
// Pages as files: the browser run opens them from disk.
const HEAD = opt('--head', null) || page.pageFile();
const BASE = opt('--base', null) || (opt('--base-ref', null) && (() => {
  const f = path.join(require('node:os').tmpdir(), `tubes-base-${process.pid}.html`);
  fs.writeFileSync(f, page.assembleRef(opt('--base-ref', null)));
  return f;
})());
const RUNS = +opt('--runs', 15);
// A plain save, or a file from the in-game "Export save", which wraps it as {app, version, exported, S}.
const RAW = JSON.parse(fs.readFileSync(opt('--save', path.join(ROOT, 'tests', 'fixtures', args.includes('--huge') ? 'huge-network.json' : 'big-network.json')), 'utf8'));
const SAVE = JSON.stringify(RAW && RAW.app === 'series-of-tubes' && RAW.S ? RAW.S : RAW);

// What we time. Each body runs inside the game page; panels render two selections in turn, so nothing can be
// skipped as "unchanged" and every run does the same work.
const METRICS = [
  ['compute', 'Routing: compute()', 'compute()'],
  ['day', 'One game day: dayTick()', 'S.nextFail=S.day+99;S.nextEvent=S.day+99;dayTick()'],
  ['action', 'An action: after()', 'after()'],
  ['panels', 'Side panel and left list', "for(const f of [true,false]){UI.sel={type:'city',id:f?'fra':'ams'};UI.tab=f?'peer':'up';UI.left=f?'nets':'noc';UI.leftOpen=true;renderPanel();renderLeft();}"],
  ['dash', 'NOC dashboard tabs', "$('dash').hidden=false;for(const k of ['overview','money','conn','traffic','infra','links','routers','cust']){UI.dtab=k;renderDash();}$('dash').hidden=true"],
  ['map', 'Map at three zoom levels', "for(const z of [1,3.2,7]){cam.x=CITY.fra.x;cam.y=CITY.fra.y;cam.z=z;draw(0);}"],
  // The NOC intern runs every order, every day: one shift, its recomputes included (hired here if the save has none).
  ['ops', "The NOC intern's shift: opsDay()", "if(!S.ops.intern){S.ops.intern='tracy';S.ops.hired=S.day;for(const k in S.ops.on)S.ops.on[k]=true;S.ops.floor=0;for(const k in S.ops.cap)S.ops.cap[k]=0;}S.cash=1e9;opsDay(S.day)"],
  // A day as it is played: its routing in the route worker, and only the time it holds the page counted (what a player
  // feels as a hitch). Chromium only: jsdom has no Worker. See perf-browser.js.
  ['play', 'One game day in play: page time only', null, { play: true }],
];

function open(file) {
  const { ev, errors, dom } = load({ file, seed: 777 });
  ev(`S=migrate(JSON.parse(${lit(SAVE)}));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();compute();renderAll();`);
  const time = (body) => ev(`(()=>{const t=performance.now();${body};return performance.now()-t;})()`);
  // What the network carries, to tell a pure speed-up from a change in how traffic is routed.
  const outcome = () => ev(`(()=>{compute();const r=[R.served,R.demand,R.reach,R.peered,JSON.stringify(R.egT),...Object.keys(R.citySrv).sort().map(c=>R.citySrv[c]),...S.links.map(l=>R.load[l.id]||0)];
    return r.map(x=>typeof x==='number'?x.toFixed(6):x).join('|');})()`);
  const size = JSON.parse(ev("JSON.stringify({pops:Object.keys(S.pops).length,links:S.links.length,pni:S.pni.length,caches:S.caches.length,customers:S.biz.length,ix:Object.keys(S.ixp).length})"));
  return { ev, errors, time, outcome, size, dom };
}

const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const ms = (x) => x == null ? '–' : x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2);

(async () => {
const head = open(HEAD), base = BASE ? open(BASE) : null;
const sameOutcome = base ? base.outcome() === head.outcome() : null;
const res = {};
for (const [k, , body, o] of METRICS) {
  if (o && o.play) { res[k] = { head: null, base: null, samples: null }; continue; }
  const h = [], b = [];
  for (const v of [head, base].filter(Boolean)) { v.time(body); v.time(body); }   // warm up
  for (let i = 0; i < RUNS; i++) {
    // Alternate who goes first, so drift over the run lands on both sides.
    if (base && i % 2) { b.push(base.time(body)); h.push(head.time(body)); } else { h.push(head.time(body)); if (base) b.push(base.time(body)); }
  }
  res[k] = { head: median(h), base: base ? median(b) : null, samples: { head: h, base: base ? b : null } };
}
const errs = [...head.errors, ...(base ? base.errors : [])];
const browser = args.includes('--browser') ? await require('./perf-browser').runBrowser({ head: HEAD, base: BASE, save: SAVE, metrics: METRICS, runs: RUNS, exe: opt('--chrome', process.env.PERF_CHROME) }) : null;
const webkit = args.includes('--webkit') ? await require('./perf-browser').runBrowser({ head: HEAD, base: BASE, save: SAVE, metrics: METRICS, runs: RUNS, engine: 'webkit' }) : null;

const { mannWhitneyP } = require('./perf-stats');
const pOf = (r) => (r.samples && r.samples.base ? mannWhitneyP(r.samples.head, r.samples.base) : 1);
const verdict = (r, noise = 2) => {
  if (r.base == null || r.head == null) return '';
  const ratio = r.head / (r.base || 1e-9);
  if (Math.abs(r.head - r.base) < noise || pOf(r) >= 0.01) return '≈';
  if (ratio >= 1.5) return '🔴 slower';
  if (ratio >= 1.15) return '⚠️ slower';
  if (ratio <= 0.85) return '🟢 faster';
  return '≈';
};
const pct = (r) => r.base == null || r.head == null ? '' : `${r.head >= r.base ? '+' : ''}${(((r.head - r.base) / (r.base || 1e-9)) * 100).toFixed(0)}%`;
const pTxt = (r) => { if (r.base == null || r.head == null) return ''; const p = pOf(r); return p < 0.001 ? '<0.001' : p.toFixed(p < 0.1 ? 3 : 2); };
// One table per environment, all the same shape. `noise` is the absolute floor below which nothing counts.
const table = (res, noise) => (base ? '| What | Base | This PR | Change | p | |\n|---|--:|--:|--:|--:|---|\n' : '| What | Time |\n|---|--:|\n') +
  METRICS.map(([k, label]) => { const r = res[k]; return base ? `| ${label} | ${ms(r.base)} | ${ms(r.head)} | ${pct(r)} | ${pTxt(r)} | ${verdict(r, noise)} |` : `| ${label} | ${ms(r.head)} |`; }).join('\n') + '\n';
const slowIn = (res, noise) => METRICS.filter(([k]) => /slower/.test(verdict(res[k], noise))).map(([, l]) => l);

const s = head.size;
let md = `## Performance on a big network\n\n${s.pops} POPs · ${s.links} links · ${s.pni} PNIs · ${s.caches} cache boxes · ${s.ix} IX ports · ${s.customers} customers. Median of ${RUNS} runs, in milliseconds.\n\n`;
md += `### Headless (jsdom)\n\nOur JavaScript only: jsdom has no layout and its DOM is far slower than a browser's, so trust the routing rows most here. It has no Worker either: a day in play is timed in Chromium only.\n\n` + table(res, 2);
const slow = base ? slowIn(res, 2) : [];
const ENGINES = [['Chromium', browser], ['WebKit', webkit]].filter(([, b]) => b);
const about = (eng, p) => eng === 'WebKit'
  ? (p.key === 'phone' ? "A 402×874 iPhone screen at 3× pixel density, at this machine's full CPU speed (WebKit cannot slow it down)." : 'A 1280×800 window at full speed.') + ' The engine of Safari and of every browser on iPhone and iPad; it cannot force a garbage collection between runs and its clock counts whole milliseconds, so expect more noise and trust the bigger rows.'
  : (p.key === 'phone' ? 'A 390×844 screen at 3× pixel density, with the CPU slowed down 4× like a mid-range Android.' : 'A 1280×800 window at full speed.');
for (const [eng, browser] of ENGINES) for (const p of require('./perf-browser').profilesFor(browser.engine)) {
  // The map row is the whole frame, up to a pixel read back from the surface that drew it; say which one that was.
  const mp = browser.profiles[p.key].maps, mapName = (m) => (!m || !m.length ? 'no map' : m.map((x) => (x === 'gl' ? 'WebGL' : '2D canvas')).join(' then '));
  const drew = mp ? ` The map was drawn with ${base ? `${mapName(mp.base)} (base) and ${mapName(mp.head)} (this PR)` : mapName(mp.head)}; its row waits for that surface to finish.` : '';
  md += `\n### ${eng} ${browser.version}: ${p.key === 'phone' ? 'phone' : 'desktop'}\n\n${about(eng, p)} Real DOM, layout and canvas.${drew}\n\n` + table(browser.profiles[p.key], 2 * p.rate);
  if (base) slow.push(...slowIn(browser.profiles[p.key], 2 * p.rate).map((l) => `${l} (${eng} ${p.key})`));
}
if (base) {
  md += `\n${sameOutcome ? '✅ Routing results are identical to the base.' : '⚠️ Routing results differ from the base: traffic is carried differently. Expected if this PR changes gameplay; a bug if it only promises to be faster.'}\n`;
  md += slow.length ? `\n**Slower:** ${slow.join(', ')}. Please explain or fix before merging.\n` : '\nNo slowdowns beyond noise.\n';
}
for (const [where, list] of [['', errs], [' in Chromium', browser ? browser.errors : []], [' in WebKit', webkit ? webkit.errors : []]]) {
  if (list.length) md += `\n⚠️ Page errors${where} while benchmarking:\n\n${list.slice(0, 5).map((e) => '- `' + String(e).slice(0, 200).replace(/`/g, "'") + '`').join('\n')}\n`;
}
md += `\n<sub>scripts/perf-bench.js · A row only counts as slower or faster when it moved by 15% or more and p &lt; 0.01 (Mann–Whitney U), and by more than 2 ms (8 ms on the phone). Headless Chromium draws the canvas in software; phones usually use the GPU.</sub>\n`;

console.log(md);
const out = opt('--md', null); if (out) fs.writeFileSync(out, md);
const sum = opt('--summary', null); if (sum) fs.appendFileSync(sum, md + '\n');
const js = opt('--json', null); if (js) fs.writeFileSync(js, JSON.stringify({ size: s, runs: RUNS, results: res, sameOutcome, errors: errs, browser, webkit }, null, 2));
// Close the pages: a page's own timers (some wait a day) would otherwise keep the process, and whoever waits on it, running.
for (const v of [head, base]) if (v) v.dom.window.close();
})().catch((e) => { console.error(e); process.exit(1); });
