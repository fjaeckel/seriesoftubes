// Multiplayer federation: servers, gossip, trust, deals, waves and its screens. (part 1 of 5)
// One block per area, each in a function of its own so their names never clash.

// ─── federation-gossip ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Catalog gossip in the browser (§10.8): every path element a server id, a bounded list, a merge in one pass, the
// catalog read again only when it changed, and hide lists kept and applied only for the servers a save joined.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { fedPage, joinGame, settle, until, NOW, PL, URL1, key, rec } = require('./helpers/fed');

const ID = (i) => ('x' + i).padEnd(43, 'A'); // server-id shaped (43 base64url characters, the last one A)

test('gossip with a path element that is not a server id is not kept', async () => {
  const p = fedPage({ registry: null });
  const n = p.net.node(URL1);
  n.gossip = [{ genesis: PL.genesis, chain: PL.chain, server: PL.server, path: [PL.id, 'not a server id'], seen: NOW - 5 }];
  await joinGame(p);
  assert.ok(await until(async () => (await settle(5), p.ev('fedStatus().state') === 'connected')));
  await settle(50);
  assert.ok(!((await p.ev("fedGet('kv','gossip')")) || []).some((g) => g.id === PL.id));
  assert.deepEqual(p.errors, []);
});

test('the gossip kept is bounded, the freshest staying', async () => {
  const p = fedPage({ registry: null });
  const old = [];
  for (let i = 0; i < 1000; i++) old.push({ id: ID(i), server: { rid: 'r', t: 1, name: 's', nodes: [], operators: [] }, path: [ID(i)], seen: NOW - 1000 + i, impl: {} });
  await p.ev(`fedPut('kv','gossip',${JSON.stringify(old)})`);
  const n = p.net.node(URL1);
  n.gossip = [{ genesis: PL.genesis, chain: PL.chain, server: PL.server, path: [PL.id], seen: NOW - 5 }];
  await joinGame(p);
  assert.ok(await until(async () => (await settle(5), (await p.ev("fedGet('kv','gossip')")).some((g) => g.id === PL.id))));
  const kept = await p.ev("fedGet('kv','gossip')");
  const max = p.ev('FED_GOSSIP_MAX');
  assert.ok(max <= 500, 'a few hundred');
  assert.equal(kept.length, max);
  assert.ok(kept.every((g) => g.seen >= NOW - max), 'the stalest went first');
  assert.deepEqual(p.errors, []);
});

test('hide lists: kept only from the joined server, dropped when it leaves the catalog, names only from joined ones', async () => {
  const p = fedPage(), n = p.net.node(URL1);
  const other = ID(9);
  const reg = { asOf: NOW, at: NOW, servers: [
    { id: PL.id, rid: PL.id, t: NOW - 86400, name: 'P', nodes: [{ key: key('node1').pub, url: URL1 }], operators: [key('op1').pub], listed: NOW - 5184000, answered: NOW },
    { id: other, rid: other, t: NOW - 86400, name: 'O', nodes: [{ key: key('node9').pub, url: 'wss://other.example.net/fed' }], operators: [key('op9').pub], listed: NOW - 5184000, answered: NOW }] };
  const hide = (who, srv, names) => rec(who, 'hide', NOW - 50, { server: srv, hide: [], names, refuse: [] });
  // The joined server's node passes on another server's hide list too (advice): not kept.
  n.feed = [{ rec: hide('op1', PL.id, [key('alice').pub]), rcpt: [] }, { rec: hide('op9', other, [key('bob').pub]), rcpt: [] }];
  await p.ev(`fedPut('kv','registry',${JSON.stringify(reg)})`);
  await joinGame(p);
  assert.ok(await until(async () => (await settle(5), !!(await p.ev(`fedGet('kv','hide:'+${JSON.stringify(PL.id)})`)))));
  await settle(20);
  assert.equal(await p.ev(`fedGet('kv','hide:'+${JSON.stringify(other)})`), null, 'another server\'s list is not kept');
  // One kept anyway (from before): its names are not applied for this player.
  await p.ev(`(async()=>{const r=${lit(hide('op9', other, [key('bob').pub]))};await fedHidePut(${lit(other)},{rec:r,id:await fedId(r)});})()`);
  await p.ev("(async()=>{UI.fu={v:'glass'};await fuLoadRun();})()");
  const names = JSON.parse(p.ev('JSON.stringify([...FU.hideNames])'));
  assert.ok(names.includes(key('alice').pub), 'the joined server\'s list hides names');
  assert.ok(!names.includes(key('bob').pub), 'a server not joined hides no names');
  // The other server leaves the catalog: its list goes.
  await p.ev(`fedPut('kv','registry',${JSON.stringify({ ...reg, servers: [reg.servers[0]] })})`);
  await p.ev('fedServers()');
  assert.equal(await p.ev(`fedGet('kv','hide:'+${JSON.stringify(other)})`), null, 'dropped with its server');
  assert.ok(await p.ev(`fedGet('kv','hide:'+${JSON.stringify(PL.id)})`), 'the joined server\'s stays');
  assert.deepEqual(p.errors, []);
});
})();

// ─── federation-leaderboards ───────────────────────────────────────────────────────────────────────────────────────
(() => {
// The leaderboards sheet as a phone shows it (95-modals/48-fed-boards.js) and the HUD's rank chip (48-fed-rank.js):
// compact controls that never scroll sideways, rows that fit 360 px, the own row in place or kept at the bottom, a
// note for every board, and the 🏆 chip only for a save that joined. Fake relay nodes on a virtual clock.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fedPage, joinGame, settle, SERVERS_JSON, URL1, key } = require('./helpers/fed');

const val = (p, x) => JSON.parse(p.ev(`JSON.stringify(${x})`));
// Lets the core's timers and the sheet's async loads run until the sheet stops changing.
async function run(p, ms = 1500) {
  for (let t = 0; t < ms; t += 500) { p.net.advance(500); await settle(); await new Promise((r) => setTimeout(r, 5)); }
  let last = null, same = 0;
  for (let i = 0; i < 400 && same < 4; i++) {
    const busy = p.ev('!!(typeof FU!=="undefined"&&(FU.loading||FU.loadNext||FU.busy||FUR.busy||FU.bBusy))');
    await settle(20); await new Promise((r) => setTimeout(r, 5));
    const html = p.ev("($('modalCard')||{}).innerHTML||''") + p.ev("$('hud').innerHTML");
    same = !busy && html === last ? same + 1 : 0; last = html;
  }
}
// A joined game whose server ranks 30 networks; the own network is 25th on the default board, 40th elsewhere.
async function joined(o = {}) {
  const p = fedPage({ registry: SERVERS_JSON, ...o });
  const n = p.net.node(URL1);
  // The answer is set up before joining: the rank chip asks as soon as the game connects. me is read when asked.
  let me = null;
  n.ranks = (f) => {
    me = me || p.ev('S.fed&&S.fed.key&&S.fed.key.pub');
    const rows = [];
    for (let i = 0; i < 30; i++) rows.push({ rank: i + 1, key: i === 24 && f.board === 'traffic' ? me : key('n' + i).pub, value: 50000 - i * 1000, asn: 4200000100 + i, ai: i % 5 === 1, ...(i === 2 ? { name: 'Extraordinarily Long Network Name Corp' } : { name: 'Net ' + i }), home: 'DE' });
    const top = (o.n || 30);
    return { slot: 0, n: 60, rows: rows.slice(0, top), me: f.board === 'traffic' ? { rank: 25, value: 26000 } : { rank: 40, value: 10 } };
  };
  assert.equal(await joinGame(p), null);
  me = p.ev('S.fed.key.pub');
  await run(p);
  return { p, n, me };
}
const phone = (p, w = 360, h = 740) => p.ev(`window.innerWidth=${w};window.innerHeight=${h};renderTabbar()`);

test('the HUD rank chip: only for a joined save, shows the rank, opens the boards; the menu has a tile', async () => {
  // Never joined: no chip, no tile.
  const q = fedPage({ registry: SERVERS_JSON });
  q.ev('ACT.start({})');
  await settle(40);
  q.ev('fuDot()');
  assert.equal(q.ev("$('hFu').hidden"), true);
  q.ev('ACT.menu({})');
  assert.equal(q.ev(`!!document.querySelector('#modalCard [data-act="fuBoards"]')`), false);
  assert.deepEqual(q.errors, []);
  // Joined: the chip shows the own rank on the default board, from the server's answer.
  const { p, n } = await joined();
  assert.equal(p.ev("$('hFu').hidden"), false);
  assert.equal(p.ev("$('hFuVal').textContent"), '#25');
  assert.equal(p.ev("$('hFu').getAttribute('aria-label')"), 'Leaderboards: you are #25');
  assert.ok(n.asks.some((f) => f.m === 'rank' && f.board === 'traffic'));
  assert.deepEqual(val(p, 'fuMyRank()'), { rank: 25, value: 26000 });
  // Every 30 s while visible and connected, and not sooner.
  const asks = () => n.asks.filter((f) => f.m === 'rank').length, a0 = asks();
  p.ev('fuMyRankLoad()');
  await run(p, 500);
  assert.equal(asks(), a0, 'not again within 30 s');
  await run(p, 31000);
  assert.equal(asks(), a0 + 1, 'once after 30 s');
  await run(p, 30000);
  assert.equal(asks(), a0 + 2, 'and again 30 s later');
  // Hidden: paused; shown again: at once.
  p.ev("Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true})");p.net.vis = false;
  await run(p, 31000);
  assert.equal(asks(), a0 + 2, 'nothing while the page is hidden');
  p.net.vis = true;p.ev("Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'))");
  await run(p, 500);
  assert.equal(asks(), a0 + 3, 'at once when shown again');
  // The chip opens the boards; the menu has a Leaderboards tile next to Multimode.
  p.ev("$('hFu').click()");
  await run(p, 500);
  assert.equal(p.ev("$('modalCard').querySelector('.fedui').dataset.fu"), 'boards');
  p.ev('ACT.menu({})');
  assert.equal(p.ev(`!!document.querySelector('#modalCard .mtile[data-act="fuBoards"]')`), true);
  // The Multimode sheet leads with the leaderboards.
  p.ev("ACT.fuOpen({v:'home'})");
  await run(p, 500);
  const first = p.ev(`(()=>{const c=$('modalCard').querySelector('.fedui');return [...c.querySelectorAll('[data-act]')].filter(b=>!b.classList.contains('x')).map(b=>b.dataset.args||'')[0];})()`);
  assert.match(first, /boards/);
  assert.match(p.ev("document.querySelector('#modalCard .fu-lb').textContent"), /Leaderboards.*#25/s);
  assert.deepEqual(p.errors, []);
});

})();

// ─── federation-mentor ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Newcomers and their mentors (docs/plans/federation.md, "Newcomers"; FEDERATION-PROTOCOL §10.10): a network in its
// first 30 days buys from established ones at the newcomer price, both games agreeing on it; an established network
// dealing with a newcomer earns a one-off bonus in its own game when the newcomer grows, under anti-farming rules (heard
// on 3 UTC days, at most 5 newcomers in 14 days, once per milestone). Fake nodes, a virtual clock.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { fedPage, joinGame, settle, until, URL1, NOW, rec, rid, key, asn, box, sealRec, openRec } = require('./helpers/fed');

const DAY = 86400, TODAY = Math.floor(NOW / DAY);
const json = (p, x) => JSON.parse(p.ev(`JSON.stringify(${x})`));
const AUTO = { peering: 'auto', transit: 'auto', pni: 'review', swap: 'review', consortium: 'review', port: 'auto', wave: 'review' };
function ann(name, over = {}, t = NOW - 60) {
  const k = key(name);
  return rec(name, 'announce', t, { name: over.name || 'Ping Floyd', asn: asn(k.pub), box: box(name), home: 'DE', day: 400, founded: 20000, pops: ['fra', 'ams', 'lon'], ix: ['fra', 'ams'], cust: 30,
    mix: { content: 600, eyeball: 300, enterprise: 100 }, traffic: { in: 40000, out: 90000 }, policy: 'open', rates: {}, auto: AUTO, ...over });
}
const TRANSIT = { transit: { perGbps: 900, commit: [{ mbps: 10000, off: 100 }], term: 90 } };
async function game(feed, setup = '') {
  const p = fedPage(), n = p.net.node(URL1);
  n.feed = feed.map((r) => ({ rec: r, rcpt: [] }));
  assert.equal(await joinGame(p), null);
  p.ev("S.cash=1e8;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buildPop({city:'ams'});" + setup);
  assert.ok(await until(async () => (await settle(5), p.ev('fedStatus().state') === 'connected')), 'connected');
  const nets = feed.filter((r) => r.kind === 'announce').length;
  const ready = `!!(S.fedn&&S.fedn.nets.length===${nets}&&S.fedp&&S.fedp.mine.length&&S.fedp.leakD)`;
  for (let i = 0; i < 60 && !p.ev(ready); i++) { p.net.advance(1000); await until(async () => (await settle(5), p.ev(ready)), 300); }
  assert.ok(p.ev(ready), 'players built, terms announced');
  await p.ev('fedPlayRefresh()');
  await settle(10);
  return { p, n };
}
async function resync(p, n, recs) {
  n.feed = recs.map((r) => ({ rec: r, rcpt: [] }));
  for (const ws of n.socks) ws.drop();
  await settle(10);
  p.net.advance(5000);
  await settle(20);
}

test('a newcomer buys transit at the newcomer price; the seller\'s rule and the opened offer agree on it', async () => {
  const { p, n } = await game([ann('alice', { rates: TRANSIT })]);
  const k = key('alice').pub;
  assert.equal(p.ev('fedIsNew(S.fed.joined,fedNow())'), true, 'a save that joined today is a newcomer');
  const x = json(p, `fedOffer('${k}','transit',{at:'fra',mbps:10000})`);
  // Card: div(900 * 900, 1000) = 810; newcomer: div(810 * 750, 1000) = 607.
  assert.deepEqual(x.terms, { mbps: 10000, perGbps: 607, term: 90, at: ['fra'], founded: p.ev('S.fed.joined') });
  assert.equal(await p.ev(`fedRequest('${k}','transit',{at:'fra',mbps:10000})`), null);
  const d = json(p, "S.fed.deals.find(x=>x.deal==='transit')");
  assert.equal(d.st, 'run');
  assert.equal(d.terms.perGbps, 607);
  // What Alice's game opens is the same offer, and her copy of the rule (§10.10) takes it at that price.
  const me = p.ev('S.fed.key.pub'), myBox = await p.ev('fedBoxPub(S.fed.key.priv)');
  assert.ok(await until(async () => (await settle(5), n.puts.some((r) => r.kind === 'offer' && (openRec('alice', r, me, myBox) || {}).deal === 'transit'))));
  const sent = n.puts.find((r) => r.kind === 'offer' && (openRec('alice', r, me, myBox) || {}).deal === 'transit'), o = openRec('alice', sent, me, myBox);
  assert.deepEqual(o.terms, d.terms);
  const a = ann('alice', { rates: TRANSIT });
  const res = json(p, `fedDeal([{id:'${rid(a)}',kind:'announce',key:'${k}',t:${a.t},body:${JSON.stringify(a.body)}}],{id:'x',key:'${me}',t:${sent.t},body:${JSON.stringify({ ...o, to: k, basis: rid(a) })}},null,null)`);
  assert.equal(res.ok, true, JSON.stringify(res));
  // The deal row says so; an established buyer would pay 810.
  p.ev("ACT.dash()");
  p.ev('S.fed.joined-=100');
  assert.equal(json(p, `fedOffer('${k}','transit',{at:'fra',mbps:10000}).terms`).perGbps, 810);
  assert.deepEqual(p.errors, []);
});

test('the seller\'s game takes a newcomer\'s offer at the newcomer price and refuses a wrong one or a wrong join day', async () => {
  const bobDay = TODAY - 3;
  const { p, n } = await game([ann('bob', { founded: bobDay, name: 'Hop Dog' })], 'S.fed.joined-=100;');
  p.ev("fedTermsApply({pol:'open',rates:{transit:{perGbps:900,commit:[{mbps:10000,off:100}],term:90}},auto:{transit:'auto'}})");
  assert.ok(await until(async () => (await settle(5), p.ev('!!(S.fedp.mine[0]&&S.fedp.mine[0].body.rates.transit)'))), 'terms announced');
  const mine = json(p, 'S.fedp.mine[0]'), me = p.ev('S.fed.key.pub'), card = mine.body.rates.transit.perGbps;
  const price = Math.floor(Math.floor(card * 900 / 1000) * 750 / 1000);
  const offer = (t, terms) => sealRec('bob', 'offer', p.net.now() + t, { to: me, deal: 'transit', basis: mine.id, terms: { mbps: 10000, term: 90, at: ['fra'], ...terms } }, me, mine.body.box);
  const good = offer(0, { perGbps: price, founded: bobDay }), full = offer(1, { perGbps: Math.floor(card * 900 / 1000), founded: bobDay }), lie = offer(2, { perGbps: price, founded: bobDay + 1 });
  await resync(p, n, [ann('bob', { founded: bobDay, name: 'Hop Dog' }), good, full, lie]);
  assert.ok(await until(async () => (await settle(5), p.ev('S.fed.deals.length') === 1)), 'one deal');
  const d = json(p, 'S.fed.deals[0]');
  assert.equal(d.id, rid(good));
  assert.equal(d.role, 'sell');
  assert.equal(d.terms.perGbps, price, 'both games run it at the same price');
  // The other two are declined: the full price with a newcomer claim breaks the rule; a join day other than Bob's
  // announce says breaks the seller's conditions.
  assert.ok(await until(async () => (await settle(5), n.puts.filter((r) => r.kind === 'decline').length === 2)));
  const why = n.puts.filter((r) => r.kind === 'decline').map((r) => openRec('bob', r, me, mine.body.box)).map((x) => x && x.reason).sort();
  assert.deepEqual(why, ['conditions', 'conditions']);
  assert.deepEqual(p.errors, []);
});

// The mentor dividend on its own: deals and nets answers set by hand, the hourly look called with a chosen clock.
async function mentor() {
  const p = fedPage();
  p.net.node(URL1);
  assert.equal(await joinGame(p), null);
  p.ev(`S.fed.joined=${TODAY - 100};fedP(S);R.revMo=100000;`);
  return p;
}
const NK = (i) => key('new' + i).pub;
// A running deal with newcomer i, started at `start`; its announce says it joined on `founded`.
const deal = (i, start) => ({ id: 'd' + i, deal: 'peering', key: NK(i), name: 'Newbie ' + i, asn: 1, start, end: null, terms: { at: ['fra'], via: 'ix' }, role: 'peer', st: 'run', on: true, rep: 0, why: '', ai: false });
function tick(p, now, stats, founded) {
  return p.ev(`(()=>{const st=new Map(${lit(Object.entries(stats))}.map(([k,v])=>[k,{seen:true,...v}]));const f=${lit(founded)};
    return fedMentorTick(S,${now},st,k=>f[k]??null);})()`);
}

test('mentor dividend: milestones pay once each, only after 3 heard days, never what the newcomer had at the first look', async () => {
  const p = await mentor(), T0 = (TODAY - 2) * DAY + 3600, k = NK(1), F = { [k]: TODAY - 5 };
  p.ev(`S.fed.deals=[${JSON.stringify(deal(1, T0 - 600))}]`);
  const st = (o, day) => ({ [k]: { pops: 3, tier2: false, cust: 0, slot: day * DAY + 300, ...o } });
  // First look: it already has a customer; that never pays.
  tick(p, T0, st({ cust: 1 }, TODAY - 2), F);
  assert.deepEqual(json(p, 'S.fedp.ment.map(x=>[x.m,x.v])'), [['seen', 0], ['cust', 0]]);
  // 10 POPs, heard on two days only: nothing yet.
  const cash = p.ev('S.cash');
  tick(p, T0 + DAY, st({ pops: 10, cust: 1 }, TODAY - 1), F);
  assert.equal(p.ev('S.cash'), cash, 'heard on 2 days: no payout');
  // A third day: it pays, 25% of the monthly revenue (25000, within 10000 to 1e6).
  tick(p, T0 + 2 * DAY, st({ pops: 10, cust: 1 }, TODAY), F);
  assert.equal(p.ev('S.cash') - cash, 25000, 'heard on 3 days: paid');
  tick(p, T0 + 2 * DAY + 3600, st({ pops: 12, cust: 1 }, TODAY), F);
  assert.equal(p.ev('S.cash') - cash, 25000, 'once per milestone');
  // Tier 2 later pays its own bonus (50%: 50000).
  tick(p, T0 + 3 * DAY, st({ pops: 12, tier2: true, cust: 1 }, TODAY + 1), F);
  assert.equal(p.ev('S.cash') - cash, 75000);
  assert.deepEqual(json(p, 'fedMentorPaid(S).map(x=>[x.m,x.v])'), [['t2', 50000], ['pops', 25000]]);
  // The players card lists them.
  p.ev('ACT.dash()');
  assert.match(p.ev('fedPlayCard()'), /Mentor bonus: Newbie 1 became a Tier 2 \(\+\$50/);
  // Not a newcomer when the deal started, a deal not running, or past 60 days: nothing.
  for (const [d, f, now] of [[deal(2, T0), { [NK(2)]: TODAY - 40 }, T0], [{ ...deal(3, T0), on: false }, { [NK(3)]: TODAY - 5 }, T0], [deal(4, T0 - 61 * DAY), { [NK(4)]: TODAY - 65 }, T0]]) {
    p.ev(`S.fed.deals.push(${JSON.stringify(d)})`);
    assert.equal(p.ev(`fedMentees(S,${now},k=>(${JSON.stringify(f)})[k]??null).has('${d.key}')`), false, d.id);
  }
  // A mentor that is itself new earns nothing.
  p.ev(`S.fed.joined=${TODAY - 10}`);
  assert.equal(p.ev(`fedMentees(S,${T0},k=>(${JSON.stringify(F)})[k]??null).size`), 0);
  assert.deepEqual(p.errors, []);
});

test('mentor dividend: at most 5 newcomers in any 14 days; a 6th is not paid nor kept, and pays again once the window rolls', async () => {
  const p = await mentor(), T0 = TODAY * DAY, F = {};
  const deals = [];
  for (let i = 1; i <= 7; i++) { deals.push(deal(i, T0 - 600)); F[NK(i)] = TODAY - 2; }
  p.ev(`S.fed.deals=${JSON.stringify(deals)}`);
  const stats = (pops, day, keys) => Object.fromEntries(keys.map((k) => [k, { pops, tier2: false, cust: 0, slot: day * DAY }]));
  const all = deals.map((d) => d.key);
  // First looks, then three heard days with fewer than 10 POPs.
  for (let d = 0; d < 3; d++) tick(p, T0 + d * DAY, stats(4, TODAY + d, all), F);
  const cash = p.ev('S.cash');
  // Newcomers 1 to 6 reach 10 POPs on day 3: five are paid, the 6th is refused (and not kept).
  tick(p, T0 + 3 * DAY, stats(10, TODAY + 3, all.slice(0, 6)), F);
  assert.equal(p.ev('S.cash') - cash, 5 * 25000);
  assert.deepEqual(json(p, `S.fedp.ment.filter(x=>x.m==='pops').map(x=>[x.k===${JSON.stringify(all[5])},x.v,!!x.cap])`).filter((x) => x[0]), [[true, 0, true]]);
  // Newcomer 1 (already paid in the window) still pays its next milestone.
  tick(p, T0 + 4 * DAY, { ...stats(10, TODAY + 4, all.slice(0, 6)), [all[0]]: { pops: 10, tier2: true, cust: 0, slot: (TODAY + 4) * DAY } }, F);
  assert.equal(p.ev('S.cash') - cash, 5 * 25000 + 50000);
  // Newcomer 7 within the window: refused; the 6th's 10 POPs never come back.
  tick(p, T0 + 5 * DAY, stats(10, TODAY + 5, all.slice(5)), F);
  assert.equal(p.ev('S.cash') - cash, 5 * 25000 + 50000);
  // 14 days after the payouts the window has rolled: newcomer 6's Tier 2 and 7's customer pay.
  const later = T0 + 3 * DAY + 14 * DAY + 60;
  tick(p, later, { [all[5]]: { pops: 10, tier2: true, cust: 0, slot: (TODAY + 17) * DAY }, [all[6]]: { pops: 10, tier2: false, cust: 2, slot: (TODAY + 17) * DAY } }, F);
  assert.equal(p.ev('S.cash') - cash, 5 * 25000 + 50000 + 50000 + 50000);
  assert.deepEqual(p.errors, []);
});

test('mentor lists and newcomer terms survive a save; an old save gets them empty; broken entries are repaired', async () => {
  const p = await mentor();
  p.ev(`S.fedp.ment=[{k:'${NK(1)}',n:'Newbie 1',m:'pops',v:25000,t:${NOW}},{k:'nope',n:'x',m:'pops',v:1,t:1},{k:'${NK(2)}',n:'<b>',m:'t9',v:1,t:1},{k:'${NK(3)}',n:'Newbie 3',m:'cust',v:0,t:${NOW},cap:true}];
    S.fedp.heard=[{k:'${NK(1)}',d:[3,1,1,2,9]},{k:'bad',d:[1]}];`);
  const back = json(p, '(()=>{const s=JSON.parse(JSON.stringify(S));sanitize(s);return {ment:s.fedp.ment,heard:s.fedp.heard};})()');
  assert.deepEqual(back.ment, [{ k: NK(1), n: 'Newbie 1', m: 'pops', v: 25000, t: NOW }, { k: NK(3), n: 'Newbie 3', m: 'cust', v: 0, t: NOW, cap: true }]);
  assert.deepEqual(back.heard, [{ k: NK(1), d: [1, 2, 3] }]);
  // A save from before: terms without the lists.
  const old = json(p, '(()=>{const s=JSON.parse(JSON.stringify(S));delete s.fedp.ment;delete s.fedp.heard;sanitize(s);return [s.fedp.ment,s.fedp.heard];})()');
  assert.deepEqual(old, [[], []]);
  // A save gets S.fedp (with empty lists) only when it joins; newGame() starts it as null.
  assert.deepEqual(json(p, '[fedPNew().ment,fedPNew().heard]'), [[], []]);
  assert.deepEqual(p.errors, []);
});

})();

// ─── federation-netmap ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A small map of another player's network in its card (95-modals/49-fed-netmap.js): read-only, from its newest
// announce; the legend, the canvas painted after each render, cities you share ringed, a 360 px phone, every language.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fedPage, joinGame, settle, SERVERS_JSON, URL1, PL, key, rec, rid, box } = require('./helpers/fed');

async function run(p, ms = 1000) {
  for (let t = 0; t < ms; t += 500) { p.net.advance(500); await settle(); await new Promise((r) => setTimeout(r, 5)); }
  for (let i = 0; i < 200 && p.ev('!!(FU.loading||FU.loadNext||FU.busy)'); i++) { await p.ev('FU.loading||null'); await settle(20); }
  await settle(20);
}
const ann = (name, t, body) => rec(name, 'announce', t, { name: 'Net ' + name, asn: 4200000001, box: box(name), home: 'DE', day: 120, founded: 20000, pops: ['ams', 'lon', 'par'], ix: ['ams'], cust: 7,
  mix: { content: 200, eyeball: 700, enterprise: 100 }, traffic: { in: 42000, out: 9000 }, policy: 'open', auto: { peering: 'auto', transit: 'auto', pni: 'review', swap: 'review', consortium: 'review', port: 'auto' },
  rates: { ix: { ports: [{ mbps: 10000, monthly: 500 }], join: 'anyone', at: ['lon'] }, wave: { routes: [{ a: 'ams', b: 'lon' }], sizes: [{ gbps: 100, monthly: 9000 }], term: 30 } }, ...body });
// mkWhy(p): what the node answers rankwhy with, made once the page exists.
async function setup(o = {}, body = {}, mkWhy = null) {
  const p = fedPage({ registry: SERVERS_JSON, ...o });
  const n = p.net.node(URL1);
  if (mkWhy) n.why = mkWhy(p);
  assert.equal(await joinGame(p), null);
  await run(p, 3000);
  const now = p.ev('FED.now()'), bob = key('bob').pub, r = ann('bob', now - 100, body);
  await p.ev(`fedAnnPut({rec:${JSON.stringify(r)},id:${JSON.stringify(rid(r))}},${now - 100},${JSON.stringify(PL.id)})`);
  p.ev(`ACT.fuOpen({v:'net',key:${JSON.stringify(bob)}})`);
  await run(p);
  return { p, bob, n, now };
}
// A live state (§5.11): exactly a stats body.
const state = (name, t, body) => rec(name, 'state', t, { mode: 'normal', pops: { ams: 1, lon: 1, par: 1 }, traffic: [], total: 0, tier1: false, shareCountry: false, ...body });
const txt = (p) => p.ev("$('modalCard').textContent");

test('the card shows the network on a small map, with a legend of what its announce says', async () => {
  const { p } = await setup();
  assert.equal(p.ev('S.home'), 'fra', 'the test game starts away from those cities');
  assert.ok(p.ev("!!$('fnmCv')"), 'a map in the card');
  for (const t of [/3 POPs/, /at 1 exchange/, /runs 1 exchange/, /1 wave route/]) assert.match(p.ev("$('modalCard').querySelector('.fnm-lg').textContent"), t);
  assert.doesNotMatch(txt(p), /where you are too/, 'no shared city yet');
  assert.match(txt(p), /3 cities where you are not/);
  assert.ok(p.ev("$('fnmCv').getContext('2d').calls.n") > 0, 'painted after the render');
  // A city you have a POP in is counted (and ringed on the map); reading the card changes nothing in the save.
  p.ev("S.pops.ams=S.pops.ams||{...S.pops[S.home]}");
  const saved = p.ev('JSON.stringify(S)');
  p.ev('fuRender()');
  assert.match(txt(p), /1 city where you are too.*2 cities where you are not/);
  assert.equal(p.ev('JSON.stringify(S)'), saved);
  assert.deepEqual(p.errors, []);
});

test('the map leaves out cities this version does not know, and is not shown without a known POP', async () => {
  const { p } = await setup({}, { pops: ['ams', 'zzq'], ix: [], rates: {} });
  assert.match(p.ev("$('modalCard').querySelector('.fnm-lg').textContent"), /^1 POP1 city where you are not$/);
  const { p: q } = await setup({}, { pops: ['zzq'], ix: [], rates: {} });
  assert.equal(q.ev("!!$('fnmCv')"), false);
  assert.deepEqual([...p.errors, ...q.errors], []);
});

})();

// ─── federation-state ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// S.fed, multiplayer's part of a save (docs/plans/federation.md, "State and saves"): null until a save joins, repaired
// by sanitize() like everything else from a save, joining only normal games, and the AI declaration only from the agent.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { load } = require('./harness');
const { fedPage, joinGame, settle, URL1, key, NOW } = require('./helpers/fed');

const J = (ev, src) => JSON.parse(ev(`JSON.stringify(${src})`));

test('a new game and an old save without it have no S.fed, and pay nothing for it', () => {
  const { ev, errors } = load();
  ev('ACT.start({})');
  assert.equal(ev('S.fed'), null);
  const old = ev('(()=>{const s=JSON.parse(JSON.stringify(S));delete s.fed;return JSON.stringify(s);})()');
  assert.equal(ev(`migrate(JSON.parse(${JSON.stringify(old)})).fed`), null);
  assert.equal(ev('FED.live'), null);
  assert.deepEqual(errors, []);
});

test('sanitize() drops what is malformed, caps every list, and a broken key turns multiplayer off without deleting it', () => {
  const { ev, errors } = load();
  ev('ACT.start({})');
  const pub = key('alice').pub, seed = key('alice').seed, bob = key('bob').pub;
  const fix = (fed) => J(ev, `(()=>{const s=JSON.parse(JSON.stringify(S));s.fed=${lit(fed)};globalThis.__TUBES_WORKER__=1;sanitize(s);delete globalThis.__TUBES_WORKER__;return s.fed;})()`);
  for (const junk of ['yes', 7, [], true]) assert.equal(fix(junk), null);
  const urls = ['wss://a.example.net', 'http://b.example.net', 'wss://1.2.3.4', 'wss://a.example.net', 'wss://c.example.net', 'wss://d.example.net', 'wss://e.example.net', 'wss://f.example.net'];
  const muted = Array.from({ length: 600 }, (_, i) => i % 2 ? bob : 'nope' + i).concat([key('carol').pub]);
  const deal = { id: 'A'.repeat(43), deal: 'peering', key: bob, name: 'Bob Net', asn: 4281146038, start: NOW, end: null, terms: { at: ['fra'], via: 'ix' } };
  const f = fix({ on: true, key: { pub, priv: seed }, servers: urls, muted, ai: { model: '', harness: 'x' }, deals: [deal, deal, { id: 'x' }, { ...deal, id: 'B'.repeat(43), terms: { bad: null } }], share: 0, joined: -4, out: 'no' });
  assert.equal(f.on, true);
  assert.deepEqual(f.servers, ['wss://a.example.net', 'wss://c.example.net', 'wss://d.example.net', 'wss://e.example.net']);
  assert.deepEqual(f.muted, [bob, key('carol').pub]);
  assert.equal(f.ai, null, 'an empty model is no declaration');
  assert.equal(f.deals.length, 1);
  assert.equal(f.share, true);
  assert.equal(f.joined, 0);
  assert.deepEqual(f.out, []);
  // A broken key: off, deals and mutes kept, the key itself gone (joining makes a new one).
  const b = fix({ on: true, key: { pub: 'short', priv: seed }, servers: [urls[0]], deals: [deal], muted: [bob] });
  assert.equal(b.on, false);
  assert.equal(b.key, null);
  assert.equal(b.deals.length, 1);
  assert.deepEqual(b.muted, [bob]);
  // A public key without its private one (an ordinary export): detached, off.
  const d = fix({ on: true, key: { pub }, servers: [urls[0]] });
  assert.deepEqual([d.on, d.key], [false, { pub }]);
  assert.deepEqual(errors, []);
});

test('queued records survive only with their key, only this network\'s own, one stats at most', async () => {
  const p = fedPage();
  p.net.node(URL1).up = false;
  await joinGame(p);
  const out = await p.ev(`(async()=>{const a=await fedSignMine('stats',fedStatsBody());FED.now=()=>${NOW + 300};const b=await fedSignMine('stats',fedStatsBody());
    const other=${lit(key('bob'))};return [a,b];})()`);
  const s = J(p.ev, `(()=>{const s=JSON.parse(JSON.stringify(S));s.fed.out=${lit(out)}.concat([{v:1,kind:'stats',key:'${key('bob').pub}',t:1,body:{},sig:'x'},{nope:1}]);sanitize(s);return s.fed.out.map(r=>r.t);})()`);
  assert.deepEqual(s, [NOW + 300]);
  assert.deepEqual(p.errors, []);
});

test('only normal games may join: never a sandbox or open gates, a puzzle, a scenario or the weekly', async () => {
  const p = fedPage();
  p.ev("ACT.start({})");
  assert.equal(p.ev('fedMode(S)'), 'normal');
  const why = async (setup) => { p.ev(setup); return p.ev(`fedJoinWhy(${JSON.stringify(URL1)})`); };
  assert.equal(await why(''), null);
  assert.equal(await why("S.mode='sandbox';S.rules=makeRules('sandbox',{})"), 'mode');
  assert.equal(p.ev('fedMode(S)'), 'sandbox');
  assert.equal(await why("S.mode='normal';S.rules=makeRules('oncall',{});S.rules.gates='open'"), 'mode');
  assert.equal(p.ev('fedMode(S)'), 'open_gates');
  assert.equal(await why("S.rules=makeRules('oncall',{});S.scn={id:'weekly'}"), 'mode');
  assert.equal(p.ev('fedMode(S)'), 'weekly');
  assert.equal(await why("S.scn={id:'stg'}"), 'mode');
  assert.equal(p.ev('fedMode(S)'), 'scenario');
  assert.equal(await why("S.scn=null;S.mode='puzzle';S.pz={id:1}"), 'mode');
  assert.equal(p.ev('fedMode(S)'), 'puzzle');
  assert.equal(await why("S.mode='normal';delete S.pz;"), null);
  assert.equal(await p.ev("fedJoinWhy('ws://insecure.example.net')"), 'url');
  assert.equal(await why("S.rules=makeRules('oncall',{mods:['outcast']})"), 'mode');
  assert.equal(p.ev('fedEligible(S)'), false, 'a challenge save cannot join Multimode');
  assert.equal(p.ev('fuWhyMode()'), p.ev("tr('fedui.challenge_modes_are_played_alone')"));
  // A sandbox save that says it joined is off after loading.
  const s = J(p.ev, `(()=>{const s=JSON.parse(JSON.stringify(S));s.mode='sandbox';s.fed={on:true,key:${lit({ pub: key('alice').pub, priv: key('alice').seed })},servers:['${URL1}']};sanitize(s);return s.fed;})()`);
  assert.equal(s.on, false);
  const challenge = J(p.ev, `(()=>{const s=JSON.parse(JSON.stringify(S));s.scn=null;s.rules=makeRules('oncall',{mods:['outcast']});s.fed={on:true,key:${lit({ pub: key('alice').pub, priv: key('alice').seed })},servers:['${URL1}']};sanitize(s);return s.fed;})()`);
  assert.equal(challenge.on, false, 'sanitize turns off a hand-edited joined challenge save');
  assert.deepEqual(p.errors, []);
});

test('joining makes a key pair once; its ASN is the one the spec derives; WebCrypto without Ed25519 means no multiplayer', async () => {
  const p = fedPage();
  p.net.node(URL1);
  assert.equal(await joinGame(p), null);
  const f = J(p.ev, 'S.fed');
  assert.equal(f.on, true);
  assert.match(f.key.pub, /^[A-Za-z0-9_-]{43}$/);
  assert.match(f.key.priv, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(f.joined, Math.floor(NOW / 86400));
  assert.equal(await p.ev(`fedSigner(S.fed.key.priv).then(k=>k.pub)`), f.key.pub, 'the seed is the key');
  const { asn } = require('./helpers/fed');
  assert.equal(await p.ev('fedAsn(S.fed.key.pub)'), asn(f.key.pub));
  await p.ev("fedJoin('wss://second.example.org/fed')");
  assert.equal(p.ev('S.fed.key.pub'), f.key.pub, 'a second server, the same identity');
  // A browser with no Ed25519: the game says why and nothing else changes.
  const q = load({ crypto: false });
  q.ev('ACT.start({})');
  assert.equal(await q.ev(`fedJoin(${JSON.stringify(URL1)})`), 'crypto');
  assert.equal(q.ev('S.fed'), null);
  assert.deepEqual(q.errors, []);
});

test('the AI declaration is written only by the agent facade, and never shows the private key to a tool', async () => {
  const { ev, errors } = load({ agent: true, crypto: true });
  ev('FED.WS=()=>({send(){},close(){}});FED.set=()=>0;FED.fetch=()=>Promise.reject(new Error("offline"))');
  ev('ACT.start({})');
  assert.equal(ev('S.fed'), null);
  const r = ev("JSON.stringify(TUBES.call('act',{action:'apiFedDeclare',args:{model:'example-model-1',harness:'my-harness'}}))");
  assert.ok(r);
  assert.deepEqual(J(ev, 'S.fed.ai'), { model: 'example-model-1', harness: 'my-harness' });
  assert.throws(() => ev("TUBES.call('act',{action:'apiFedDeclare',args:{model:''}})"));
  // A joined save played through tools is AI-played even before anyone declares it.
  ev("S.fed.ai=null");
  await ev("fedJoin('wss://relay.example.net/fed')");
  assert.equal(ev("S.fed.ai"), null);
  ev("TUBES.call('status',{})");
  assert.deepEqual(J(ev, 'S.fed.ai'), { model: 'undeclared', harness: 'tubes-mcp' });
  const st = ev("JSON.stringify(TUBES.call('state',{path:'fed'}))");
  assert.ok(!st.includes(ev('S.fed.key.priv')), 'the state tool never shows the private key');
  assert.ok(!ev("JSON.stringify(TUBES.call('state',{}))").includes(ev('S.fed.key.priv')));
  // The stats a joined save sends carry it.
  assert.deepEqual(J(ev, 'fedStatsBody().ai'), { model: 'undeclared', harness: 'tubes-mcp' });
  assert.deepEqual(errors, []);
});

test('the players\' page has no way to declare an AI', () => {
  const { ev } = load();
  assert.equal(ev("typeof ACT.apiFedDeclare"), 'undefined');
});
})();

// ─── federation-vectors ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The game against every shared federation vector (federation/vectors/, docs/FEDERATION-PROTOCOL.md): the same files
// the Go relay runs. Every folder must be known here: a new area fails until it is run (or listed below with a reason).
// The game's own functions run inside the page; inputs go in as JSON, results come back as JSON.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');

const DIR = path.join(__dirname, '..', 'federation', 'vectors');
// Areas the client does not compute, and why. Everything else runs, every case.
const SKIP = {
  rank: 'the server answers rank requests (9.5); the game merges answers (tests/federation-2.test.js)',
  autosync: 'which servers connect to which (10.9) is for relays; a game never dials another server',
};
const hexB64 = (h) => Buffer.from(h, 'hex').toString('base64url');

// Each area: (ev, input) -> the result to compare with expect.
const AREA = {
  canonical: (run, i) => run(`(()=>{const t=i.hex!==undefined?fedUtf8Text(new Uint8Array(i.hex.match(/../g).map(x=>parseInt(x,16)))):i.text;
    if(t==null)return {error:'bad_json'};const p=fedParse(t);return p.e?{error:p.e}:{canonical:fedCanon(p.v)};})()`, i),
  signing: async (run, i) => {
    if (!i.unsigned) return run(`(async()=>{const keys={};for(const [n,h] of Object.entries(i.seeds))keys[n]=(await fedSigner(h)).pub;return {keys};})()`,
      { seeds: Object.fromEntries(Object.entries(i.seeds).map(([n, h]) => [n, hexB64(h)])) });
    const seeds = i.seed ? [hexB64(i.seed)] : Object.values(i.seeds).map(hexB64);
    return run(`(async()=>{const u=i.unsigned,text=fedCanon(u);let rec;
      if(FED_KIND[u.kind][2]){rec=u;for(const s of i.seeds)rec=await fedCosign(s,rec);}else rec={...u,sig:await fedSignText(i.seeds[0],text)};
      const o={signed_text:text,id:await fedId(rec),record:rec};if(rec.sigs)o.sigs=rec.sigs;else o.sig=rec.sig;return o;})()`, { unsigned: i.unsigned, seeds });
  },
  asn: (run, i) => run(`fedAsn(i.key).then(asn=>({asn}))`, i),
  records: (run, i) => run(`fedCheck(i.text!==undefined?i.text:i.record,i.now,i.as==='state'?{kinds:FED_STATE}:{}).then(r=>r.ok?{ok:true,kind:r.kind,id:r.id}:r)`, i),
  receipts: (run, i) => run(`(async()=>{const c=await fedCheck(i.record,i.now);if(!c.ok)return {ok:false,error:'record '+c.error};
    const e=await fedRcptErr(i.receipt,c.rec,c.id,i.server,i.nodes,i.now);return e?{ok:false,error:e}:{ok:true};})()`, i),
  proofs: (run, i) => run(`fedProofErr(i.proof,i.nonce,i.server,i.node,i.now).then(e=>e?{ok:false,error:e}:{ok:true})`, i),
  auth: (run, i) => run(`(()=>{const r=fedFrame(JSON.stringify(i.auth),'client','ready',[1]);if(r.error)return {ok:false,error:'frame '+r.error};
    return fedAuthErr(r.f,i.node,i.server,i.now,i.nonce,i.urls).then(e=>e?{ok:false,error:e}:{ok:true});})()`, i),
  operators: (run, i) => run(`(async()=>{const g=await fedCheck(i.genesis,i.now);const ps=[];
    for(const r of i.records){const c=await fedCheck(r,i.now);if(c.ok)ps.push(c);}
    const ch=fedChain(g.rec,g.id,ps,i.now);
    if(!i.server)return {head:ch.head,operators:ch.ops,nodes:ch.nodes,pending:ch.pending};
    const s=await fedCheck(i.server,i.now);if(!s.ok)return {ok:false,error:s.error};
    const e=fedServerErr(s.rec,ch);return e?{ok:false,error:e}:{ok:true};})()`, i),
  registry: (run, i) => {
    const text = (f) => (f.text !== undefined ? f.text : JSON.stringify(f));
    const files = Object.fromEntries(Object.entries(i.files).map(([n, f]) => [n, text(f)]));
    const now = Math.floor(Date.now() / 1000);
    if (!i.check) return run(`fedServersJson(i.files,i.now).then(servers_json=>({servers_json}))`, { files, now });
    return run(`fedRegCheck(i.files,i.check,i.base,i.now).then(e=>e?{ok:false,error:e}:{ok:true})`, { files, check: i.check, base: i.base ? text(i.base) : null, now });
  },
  dedupe: (run, i) => run(`(async()=>{const st=new Map(),results=[];for(const a of i.arrivals)results.push(await fedStoreRec(st,a.text!==undefined?a.text:a.record,i.now));
    const stored=[...st.entries()].sort((a,b)=>fedByStr(a[0],b[0])).map(([id,r])=>r.sigs?{id,sigs:r.sigs.map(x=>x.key)}:{id});return {stored,results};})()`, i),
  slots: (run, i) => run(`(()=>{if(i.t!==undefined&&!i.receipts)return {slot:fedSlot(i.t)};if(i.receipts)return {slot:fedBoardSlot(i.receipts)};
    if(i.now!==undefined){const w=fedWindows(i.now);return {current:w.current,previous:w.previous};}
    const by=fedByKey(i.records.map(r=>({...r,body:{mode:r.mode}}))),out=[];
    for(const s of i.queries){const w=by.get(i.records[0].key)||[],e=fedEffs(w,s,s)[0];out.push({s,eff:e?e.id:null,value:fedHas(e)});}
    return {results:out};})()`, i),
  // The relay ranks; a game works out one network's value to check a row (fedRankOne): every key of a vector, ranked.
  boards: (run, i) => run(`({rows:(()=>{const rows=[];for(const k of new Set(i.records.map(r=>r.key))){const x=fedRankOne({...i,filters:{}},k,i.records,null,i.states);
    if(x.listed&&x.kept)rows.push({key:k,value:x.value});}return rows.sort((a,b)=>b.value-a.value||fedByStr(a.key,b.key));})()})`, i),
  // Boards of now (10.13): fedNowOne for every key of a vector, ranked.
  now: (run, i) => run(`({rows:(()=>{const rows=[];for(const k of new Set(i.states.map(r=>r.key))){const x=fedNowOne({...i,filters:{}},k,i.states,null,null);
    if(x.listed&&x.kept)rows.push({key:k,value:x.value});}return rows.sort((a,b)=>b.value-a.value||fedByStr(a.key,b.key));})()})`, i),
  quiet: (run, i) => run(`fedQuiet(i.now,i.lastHeard)`, i),
  shun: (run, i) => run(`(()=>{const r=fedShun(i.registry,i.records,i.target,i.now);return r;})()`, i),
  catalog: (run, i) => run(`i.entry?fedGossipIn(i.entry,i.self,i.now):{servers:fedCatalogMerge(i.registry,i.gossip,i.now)}`, i),
  deals: (run, i) => run(`(()=>{const r=fedDeal(i.announces,i.offer,i.accept||null,i.renews||null);return r;})()`, i),
  majority: (run, i) => run(`({majority:fedMaj(Array.from({length:i.operators},(_,n)=>'o'+n),Array.from({length:i.signers},(_,n)=>'o'+n))})`, i),
  sync: (run, i) => run(`i.same!==undefined?{sync:fedSyncOk(i.a,i.b,i.same)}:fedVersion(i.a,i.b)`, i),
  // Sealed deals (§5.3): the box key from a seed, sealing (with the vector's nonce), opening, what an opened one holds.
  box: (run, i) => run(`(async()=>{
    if(i.kind)return (i.kind==='decline'?FED_REASON(i.body):FED_OFFER(i.body,{rec:{key:i.author}}))?{ok:false,error:i.kind==='decline'?FED_REASON(i.body):FED_OFFER(i.body,{rec:{key:i.author}})}:{ok:true};
    const seed=i.seed,me=(await fedSigner(seed)).pub;
    if(i.envelope){const s=fedSubtle(),pk=await s.importKey('raw',fedBin(i.peerBox,32),{name:'X25519'},false,[]);
      const sh=new Uint8Array(await s.deriveBits({name:'X25519',public:pk},(await fedBoxKey(seed)).key,256)),[a,b]=[me,i.peer].sort(fedByStr),salt=new Uint8Array(64);
      salt.set(fedBin(a,32));salt.set(fedBin(b,32),32);const key=[...await fedHkdf(sh,salt,'tubes-fed v1 '+i.envelope.kind)].map(x=>x.toString(16).padStart(2,'0')).join('');
      return {aad:new TextDecoder().decode(fedBoxAad(i.envelope)),key,enc:await fedSeal(seed,me,i.peer,i.peerBox,i.envelope,i.plain,i.nonce)};}
    if(i.record){const p=await fedOpen(seed,me,i.peer,i.peerBox,i.record);return p?{ok:true,plain:p}:{ok:false};}
    return {box:await fedBoxPub(seed)};})()`, { ...i, seed: i.seed ? hexB64(i.seed) : undefined }),
  wire: (run, i) => run(`(()=>{const r=fedFrame(i.frame,i.role,i.state,i.speaks);return r.error?{error:r.error}:{ok:true};})()`, i),
  impl: (run, i) => run(`'welcome' in i?{impl:fedImpl(i.welcome)}:{impl:fedImpls(i.entry,i.nodes.map(key=>({key})))}`, i),
  authority: (run, i) => run(`fedAuthCheck(i.text,i.now,i.keys).then(r=>r.ok?{ok:true,t:r.a.t,relayMin:r.a.relayMin,relayMinFrom:r.a.from,
    nets:Object.fromEntries(r.a.nets),servers:Object.fromEntries(r.a.servers)}:r)`, i),
  relaymin: (run, i) => run(`({outdated:fedOutdated(i.relayMin?{relayMin:i.relayMin,from:i.relayMinFrom}:null,i.impl,i.now)})`, i),
};

const areas = fs.readdirSync(DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();

test('every vector area is run or skipped with a reason', () => {
  for (const a of areas) assert.ok(AREA[a] || SKIP[a], `federation/vectors/${a}: no runner and no reason to skip it`);
});

for (const area of areas) {
  if (!AREA[area]) continue;
  test(`federation vectors: ${area}`, async () => {
    const { ev, errors } = load({ crypto: true });
    const run = async (src, input) => JSON.parse(JSON.stringify(await ev(`(i=>${src})(${JSON.stringify(input)})`)));
    const files = fs.readdirSync(path.join(DIR, area)).filter((f) => f.endsWith('.json')).sort();
    assert.ok(files.length, `${area} has vectors`);
    let n = 0;
    for (const f of files) {
      const v = JSON.parse(fs.readFileSync(path.join(DIR, area, f), 'utf8'));
      const cases = v.cases || [{ input: v.input, expect: v.expect }];
      for (const [k, c] of cases.entries()) {
        let got = await AREA[area](run, c.input);
        // Signing vectors name what they check (the full record only in some): compare those members.
        if (area === 'signing' && got) got = Object.fromEntries(Object.keys(c.expect).map((k) => [k, got[k]]));
        assert.deepEqual(got, c.expect, `${area}/${f}${v.cases ? ` case ${k}` : ''}: ${v.description}`);
        n++;
      }
    }
    assert.ok(n > 0);
    assert.deepEqual(errors, []);
  });
}
})();

// ─── federation-worker ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The federation worker (88-fed-worker.js): records from nodes, ranking spot checks and registry entries are checked
// in a worker of their own, in one batch per page or answer, and what is kept is kept on the page as before. jsdom has
// no Worker, so a fake one stands in (FW.make): it runs the same batch functions, after a copy of the message, in a
// later task, like a real one. Without it (every other test) the same functions run on the page.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fedPage, joinGame, settle, until, URL1, NOW, SERVERS_JSON, PL, rec, rid, key, asn, box, canon, signText, sealRec } = require('./helpers/fed');

const slotOf = (t) => t - (t % 300);
const ann = (name, t = NOW - 60) => rec(name, 'announce', t, { name: 'Ping Floyd', asn: asn(key(name).pub), box: box(name), home: 'DE', day: 400, founded: 20000, pops: ['fra', 'ams'], ix: ['fra'], cust: 30,
  mix: { content: 600, eyeball: 300, enterprise: 100 }, traffic: { in: 40000, out: 90000 }, policy: 'open', rates: {},
  auto: { peering: 'auto', transit: 'auto', pni: 'review', swap: 'review', consortium: 'review', port: 'auto' } });
const stats = (name, t, pops) => rec(name, 'stats', t, { mode: 'normal', pops, traffic: [], tier1: false, shareCountry: false });
function rcpt(r, t) {
  const x = { v: 1, kind: 'receipt', key: key('node1').pub, t: slotOf(t), body: { rec: rid(r), server: PL.id } };
  x.sig = signText(key('node1'), canon(x));
  return x;
}
// The fake worker: every message copied (as postMessage would), answered in a later task by the batch functions.
// fail: 'crash' (the worker reports an error instead of answering) or 'post' (posting throws).
const FAKE = `FW.force=true;window.__fw={batches:[],fail:null,made:0};
FW.make=()=>{__fw.made++;const w={postMessage(m){const c=JSON.parse(JSON.stringify(m));__fw.batches.push(c.op+':'+(c.a.items||c.a.entries).length);
  if(__fw.fail==='post')throw new Error('gone');
  setTimeout(()=>{if(__fw.fail==='crash'){w.onerror({message:'crash'});return;}
    Promise.resolve().then(()=>FW_OPS[c.op](c.a)).then(r=>w.onmessage({data:JSON.parse(JSON.stringify({fw:c.fw,r}))}),e=>w.onmessage({data:{fw:c.fw,err:String(e)}}));},0);},
  terminate(){w.gone=true;}};return w;};`;
const json = (p, x) => JSON.parse(p.ev(`JSON.stringify(${x})`));
const tampered = () => { const r = ann('dave'); r.body.cust = 31; return r; };

async function joined(feed, fail = null) {
  const p = fedPage({ registry: SERVERS_JSON }), n = p.net.node(URL1);
  n.feed = feed;
  p.ev(FAKE);
  if (fail) p.ev(`__fw.fail=${JSON.stringify(fail)}`);
  assert.equal(await joinGame(p), null);
  assert.ok(await until(async () => (await settle(5), p.ev('fedStatus().state') === 'connected')), 'connected');
  return { p, n };
}
const known = (p) => p.ev('fedNetworks().then(l=>JSON.stringify(l.map(n=>n.key).sort()))').then(JSON.parse);

test('records from a sub are checked in the worker, one batch per page, and kept on the page in order', async () => {
  const feed = [ann('alice'), stats('alice', NOW - 600, { fra: 2 }), tampered(), ann('bob'), 'not an item'].map((r) => (typeof r === 'string' ? r : { rec: r, rcpt: [rcpt(r, r.t)] }));
  const { p } = await joined(feed);
  assert.ok(await until(async () => (await settle(5), (await known(p)).length === 2)), 'alice and bob kept');
  assert.deepEqual(await known(p), [key('alice').pub, key('bob').pub].sort(), 'the tampered record is dropped');
  const fw = json(p, '__fw'), st = json(p, 'FW.stat');
  assert.equal(fw.made, 1, 'one worker for the session');
  assert.ok(fw.batches.includes('items:5'), `the page went over as one batch: ${fw.batches}`);
  assert.ok(fw.batches.some((b) => b.startsWith('reg:')), 'the registry was checked there too');
  assert.equal(st.local, 0, 'nothing checked on the page');
  // The board slot comes from the receipt, worked out in the worker.
  const heard = await p.ev(`fedGet('ann',${JSON.stringify(key('alice').pub)}).then(o=>o.heard)`);
  assert.equal(heard, slotOf(NOW - 60));
  assert.equal(p.ev('FED.live.fed.servers.length'), 1);
  assert.ok(await p.ev(`fedGet('kv','cursor:'+${JSON.stringify(URL1)}+'#'+S.fed.key.pub)`), 'the page cursor is kept once its records are');
});

test('sealed deals for this player are opened on the page, never in the worker', async () => {
  const p0 = fedPage(), n0 = p0.net.node(URL1);
  p0.ev(FAKE);
  assert.equal(await joinGame(p0), null);
  assert.ok(await until(async () => (await settle(5), p0.ev('fedStatus().state') === 'connected')));
  const mine = p0.ev('S.fed.key.pub'), myBox = await p0.ev('fedBoxPub(S.fed.key.priv)');
  const offer = sealRec('alice', 'offer', NOW - 30, { to: mine, deal: 'peering', basis: rid(ann('alice')), terms: { at: ['fra'], via: 'ix' } }, mine, myBox);
  p0.ev('window.__deals=[];fedOn("deal",e=>__deals.push(e.rec.body.deal))');
  n0.feed = [ann('alice'), offer].map((r) => ({ rec: r, rcpt: [rcpt(r, r.t)] }));
  for (const ws of n0.socks) ws.drop();
  await settle(10);
  p0.net.advance(5000);
  assert.ok(await until(async () => (await settle(5), p0.ev('__deals.length') === 1)), 'the offer was opened');
  assert.deepEqual(json(p0, '__deals'), ['peering']);
  // What the worker saw: records and receipts only, never this network's seed.
  const sent = p0.ev('JSON.stringify(__fw.batches)');
  assert.ok(!sent.includes(p0.ev('S.fed.key.priv')), 'no seed in any batch');
});

test('a worker that fails: its batch and every one after are checked on the page instead', async () => {
  for (const fail of ['crash', 'post']) {
    const feed = [ann('alice'), ann('bob')].map((r) => ({ rec: r, rcpt: [rcpt(r, r.t)] }));
    const { p } = await joined(feed, fail);
    assert.ok(await until(async () => (await settle(5), (await known(p)).length === 2)), `${fail}: both kept`);
    assert.equal(p.ev('FW.dead'), true, `${fail}: given up`);
    assert.ok(p.ev('FW.stat.local') >= 1, `${fail}: done on the page`);
    assert.equal(p.ev('FW.w'), null);
  }
});

test('a save that never joins never makes the worker; tests without Worker check on the page', async () => {
  const p = fedPage();
  p.ev(FAKE);
  p.ev('ACT.start({})');
  await settle(10);
  assert.equal(p.ev('__fw.made'), 0, 'no worker for a solo game');
  const q = fedPage({ registry: SERVERS_JSON }), n = q.net.node(URL1);
  n.feed = [ann('alice')].map((r) => ({ rec: r, rcpt: [rcpt(r, r.t)] }));
  assert.equal(await joinGame(q), null);
  assert.ok(await until(async () => (await settle(5), (await known(q)).length === 1)));
  assert.equal(q.ev('FW.w'), null, 'no Worker in jsdom: none made');
  assert.ok(q.ev('FW.stat.local') >= 2, 'the registry and the page checked here');
});
})();
