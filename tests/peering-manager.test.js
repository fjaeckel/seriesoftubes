// The peering manager in Utilities (55-peering-manager.js): every network you peer with or could, the most traffic over
// transit first, what you have with each, where it would say yes, and the exchanges worth joining. With Multimode on,
// players are rows too, their deals a tap away.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { fedPage, joinGame, settle, until, advanceUntil, URL1, NOW, rec, key, asn, box } = require('./helpers/fed');

// Frankfurt with broadband and transit, a POP in Amsterdam with no exchange port yet.
function game(t, w = 1280) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});closeModal();UI.speed=0;S.nextFail=S.nextEvent=1e9;S.cash=1e9;ACT.launchBB({city:'fra'});" +
    `ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buildPop({city:'ams'});compute();window.innerWidth=${w}`);
  return h;
}
const json = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
const card = (dom) => dom.window.document.getElementById('modalCard');
const rowOf = (dom, name) => [...card(dom).querySelectorAll('.pmr')].find((r) => r.querySelector('.nm').textContent.startsWith(name));

test('the NOC tab opens it; it lists networks by traffic over transit, what each would do, and the bulk buttons', (t) => {
  const { ev, dom, errors } = game(t);
  ev("ACT.leftTab({t:'noc'})");
  dom.window.document.querySelector('#leftBody .btns [data-act="pmOpen"]').click();
  assert.match(card(dom).querySelector('h2').textContent, /Peering manager/);
  for (const a of ['utilityRouteServers', 'utilityPeers', 'pniAllOpen']) assert.ok(card(dom).querySelector(`[data-act="${a}"]`), a);
  const g = json(ev, 'pmRows().map(r=>r.g)');
  assert.deepEqual(g, [...g].sort((a, b) => b - a), 'most traffic over transit first');
  assert.ok(g[0] > 0);
  assert.ok(!json(ev, 'pmRows().map(r=>r.n.id)').some((id) => ev(`!!NET['${id}'].tail`)), 'no long tail you never meet');
  const top = json(ev, 'pmRows()[0].n.name');
  assert.match(rowOf(dom, top).textContent, /over transit/);
  assert.match(rowOf(dom, top).textContent, /Not at any exchange you are on/);
  // The bulk buttons come back here, not to Utilities.
  ev("S.ixp['ams~3']=0;compute();ACT.utilityPeers()");
  assert.match(card(dom).querySelector('h2').textContent, /Peering manager/);
  assert.match(card(dom).textContent, /Established \d+ new IX peering sessions/);
  assert.deepEqual(errors, []);
});

test('an exchange worth joining is offered, Join buys the port, and its members become one Request away', (t) => {
  const { ev, dom, errors } = game(t);
  ev('ACT.pmOpen({})');
  const l = json(ev, 'pmIxWorth(pmRows())');
  assert.ok(l.length > 0 && l.length <= 3);
  const q = l.find((x) => x.c === 'ams');
  assert.ok(q, 'an Amsterdam exchange, where you have a POP and no port');
  assert.ok(q.ids.length >= 2 && q.g > 0);
  assert.equal(ev(`PORT[${q.t}].g>=${q.g}||${q.t}===PORT.map((p,t)=>t).filter(t=>portShown(t)&&portOk('ams',t)).at(-1)`), true, 'the smallest port that carries it');
  assert.match(card(dom).textContent, /Exchanges worth joining/);
  card(dom).querySelector(`[data-act="pmJoin"][data-args*='"${q.x}"']`).click();
  assert.equal(ev(`S.ixp['${q.x}']`), q.t);
  assert.match(card(dom).textContent, /Joined /);
  assert.ok(!json(ev, 'pmIxWorth(pmRows())').some((x) => x.x === q.x), 'joined: no longer offered');
  // Its open members would say yes there now: Request asks them on every exchange where they would.
  const r = json(ev, `pmRows().find(r=>r.ready.includes('${q.x}'))`);
  assert.ok(r, 'someone would say yes');
  ev("ACT.pmFilter({f:'ready'})");
  assert.ok(card(dom).querySelector(`[data-act="pmReq"][data-args*='"${r.n.id}"']`));
  card(dom).querySelector(`[data-act="pmReq"][data-args*='"${r.n.id}"']`).click();
  assert.equal(ev(`!!S.peers['${r.n.id}@${q.x}']`), true);
  assert.match(card(dom).textContent, new RegExp(`Requested \\d+ sessions? with ${r.n.name}`));
  ev('compute()');
  assert.equal(json(ev, `pmRows().find(r=>r.n.id==='${r.n.id}').up`), true, 'now peering');
  assert.deepEqual(errors, []);
});

test('filters count and page, bad ones are ignored, and it fits a phone', (t) => {
  const { ev, dom, errors } = game(t, 360);
  ev("S.ixp['ams~3']=0;compute();ACT.pmOpen({})");
  const n = (f) => json(ev, `pmRows().filter(r=>pmIn(r,'${f}')).length`);
  assert.equal(n('up') + n('ready') - json(ev, "pmRows().filter(r=>r.up&&r.ready.length).length") + n('no'), n('all'));
  const segs = [...card(dom).querySelectorAll('.pmf button')].map((b) => b.textContent);
  assert.deepEqual(segs, [`All ${n('all')}`, `Peering ${n('up')}`, `Would say yes ${n('ready')}`, `Not yet ${n('no')}`], 'no Players filter without Multimode');
  assert.equal(card(dom).querySelectorAll('.pmr').length, Math.min(25, n('all')));
  ev('ACT.pmMore()');
  assert.equal(card(dom).querySelectorAll('.pmr').length, Math.min(50, n('all')));
  ev("ACT.pmFilter({f:'nope'})");
  assert.equal(card(dom).querySelectorAll('.pmr').length, Math.min(50, n('all')), 'unchanged');
  ev("ACT.pmFilter({f:'fed'})");
  assert.equal(card(dom).querySelector('.pmf [aria-pressed="true"]').textContent.startsWith('All'), true, 'Players is All without Multimode');
  ev("ACT.pmReq({id:'nope'});ACT.pmJoin({x:'nope',tier:0})");
  assert.deepEqual(errors, []);
});

test('Find opens it', (t) => {
  const { ev, dom, errors } = game(t);
  assert.ok(ev("FIND_GO.some(g=>g.act==='pmOpen')"));
  ev('ACT.pmOpen()');
  assert.match(card(dom).textContent, /Peering manager/);
  assert.deepEqual(errors, []);
});

// Multimode: a player you reach over transit is a row, with a Peering deal button and the Players filter.
function ann(name, over = {}) {
  const k = key(name);
  return rec(name, 'announce', NOW - 60, { name: over.name || 'Ping Floyd', asn: asn(k.pub), box: box(name), home: 'DE', day: 400, founded: 20000, pops: ['fra', 'ams', 'lon'], ix: ['fra', 'ams'], cust: 30,
    mix: { content: 600, eyeball: 300, enterprise: 100 }, traffic: { in: 40000, out: 90000 }, policy: 'open', rates: {},
    auto: { peering: 'auto', transit: 'auto', pni: 'review', swap: 'review', consortium: 'review', port: 'auto' }, ...over });
}
test('with Multimode on, players are rows with their deals, and the Players filter and sheets lead here', async () => {
  const p = fedPage(), n = p.net.node(URL1);
  n.feed = [ann('alice')].map((r) => ({ rec: r, rcpt: [] }));
  assert.equal(await joinGame(p), null);
  p.ev('S.fed.joined-=100');
  p.ev("S.cash=1e8;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyIx({city:'fra',tier:1,signed:1});ACT.buildPop({city:'ams'})");
  assert.ok(await until(async () => (await settle(5), p.ev('fedStatus().state') === 'connected')), 'connected');
  assert.ok(await advanceUntil(p, () => p.ev('!!(S.fedn&&S.fedn.nets.length===1&&S.fedp&&S.fedp.mine.length)'), { step: 1000, max: 60000 }), 'players built');
  await p.ev('fedPlayRefresh()'); await settle(10); p.ev('compute()');
  const ka = key('alice').pub;
  const row = JSON.parse(p.ev(`JSON.stringify(pmRows().find(r=>r.n.fed==='${ka}'))`));
  assert.ok(row, 'Alice is a row');
  assert.equal(row.up, false);
  assert.ok(row.g > 0, 'reached over transit');
  p.ev("ACT.pmOpen({f:'fed'})");
  const c = p.dom.window.document.getElementById('modalCard');
  assert.ok([...c.querySelectorAll('.pmf button')].some((b) => /^Players 1$/.test(b.textContent) && b.getAttribute('aria-pressed') === 'true'));
  assert.equal(c.querySelectorAll('.pmr').length, 1, 'only players');
  assert.match(c.querySelector('.pmr').textContent, /Ping Floyd/);
  assert.ok(c.querySelector(`.pmr [data-act="fpNet"][data-args*="${ka.slice(0, 10)}"]`), 'a tap to her deals');
  assert.equal(c.querySelector('.pmr [data-act="pmReq"]'), null, 'players are asked through their sheet');
  assert.doesNotMatch(c.textContent, /Exchanges worth joining/, 'the players view is about players');
  // The Multimode sheet and the players card lead here.
  p.ev("ACT.fuOpen({v:'home'})");
  assert.ok(c.querySelector('[data-act="pmOpen"]'));
  p.ev('closeModal()');
  assert.match(p.ev('fedPlayCard()'), /data-act="pmOpen"/);
  // Peering with her: the row says so.
  await p.ev(`ACT.fpReq({key:'${ka}',deal:'peering',via:'ix',at:'fra'})`);
  await settle(10); p.ev('compute()');
  assert.equal(p.ev(`pmRows().find(r=>r.n.fed==='${ka}').up`), true);
  p.ev("ACT.pmOpen({f:'up'})");
  assert.match(c.textContent, /Direct deal|Sessions at/);
  assert.deepEqual(p.errors, []);
});
