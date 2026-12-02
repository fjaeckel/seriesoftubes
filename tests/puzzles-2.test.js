// Puzzles, Architect runs and the weekly content. (part 2 of 2)
// One block per area, each in a function of its own so their names never clash.

// ─── architect ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Architect runs (prototype): one network built brief by brief, reviewed by a chaos monkey.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Reference builds, brief by brief: [a, b, route] lays a tube (a diverse trench when the pair has one), ['@rm', city]
// closes a POP. Each must pass every brief within budget and land at par.
const REF = {
  euro: [[['ams', 'fra', 'land']], [['ams', 'par', 'land'], ['ams', 'lon', 'nshuttle']], [['par', 'fra', 'land']],
    [['ams', 'zrh', 'land'], ['par', 'zrh', 'land']], [['lon', 'par', 'pasdc'], ['ams', 'lon', 'concerto']], [['@rm', 'fra'], ['ams', 'dus', 'land'], ['ams', 'dus', 'land']]],
  usa: [[['ash', 'nyc', 'land']], [['ash', 'chi', 'land']], [['nyc', 'chi', 'land']], [], [['chi', 'dal', 'land'], ['dal', 'sjc', 'land']], [['chi', 'sjc', 'land']]],
  pacific: [[['tok', 'hkg', 'adc']], [['hkg', 'sin', 'land']], [['tok', 'hkg', 'apg']], [['hkg', 'sin', 'sjc2']], [['sin', 'syd', 'indigo']]],
};
const lay = (ev, a, b, via, div = 1) => ev(`ACT.pzLinkTo({a:'${a}',b:'${b}'});ACT.pzVia({v:'${via}'});ACT.pzDiv({v:${div}});ACT.pzLink({tier:AR_TIER});closeModal()`);
const review = (ev) => { ev('arShowStart();arShowSkip()'); return ev('S.ar.passed===pzSig()'); };

test('architect runs: every reference passes each brief, on plan and within budget', () => {
  const { ev, errors } = load();
  assert.deepEqual(JSON.parse(ev('JSON.stringify(AR_RUNS.map(r=>r.id))')).sort(), Object.keys(REF).sort());
  for (const [id, plan] of Object.entries(REF)) {
    ev(`ACT.pzArStart({id:'${id}'})`);
    assert.equal(ev('arOn()&&!!S.pops[S.ar.hq]'), true, `${id}: starts with a POP at HQ`);
    plan.forEach((steps, i) => {
      for (const s of steps) if (s[0] === '@rm') ev(`ACT.pzRmPop({city:'${s[1]}'})`); else lay(ev, ...s);
      assert.equal(review(ev), true, `${id} brief ${i + 1}: ${ev('arEval().why')} ${ev('JSON.stringify(UI.arFail)')}`);
      assert.deepEqual(JSON.parse(ev('JSON.stringify([UI.mk.mood,UI.mk.sprayAt])')), ['cheer', null], `${id}: a skipped review that passes still ends in a cheer`);
      if (i < plan.length - 1) { ev('ACT.pzArNext()'); assert.equal(ev('UI.mk'), null, `${id}: the monkey leaves with the next brief`); }
    });
    assert.equal(ev('arOver()'), 0, `${id}: never over a brief's tubes`);
    assert.equal(ev('arSpend()<=arRun().budget'), true, `${id}: within budget`);
    assert.ok(ev('arSpend()>arRun().budget*0.95'), `${id}: the budget sits just above the reference`);
    ev('ACT.pzArNext()');
    assert.equal(ev('JSON.parse(localStorage.getItem(AR_KEY)).runs[S.ar.id].st'), 3, `${id}: three stars stored`);
  }
  assert.deepEqual(errors, []);
});

test('architect runs: the chaos monkey finds a shared trench, edits clear the cut, old builds are paid for', () => {
  const { ev, errors } = load();
  ev("ACT.pzArStart({id:'euro'})");
  assert.equal(ev("arHide('lis')&&arHide('bru')"), true, 'cities outside the run are hidden');
  assert.equal(ev("arHide('dus')"), true, 'a city a later brief adds stays hidden until then');
  // Later briefs stay a surprise: nothing on the map or a city card says where the run goes next.
  assert.equal(ev("typeof arTags"), 'undefined');
  ev("UI.sel={type:'city',id:'fra'};renderPanel()");
  assert.doesNotMatch(ev("document.getElementById('panelBody')?.textContent||''"), /brief \d|Coming up/i);
  ev('ACT.pzArAll()');
  assert.equal(ev("arHide('lis')"), false, 'and shown on request');
  ev('ACT.pzArAll()');
  lay(ev, 'ams', 'fra', 'land'); review(ev); ev('ACT.pzArNext()');
  lay(ev, 'ams', 'par', 'land'); lay(ev, 'ams', 'lon', 'nshuttle'); review(ev); ev('ACT.pzArNext()');
  lay(ev, 'ams', 'fra', 'land', 0); // the same trench: looks redundant, is not
  assert.equal(review(ev), false);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(UI.arFail.gold)')), ['fra']);
  assert.ok(ev('S.links.some(l=>l.cut)'), 'the failing cut stays on the map');
  ev('ACT.pzUndo()');
  assert.equal(ev('!UI.arFail&&!S.links.some(l=>l.cut)'), true, 'an edit clears it');
  const sunk = ev('S.ar.sunk');
  ev("ACT.pzRmLink({id:S.links.find(l=>l.br===0).id})");
  assert.ok(ev('S.ar.sunk') > sunk, 'removing an earlier brief\'s tube refunds nothing');
  ev('ACT.pzReset()');
  assert.equal(ev('S.ar.sunk'), sunk, 'reset goes back to the start of the brief');
  // Two diverse trenches would make both gold, but the plan has one tube: the ring is the answer.
  lay(ev, 'ams', 'fra', 'land'); lay(ev, 'ams', 'par', 'land');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(arTubes())')), { u: 2, max: 1, over: 1 });
  ev('ACT.pzReset()');
  lay(ev, 'par', 'fra', 'land');
  assert.equal(ev('arTubes().over'), 0);
  assert.equal(review(ev), true);
  assert.deepEqual(errors, []);
});

test('architect runs: a latency brief needs the fast path, and normal puzzles are untouched', () => {
  const { ev, errors } = load();
  ev("ACT.pzArStart({id:'usa'})");
  lay(ev, 'ash', 'nyc', 'land'); review(ev); ev('ACT.pzArNext()');
  lay(ev, 'ash', 'chi', 'land'); review(ev); ev('ACT.pzArNext()');
  lay(ev, 'ash', 'nyc', 'land'); assert.equal(review(ev), true, 'a diverse trench makes New York gold'); ev('ACT.pzArNext()');
  assert.equal(ev('arEval().lat.ok'), false, 'via Ashburn is too slow');
  lay(ev, 'nyc', 'chi', 'land');
  assert.equal(ev('arEval().lat.ok&&arEval().ready'), true);
  ev("ACT.pzStart({id:'hello'})");
  assert.equal(ev('!S.ar&&pzKind("lon")==="goal"&&!arHide("par")'), true);
  assert.deepEqual(errors, []);
});

test('architect runs: a bigger tube brings a bigger router, and changing an old tube is a new lease', () => {
  const { ev, errors } = load();
  ev("ACT.pzArStart({id:'euro'})");
  lay(ev, 'ams', 'fra', 'land'); review(ev); ev('ACT.pzArNext()');
  assert.equal(ev("S.pops.ams.rgen||0"), 0, 'the free router takes 100G');
  const sunk = ev('S.ar.sunk');
  ev("ACT.pzTier({id:S.links[0].id,tier:2})");
  assert.ok(ev("RG[S.pops.ams.rgen].maxLT>=2&&RG[S.pops.fra.rgen].maxLT>=2"), '400G needs a bigger router at both ends');
  assert.ok(ev('S.ar.sunk') > sunk, 'the old 100G lease is paid for');
  ev('ACT.pzUndo()');
  assert.equal(ev("(S.pops.ams.rgen||0)===0&&S.ar.sunk===" + sunk), true, 'undo puts it all back');
  assert.deepEqual(errors, []);
});

})();

// ─── puzzle-monkey ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The chaos monkey in every puzzle: it acts out the N-1 star on the map, and the stars never wait on it in tests.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const lay = (ev, a, b, via, div = 1) => ev(`if(!S.pops['${a}'])ACT.pzPop({city:'${a}'});ACT.pzLinkTo({a:'${a}',b:'${b}'});ACT.pzVia({v:'${via}'});ACT.pzDiv({v:${div}});ACT.pzLink({tier:1});closeModal()`);
const live = (ev) => ev('UI.drawnAt=performance.now()'); // as if the map were being drawn

test('a new star sets the monkey loose, then the stars show; skipping goes straight to them', () => {
  const { ev, errors } = load();
  ev("ACT.pzStart({id:'bigboat'})");
  live(ev);
  lay(ev, 'fra', 'par', 'land'); lay(ev, 'fra', 'par', 'land');
  assert.ok(ev('pzEval().goal'), 'delivered');
  assert.ok(ev('!!UI.pzMk'), 'the monkey is reviewing the build');
  assert.ok(ev('!!UI.mk'), 'and it is on the map');
  assert.ok(ev("!!document.querySelector('#pzBox [data-act=pzMkSkip]')"), 'with a skip button');
  assert.equal(ev('pzEval().goal'), true, 'its cuts never change the stars');
  ev('ACT.pzMkSkip()');
  assert.equal(ev('UI.pzMk'), null);
  assert.ok(ev('S.links.every(l=>!l.cut)'), 'every tube whole again');
  assert.match(ev("document.getElementById('toasts').textContent+document.getElementById('modalCard').textContent"), /⭐/);
  assert.ok(ev("!!document.querySelector('#pzBox [data-act=pzMonkey]')"), 'and it can be let loose again');
  assert.deepEqual(errors, []);
});

})();

// ─── weekly-architect ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The weekly Architect run: generated every Sunday (scripts/weekly-architect.js), checked by the game field by field,
// and played like the handmade runs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { load } = require('./harness');
const { game } = require('../scripts/weekly-puzzle');
const AW = require('../scripts/weekly-architect');
const { lit } = require('../scripts/lib/js-literal');

const DIR = path.join(__dirname, '..', 'site', 'architect', 'weekly');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sot-arwk-'));

test('every published week is accepted and its reference still earns three stars', () => {
  const keys = AW.list(DIR);
  assert.ok(keys.length >= 3);
  assert.deepEqual(AW.check(game(), DIR, 0), []);
});

test('the game refuses a file that does not add up', () => {
  const { ev } = load();
  const j = JSON.parse(fs.readFileSync(path.join(DIR, AW.list(DIR)[0] + '.json'), 'utf8')), k = j.key;
  const ok = (o) => ev(`!!arWkValid(${lit(o)},'${k}')`);
  assert.equal(ok(j), true);
  const bad = (f) => { const o = JSON.parse(JSON.stringify(j)); f(o); return ok(o); };
  assert.equal(ev(`!!arWkValid(${lit(j)},'2030-W01')`), false, 'under another week');
  assert.equal(bad((o) => { o.extra = 1; }), false, 'an unknown field');
  assert.equal(bad((o) => { o.hq = 'atlantis'; }), false, 'an unknown HQ');
  assert.equal(bad((o) => { o.name.l = 'common.play'; }), false, 'a label it may not name');
  assert.equal(bad((o) => { o.briefs[0] = { tubes: 1 }; }), false, 'a brief that asks for nothing');
  assert.equal(bad((o) => { o.briefs[1].gold = [o.hq]; }), false, 'HQ made mission-critical');
  assert.equal(bad((o) => { o.briefs[1].gold = ['tok']; }), false, 'a site that is not in the run yet');
  assert.equal(bad((o) => { o.briefs.push({ lat: [o.hq, o.briefs[0].add[0], 0.5], tubes: 1 }); }), false, 'a latency cap below 1 ms');
  assert.equal(bad((o) => { o.budget = 1e9; }), false, 'a silly budget');
});

test('this week\'s run shows in Puzzles, plays like a handmade one and keeps its own stars', () => {
  const { ev, errors, dom } = load();
  const key = ev('pzWeekKey(new Date())'), j = AW.generate(game(), key, tmp());
  ev(`UI.arWk={key:'${key}',def:arWkValid(${lit(j)},'${key}'),at:Date.now()}`);
  ev('ACT.puzzleMenu()');
  const row = dom.window.document.getElementById('arWk');
  assert.ok(row && row.querySelector('[data-act=pzArStart]'), 'a row with a Play button');
  assert.match(row.textContent, /This week’s Architect run/);
  row.querySelector('[data-act=pzArStart]').click();
  assert.equal(ev('S.ar.id'), 'wk-' + key);
  assert.match(ev('arBrief().t'), /signs up: connect it\./, 'the brief is written from what it asks');
  assert.equal(ev(`arHide('${j.briefs[1].add[0]}')`), true, 'the next brief\'s cities stay hidden');
  // The reference, played through: three stars, stored under the week, and no handmade run offered as "next".
  j.ref.steps.forEach((st, i) => {
    for (const s of st) AW.step(ev, s);
    ev('arShowStart();arShowSkip()');
    assert.ok(ev('S.ar.passed===pzSig()'), `brief ${i + 1} passes`);
    ev('ACT.pzArNext()');
  });
  assert.equal(ev(`arLoad().runs['wk-${key}'].st`), 3);
  assert.equal(ev("document.querySelector('#modalCard [data-act=pzArStart]')"), null, 'no "next run" after a weekly one');
  // A regenerated week (rev 2) starts its stars again.
  ev(`UI.arWk.def.rev=2;ACT.puzzleMenu()`);
  assert.match(dom.window.document.getElementById('arWk').textContent, /⬜⬜⬜/);
  assert.deepEqual(errors, []);
});
})();

// ─── weekly-scenario ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The published weekly scenario: the generator (scripts/weekly-scenario.js) and its reference player, --check, and the
// game's side: fetched only when the Scenarios list opens, validated strictly, the in-browser weekly as the fallback,
// a goal type and progress card for each kind of week, the win, the streak and the share line.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { load } = require('./harness');
const G = require('../scripts/weekly-scenario');
const { lit } = require('../scripts/lib/js-literal');

const DIR = path.join(__dirname, '..', 'site', 'scenarios', 'weekly');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'tubes-wkscn-'));
const committed = () => G.list(DIR).map((k) => JSON.parse(fs.readFileSync(path.join(DIR, k + '.json'), 'utf8')));
const tick = () => new Promise((r) => setTimeout(r, 30));
const serveFile = (ev, j) => ev(`UI.wsWk=null;window.fetch=()=>Promise.resolve({ok:true,json:()=>Promise.resolve(${lit(j)})})`);
// One file per goal type, from the committed ones where a week has it: enough to check every card.
const GOALS = {
  served: { theme: 'budget', goal: { t: 'served', p: { g: 200 } }, desc: { l: 'wkscn.desc_city_on_a_shoestring', p: { city: 'fra' } } },
  reach: { theme: 'spat', rules: { spat: true }, goal: { t: 'reach', p: { r: 99, g: 150 } }, desc: { l: 'wkscn.desc_two_giants_de_peered_over', p: { city: 'fra' } } },
  path: { theme: 'cable', rules: { banPairs: ['grace:nyc-lon'] }, goal: { t: 'path', p: { a: 'fra', b: 'nyc', g: 400, n: 30 } }, desc: { l: 'wkscn.desc_cab_is_cut_for_the', p: { cab: 'grace', a: 'fra', b: 'nyc' } } },
  ix: { theme: 'region', goal: { t: 'ix', p: { reg: 'EU', n: 8 } }, desc: { l: 'wkscn.desc_every_exchange_in_reg_wants', p: { reg: 'EU', city: 'fra' } } },
  pops: { theme: 'island', goal: { t: 'pops', p: { cs: ['ams', 'par'] } }, desc: { l: 'wkscn.desc_city_is_surrounded_by_water', p: { city: 'fra' } } },
  event: { theme: 'event', goal: { t: 'event', p: { city: 'fra', g: 400, day: 120, dur: 3 } }, desc: { l: 'wkscn.desc_a_g_event_comes_to', p: { g: 400, city: 'fra', day: 120 } } },
  floods: { theme: 'flood', rules: { ddos: true }, goal: { t: 'floods', p: { n: 20, big: 2 } }, desc: { l: 'wkscn.desc_booters_picked_city_for_their', p: { city: 'fra' } } },
  lat: { theme: 'latency', goal: { t: 'lat', p: { a: 'fra', b: 'nyc', ms: 40, n: 30 } }, desc: { l: 'wkscn.desc_a_trading_firm_needs_a', p: { a: 'fra', b: 'nyc', ms: 40 } } },
};
const NAME = { budget: 'wkscn.name_shoestring_backbone', spat: 'wkscn.name_peering_pressure', cable: 'wkscn.name_cut_and_run', region: 'wkscn.name_planting_flags', island: 'wkscn.name_island_hopper', event: 'wkscn.name_stream_team', flood: 'wkscn.name_flood_week', latency: 'wkscn.name_ludicrous_speed' };
const fileFor = (t, key) => { const x = GOALS[t]; return { v: 1, key, theme: x.theme, city: 'fra', cash: 500000, days: 240, lvl: 2, rules: x.rules || {}, mods: [], goal: x.goal, name: { l: NAME[x.theme], p: {} }, desc: x.desc, seed: 42, par: 180, ref: { steps: [] } }; };

test('every committed week verifies: not won on day 0, the reference wins on its par with time to spare', () => {
  const g = G.game(), files = committed();
  assert.ok(files.length >= 3, 'this week and the next two are committed');
  for (const j of files) {
    const v = G.verify(g, j);
    assert.ok(v.ok, `${j.key}: ${v.why}`);
    assert.equal(v.par, j.par, `${j.key}: par`);
    assert.ok(j.days >= 180 && j.days <= 365, `${j.key}: ${j.days} days, playable in a sitting or two`);
  }
  // Varied: no theme twice in a row, and the weeks start in different parts of the world.
  for (let i = 1; i < files.length; i++) assert.notEqual(files[i].theme, files[i - 1].theme);
  assert.equal(new Set(files.map((f) => g.ev(`CITY['${f.city}'].reg`))).size, files.length);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8')), { v: 1, weeks: G.list(DIR) });
  assert.deepEqual(g.errors, []);
});

test('the file is checked field by field, and --check rejects a tampered one', () => {
  const { ev, errors } = load(), j = committed()[0], ok = (x, key = j.key) => ev(`!!wsValid(${lit(x)},'${key}')`);
  assert.equal(ok(j), true);
  const bad = {
    'another week': [j, '2020-W01'], 'not a week': [{ ...j, key: '2026-W99' }, '2026-W99'],
    'unknown field': [{ ...j, x: 1 }], 'old schema': [{ ...j, v: 0 }], 'unknown theme': [{ ...j, theme: 'pirates' }],
    'unknown city': [{ ...j, city: 'nope' }], 'days': [{ ...j, days: 5000 }], 'cash': [{ ...j, cash: -1 }], 'par after the end': [{ ...j, par: j.days + 1 }],
    'seed': [{ ...j, seed: 1.5 }], 'unknown rule': [{ ...j, rules: { noTransit: true } }], 'rule value': [{ ...j, rules: { spat: 'yes' } }],
    'bogus cable pair': [{ ...j, rules: { banPairs: ['nope:a-b'] } }], 'home banned': [{ ...j, rules: { banCities: [j.city] } }],
    'unknown mod': [{ ...j, mods: ['godmode'] }], 'too many mods': [{ ...j, mods: ['pricey', 'chaos', 'poor'] }],
    'unknown goal type': [{ ...j, goal: { t: 'win', p: {} } }], 'goal number': [{ ...j, goal: { t: 'served', p: { g: 1e9 } } }],
    'goal missing a parameter': [{ ...j, goal: { t: 'path', p: { a: 'fra', b: 'nyc', g: 100 } } }],
    'goal extra parameter': [{ ...j, goal: { t: 'served', p: { g: 100, x: 1 } } }], 'goal city': [{ ...j, goal: { t: 'lat', p: { a: 'fra', b: 'fra', ms: 10, n: 5 } } }],
    'floods without the flood rule': [{ ...j, rules: {}, goal: { t: 'floods', p: { n: 5, big: 0 } } }],
    'event after the end': [{ ...j, goal: { t: 'event', p: { city: j.city, g: 100, day: 360, dur: 5 } }, days: 300 }],
    'name from another theme': [{ ...j, name: { l: 'puzzles_weekly.detour', p: {} } }], 'text with code': [{ ...j, desc: { l: j.desc.l, p: { ...j.desc.p, x: '<b>' } } }],
    'label placeholder': [{ ...j, desc: { l: j.desc.l, p: Object.fromEntries(Object.keys(j.desc.p).map((k) => [k, 'nope'])) } }],
  };
  for (const [why, [x, key]] of Object.entries(bad)) assert.equal(ok(x, key || x.key), false, why);
  const dir = tmp();
  for (const f of committed()) fs.writeFileSync(path.join(dir, f.key + '.json'), JSON.stringify(f) + '\n');
  fs.copyFileSync(path.join(DIR, 'index.json'), path.join(dir, 'index.json'));
  fs.writeFileSync(path.join(dir, j.key + '.json'), JSON.stringify({ ...j, goal: { t: 'win', p: {} } }));
  const g = G.game();
  // As if every week were over: the untouched ones are not played again (the test above verifies them).
  assert.deepEqual(G.check(g, dir, 8.64e15).filter((x) => x.startsWith(j.key)), [`${j.key}: the game rejects it`]);
  assert.deepEqual(errors, []);
});

test('the page never asks for a weekly scenario on load, only when the Scenarios list opens', async () => {
  const { ev, errors } = load();
  ev("window.__f=[];window.fetch=(u,o)=>{__f.push(String(u));return Promise.resolve({ok:false,json:()=>Promise.reject()})}");
  ev("showTitle();for(let i=0;i<5;i++)frame(performance.now()+i*1000);renderAll()");
  assert.equal(ev("__f.filter(u=>/scenarios/.test(u)).length"), 0, 'nothing on the title screen');
  ev("ACT.start({});for(let i=0;i<3;i++)dayTick();renderAll()");
  assert.equal(ev("__f.filter(u=>/scenarios/.test(u)).length"), 0, 'nothing while playing');
  ev('ACT.scenarios({})');
  const key = ev('pzWeekKey(new Date())');
  assert.deepEqual(ev("JSON.stringify(__f.filter(u=>/scenarios/.test(u)))"), JSON.stringify([`scenarios/weekly/${key}.json`]));
  ev('closeModal();ACT.scenarios({})');
  assert.equal(ev("__f.filter(u=>/scenarios/.test(u)).length"), 1, 'once is enough while it is loading');
  await tick();
  assert.deepEqual(errors, []);
});

test('the published scenario is played when it is good, the in-browser weekly when it is missing, offline or bad', async () => {
  const { ev, dom, errors } = load(), key = ev('pzWeekKey(new Date())'), good = { ...committed()[1], key };
  for (const [how, why] of [
    ["Promise.resolve({ok:false,status:404,json:()=>Promise.reject()})", 'missing'],
    ["Promise.reject(new TypeError('offline'))", 'offline'],
    ["Promise.resolve({ok:true,json:()=>Promise.reject(new SyntaxError('x'))})", 'not JSON'],
    [`Promise.resolve({ok:true,json:()=>Promise.resolve(${lit({ ...good, city: 'nope' })})})`, 'an unknown city'],
    [`Promise.resolve({ok:true,json:()=>Promise.resolve(${lit({ ...good, key: '2020-W01' })})})`, 'another week'],
  ]) {
    ev(`UI.wsWk=null;window.fetch=()=>${how}`); ev('ACT.scenarios({})'); await tick();
    assert.equal(ev('wsDef()'), null, why);
    assert.match(dom.window.document.getElementById('wsRow').textContent, new RegExp(ev(`tr('features.weekly_challenge_key',{key:'${key}'})`)), why);
    ev("document.querySelector('#wsRow [data-act=startWeekly]').click();if(UI.pendGame)ACT.pitchSkip()");
    assert.equal(ev("S.scn.id==='weekly'&&!S.scn.wk&&S.scn.key"), key, `${why}: the in-browser weekly`);
  }
  serveFile(ev, good); ev('ACT.scenarios({})'); await tick();
  assert.match(dom.window.document.getElementById('wsRow').textContent, new RegExp(ev('wsTxt(wsDef().name)').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  ev("document.querySelector('#wsRow [data-act=startWeekly]').click();if(UI.pendGame)ACT.pitchSkip()");
  assert.equal(ev('S.scn.wk.key'), key);
  assert.equal(ev('S.rules.preset'), 'oncall', 'M4: On-call');
  assert.equal(ev('S.cash'), good.mods.includes('poor') ? 100000 : good.cash);
  assert.deepEqual(errors, []);
});

test('every goal type has a progress card, needs play, and wins, streaks and shares', () => {
  const { ev, dom, errors } = load(), key = ev('pzWeekKey(new Date())');
  for (const t of Object.keys(GOALS)) {
    const f = fileFor(t, key);
    assert.equal(ev(`wsBegin(${lit(f)},'T')`), true, t);
    ev('if(UI.pendGame)ACT.pitchSkip();closeModal();compute();renderAll()');
    assert.equal(ev('wsOk()'), false, `${t}: not won on day 0`);
    assert.ok(ev('scnProg().items.length') > 0, `${t}: a progress card`);
    const card = ev('scnCard()');
    assert.doesNotMatch(card, /wkscn\.|\{\w+\}|undefined|NaN/, `${t}: ${card}`);
    if (t === 'event') assert.equal(ev("S.biz.filter(b=>b.type==='event'&&b.start===120&&b.bw===400).length"), 1, 'the event is booked');
    if (t === 'floods') assert.equal(ev("scnRule('ddos')"), true);
  }
  // A win: a POP goal met on day 1, recorded for the week, with a streak and the share line.
  ev("localStorage.removeItem('sot-wkscn')");
  ev(`wsBegin(${lit(fileFor('pops', key))},'T');if(UI.pendGame)ACT.pitchSkip();closeModal()`);
  // Waves take a few days to light (real lead times), so the goal is met once they are up.
  const build = "for(const c of ['ams','par']){UI.via=null;openLinkModal('fra',c);ACT.buildLink({tier:1});closeModal();}for(let i=0;i<90&&!S.scn.done;i++)dayTick()";
  ev(build);
  const d = ev('S.scn.done');
  assert.ok(d > 0 && d < 90, `won on day ${d}`);
  assert.match(dom.window.document.getElementById('modal').textContent, new RegExp(`Won on day ${d}!`));
  assert.equal(ev('wsShareText()'), `Series of Tubes weekly ${key} “Island Hopper” won day ${d} (par 180) · seriesoftub.es`);
  const rec = JSON.parse(ev("localStorage.getItem('sot-wkscn')"));
  assert.deepEqual(rec.w[key], { d, rv: 1 });
  assert.equal(rec.streak.n, 1);
  // Last week won too: the streak grows; a gap starts it again.
  ev(`localStorage.setItem('sot-wkscn',JSON.stringify({go:{},w:{},streak:{last:pzPrevKey('${key}'),n:3,best:3}}))`);
  ev(`wsBegin(${lit(fileFor('pops', key))},'T');if(UI.pendGame)ACT.pitchSkip();closeModal()`);
  ev(build);
  assert.equal(JSON.parse(ev("localStorage.getItem('sot-wkscn')")).streak.n, 4);
  assert.equal(ev(`wsStreak(wsLoad(),pzKeyAdd('${key}',2))`), 0);
  assert.deepEqual(errors, []);
});

test('saves keep the scenario, checked again on load; a tampered one plays on as the in-browser weekly', () => {
  const { ev, errors } = load(), key = ev('pzWeekKey(new Date())');
  ev(`wsBegin(${lit(fileFor('path', key))},'T');if(UI.pendGame)ACT.pitchSkip();closeModal();S.scn.run=7`);
  ev('S=migrate(JSON.parse(JSON.stringify(S)));compute()');
  assert.equal(ev("S.scn.wk.goal.t+':'+S.scn.run+':'+S.scn.home"), 'path:7:fra');
  ev("S.scn.wk.goal={t:'win',p:{}};S.scn.run='x';S=migrate(JSON.parse(JSON.stringify(S)));compute();renderAll()");
  assert.equal(ev("S.scn.id+':'+(S.scn.wk===undefined)+':'+(S.scn.run===undefined)"), 'weekly:true:true');
  ev('for(let i=0;i<3;i++)dayTick();scnCard()');
  assert.deepEqual(errors, []);
});

})();
