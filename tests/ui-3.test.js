// Panels, folds, toasts, settings, help, search and the phone layouts. (part 3 of 3)
// One block per area, each in a function of its own so their names never clash.

// ─── city-picker ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #343: on a crowded phone map, dragging from a POP to a city far away is fiddly. A POP's panel can open the city
// finder in link mode: type the other end, pick it, and get the same link window the drag would have opened.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const start = "ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9;S.cash=1e9";
const home = ev => ev("Object.keys(S.pops)[0]");

test('#343 a POP panel has a Link to a city button that opens the finder in link mode', () => {
  const { ev, dom, errors } = load();
  ev(start);
  const a = home(ev);
  ev(`UI.sel={type:'city',id:${lit(a)}};UI.tab='links';renderPanel()`);
  const doc = dom.window.document;
  const b = [...doc.querySelectorAll('#panelBody [data-act="findLink"]')];
  assert.equal(b.length, 1, 'one button in the fiber section');
  assert.match(b[0].textContent, /Link to a city/);
  b[0].click();
  assert.equal(ev("$('modal').hidden"), false);
  assert.equal(ev("$('modal').className"), 'find');
  assert.match(doc.getElementById('modalCard').textContent, new RegExp(`New link from ${ev(`CITY[${lit(a)}].name`)}`));
  // Rows open the link window, not the map jump.
  ev("$('findIn').value='sydney';$('findIn').dispatchEvent(new Event('input',{bubbles:true}))");
  const row = doc.querySelector('#findList .findrow');
  assert.equal(row.dataset.act, 'linkTo');
  assert.deepEqual(JSON.parse(row.dataset.args), { a, b: 'syd' });
  assert.deepEqual(errors, []);
});

test('#343 picking a city opens the same link window as dragging there, and Enter picks the first match', () => {
  const { ev, dom, errors } = load();
  ev(start);
  const a = home(ev), doc = dom.window.document;
  const b = a === 'syd' ? 'tyo' : 'syd';
  ev(`ACT.findLink({city:${lit(a)}})`);
  ev(`$('findIn').value=CITY[${lit(b)}].name;$('findIn').dispatchEvent(new Event('input',{bubbles:true}))`);
  doc.querySelector('#findList .findrow').click();
  assert.deepEqual(JSON.parse(ev("JSON.stringify(UI.pending)")), { a, b });
  const viaPicker = doc.getElementById('modalCard').textContent;
  assert.match(viaPicker, new RegExp(`${ev(`CITY[${lit(a)}].name`)} → ${ev(`CITY[${lit(b)}].name`)}`));
  ev(`closeModal();openLinkModal(${lit(a)},${lit(b)})`);
  assert.equal(doc.getElementById('modalCard').textContent, viaPicker, 'exactly what the drag opens');
  // Typing without accents and pressing Enter.
  ev(`closeModal();ACT.findLink({city:${lit(a)}});$('findIn').value='SAO PAULO'`);
  doc.getElementById('findIn').dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.deepEqual(JSON.parse(ev("JSON.stringify(UI.pending)")), { a, b: 'sao' });
  // The plain finder still jumps the map.
  ev("closeModal();ACT.findOpen()");
  assert.equal(ev("UI.findFrom"), null);
  ev("$('findIn').value='sydney';$('findIn').dispatchEvent(new Event('input',{bubbles:true}))");
  const r = doc.querySelector('#findList .findrow');
  assert.equal(r.dataset.act, 'findPick');
  assert.deepEqual(JSON.parse(r.dataset.args), { k: 'city', id: 'syd' });
  assert.deepEqual(errors, []);
});

test('#343 only cities a link could end in are offered: not the POP itself, not cities the map does not show', () => {
  const { ev, errors } = load();
  ev(start);
  const a = home(ev);
  assert.equal(ev(`findCities(${lit(ev(`CITY[${lit(a)}].name`))},${lit(a)}).includes(${lit(a)})`), false, 'not itself');
  assert.equal(ev("cityOn('aju')"), false, 'Aracaju is off the map');
  assert.equal(ev(`findCities('aracaju',${lit(a)}).includes('aju')`), false);
  assert.equal(ev("findCities('aracaju').includes('aju')"), true, 'the plain finder still finds it');
  // An empty box lists your other POPs first, then the nearest cities without one.
  ev("ACT.buildPop({city:'syd'})");
  const mine = ev(`Object.keys(S.pops).filter(c=>c!==${lit(a)}).sort((x,y)=>CITY[x].name.localeCompare(CITY[y].name)).join()`).split(',').filter(Boolean);
  const empty = ev(`findCities('',${lit(a)}).join()`).split(',').filter(Boolean);
  assert.deepEqual(empty.slice(0, mine.length), mine);
  const near = empty.slice(mine.length);
  assert.ok(near.length > 0 && near.every(c => !ev(`!!S.pops[${lit(c)}]`) && ev(`cityOn(${lit(c)})`)), 'then cities a link could go to');
  const km = near.map(c => ev(`kmBetween(${lit(a)},${lit(c)})`));
  assert.deepEqual(km, [...km].sort((x, y) => x - y), 'nearest first');
  // Typed orders that make no sense do nothing.
  ev(`ACT.linkTo({a:${lit(a)},b:${lit(a)}})`);
  assert.equal(ev("$('modal').hidden"), true);
  ev("ACT.linkTo({a:'atlantis',b:'syd'})");
  assert.equal(ev("$('modal').hidden"), true);
  ev(`ACT.linkTo({a:${lit(a)},b:'aju'})`);
  assert.equal(ev("$('modal').hidden"), true, 'a city off the map takes no link');
  ev("ACT.findLink({city:'aju'})");
  assert.equal(ev("$('modal').hidden"), true, 'no finder from a city without a POP');
  assert.deepEqual(errors, []);
});

test('#343 the link finder works on a phone, in German', () => {
  const { ev, dom, errors } = load({ lang: 'de' });
  ev(start + ";window.innerWidth=360");
  const a = home(ev);
  ev(`UI.sel={type:'city',id:${lit(a)}};UI.tab='links';renderPanel()`);
  const doc = dom.window.document;
  assert.match(doc.getElementById('panelBody').textContent, /Link zu einer Stadt/);
  ev(`ACT.findLink({city:${lit(a)}})`);
  assert.match(doc.getElementById('modalCard').textContent, /Neuer Link ab/);
  assert.ok(ev("findCities('deutschland'," + lit(a) + ").includes('fra')") || a === 'fra');
  assert.deepEqual(errors, []);
});
})();

// ─── find-everything ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// The late-game network: about 100 POPs, 170 customers, 150 links and 300 networks to search through.
const fx = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8'));
function big(opts) {
  const g = load(opts);
  g.ev(`S=migrate(JSON.parse(${lit(JSON.stringify(fx.S || fx))}));S.nextFail=1e9;S.nextEvent=1e9;UI.started=true;UI.pitched=true;UI.speed=0;closeModal();compute();renderAll()`);
  const doc = g.dom.window.document, W = g.dom.window;
  g.type = q => { const i = doc.getElementById('findIn'); i.value = q; i.dispatchEvent(new W.Event('input', { bubbles: true })); return i; };
  g.key = (k, t, o) => (t || doc.body).dispatchEvent(new W.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...o }));
  g.rows = () => [...doc.querySelectorAll('#findList .findrow')];
  g.heads = () => [...doc.querySelectorAll('#findList .findh')].map(h => h.textContent);
  // The groups of a query as {city:[ids], net:[ids], ...}, in the order they are shown.
  g.find = q => JSON.parse(g.ev(`JSON.stringify(findAll(${lit(q)}).map(x=>[x.g,x.rows.map(r=>r[1].k+':'+r[1].id)]))`));
  return g;
}

test('one box finds cities, networks, customers, offers, links and screens', () => {
  const g = big(), { ev, errors } = g;
  ev('ACT.findOpen()');
  const by = q => Object.fromEntries(g.find(q));
  assert.equal(by('amster').city[0], 'city:ams', 'cities as before');
  // Networks by name, by AS number with or without "AS", and in any case.
  const asn = ev('NET.cog.asn');
  assert.equal(by('cogent').net[0], 'net:cog');
  assert.equal(by('AS' + asn).net[0], 'net:cog');
  assert.equal(by('as' + asn).net[0], 'net:cog');
  assert.equal(by(String(asn)).net[0], 'net:cog', 'the bare number');
  assert.ok(!by(String(asn)).city, 'a number finds no city');
  // Customers you signed, and open offers, by name.
  const biz = ev('S.biz[0].name'), off = ev('S.offers[0].name');
  assert.ok(by(biz).cust.includes('cust:' + ev('S.biz[0].id')));
  assert.ok(by(off.toUpperCase()).cust.includes('offer:' + ev('S.offers[0].id')));
  assert.equal(new Set(by('ctrl').cust.map(x => ev(`(S.biz.find(b=>'cust:'+b.id===${lit(x)})||{name:${lit(x)}}).name+'|'+(S.biz.find(b=>'cust:'+b.id===${lit(x)})||{}).city`))).size, by('ctrl').cust.length, 'the same customer in the same city is listed once');
  // Links by the cities at their ends: ids or names, in either order.
  const l = JSON.parse(ev('JSON.stringify(S.links[0])'));
  assert.equal(l.a + ' ' + l.b, 'fra bet');
  for (const q of ['fra bet', 'bet fra', 'Frankfurt Bettembourg', 'frankf bett', 'fra-bet']) assert.equal(by(q).link[0], 'link:' + l.id, q);
  assert.ok(by('fra').link.every(x => ev(`(l=>l.a==='fra'||l.b==='fra')(S.links.find(l=>'link:'+l.id===${lit(x)}))`)), 'one city: its links');
  assert.ok(by('fra').link.length > 1);
  // Two cities with no link between them: both cities, so the search still leads somewhere.
  assert.deepEqual(by('fra ams'), { city: ['city:fra', 'city:ams'] });
  // Screens by their translated name.
  assert.deepEqual(by('bank').go, ['go:bank']);
  assert.ok(by('routing').go.includes('go:routing'));
  assert.ok(by('leased').go.includes('go:d-lease'));
  assert.ok(by('standing').go.includes('go:ops'));
  assert.ok(by('export').go.includes('go:export'));
  assert.deepEqual(g.find('zzqqxx'), []);
  assert.deepEqual(errors, []);
});

test('the best match leads, groups are capped with a "more" row, and the index is built once per open', () => {
  const g = big(), { ev, dom, errors } = g, doc = dom.window.document;
  ev('ACT.findOpen()');
  // "fra": the city is the best match, so Cities come first; two words for two ends put Links first.
  assert.equal(g.find('fra')[0][0], 'city');
  assert.equal(g.find('fra bet')[0][0], 'link');
  assert.equal(g.find('AS' + ev('NET.cog.asn'))[0][0], 'net');
  assert.equal(g.find('new york')[0][0], 'city', 'two words of one city name are not a link');
  g.type('co');
  const groups = g.heads();
  assert.ok(groups.includes('Cities') && groups.includes('Networks') && groups.includes('Customers'), groups.join());
  const cap = ev('FIND_CAP'), acts = g.rows().map(r => r.dataset.act);
  const netRows = () => g.rows().filter(r => r.dataset.act === 'findPick' && JSON.parse(r.dataset.args).k === 'net').length;
  assert.equal(netRows(), cap, 'four networks');
  assert.ok(acts.includes('findMore'), 'and a row for the rest');
  assert.match(doc.getElementById('findList').textContent, /\+\d+ more/);
  assert.equal(g.rows().filter(r => r.classList.contains('on')).length, 1, 'one highlighted row');
  assert.ok(g.rows()[0].classList.contains('on'), 'the first');
  // More: that group opens up, the others stay short.
  g.rows().find(r => r.dataset.act === 'findMore' && JSON.parse(r.dataset.args).g === 'net').click();
  assert.ok(netRows() > cap && netRows() <= ev('FIND_ALL'), 'more networks');
  assert.equal(ev("!!$('findIn')&&!$('modal').hidden"), true, 'the box stays open');
  g.type('com');
  assert.ok(netRows() <= cap, 'typing folds it again');
  // Keys are built when the box opens, not per keystroke: a customer signed later shows up on the next open.
  const ix = ev('UI.findIx===UI.findIx&&!!UI.findIx');
  assert.equal(ix, true);
  ev("window.__ix=UI.findIx");
  g.type('comec');
  assert.equal(ev('UI.findIx===window.__ix'), true, 'same index after typing');
  ev("ACT.closeModal();ACT.findOpen()");
  assert.equal(ev('UI.findIx===window.__ix'), false, 'a fresh one on the next open');
  // Rows are wide enough to tap and say what they are.
  g.type('cogent');
  assert.match(g.rows()[0].textContent, /Cogentle/);
  assert.match(g.rows()[0].textContent, new RegExp('AS' + ev('NET.cog.asn')));
  assert.deepEqual(errors, []);
});

test('taking a result opens it where the game already shows it', () => {
  const g = big(), { ev, dom, errors } = g, doc = dom.window.document;
  const pick = (q, k) => { ev('ACT.findOpen()'); g.type(q); const r = g.rows().find(x => x.dataset.act === 'findPick' && JSON.parse(x.dataset.args).k === k); assert.ok(r, q + ' has a ' + k); r.click(); assert.equal(ev("$('modal').hidden"), true, q + ' closes the box'); };
  pick('tokyo', 'city');
  assert.equal(ev('UI.sel.id'), 'tok');
  pick('cogentle', 'net');
  assert.equal(ev('UI.netFocus'), 'cog');
  assert.equal(ev('UI.left+UI.leftOpen'), 'netstrue', 'the Networks tab, on that network');
  assert.match(doc.getElementById('leftBody').textContent, /Cogentle/);
  const b = JSON.parse(ev('JSON.stringify(S.biz[0])'));
  pick(b.name, 'cust');
  assert.equal(ev('UI.sel.id+UI.tab'), b.city + 'cust', "the customer's city, on its Customers tab");
  const o = JSON.parse(ev('JSON.stringify(S.offers[0])'));
  pick(o.name, 'offer');
  assert.equal(ev('UI.sel.id'), o.city);
  assert.equal(ev('UI.offerAt'), o.id, 'the offer is marked');
  pick('fra bet', 'link');
  assert.equal(ev('UI.sel.type+UI.sel.id'), 'link' + ev('S.links[0].id'));
  pick('leased', 'go');
  assert.equal(ev("!$('dash').hidden&&UI.dtab"), 'lease', 'a dashboard tab');
  pick('bank', 'go');
  assert.equal(ev("$('dash').hidden&&!$('bankBox').hidden"), true, 'the bank');
  ev('ACT.bankClose()');
  pick('deals', 'go');
  assert.equal(ev('UI.left+UI.leftOpen'), 'dealstrue');
  // Windows open through their own action, in place of the box.
  ev('ACT.findOpen()'); g.type('routing');
  const r = g.rows().find(x => x.dataset.act === 'routingOpen'); assert.ok(r); r.click();
  assert.equal(ev("!$('modal').hidden&&!!$('modalCard').querySelector('[data-routing]')"), true);
  ev('ACT.closeModal()');
  // Things that are gone, and made-up ids, do nothing.
  ev("ACT.findOpen();ACT.findPick({k:'link',id:'nope'});ACT.findPick({k:'go',id:'export'});ACT.findPick({k:'wat',id:'fra'});ACT.findPick({});ACT.findMore({g:'wat'})");
  assert.equal(ev("$('modal').hidden"), false, 'the box is still open');
  assert.equal(ev('UI.sel.type'), 'link');
  assert.deepEqual(errors, []);
});

test('nothing typed: what you opened last, your home, cities with trouble and every screen', () => {
  const g = big(), { ev, errors } = g;
  ev('ACT.findOpen()');
  assert.deepEqual(g.heads(), ['Cities', 'Screens & actions'], 'no recent picks yet');
  assert.deepEqual(JSON.parse(g.rows()[0].dataset.args), { k: 'city', id: ev('S.home') });
  assert.match(g.rows()[0].textContent, /home/);
  const acts = g.rows().map(r => r.dataset.act + (r.dataset.act === 'findPick' ? ':' + JSON.parse(r.dataset.args).id : ''));
  for (const a of ['findPick:dash', 'findPick:d-cust', 'findPick:d-conn', 'findPick:d-traffic', 'findPick:d-links', 'findPick:d-routers', 'findPick:d-pops', 'findPick:d-lease', 'findPick:d-market', 'findPick:goals', 'findPick:deals', 'findPick:noc', 'findPick:nets', 'findPick:bank', 'routingOpen', 'opsOpen', 'settings', 'help', 'keys', 'exportSave']) assert.ok(acts.includes(a), a);
  // An incident in a city lists it, with what is wrong.
  ev("S.inc.push({id:'x1',type:'power',ref:'tok',start:S.day,until:S.day+3,msg:'dark'},{id:'x2',type:'power',ref:'tok',start:S.day,until:S.day+3,msg:'dark'});ACT.closeModal();ACT.findOpen()");
  const tok = g.rows().find(r => r.dataset.act === 'findPick' && JSON.parse(r.dataset.args).id === 'tok');
  assert.ok(tok, 'Tokyo is listed');
  assert.match(tok.textContent, new RegExp(ev("incTitle('power')")));
  assert.equal(g.rows().filter(r => r.dataset.args.includes('"tok"')).length, 1, 'once');
  // Picks are remembered, newest first, and things that are gone drop out.
  tok.click();
  ev("ACT.findOpen()"); g.type('fra bet'); g.rows()[0].click();
  ev("ACT.findPick({k:'net',id:'cog'});ACT.findOpen()");
  assert.equal(g.heads()[0], 'Recent');
  const lid = ev('S.links[0].id');
  assert.deepEqual(g.rows().slice(0, 3).map(r => JSON.parse(r.dataset.args)), [{ k: 'net', id: 'cog' }, { k: 'link', id: lid }, { k: 'city', id: 'tok' }]);
  ev("S.links=S.links.filter(l=>l.id!==" + lit(lid) + ");ACT.closeModal();ACT.findOpen()");
  assert.deepEqual(g.rows().slice(0, 2).map(r => JSON.parse(r.dataset.args).k), ['net', 'city']);
  for (let i = 0; i < 6; i++) ev(`ACT.findPick({k:'city',id:${lit(['ams', 'lon', 'par', 'nyc', 'syd', 'sin'][i])}})`);
  assert.equal(ev('UI.findRecent.length'), ev('FIND_CAP'), 'a short memory');
  // Clearing the box brings the shortcuts back.
  ev('ACT.findOpen()'); g.type('tokyo'); assert.equal(g.heads()[0], 'Cities'); assert.ok(!g.heads().includes('Recent')); g.type('  ');
  assert.equal(g.heads()[0], 'Recent');
  assert.deepEqual(errors, []);
});

test('keyboard: arrows walk every group, Enter takes the highlighted row, Escape closes, Ctrl+K opens', () => {
  const g = big(), { ev, dom, errors } = g, doc = dom.window.document;
  g.key('k', null, { ctrlKey: true });
  assert.equal(ev("!$('modal').hidden&&!!$('findIn')"), true, 'Ctrl+K opens it');
  g.key('Escape', doc.getElementById('findIn'));
  assert.equal(ev("$('modal').hidden"), true);
  g.key('k', null, { metaKey: true });
  assert.equal(ev("!!$('findIn')&&!$('modal').hidden"), true, 'and Cmd+K');
  ev('ACT.closeModal()');
  g.key('k');
  assert.equal(ev("$('modal').hidden"), true, 'a plain k does not');
  g.key('/');
  const inp = g.type('fra');
  const rows = g.rows(), n = rows.length;
  assert.ok(n > ev('FIND_CAP') + 2, 'several groups');
  // Down past the Cities group into the next one.
  const cityN = rows.filter(r => r.dataset.args.includes('"k":"city"')).length, at = cityN + 1;
  for (let i = 0; i < at; i++) g.key('ArrowDown', inp);
  assert.equal(g.rows().findIndex(r => r.classList.contains('on')), at);
  const want = JSON.parse(g.rows()[at].dataset.args);
  assert.notEqual(want.k, 'city');
  for (let i = 0; i < n + 5; i++) g.key('ArrowDown', inp);
  assert.equal(g.rows().findIndex(r => r.classList.contains('on')), n - 1, 'stops at the last row');
  for (let i = 0; i < n + 5; i++) g.key('ArrowUp', inp);
  assert.equal(g.rows().findIndex(r => r.classList.contains('on')), 0, 'and at the first');
  for (let i = 0; i < at; i++) g.key('ArrowDown', inp);
  g.key('Enter', inp);
  assert.equal(ev("$('modal').hidden"), true, 'Enter takes it');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(UI.findRecent[0])')), want);
  // Enter on the "more" row opens the group and keeps the box.
  g.key('/'); const i2 = g.type('co');
  const m = g.rows().findIndex(r => r.dataset.act === 'findMore');
  for (let i = 0; i < m; i++) g.key('ArrowDown', i2);
  const before = g.rows().length;
  g.key('Enter', i2);
  assert.ok(g.rows().length > before);
  assert.equal(ev("$('modal').hidden"), false);
  assert.deepEqual(errors, []);
});

})();

// ─── left-folds ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Goals and NOC tabs stay short on a big network: finished goals and the badge grid fold away, and each long
// NOC list shows its worst five rows. Everything is one tap away.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { load } = require('./harness');
const BIG = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
const big = () => {
  const g = load();
  g.dom.window.__big = BIG;
  g.ev('S=migrate(JSON.parse(window.__big));UI.started=true;UI.speed=0;UI.sel=null;UI.leftOpen=true;compute()');
  return g;
};
const q = (g, s) => [...g.dom.window.document.querySelectorAll('#leftBody ' + s)];

test('Goals: finished goals fold into one line, the badge grid opens on request', () => {
  const g = big(), { ev } = g;
  ev("UI.left='goals';renderLeft()");
  const done = ev('goals().filter(x=>S.done[x.id]!==undefined).length'), todo = ev('goals().length') - done;
  assert.ok(done > 3, 'the fixture has finished many goals');
  assert.equal(q(g, '.goal').length, todo, 'only unfinished goals take a row');
  assert.match(q(g, '.gfold')[0].textContent, new RegExp(`${done} goals done`));
  assert.equal(q(g, '.bdg').length, 0, 'no badge grid until asked');
  assert.ok(q(g, '.bshelf').length && q(g, '.bhead').length, 'the badge counts still show');
  ev("ACT.leftFold({k:'done'})");
  assert.equal(q(g, '.goal.done').length, done, 'one tap lists them all');
  assert.match(q(g, '.gfold')[0].textContent, /Hide/);
  ev("ACT.leftFold({k:'badges'})");
  assert.equal(q(g, '.bdg').length, ev('BADGES.length'));
  ev("ACT.leftFold({k:'done'});ACT.leftFold({k:'badges'});ACT.leftFold({k:'nope'})");
  assert.equal(q(g, '.goal.done').length + q(g, '.bdg').length, 0, 'and folds again');
  assert.deepEqual(g.errors, []);
});

test('Goals: a new game still lists its first finished goals in place', () => {
  const g = load(), { ev } = g;
  ev("ACT.start({});UI.left='goals';UI.leftOpen=true;S.done[goals()[0].id]=1;renderLeft()");
  assert.equal(q(g, '.goal').length, ev('goals().length'));
  assert.equal(q(g, '.gfold').length, 0);
  assert.equal(q(g, '.goal')[0].className.includes('done'), true);
  assert.deepEqual(g.errors, []);
});

test('NOC: long lists show the worst five with a button for the rest, and the introduction is for newcomers', () => {
  const g = big(), { ev } = g;
  ev("UI.left='noc';renderLeft()");
  const hot = ev('S.links.filter(l=>!linkDown(l)&&capOf(l)>0&&(R.load[l.id]||0)/capOf(l)>=0.85).length'), ports = ev('hotPorts().length');
  assert.ok(hot > 5 && ports > 5, 'the fixture runs hot');
  const acts = a => q(g, `button[data-act="${a}"]`).length;
  assert.equal(acts('selLink'), 5, 'five congested links');
  assert.equal(q(g, '.hrow').length, 5, 'five hot ports');
  const more = q(g, 'button[data-act="leftFold"]').map(b => b.textContent);
  assert.ok(more.includes(`Show all ${hot}`) && more.includes(`Show all ${ports}`), more.join('|'));
  assert.equal(q(g, '.lead').length, 0, 'no introduction on a grown network');
  // The first rows are the fullest ones.
  assert.equal(q(g, '.hrow')[0].textContent.includes(ev('CITY[hotPorts()[0].city].name')), true);
  ev("ACT.leftFold({k:'hot'});ACT.leftFold({k:'ports'})");
  assert.equal(acts('selLink'), hot);
  assert.equal(q(g, '.hrow').length, ports);
  // Grouped by kind: one heading per kind, its advice said once there and not in the rows.
  const kinds = JSON.parse(ev('JSON.stringify([...new Set(hotPorts().map(x=>x.k))])')), tips = JSON.parse(ev('JSON.stringify(hotPorts().map(x=>x.tip))'));
  assert.equal(q(g, '.hgrp').length, kinds.length);
  for (const tip of new Set(tips)) assert.equal(q(g, '.hgrp').filter(e => e.textContent.includes(tip)).length, 1, tip);
  assert.ok(q(g, '.hrow').every(r => !tips.some(t => r.textContent.includes(t))), 'rows are one line, no advice');
  assert.ok(q(g, 'button[data-act="leftFold"]').some(b => b.textContent === 'Show fewer'));
  ev("ACT.leftFold({k:'hot'})");
  assert.equal(acts('selLink'), 5);
  assert.deepEqual(g.errors, []);
  const n = load();
  n.ev("ACT.start({});UI.left='noc';UI.leftOpen=true;renderLeft()");
  assert.match(q(n, '.lead')[0].textContent, /Network Operations Center/);
  assert.equal(q(n, 'button[data-act="leftFold"]').length, 0);
  assert.deepEqual(n.errors, []);
});

test('Networks: search first, the peering policy one line whose choices unfold', () => {
  const g = big(), { ev } = g;
  ev("UI.left='nets';renderLeft()");
  const body = g.dom.window.document.getElementById('leftBody');
  const html = body.innerHTML;
  assert.ok(html.indexOf('id="nlQ"') < html.indexOf('ppolr'), 'the search box comes before the policy');
  assert.equal(q(g, '[data-act="peerPol"]').length, 0, 'choices folded');
  assert.match(q(g, '.ppolr')[0].textContent, /Peering policy/);
  ev("ACT.leftFold({k:'ppol'})");
  assert.equal(q(g, '[data-act="peerPol"]').length, 3);
  q(g, '[data-act="peerPol"]').find(b => !b.className.includes('ghost')) || assert.fail('the chosen policy is marked');
  ev("ACT.leftFold({k:'ppol'})");
  assert.equal(q(g, '[data-act="peerPol"]').length, 0);
  assert.deepEqual(g.errors, []);
});
})();

// ─── link-panel-capacity ───────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A dark fiber's side panel shows its capacity used against lit: what your traffic uses, what is left for it after
// managed waves (which the capacity line above already names), and everything the optics light.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// The big-network fixture's first two links become dark fiber of your own, each with four channels of the fastest optic
// that fits; the first also has 2 × 400G sold as managed waves.
const BIG = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
const game = (t) => { const h = load({ seed: 777 }); t.after(() => h.dom.window.close());
  h.ev(`S=migrate(JSON.parse(${lit(BIG)}));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();
    for(const l of S.links.slice(0,2)){Object.assign(l,{kind:'df',own:true,sys:'roadm',ch:[],ready:0});
      let o=null,g=0;for(const k of Object.keys(OPT))if(!chWhy(l,k)){const m=optMode(k,l);if(m&&m.g>g){g=m.g;o=k;}}l.ch=[o,o,o,o];}
    {const l=S.links[0];S.biz.push({id:'mw',type:'mwave',link:l.id,slots:2,g:400,rate:5000,name:'Managed',city:l.a,city2:l.b,bw:1,reqs:[],mood:80,since:0,day:0,route:'normal',what:'x'});}
    compute();`); return h; };
const json = (ev, code) => JSON.parse(ev(`JSON.stringify(${code})`));
// The panel's key-value rows for one link, as {label: value}.
const rows = (ev, i) => json(ev, `(()=>{selectLink(S.links[${i}].id);return Object.fromEntries([...$('panel').querySelectorAll('.kv')].map(k=>[k.children[0].textContent,k.children[1].textContent]));})()`);

test('with managed waves sold: lit less managed is yours, and of yours used plus left adds up', (t) => {
  const { ev, errors } = game(t);
  const r = rows(ev, 0), L = 'S.links[0]';
  assert.equal(r['Used by your traffic'], ev(`fmtG(R.load[${L}.id]||0)`));
  assert.equal(r['Yours'], ev(`fmtG(dfCap(${L}))`));
  assert.equal(r['Sold as managed waves'], ev(`'− '+fmtG(800)`));
  assert.equal(r['Left for your traffic'], ev(`fmtG(Math.max(0,dfCap(${L})-(R.load[${L}.id]||0)))`), 'what your traffic has not used yet');
  assert.ok(ev("$('panel').textContent.includes('800G sold as managed waves')"), 'the managed waves, named once in the capacity line');
  assert.equal(r['Lit on this fiber'], ev(`fmtG(dfLit(${L}))`));
  assert.equal(ev(`dfLit(${L})-dfCap(${L})`), 800, 'managed waves come out of your own lit capacity');
  assert.deepEqual(errors, []);
});

})();

// ─── link-panel-cities ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #196: the two city names at the top of a link panel (wave, dark fiber, virtual circuit) open that city's panel.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.cash=1e9;S.lvl=13;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;";
const ends = ev => JSON.parse(ev("JSON.stringify([...document.querySelectorAll('#panel .ph h2 button[data-act=\"popGo\"]')].map(b=>[b.textContent,JSON.parse(b.dataset.args).city]))"));
const click = (ev, i) => ev(`document.querySelectorAll('#panel .ph h2 button[data-act="popGo"]')[${i}].click()`);

function setup(ev) {
  ev(start + "ACT.launchBB({city:'fra'});ACT.buildPop({city:'ams'});compute()");
  ev("S.links.push({id:'w1',a:'fra',b:'ams',kind:'wave',tier:0,km:360,sub:false,mo:1,cut:0,day:0})");
  ev("S.links.push({id:'df1',a:'fra',b:'ams',kind:'df',own:false,sys:'lite',ch:[],km:360,sub:false,mo:1,ready:0,cut:0,day:0})");
  ev("S.links.push({id:'vx1',a:'fra',b:'ams',kind:'vxc',prov:Object.keys(FAB)[0],vt:0,km:360,sub:false,mo:1,cut:0,day:0});compute()");
}

for (const [id, kind] of [['w1', 'wave']]) {
  test(`#196 a ${kind} panel links both of its cities, and a click opens the city`, () => {
    const { ev, errors } = load();
    setup(ev);
    ev(`selectLink('${id}')`);
    assert.deepEqual(ends(ev), [['Frankfurt', 'fra'], ['Amsterdam', 'ams']]);
    assert.match(ev("document.querySelector('#panel .ph h2').textContent"), /Frankfurt ⇄ Amsterdam/);
    click(ev, 1);
    assert.equal(ev("UI.sel.type+':'+UI.sel.id"), 'city:ams', 'the far end is selected');
    assert.equal(ev("cam.x"), ev("CITY.ams.x"), 'and the map moves to it');
    assert.match(ev("document.querySelector('#panel .ph h2').textContent"), /Amsterdam/);
    ev(`selectLink('${id}')`);
    click(ev, 0);
    assert.equal(ev("UI.sel.id"), 'fra');
    assert.deepEqual(errors, []);
  });
}

test('#196 on a 390 px phone the city links sit in the bottom sheet header and still open the city', () => {
  const { ev, errors } = load();
  setup(ev);
  ev("window.innerWidth=390;renderAll();selectLink('w1')");
  assert.equal(ev("isPhone()"), true);
  assert.equal(ends(ev).length, 2);
  // The link styling: reads as heading text that wraps, not a button that pushes the header wider.
  assert.match(ev("document.querySelector('#panel .ph h2 button').className"), /\bclink\b/);
  click(ev, 0);
  assert.equal(ev("UI.sel.type+':'+UI.sel.id"), 'city:fra');
  assert.deepEqual(errors, []);
});

test('#196 a city the map does not show stays plain text', () => {
  const { ev, errors } = load();
  setup(ev);
  ev("selectLink('w1')");
  // cityOn() is false for an off-map city without a POP or IX port: no button to a panel that would not open.
  ev("CITY.ams.off=true;delete S.pops.ams;renderPanel()");
  assert.deepEqual(ends(ev), [['Frankfurt', 'fra']]);
  assert.match(ev("document.querySelector('#panel .ph h2').textContent"), /Frankfurt ⇄ Amsterdam/);
  ev("delete CITY.ams.off");
  assert.deepEqual(errors, []);
});
})();

// ─── noc-panel-layout ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The NOC tab's top row (Pie Control next to the NOC dashboard), the traceroute inside Routing & DDoS, government money
// in the bank, and Pie Control's four tabs as one segmented control. Seeded; state is set directly.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const sandbox = "ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9";
const noc = "UI.started=true;UI.left='noc';UI.leftOpen=true;UI.sel=null;renderLeft()";
const acts = (root) => [...root.querySelectorAll('[data-act]')].map((b) => b.dataset.act);

test('the NOC tab: Pie Control in the top row once unlocked, no Connections or Traceroute buttons', () => {
  const { dom, ev, errors } = load();
  const doc = dom.window.document;
  ev("window.innerWidth=360;ACT.start({});if(UI.pendGame)ACT.pitchSkip();ACT.launchBB({city:'fra'});" + noc);
  const top = () => acts(doc.querySelector('#leftBody .btns'));
  assert.deepEqual(top(), ['dash', 'routingOpen', 'pmOpen', 'utilities'], 'no rocket company yet: no Pie Control');
  assert.ok(!acts(doc.getElementById('leftBody')).includes('connOpen'), 'Connections lives in the NOC dashboard');
  assert.ok(!acts(doc.getElementById('leftBody')).includes('trace'), 'the traceroute moved into Routing & DDoS');
  ev(sandbox + ';ACT.pieFound();' + noc);
  assert.deepEqual(top(), ['dash', 'pieOpen', 'routingOpen', 'pmOpen', 'utilities'], 'Pie Control sits next to the NOC dashboard');
  assert.equal(doc.querySelectorAll('#leftBody [data-act=pieOpen]').length, 1, 'and the old card is gone');
  assert.equal(doc.querySelector('#leftBody .pie-card'), null);
  doc.querySelector('#leftBody .btns [data-act=pieOpen]').click();
  assert.equal(ev("$('modal').className"), 'pie');
  ev('closeModal()');
  assert.deepEqual(errors, []);
});

test('Routing & DDoS opens the traceroute', () => {
  const { dom, ev, errors } = load();
  const doc = dom.window.document;
  ev("window.innerWidth=360;ACT.start({});if(UI.pendGame)ACT.pitchSkip();ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.routingOpen()");
  const b = doc.querySelector('#modalCard [data-act=trace]');
  assert.ok(b, 'a traceroute entry in the modal');
  assert.match(doc.querySelector('#modalCard .rt-trace').textContent, /Traceroute/);
  b.click();
  assert.equal(doc.querySelector('#modalCard [data-routing]'), null, 'the traceroute modal took over');
  assert.ok(doc.getElementById('trFrom'), 'with its source picker');
  ev('closeModal()');
  assert.deepEqual(errors, []);
});

test('the traceroute pickers are alphabetical and searchable: name, city code, country, AS number', () => {
  const { dom, ev, errors } = load();
  const doc = dom.window.document, $ = (id) => doc.getElementById(id);
  ev(sandbox + ";S.cash=1e9;ACT.launchBB({city:'fra'});for(const city of ['ams','par','mao','man'])ACT.buildPop({city});traceModal('fra','net:ggl')");
  const nets = JSON.parse(ev("JSON.stringify([...document.querySelectorAll('#trTo option')].filter(o=>o.value.startsWith('net:')).map(o=>NET[o.value.slice(4)].name))"));
  assert.deepEqual(nets, [...nets].sort((a, b) => a.localeCompare(b)));
  const open = (id) => doc.querySelector(`[data-pb=${id}] .pbb`).click();
  const rows = () => [...doc.querySelectorAll('#pbList .pbo')].map((r) => r.dataset.v);
  const type = (q) => { $('pbIn').value = q; $('pbIn').dispatchEvent(new dom.window.Event('input', { bubbles: true })); return rows(); };
  const key = (k) => (doc.activeElement || doc.body).dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  open('trTo');
  assert.equal(doc.querySelector('#pbList .pbo.on').dataset.v, 'net:ggl', 'opens on the current choice');
  const asn = ev('NET.cog.asn');
  assert.equal(type('AS' + asn)[0], 'net:cog');
  assert.equal(type(String(asn))[0], 'net:cog');
  assert.equal(type('ams')[0], 'city:ams', 'a city by its code');
  assert.equal(type('man')[0], 'city:man', 'an exact code goes before Manaus');
  type('ams');
  key('Enter');
  assert.equal($('pbIn'), null, 'picking closes the list');
  assert.equal($('trTo').value, 'city:ams');
  open('trFrom');
  assert.deepEqual(type('france'), ['par']);
  assert.deepEqual(type('<b>'), []);
  key('Escape');
  assert.equal($('pbIn'), null);
  assert.equal($('modal').hidden, false, 'Escape closes the list, not the window');
  assert.equal($('trFrom').value, 'fra', 'and keeps the choice');
  doc.querySelector('#modalCard [data-act=traceRun]').click();
  assert.match(doc.querySelector('#modalCard .term').textContent, /^traceroute to ams\./);
  assert.deepEqual(errors, []);
});

test('the bank shows Government money only with a rocket company, and pieGovOpen opens it there', () => {
  const { dom, ev, errors } = load();
  const doc = dom.window.document;
  ev(sandbox + ";window.innerWidth=360;ACT.bank()");
  assert.equal(doc.getElementById('bankGov'), null, 'nothing to show before the company');
  ev('ACT.bankClose();ACT.pieFound();ACT.pieOpen();ACT.pieGovOpen()');
  assert.equal(ev("$('modal').hidden"), true, 'Pie Control steps aside');
  assert.equal(ev("$('bankBox').hidden"), false);
  const card = doc.getElementById('bankCard');
  assert.ok(doc.getElementById('bankGov'));
  for (const re of [/Government money/, /Rural Digital Pie Fund/, /Pitcairn/, /Ex-Im Pie Bank/]) assert.match(card.textContent, re);
  ev('ACT.bankClose()');
  assert.deepEqual(errors, []);
});

test('Pie Control: NOC-style tabs; old Gov and Founder tabs fall back', () => {
  const { dom, ev, errors } = load();
  const doc = dom.window.document;
  ev(sandbox + ";window.innerWidth=360;ACT.pieFound();UI.pieTab=null;ACT.pieOpen()");
  const seg = doc.querySelector('#modalCard .dtabs.pie-tabs');
  assert.ok(seg, 'one tab bar, as on the NOC dashboard');
  assert.deepEqual([...seg.querySelectorAll('button')].map((b) => JSON.parse(b.dataset.args).t), ['home', 'fix', 'crust', 'dish', 'cust', 'co']);
  assert.equal(seg.querySelectorAll('button.on').length, 1);
  assert.equal(seg.querySelector('button.on').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(PIE_TABS)')), ['home', 'fix', 'crust', 'dish', 'cust', 'co']);
  // A tab name left over from before: Founder lands on Company, Gov on the overview (or the bank, when asked for by name).
  ev("UI.pieTab='founder';ACT.pieOpen()");
  assert.equal(ev('UI.pieTab'), 'co');
  ev("UI.pieTab='book';ACT.pieOpen()");
  assert.equal(ev('UI.pieTab'), 'co');
  ev("UI.pieTab='gov';ACT.pieOpen()");
  assert.equal(ev('UI.pieTab'), 'home');
  ev("UI.pieTab='nonsense';ACT.pieOpen()");
  assert.equal(ev('UI.pieTab'), 'home');
  ev("ACT.pieTab({t:'gov'})");
  assert.equal(ev("$('bankBox').hidden"), false, 'the old Gov tab name opens the bank');
  ev("ACT.bankClose();ACT.pieTab({t:'book'})");
  assert.equal(ev('UI.pieTab'), 'co');
  ev('closeModal()'); // an open globe keeps its animation loop, and this process, alive
  assert.deepEqual(errors, []);
});

test('the Company tab ends with the Founder\'s posts, the newest three and the rest folded', () => {
  const { dom, ev, errors } = load();
  const doc = dom.window.document;
  ev(sandbox + ";window.innerWidth=360;ACT.pieFound();for(let i=0;i<5;i++)pieFounder(N_('pie.fp_rename'));ACT.pieTab({t:'co'})");
  const feed = doc.querySelector('#modalCard .pie-feed');
  assert.ok(feed, 'the feed is on the Company tab');
  assert.equal(feed, [...doc.querySelectorAll('#modalCard > *')].pop(), 'at the bottom');
  assert.match(feed.textContent, /The Founder posts/);
  assert.match(feed.textContent, /Promises/);
  const n = ev('S.pie.founder.posts.length');
  assert.equal(feed.querySelectorAll(':scope > .ops-rep').length, 3);
  assert.equal(feed.querySelectorAll('details .ops-rep').length, n - 3);
  assert.match(feed.querySelector('summary').textContent, new RegExp(`${n - 3} older posts`));
  assert.match(doc.getElementById('modalCard').textContent, /Spent so far/, 'the books moved here too');
  ev('closeModal()');
  assert.deepEqual(errors, []);
});
})();

// ─── notification-topics ───────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #498 and #443: what the day announces has a topic, and each topic pops up all of it, only trouble and milestones, or
// nothing (the NOC log keeps it). Everything and Quiet set every topic at once, a topic can be set by hand, trouble in a
// topic can stop the clock, and a toast can send its own topic to the log. What the player's own taps say always shows.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const game = (opts = {}) => {
  const g = load(opts);
  g.ev("ACT.start({});UI.speed=0;closeModal();S.cash=1e7;S.log=[];$('toasts').textContent=''");
  return g;
};
const shown = (g) => g.ev("$('toasts').textContent");
const clear = (g) => g.ev("$('toasts').textContent='';S.log=[]");
// A notice from the day, about topic c.
const day = (g, c, html, kind = '', actions = '[]') => g.ev(`UI.tick=true;try{ntc('${c}',${JSON.stringify(html)},'${kind}',${actions})}finally{UI.tick=false}`);

test('settings from before topics carry over: quiet becomes the Quiet preset, the pause switches pause their topics', () => {
  const g = load({ storage: { 'sot-prefs': JSON.stringify({ quiet: true, pauseFurious: false, pauseIncident: true, warnUnhappy: false }) } });
  assert.equal(g.ev('ncPreset()'), 'quiet');
  assert.equal(g.ev("ncPause('cust')"), false);
  assert.equal(g.ev("ncPause('inc')"), true);
  assert.equal(g.ev("pref('warnUnhappy')"), false, 'the rest stays');
  assert.deepEqual(JSON.parse(g.ev("localStorage.getItem('sot-prefs')")), { warnUnhappy: false, np: 'quiet', npz: { cust: false, inc: true } });
  // Junk from storage is ignored, never trusted.
  const j = load({ storage: { 'sot-prefs': JSON.stringify({ np: 'loud', nc: { money: 7, conf: '0', constructor: 1 }, npz: { inc: 'yes' } }) } });
  j.ev("ACT.start({})");
  assert.equal(j.ev('ncPreset()'), 'all');
  assert.equal(j.ev("ncLevel('money')"), 2);
  assert.equal(j.ev("ncLevel('conf')"), 2);
  assert.equal(j.ev("ncPause('inc')"), false);
  assert.deepEqual(g.errors.concat(j.errors), []);
});

test('Quiet: loan offers and conference reminders stay in the log, trouble, milestones and deals pop up (#498)', () => {
  const g = game();
  g.ev("ACT.ncSet({v:'p:quiet'})");
  clear(g);
  // A real loan offer, as the bank's day sends it.
  g.ev("UI.tick=true;try{catDo('money',()=>spawnLoanOffer(false))}finally{UI.tick=false}");
  assert.doesNotMatch(shown(g), /would like to lend you/, 'no loan offer pops up');
  assert.ok(g.ev("S.log.some(e=>/would like to lend you/.test(e.t))"), 'it is in the NOC log');
  assert.equal(g.ev('S.loanOffers.length'), 1, 'and the offer is still there in the bank');
  // A real conference reminder, 30 days out.
  g.ev("(()=>{const cf=CONFS.find(c=>!c.cap),d=confDay(cf,0);S.day=d-30;UI.tick=true;try{catDo('conf',()=>confTick(d-30))}finally{UI.tick=false}})()");
  assert.doesNotMatch(shown(g), /in 30 days/);
  assert.ok(g.ev("S.log.some(e=>/in 30 days/.test(e.t))"));
  day(g, 'world', 'Golden Week! Demand is up.');
  assert.doesNotMatch(shown(g), /Golden Week/);
  day(g, 'world', 'Sanctions!', 'bad');
  assert.match(shown(g), /Sanctions/, 'trouble pops up');
  day(g, 'goal', 'Level 3!', 'goal');
  assert.match(shown(g), /Level 3/, 'milestones pop up');
  day(g, 'deals', 'A consortium is selling seats on a new cable.', 'goal');
  assert.match(shown(g), /consortium is selling seats/, 'deals pop up');
  // What the player's own taps say always shows.
  g.ev("ncSetLevel('money',0);toast('You paid the bank','good')");
  assert.match(shown(g), /You paid the bank/);
  assert.deepEqual(g.errors, []);
});

test('#443 construction delays: news, not trouble; Quiet keeps them in the log, Everything pops them up', () => {
  const g = game();
  const delay = () => g.ev(`(()=>{const l={id:'x1',kind:'df',own:true,a:'fra',b:'par',ready:S.day+30,sub:false};S.links.push(l);const r=Math.random;
    Math.random=()=>0.001;UI.tick=true;try{const g0=dayPost(S.day);for(let s=g0.next();!s.done;s=g0.next())if(s.value!==DAY_REST)compute();}finally{UI.tick=false;Math.random=r;S.links=S.links.filter(x=>x!==l);}
    return S.log.find(e=>/Construction delay/.test(e.t))?.k??'none'})()`);
  g.ev("ACT.ncSet({v:'p:all'});compute()");
  const k = delay();
  assert.notEqual(k, 'none', 'the day announced a delay');
  assert.equal(k, '', 'as plain news, not as trouble');
  assert.match(shown(g), /Construction delay/, 'Everything: it pops up');
  clear(g);
  g.ev("ACT.ncSet({v:'p:quiet'})");
  delay();
  assert.doesNotMatch(shown(g), /Construction delay/, 'Quiet: only in the log');
  assert.ok(g.ev("S.log.some(e=>/Construction delay/.test(e.t))"));
  assert.deepEqual(g.errors, []);
});

test('a topic set by hand overrides the preset; picking a preset again sets every topic', () => {
  const g = game();
  g.ev("ACT.ncSet({v:'p:all'});ACT.ncSet({v:'c:build:0'})");
  assert.equal(g.ev('ncCustom()'), true);
  day(g, 'build', 'Your fiber is finished', 'goal');
  assert.doesNotMatch(shown(g), /fiber is finished/, 'Log only: not even a milestone');
  day(g, 'peer', 'A network joined your exchange');
  assert.match(shown(g), /joined your exchange/, 'the other topics as the preset has them');
  g.ev("ACT.ncSet({v:'c:build:1'})");
  clear(g);
  day(g, 'build', 'Your fiber is finished', 'goal');
  assert.match(shown(g), /fiber is finished/, 'Important: milestones and trouble');
  g.ev("ACT.ncSet({v:'p:all'})");
  assert.equal(g.ev('ncCustom()'), false);
  assert.equal(g.ev("ncLevel('build')"), 2);
  assert.deepEqual(g.errors, []);
});

test('trouble in a paused topic stops the clock, says so, and offers Resume; customers pause by default', () => {
  const g = game();
  assert.equal(g.ev("ncPause('cust')"), true);
  assert.equal(g.ev("ncPause('inc')"), false);
  g.ev('UI.speed=2');
  day(g, 'inc', 'Fiber cut', 'bad');
  assert.equal(g.ev('UI.speed'), 2, 'outages do not pause unless asked');
  day(g, 'cust', 'Kilobyte Kebab is furious', 'bad');
  assert.equal(g.ev('UI.speed'), 0, 'a furious customer does');
  assert.match(shown(g), /Game paused/);
  assert.ok(g.ev(`!!document.querySelector('#toasts .toast:not(.tq) [data-act="speed"]')`), 'with Resume on the toast');
  // Any topic can pause, even one that only logs: the toast that stopped the clock shows.
  g.ev("ACT.ncSet({v:'c:world:0'});ACT.ncSet({v:'z:world'});UI.speed=1");
  clear(g);
  day(g, 'world', 'Sanctions!', 'bad');
  assert.equal(g.ev('UI.speed'), 0);
  assert.match(shown(g), /Sanctions/);
  // Good news never pauses.
  g.ev('UI.speed=1');
  day(g, 'world', 'Grant: +$30k', 'good');
  assert.equal(g.ev('UI.speed'), 1);
  assert.deepEqual(g.errors, []);
});

test('🔕 on a toast from the day sends its topic to the log, puts its toasts away, and Undo puts it back', () => {
  const g = game();
  g.ev("ACT.ncSet({v:'p:all'})");
  g.ev("toast('You clicked something','good')");
  assert.equal(g.ev("document.querySelectorAll('#toasts .tmute').length"), 0, 'what a tap says has no 🔕');
  clear(g);
  day(g, 'conf', 'NANOG comes to Chicago in 30 days.');
  day(g, 'conf', 'RIPE comes to Prague in 30 days.');
  day(g, 'peer', 'A network joined your exchange');
  assert.equal(g.ev("document.querySelector('#toasts .toast:not(.tq) .tmute').getAttribute('aria-label')"), 'Only log these from now on: Conferences');
  g.ev("document.querySelector('#toasts .toast:not(.tq) .tmute').click()");
  assert.equal(g.ev("ncLevel('conf')"), 0);
  assert.doesNotMatch(shown(g), /NANOG|RIPE/, 'both conference toasts went');
  assert.match(shown(g), /Conferences<\/b>|Conferences now only go to the NOC log/);
  day(g, 'conf', 'DENOG comes to Frankfurt in 30 days.');
  assert.doesNotMatch(shown(g), /DENOG/);
  g.ev(`[...document.querySelectorAll('#toasts .toast [data-act="ncSet"]')].find(b=>/Undo/.test(b.textContent)).click()`);
  assert.equal(g.ev("ncLevel('conf')"), 2, 'Undo puts the topic back');
  assert.match(shown(g), /joined your exchange/, 'the other topic was never touched');
  assert.deepEqual(g.errors, []);
});

test('Settings: the preset, and every topic on its own line at 360 px with its pause switch', () => {
  const g = game();
  g.ev("window.innerWidth=360;window.innerHeight=640;ACT.settings({})");
  const n = (sel) => g.ev(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
  assert.equal(n('#modal .setline.nct'), 0, 'topics folded away at first');
  g.ev(`document.querySelector('#modal [data-act="ncSet"][data-args*=\\'"f"\\']').click()`);
  assert.equal(n('#modal .setline.nct'), g.ev('NCATS.length'));
  for (const l of JSON.parse(g.ev("JSON.stringify([...document.querySelectorAll('#modal .setline.nct')].map(l=>[l.children.length,l.querySelectorAll('.seg .b').length]))")))
    assert.deepEqual(l, [2, 4], 'a label, then one control: three levels and ⏸');
  g.ev(`document.querySelector('#modal [data-act="ncSet"][data-args*=\\'"c:money:0"\\']').click()`);
  assert.equal(g.ev("ncLevel('money')"), 0);
  assert.ok(g.ev(`document.querySelector('#modal [data-act="ncSet"][data-args*=\\'"c:money:0"\\']').classList.contains('pink')`), 'the line shows what is on');
  assert.match(g.ev("$('modal').textContent"), /Custom: you set some topics yourself/);
  g.ev(`document.querySelector('#modal [data-act="ncSet"][data-args*=\\'"z:inc"\\']').click()`);
  assert.equal(g.ev("ncPause('inc')"), true);
  assert.equal(g.ev(`document.querySelector('#modal [data-act="ncSet"][data-args*=\\'"z:inc"\\']').getAttribute('aria-pressed')`), 'true');
  assert.equal(g.ev('UI.setOpen&&!$("modal").hidden'), true, 'Settings stay open');
  assert.deepEqual(g.errors, []);
});

test('a whole day of a big network: every notice the day sends has a topic', () => {
  const g = game();
  g.ev("ACT.launchBB({city:'fra'});S.cash=-5000;compute();window.__c=[];const __o=toast;toast=function(h,k){if(UI.tick)__c.push(NCAT||'other');return __o.apply(this,arguments)}");
  for (let i = 0; i < 120; i++) g.ev('dayTick()');
  const cs = JSON.parse(g.ev('JSON.stringify(__c)'));
  assert.ok(cs.length > 5, 'the day had things to say');
  assert.deepEqual(cs.filter((c) => c === 'other'), [], 'none left without a topic');
  assert.ok(cs.includes('money'), 'being in the red is about money');
  assert.deepEqual(g.errors, []);
});
})();

// ─── panel-folds ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The city and link panels stay short: a first page of every long list with "+N more", explanations behind a "?" once
// the network has a few POPs, the link's full traffic breakdown one tap away, and chips that jump to a section.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { load } = require('./harness');
const BIG = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
const big = () => {
  const g = load();
  g.dom.window.__big = BIG;
  g.ev('S=migrate(JSON.parse(window.__big));UI.started=true;UI.speed=0;UI.sel=null;closeModal();compute()');
  return g;
};
const q = (g, s) => [...g.dom.window.document.querySelectorAll('#panelBody ' + s)];
const city = (g, tab) => g.ev(`selectCity('fra');ACT.tab({t:'${tab}'})`);
const acts = (g, act) => q(g, `[data-act="${act}"]`);

test('Transit: your ports first, then a short page of sellers; the lead folds behind a "?"', () => {
  const g = big(), { ev } = g;
  city(g, 'up');
  const have = ev("S.transit.filter(t=>t.city==='fra').length"), all = ev("NETS.filter(n=>sellsAt(n,'fra')).length");
  assert.ok(have > 0 && all - have > 6, 'the fixture has ports in Frankfurt and many more sellers');
  assert.equal(q(g, '.row').length, have + 2, 'every port you have and two more sellers');
  // A port you hold is one compact row: its load, its bill, the next size up and "Change"; the rest unfolds.
  const tchg = () => acts(g, 'panelFold').filter(b => /^t:/.test(JSON.parse(b.dataset.args).k));
  assert.equal(tchg().length, have);
  assert.ok(q(g, '.row')[0].querySelector('[data-act="panelFold"]'), 'your ports come first');
  assert.equal(acts(g, 'cancelTransit').length, 0, 'cancelling is behind "Change"');
  assert.equal(q(g, '.row.crow .cuse').length, have);
  tchg()[0].click();
  assert.equal(acts(g, 'cancelTransit').length, 1);
  const bs = [...q(g, '.row')[0].querySelectorAll('.b')].map(b => b.dataset.act);
  assert.equal(bs[bs.length - 1], 'cancelTransit', 'cancel comes last');
  assert.ok(q(g, '[data-act="cancelTransit"]')[0].classList.contains('quiet'));
  tchg()[0].click();
  const more = q(g, '.pnmore [data-act="panelMore"]')[0];
  assert.match(more.textContent, new RegExp(`\\+${all - have - 2} more networks`));
  more.click();
  assert.equal(q(g, '.row').length, Math.min(all, have + 22), 'another page');
  // The explanation: gone from view, one tap on "?" away.
  const lead = ev("tr('city_panel.pay_a_bigger_network_per_gbps')");
  assert.ok(!q(g, '.scroll')[0].textContent.includes(lead));
  const hb = q(g, 'h3 .hb')[0];
  assert.equal(hb.getAttribute('aria-expanded'), 'false');
  hb.click();
  assert.ok(q(g, '.scroll')[0].textContent.includes(lead));
  assert.equal(q(g, 'h3 .hb')[0].getAttribute('aria-expanded'), 'true');
  // Another tab starts short again.
  ev("ACT.tab({t:'cust'});ACT.tab({t:'up'})");
  assert.equal(q(g, '.row').length, have + 2);
  assert.deepEqual(g.errors, []);
});

test('Peering: three sections with a summary line; what needs you is open, the rest one tap away', () => {
  const g = big(), { ev } = g;
  city(g, 'peer');
  assert.deepEqual(q(g, '.psec').map(x => x.dataset.sec), ['ix', 'pni', 'cache']);
  for (const x of q(g, '.psb')) assert.ok(x.querySelector('.pss').textContent.trim(), 'every heading has a summary');
  const sec = k => q(g, `.psec[data-sec="${k}"]`)[0], head = k => sec(k).querySelector('.psb');
  // Open by itself only with something flagged; and then only what needs you plus "Show all".
  for (const k of ['ix', 'pni', 'cache']) {
    const flagged = !!sec(k).querySelector('.psf');
    assert.equal(sec(k).classList.contains('on'), flagged, k);
    if (flagged) assert.ok(sec(k).querySelector('.pnmore [data-act="panelFold"]'), k + ': show all');
  }
  assert.equal(acts(g, 'cancelPni').length, 0);
  assert.ok(q(g, '.row').length < 12, 'a short first view, not dozens of rows');
  // The PNIs: every one you have is a short row once the section is open, its controls behind "Change".
  const pnis = ev("S.pni.filter(p=>p.city==='fra').length");
  assert.ok(pnis > 4);
  ev("ACT.panelFold({k:'s:pni',o:1})");
  assert.ok(sec('pni').classList.contains('on'));
  const chg = () => acts(g, 'panelFold').filter(b => /^p:/.test(JSON.parse(b.dataset.args).k));
  assert.equal(chg().length, pnis, 'every PNI you have here');
  assert.equal(q(g, '.psec[data-sec="pni"] .prow.crow .cuse').length, pnis, 'one line and a use bar each');
  chg()[0].click();
  assert.equal(acts(g, 'cancelPni').length, 1, 'Remove (one tap, then Undo)');
  assert.match(chg()[0].textContent, /▾ Change/);
  head('pni').click();
  assert.ok(!sec('pni').classList.contains('on'), 'the heading folds it again');
  assert.equal(acts(g, 'cancelPni').length, 0);
  // An exchange: its row, then the full block (members a page at a time) behind "Change".
  const x = ev("ixIdsIn('fra').filter(i=>S.ixp[i]!==undefined).sort((a,b)=>ixMembers(b).length-ixMembers(a).length)[0]"), n = ev(`ixMembers('${x}').length`);
  assert.ok(n > 6);
  if (!sec('ix').classList.contains('on')) head('ix').click();
  if (q(g, '.psec[data-sec="ix"] .pnmore [data-act="panelFold"]').length) q(g, '.psec[data-sec="ix"] .pnmore [data-act="panelFold"]')[0].click();
  assert.equal(q(g, '.psec[data-sec="ix"] .row.crow').length, ev("ixIdsIn('fra').length"), 'every exchange in town is a row');
  acts(g, 'panelFold').find(b => JSON.parse(b.dataset.args).k === 'x:' + x).click();
  const more = q(g, '[data-act="panelMore"]').find(b => JSON.parse(b.dataset.args).k === 'ix:' + x);
  assert.match(more.textContent, new RegExp(`\\+${n - 4} more networks`));
  // A search opens the sections it finds something in and folds the others.
  const pn = ev("NET[S.pni.find(p=>p.city==='fra').net].name");
  ev(`ACT.netFind({q:${JSON.stringify(pn)}})`);
  assert.ok(sec('pni').classList.contains('on'));
  assert.ok(q(g, '.psec[data-sec="pni"] .prow').length >= 1);
  ev("ACT.netFind({q:'zzzz no such network'})");
  assert.deepEqual(q(g, '.psec.on').map(x => x.dataset.sec), []);
  ev('ACT.netClear()');
  assert.deepEqual(g.errors, []);
});

test('Customers: offers first once broadband runs, a first page of businesses with the unhappy ones on top', () => {
  const g = big(), { ev } = g;
  const c = ev("(()=>{const n={};for(const b of S.biz)for(const x of bCities(b))n[x]=(n[x]||0)+1;return Object.keys(n).filter(x=>S.pops[x]&&S.pops[x].bb).sort((a,b)=>n[b]-n[a])[0]})()");
  const n = ev(`S.biz.filter(b=>bCities(b).includes('${c}')).length`);
  ev(`S.biz.filter(b=>bCities(b).includes('${c}')).slice(-1)[0].mood=5;S.offers=[{...S.offers[0],id:'ofx',city:'${c}',city2:null}];selectCity('${c}');ACT.tab({t:'cust'})`);
  const heads = q(g, 'section h3').map(h => h.textContent);
  assert.equal(heads[0], 'Offers here');
  if (n > 7) {
    assert.equal(acts(g, 'dropBiz').length, 5);
    assert.match(q(g, '.pnmore')[0].textContent, new RegExp(`\\+${n - 5} more customers`));
  } else assert.equal(acts(g, 'dropBiz').length, n);
  const last = ev(`S.biz.filter(b=>bCities(b).includes('${c}')).slice(-1)[0].id`);
  assert.equal(JSON.parse(acts(g, 'dropBiz')[0].dataset.args).id, last, 'the unhappy customer leads the list');
  assert.deepEqual(g.errors, []);
});

test('Infra: links right under the routers, the standards folded, every section one chip away', () => {
  const g = big(), { ev } = g;
  city(g, 'links');
  const secs = q(g, '[data-sec]').map(x => x.dataset.sec);
  assert.deepEqual(secs.slice(0, 5), ['rt', 'fib', 'metro', 'power', 'scrub']);
  // The routers are one line (model × count, load and ports bars); their buttons and spec sheet unfold under Change.
  const rg = q(g, '.rgrp');
  assert.equal(rg.length, 1);
  assert.equal(rg[0].querySelectorAll('.rbars .bar').length, 2, 'load and ports');
  assert.equal(acts(g, 'upRouter').length + acts(g, 'addRouter').length, 0, 'folded: no router buttons');
  // POP standards stay one tap away (their own fold), not hidden behind the routers' Change (#315).
  assert.ok(ev('ptOn()'));
  assert.ok(acts(g, 'panelFold').some(b => JSON.parse(b.dataset.args).k === 'std'), 'POP standards in view');
  assert.match(q(g, '.scroll')[0].textContent, /POP standards/);
  const chg = rg[0].querySelector('[data-act="panelFold"]');
  assert.deepEqual(JSON.parse(chg.dataset.args), { k: 'rtc', o: 1 });
  ev(`ACT.panelFold(${chg.dataset.args})`);
  assert.ok(acts(g, 'upRouter').length + acts(g, 'addRouter').length > 0, 'the router buttons');
  const kv = q(g, '.kv span').map(x => x.textContent), btns = q(g, '.b').map(x => x.dataset.act);
  assert.ok(btns.indexOf('models') >= 0 && kv.includes('Boot time'));
  const html = q(g, '.scroll')[0].innerHTML;
  assert.ok(html.indexOf('data-act="models"') < html.indexOf('Boot time'), 'the buttons come before the spec sheet');
  // The rarely used sections are folded to one line each; their chip unfolds them.
  for (const k of ['metro', 'power', 'scrub']) assert.ok(!q(g, `.psec[data-sec="${k}"]`)[0].classList.contains('on'), k);
  ev("ACT.panelJump({k:'power'})");
  assert.ok(q(g, '.psec[data-sec="power"]')[0].classList.contains('on'));
  ev("ACT.panelJump({k:'no such'});ACT.panelJump({k:'\"]'})");
  assert.deepEqual(g.errors, []);
});

test('Infra early in the game: every router button in view, no Change to find', () => {
  const { ev, errors, dom } = load();
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e9;ACT.buildPop({city:'fra'});closeModal();selectCity('fra');ACT.tab({t:'links'})");
  const d = dom.window.document;
  assert.ok(d.querySelector('#panelBody .rgrp'));
  assert.ok(d.querySelector('#panelBody [data-act="addRouter"]'), 'Add router');
  assert.equal(d.querySelector('#panelBody .rgrp [data-act="panelFold"]'), null);
  assert.deepEqual(errors, []);
});

test('a link: redundancy check next to the parallel link, what is on it one line that unfolds to the top three sources', () => {
  const g = big(), { ev } = g;
  const id = ev("S.links.filter(l=>l.kind!=='df'&&l.kind!=='vxc'&&!linkDown(l)&&R.ef[edgeKey(l)]&&Object.keys(R.ef[edgeKey(l)].net).length>5)[0].id");
  ev(`ACT.selLink({id:'${id}'})`);
  const row = acts(g, 'addParallel')[0].parentElement;
  assert.ok(row.querySelector('[data-act="linkCheck"]'), 'one row: add a parallel link, check redundancy');
  assert.equal(acts(g, 'linkCheck').length, 1);
  const txt = () => q(g, '.scroll')[0].textContent;
  assert.ok(!/Redundancy check/.test(txt()) && !/Enters your network at/.test(txt()) && !/Going to customers in/.test(txt()));
  const traf = () => q(g, 'section[data-sec="traf"]')[0];
  if (!traf().querySelector('.psf')) {
    // A link with room folds to its total and its biggest source; a busy one opens with its biggest feeder.
    assert.ok(!traf().classList.contains('on') && /%/.test(traf().querySelector('.pss').textContent));
    assert.equal(q(g, '.kv .dot').length, 0);
  }
  ev("ACT.panelFold({k:'s:traf',o:1})");
  assert.equal(q(g, '.kv .dot').length, 3, 'three sources');
  const fold = acts(g, 'panelFold').find(b => JSON.parse(b.dataset.args).k === 'tr');
  assert.match(fold.textContent, /▸ More: where it enters, where it goes/);
  fold.click();
  assert.equal(q(g, '.kv .dot').length, 6);
  assert.ok(/Enters your network at/.test(txt()) && /Going to customers in/.test(txt()));
  assert.ok(acts(g, 'goEgress').length > 0, 'the entry points can be opened');
  // The daily re-render keeps it open; the next link has it open too (it is one fold for every link, see sticky-more-folds) until you fold it.
  ev('renderAll()');
  assert.ok(/Going to customers in/.test(txt()));
  const next = ev(`S.links.filter(l=>l.id!=='${id}'&&l.kind!=='df'&&l.kind!=='vxc'&&!linkDown(l)&&R.ef[edgeKey(l)]&&Object.keys(R.ef[edgeKey(l)].net).length>5)[0].id`);
  ev(`ACT.selLink({id:'${next}'});ACT.panelFold({k:'s:traf',o:1})`);
  assert.ok(/Going to customers in/.test(txt()), 'open on the next link, as you left it');
  acts(g, 'panelFold').find(b => JSON.parse(b.dataset.args).k === 'tr').click();
  assert.ok(!/Going to customers in/.test(txt()));
  ev(`ACT.selLink({id:'${id}'});ACT.panelFold({k:'s:traf',o:1})`);
  assert.ok(!/Going to customers in/.test(txt()), 'folded again, and forgotten');
  assert.deepEqual(g.errors, []);
});

test('a new game keeps every explanation and has no "?" yet; short lists are never cut for one or two rows', () => {
  const g = load(), { ev } = g;
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e8;selectCity(S.home);ACT.tab({t:'up'})");
  assert.equal(q(g, '.hb').length, 0);
  assert.ok(q(g, '.scroll')[0].textContent.includes(ev("tr('city_panel.pay_a_bigger_network_per_gbps')")));
  assert.equal(ev('pnN("x",8,6)'), 8, 'eight rows show whole: "more" would hide two');
  assert.equal(ev('pnN("x",9,6)'), 6);
  ev("ACT.tab({t:'links'})");
  assert.ok(/Redundancy check|Fiber from/.test(q(g, '.scroll')[0].textContent));
  assert.ok(q(g, '.scroll')[0].textContent.includes(ev("tr('city_panel.the_model_sets_your_fastest')")));
  // A beginner's Peering tab: every section open, every explanation in view.
  ev("ACT.tab({t:'peer'})");
  assert.deepEqual(q(g, '.psec').map(x => x.classList.contains('on')), [true, true, true]);
  assert.equal(q(g, '.hb').length, 0);
  assert.ok(q(g, '.scroll')[0].textContent.includes(ev("tr('city_panel.cdns_put_free_cache_servers_inside')")));
  assert.deepEqual(g.errors, []);
});

})();

// ─── settings-ux ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Settings in sections, one line per setting: what it is (a short note under it) on the left, its control on the right.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('Settings come in sections, language first, every setting one line with its control', () => {
  const { ev, errors } = load();
  ev("ACT.start({});window.innerWidth=360;window.innerHeight=640;ACT.settings({})");
  const secs = JSON.parse(ev("JSON.stringify([...document.querySelectorAll('#modal h3.sets')].map(h=>h.textContent.trim()))"));
  assert.deepEqual(secs, ['Display and sound', 'Notifications', 'Data and saves', 'Advanced']);
  assert.equal(ev("document.querySelector('#modal .setline select#langSel')&&document.querySelector('#modal .setline').contains($('langSel'))"), true, 'language is the first line');
  const lines = JSON.parse(ev(`JSON.stringify([...document.querySelectorAll('#modal .setline')].map(l=>[l.firstElementChild.className,l.children.length]))`));
  assert.ok(lines.length >= 10);
  for (const [cls, n] of lines) { assert.equal(cls, 'setl', 'the label column comes first'); assert.equal(n, 2, 'and then one control'); }
  // Notes sit under their label, not as paragraphs between the lines.
  assert.equal(ev("document.querySelectorAll('#modal .setline+p.meta').length"), 0);
  assert.ok(ev("document.querySelectorAll('#modal .setl small').length") >= 7);
  // Each control still works from its line.
  ev("document.querySelector('#modal [data-act=\"ncSet\"][data-args*=\"p:quiet\"]').click()");
  assert.equal(ev('quietOn()'), true);
  assert.ok(ev("document.querySelector('#modal [data-act=\"ncSet\"][data-args*=\"p:quiet\"]').classList.contains('pink')"), 'the line shows what is on');
  assert.match(ev("$('modal').textContent"), /Diagnostic info/);
  assert.deepEqual(errors, []);
});

test('every control works from its line at 360 px, the line shows what is on, and notes stay short', (t) => {
  const { ev, errors, dom } = load();
  // Diagnostic info keeps a timer running: close the page after, or the test never ends.
  t.after(() => dom.window.close());
  ev("ACT.start({});window.innerWidth=360;window.innerHeight=640;ACT.settings({})");
  const on = (act, v) => ev(`(()=>{const b=document.querySelector('#modal [data-act="${act}"][data-args*=\\'"${v}"\\']');return !!b&&b.classList.contains('pink');})()`);
  const tap = (act, v) => ev(`document.querySelector('#modal [data-act="${act}"][data-args*=\\'"${v}"\\']').click()`);
  for (const [act, v, check] of [['soundSet', 'off', 'UI.muted===true'], ['themeSet', 'dark', "UI.theme==='dark'"], ['animSet', 'off', "UI.anim==='off'"],
    ['mapSet', '2d', '!GLX.want'], ['vpSet', 'on', 'DIAG.on'], ['prefSet', 'warnUnhappy:0', "!pref('warnUnhappy')"], ['ncSet', 'p:quiet', 'quietOn()']]) {
    tap(act, v);
    assert.equal(ev(check), true, `${act} ${v}`);
    assert.equal(ev('UI.setOpen&&!$("modal").hidden'), true, 'Settings stay open');
    assert.ok(on(act, v), `${act}: the line shows ${v} as on`);
  }
  // Each note is a short line or two, not a paragraph.
  for (const n of JSON.parse(ev("JSON.stringify([...document.querySelectorAll('#modal .setl small')].map(s=>s.textContent))"))) assert.ok(n.length <= 130, n);
  // Sections that other parts add (Multimode, when it is on) sit inside and look like the rest.
  assert.equal(ev("document.querySelectorAll('#modal h3.sub4:not(.sets)').length"), ev("document.querySelectorAll('#modal .setsb h3.sub4:not(.sets)').length"));
  ev("document.querySelector('#modal [data-act=\"settingsClose\"].b').click()");
  assert.equal(ev('$("modal").hidden'), true, 'Done closes');
  assert.deepEqual(errors, []);
});

test('every button in Settings works from the title screen too, before any game', () => {
  const { ev, errors, dom } = load();
  try {
    // Unfolded, so the per-topic buttons are there as well. Each button is clicked on a fresh window and only has to
    // reach its action: what the actions do is tested above.
    const open = "showTitle();ACT.settings({});UI.ncOpen=true;refreshSettings()";
    ev(open);
    const n = ev("document.querySelectorAll('#modal [data-act]').length");
    assert.ok(n >= 20);
    for (let i = 0; i < n; i++) {
      const r = ev(`(()=>{${open};const b=document.querySelectorAll('#modal [data-act]')[${i}],a=b.dataset.act,f=ACT[a];let hit=false;
        ACT[a]=()=>{hit=true;};try{b.click();}finally{ACT[a]=f;}return a+(hit?'':' does nothing');})()`);
      assert.doesNotMatch(r, /does nothing/);
    }
    assert.equal(ev('S'), null, 'still no game');
  } finally { dom.window.close(); }
  assert.deepEqual(errors, []);
});
})();

// ─── space-resume ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #299: Space pauses, and Space again plays at the speed you paused, not always at 1×.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.nextFail=1e9;S.nextEvent=1e9;S.cash=1e9";

test('#299 Space resumes at the speed the game ran before the pause', () => {
  const { ev, dom, errors } = load();
  try {
    const space = () => dom.window.document.body.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }));
    ev(start);
    for (const [key, v] of [['3', 4], ['4', 8], ['0', 0.5], ['2', 2]]) {
      dom.window.document.body.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key, bubbles: true }));
      assert.equal(ev('UI.speed'), v);
      space(); assert.equal(ev('UI.speed'), 0, 'Space pauses');
      space(); assert.equal(ev('UI.speed'), v, `Space plays at ${v}× again`);
    }
    // A speed that came from a loaded game (not from a speed button) comes back too.
    ev('UI.lastSpeed=undefined;setSpeed(4)');
    space(); space(); assert.equal(ev('UI.speed'), 4, 'a loaded game at 4× resumes at 4×');
    // The phone's play button and Space share the speed they come back to.
    ev('ACT.speed({v:8})'); space(); ev('ACT.phonePlay()'); assert.equal(ev('UI.speed'), 8);
    ev('ACT.phonePlay()'); space(); assert.equal(ev('UI.speed'), 8);
    // A window that paused the game for you: Space plays at the speed it stopped.
    ev('UI.lastSpeed=undefined;setSpeed(4);autoPause()'); assert.equal(ev('UI.speed'), 0);
    space(); assert.equal(ev('UI.speed'), 4, 'after a pause the game made itself');
    // Nothing new playing for the first time: 1×.
    ev('UI.lastSpeed=undefined;UI.speed=0'); space(); assert.equal(ev('UI.speed'), 1);
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});
})();

// ─── sticky-more-folds ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The folds that follow you from POP to POP are not only the peering ones: the Change of the transit ports and PNIs you hold,
// every "?", and the link panels' sections and folds do too. Same rules as the sections (ui-2.test.js): by kind
// of block, never by city or link, never in the save.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { load } = require('./harness');
const BIG = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');

function big(t, { width } = {}) {
  const g = load();
  t.after(() => g.dom.window.close());
  g.dom.window.__big = BIG;
  g.ev(`${width ? `window.innerWidth=${width};` : ''}S=migrate(JSON.parse(window.__big));UI.started=true;UI.speed=0;UI.sel=null;closeModal();compute()`);
  return g;
}
const q = (g, s) => [...g.dom.window.document.querySelectorAll('#panelBody ' + s)];
const at = (g, c, tab) => g.ev(`selectCity('${c}');${tab ? `ACT.tab({t:'${tab}'})` : ''}`);
const prefs = (g) => g.ev('JSON.stringify(pnPrefs())');
const pkeys = (g) => Object.keys(JSON.parse(prefs(g))).sort().join();
// The fold buttons of one kind of row ("t:" a transit port, "p:" a PNI), as {key, open}.
const rows = (g, p) => q(g, '[data-act="panelFold"]').map((b) => ({ k: JSON.parse(b.dataset.args).k, open: b.getAttribute('aria-expanded') === 'true', b }))
  .filter((r) => r.k.startsWith(p));
const kinds = (g, p) => rows(g, p).map((r) => g.ev(`pnKind('${r.k}')`) + (r.open ? '*' : ''));

test('a "?" you open stays open on the next POP and the next tab that has it; folding it forgets it', (t) => {
  const g = big(t), { ev, errors } = g;
  const help = (k) => q(g, '.hb').find((b) => JSON.parse(b.dataset.args).k === 'h:' + k);
  const isOpen = (k) => help(k).getAttribute('aria-expanded') === 'true';
  at(g, 'ams', 'peer');
  ev("ACT.panelFold({k:'s:pni',o:1})");      // a "?" sits next to the heading of an open section
  assert.ok(help('pni') && help('cache'), 'two sections, two "?"');
  assert.deepEqual([isOpen('pni'), isOpen('cache')], [false, false]);
  help('pni').click();
  assert.deepEqual([isOpen('pni'), isOpen('cache')], [true, false], 'only the one you opened');
  at(g, 'ash');
  assert.deepEqual([isOpen('pni'), isOpen('cache')], [true, false], 'open on the next POP');
  assert.equal(pkeys(g), 'h:pni,s:pni');
  help('pni').click();
  assert.equal(pkeys(g), 's:pni');
  at(g, 'ams');
  assert.equal(isOpen('pni'), false);
  // On the Infra tab too: that "?" is its own kind.
  at(g, 'ams', 'links');
  assert.equal(q(g, '.hb').filter((b) => b.getAttribute('aria-expanded') === 'true').length, 0);
  ev("ACT.panelFold({k:'h:rt',o:1})");
  at(g, 'ash');
  assert.equal(ev("pnOpen('h:rt')"), true);
  assert.equal(pkeys(g), 'h:rt,s:pni');
  assert.deepEqual(errors, []);
});

test('link panels: the folds under the optics, the line system and what you sell follow you from one fibre to the next', (t) => {
  const g = big(t), { ev, errors } = g;
  ev(`S.links.push({id:'fibA',a:'fra',b:'ams',kind:'df',own:true,sub:false,sys:'lite',km:400,ch:['zr4','zr4','zr8'],ready:0,day:0,cut:0,mo:1},
    {id:'fibB',a:'fra',b:'par',kind:'df',own:true,sub:false,sys:'lite',km:500,ch:['zr4','zr8'],ready:0,day:0,cut:0,mo:1});compute()`);
  const open = () => q(g, '.pnfold [data-act="panelFold"]').map((b) => JSON.parse(b.dataset.args).k + (b.getAttribute('aria-expanded') === 'true' ? '*' : ''));
  const on = (k) => { const s = q(g, `.psec[data-sec="${k}"]`)[0]; return s ? s.classList.contains('on') : undefined; };
  ev("ACT.selLink({id:'fibA'})");
  const before = open();
  assert.ok(before.length && before.every((k) => !k.endsWith('*')), 'folded: ' + before);
  const spare = q(g, '.pnfold [data-act="panelFold"]').find((b) => JSON.parse(b.dataset.args).k === 'sp');
  assert.ok(spare, 'the spares shelf has its fold');
  spare.click();
  ev("ACT.panelFold({k:'s:ls',o:1});ACT.panelFold({k:'s:sell',o:1});ACT.panelFold({k:'h:opt',o:1})");
  assert.equal(pkeys(g), 'h:opt,s:ls,s:sell,sp');
  ev("ACT.selLink({id:'fibB'})");
  assert.deepEqual([on('ls'), on('sell')], [true, true], 'the sections');
  assert.ok(open().includes('sp*'), 'the shelf: ' + open());
  assert.equal(ev("pnOpen('h:opt')"), true, 'the "?" over the optics');
  assert.equal(ev("pnOpen('ox')||pnOpen('su')"), false, 'what you did not open stays folded');
  assert.deepEqual(errors, []);
});

test('on a phone the same, and the save is never touched', (t) => {
  const g = big(t, { width: 360 }), { ev, errors } = g;
  assert.equal(ev('isPhone()'), true);
  const save = ev('JSON.stringify(S)');
  at(g, 'ams', 'up');
  rows(g, 't:').find((r) => ev(`pnKind('${r.k}')`) === 't0').b.click();
  at(g, 'ash', 'up');
  assert.deepEqual(kinds(g, 't:').filter((x) => x.endsWith('*')), ['t0*']);
  const [l1, l2] = ev("S.links.filter(l=>l.kind!=='df'&&l.kind!=='vxc'&&R.ef[edgeKey(l)]).map(l=>l.id).slice(0,2)");
  ev(`ACT.selLink({id:'${l1}'});ACT.panelFold({k:'s:met',o:1})`);
  ev(`ACT.selLink({id:'${l2}'})`);
  assert.equal(q(g, '.psec[data-sec="met"].on').length, 1);
  assert.equal(ev('JSON.stringify(S)'), save, 'nothing of it is in S');
  assert.deepEqual(errors, []);
});
})();

// ─── toast-taps ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #505: what the player's own tap says shows at once, even while the day's notices wait in line (one toast at a time,
// #498). A full router port when adding optics used to wait behind every notice already queued: a beep and nothing.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const setup = (ev) => ev(`ACT.start({});S.cash=1e9;S.lvl=13;S.day=100;for(const g of GOALS)S.done[g.id]=0;
 S.pops.fra.rgen=mainRG(4);S.pops.fra.routers=16;S.pops.ams={...S.pops.fra,routers:1};
 S.links=[{id:'fiber',a:'fra',b:'ams',kind:'df',own:true,sys:'roadm',km:400,ch:[],ready:0,day:0,cut:0,mo:1}];
 while(portsMax('ams')-portsUsed('ams')>=chPorts('zr4','ams')&&S.links[0].ch.length<chMax(S.links[0]))S.links[0].ch.push('zr4');
 UI.sel=null;renderAll();$('toasts').textContent='';
 // The day queues trouble of its own: one showing, more waiting.
 UI.tick=true;try{for(const c of ['Paris','Madrid','Rome'])toast('<b>Fiber cut</b><br>'+c+' is down.','bad');}finally{UI.tick=false;}`);
const shown = (ev) => ev("(document.querySelector('#toasts .toast:not(.tq)')||{}).textContent||''");
const portsFull = /No free router ports in Amsterdam/;

test('#505 a full port when the player adds an optic shows at once, ahead of the day\'s notices', () => {
  const { ev, dom, errors } = load();
  try {
    setup(ev);
    assert.ok(ev("portsMax('ams')-portsUsed('ams')<chPorts('zr4','ams')"), 'Amsterdam is full');
    assert.match(shown(ev), /Paris is down/);
    const n = ev('S.links[0].ch.length');
    ev("const b=document.createElement('div');b.innerHTML=btn('+','addCh',{id:'fiber',o:'zr4'});document.body.append(b);b.querySelector('button').click()");
    assert.equal(ev('S.links[0].ch.length'), n, 'nothing bought');
    assert.match(shown(ev), portsFull, 'the answer to the tap is the toast showing');
    assert.equal(ev("document.querySelectorAll('#toasts .toast.tq').length"), 3, 'the day\'s notices still wait, none lost');
    assert.match(ev("document.querySelector('#toasts .toast.tq').textContent"), /Paris is down/, 'the one it covered is next');
    // Tapped again while it waits behind something that stopped the clock: it comes back to the front, counted.
    ev("toastShow('<b>Game paused</b><br>Outage in Lisbon.','bad',[],null,0,'out',true)");
    assert.doesNotMatch(shown(ev), portsFull);
    ev("document.querySelector('[data-act=addCh]').click()");
    assert.match(shown(ev), portsFull);
    assert.match(shown(ev), /×2/);
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});

test('#505 the typed optic count gets the same answer at once', () => {
  const { ev, dom, errors } = load();
  try {
    setup(ev);
    ev("UI.sel={type:'link',id:'fiber'};renderPanel()");
    const doc = dom.window.document, f = doc.querySelector('form.optic-count[data-optic="zr4"]'), input = f.elements.count;
    input.value = String(ev('S.links[0].ch.length') + 1);
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    f.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    assert.doesNotMatch(shown(ev), /Paris is down/, 'the reply to the player is showing');
    assert.match(shown(ev), portsFull);
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});

test('the day\'s own notices still wait their turn, even when a tap ran the day', () => {
  const { ev, dom } = load();
  try {
    setup(ev);
    ev("UI.tap=true;UI.tick=true;try{toast('<b>Router crash</b><br>Lisbon.','bad')}finally{UI.tick=false;UI.tap=false}");
    assert.match(shown(ev), /Paris is down/);
  } finally { dom.window.close(); }
});
})();

// ─── new-year ──────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const clock = (iso) => `Date=class extends Date{constructor(...a){super(...(a.length?a:['${iso}']));}};`;

test('the New Year greeting: from 00:01 on 1 January, only through January', () => {
  const { ev } = load();
  const at = (iso) => ev(`nyYear(new Date('${iso}'))`);
  assert.equal(at('2026-12-31T23:59:59'), 0);
  assert.equal(at('2027-01-01T00:00:59'), 0);
  assert.equal(at('2027-01-01T00:01:00'), 2027);
  assert.equal(at('2027-01-31T23:00:00'), 2027);
  assert.equal(at('2027-02-01T00:01:00'), 0);
});

test('a returning player gets it once, after the open window is closed', () => {
  const { ev, errors } = load();
  const up = () => ev("!!document.getElementById('ny')");
  ev(clock('2027-01-01T08:00:00'));
  ev('nyGreet()');
  assert.equal(up(), false, 'not on the title');
  ev("ACT.start({});openModal('<p>notes</p>');nyGreet()");
  assert.equal(up(), false, 'not over an open window');
  ev('NOC.win=true;closeModal();nyGreet();NOC.win=false');
  assert.equal(up(), false, 'not in the separate NOC window');
  ev('S.rng=12345;nyGreet()');
  assert.equal(up(), true);
  assert.equal(ev('S.rng'), 12345, "a seeded game's dice stay where they were");
  ev("nyDraw(ctx,360,640,3000,nyBursts());document.getElementById('ny').remove();nyGreet()");
  assert.equal(up(), false, 'once a year');
  assert.deepEqual(errors, []);
});
})();
