// The NOC dashboard, its windows and tabs. (part 1 of 3)
// One block per area, each in a function of its own so their names never clash.

// ─── dashboard-connections ─────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #336: the NOC dashboard's connection list can shrink connections too (a smaller port, one LAG member fewer) and
// chase a PNI that is on order, with the same buttons and rules as the POP panel.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A transit LAG, a live PNI LAG, a PNI on order and an IX LAG, all in Frankfurt, set up directly so nothing is left to luck.
const setup = () => {
  const r = load();
  r.ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=6;S.offers=[];S.nextFail=S.nextEvent=1e6;if(!S.pops.fra)ACT.buildPop({city:'fra'})");
  r.ev(`(()=>{const free=NETS.filter(n=>n.type!=='t1'&&n.type!=='cdn'&&n.pops.includes('fra')&&!msfNope(n.id,'fra')).map(n=>n.id);
    S.transit=[{id:'t1',city:'fra',net:'cog',tier:2,n:2}];
    S.pni=[{id:'p1',city:'fra',net:free[0],tier:2,n:2,ready:0,site:'a',sacrif:false},{id:'p2',city:'fra',net:free[1],tier:1,n:1,ready:S.day+60,site:'a',sacrif:false}];
    const x=ixIdsIn('fra')[0];S.ixp={[x]:2};S.ixn={[x]:2};window.__ix=x;compute();})()`);
  return r;
};
const open = (ev, phone) => ev(`window.innerWidth=${phone ? 390 : 1280};UI.dtab='conn';ACT.connOpen()`);
// Every button in the list as act + args, to compare with what the POP panel offers.
const acts = (ev, sel) => JSON.parse(ev(`JSON.stringify([...document.querySelectorAll('${sel} [data-act]')].map(b=>b.dataset.act+' '+b.dataset.args))`));
const has = (list, act, args) => list.includes(`${act} ${JSON.stringify(args)}`);

// Every button of every row: unfold the rows one after another and collect them.
const unfolded = (ev) => JSON.parse(ev(`JSON.stringify((()=>{const ks=[...document.querySelectorAll('#connSec [data-act="dashRow"]')].map(b=>JSON.parse(b.dataset.args).k),out=[];
  for(const k of ks){UI.dashOpen=null;ACT.dashRow({k});out.push(...[...document.querySelectorAll('#connSec [data-act]')].map(b=>b.dataset.act+' '+b.dataset.args));}UI.dashOpen=null;renderDash();return out;})())`));

for (const phone of [true]) {
  test(`#336 the connection list offers downgrades and a chase (${phone ? 'phone' : 'desktop'})`, () => {
    const { ev, errors } = setup();
    open(ev, phone);
    const ix = ev('window.__ix');
    // Each row keeps its buttons folded behind "Change", on a phone and on a wide screen.
    assert.equal(ev("document.querySelectorAll('#connSec [data-act=\"downT\"],#connSec [data-act=\"connCancel\"]').length"), 0, 'folded rows carry only Open and Change');
    const a = unfolded(ev);
    assert.ok(has(a, 'downT', { id: 't1' }) && has(a, 'lagT', { id: 't1', d: -1 }), 'transit: smaller port, one member fewer');
    assert.ok(has(a, 'downP', { id: 'p1' }) && has(a, 'lagP', { id: 'p1', d: -1 }), 'PNI: smaller port, one member fewer');
    assert.ok(has(a, 'pniChase', { id: 'p2' }), 'a PNI on order can be chased');
    assert.ok(!has(a, 'pniChase', { id: 'p1' }) && !has(a, 'downP', { id: 'p2' }), 'no chase for a live PNI, no downgrade for one on order');
    assert.ok(has(a, 'downIx', { city: ix }) && has(a, 'lagIx', { city: ix, d: -1 }), 'IX: smaller port, one member fewer');
    // The labels say what a button does: unfold the transit row and read it.
    ev(`ACT.dashRow({k:JSON.parse([...document.querySelectorAll('#connSec [data-act="dashRow"]')][0].dataset.args).k})`);
    assert.match(ev("document.getElementById('connSec').textContent"), /Downgrade 100G/);
    assert.deepEqual(errors, []);
  });
}

test('#336 the buttons in the list do what the POP panel buttons do', () => {
  const { ev, errors } = setup();
  const ix = ev('window.__ix');
  open(ev, false);
  const click = (act, args) => {
    const ok = ev(`(()=>{const ks=[...document.querySelectorAll('#connSec [data-act="dashRow"]')].map(b=>JSON.parse(b.dataset.args).k);
      for(const k of ks){UI.dashOpen=null;ACT.dashRow({k});const b=[...document.querySelectorAll('#connSec .rmore [data-act]')].find(b=>b.dataset.act===${JSON.stringify(act)}&&b.dataset.args===${JSON.stringify(JSON.stringify(args))});if(b){b.click();return true;}}return false})()`);
    assert.ok(ok, `${act} ${JSON.stringify(args)} is in the list`);
    open(ev, false);
  };
  click('downT', { id: 't1' });
  assert.equal(ev("S.transit[0].tier"), 1);
  click('lagT', { id: 't1', d: -1 });
  assert.equal(ev("S.transit[0].n||1"), 1);
  click('downP', { id: 'p1' });
  assert.equal(ev("S.pni.find(p=>p.id==='p1').tier"), 1);
  click('lagP', { id: 'p1', d: -1 });
  assert.equal(ev("S.pni.find(p=>p.id==='p1').n||1"), 1);
  click('downIx', { city: ix });
  assert.equal(ev(`S.ixp['${ix}']`), 1);
  click('lagIx', { city: ix, d: -1 });
  assert.equal(ev(`(S.ixn||{})['${ix}']||1`), 1);
  // A chase that lands takes a month off the wait, as from the POP panel.
  const ready = ev("S.pni.find(p=>p.id==='p2').ready");
  ev("Math.random=()=>0");
  click('pniChase', { id: 'p2' });
  assert.equal(ev("S.pni.find(p=>p.id==='p2').ready"), Math.max(ev('S.day') + 1, ready - 30));
  // No more members to take away: those buttons go away.
  const a = unfolded(ev);
  assert.ok(!has(a, 'lagT', { id: 't1', d: -1 }) && !has(a, 'lagP', { id: 'p1', d: -1 }) && !has(a, 'lagIx', { city: ix, d: -1 }));
  assert.deepEqual(errors, []);
});

test('#336 the list offers the same downgrades as the POP panel', () => {
  const { ev, errors } = setup();
  open(ev, false);
  const dash = unfolded(ev).filter(x => /^(downT|lagT|downIx|lagIx) /.test(x) && !x.includes('"d":1'));
  ev("UI.sel={type:'city',id:'fra'};UI.tab='up';renderPanel()");
  const panel = acts(ev, '#panelBody').filter(x => /^(downT|lagT) /.test(x) && !x.includes('"d":1'));
  assert.ok(panel.length >= 2, `the POP panel shows the transit downgrades: ${panel}`);
  for (const x of panel) assert.ok(dash.includes(x), `${x} is in the list too`);
  assert.deepEqual(errors, []);
});
})();

// ─── dashboard-links-routers ───────────────────────────────────────────────────────────────────────────────────────
(() => {
// The NOC dashboard's Links and Routers tabs: every link and every POP, sorted by load or by name, filtered by kind, load
// and city, with the link panel's own buttons for one more optic, one more fiber pair or a bigger wave.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const BIG = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
// mixed: the fixture only has leased waves, so a few become IRU dark fiber, fiber of your own and subsea fiber of your own.
const MIXED = (() => { const j = JSON.parse(BIG);
  j.links.forEach((l, i) => { if (i < 3) Object.assign(l, { kind: 'df', own: false });
    else if (i < 7) Object.assign(l, { kind: 'df', own: true, sys: 'lite', ch: [] });
    else if (i < 9) Object.assign(l, { kind: 'df', own: true, sub: true, sys: 'roadm', ch: [] }); });
  return JSON.stringify(j); })();
const big = (t, save = BIG, tab = 'links') => { const h = load({ seed: 777 }); t.after(() => h.dom.window.close());
  h.ev(`S=migrate(JSON.parse(${lit(save)}));UI.started=true;UI.pitched=true;UI.speed=0;closeModal();compute();ACT.dash();ACT.dashTab({k:'${tab}'})`); return h; };
const json = (ev, code) => JSON.parse(ev(`JSON.stringify(${code})`));
const links = (ev) => json(ev, "[...document.querySelectorAll('#linksSec .ihit')].map(b=>JSON.parse(b.dataset.args).id)");
const pops = (ev) => json(ev, "[...document.querySelectorAll('#routersSec .rrow')].map(b=>JSON.parse(b.dataset.args).city)");
const more = (ev, k) => { while (ev(`!!document.querySelector('#${k}Sec [data-act="listMore"]')`)) ev(`ACT.listMore({k:'${k}'})`); };
const use = (ev, ids) => json(ev, `${lit(ids)}.map(id=>{const l=S.links.find(x=>x.id===id),c=capOf(l);return c>0?(R.load[id]||0)/c:0;})`);
const linkNames = (ev) => json(ev, `${lit(links(ev))}.map(id=>{const l=S.links.find(x=>x.id===id);return (CITY[l.a].name+' '+CITY[l.b].name).toLowerCase();})`);
const chips = (ev, act) => json(ev, `[...document.querySelectorAll('#dashCard [data-act="${act}"]')].map(b=>b.textContent)`);
const desc = (a) => a.every((v, i) => !i || a[i - 1] >= v);
const asc = (a) => a.every((v, i) => !i || a[i - 1] <= v);

test('every link and every POP is listed: the top 10 first, then 50 more at a time', (t) => {
  const { ev, errors } = big(t);
  const nl = ev('S.links.length'), np = ev('Object.keys(S.pops).length');
  assert.ok(nl > 100 && np > 100, 'the fixture is big enough to need a third page');
  assert.equal(links(ev).length, 10, 'the first look fits the window');
  assert.match(ev("$('linksSec').textContent"), /\+50 more links/);
    assert.ok(ev("$('linksSec').firstElementChild.classList.contains('ibar')"), 'the filters come first');
  ev("ACT.listMore({k:'links'})");
  assert.equal(links(ev).length, 60);
  assert.ok(ev("document.querySelector('#linksSec .btns.lmore')&&!document.querySelector('#linksSec .btns.lmore').getAttribute('style')"), 'no stray inline margin');
  assert.ok(ev("$('linksSec').lastElementChild.classList.contains('lmore')"), 'the button is the last thing in the panel');
  more(ev, 'links');
  assert.equal(links(ev).length, nl);
  ev("ACT.dashTab({k:'routers'})"); more(ev, 'routers');
  assert.equal(pops(ev).length, np);
  assert.ok(ev("!document.querySelector('#routersSec .lmore')"), 'no button once everything is shown');
  assert.deepEqual(errors, []);
});

test('links sort busiest first, flip to quietest first, and sort by name', (t) => {
  const { ev, errors } = big(t);
  more(ev, 'links');
  assert.ok(desc(use(ev, links(ev))), 'busiest first by default');
  ev("ACT.infraSort({w:'links',k:'use'})");
  assert.equal(links(ev).length, 10, 'a new order starts again at the first page');
  more(ev, 'links');
  assert.ok(asc(use(ev, links(ev))), 'a second tap shows the quietest first');
  ev("ACT.infraSort({w:'links',k:'name'})"); more(ev, 'links');
  assert.ok(asc(linkNames(ev)), 'A to Z');
  assert.match(ev("document.querySelector('#linksSec .pink[data-act=\"infraSort\"]').textContent"), /Name ▲/);
  ev("ACT.infraSort({w:'links',k:'name'})"); more(ev, 'links');
  assert.ok(desc(linkNames(ev)), 'Z to A');
  assert.deepEqual(errors, []);
});

test('#538: links sort by route, parallel links together under the route total; the Redundancy list shows each one\'s load', (t) => {
  const { ev, errors } = big(t);
  ev("ACT.infraSort({w:'links',k:'route'})"); more(ev, 'links');
  const ids = links(ev), rk = json(ev, `${lit(ids)}.map(id=>edgeKey(S.links.find(x=>x.id===id)))`);
  assert.equal(new Set(rk).size, rk.filter((k, i) => k !== rk[i - 1]).length, 'each route\'s links sit together');
  const multi = Object.entries(rk.reduce((m, k) => (m[k] = (m[k] || 0) + 1, m), {})).filter(([, n]) => n > 1);
  assert.ok(multi.length > 0, 'the fixture has parallel links');
  assert.equal(ev("document.querySelectorAll('#linksSec .rthead').length"), multi.length, 'one total per route with two or more links');
  // the total is the sum of the route's links that are up
  ev('window').__k = multi[0][0];
  const tot = ev("(()=>{let ld=0,cp=0;for(const l of S.links)if(edgeKey(l)===__k&&!linkDown(l)){ld+=R.load[l.id]||0;cp+=capOf(l);}return fmtG(ld)+' of '+fmtG(cp);})()");
  ev('window').__tot = tot;
  assert.ok(ev("[...document.querySelectorAll('#linksSec .rthead')].some(h=>h.textContent.includes(__tot))"), tot);
  // a parallel link in the Redundancy list shows its load and a bar
  ev("window.__id=S.links.find(l=>edgeKey(l)===__k).id;window.__sib=S.links.find(l=>edgeKey(l)===__k&&l.id!==__id).id;ACT.selLink({id:__id});renderAll()");
  assert.ok(ev("(()=>{const b=[...document.querySelectorAll('#panel [data-act=\"selLink\"]')].find(b=>JSON.parse(b.dataset.args).id===__sib);const r=b&&b.closest('.row');return !!r&&!!r.querySelector('.bar')&&r.textContent.includes(fmtG(R.load[__sib]||0));})()"));
  assert.deepEqual(errors, []);
});

test('links filter by load (over 65%, over 90%, down) and by city', (t) => {
  const { ev, errors } = big(t);
  const warm = ev("S.links.filter(l=>(R.load[l.id]||0)/capOf(l)>=0.65).length"), hot = ev("S.links.filter(l=>(R.load[l.id]||0)/capOf(l)>=0.9).length");
  assert.ok(hot > 0 && warm > hot);
  assert.deepEqual(chips(ev, 'infraHot'), [`Over 65% full (${warm})`, `Over 90% full (${hot})`], 'no "down" chip while nothing is down');
  ev("ACT.infraHot({w:'links',v:'hot'})"); more(ev, 'links');
  assert.equal(links(ev).length, hot);
  assert.ok(use(ev, links(ev)).every((u) => u >= 0.9));
  ev("ACT.infraHot({w:'links',v:'warm'})"); more(ev, 'links');
  assert.equal(links(ev).length, warm);
  // A backhoe: the cut link shows as down, and only it is listed under Down.
  const cut = ev("(()=>{const l=S.links[5];l.cut=S.day+5;compute();renderDash();return l.id})()");
  ev("ACT.infraHot({w:'links',v:'down'})");
  assert.deepEqual(links(ev), [cut]);
  assert.match(ev("document.querySelector('#linksSec .ihit .lpct').textContent"), /down/i);
  ev("ACT.infraHot({w:'links',v:'down'})");
  assert.ok(links(ev).length > 1, 'a second tap clears the load filter');
  // City: only links with an end there; the select lists only cities with links.
  const c = ev("S.links[0].a"), want = json(ev, `S.links.filter(l=>l.a==='${c}'||l.b==='${c}').map(l=>l.id).sort()`);
  ev(`ACT.infraCity({v:'${c}'})`); more(ev, 'links');
  assert.deepEqual([...links(ev)].sort(), want);
  assert.equal(ev("document.querySelector('#linksSec select[data-chg=\"infraCity\"]').value"), c);
  ev("ACT.infraCity({v:'not-a-city'})");
  assert.equal(links(ev).length, 10, 'a bad city shows everything');
  assert.deepEqual(errors, []);
});

test('quick buttons in a link row: one more optic, one more fiber pair, a bigger wave', (t) => {
  const { ev, errors } = big(t, MIXED);
  ev('S.cash=1e12');
  // One more optic on your own dark fiber, the same as clicking it in the link panel.
  ev("ACT.infraF({v:'own'})");
  const id = links(ev)[0], o = ev(`quickOpt(S.links.find(l=>l.id==='${id}'))`);
  assert.ok(o, 'a dark fiber of your own can take an optic');
  const cost = ev(`chCost(S.links.find(l=>l.id==='${id}'),'${o}')`), cash = ev('S.cash');
  ev(`document.querySelector('#linksSec .ihit[data-args*="${id}"] [data-act="addCh"]').click()`);
  assert.deepEqual(json(ev, `S.links.find(l=>l.id==='${id}').ch`), [o]);
  assert.equal(ev('S.cash'), cash - cost);
  assert.ok(!ev("$('dash').hidden"), 'the button acts in place: the dashboard stays open');
  // Now that it is lit, that optic type gets − and +: + adds one more, − puts one back on the spares shelf.
  const sel = (act) => `document.querySelector('#linksSec .ihit[data-args*="${id}"] .optq [data-act="${act}"][data-args*="${o}"]')`;
  assert.match(ev(`$('linksSec').querySelector('.ihit[data-args*="${id}"] .optq').textContent`), new RegExp(`×1`));
  ev(`${sel('addCh')}.click()`);
  assert.equal(ev(`S.links.find(l=>l.id==='${id}').ch.length`), 2);
  const spares = ev(`spareN('${o}')`);
  ev(`${sel('rmCh')}.click()`);
  assert.equal(ev(`S.links.find(l=>l.id==='${id}').ch.length`), 1);
  assert.equal(ev(`spareN('${o}')`), spares + 1, 'the optic goes to the spares shelf');
  ev(`${sel('rmCh')}.click()`);
  assert.deepEqual(json(ev, `S.links.find(l=>l.id==='${id}').ch`), []);
  assert.ok(ev(`!!document.querySelector('#linksSec .ihit[data-args*="${id}"] [data-act="addCh"]')&&!document.querySelector('#linksSec .ihit[data-args*="${id}"] .optq')`), 'with none lit, back to one button for the best optic');
  // A full subsea pair of your own offers the next pair.
  ev("ACT.infraF({v:'sea'})");
  const sea = links(ev)[0];
  ev(`(()=>{const l=S.links.find(x=>x.id==='${sea}'),k=quickOpt(l);l.ch=Array(chMax(l)).fill(k);compute();renderDash();})()`);
  assert.equal(ev(`quickOpt(S.links.find(l=>l.id==='${sea}'))`), null, 'a full line system takes no more optics');
  assert.ok(ev(`document.querySelector('#linksSec .ihit[data-args*="${sea}"] .optq [data-act="addCh"]').disabled`), 'a full system: + is greyed out');
  assert.ok(ev(`document.querySelector('#linksSec .ihit[data-args*="${sea}"] .optq [data-act="addCh"]').title.length>0`), 'and says why');
  ev(`document.querySelector('#linksSec .ihit[data-args*="${sea}"] [data-act="addPair"]').click()`);
  assert.equal(ev(`S.links.find(l=>l.id==='${sea}').pairs`), 2);
  // IRU fiber is not yours to light more pairs on.
  ev("ACT.infraF({v:'iru'})");
  assert.ok(ev("!document.querySelector('#linksSec [data-act=\"addPair\"]')"));
  // A leased wave offers the next size the route sells, at the panel's price.
  ev("ACT.infraF({v:'wave'})");
  const w = ev("(()=>{const l=S.links.find(l=>l.kind==='wave'&&quickWave(l));return l&&l.id})()");
  assert.ok(w, 'some wave can grow');
  const want = json(ev, `quickWave(S.links.find(l=>l.id==='${w}'))`);
  ev(`ACT.infraSort({w:'links',k:'name'});UI.listN={links:1e6};renderDash()`);
  ev(`document.querySelector('#linksSec .ihit[data-args*="${w}"] [data-act="upLink"]').click()`);
  assert.equal(ev(`S.links.find(l=>l.id==='${w}').tier`), want.i);
  assert.deepEqual(errors, []);
});

test('a link row says what is used and, on dark fiber, what is sold (alien-wave channels, managed waves) and, with managed waves, what is lit', (t) => {
  const { ev, errors } = big(t, MIXED);
  ev("ACT.infraF({v:'own'})");
  const id = links(ev)[0];
  // Light four channels, rent two more out as alien waves and sell 2 × 400G as managed waves on top of the lit ones.
  ev(`(()=>{const l=S.links.find(x=>x.id==='${id}'),o=quickOpt(l);l.ch=[o,o,o,o];
    S.biz.push({id:'aw',type:'wwave',link:l.id,slots:2,rate:1000,name:'Alien',city:l.a,city2:l.b,bw:1,reqs:[],mood:80,since:0,day:0,what:'x'});
    S.biz.push({id:'mw',type:'mwave',link:l.id,slots:2,g:400,rate:5000,name:'Managed',city:l.a,city2:l.b,bw:1,reqs:[],mood:80,since:0,day:0,route:'normal',what:'x'});
    compute();renderDash();})()`);
  const row = ev(`document.querySelector('#linksSec .ihit[data-args*="${id}"]').textContent`);
  const max = ev(`chMax(S.links.find(l=>l.id==='${id}'))`);
  assert.ok(row.includes(`Channels: 4 lit · 2 sold · ${max - 6} free of ${max}`), row);
  assert.ok(row.includes('800G sold as managed waves'), 'managed waves, as the link panel words them');
  const used = ev(`fmtG(R.load['${id}']||0)`), cap = ev(`fmtG(capOf(S.links.find(l=>l.id==='${id}')))`);
  const lit = ev(`fmtG(dfLit(S.links.find(l=>l.id==='${id}')))`);
  assert.ok(row.includes(`Used ${used} of ${cap} (${lit} lit)`), 'used against what is left for your own traffic, and everything lit');
  // Another own fiber without managed waves: lit is what is left, so no lit total.
  const other = links(ev).find((x) => x !== id);
  ev(`(()=>{const l=S.links.find(x=>x.id==='${other}'),o=quickOpt(l);l.ch=[o];compute();renderDash();})()`);
  const r2 = ev(`document.querySelector('#linksSec .ihit[data-args*="${other}"]').textContent`);
  assert.match(r2, /Used .+ of /); assert.doesNotMatch(r2, / lit\)/);
  assert.ok(ev(`capOf(S.links.find(l=>l.id==='${id}'))===dfLit(S.links.find(l=>l.id==='${id}'))-800`), 'managed waves come out of your own lit capacity');
  // A leased wave sells nothing: only what is used.
  ev("ACT.infraF({v:'wave'})");
  const w = ev("document.querySelector('#linksSec .ihit').textContent");
  assert.match(w, /Used .+ of /);
  assert.doesNotMatch(w, /Channels:|managed waves/);
  assert.deepEqual(errors, []);
});

test('tapping a row picks it in the side panel behind the dashboard, which stays open; Open goes there', (t) => {
  const { ev, errors } = big(t);
  const [id, id2] = links(ev);
  ev(`document.querySelector('#linksSec .ihit .nm').click()`);
  assert.ok(!ev("$('dash').hidden"), 'a stray tap does not leave the NOC');
  assert.deepEqual(json(ev, 'UI.sel'), { type: 'link', id });
  assert.ok(ev("!$('panel').hidden&&$('panel').textContent.length>0"), 'the side panel is ready behind it');
  assert.equal(json(ev, "[...document.querySelectorAll('#linksSec .ihit.on')].map(r=>JSON.parse(r.dataset.args).id)").join(), id, 'the picked row is marked');
  ev(`document.querySelector('#linksSec .ihit[data-args*="${id2}"] [data-act="dashLink"]:not(.ihit)').click()`);
  assert.ok(ev("$('dash').hidden"), 'Open leaves the dashboard for the panel');
  assert.deepEqual(json(ev, 'UI.sel'), { type: 'link', id: id2 });
  ev("ACT.dash();ACT.dashTab({k:'routers'})");
  const city = pops(ev)[0];
  ev(`document.querySelector('#routersSec .rrow b').click()`);
  assert.ok(!ev("$('dash').hidden"));
  assert.deepEqual(json(ev, 'UI.sel'), { type: 'city', id: city });
  assert.equal(ev('UI.tab'), 'links', 'at the Infra tab');
  assert.ok(ev(`$('routersSec').querySelector('.rrow.on').dataset.args.includes('${city}')`));
  ev(`document.querySelector('#routersSec .rrow [data-act="dashPop"]:not(.rrow)').click()`);
  assert.ok(ev("$('dash').hidden"));
  ev("ACT.dash();ACT.dashPop({city:'nowhere',bg:1});ACT.dashLink({id:'nope',bg:1})");
  assert.ok(!ev("$('dash').hidden"), 'a city without a POP or a link that is gone is ignored');
  assert.deepEqual(json(ev, 'UI.sel'), { type: 'city', id: city });
  assert.deepEqual(errors, []);
});

const thText = (ev) => json(ev, "[...document.querySelectorAll('#routersSec thead th')].map(th=>th.textContent)");

test('Routers: Your AS on top, then a table of city, router type and count, capacity, load, ports and Flowspec rules', (t) => {
  const { ev, errors } = big(t, BIG, 'routers');
  assert.ok(ev("$('asSec').compareDocumentPosition($('routersSec'))&Node.DOCUMENT_POSITION_FOLLOWING"), 'Your AS comes first');
  assert.ok(ev("$('asSec').textContent.includes('AS'+S.asn)"));
  assert.deepEqual(thText(ev), ['City', 'Router type', 'Routers', 'Capacity', 'Forwarding load ▼', 'Router ports', 'Flowspec rules', '']);
  // A flood under way uses Flowspec rules on one POP's routers.
  const c = pops(ev)[0];
  ev(`R.fsUse={'${c}':{used:3,cap:fsCap('${c}')}};UI._dh=null;renderDash()`);
  const cells = json(ev, `[...document.querySelector('#routersSec .rrow[data-args*="${c}"]').children].map(td=>td.textContent)`);
  assert.equal(cells[0], ev(`CITY['${c}'].name`));
  assert.equal(cells[1], ev(`RG[S.pops['${c}'].rgen||0].n`), 'router type');
  assert.equal(cells[2], String(ev(`S.pops['${c}'].routers||1`)), 'number of routers');
  assert.equal(cells[3], ev(`fmtG(R.nodeCap['${c}'])`), 'capacity');
  assert.ok(cells[4].startsWith(ev(`fmtG(R.nodeLoad['${c}']||0)`)), 'forwarding load');
  assert.equal(cells[5], `${ev(`fmtPorts(portsUsed('${c}'))`)} / ${ev(`portsMax('${c}')`)} in use`, 'router ports, as the city panel counts them');
  assert.equal(cells[6], ev(`fsCap('${c}')`) ? `3 / ${ev(`fsCap('${c}')`)} in use` : 'none (no TCAM)', 'Flowspec rules in use');
  assert.equal(ev("document.querySelectorAll('#routersSec .ibar [data-act=\"infraSort\"]').length"), 0, 'sorting is in the table header, not in buttons');
  assert.deepEqual(errors, []);
});

test('Routers filter by region, city and Flowspec rules, with the load filter on top', (t) => {
  const { ev, errors } = big(t, BIG, 'routers');
  assert.match(ev("$('routersSec').querySelector('h3').textContent"), /^Routers \d+ \/ \d+/, 'the heading says Routers');
  assert.deepEqual(json(ev, "[...document.querySelectorAll('#routersSec .ibar select')].map(s=>s.dataset.chg)"), ['rtrReg', 'rtrCity', 'rtrFs'], 'region before city, then Flowspec');
  const c = pops(ev)[0], reg = ev(`CITY['${c}'].reg`);
  ev(`ACT.rtrCity({v:'${c}'})`);
  assert.deepEqual(pops(ev), [c]);
  assert.equal(ev("document.querySelector('#routersSec select[data-chg=\"rtrCity\"]').value"), c);
  ev("ACT.rtrCity({v:''})");
  ev(`ACT.rtrReg({v:'${reg}'})`); more(ev, 'routers');
  const want = json(ev, `Object.keys(S.pops).filter(c=>CITY[c].reg==='${reg}').sort()`);
  assert.deepEqual([...pops(ev)].sort(), want, 'every POP in the region, and only those');
  const regions = json(ev, "[...document.querySelectorAll('#routersSec select[data-chg=\"rtrReg\"] option')].map(o=>o.value).filter(Boolean)");
  assert.deepEqual(regions, json(ev, "Object.keys(REG).filter(k=>Object.keys(S.pops).some(c=>CITY[c].reg===k))"), 'only regions with a POP');
  ev(`for(const c of ${lit(want)}.slice(0,2))R.nodeLoad[c]=(R.nodeCap[c]||1)*0.95;ACT.infraHot({w:'routers',v:'hot'})`);
  assert.deepEqual([...pops(ev)].sort(), want.slice(0, 2).sort(), 'region and load together');
  ev("ACT.rtrReg({v:''});ACT.infraHot({w:'routers',v:'hot'})");
  // Flowspec: rules in use during a flood, routers with a TCAM, routers without one.
  const fsPops = json(ev, "Object.keys(S.pops).filter(c=>fsCap(c)>0)"), noTcam = json(ev, "Object.keys(S.pops).filter(c=>!fsCap(c))");
  ev(`R.fsUse={'${fsPops[0]}':{used:2,cap:fsCap('${fsPops[0]}')}};ACT.rtrFs({v:'use'})`);
  assert.deepEqual(pops(ev), [fsPops[0]], 'rules in use');
  ev("ACT.rtrFs({v:'has'})"); more(ev, 'routers');
  assert.deepEqual([...pops(ev)].sort(), [...fsPops].sort(), 'routers with Flowspec');
  ev("ACT.rtrFs({v:'none'})"); more(ev, 'routers');
  assert.deepEqual([...pops(ev)].sort(), [...noTcam].sort(), 'routers with no TCAM');
  assert.equal(ev("document.querySelector('#routersSec select[data-chg=\"rtrFs\"]').value"), 'none');
  ev("ACT.rtrReg({v:'XX'});ACT.rtrCity({v:'nowhere'});ACT.rtrFs({v:'lots'})");
  assert.deepEqual(json(ev, 'UI.rtrF'), { city: '', reg: '', fs: '' }, 'unknown values clear the filters');
  assert.deepEqual(errors, []);
});

test('Routers: add a router or swap to the next model, exactly where and as the NOC intern would', (t) => {
  const { ev, errors, dom } = load({ seed: 777 }); t.after(() => dom.window.close());
  // Broadband at home: the POP is in use, so a swap with one router would be a maintenance window (not idle, popIdle()).
  ev("ACT.start({});closeModal();UI.speed=0;S.cash=1e12;S.lvl=12;S.nextFail=S.nextEvent=1e9;ACT.launchBB({city:S.home});compute();ACT.dash();ACT.dashTab({k:'routers'})");
  assert.equal(ev('popIdle(S.home)'), false);
  // A wide screen: the row has Open and Change; Change (pink where the intern would act) unfolds the buttons in a row under it.
  const under = (c) => `(document.querySelector('#routersSec .rrow[data-args*="${c}"]').nextElementSibling||{classList:{contains:()=>false}})`;
  const acts = (c) => { ev(`UI.dashOpen='r:${c}';UI._dh=null;renderDash()`); return json(ev, `(()=>{const m=${under(c)};return m.classList.contains('rmtr')?[...m.querySelectorAll('[data-act]')].map(b=>[b.dataset.act,b.classList.contains('pink')]):[]})()`); };
  const chgPink = (c) => ev(`document.querySelector('#routersSec .rrow[data-args*="${c}"] [data-act="dashRow"]').classList.contains('pink')`);
  const home = ev('S.home');
  // A quiet POP: the intern would leave it alone, so nothing is its pick, though both buttons are there.
  ev(`S.pops['${home}'].routers=1;S.pops['${home}'].rgen=0;R.nodeLoad['${home}']=0;UI._dh=null;renderDash()`);
  assert.ok(ev(`rtrLoad('${home}',portsUsed('${home}'))<opsP('routers','at')/100`));
  assert.deepEqual(acts(home), [['addRouter', false]], 'quiet: no pick');
  assert.equal(chgPink(home), false);
  assert.equal(ev(`[...document.querySelectorAll('#routersSec .rrow[data-args*="${home}"] [data-act]')].map(b=>b.dataset.act).join()`), 'dashPop,dashRow', 'one row: Open and Change');
  // Busy (over the intern's "at" setting). One router: no swap (it would be a maintenance window), only an add, the pick.
  const busy = `R.nodeLoad['${home}']=R.nodeCap['${home}']*2;UI._dh=null;renderDash()`;
  ev(busy);
  let nr = json(ev, `rtrNext('${home}')`);
  assert.equal(nr.swap, false); assert.equal(nr.pick, 'add');
  assert.deepEqual(acts(home), [['addRouter', true]]);
  assert.equal(chgPink(home), true, 'Change is pink where the intern would act');
  // Four routers: both open, the intern swaps.
  ev(`S.pops['${home}'].routers=4;compute();${busy}`);
  nr = json(ev, `rtrNext('${home}')`);
  assert.equal(nr.pick, nr.swap ? 'swap' : 'add');
  assert.deepEqual(acts(home), [['addRouter', nr.pick === 'add'], ...(nr.swap ? [['upRouter', true]] : [])]);
  assert.equal(ev(`${under(home)}.querySelector('.pink').title`), 'What the NOC intern would do here');
  // The buttons are the city panel's: one more router, then the next model; the dashboard stays open.
  const rt = ev(`S.pops['${home}'].routers`);
  ev(`${under(home)}.querySelector('[data-act="addRouter"]').click()`);
  assert.equal(ev(`S.pops['${home}'].routers`), rt + 1);
  assert.ok(!ev("$('dash').hidden"));
  if (nr.swap) {
    ev(`S.pops['${home}'].rupDay=-1;compute();${busy}`);acts(home);
    ev(`${under(home)}.querySelector('[data-act="upRouter"]').click()`);
    assert.equal(ev(`S.pops['${home}'].rgen`), nr.nx, 'swapped to the model the intern would pick');
  }
  // A POP that had new routers today waits, like the intern.
  ev(`S.pops['${home}'].rupDay=S.day;UI._dh=null;renderDash()`);
  assert.deepEqual(acts(home), []);
  assert.match(ev(`${under(home)}.textContent`), /New routers went in today/);
  assert.deepEqual(errors, []);
});

test('Routers on a phone: one POP per row, with the same numbers and buttons', (t) => {
  const { ev, errors } = big(t, BIG, 'routers');
  ev("window.innerWidth=360;UI._dh=null;renderDash()");
  assert.ok(ev("!document.querySelector('#routersSec table')&&document.querySelectorAll('#routersSec .row.rrow').length===10"));
  const c = pops(ev)[0], row = () => ev(`document.querySelector('#routersSec .rrow[data-args*="${c}"]').textContent`);
  for (const s of ['Load', 'Ports', 'Flowspec']) assert.ok(row().includes(s), s);
  // The full numbers and the buttons unfold under the card.
  ev(`ACT.dashRow({k:'r:${c}'})`);
  const more = ev("document.querySelector('#routersSec .rmore').textContent");
  for (const s of ['Forwarding load', 'Router ports', 'Flowspec rules']) assert.ok(more.includes(s), s);
  assert.deepEqual(json(ev, "[...document.querySelectorAll('#routersSec .ibar [data-act=\"infraSort\"]')].map(b=>JSON.parse(b.dataset.args).k)"), ['name', 'type', 'n', 'cap', 'use', 'ports', 'fs'], 'no table header on a phone: the sorts are buttons');
  assert.ok(ev(`!!document.querySelector('#routersSec .rmore [data-act="dashPop"]')`));
  assert.deepEqual(errors, []);
});

test('bad arguments change nothing', (t) => {
  const { ev, errors } = big(t);
  const before = ev('JSON.stringify([UI.infraSort||null,UI.infraF??null,UI.infraHot||null])');
  ev("ACT.infraSort({w:'nope',k:'use'});ACT.infraSort({w:'links',k:'cost'});ACT.listMore({k:'bogus'});ACT.infraF({v:'dark'});ACT.infraF({v:null})");
  ev("ACT.infraHot({w:'routers',v:'down'});ACT.infraHot({w:'links',v:'lava'});ACT.infraHot({w:'x',v:'hot'})");
  assert.equal(ev('JSON.stringify([UI.infraSort||null,UI.infraF??null,UI.infraHot||null])'), before);
  assert.deepEqual(errors, []);
});

for (const w of [360]) {
  test(`a ${w} px phone gets the same lists, filters and buttons`, (t) => {
    const { ev, errors } = big(t, MIXED);
    ev(`window.innerWidth=${w};ACT.infraF({v:'own'})`);
    assert.equal(links(ev).length, 4);
    assert.ok(ev("document.querySelectorAll('#linksSec [data-act=\"infraSort\"]').length===4"));
    assert.ok(ev("!!document.querySelector('#linksSec .ihit [data-act=\"addCh\"]')"));
    assert.deepEqual(errors, []);
  });
}
})();

// ─── ddos-dashboard ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The NOC dashboard's DDoS tab: attacks under way with the NOC card's buttons, the game's totals, and every finished
// attack kept in the save (S.ddosLog). Attacks your network holds, and Auto-RTBH pulling the plug, go to the NOC log
// instead of popping up; an attack that hurts still pops up, and its button opens the tab.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// Frankfurt with 200 G of subscribers, one 100G Cogentle transit, a game server (the usual target) and a DIA customer.
function fra(ev) {
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=4;S.nextFail=1e9;S.nextEvent=1e9;ACT.launchBB({city:'fra'});S.pops.fra.bb.d=40;ACT.buyTransit({city:'fra',net:'cog',tier:1})");
  ev("S.pops.fra.rgen=RG.findIndex(r=>r.n==='Arrrhipster 7280R')");
  ev("S.biz.push({id:'g',type:'game',name:'Lag Lords',city:'fra',bw:10,rate:100,mood:80,since:0,reqs:[]},{id:'d',type:'dia',name:'Bystander',city:'fra',bw:5,rate:100,mood:80,since:0,reqs:[]});S.day=60;compute()");
}
const flood = (ev, o) => ev(`(()=>{const a=Object.assign({id:'a'+Math.random().toString(36).slice(2,7),city:'fra',tgt:'g',vec:'dns',gbps:200,start:S.day,until:S.day+1,bh:false},${lit(o || {})});if(!S.ev.ddos)S.ev.ddos=a;else S.ev.ddosMore.push(a);compute();return a.id})()`);
const spy = (ev) => ev("window.__t=[];{const t=toast;toast=(m,k,x,o)=>{__t.push({m,k,x:x||[]});return t(m,k,x,o)};}");
const log = (ev) => JSON.parse(ev('JSON.stringify(S.ddosLog)'));
// Text the player sees in the dashboard, checked for placeholders, undefined, NaN and raw labels.
function leaks(ev) {
  const txt = ev("document.getElementById('dashCard').textContent"), out = [];
  for (const m of txt.match(/[^\n]{0,30}(\{[a-z]\w*\}|undefined|NaN)[^\n]{0,30}/g) || []) out.push(m);
  for (const m of txt.match(/[a-z0-9_]+(\.[a-z0-9_]+)+/g) || []) if (ev(`!!EN[${lit(m)}]`)) out.push('raw label: ' + m);
  return out;
}

test('each finished attack goes into the history once, with how it ended', () => {
  const { ev, errors } = load();
  fra(ev);
  assert.deepEqual(log(ev), [], 'a new game starts with an empty history');
  // One a day: soaked up, then one that fills the port and hurts everyone, then one blackholed by hand.
  flood(ev, { gbps: 2, until: 61 }); ev('dayTick()');
  flood(ev, { gbps: 200, tgt: 'd', vec: 'ntp', start: 61, until: 62 }); ev('dayTick()');
  const sac = flood(ev, { gbps: 300, vec: 'memcached', start: 62, until: 63 });
  ev(`ACT.rtbh({id:'${sac}'})`);
  ev('dayTick()');
  assert.equal(ev('ddosAll(S,false).length'), 0, 'all three are over');
  const L = log(ev);
  assert.equal(L.length, 3, 'one entry each');
  const by = Object.fromEntries(L.map((e) => [e.g, e]));
  assert.equal(by[2].o, 'h'); assert.ok(by[2].w >= 0.97); assert.equal(by[2].t, 'game'); assert.equal(by[2].n, 'Lag Lords');
  assert.equal(by[200].o, 'l'); assert.ok(by[200].x >= 0.01, 'it cost everyone else'); assert.equal(by[200].v, 'ntp'); assert.equal(by[200].t, 'dia');
  assert.equal(by[300].o, 's'); assert.equal(by[300].bh, 1, 'blackholed by hand');
  assert.deepEqual(L.map((e) => [e.s, e.d, e.c]), [[62, 63, 'fra'], [61, 62, 'fra'], [60, 61, 'fra']], 'newest first');
  // The totals the tab shows agree with the list.
  assert.deepEqual([ev('S.stats.ddosHeld'), ev('S.stats.ddosSac'), ev('S.stats.ddosLost'), ev('S.stats.ddosMax')], [1, 1, 1, 300]);
  // Days later, nothing is counted again; an attack started by the game (with its incident) is counted once too.
  ev('dayTick();dayTick()');
  assert.equal(log(ev).length, 3);
  const d0 = ev('S.day');
  ev("const a=ddosAttack(false);a.until=S.inc.at(-1).until=S.day+1;dayTick();dayTick();dayTick()");
  assert.equal(log(ev).length, 4, 'the game\'s own attack, once');
  assert.ok(log(ev)[0].d > d0, 'newest first');
  // Only small plain fields.
  for (const e of log(ev)) for (const v of Object.values(e)) assert.ok(['number', 'string'].includes(typeof v));
  assert.deepEqual(errors, []);
});

test('the history is capped, kept in the save, and a tampered one is repaired', () => {
  const { ev, errors } = load();
  fra(ev);
  ev("for(let i=0;i<130;i++){S.day=60+i;ddosDone({id:'x'+i,city:'fra',tgt:'bb:fra',vec:'syn',gbps:i+1,start:S.day,until:S.day,bh:false});}");
  const L = log(ev);
  assert.equal(L.length, ev('DDOS_LOG'));
  assert.equal(L[0].g, 130, 'newest first'); assert.equal(L.at(-1).g, 31, 'the oldest drop off');
  assert.equal(L[0].t, '', 'broadband subscribers have no customer type');
  // Through a real save and load.
  const back = JSON.parse(ev("(()=>{const q=parseSave(JSON.stringify(packSave(S)));S=migrate(q.s);return JSON.stringify(S.ddosLog)})()"));
  assert.deepEqual(back, L);
  // An old save without the field loads with an empty history.
  assert.equal(ev("(()=>{const s=JSON.parse(JSON.stringify(S));delete s.ddosLog;return migrate(s).ddosLog.length})()"), 0);
  // A tampered one: junk dropped, numbers clamped, unknown types and stray fields gone, at most DDOS_LOG kept.
  const fixed = JSON.parse(ev(`(()=>{const s=JSON.parse(JSON.stringify(S));s.ddosLog=[null,'x',42,{d:5,v:'nope',c:'fra',o:'h'},{d:5,v:'syn',c:'atlantis',o:'h'},{d:5,v:'syn',c:'fra',o:'won'},
    {d:'1e400',s:-5,g:'9e99',v:'syn',c:'fra',t:'nope',n:'<b>x</b>',o:'l',w:7,x:-3,bh:9,sc:'yes',hk:0,evil:{a:1}},
    {d:70,s:68,g:12,v:'dns',c:'fra',t:'game',n:${lit('A'.repeat(500))},o:'s',w:0.5,x:0.2,bh:2,sc:1,hk:1}].concat(Array.from({length:150},(_,i)=>({d:i,s:i,g:1,v:'syn',c:'fra',t:'',n:'',o:'h',w:1,x:0,bh:0,sc:0,hk:0})));
    return JSON.stringify(migrate(s).ddosLog)})()`));
  assert.equal(fixed.length, ev('DDOS_LOG'));
  assert.deepEqual(fixed[0], { d: 0, s: 0, g: 1e6, v: 'syn', c: 'fra', t: '', n: '', o: 'l', w: 1, x: 0, bh: 2, sc: 1, hk: 0 });
  assert.equal(fixed[1].n.length, 60); assert.equal(fixed[1].t, 'game'); assert.equal(fixed[1].bh, 2);
  // Routing never reads it, so a new entry does not route the network again.
  assert.equal(ev("RK_SKIP.has('ddosLog')"), true);
  assert.deepEqual(errors, []);
});

test('the tab shows attacks under way with their buttons, the totals and the history, on a phone and a wide screen, in every language', () => {
  for (const lang of ['en', 'de']) {
    const { ev, errors } = load(lang === 'en' ? {} : { lang });
    fra(ev);
    ev("for(let i=0;i<30;i++){S.day=40+i;ddosDone({id:'x'+i,city:'fra',tgt:i%2?'g':'bb:fra',vec:i%3?'syn':'dns',gbps:i*7+1,start:S.day,until:S.day,bh:false,sac:i%5===0?1:0,au:i%10===0?1:0,scr:i%4===0?1:0,hk:i===7?1:0,worst:i%3?0.5:1,colMax:i%6===1?0.2:0});}S.day=80;S.stats.hackback=2;S.stats.hackWin=1;");
    const live = flood(ev, { gbps: 200 });
    for (const w of [390, 1280]) {
      ev(`window.innerWidth=${w};$('dash').hidden=true;ACT.ddosOpen()`);
      assert.equal(ev("$('dash').hidden"), false, 'the dashboard opens');
      assert.equal(ev('UI.dtab'), 'ddos');
      const has = (sel) => ev(`!!document.querySelector(${lit('#dashCard ' + sel)})`);
      assert.ok(has('.dtabs [data-args*="ddos"] .cnt.red'), 'the tab shows the attack count');
      assert.ok(has(`[data-act="rtbh"][data-args*="${live}"]`), `${lang} ${w}: RTBH button for the live attack`);
      assert.ok(has('[data-act="hackback"]') && has('[data-act="dashPop"]'), 'hack back and the POP');
      assert.ok(has('[data-act="routingOpen"]'), 'the settings');
      assert.equal(ev("document.querySelectorAll('#dashCard .ddtiles .tile').length"), 5);
      // 20 of the 30 on the first page, the rest a tap away.
      if (w < 760) { assert.equal(ev("document.querySelectorAll('#dashCard #ddosSec .ddrow').length"), 20); assert.ok(!has('.ddtbl')); }
      else { assert.equal(ev("document.querySelectorAll('#dashCard .ddtbl tbody tr').length"), 20); assert.ok(!has('.ddrow')); }
      assert.ok(has('[data-act="listMore"][data-args*="ddos"]'));
      assert.deepEqual(leaks(ev), [], `${lang} ${w}`);
    }
    // Filtered by outcome; the same chip again shows all.
    ev("ACT.ddosF({v:'s'})");
    assert.equal(ev("document.querySelectorAll('#dashCard .ddtbl tbody tr').length"), ev("S.ddosLog.filter(e=>e.o==='s').length"));
    assert.ok(ev("S.ddosLog.filter(e=>e.o==='s').length") > 1);
    ev("ACT.ddosF({v:'s'})");
    assert.equal(ev('UI.ddF'), '');
    ev('ACT.listMore({k:"ddos"})');
    assert.equal(ev("document.querySelectorAll('#dashCard .ddtbl tbody tr').length"), 30);
    assert.deepEqual(errors, [], lang);
  }
});

test('empty states: no attack yet, none under way, and an older game whose attacks are only in the totals', () => {
  const { ev, errors } = load();
  fra(ev);
  ev("$('dash').hidden=false;UI.dtab='ddos';UI._dh=null;renderDash()");
  const txt = () => ev("document.getElementById('dashCard').textContent");
  assert.match(txt(), /No attack under way/);
  assert.match(txt(), /No attack yet/);
  assert.ok(ev("!!document.querySelector('#dashCard [data-act=\"routingOpen\"]')"));
  assert.equal(ev("!!document.querySelector('#dashCard .dtabs [data-args*=\"ddos\"] .cnt')"), false, 'no count on the tab');
  ev("S.stats.ddosHeld=3;UI._dh=null;renderDash()");
  assert.match(txt(), /only in the totals/);
  assert.deepEqual(errors, []);
});

test('a held attack and Auto-RTBH go to the NOC log; an attack that hurts still pops up, and its button opens the tab', () => {
  const { ev, errors } = load();
  fra(ev);
  spy(ev);
  flood(ev, { gbps: 2, fresh: 1 });
  ev('ddosNews()');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(__t)')), [], 'nothing pops up for an attack nobody notices');
  assert.match(ev('S.log[0].t'), /attack is hitting Lag Lords/);
  assert.equal(ev('S.log[0].k'), 'good');
  // Auto-RTBH pulls the plug on a flood that fills the port: logged, not popped, and shown on the attack's card.
  ev("ddosDrop(S.ev.ddos);S.ddosAuto.rtbh=true;__t=[]");
  const id = flood(ev, { gbps: 200, fresh: 1 });
  ev('ddosNews()');
  assert.equal(ev(`ddosFind('${id}').bh`), true);
  assert.equal(ev(`ddosFind('${id}').au`), 1);
  // The attack itself still pops up once (its target is dark), but Auto-RTBH's own notice does not.
  assert.deepEqual(JSON.parse(ev('JSON.stringify(__t.map(t=>/Auto-RTBH/.test(t.m)))')), [false], 'Auto-RTBH does not pop up');
  assert.ok(ev("S.log.some(e=>/Auto-RTBH/.test(e.t)&&e.k==='bad')"));
  assert.match(ev(`ddosOne(ddosFind('${id}'),true)`), /Auto-RTBH blackholed the target/);
  ev('dayTick();dayTick()');
  assert.equal(log(ev)[0].bh, 2, 'remembered as Auto-RTBH');
  // A flood that hurts, with Auto-RTBH off: the toast, its alert, and a button to the DDoS tab.
  ev("S.ddosAuto.rtbh=false;__t=[];$('dash').hidden=true");
  flood(ev, { gbps: 200, fresh: 1 });
  ev('ddosNews()');
  // (The once-a-game lesson about full ports comes with it, as before.)
  const t = JSON.parse(ev('JSON.stringify(__t.filter(t=>t.k===\'bad\'))'));
  assert.equal(t.length, 1); assert.match(t[0].m, /attack is hitting/);
  assert.ok(ev("__t.some(t=>t.m===tr('ddos.learn_port'))"));
  assert.deepEqual(t[0].x.map((a) => a.act), ['ddosOpen']);
  ev('ACT.ddosOpen()');
  assert.equal(ev("$('dash').hidden"), false); assert.equal(ev('UI.dtab'), 'ddos');
  // The NOC tab's card links to the dashboard's tab.
  ev("UI.left='noc';UI.leftOpen=true;renderLeft()");
  assert.ok(ev("!!document.querySelector('#leftBody [data-act=\"ddosOpen\"]')"));
  assert.deepEqual(errors, []);
});
})();

// ─── pops-without-broadband ────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The NOC dashboard's Room to grow tab lists your own POPs that sell no broadband yet, above the cities with no POP:
// a big network opens POPs for transit and peering and forgets the homes.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function game(t, w = 1280) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});closeModal();window.innerWidth="+w+";UI.speed=0;S.nextFail=S.nextEvent=1e9;S.cash=1e9;ACT.launchBB({city:S.home});" +
    "for(const c of ['ams','lon','par','nyc'])ACT.buildPop({city:c});ACT.launchBB({city:'par'});compute();ACT.dash();ACT.dashTab({k:'pops'})");
  return h;
}
const json = (ev, code) => JSON.parse(ev(`JSON.stringify(${code})`));
const shown = (ev) => json(ev, "[...document.querySelectorAll('#bbSec [data-act=\"launchBB\"]')].map(b=>JSON.parse(b.dataset.args).city)");

test('lists exactly your POPs without broadband, most eyeballs first, above the cities without a POP', (t) => {
  const { ev, errors } = game(t);
  const c = shown(ev);
  assert.deepEqual([...c].sort(), ['ams', 'lon', 'nyc']);
  const eye = json(ev, `${JSON.stringify(c)}.map(eyeP)`);
  assert.deepEqual(eye, [...eye].sort((a, b) => b - a));
  assert.match(ev("$('bbSec').textContent"), /Your POPs without broadband \(3\)/);
  assert.ok(ev("$('bbSec').compareDocumentPosition($('popsSec'))&Node.DOCUMENT_POSITION_FOLLOWING"), 'it comes first');
  assert.match(ev("document.querySelector('#dashCard .dtabs .on').textContent"), /Room to grow/);
  const row = ev("[...document.querySelectorAll('#bbSec .row')].find(r=>r.textContent.includes(CITY.lon.name)).textContent");
  assert.ok(row.includes(ev("fmt$(bbCost('lon'))")) && row.includes(ev("fmtG(eyeP('lon'))")), 'the row says what it costs and how big it gets');
  assert.deepEqual(errors, []);
});

test('Launch starts broadband there and takes the POP off the list; none left hides the list', (t) => {
  const { ev, errors } = game(t);
  const cash = ev('S.cash');
  ev("document.querySelector('#bbSec [data-act=\"launchBB\"][data-args*=\"lon\"]').click()");
  assert.ok(ev('!!S.pops.lon.bb'));
  assert.equal(cash - ev('S.cash'), ev("bbCost('lon')"));
  assert.deepEqual([...shown(ev)].sort(), ['ams', 'nyc']);
  ev("ACT.launchBB({city:'ams'});ACT.launchBB({city:'nyc'})");
  assert.equal(ev("!!$('bbSec')"), false);
  assert.ok(ev("!!$('popsSec')"), 'the cities without a POP are still there');
  assert.deepEqual(errors, []);
});

test('Launch is off without the cash, Open goes to the POP, and it pages on a phone', (t) => {
  const { ev, errors } = game(t, 360);
  ev("S.cash=0;UI._dh=null;renderDash()");
  assert.equal(ev("document.querySelector('#bbSec [data-act=\"launchBB\"]').disabled"), true);
  ev("document.querySelector('#bbSec [data-act=\"dashPop\"]').click()");
  assert.equal(ev("$('dash').hidden"), true);
  assert.ok(ev("UI.sel&&UI.sel.type==='city'&&!S.pops[UI.sel.id].bb"));
  ev("S.cash=1e12;for(const C of CITIES)if(cityOn(C.id)&&!S.pops[C.id]&&!C.cn)S.pops[C.id]={day:0,routers:1};ACT.dash();ACT.dashTab({k:'pops'})");
  const n = ev("Object.keys(S.pops).filter(c=>!S.pops[c].bb).length");
  assert.ok(n > 40);
  assert.equal(shown(ev).length, 20, 'a phone-sized first page');
  ev("ACT.listMore({k:'bb'})");
  assert.equal(shown(ev).length, 60);
  assert.deepEqual(errors, []);
});

test('a Hyperscaler sells no broadband, so no list', (t) => {
  const { ev, errors } = game(t);
  ev("S.charter='hyper';UI._dh=null");
  assert.ok(ev('hyper()'));
  assert.equal(ev('bbSection()'), '');
  assert.deepEqual(errors, []);
});

test('Utilities: in the NOC tab, the menu and Find, no longer inside the intern\'s orders, and with no peering in it', (t) => {
  for (const w of [1280, 360]) {
    const { ev, dom, errors } = game(t, w);
    const d = dom.window.document;
    ev("ACT.dashClose&&ACT.dashClose();ACT.leftTab({t:'noc'});renderLeft()");
    const b = d.querySelector('#leftBody [data-act="utilities"]');
    assert.ok(b, `${w}px: a Utilities button in the NOC tab`);
    b.click();
    assert.match(d.getElementById('modalCard').textContent, /Utilities/);
    assert.equal(d.querySelector('#modalCard [data-act="pniAllOpen"]'), null, 'peering is in the peering manager now');
    assert.equal(d.querySelector('#modalCard [data-act="utilityPeers"]'), null);
    ev('closeModal();ACT.menu()');
    assert.ok(d.querySelector('#modalCard .mtile[data-act="utilities"]'), 'a menu tile');
    ev("closeModal();ACT.opsHire({id:'kevin'});opsModal()");
    assert.equal(d.querySelector('#modalCard [data-act="utilities"]'), null, 'not in the standing orders');
    ev('closeModal()');
    assert.ok(ev("FIND_GO.some(g=>g.act==='utilities')"), 'Find knows it');
    assert.deepEqual(errors, [], `${w}px`);
  }
});
})();
