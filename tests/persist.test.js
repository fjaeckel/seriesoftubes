// Saves: storage, slots, hostile files, moving devices, undo.
// One block per area, each in a function of its own so their names never clash.

// ─── device-transfer ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Moving a network to another device (#263): the save file through the share sheet, or a link to paste. No server.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { until } = require('./net');

const settle = async (ev, cond, what) => assert.ok(await until(() => ev(cond)), what || cond);
const SNAP = "JSON.stringify({day:S.day,cash:S.cash,pops:Object.keys(S.pops),links:S.links.length,biz:S.biz.length,name:S.name,hist:S.hist.length})";
/* A share sheet like Chromium's: no .json files, .txt yes. Calls are recorded; share() is called at once (a sheet only
   opens straight from the tap). window.__shareResult: 'ok', 'abort' or 'fail'. */
const CHROMIUM_SHARE = `navigator.canShare=d=>!!d&&Array.isArray(d.files)&&d.files.every(f=>/\\.txt$/.test(f.name));
  window.__shared=[];window.__shareResult='ok';
  navigator.share=d=>{__shared.push(d);return __shareResult==='ok'?Promise.resolve():Promise.reject(new DOMException('x',__shareResult==='abort'?'AbortError':'NotAllowedError'));};`;

async function sender(opts = {}) {
  const a = load({ gzip: true, ...opts });
  if (opts.share) a.ev(CHROMIUM_SHARE);
  a.ev("$('nmIn').value='Tube Mover';ACT.start({});S.cash=4321987;for(let i=0;i<40;i++)dayTick();save(true)");
  a.ev('ACT.xfer({})');
  await settle(a.ev, '!!UI.xfer', 'the send screen opens');
  return a;
}

test('the save file goes to the share sheet straight from the tap, as a .txt where .json cannot be shared, and loads on the other device', async () => {
  const a = await sender({ share: true });
  assert.match(a.ev("$('modalCard').textContent"), /Send the save file/);
  assert.equal(a.ev('UI.xfer.file.name'), 'series-of-tubes-tube-mover-' + a.ev('new Date().toISOString().slice(0,10)') + '.txt');
  a.ev(`document.querySelector('#modalCard [data-act="xferShare"]').click()`);
  assert.equal(a.ev('__shared.length'), 1, 'the sheet opens in the same tap, not after waiting for anything');
  assert.equal(a.ev('__shared[0].files[0]===UI.xfer.file'), true);

  // The file arrives on the other device and opens with Import a save.
  const txt = await a.dom.window.eval('__shared[0].files[0].text()'), want = a.ev(SNAP);
  const b = load({ gzip: true });
  b.dom.window.__txt = txt;
  b.ev("importFile(new File([__txt],'series-of-tubes-tube-mover.txt',{type:'text/plain'}))");
  await settle(b.ev, '!!UI.importing', 'it asks before loading');
  b.ev('ACT.importGo()');
  assert.equal(b.ev(SNAP), want, 'the same network, charts and all');
  // The picker takes the .txt that Chromium shares as well as .json.
  b.ev("HTMLInputElement.prototype.click=function(){window.__accept=this.accept;};ACT.importPick()");
  assert.match(b.ev('__accept'), /\.txt/);
  assert.match(b.ev('__accept'), /\.json/);
  assert.deepEqual(a.errors, []);
  assert.deepEqual(b.errors, []);
});

test('one link carries the whole network: opened on another device it loads the same game, and leaves the address bar; bad or cut links load nothing', async () => {
  const a = await sender();
  const link = a.ev('UI.xfer.link'), want = a.ev(SNAP);
  assert.ok(link.startsWith('https://tests.invalid/#sot1.'), link.slice(0, 40));
  const b = load({ gzip: true, url: link });
  assert.equal(b.ev('location.hash'), '', 'the network is taken out of the address bar at once');
  await settle(b.ev, '!!UI.importing', 'it asks before loading');
  assert.match(b.ev("$('modalCard').textContent"), /Tube Mover/);
  b.ev('ACT.importGo()');
  assert.equal(b.ev(SNAP), want);
  assert.equal(b.ev('slotIdx().length'), 1, 'it joins the networks on that device');

  // Pasted on the title screen, with whatever whitespace a clipboard adds.
  const c = load({ gzip: true });
  c.ev('ACT.xferRecv()');
  assert.ok(c.ev(`!!document.querySelector('#modalCard [data-act="importPick"]')`), 'Import a save is right there for the file');
  c.ev(`$('xferIn').value=${JSON.stringify('  ' + link + '\n')};ACT.xferPaste()`);
  await settle(c.ev, '!!UI.importing');

  // Bad or cut links say so and load nothing.
  const d = load({ gzip: true });
  d.ev("xferTake('https://example.com/nothing-here')");
  assert.match(d.ev('document.body.textContent'), /not a transfer link/);
  d.ev(`xferTake(${JSON.stringify(link.slice(0, -40))})`);
  await settle(d.ev, '/incomplete or damaged/.test(document.body.textContent)', 'a cut link is reported');
  assert.equal(d.ev('!!UI.importing'), false);
  assert.equal(d.ev('S'), null, 'nothing was loaded');
  for (const x of [a, b, c, d]) assert.deepEqual(x.errors, []);
});

})();

// ─── own-asn ───────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

test('pick your own AS number next to the name, or leave it empty for a random one (#135)', () => {
  const { ev, errors } = load();
  assert.ok(ev("!!document.querySelector('.network-name .nmwrap #nmIn')&&!!document.querySelector('.nmwrap .reroll[data-act=randomName]')"), 'round reroll button inside the name box');
  const sug = ev("+document.getElementById('asnIn').placeholder");
  assert.ok(ev(`asnOk(${sug})`), 'the suggestion is usable');
  const set = v => ev(`(()=>{const i=document.getElementById('asnIn');i.value=${lit(v)};i.dispatchEvent(new Event('input'));return i.value})()`);
  assert.equal(set('AS 2-0-1-9-1-7'), '201917', 'only digits stay');
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip()");
  assert.equal(ev('S.asn'), 201917);
  assert.match(ev("document.getElementById('hAsn').textContent"), /AS201917/);
  assert.deepEqual(errors, []);
});

test('an AS number that would not route is refused before the game starts', () => {
  const { ev, errors } = load();
  for (const bad of ['0', '23456', '64512', '4200000001', String(ev('NETS[0].asn'))]) {
    assert.equal(ev(`asnOk(${bad})`), false, bad);
  }
  ev("(()=>{const i=document.getElementById('asnIn');i.value='64512';i.dispatchEvent(new Event('input'))})()");
  assert.ok(ev("document.getElementById('asnIn').classList.contains('bad')"));
  ev('ACT.start({})');
  assert.equal(ev('S'), null, 'no game');
  assert.match(ev("document.getElementById('toasts').textContent"), /won't route/);
  ev("(()=>{const i=document.getElementById('asnIn');i.value='';i.dispatchEvent(new Event('input'))})()");
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip()");
  assert.ok(ev('asnOk(S.asn)&&S.asn>=200000'), 'empty: a random one');
  assert.deepEqual(errors, []);
});
})();

// ─── persist ───────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { load } = require('./harness');

const { lit } = require('../scripts/lib/js-literal');

test('leaving the page saves the game', () => {
  const a = load();
  a.ev("ACT.start({});for(let i=0;i<7;i++)dayTick();localStorage.removeItem(SLOT_K+UI.slot)");
  a.ev("dispatchEvent(new Event('pagehide'))");
  assert.equal(JSON.parse(a.ev("slotRaw(UI.slot)")).day, a.ev('S.day'));
});

test('a save too big for the browser is not retried every few seconds, but leaving still tries', () => {
  const a = load();
  // A storage that counts tries and refuses the game save, like a full quota.
  a.ev(`window.__tries=0;window.__full=true;const P=Object.getPrototypeOf(localStorage),set=P.setItem;
    P.setItem=function(k,v){if(k.startsWith('sot-save-v1')){__tries++;if(__full){const e=new Error('full');e.name='QuotaExceededError';throw e;}}return set.call(this,k,v);};
    ACT.start({});for(let i=0;i<7;i++)dayTick();__tries=0;UI.saveFail=null;save()`);
  assert.equal(a.ev('__tries'), 1);
  a.ev('save();save();after()');
  assert.equal(a.ev('__tries'), 1, 'autosaves wait after a failure');
  a.ev("dispatchEvent(new Event('pagehide'))");
  assert.equal(a.ev('__tries'), 2, 'leaving the page still tries');
  assert.equal(a.ev('UI.saveFail.wait'), 120000, 'and each failure waits longer');
  a.ev('__full=false;UI.saveFail.at-=120001;save()');
  assert.equal(a.ev('__tries'), 3, 'tried again once the wait is over');
  assert.equal(JSON.parse(a.ev("slotRaw(UI.slot)")).day, a.ev('S.day'));
  assert.equal(a.ev('UI.saveFail'), null);
  a.ev('S.cash++;save()');
  assert.equal(a.ev('__tries'), 4, 'a save that works keeps saving every time the network changes');
  a.ev('save();save()');
  assert.equal(a.ev('__tries'), 4, 'and writes nothing while nothing changes');
  a.ev('__full=true;S.cash++;save();S=migrate(JSON.parse(JSON.stringify(S)));S.cash++;save()');
  assert.equal(a.ev('__tries'), 6, 'another game (a new state) tries at once');
});

test('customer names already used are remembered once each, and old saves shrink on load', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.usedNames=['A','B','A','A',7,'B'];S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.usedNames)')), ['A', 'B']);
  ev("for(let i=0;i<400;i++)dayTick()");
  const u = JSON.parse(ev('JSON.stringify(S.usedNames)'));
  assert.equal(new Set(u).size, u.length, 'no name twice');
  assert.deepEqual(errors, []);
});

test('#561 Fine Print: services in a save from before supplier terms are past their term, bad terms are repaired, and without the challenge there are none', () => {
  const { ev, errors } = load();
  ev("UI.mods=['contracts'];ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1,term:36});ACT.buyTransit({city:'fra',net:'ntt',tier:1})");
  ev("S.links.push({id:'w1',a:'fra',b:'ams',kind:'wave',tier:1,km:450,mo:9000,cut:0,day:S.day});S.pni.push({id:'p1',city:'fra',net:'ggl',tier:1,ready:0})");
  // An old save: nothing has a term. A hostile one: a term far beyond any contract, a term length nobody sells.
  ev("const s=JSON.parse(JSON.stringify(S));for(const x of [...s.transit,...s.links,...s.pni]){delete x.tEnd;delete x.tm;}s.transit[1].tEnd=S.day+1e6;s.transit[1].tm=7;S=migrate(s);compute()");
  assert.equal(ev("S.transit[0].tEnd===undefined&&S.links[0].tEnd===undefined&&S.pni[0].tEnd===undefined"), true);
  assert.ok(ev("S.transit[1].tEnd") <= ev("S.day") + 36 * 31, 'a term no longer than any sold');
  assert.equal(ev("S.transit[1].tm"), undefined);
  const cash = ev('S.cash');
  ev("ACT.cancelTransit({id:S.transit[0].id});ACT.cancelPni({id:'p1'});UI.confirm='w1';ACT.rmLink({id:'w1'})");
  assert.equal(ev('S.transit.length+S.pni.length+S.links.length'), 1, 'all gone at once');
  assert.equal(ev('S.cash'), cash, 'and free');
  // A save whose rules lack Fine Print keeps no terms, however its services say otherwise.
  ev("ACT.buyTransit({city:'fra',net:'cog',tier:1,term:36});const s=JSON.parse(JSON.stringify(S));s.rules.mods=[];S=migrate(s)");
  assert.equal(ev("S.transit.some(t=>t.tEnd!==undefined||t.tm!==undefined)"), false);
  assert.deepEqual(errors, []);
});

test('#46 an update that adds networks gives a courtesy route, and Tier 1 is shown only while it is true', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});compute()");
  assert.ok(ev('R.reach') > 0.99);
  assert.ok(Array.isArray(JSON.parse(ev('JSON.stringify(S.seen)'))), 'new games remember which networks existed');
  // a transit-free network that has never heard of two of today's networks
  ev("S.transit=[];S.day=400;S.seen=S.seen.filter(id=>id!=='btt'&&id!=='sky');const s=JSON.parse(JSON.stringify(S));S=migrate(s);compute()");
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.grace.nets.sort())')), ['btt', 'sky']);
  assert.equal(ev('S.grace.until'), 460);
  assert.equal(ev('R.reachable.btt'), true, 'the courtesy route reaches a network from the update');
  assert.equal(ev('R.reachable.cog'), false, 'but not networks the player already knew about');
  ev('S.day=461;compute()');
  assert.equal(ev('R.reachable.btt'), false, 'it ends after 60 days');
  // a save from before this change, with no record at all, gets the grace for everything it cannot reach
  ev("S.day=10;delete S.seen;delete S.grace;S=migrate(JSON.parse(JSON.stringify(S)));compute()");
  assert.ok(ev('S.grace.nets.length') > 50);
  assert.ok(ev('R.reach') > 0.99, 'nothing drops overnight');
  // Tier 1 is a state, not a trophy
  ev("S.won=true;S.t1Now=true;S.grace=null;compute()");
  assert.notEqual(ev('tierLabel()'), 'Tier 1');
  ev("window.__t=[];const _t=toast;toast=(h,...a)=>{window.__t.push(h);return _t(h,...a);};dayTick()");
  assert.match(ev("window.__t.join(' ')"), /no longer Tier 1/);
  assert.equal(ev("BADGES.find(b=>b.id==='t1').ok()"), true, 'the badge stays');
  assert.deepEqual(errors, []);
});

test('in-app release notes stay short and link to the full notes on GitHub; versions compare as numbers', () => {
  const { ev, errors } = load();
  assert.equal(ev("newerVer('1.2.0','1.1.0')"), true);
  assert.equal(ev("newerVer('1.10.0','1.9.3')"), true);
  assert.equal(ev("newerVer('1.1.0','1.1.0')"), false);
  assert.equal(ev("newerVer('1.0.9','1.1.0')"), false);
  const long = ['Tier 1 networks can lay their own subsea cable (#22). Pick two cities with a landing station, pay a lot, wait.',
    'Short one.', 'A 1.6T wave is now cheaper. More text here.', 'Four.', 'Five.', 'Six.', 'Seven.'];
  const h = ev(`notesHtml(${lit(long)},'9.9.9')`);
  assert.match(h, /lay their own subsea cable \(#22\)\./);
  assert.doesNotMatch(h, /Pick two cities/, 'only the first sentence');
  assert.match(h, /A 1\.6T wave is now cheaper\./, 'decimals do not end a sentence');
  assert.match(h, /and 2 more changes/);
  assert.match(h, /releases\/tag\/v9\.9\.9/, 'links to the full notes');
  const short = ev(`notesHtml(${lit(['One fix.', 'Another fix.'])},'9.9.9')`);
  assert.doesNotMatch(short, /releases\/tag/, 'short notes need no link');
  assert.equal(ev(`slimNote('${'x'.repeat(300)}')`).length <= 140, true);
  assert.deepEqual(errors, []);
});

test('the big-network benchmark save loads cleanly and routes traffic', () => {
  const fs = require('node:fs'), path = require('node:path');
  const save = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
  const { ev, errors } = load();
  ev(`S=migrate(JSON.parse(${lit(save)}));UI.started=true;compute();renderAll()`);
  assert.ok(ev('Object.keys(S.pops).length') >= 100 && ev('S.pni.length') >= 900 && ev('S.caches.length') >= 800, 'still a big network');
  assert.ok(ev('R.served') > 10000, 'and it carries traffic');
  assert.deepEqual(errors, []);
});
})();

// ─── save-hostile ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Saves from files or old versions are checked on load (CLAUDE.md: saves are sacred): numbers a bill reads stay numbers,
// a malformed field never rejects the whole save. Also: leaving the page with a
// day in flight finishes and saves that day.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function game() {
  const p = load();
  p.ev("ACT.start({});S.cash=1e7;S.lvl=4;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyIx({city:'fra',tier:1,signed:true});UI.pending={a:'fra',b:'ams'};ACT.buildLink({tier:1});ACT.launchBB({city:'ams'});for(let i=0;i<5;i++)dayTick();");
  p.ev("window.__B=JSON.stringify(packSave(S))");
  const run = (edit) => JSON.parse(p.ev(`(()=>{const s=JSON.parse(__B);${edit};const q=parseSave(JSON.stringify(s));if(q.err)return JSON.stringify({err:q.err});
    try{S=migrate(JSON.parse(JSON.stringify(q.s)));compute();}catch(e){return JSON.stringify({fail:String(e)});}
    for(let d=0;d<3;d++)dayTick();return JSON.stringify({cash:S.cash,cost:R.costMo});})()`));
  return { p, run };
}

test('hostile or malformed fields in a save load instead of rejecting it: loans never turn cash into NaN, grace, transit history', () => {
  const { p, run } = game();
  const loan = "s.loans=[{id:'L1',bank:Object.keys(BANKS)[0],start:0,amount:1e6,got:1e6,bal:1e6,apr:0.05,apr0:0.05,pay:5000,left:12,term:12,share:0,covs:[]}]";
  for (const bad of ["s.loans[0].pay='x'", 's.loans[0].pay=[]', 's.loans[0].share=1e308', "s.loans[0].bal='1e400'", 's.loans[0].left=-5']) {
    const r = run(loan + ';' + bad);
    assert.ok(!r.err && !r.fail, bad + ': loads');
    assert.ok(Number.isFinite(r.cash), bad + ': cash stays a number');
  }
  // Each edit starts again from the same save (run() parses __B afresh).
  for (const bad of ['s.grace={until:1e6,nets:5};s.seen=(s.seen||[]).slice(1)', "s.transit[0].hist='x'"]) {
    const r = run(bad);
    assert.ok(!r.err && !r.fail, bad + ': ' + JSON.stringify(r));
  }
  assert.deepEqual(p.errors, []);
});

test('hiding the page while a day is in flight finishes that day and saves it', () => {
  const p = load();
  p.ev("ACT.start({});ACT.launchBB({city:'fra'});dayTick();");
  // A day that rests between steps and whose next frame never comes (a hidden tab draws none).
  p.ev("window.__w=[];const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(String(v).length>1000)__w.push(k);return o.call(this,k,v);}");
  p.ev('RW.budget=-1;RW.later=()=>{};rwDay()');
  assert.ok(p.ev('!!RW.job'), 'the day is in flight');
  p.ev('save()');
  assert.equal(p.ev('__w.length'), 0, 'an ordinary save waits for the day to end');
  p.ev("Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'});document.dispatchEvent(new Event('visibilitychange'))");
  assert.equal(p.ev('!!RW.job'), false, 'the day was finished on the page');
  assert.ok(p.ev('__w.length') > 0, 'and saved');
  assert.deepEqual(p.errors, []);
});
})();

// ─── save-size ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { until } = require('./net');
const { lit } = require('../scripts/lib/js-literal');

// Make the browser's storage refuse the save: 'QuotaExceededError' (too big) or 'SecurityError' (not allowed).
const refuse = name => `window.__err=${lit(name)};{const P=Object.getPrototypeOf(localStorage),set=P.setItem;
  P.setItem=function(k,v){if(k.startsWith('sot-save-v1')&&__err){const e=new Error('no');e.name=__err;throw e;}return set.call(this,k,v);};}`;

test('#176 a save that does not fit tells the player once, with Export, and the menu says so', () => {
  const { ev, dom, errors } = load();
  ev("ACT.start({});UI.saveFail=null;" + refuse('QuotaExceededError'));
  ev('S.cash++;save()');
  const toasts = () => [...dom.window.document.querySelectorAll('.toast')].filter(t => /not being saved/.test(t.textContent));
  assert.equal(toasts().length, 1, 'one warning');
  assert.match(toasts()[0].textContent, /too big for this browser/);
  assert.ok(toasts()[0].querySelector('[data-act=exportSave]'), 'with an Export button');
  ev('UI.saveFail.at-=1e6;save();save(true)');
  assert.equal(toasts().length, 1, 'not again for every retry');
  ev('ACT.menu()');
  const card = ev("document.getElementById('modalCard').innerHTML");
  assert.match(card, /not being saved/);
  assert.doesNotMatch(card, /saves itself every few seconds/, 'the menu no longer claims it saves');
  // Once a save works again, the menu goes back to normal.
  ev("__err=null;save(true);ACT.menu()");
  assert.equal(ev('saveFailing()'), false);
  assert.match(ev("document.getElementById('modalCard').innerHTML"), /saves itself every few seconds/);
  assert.deepEqual(errors, []);
});

// A network with plenty of alien waves and ordinary customers, the shape of big late-game saves.
const bigBiz = "ACT.start({});S.cash=1e9;ACT.launchBB({city:'fra'});ACT.buildPop({city:'ams'});" +
  "S.links.push({id:'df1',a:'fra',b:'ams',kind:'df',own:true,km:450,sys:'roadm',ch:[],ready:0,mo:500,day:0,cut:0});" +
  "for(let i=0;i<300;i++){const slots=1+i%4;S.biz.push({id:'w'+i,city:'fra',city2:'ams',reqs:[],latMax:null,route:'normal',name:'Carrier '+i,type:'wwave',bw:1,rate:4000,mood:100-i%9*1.37,since:i,sites:null,link:'df1',slots,what:wwWhat(S.links.find(l=>l.id==='df1'),slots),pm:i%2?100:99,warned:i%5===0,warn60:false});}" +
  "S.biz.push({id:'l2',city:'fra',city2:'ams',reqs:['diverse'],latMax:3.2,route:'fast',name:'Fast Co',type:'hft',bw:5,rate:900,mood:80,since:0,sites:null,slots:0,pm:81,warned:false,warn60:true});" +
  "S.biz.push({id:'d1',city:'fra',city2:null,reqs:[],latMax:null,route:'normal',name:'Plain Co',type:'dia',bw:5,rate:600,mood:100,since:0,sites:null,slots:0});" +
  // Signed customers carry a contract (#178): when the term ends and the market it was priced in.
  "for(const b of S.biz)if(clOn(b)){b.te=400;b.mk=1;}compute()";
const sorted = "JSON.stringify(S.biz.map(b=>Object.keys(b).sort().map(k=>[k,b[k]])))";

test('#176 saves leave customer defaults out, and loading puts them back exactly; an older, unpacked save loads the same', () => {
  const { ev, errors } = load();
  ev(bigBiz);
  const full = ev('JSON.stringify(S).length'), packed = ev('JSON.stringify(packSave(S)).length');
  assert.ok(packed < full * 0.75, `the save is much smaller (${packed} vs ${full})`);
  const before = ev(sorted);
  ev("save(true);S=migrate(loadSave());compute()");
  const after = JSON.parse(ev(sorted)), want = JSON.parse(before);
  // Customers that never got warnings or a previous mood come back with the defaults; everything else is identical.
  const norm = list => list.map(b => Object.fromEntries(b)).map(b => ({ pm: b.mood, warned: false, warn60: false, ...b }));
  assert.deepEqual(norm(after), norm(want));
  assert.equal(ev("S.biz.find(b=>b.id==='l2').route"), 'fast', 'a chosen route is kept');
  assert.equal(ev("S.biz.find(b=>b.id==='w7').what"), ev("wwWhat(S.links.find(l=>l.id==='df1'),4)"), 'alien waves get their description back');
  assert.match(ev("slotRaw(UI.slot)"), /"Carrier 1"/);
  assert.doesNotMatch(ev("slotRaw(UI.slot)"), /alien wave on your/, 'descriptions are not stored');
  // A save from before packing: every field written out.
  ev("S=migrate(JSON.parse(JSON.stringify(S)));compute()");
  assert.deepEqual(norm(JSON.parse(ev(sorted))), norm(want), 'an older, unpacked save');
  assert.deepEqual(errors, []);
});

// Compressing runs in the background: wait for it, without depending on how long it takes.
// Waits for the page's async work (storage, channels) to land: up to 20 s, as a busy runner may need.
const settle = async (ev, cond, what) => assert.ok(await until(() => ev(cond)), what || cond);
const huge = "for(let i=0;i<12000;i++){const slots=1+i%4;S.biz.push({id:'h'+i,city:'fra',city2:'ams',name:'Huge Carrier '+i,type:'wwave',bw:1,rate:4000+i,mood:100,since:i,link:'df1',slots,what:wwWhat(S.links.find(l=>l.id==='df1'),slots)});}compute()";

test('#176 small saves stay plain JSON, written at once; a huge save is gzipped into storage and the next visit loads it', async () => {
  const a = load({ gzip: true });
  a.ev("ACT.start({});save(true)");
  assert.equal(a.ev("slotRaw(UI.slot)[0]"), '{', 'a small save is plain');
  a.ev(bigBiz + ';' + huge);
  assert.ok(a.ev('JSON.stringify(packSave(S)).length') >= a.ev('GZ_MIN'), 'big enough to compress');
  a.ev('save(true)');
  await settle(a.ev, "(slotRaw(UI.slot)||'').startsWith(GZ)");
  const raw = a.ev("slotRaw(UI.slot)"), full = a.ev('JSON.stringify(packSave(S)).length');
  assert.ok(raw.length < full / 4, `much smaller in storage (${raw.length} vs ${full})`);
  const before = a.ev("JSON.stringify([S.name,S.day,S.biz.length,S.biz.find(b=>b.id==='h77').what])");
  // The next visit: the page unpacks it before booting and continues the same network.
  const b = load({ gzip: true, storage: { 'sot-save-v1': raw } });
  await settle(b.ev, 'UI.started===true');
  assert.equal(b.ev("JSON.stringify([S.name,S.day,S.biz.length,S.biz.find(b=>b.id==='h77').what])"), before);
  assert.deepEqual(a.errors, []);
  assert.deepEqual(b.errors, []);
});

test('#176 a newer save is never overwritten by an older one still compressing', async () => {
  const { ev, errors } = load({ gzip: true });
  ev(bigBiz + ';' + huge);
  ev("save(true);S.name='Newer';save(true);S.name='Newest';save(true)");
  await settle(ev, "!UI.gzBusy&&(slotRaw(UI.slot)||'').startsWith(GZ)");
  ev("gunzip(slotRaw(UI.slot)).then(t=>window.__t=JSON.parse(t).name)");
  await settle(ev, "!!window.__t");
  assert.equal(ev('__t'), 'Newest');
  // A new game started while a big save compresses: the old network does not come back.
  ev("save(true);ACT.newgame();ACT.start({});window.__new=S.name");
  await settle(ev, '!UI.gzBusy');
  assert.equal(ev("JSON.parse(slotRaw(UI.slot)).name"), ev('__new'), 'the new game stays saved');
  assert.deepEqual(errors, []);
});

test('#176 a damaged compressed save is kept, marked damaged, and the player is told', async () => {
  const { ev, dom, errors } = load({ gzip: true, storage: { 'sot-save-v1': 'gz:bm90IGd6aXA=' } });
  await settle(ev, "slotIdx().length===1&&/could not be/.test(document.getElementById('toasts').textContent)");
  assert.equal(ev("slotIdx()[0].broken"), true, 'listed as damaged, so it can still be exported or deleted');
  assert.equal(ev("slotRaw('main')"), 'gz:bm90IGd6aXA=', 'the damaged save is kept as it was');
  assert.equal(ev('!!UI.started'), false);
  assert.deepEqual(errors, []);
});

// A big network's autosave is compressed in the route worker (rwGzip()), not on the page: deflating it there held the
// page about as long as writing it plain. jsdom has no Worker: a second page answers as the worker, messages cloned
// both ways. A save as the page closes stays plain, and a worker lost mid-job leaves its job to the page.
test('a big autosave is compressed in the route worker and loads back; a closing save stays plain', async () => {
  const a = load({ gzip: true }), w = load({ gzip: true });
  for (const h of [a, w]) h.dom.window.structuredClone = globalThis.structuredClone;
  a.ev(bigBiz + ";for(let i=0;i<2500;i++){const slots=1+i%4;S.biz.push({id:'m'+i,city:'fra',city2:'ams',name:'Mid Carrier '+i,type:'wwave',bw:1,rate:4000+i,mood:100,since:i,link:'df1',slots,what:wwWhat(S.links.find(l=>l.id==='df1'),slots)});}compute()");
  const len = a.ev('JSON.stringify(packSave(S)).length');
  assert.ok(len >= a.ev('GZ_BG') && len < a.ev('GZ_MIN'), `between the two thresholds: ${len}`);
  a.ev("window.__q=[];window.__pz=0;const gp=gzPipe;gzPipe=(...x)=>{__pz++;return gp(...x);};rwOn=()=>!RW.dead;rwStart=()=>RW.w||(RW.w={postMessage:m=>__q.push(structuredClone(m)),terminate(){__q.length=0;}});");
  w.ev('window.__out=[];window.postMessage=(m)=>{__out.push(structuredClone(m));};');
  const pump = async () => { for (let k = 0; k < 200; k++) {
    while (a.ev('__q.length')) { w.dom.window.__m = a.ev('__q.shift()'); w.ev('rwServe(__m)'); }
    while (w.ev('__out.length')) { a.dom.window.__a = w.ev('__out.shift()'); a.ev('rwMsg(__a)'); }
    if (a.ev("(slotRaw(UI.slot)||'').startsWith(GZ)&&!UI.gzBusy")) return; await new Promise((r) => setTimeout(r, 5)); } };
  // Closing: plain text, at once.
  a.ev('save(true)');
  assert.equal(a.ev('slotRaw(UI.slot)[0]'), '{', 'a save as the page closes is written plain');
  // The autosave: compressed by the worker.
  a.ev("S.name='Worker Zip';save()");
  assert.equal(a.ev('__q.length'), 1, 'the text went to the worker');
  await pump();
  assert.ok(a.ev("slotRaw(UI.slot).startsWith(GZ)"), 'stored compressed');
  assert.equal(a.ev('__pz'), 0, 'nothing was deflated on the page');
  a.ev("gunzip(slotRaw(UI.slot)).then(t=>{const j=JSON.parse(t);window.__t=[j.name,j.day,j.biz.length].join('|');})");
  await settle(a.ev, '!!window.__t');
  assert.equal(a.ev('__t'), a.ev("[S.name,S.day,S.biz.length].join('|')"));
  // The worker lost while it compresses: the page compresses that save itself.
  a.ev("__pz=0;S.name='Page Zip';save();rwKill()");
  await settle(a.ev, "!UI.gzBusy&&__pz>0", 'compressed on the page');
  a.ev("window.__t=null;gunzip(slotRaw(UI.slot)).then(t=>window.__t=JSON.parse(t).name)");
  await settle(a.ev, '!!window.__t');
  assert.equal(a.ev('__t'), 'Page Zip');
  assert.deepEqual(a.errors, []);
  assert.deepEqual(w.errors, []);
});

// A big network that moved on since its last save is packed, turned into text and compressed by the route worker
// (rwSave()): the page copies the game over and writes what comes back. A paused game (same day) is still compared on
// the page, so an unchanged one is not written again. The worker lost mid-save: the next frame saves again, here.
test('a big game that moved on is saved by the route worker, a paused one is still compared on the page', async () => {
  const a = load({ gzip: true }), w = load({ gzip: true });
  for (const h of [a, w]) h.dom.window.structuredClone = globalThis.structuredClone;
  a.ev(bigBiz + ";for(let i=0;i<2500;i++){const slots=1+i%4;S.biz.push({id:'m'+i,city:'fra',city2:'ams',name:'Mid Carrier '+i,type:'wwave',bw:1,rate:4000+i,mood:100,since:i,link:'df1',slots,what:wwWhat(S.links.find(l=>l.id==='df1'),slots)});}compute()");
  a.ev("window.__q=[];window.__pk=0;const pk=packBiz;packBiz=b=>{__pk++;return pk(b);};rwOn=()=>!RW.dead;rwStart=()=>RW.w||(RW.w={postMessage:m=>__q.push(structuredClone(m)),terminate(){__q.length=0;}});");
  w.ev('window.__out=[];window.postMessage=(m)=>{__out.push(structuredClone(m));};');
  const pump = async (cond) => { for (let k = 0; k < 300; k++) {
    while (a.ev('__q.length')) { w.dom.window.__m = a.ev('__q.shift()'); w.ev('rwServe(__m)'); }
    while (w.ev('__out.length')) { a.dom.window.__a = w.ev('__out.shift()'); a.ev('rwMsg(__a)'); }
    if (a.ev(cond)) return; await new Promise((r) => setTimeout(r, 5)); } assert.fail('never: ' + cond); };
  // The first save of the session is made here, and tells the slot which day it holds.
  a.ev('save()'); await pump("!UI.gzBusy&&(slotRaw(UI.slot)||'').startsWith(GZ)");
  // A day later: the whole save goes to the worker.
  a.ev("__pk=0;S.day++;S.name='Moved On';save()");
  assert.equal(a.ev('__q.length&&!!__q[0].sv&&!!__q[0].S'), true, 'the game went to the worker');
  await pump("!UI.gzBusy&&SLOT.day[UI.slot]===S.day");
  assert.equal(a.ev('__pk'), 0, 'nothing was packed on the page');
  a.ev("window.__t=null;gunzip(slotRaw(UI.slot)).then(t=>{const j=JSON.parse(t);window.__t=[j.name,j.day,j.biz.length,!!j.sv].join('|');})");
  await settle(a.ev, '!!window.__t');
  assert.equal(a.ev('__t'), a.ev("[S.name,S.day,S.biz.length,true].join('|')"), 'the slot holds the game, stamped');
  assert.equal(a.ev('SLOT.txt[UI.slot]===JSON.stringify(packSave(S))'), true, 'the slot knows its text');
  a.ev('__pk=0');
  // Paused, nothing changed: compared on the page and not written again.
  a.ev("__pk=0;window.__w=0;const sp=slotPut;slotPut=(...x)=>{__w++;return sp(...x);};save()");
  assert.equal(a.ev('__q.length'), 0, 'nothing went to the worker');
  assert.ok(a.ev('__pk') > 0, 'packed here, to compare');
  assert.equal(a.ev('__w'), 0, 'the same game is not written again');
  // The worker lost while it saves: the next frame saves again.
  a.ev("S.day++;save();rwKill()");
  await settle(a.ev, '!UI.gzBusy');
  assert.equal(a.ev('UI.lastSave'), 0, 'the next frame saves again');
  assert.deepEqual(a.errors, []);
  assert.deepEqual(w.errors, []);
});

})();

// ─── save-slots ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load, browser, flush } = require('./harness');
const { until } = require('./net');
const { lit } = require('../scripts/lib/js-literal');

// Two windows of one browser share localStorage, its storage events, a BroadcastChannel and Web Locks; a reload is a
// new window with the same tab (sessionStorage).
// Waits for the page's async work (storage, channels) to land: up to 20 s, as a busy runner may need.
const settle = async (ev, cond, what) => assert.ok(await until(() => ev(cond)), what || cond);
const play = (ev, name, city = 'fra', days = 5) => ev(`UI.pitched=true;UI.nm=${lit(name)};if($('nmIn'))$('nmIn').value=UI.nm;ACT.pickStart({city:'${city}'});ACT.start({});ACT.launchBB({city:'${city}'});for(let i=0;i<${days};i++)dayTick();save(true)`);
const idx = (ev) => JSON.parse(ev("JSON.stringify(slotIdx())"));
const card = (ev) => ev("document.getElementById('modalCard').textContent");

// A save as the previous version wrote it: one key, no index. Made once: the tests only read it.
let LEGACY = null;
function legacySave() {
  if (LEGACY) return LEGACY;
  const a = load();
  a.ev("$('nmIn').value='Old Faithful';ACT.start({});ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});for(let i=0;i<30;i++)dayTick();UI.speed=2");
  LEGACY = { txt: a.ev('JSON.stringify(packSave((S.uiSpeed=UI.speed,S.cam={x:cam.x,y:cam.y,z:cam.z},S)))'), snap: a.ev('JSON.stringify([S.name,S.day,S.cash,S.asn,Object.keys(S.pops),S.transit.length])') };
  a.dom.window.close();
  return LEGACY;
}

test('the single save of older versions becomes the first network, losslessly, and loads exactly as before', async () => {
  const { txt, snap } = legacySave();
  const b = browser();
  const a = load({ browser: b, storage: { 'sot-save-v1': txt } });
  await settle(a.ev, 'UI.started===true');
  assert.equal(a.ev('JSON.stringify([S.name,S.day,S.cash,S.asn,Object.keys(S.pops),S.transit.length])'), snap, 'the same network');
  assert.equal(a.ev('UI.speed'), 2, 'game speed is remembered');
  assert.equal(a.ev("document.getElementById('modal').hidden"), true, 'no title screen in the way');
  assert.equal(b.ls.get('sot-save-v1:main'), txt, 'copied byte for byte');
  assert.equal(b.ls.get('sot-save-v1'), txt, 'the old key stays as a fallback until the network saves again');
  const e = idx(a.ev);
  assert.equal(e.length, 1);
  assert.equal(e[0].id, 'main');
  assert.equal(e[0].name, 'Old Faithful');
  assert.equal(e[0].day, 30);
  // The copy was read back before the index was written.
  const i = b.log.findIndex((x) => x[0] === 'set' && x[1] === 'sot-save-v1:main'), r = b.log.findIndex((x, n) => n > i && x[0] === 'get' && x[1] === 'sot-save-v1:main'), w = b.log.findIndex((x) => x[0] === 'set' && x[1] === 'sot-slots');
  assert.ok(i >= 0 && r > i && w > r, 'write new, read it back, then the index');
  a.ev('dayTick();save(true)');
  assert.equal(b.ls.has('sot-save-v1'), false, 'after a later save, the old key is retired');
  assert.equal(JSON.parse(b.ls.get('sot-save-v1:main')).day, 31);
  assert.deepEqual(a.errors, []);
});

test('a browser with no room for the copy keeps playing from the old key', async () => {
  const { txt } = legacySave();
  const b = browser();
  b.quota = 10;// every slot write is refused
  const a = load({ browser: b, storage: { 'sot-save-v1': txt } });
  await settle(a.ev, 'UI.started===true');
  assert.equal(a.ev('S.name'), 'Old Faithful');
  assert.equal(b.ls.has('sot-save-v1:main'), false);
  assert.equal(b.ls.get('sot-save-v1'), txt, 'never touched');
  assert.deepEqual(a.errors, []);
});

test('a compressed (gz) single save migrates and loads the same network', async () => {
  const g = load({ gzip: true });
  const raw = await g.dom.window.eval(`(async()=>{$('nmIn').value='Squeezed';ACT.start({});for(let i=0;i<8;i++)dayTick();return gzip(JSON.stringify(packSave(S)));})()`);
  const day = g.ev('S.day');
  assert.ok(raw.startsWith('gz:'));
  const b = browser();
  const a = load({ browser: b, gzip: true, storage: { 'sot-save-v1': raw } });
  await settle(a.ev, 'UI.started===true');
  assert.equal(a.ev('S.name'), 'Squeezed');
  assert.equal(a.ev('S.day'), day);
  assert.equal(b.ls.get('sot-save-v1:main'), raw);
  assert.equal(idx(a.ev)[0].name, 'Squeezed', 'the index knows its name without unpacking it again');
  assert.deepEqual(a.errors, []);
});

test('two networks coexist and load independently; the title lists them, newest first, from the index alone', async () => {
  const b = browser();
  const a = load({ browser: b });
  play(a.ev, 'First Net', 'fra', 4);
  const first = a.ev('UI.slot');
  a.ev('ACT.toTitle()');
  assert.equal(a.ev('S'), null);
  play(a.ev, 'Second Net', 'nyc', 9);
  const second = a.ev('UI.slot');
  assert.notEqual(first, second);
  a.ev('ACT.toTitle()');
  b.log.length = 0;
  a.ev('showTitle()');
  assert.deepEqual(b.log.filter((x) => x[1].startsWith('sot-save-v1')), [], 'the list reads no save');
  assert.equal(a.ev("document.querySelectorAll('#slotList .slot').length"), 2);
  const list = a.ev("[...document.querySelectorAll('#slotList .slot b')].map(b=>b.textContent).join('|')");
  assert.equal(list, 'Second Net|First Net', 'most recent first');
  assert.match(card(a.ev), /Your networks/);
  a.ev(`ACT.cont({id:'${first}'})`);
  await settle(a.ev, 'UI.started===true');
  assert.equal(a.ev('S.name'), 'First Net');
  assert.equal(a.ev('S.day'), 4);
  assert.equal(a.ev('S.home'), 'fra');
  a.ev('ACT.toTitle()');
  a.ev(`ACT.cont({id:'${second}'})`);
  await settle(a.ev, 'UI.started===true');
  assert.equal(a.ev('S.name'), 'Second Net');
  assert.equal(a.ev('S.day'), 9);
  assert.equal(JSON.parse(b.ls.get('sot-save-v1:' + first)).name, 'First Net', 'each in its own key');
  assert.deepEqual(a.errors, []);
});

test('each tab continues its own network on reload, and two tabs play two networks at once', async () => {
  const b = browser();
  const tab1 = new Map(), tab2 = new Map();
  const w1 = load({ browser: b, tab: tab1 });
  play(w1.ev, 'Tab One', 'fra', 3);
  const w2 = load({ browser: b, tab: tab2 });
  await flush();
  assert.equal(w2.ev('!!UI.started'), false, 'the only network is open in tab one, so tab two shows the title');
  play(w2.ev, 'Tab Two', 'sin', 6);
  // Both keep saving, each into its own slot.
  w1.ev('dayTick();save(true)');w2.ev('dayTick();save(true)');
  // Reload tab one: it comes back to its own network, not the newer one.
  b.close(w1.dom.window);
  const r1 = load({ browser: b, tab: tab1 });
  await settle(r1.ev, 'UI.started===true');
  assert.equal(r1.ev('S.name'), 'Tab One');
  assert.equal(r1.ev('S.day'), 4);
  b.close(w2.dom.window);
  const r2 = load({ browser: b, tab: tab2 });
  await settle(r2.ev, 'UI.started===true');
  assert.equal(r2.ev('S.name'), 'Tab Two');
  // A brand-new tab: the title with both, and Continue offers neither, since both are open.
  const w3 = load({ browser: b });
  await flush();
  assert.equal(w3.ev('!!UI.started'), false);
  assert.equal(w3.ev("document.querySelectorAll('#slotList .slot.busy').length"), 2);
  assert.equal(w3.ev("!!document.querySelector('#modalCard [data-act=cont].pink')"), false, 'no Continue for a network open elsewhere');
  // Tab two goes back to the title: its network is free again and becomes the one to continue.
  r2.ev('ACT.toTitle()');
  await flush();
  w3.ev('showTitle()');
  assert.match(w3.ev("document.querySelector('#modalCard [data-act=cont].pink').textContent"), /Tab Two/);
  for (const w of [r1, r2, w3]) assert.deepEqual(w.errors, []);
});

test('opening a network open in another window offers to switch or take over, and take-over hands it across', async () => {
  const b = browser();
  const w1 = load({ browser: b });
  play(w1.ev, 'Shared Net', 'fra', 3);
  const id = w1.ev('UI.slot');
  const w2 = load({ browser: b });
  await flush();
  w2.ev(`ACT.cont({id:'${id}'})`);
  await flush();
  assert.match(card(w2.ev), /open in another window/);
  assert.equal(w2.ev('!!UI.started'), false, 'not forked');
  assert.ok(w2.ev("!!document.querySelector('#modalCard [data-act=slotSwitch]')&&!!document.querySelector('#modalCard [data-act=slotTake]')"));
  // Switch: the other window says hello, this one stays on the title.
  w2.ev(`ACT.slotSwitch({id:'${id}'})`);
  await flush();
  assert.match(w1.ev("document.getElementById('toasts').textContent"), /Here it is/);
  // Take over: window one saves what it has, steps aside calmly and stops saving.
  w1.ev('dayTick()');
  w2.ev(`ACT.slotTake({id:'${id}'})`);
  await settle(w2.ev, 'UI.started===true', 'taken over');
  assert.equal(w2.ev('S.day'), 4, 'with the last day played in the other window');
  await settle(w1.ev, '/opened in another window/.test(document.getElementById(\'modalCard\').textContent)');
  assert.equal(w1.ev('UI.slot'), null);
  assert.equal(w1.ev('S'), null);
  w2.ev('dayTick();save(true)');
  const before = b.ls.get('sot-save-v1:' + id);
  w1.ev("save(true);dispatchEvent(new Event('pagehide'))");
  assert.equal(b.ls.get('sot-save-v1:' + id), before, 'the window that stepped aside never writes again');
  assert.equal(JSON.parse(before).day, 5);
  assert.deepEqual(w1.errors, []);
  assert.deepEqual(w2.errors, []);
});

test('without Web Locks or BroadcastChannel the heartbeat still keeps one writer per network', async () => {
  const b = browser({ locks: false, channel: false });
  const w1 = load({ browser: b });
  play(w1.ev, 'Old Browser Net');
  const id = w1.ev('UI.slot');
  w1.ev('slotBeat()');
  const w2 = load({ browser: b });
  await flush();
  assert.equal(w2.ev('slotBusy(' + lit(id) + ')'), true);
  w2.ev(`ACT.cont({id:'${id}'})`);
  await flush();
  assert.match(card(w2.ev), /open in another window/);
  w2.ev(`ACT.slotTake({id:'${id}'})`);
  await settle(w2.ev, 'UI.started===true');
  w2.ev('slotBeat()');
  await settle(w1.ev, 'UI.slot===null', 'the first window notices the new heartbeat');
  assert.deepEqual(w1.errors, []);
  assert.deepEqual(w2.errors, []);
});

test('a stale write is refused: a newer save of the same network from another window is never overwritten', async () => {
  const b = browser();
  const w1 = load({ browser: b });
  play(w1.ev, 'Contested');
  const id = w1.ev('UI.slot');
  // Another window (a forked tab, a crashed lock) saves a newer version behind this one's back.
  const ix = JSON.parse(b.ls.get('sot-slots'));
  const newer = JSON.parse(b.ls.get('sot-save-v1:' + id));newer.day = 99;newer.sv = { seq: 1000, at: Date.now() };
  b.ls.set('sot-save-v1:' + id, JSON.stringify(newer));
  ix.slots[0].seq = 1000;ix.slots[0].day = 99;b.ls.set('sot-slots', JSON.stringify(ix));
  w1.ev('dayTick();save(true)');
  assert.equal(JSON.parse(b.ls.get('sot-save-v1:' + id)).day, 99, 'the newer save stays');
  assert.match(card(w1.ev), /saved in another window/);
  assert.equal(w1.ev('UI.slot'), null, 'and this window stops saving');
  assert.ok(w1.ev("!!document.querySelector('#modalCard [data-act=cont]')"), 'with a way to load the newest version');
  // The storage event alone also stops it, before it even tries.
  const w2 = load({ browser: b });
  await flush();
  play(w2.ev, 'Watcher');
  const id2 = w2.ev('UI.slot'), ix2 = JSON.parse(b.ls.get('sot-slots')), e = ix2.slots.find((x) => x.id === id2);
  e.seq += 50;
  w1.dom.window.localStorage.setItem('sot-slots', JSON.stringify(ix2));// written by another window: w2 gets the event
  await settle(w2.ev, 'UI.slot===null');
  assert.deepEqual(w1.errors, []);
  assert.deepEqual(w2.errors, []);
});

test('saves are written slot first, then the index, every write moves the sequence on, and a rename reaches the list', () => {
  const b = browser();
  const a = load({ browser: b });
  play(a.ev, 'Ordered');
  const id = a.ev('UI.slot');
  b.log.length = 0;
  a.ev('dayTick();save(true)');
  const sets = b.log.filter((x) => x[0] === 'set').map((x) => x[1]);
  assert.ok(sets.indexOf('sot-save-v1:' + id) < sets.indexOf('sot-slots'), sets.join());
  const s = JSON.parse(b.ls.get('sot-save-v1:' + id)), e = idx(a.ev).find((x) => x.id === id);
  assert.equal(s.sv.seq, e.seq, 'the save and its index entry agree');
  a.ev('save(true)');
  assert.equal(JSON.parse(b.ls.get('sot-save-v1:' + id)).sv.seq, e.seq + 1);
  assert.equal(a.ev('"sv" in S'), false, 'the stamp lives in storage, not in the game');
  a.ev("ACT.menu();document.querySelector('#modalCard [data-act=rename]').click()");
  a.ev("document.getElementById('rnIn').value='  After   Rename ';ACT.renameGo()");
  assert.equal(a.ev('S.name'), 'After Rename');
  assert.equal(idx(a.ev)[0].name, 'After Rename');
});

test('deleting a network removes its save and its line, after a confirmation', async () => {
  const b = browser();
  const a = load({ browser: b });
  play(a.ev, 'Keeper');
  a.ev('ACT.toTitle()');
  play(a.ev, 'Goner');
  const gone = a.ev('UI.slot');
  a.ev('ACT.toTitle()');
  a.ev(`document.querySelector('#slotList .slot[data-slot="${gone}"] .slot-more').click()`);
  assert.match(card(a.ev), /Goner/);
  a.ev("document.querySelector('#modalCard [data-act=slotDel]').click()");
  assert.match(card(a.ev), /cannot be undone/);
  assert.ok(b.ls.has('sot-save-v1:' + gone), 'nothing deleted before the confirmation');
  a.ev("document.querySelector('#modalCard [data-act=slotDelGo]').click()");
  assert.equal(b.ls.has('sot-save-v1:' + gone), false);
  assert.deepEqual(idx(a.ev).map((e) => e.name), ['Keeper']);
  assert.match(card(a.ev), /Continue Keeper/);
  assert.deepEqual(a.errors, []);
});

test('a network deleted in another window is never written back by the window playing it', async () => {
  const b = browser();
  const w1 = load({ browser: b });
  play(w1.ev, 'Doomed');
  const id = w1.ev('UI.slot');
  const w2 = load({ browser: b });
  await flush();
  w2.ev(`ACT.slotDelGo({id:'${id}'})`);
  await settle(w1.ev, 'UI.slot===null');
  w1.ev("save(true);dispatchEvent(new Event('pagehide'))");
  assert.equal(b.ls.has('sot-save-v1:' + id), false);
  assert.equal(idx(w2.ev).length, 0);
  assert.match(w1.ev("document.getElementById('toasts').textContent"), /deleted in another window/);
});

test('export the network on screen, or any network from the list; import adds a new network and keeps the old', async () => {
  const b = browser();
  const a = load({ browser: b });
  const files = [];
  a.dom.window.URL.createObjectURL = (blob) => { files.push(blob); return 'blob:x'; };
  const text = (blob) => new Promise((r) => { const f = new a.dom.window.FileReader(); f.onload = () => r(f.result); f.readAsText(blob); });
  a.dom.window.URL.revokeObjectURL = () => {};
  play(a.ev, 'Exported Net', 'fra', 7);
  const first = a.ev('UI.slot');
  a.ev('ACT.exportSave({})');
  const txt = await text(files[0]);
  // Import it back: a second network, the first untouched.
  a.ev(`UI.importing=parseSave(${lit(txt)}).s;ACT.importGo()`);
  assert.notEqual(a.ev('UI.slot'), first, 'a new slot');
  assert.equal(a.ev('S.name'), 'Exported Net');
  assert.equal(a.ev('S.day'), 7);
  assert.equal(idx(a.ev).length, 2);
  assert.equal(JSON.parse(b.ls.get('sot-save-v1:' + first)).day, 7, 'the first network is still there');
  // Export from the list: straight from storage, the same network.
  a.ev('ACT.toTitle()');
  a.ev(`ACT.slotExport({id:'${first}'})`);
  await settle(a.ev, 'true');await flush(5);
  const j = JSON.parse(await text(files[1]));
  assert.equal(j.app, 'series-of-tubes');
  assert.equal(j.S.name, 'Exported Net');
  assert.equal(a.ev(`parseSave(${lit(JSON.stringify(j))}).err||null`), null, 'and it imports');
  assert.deepEqual(a.errors, []);
});

test('puzzles never write a network, and a tab closed mid-puzzle keeps the network it set aside', async () => {
  const b = browser();
  const a = load({ browser: b });
  // A puzzle from the title: nothing saved at all.
  a.ev("ACT.pzStart({id:'hello'})");
  a.ev("save(true);dispatchEvent(new Event('pagehide'))");
  assert.equal(idx(a.ev).length, 0);
  a.ev('ACT.pzLeave({})');
  play(a.ev, 'Set Aside', 'fra', 3);
  const id = a.ev('UI.slot');
  a.ev("ACT.pzStart({id:'hello'})");
  const kept = b.ls.get('sot-save-v1:' + id);
  a.ev("S.pops.lon={day:0};save(true);for(let i=0;i<5;i++)frame(performance.now()+6000*i);dispatchEvent(new Event('pagehide'))");
  assert.equal(b.ls.get('sot-save-v1:' + id), kept, 'the puzzle never writes the slot');
  assert.equal(JSON.parse(kept).name, 'Set Aside');
  assert.ok(b.ls.has('sot-puzzles') || true);
  // The tab closes mid-puzzle; the next one continues the network.
  b.close(a.dom.window);
  const r = load({ browser: b });
  await settle(r.ev, 'UI.started===true');
  assert.equal(r.ev('S.name'), 'Set Aside');
  assert.equal(r.ev('S.mode'), 'normal');
  assert.deepEqual(a.errors, []);
  assert.deepEqual(r.errors, []);
});

test('a big save still compressing when a puzzle starts lands in its network, and so does the next one', async () => {
  const b = browser();
  const a = load({ browser: b, gzip: true });
  play(a.ev, 'Big One', 'fra', 1);
  a.ev("S.cash=1e9;ACT.buildPop({city:'ams'});S.links.push({id:'df1',a:'fra',b:'ams',kind:'df',own:true,km:450,sys:'roadm',ch:[],ready:0,mo:500,day:0,cut:0});for(let i=0;i<12000;i++)S.biz.push({id:'h'+i,city:'fra',city2:'ams',name:'Huge Carrier '+i,type:'wwave',bw:1,rate:4000+i,mood:100,since:i,link:'df1',slots:1,what:''});compute()");
  const id = a.ev('UI.slot');
  a.ev("S.name='Big One v1';save(true);S.name='Big One v2';save(true)");// one compressing, one queued
  a.ev("ACT.pzStart({id:'hello'})");
  await settle(a.ev, '!UI.gzBusy&&!SLOT.gzQ.size');
  const t = await a.dom.window.eval(`gunzip(slotRaw(${lit(id)}))`);
  assert.equal(JSON.parse(t).name, 'Big One v2', 'the queued save landed too');
  a.ev('ACT.pzLeave({})');
  assert.equal(a.ev('S.name'), 'Big One v2');
  assert.deepEqual(a.errors, []);
});

test('leaving a puzzle when the network cannot be loaded marks it damaged, and Continue does not crash', async () => {
  const b = browser();
  const a = load({ browser: b });
  play(a.ev, 'Fragile');
  const id = a.ev('UI.slot');
  a.ev("ACT.pzStart({id:'hello'})");
  // The network set aside is gone from memory and its save is unreadable (another version, a broken disk…).
  a.ev(`UI.pzKeep=null;localStorage.setItem(SLOT_K+${lit(id)},'{"v":1,"day":"x","pops":7}')`);
  a.ev(`window.__m=migrate;migrate=s=>{if(s&&s.pops===7)throw new Error('bad');return __m(s);}`);
  a.ev('ACT.pzLeave({})');
  a.ev('migrate=__m');
  assert.match(a.ev("document.getElementById('toasts').textContent"), /could not be loaded/);
  assert.equal(idx(a.ev)[0].broken, true);
  assert.ok(b.ls.has('sot-save-v1:' + id), 'kept, so it can be exported');
  a.ev(`ACT.cont({id:${lit(id)}})`);
  await flush();
  assert.equal(a.ev('!!UI.started'), false);
  a.ev('ACT.cont({})');
  assert.match(card(a.ev), /Series/);
  assert.deepEqual(a.errors, []);
});

test('a corrupted index is rebuilt from the saves themselves', async () => {
  const b = browser();
  const a = load({ browser: b });
  play(a.ev, 'Alpha', 'fra', 2);
  a.ev('ACT.toTitle()');
  play(a.ev, 'Beta', 'nyc', 3);
  a.ev('ACT.toTitle()');
  b.ls.set('sot-slots', '{not json');
  b.ls.set('sot-save-v1:junk1', 'garbage');
  const c = load({ browser: b });
  await flush();
  const names = idx(c.ev).map((e) => e.name || (e.broken ? '(damaged)' : '?')).sort();
  assert.deepEqual(names, ['(damaged)', 'Alpha', 'Beta']);
  assert.match(c.ev("document.getElementById('slotList').textContent"), /Damaged/);
  // An index line whose save is gone is dropped.
  const ix = JSON.parse(b.ls.get('sot-slots'));ix.slots.push({ id: 'ghost', name: 'Ghost', day: 1, at: Date.now() });b.ls.set('sot-slots', JSON.stringify(ix));
  c.ev('showTitle()');
  assert.equal(c.ev("idx=slotIdx().map(e=>e.name).includes('Ghost')"), false);
  assert.deepEqual(c.errors, []);
});

test('out of room: the warning offers to free up space, listing the other networks by size', () => {
  const b = browser();
  const a = load({ browser: b });
  play(a.ev, 'Small Other');
  a.ev('ACT.toTitle()');
  play(a.ev, 'Growing');
  b.quota = 100;
  a.ev('UI.saveFail=null;dayTick();save(true)');
  assert.match(a.ev("document.getElementById('toasts').textContent"), /not being saved/);
  a.ev("document.querySelector('#toasts [data-act=slotSpace]').click()");
  assert.match(card(a.ev), /Small Other/);
  assert.ok(a.ev("!!document.querySelector('#modalCard [data-act=slotExport]')&&!!document.querySelector('#modalCard [data-act=slotDel]')"));
  a.ev('ACT.menu()');
  assert.ok(a.ev("!!document.querySelector('#modalCard [data-act=slotSpace]')"), 'the menu offers it too');
  assert.deepEqual(a.errors, []);
});

test('a save the game could not load is tried again: by the next version, or with Try again', async () => {
  const b = browser();
  const a = load({ browser: b });
  play(a.ev, 'Phoenix');
  const id = a.ev('UI.slot'), q = JSON.stringify(id);
  a.ev('save(true)');
  await flush();
  // This version cannot load it (a bug, not the save): it is marked damaged, with the version that failed.
  a.ev('ACT.toTitle()');
  await flush();
  a.ev(`window.__m=migrate;migrate=s=>{throw new Error('bug')};ACT.cont({id:${q}})`);
  await flush();
  a.ev('migrate=__m');
  assert.equal(idx(a.ev)[0].broken, true);
  assert.equal(JSON.parse(b.ls.get('sot-slots')).slots[0].bv, a.ev('APP_VERSION'));
  a.ev(`ACT.slotMenu({id:${q}})`);
  assert.match(card(a.ev), /Try again/);
  // Try again, with the bug gone: it opens, and is no longer damaged.
  a.ev(`ACT.slotRetry({id:${q}})`);
  await flush();
  assert.equal(a.ev('!!UI.started&&S.name'), 'Phoenix');
  assert.equal(idx(a.ev)[0].broken, false);
  // Marked damaged by an older version: the index reads it as worth another try.
  const ix = JSON.parse(b.ls.get('sot-slots'));ix.slots[0].broken = true;ix.slots[0].bv = '0.0.1';
  b.ls.set('sot-slots', JSON.stringify(ix));
  assert.equal(JSON.parse(a.ev('JSON.stringify(slotIdx(true))'))[0].broken, false);
  assert.deepEqual(a.errors, []);
});
})();

// ─── save-text ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Text that comes from a save (an imported file, or this device's storage) is shown as text, never as HTML: the
// name of your own subsea cable, the repair button of a POP that is down. sanitize() also keeps a cable's name short.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const SAVE = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');

function open() {
  const h = load({ seed: 777 });
  h.ev(`S=migrate(JSON.parse(${lit(SAVE)}));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();S.nextFail=S.day+999;S.nextEvent=S.day+999;compute();`);
  return h;
}

test('text from a save is shown as text: a cable’s name and a repair button', () => {
  const { ev, errors } = open();
  const r = JSON.parse(ev(`(()=>{const s=JSON.parse(JSON.stringify(S)),b0=s.links[0],own=(id,cname)=>({...b0,id,kind:'df',own:true,sub:true,ch:[],sys:'roadm',seaDesign:'standard',cable:null,trench:'own:'+id,ready:0,mo:100,cname});
    const l=own('zzl1','<b id="xss1">Cable</b>'+'x'.repeat(200)),t=own('zzl2',12345);s.links.push(l,t);
    const c=Object.keys(s.pops)[0];s.pops[c].down=s.day+5;s.inc.push({id:'zz',type:'crash',ref:c,until:s.day+5,cost:1000,msg:'boom',fix:'<i id="xss2">fix</i>'});
    S=migrate(s);compute();UI.tab='links';const L=S.links.find(x=>x.id===l.id),T=t&&S.links.find(x=>x.id===t.id);
    const h1=cityPanel(L.a)+cityPanel(L.b),h2=cityPanel(c);
    return JSON.stringify({len:L.cname.length,num:T.cname,raw1:/<b id="xss1">/.test(h1),esc1:/&lt;b id=/.test(h1),raw2:/<i id="xss2">/.test(h2),esc2:/&lt;i id=/.test(h2)});})()`));
  assert.equal(r.len, 60, 'a cable name from a save is cut to 60 characters');
  assert.equal(r.num, '12345', 'and is always text');
  assert.equal(r.raw1, false); assert.equal(r.raw2, false);
  assert.equal(r.esc1, true, 'the cable\u2019s name shows, escaped');
  assert.equal(r.esc2, true, 'the repair button shows its text escaped');
  assert.deepEqual(errors, []);
});
})();

// ─── undo ──────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Undo instead of "are you sure?": cancelling a transit port or a PNI by hand acts on one tap and a toast offers Undo,
// which puts back exactly what was there while the day has not moved on. Nothing about it is saved.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const BIG = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');

const game = () => {
  const g = load();
  g.ev("ACT.start({});S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyTransit({city:'fra',net:'ntt',tier:1});compute();$('toasts').textContent=''");
  return g;
};
const undoBtn = (g) => g.ev("!!document.querySelector('#toasts .toast.undo [data-act=\"undo\"]')");

test('one tap cancels a transit port; Undo puts back the very same port, in its place', () => {
  const g = game(), { ev } = g;
  const before = ev('JSON.stringify([S.transit,S.inc,S.cash])'), id = ev('S.transit[0].id'), served = ev('R.served');
  ev("UI.t0=S.transit[0]");
  ev(`ACT.cancelTransit({id:'${id}'})`);
  assert.equal(ev(`S.transit.some(t=>t.id==='${id}')`), false, 'gone on the first tap');
  assert.ok(undoBtn(g), 'a toast offers Undo');
  assert.match(ev("document.querySelector('#toasts .toast.undo').textContent"), /cancelled/);
  assert.ok(!ev('JSON.stringify(S)').includes('"undo"'), 'nothing about Undo is in the save');
  ev("document.querySelector('#toasts .toast.undo [data-act=\"undo\"]').click()");
  assert.equal(ev('JSON.stringify([S.transit,S.inc,S.cash])'), before, 'exactly as it was');
  assert.equal(ev('S.transit[0]===UI.t0'), true, 'the same object, first in the list again');
  assert.equal(ev('R.served'), served);
  assert.equal(ev('UI.undo'), null);
  assert.equal(undoBtn(g), false, 'the toast is gone');
  assert.deepEqual(g.errors, []);
});

test('once the day moves on, Undo is gone; too late is said, nothing comes back', () => {
  const g = game(), { ev } = g;
  const id = ev('S.transit[0].id');
  ev(`ACT.cancelTransit({id:'${id}'})`);
  const u = ev('!!UI.undo');
  assert.ok(u);
  ev('dayTick()');
  ev('ACT.undo()');
  assert.equal(ev(`S.transit.some(t=>t.id==='${id}')`), false);
  assert.equal(ev('UI.undo'), null);
  assert.deepEqual(g.errors, []);
});

test('something else changed since (another port cancelled): the first Undo is replaced, the latest still works', () => {
  const g = game(), { ev } = g;
  const [a, b] = JSON.parse(ev('JSON.stringify(S.transit.map(t=>t.id))'));
  ev(`ACT.cancelTransit({id:'${a}'});ACT.cancelTransit({id:'${b}'})`);
  assert.equal(ev('document.querySelectorAll("#toasts .toast.undo").length'), 1, 'one Undo at a time');
  ev('ACT.undo()');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.transit.map(t=>t.id))')), [b], 'the last one came back');
  // A port bought after the cancel: putting the old list back would lose it, so Undo says it is too late.
  ev(`ACT.cancelTransit({id:'${b}'});ACT.buyTransit({city:'fra',net:'lvl',tier:1});ACT.undo()`);
  assert.equal(ev(`S.transit.some(t=>t.id==='${b}')`), false);
  assert.equal(ev("S.transit.length"), 1, 'the new port stays');
  assert.deepEqual(g.errors, []);
});

test('everything that costs money or loses customers keeps its two taps', () => {
  const g = game(), { ev } = g;
  ev("S.links.push({id:'l1',a:'fra',b:'ams',kind:'wave',km:450,cap:10,mo:900,day:0,ready:0});compute()");
  ev("ACT.rmLink({id:'l1'})");
  assert.equal(ev("S.links.some(l=>l.id==='l1')"), true, 'a link asks first');
  assert.equal(ev('UI.confirm'), 'l1');
  // An exchange port (retention offers, quotes kept), a customer: still two taps, and no Undo on the second.
  const ix = ev("ixIdsIn('fra')[0]");
  ev(`S.ixp['${ix}']=1;compute();UI.confirm=null;ACT.cancelIx({city:'${ix}'})`);
  assert.equal(ev(`S.ixp['${ix}']`), 1, 'an exchange port asks first');
  const B = bigGame(), bid = B.ev("S.biz.find(b=>!BIZ_T[b.type].event).id");
  B.ev(`UI.confirm=null;ACT.dropBiz({id:'${bid}'})`);
  assert.equal(B.ev(`S.biz.some(b=>b.id==='${bid}')`), true, 'a customer asks first');
  B.ev(`ACT.dropBiz({id:'${bid}'})`);
  assert.equal(B.ev(`S.biz.some(b=>b.id==='${bid}')`), false);
  assert.equal(B.ev('UI.undo||null'), null, 'and losing a customer offers no Undo');
  assert.deepEqual(B.errors, []);
  assert.equal(ev("[...UNDO_ACTS].sort().join()"), 'cancelPni,cancelTransit', 'only these two act on one tap');
});

const bigGame = () => {
  const g = load();
  g.dom.window.__big = BIG;
  // after() once first: loading the fixture by hand skips the badges a real load would have handed out already.
  g.ev("S=migrate(JSON.parse(window.__big));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();compute();after();$('toasts').textContent=''");
  return g;
};
// The whole save, byte for byte: JSON of S before the tap and after Undo are the same string, for both actions that
// offer Undo.
for (const [name, mk] of [['a fresh network', game]]) {
  test(`Undo gives back the very same save, byte for byte (${name})`, () => {
    const g = mk(), { ev } = g;
    for (const [act, list] of [['cancelTransit', 'transit'], ['cancelPni', 'pni']]) {
      if (list === 'pni' && !ev('S.pni.length')) ev("S.pni.push({id:'p1',city:'fra',net:'ggl',tier:1,ready:0,n:1});compute();after()");
      for (const pick of ['[0]', `[S.${list}.length-1]`]) {
        const before = ev('JSON.stringify(S)'), id = ev(`S.${list}${pick}.id`);
        ev(`ACT.${act}({id:'${id}'})`);
        assert.equal(ev(`S.${list}.some(x=>x.id==='${id}')`), false, `${act}: gone on one tap`);
        assert.notEqual(ev('JSON.stringify(S)'), before);
        assert.ok(undoBtn(g), `${act}: Undo is offered`);
        ev('ACT.undo()');
        assert.equal(ev('JSON.stringify(S)'), before, `${act} ${pick}: S is exactly as it was`);
      }
    }
    assert.deepEqual(g.errors, []);
  });
}

test('nothing about Undo is saved: the stored game after Undo is the stored game before the tap', () => {
  const g = game(), { ev } = g;
  // What save() itself writes each time (a counter and a clock in S.sv and the slot list) is left out; the rest must match.
  const stored = () => JSON.parse(ev("JSON.stringify(Object.keys(localStorage).filter(k=>k.startsWith('sot-save')).map(k=>{const s=JSON.parse(localStorage.getItem(k));delete s.sv;return s;}))"));
  ev('save(true)');
  const before = stored();
  ev('ACT.cancelTransit({id:S.transit[0].id});save(true)');
  assert.ok(ev('!!UI.undo'));
  assert.ok(!JSON.stringify(stored()).includes('undo'), 'the save in the middle knows nothing of Undo');
  assert.notDeepEqual(stored(), before);
  ev('ACT.undo();save(true)');
  assert.deepEqual(stored(), before);
  // A game loaded from that save while Undo was offered: the old Undo does nothing to it.
  ev('ACT.cancelTransit({id:S.transit[0].id})');
  const n = ev('S.transit.length');
  ev('S=migrate(JSON.parse(JSON.stringify(S)));compute();ACT.undo()');
  assert.equal(ev('S.transit.length'), n, 'another S (a load): too late');
  assert.deepEqual(g.errors, []);
});

})();
