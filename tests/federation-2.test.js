// Multiplayer federation: servers, gossip, trust, deals, waves and its screens. (part 2 of 5)
// One block per area, each in a function of its own so their names never clash.

// ─── fed-unreached ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Players you cannot reach cost your cities service (it is what peering with them is for), and the game says so:
// customers name it, the HUD and the AS panel show reach with players included, and the NOC warns.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const KEYS = 'abcdefgh'.split('').map(c => c + 'bcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQ');
const net = (k, i) => `{k:${JSON.stringify(k)},name:'Player ${i}',asn:${64512 + i},home:'FR',pops:['par'],ix:[],mix:[300,300,400],tr:5e6,cust:3,pol:'open',q:1000,st:'active',ai:false,t1:true,bid:'',at:1}`;

// A transit-free Tier 1 in Frankfurt that reaches every computer-run network, next to eight player Tier 1s no cone carries.
function setup() {
  const p = load();
  const { ev } = p;
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=6;for(const g of GOALS)S.done[g.id]=0;delete S.done.t1;ACT.launchBB({city:'fra'});S.pops.fra.bb.d=20");
  ev("S.transit=[];S.ixp={};S.peers={};S.pni=[];S.grace=null;for(const n of t1Need())S.pni.push({id:'p'+n.id,net:n.id,city:'fra',tier:2});compute()");
  ev("for(const n of NETS)if(!R.reachable[n.id])S.pni.push({id:'i'+n.id,net:n.id,city:'fra',tier:2});compute()");
  ev(`S.fed=fedNewState();S.fedn=fednClean({nets:[${KEYS.map(net).join(',')}]});compute()`);
  ev("S.biz.push({id:'h',name:'Host',type:'host',city:'fra',bw:1,rate:100,reqs:[],mood:80,day:0,since:-100});compute()");
  assert.ok(ev("R.served") > 0, 'the network carries traffic');
  return p;
}
const host = "S.biz.find(b=>b.id==='h')";

test('players you cannot reach still cost service, and customers say why', () => {
  const { ev, errors } = setup();
  const lost = ev('fedLost()');
  // Only the players are missing: the same network solo serves Frankfurt in full.
  const sf = ev(`bizSf(${host})`);
  ev('globalThis.__fedn=S.fedn;S.fedn=null;compute()');
  assert.ok(ev(`bizSf(${host})`) > 0.999, 'solo, the customer is served in full');
  ev('S.fedn=__fedn;compute()');
  assert.ok(Math.abs(ev(`bizSf(${host})`) - sf) < 1e-9);
  assert.ok(lost > 0.05, `the players take ${lost} of the traffic`);
  assert.ok(ev('reachSolo()') > 0.999, 'every other network is reached');
  assert.ok(ev(`bizSf(${host})`) < 0.95, 'the customer is short');
  assert.match(ev(`bizWhy(${host}).join(' ')`), /of your traffic goes to players you have not peered with/);
  assert.doesNotMatch(ev(`bizWhy(${host}).join(' ')`), /whole internet/, 'no reach complaint: the rest of the internet is reached');
  // The customer list offers a way to the players.
  ev("UI.dtab='cust';ACT.dash()");
  assert.match(ev("document.getElementById('dash').innerHTML"), /data-act="fpLost"/);
  ev('ACT.fpLost()');
  assert.equal(ev("UI.left"), 'nets');
  assert.equal(ev("document.getElementById('dash').hidden"), true);
  assert.deepEqual(errors, []);
});

test('peering with the players brings the service back', () => {
  const { ev, errors } = setup();
  const before = ev(`bizSf(${host})`);
  ev(`S.fed.deals=${JSON.stringify(KEYS)}.map((k,i)=>({id:'d'+i,deal:'peering',key:k,name:'P',asn:1,start:0,end:null,terms:{at:['fra'],via:'pni'},role:'buy',st:'run',on:true,rep:0,why:'',ai:false,renews:null}));compute()`);
  assert.ok(ev('fedLost()') < 0.005, 'every player is reached');
  const after = ev(`bizSf(${host})`);
  assert.ok(after > before + 0.03, `service ${before} -> ${after}`);
  assert.ok(after >= 0.95, 'the customer is served in full');
  assert.doesNotMatch(ev(`bizWhy(${host}).join(' ')`), /players you have not peered with/);
  assert.deepEqual(errors, []);
});

})();

// ─── federation-boards ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The boards (docs/plans/federation.md, Leaderboards): what this game reports, and slices ranked by the servers
// (FEDERATION-PROTOCOL 9.5): asked with their filters, merged over the joined servers, kept for offline. The ranking
// rules themselves run in the relay, held to the shared vectors. Slicing (FEDERATION-PROTOCOL 9.5, 10.12): the game turns a
// view into a rank request, checks the answer, and merges the answers of all its servers: rows joined by key, the
// networks it mutes or its servers hide left out, the player's own row pinned whatever is selected.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { fedPage, joinGame, settle, until, URL1, NOW, SERVERS_JSON, key } = require('./helpers/fed');

test('what a game reports: its mode, POPs in service, pies only with a rocket company, Tier 1, the AI declaration', async () => {
  const p = fedPage();
  p.ev("ACT.start({});S.cash=1e9;ACT.buildPop({city:'ams'});ACT.buildPop({city:'lon'})");
  p.ev('S.fed=fedNewState()');
  let b = JSON.parse(p.ev('JSON.stringify(fedStatsBody())'));
  assert.equal(b.mode, 'normal');
  assert.deepEqual(Object.keys(b.pops).sort(), ['ams', 'fra', 'lon'].filter((c) => b.pops[c]));
  assert.equal(b.shareCountry, true);
  assert.equal('pies' in b, false);
  assert.equal('ai' in b, false);
  p.ev("S.pops.lon.down=S.day+3;S.fed.share=false;S.fed.ai={model:'m',harness:'h'}");
  b = JSON.parse(p.ev('JSON.stringify(fedStatsBody())'));
  assert.equal(b.pops.lon, undefined, 'a POP that is down is not in service');
  assert.equal(b.shareCountry, false);
  assert.deepEqual(b.ai, { model: 'm', harness: 'h' });
  // The body is a valid stats record.
  assert.equal(await p.ev("fedCheck({v:1,kind:'stats',key:'" + key('alice').pub + "',t:" + NOW + ",body:fedStatsBody(),sig:'" + 'A'.repeat(86) + "'}," + NOW + ").then(c=>c.error)"), 'bad_sig');
  assert.deepEqual(p.errors, []);
});

test('a slice ranked by the servers: the request carries the filters, two servers merged, the answer kept for offline', async () => {
  const p = fedPage({ registry: SERVERS_JSON });
  const U3 = 'wss://third.example.com', n = p.net.node(URL1), n2 = p.net.node(U3, { server: SERVERS_JSON.servers[1].id, key: 'node3' });
  const A = key('alice').pub, B = key('bob').pub, C = key('carol').pub;
  const row = (k, value, o = {}) => ({ rank: 1, key: k, value, asn: 4200000001, ai: false, ...o });
  n.ranks = (f) => ({ slot: NOW - (NOW % 300), n: 3, rows: [row(B, 5, { ai: true, name: 'Bob Net' }), row(A, 2, { rank: 2 })], me: null });
  n2.ranks = { slot: NOW - (NOW % 300), n: 2, rows: [row(C, 4), row(A, 3, { rank: 2 })], me: null };
  await joinGame(p);
  await p.ev(`fedJoin(${JSON.stringify(U3)})`);
  assert.ok(await until(async () => (await settle(5), p.ev('fedStatus().servers.filter(x=>x.state===\'connected\').length') === 2)));
  const v = JSON.parse(await p.ev("fedRankView({board:'pops',division:'ai',tier1:true,region:{city:'fra'}}).then(v=>JSON.stringify(v))"));
  const ask = n.asks.filter((f) => f.m === 'rank').at(-1);
  assert.deepEqual([ask.board, ask.measure, ask.division, ask.filters, ask.n], ['pops', 'total', 'ai', { cities: ['fra'], tier1: true }, 50]);
  assert.deepEqual(v.rows.map((r) => [r.key, r.value, r.rank]), [[B, 5, 1], [C, 4, 2], [A, 3, 3]], 'merged: alice takes the higher value');
  assert.equal(v.at, null, 'fresh');
  assert.equal(n.asks.filter((f) => f.m === 'board').length, 0);
  // Offline: the last answers, "as of" when they came.
  const at = p.ev('FED.now()');
  n.kill(); n2.kill();
  await settle();
  p.net.advance(60000);
  const v2 = JSON.parse(await p.ev("fedRankView({board:'pops',division:'ai',tier1:true,region:{city:'fra'}}).then(v=>JSON.stringify(v))"));
  assert.deepEqual(v2.rows, v.rows);
  assert.equal(v2.at, at);
  // Another slice was never asked: nothing to show offline.
  assert.deepEqual(JSON.parse(await p.ev("fedRankView({board:'pies'}).then(v=>JSON.stringify(v.rows))")), []);
  assert.deepEqual(p.errors, []);
});

test('the offline cache keeps at most 48 answers, the oldest going first', async () => {
  const p = fedPage();
  p.ev('ACT.start({})');
  for (let i = 0; i < 52; i++) { p.net.t += 1000; await p.ev(`fedRanksPut('u','p','k${i}',{slot:0,n:0,rows:[],me:null})`); }
  const e = JSON.parse(await p.ev("fedGet('kv','ranks').then(o=>JSON.stringify(Object.keys(o.entries)))"));
  assert.equal(e.length, 48);
  assert.equal(e.includes('u p k0'), false);
  assert.equal(e.includes('u p k51'), true);
  assert.deepEqual(p.errors, []);
});

/* ---------- slices: request, checks, merge (pure functions) ---------- */

// Distinct test keys (the last character keeps all-'A' clear of the all-zero key, a weak point that FdK refuses).
const K = (c) => c.repeat(42) + 'w';
const A = K('A'), B = K('B'), C = K('C'), D = K('D'), ME = K('M');
const row = (key, value, o = {}) => ({ rank: 1, key, value, asn: 4200000001, ai: false, ...o });

test('answers are checked before they are shown', () => {
  const { ev, errors } = load();
  const ok = (a) => JSON.parse(ev(`JSON.stringify(fedRanksOk(${JSON.stringify(a)}))`));
  const good = { m: 'ranks', id: 1, slot: 1767398400, n: 2, rows: [row(A, 9, { name: 'Ping Floyd', home: 'DE', cc: 'FR' }), row(B, 4, { rank: 2, ai: true })], me: { rank: null, value: 3 } };
  assert.deepEqual(ok(good).rows[0], { rank: 1, key: A, value: 9, asn: 4200000001, ai: false, name: 'Ping Floyd', home: 'DE', cc: 'FR' });
  for (const bad of [{ ...good, rows: [row('x', 1)] }, { ...good, rows: [row(A, 1.5)] }, { ...good, rows: [row(A, 1, { name: '' })] }, { ...good, rows: [row(A, 1, { home: 'de' })] },
    { ...good, me: { rank: 0, value: 1 } }, { ...good, rows: Array(101).fill(row(A, 1)) }, { ...good, m: 'recs' }])
    assert.equal(ok(bad), null, JSON.stringify(bad).slice(0, 120));
  assert.deepEqual(errors, []);
});

test('all servers merged: rows by key with the higher value, muted and hidden left out, own row ranked in the merge', () => {
  const { ev, errors } = load();
  const merge = (as, drop = []) => JSON.parse(ev(`JSON.stringify(fedRankMerge(${JSON.stringify(as)},${JSON.stringify(ME)},new Set(${JSON.stringify(drop)})))`));
  const s1 = { slot: 1, n: 40, rows: [row(A, 9), row(B, 7, { rank: 2 }), row(ME, 5, { rank: 3 })], me: { rank: 3, value: 5 } };
  const s2 = { slot: 1, n: 3, rows: [row(B, 8), row(C, 6, { rank: 2 }), row(D, 1, { rank: 3 })], me: null };
  let m = merge([s1, s2]);
  assert.deepEqual(m.rows.map((r) => [r.key, r.value, r.rank]), [[A, 9, 1], [B, 8, 2], [C, 6, 3], [ME, 5, 4], [D, 1, 5]], 'B: the higher of 7 and 8');
  assert.deepEqual(m.me, { rank: 4, value: 5 }, 'its place in the merged rows');
  assert.equal(m.n, 40);
  m = merge([s1, s2], [C, A]);
  assert.deepEqual(m.rows.map((r) => r.key), [B, ME, D], 'muted or hidden: gone, the rest ranked again');
  assert.deepEqual(m.me, { rank: 2, value: 5 });
  // Not among the rows: the own row as the first server that has one gives it; not on the board: none.
  m = merge([{ ...s2, me: null }, { slot: 1, n: 90, rows: [row(A, 9)], me: { rank: 77, value: 2 } }]);
  assert.deepEqual(m.me, { rank: 77, value: 2 });
  assert.equal(merge([s2]).me, null);
  assert.equal(merge([null, s2]).rows.length, 3, 'a server with no answer is skipped');
  assert.deepEqual(errors, []);
});
})();

// ─── federation-catalog ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The list of servers (docs/plans/federation.md, "Finding servers"): the registry from the site's servers.json,
// merged with gossip from nodes; registry entries win; either one missing still gives a list; the cache stays.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fedPage, joinGame, settle, until, URL1, NOW, SERVERS_JSON, PL, key, canon, signText, rid } = require('./helpers/fed');

const HOP = SERVERS_JSON.servers[1];
const entry = (s, path, seen) => ({ genesis: s.genesis, chain: s.chain, server: s.server, path, seen });
// Packet Lunch's operators (anna, ben, cleo) sign a newer server record with another description.
function newerPL(desc) {
  const r = { v: 1, kind: 'server', key: key('anna').pub, t: NOW - 100, body: { ...PL.server.body, desc } };
  return { ...r, sigs: ['anna', 'ben'].map((n) => ({ key: key(n).pub, sig: signText(key(n), canon(r)) })).sort((a, b) => (a.key < b.key ? -1 : 1)) };
}
const servers = async (p) => JSON.parse(await p.ev('fedServers().then(l=>JSON.stringify(l))'));

test('gossip fills in, the registry wins on records, bad and expired gossip is dropped', async () => {
  const p = fedPage({ registry: { ...SERVERS_JSON, servers: [PL] } });
  const n = p.net.node(URL1);
  const forged = entry(HOP, [HOP.id], NOW - 10);
  forged.server = { ...HOP.server, body: { ...HOP.server.body, desc: 'Forged' } };
  n.gossip = [entry({ ...PL, server: newerPL('Gossip says hi') }, [PL.id, HOP.id], NOW - 60), entry(HOP, [HOP.id], NOW - 30),
    forged, entry(HOP, [HOP.id, 'x'.repeat(43)], NOW - 604800), entry(HOP, [], NOW)];
  await joinGame(p);
  assert.ok(await until(async () => (await settle(5), (await servers(p)).length === 2)));
  const l = await servers(p);
  const pl = l.find((s) => s.id === PL.id), hop = l.find((s) => s.id === HOP.id);
  assert.equal(pl.source, 'registry');
  assert.equal(pl.desc, PL.server.body.desc, 'the registry\'s description, not gossip\'s');
  assert.equal(pl.seen, NOW - 60);
  assert.deepEqual(pl.path, [PL.id, HOP.id]);
  assert.equal(hop.source, 'gossip');
  assert.equal(hop.seen, NOW - 30);
  assert.equal(hop.desc, HOP.server.body.desc);
  // Gossip is forgotten after 7 days; the registry never expires.
  p.ev(`FED.now=()=>${NOW + 604800}`);
  assert.deepEqual((await servers(p)).map((s) => s.id), [PL.id]);
  assert.deepEqual(p.errors, []);
});

test('no registry (a 404, or offline): gossip alone; and a registry that fails later leaves the cached one', async () => {
  const p = fedPage({ registry: null });
  const n = p.net.node(URL1);
  n.gossip = [entry(HOP, [HOP.id], NOW - 30)];
  await joinGame(p);
  assert.ok(await until(async () => (await settle(5), (await servers(p)).length === 1)));
  assert.equal((await servers(p))[0].source, 'gossip');
  const q = fedPage({ registry: SERVERS_JSON });
  assert.equal(await q.ev('fedCatalogLoad()'), true);
  q.ev('FED.fetch=()=>Promise.reject(new Error("offline"))');
  assert.equal(await q.ev('fedCatalogLoad()'), false);
  assert.equal((await servers(q)).length, 2, 'the cached registry');
  q.ev("FED.fetch=()=>Promise.resolve({ok:true,text:async()=>'{\"v\":1,\"asOf\":0,\"servers\":[{\"id\":\"x\"}]}'})");
  assert.equal(await q.ev('fedCatalogLoad()'), true);
  assert.equal((await servers(q)).length, 0, 'entries that do not check are left out');
  assert.deepEqual(p.errors, []);
  assert.deepEqual(q.errors, []);
});

test('the registry is fetched from the site itself, never from another origin', () => {
  const p = fedPage();
  assert.equal(p.ev('FED.registry'), 'federation/servers.json');
});

// A chain only grows (§8.1, §10.8). Hop Shop's founder dan hands it to erin (dan adds erin, both remove dan). dan's key,
// operator alone at genesis, signs a fork there that adds a node of his, with a newer server record, and gossips it:
// a game that knows Hop Shop by gossip keeps the chain it heard first, and still takes an honest extension.
test('gossip: a fork signed by a former operator never replaces the chain held', async () => {
  const multi = (name, signers, kind, t, body) => {
    const r = { v: 1, kind, key: key(name).pub, t, body };
    return { ...r, sigs: signers.map((n) => ({ key: key(n).pub, sig: signText(key(n), canon(r)) })).sort((a, b) => (a.key < b.key ? -1 : 1)) };
  };
  const mid = (r) => { const { sigs, ...x } = r; return rid(x); };
  const sid = HOP.id, n3 = HOP.server.body.nodes[0], evil = { key: key('mallory').pub, url: 'wss://evil.example.net/fed' };
  const p1 = multi('dan', ['dan'], 'operators', NOW - 3000, { server: sid, prev: sid, action: 'add_operator', target: key('erin').pub });
  const p2 = multi('erin', ['dan', 'erin'], 'operators', NOW - 2900, { server: sid, prev: mid(p1), action: 'remove_operator', target: key('dan').pub });
  const srv = (name, t, head, nodes, ops, desc) => multi(name, [name], 'server', t, { ...HOP.server.body, head, nodes, operators: ops, desc });
  const honest = { genesis: HOP.genesis, chain: [p1, p2], server: srv('erin', NOW - 2800, mid(p2), [n3], [key('erin').pub], 'honest'), path: [sid], seen: NOW - 60 };
  const f1 = multi('dan', ['dan'], 'operators', NOW - 200, { server: sid, prev: sid, action: 'set_node', target: evil.key, url: evil.url });
  const fork = { genesis: HOP.genesis, chain: [f1], server: srv('dan', NOW - 100, mid(f1), [n3, evil].sort((a, b) => (a.key < b.key ? -1 : 1)), [key('dan').pub], 'forged'), path: [sid], seen: NOW - 10 };
  const p = fedPage({ registry: { ...SERVERS_JSON, servers: [PL] } });
  const n = p.net.node(URL1);
  n.gossip = [honest, fork];
  await joinGame(p);
  assert.ok(await until(async () => (await settle(5), (await servers(p)).length === 2)));
  let hop = (await servers(p)).find((s) => s.id === sid);
  assert.deepEqual(hop.nodes.map((x) => x.url), [n3.url], 'the fork\'s node is not listed');
  assert.equal(hop.desc, 'honest');
  assert.equal(hop.seen, NOW - 60, 'a fork does not keep the server alive');
  // erin extends the chain: taken, whatever the t of records elsewhere.
  const p3 = multi('erin', ['erin'], 'operators', NOW - 50, { server: sid, prev: mid(p2), action: 'set_node', target: n3.key, url: 'wss://fourth.example.com' });
  await p.ev(`fedGossip(${JSON.stringify([{ genesis: HOP.genesis, chain: [p1, p2, p3], server: srv('erin', NOW - 40, mid(p3), [{ key: n3.key, url: 'wss://fourth.example.com' }], [key('erin').pub], 'moved'), path: [sid], seen: NOW - 5 }])})`);
  hop = (await servers(p)).find((s) => s.id === sid);
  assert.deepEqual(hop.nodes.map((x) => x.url), ['wss://fourth.example.com']);
  assert.equal(hop.desc, 'moved');
  assert.deepEqual(p.errors, []);
});
})();

// ─── federation-catchup ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Coming back online with a big joined save: a sub backlog pours in page after page. The snapshot of other networks is
// rebuilt once the backlog calms down (not once a second while it pours in), what is kept about each network goes to
// IndexedDB once per page (fedAnnBatch), and the routing the rebuild needs runs in the route worker (afterOff,
// rwRouteOff), not on the page. jsdom has no Worker: a second page plays the route worker, as in day-steps.slow.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const open = (t, seed = 777) => { const h = load({ seed }); t.after(() => h.dom.window.close()); h.dom.window.structuredClone = globalThis.structuredClone; return h; };
// Virtual timers for FED.set: adv(ms) moves the clock and runs what is due.
const CLOCK = `window.__t=0;window.__tm=[];FED.set=(f,ms)=>{const x={f,at:__t+ms};__tm.push(x);return x;};FED.clear=x=>{const i=__tm.indexOf(x);if(i>=0)__tm.splice(i,1);};
  window.adv=ms=>{const end=__t+ms;for(;;){__tm.sort((a,b)=>a.at-b.at);const x=__tm[0];if(!x||x.at>end)break;__tm.shift();__t=x.at;x.f();}__t=end;};
  window.__runs=0;fedPlayRefresh=()=>{__runs++;return Promise.resolve();};`;

test('a backlog pouring in is rebuilt once it calms down, and at least every FEDP_HOLD', (t) => {
  const p = open(t);
  p.ev(CLOCK);
  // Pages with more behind them, one a second for 8 s: nothing yet; the last page then rebuilds 1 s later, once.
  for (let i = 0; i < 8; i++) { p.ev("fedEmit('records',{server:'x',n:256,more:true})"); p.ev('adv(1000)'); }
  assert.equal(p.ev('__runs'), 0, 'held while pages keep coming');
  p.ev("fedEmit('records',{server:'x',n:40,more:false})");
  p.ev('adv(1000)');
  assert.equal(p.ev('__runs'), 1, 'one rebuild for the whole backlog');
  // A backlog whose last page brings nothing new (no event): the calm timer rebuilds it.
  p.ev("fedEmit('records',{server:'x',n:256,more:true})");
  p.ev('adv(FEDP_CALM-1)');
  assert.equal(p.ev('__runs'), 1);
  p.ev('adv(1)');
  assert.equal(p.ev('__runs'), 2, 'rebuilt FEDP_CALM after the last page');
  // A backlog that never ends still gets a rebuild every FEDP_HOLD.
  for (let i = 0; i < 25; i++) { p.ev("fedEmit('records',{server:'x',n:256,more:true})"); p.ev('adv(1000)'); }
  assert.equal(p.ev('__runs'), 3, 'one rebuild in 25 s of pages, at FEDP_HOLD');
  // Live records (no backlog) keep the old pace: 1 s after the first, not pushed back by the next.
  p.ev('adv(FEDP_HOLD)');
  const r0 = p.ev('__runs');
  p.ev("fedEmit('records',{server:'x',n:1})"); p.ev('adv(600)'); p.ev("fedEmit('records',{server:'x',n:1})"); p.ev('adv(400)');
  assert.equal(p.ev('__runs'), r0 + 1);
});

test('a batch reads and writes the ann store through memory and writes it back once', async (t) => {
  const p = open(t);
  await p.ev("fedPut('ann','a',{heard:1,rec:null}).then(()=>fedPut('ann','b',{heard:2,rec:null}))");
  const r = JSON.parse(await p.ev(`(async()=>{const out={};
    await fedAnnBatch(['a','b','c'],async()=>{
      await fedHeard('a',5);await fedDel('ann','b');await fedPut('ann','c',{heard:9,rec:null});
      out.inA=(await fedGet('ann','a')).heard;out.inB=await fedGet('ann','b');out.allIn=(await fedAll('ann')).map(([k,v])=>k+v.heard).sort();
      // Not written yet: the store itself still has the deleted entry. (jsdom has no IndexedDB: the memory fallback
      // hands out its own objects, so a changed entry cannot be told apart there.)
      out.storeB=!!(await fedGet0('ann','b'));
      // A batch inside a batch joins it.
      await fedAnnBatch(['d'],async()=>{await fedPut('ann','d',{heard:3,rec:null});});out.storeD=await fedGet0('ann','d');});
    out.after=(await fedAll('ann')).map(([k,v])=>k+v.heard).sort();out.ab=FEDDB.ab;return JSON.stringify(out);})()`));
  assert.deepEqual(r, { inA: 5, inB: null, allIn: ['a5', 'c9'], storeB: true, storeD: null, after: ['a5', 'c9', 'd3'], ab: null });
});

})();

// ─── federation-cone ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The customer cone board (FEDERATION-PROTOCOL §5.2 cust/up, §10.4): the player networks reachable through a network's
// transit customers, counted only over edges both sides list, with traffic both ways, to networks that joined at least
// 30 days before and were heard in the last 7. The server ranks; a game checks a row from the signed records rankwhy
// shows (fedRankOne, in the federation worker), announces included for their founded.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { load } = require('./harness');
const { fedPage, joinGame, settle, until, URL1, NOW, SERVERS_JSON, PL, rec, rid, key, asn, box, canon, signText } = require('./helpers/fed');

const DAY = 86400, TODAY = Math.floor(NOW / DAY);
const slotOf = (t) => t - (t % 300);

// fedRankOne on hand-made records (already checked): a chain A -> B -> C, with what breaks it.
test('fedRankOne counts the cone over edges both sides list, with traffic both ways, to established networks', () => {
  const { ev, errors } = load();
  const s = slotOf(NOW) - 3600, tr = (...l) => l.map(([k, i, o]) => ({ key: k, in: i, out: o }));
  const r = (id, k, body) => ({ id, key: k, slot: s, t: s + 20, body: { mode: 'normal', pops: { fra: 1 }, traffic: [], tier1: false, shareCountry: false, ...body } });
  const chain = (o = {}) => [
    r('a', 'kA', { cust: ['kB'], traffic: tr(['kB', 100, 100]) }),
    r('b', 'kB', { cust: ['kC'], up: ['kA'], traffic: tr(['kA', 100, o.oneWay ? 0 : 100], ['kC', 50, 50]) }),
    r('c', 'kC', { up: o.noUp ? [] : ['kB'], traffic: tr(['kB', 50, 50]) }),
  ];
  const one = (k, recs, founded, q = {}) => JSON.parse(ev(`JSON.stringify(fedRankOne(${JSON.stringify({ now: NOW, board: 'cone', measure: 'total', division: 'all', exclude: [], cities: null, filters: {}, founded, ...q })},'${k}',${JSON.stringify(recs)},null))`)).value;
  const old = { kA: TODAY - 100, kB: TODAY - 100, kC: TODAY - 100 };
  assert.equal(one('kA', chain(), old), 2);
  assert.equal(one('kB', chain(), old), 1);
  assert.equal(one('kA', chain(), { ...old, kC: TODAY - 29 }), 1, 'a young member does not count');
  assert.equal(one('kA', chain(), { ...old, kB: TODAY - 29 }), 0, 'a young member in the middle cuts the path');
  assert.equal(one('kA', chain({ oneWay: true }), old), 0, 'traffic one way only: the edge does not count');
  assert.equal(one('kA', chain({ noUp: true }), old), 1, 'one side alone counts nothing');
  assert.equal(one('kA', chain(), { kA: 1, kB: TODAY - 100 }), 1, 'no announce: never established');
  assert.equal(one('kA', chain(), old, { exclude: ['kB'] }), 0, 'excluded: no edge leads to it');
  // A silent member: its last record more than 7 days before every slot of the window.
  const silent = chain().map((x) => (x.key === 'kB' ? { ...x, slot: s - 8 * DAY, t: s - 8 * DAY } : x));
  assert.equal(one('kA', silent, old), 0, 'not heard in 7 days: no value, no edge');
  assert.deepEqual(errors, []);
});

// A server's cone row, checked by a game from rankwhy's records (receipts and all) in the federation worker's code.
function rcpt(r, t) {
  const x = { v: 1, kind: 'receipt', key: key('node1').pub, t: slotOf(t), body: { rec: rid(r), server: PL.id } };
  x.sig = signText(key('node1'), canon(x));
  return x;
}
function ann(name, founded) {
  const k = key(name);
  return rec(name, 'announce', NOW - 7200, { name: 'Net ' + name, asn: asn(k.pub), box: box(name), home: 'DE', day: 400, founded, pops: ['fra'], ix: [], cust: 3,
    mix: { content: 300, eyeball: 600, enterprise: 100 }, traffic: { in: 4000, out: 9000 }, policy: 'open', rates: {},
    auto: { peering: 'auto', transit: 'auto', pni: 'review', swap: 'review', consortium: 'review', port: 'auto' } });
}
const A = key('alice').pub, B = key('bob').pub, t0 = NOW - 3600;
const st = (name, body) => rec(name, 'stats', t0, { mode: 'normal', pops: { fra: 1 }, traffic: [], tier1: false, shareCountry: false, ...body });
async function setup(bobFounded, value) {
  const p = fedPage({ registry: SERVERS_JSON });
  const n = p.net.node(URL1);
  const sa = st('alice', { cust: [B], traffic: [{ key: B, in: 300, out: 200 }] }), sb = st('bob', { up: [A], traffic: [{ key: A, in: 200, out: 300 }] });
  // Only the cone board has rows (the HUD's rank chip asks the traffic board, which must not check against cone records).
  n.ranks = (f) => f.board === 'cone' ? { slot: slotOf(NOW), n: 2, rows: [{ rank: 1, key: A, value, asn: asn(A), ai: false }], me: null } : { slot: slotOf(NOW), n: 0, rows: [], me: null };
  n.why = (f) => ({ slot: slotOf(NOW), items: f.key === A ? [{ rec: sa, rcpt: [rcpt(sa, t0)] }, { rec: sb, rcpt: [rcpt(sb, t0)] }, { rec: ann('alice', TODAY - 300), rcpt: [] }, { rec: ann('bob', bobFounded), rcpt: [] }] : [] });
  await joinGame(p);
  assert.ok(await until(async () => (await settle(5), p.ev('fedStatus().state') === 'connected')));
  return { p, n };
}
const check = (p) => p.ev(`(async()=>{const c=FED.live.conns.get(${lit(URL1)}),req=fedRankReq({board:'cone'},[]);
  return fedRankCheck(c,req,fedRanksOk(await fedAskRetry(c,req)));})()`);

test('a cone row checks out from rankwhy\'s records, the customers\' announces giving who is established', async () => {
  const { p, n } = await setup(TODAY - 100, 1);
  assert.equal(await check(p), true);
  assert.ok(n.asks.some((f) => f.m === 'rankwhy' && f.board === 'cone' && f.key === A));
  assert.deepEqual(p.errors, []);
});

test('a cone that counts a newcomer is caught', async () => {
  const { p } = await setup(TODAY - 5, 1);
  assert.equal(await check(p), false, 'bob joined 5 days ago: alice\'s cone is 0, not 1');
  assert.deepEqual(p.errors, []);
});
})();

// ─── federation-local-dial ─────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A server must not make the browser dial into the player's own network or machine: node URLs heard from servers
// (a server's list of nodes to fail over to, servers only heard of through gossip) are dialled only when public, unless
// the player chose a local server themselves (a LAN party), where local addresses are the point. Fake nodes, virtual
// clock: no network.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { fedPage, joinGame, settle, until, URL1, URL2, SERVERS_JSON, PL } = require('./helpers/fed');

const LOCALS = ['wss://10.0.0.7/fed', 'wss://192.168.1.9:8443/fed', 'wss://router.local/fed', 'wss://[fd00::1]/fed', 'wss://127.0.0.1:9/fed', 'wss://169.254.1.1/fed'];
const status = (p) => JSON.parse(p.ev('JSON.stringify(fedStatus())'));

test('failover only goes to public nodes when the server joined is public', async () => {
  const p = fedPage({ registry: SERVERS_JSON });
  p.net.node(URL1);
  await joinGame(p);
  assert.ok(await until(async () => (await settle(5), status(p).state === 'connected')));
  const got = await p.ev(`(async()=>{const c=FED.live.conns.get(${lit(URL1)});await fedLearn(c,[{id:c.srv,nodes:${lit([URL1, ...LOCALS, URL2].map((u) => ({ url: u })))}}]);return JSON.stringify(c.nodes);})()`);
  assert.deepEqual(JSON.parse(got), [URL1, URL2], 'the private, loopback, link-local and .local nodes are left out');
  assert.deepEqual(p.errors, []);
});

test('Join on a server only heard of offers a public node, never a local one; the registry and invites are as they are', () => {
  const p = fedPage();
  p.ev('ACT.start({})');
  const gossip = { id: 'g'.repeat(43), name: 'Heard Of', source: 'gossip', nodes: [{ url: LOCALS[1] }, { url: 'wss://public.example.org/fed' }], operators: [] };
  const onlyLocal = { ...gossip, id: 'h'.repeat(43), nodes: [{ url: LOCALS[0] }] };
  const reg = { id: PL.id, name: 'Packet Lunch', source: 'registry', nodes: PL.server.body.nodes, operators: [] };
  p.ev(`FU.srvs=${JSON.stringify([gossip, onlyLocal, reg])}`);
  assert.equal(p.ev(`fedJoinUrl(FU.srvs[0])`), 'wss://public.example.org/fed');
  assert.equal(p.ev(`fedJoinUrl(FU.srvs[1])`), undefined, 'no node to offer');
  assert.equal(p.ev(`fedJoinUrl(FU.srvs[2])`), PL.server.body.nodes[0].url);
  const card = (i, at) => p.ev(`fuSrvCard(FU.srvs[${i}],S.fed${at ? ',' + lit(at) : ''})`);
  assert.doesNotMatch(card(0), /192\.168\.1\.9/, 'the card\'s Join button');
  assert.match(card(0), /wss:\/\/public\.example\.org\/fed/, 'the card\'s Join button');
  assert.doesNotMatch(card(1), /data-act="fuJoin"/, 'no Join at all for a local-only server heard of');
  assert.match(card(1, LOCALS[0]), /data-act="fuJoin"[^>]*10\.0\.0\.7/, 'an invitation to it (the player\'s own link) still joins');
  // On a LAN server already: local servers heard of there are offered too.
  p.ev(`S.fed=fedNewState();S.fed.servers=['wss://192.168.1.20:8443/fed']`);
  assert.equal(p.ev(`fedJoinUrl(FU.srvs[1])`), LOCALS[0]);
  assert.deepEqual(p.errors, []);
});
})();

// ─── federation-review ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Review findings on the multiplayer client, one regression test each: how connections keep their place and back off
// (§9.3), what IndexedDB keeps per network, and deal rules around renewals, waves, consortium shares and the review
// queue (§10.10). Fake nodes, a virtual clock.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fedPage, joinGame, settle, until, URL1, URL2, NOW, PL_ENTRY, rec, rid, key, asn, box, sealRec } = require('./helpers/fed');

const DAY = 86400;
const AUTO = { peering: 'auto', transit: 'auto', pni: 'review', swap: 'review', consortium: 'review', port: 'auto', wave: 'auto' };
const J = JSON.stringify;
const run = async (p, ms = 1000) => { for (let t = 0; t < ms; t += 250) { p.net.advance(250); await settle(); } };
// A node that records every frame, and lets o[m](ws, frame, node) answer a kind itself (true: instead of the node).
function spy(p, url = URL1, o = {}) {
  const n = p.net.node(url); n.got = []; const take = n.take.bind(n);
  n.take = (ws, text) => { const f = JSON.parse(text); n.got.push(f); if (o[f.m] && o[f.m](ws, f, n)) return; take(ws, text); };
  return n;
}
function ann(name, over = {}, t = NOW - 60) {
  const k = key(name);
  return rec(name, 'announce', t, { name: over.name || 'Ping Floyd', asn: asn(k.pub), box: box(name), home: 'DE', day: 400, founded: 20000, pops: ['fra', 'ams', 'lon'], ix: ['fra', 'ams'], cust: 30,
    mix: { content: 600, eyeball: 300, enterprise: 100 }, traffic: { in: 40000, out: 90000 }, policy: 'open', rates: {}, auto: AUTO, ...over });
}
const json = (p, x) => JSON.parse(p.ev(`JSON.stringify(${x})`));
async function game(feed, setup) {
  const p = fedPage(), n = p.net.node(URL1);
  n.feed = feed.map((r) => ({ rec: r, rcpt: [] }));
  assert.equal(await joinGame(p), null);
  p.ev('S.fed.joined-=100');
  p.ev("S.cash=1e8;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buildPop({city:'ams'});" + (setup || ''));
  assert.ok(await until(async () => (await settle(5), p.ev('fedStatus().state') === 'connected')), 'connected');
  const nets = feed.filter((r) => r.kind === 'announce').length;
  const ready = `!!(S.fedn&&S.fedn.nets.length===${nets}&&S.fedp&&S.fedp.mine.length&&S.fedp.leakD)`;
  for (let i = 0; i < 60 && !p.ev(ready); i++) { p.net.advance(1000); await until(async () => (await settle(5), p.ev(ready)), 300); }
  assert.ok(p.ev(ready), 'players built, terms announced');
  await p.ev('fedPlayRefresh()');
  await settle(10);
  return { p, n };
}
// The node's next sync sends recs: every socket drops, and the game reconnects (waiting out its back-off).
async function resync(p, n, recs) {
  n.feed = recs.map((r) => ({ rec: r, rcpt: [] }));
  for (const ws of n.socks) ws.drop();
  await settle(10);
  for (let i = 0; i < 40 && p.ev('fedStatus().state') !== 'connected' || i < 1; i++) { p.net.advance(2500); await settle(20); }
}
// Selling transit under review: the card is announced, an offer from alice waits, the seller accepts it.
async function sellTransit(mode = 'review') {
  const { p, n } = await game([ann('alice')]);
  p.ev(`fedTermsApply({pol:'open',rates:{transit:{perGbps:1,commit:[],term:30}},auto:{transit:'${mode}'}})`);
  assert.ok(await until(async () => (await settle(5), p.ev('!!(S.fedp.mine[0]&&S.fedp.mine[0].body.rates.transit)'))), 'card announced');
  const mine = json(p, 'S.fedp.mine[0]'), to = p.ev('S.fed.key.pub');
  const terms = { mbps: 10000, perGbps: mine.body.rates.transit.perGbps, term: 30, at: ['fra'] };
  const offer = (dt, renews) => sealRec('alice', 'offer', p.net.now() + dt, { to, deal: 'transit', basis: mine.id, terms, ...(renews ? { renews } : {}) }, to, mine.body.box);
  return { p, n, offer };
}

/* ---------- connections and what IndexedDB keeps ---------- */

test('C1: sync cursors are kept per network, so another save on this device does not skip this one\'s deals', async () => {
  const REG = { asOf: NOW - (NOW % DAY), at: NOW, servers: [PL_ENTRY] };
  const p = fedPage(), n = spy(p);
  await p.ev(`fedPut('kv','registry',${J(REG)})`);
  assert.equal(await p.ev(`fedOpKeySet(${J(key('anna').seed)})`), true);
  await joinGame(p); await run(p, 3000);
  const pub1 = p.ev('S.fed.key.pub');
  assert.equal(await p.ev(`fedGet('kv',${J('cursor:' + URL1 + '#' + pub1)})`), 'c1');
  assert.deepEqual(Object.keys(await p.ev("fedGet('kv','vcursors')") || {}), [URL1 + '#' + pub1], 'vote cursors too');
  const from = n.got.length;
  await joinGame(p); await run(p, 3000);
  assert.notEqual(p.ev('S.fed.key.pub'), pub1, 'a second network');
  const subs = n.got.slice(from).filter((f) => f.m === 'sub');
  assert.equal(subs.find((f) => f.kinds.includes('offer')).since, '', 'it syncs from the start');
  assert.equal(subs.find((f) => f.kinds.includes('shun')).since, '', 'and its votes from the start');
});

test('C2: when the node does not take this network\'s auth, the game does not subscribe and tries again later', async () => {
  const p = fedPage(), n = spy(p, URL1, { auth: (ws, f, node) => { node.send(ws, { m: 'err', id: f.id, code: 'internal' }); return true; } });
  await joinGame(p); await run(p, 1000);
  assert.equal(n.got.filter((f) => f.m === 'sub').length, 0, 'no sub without this network proved');
  assert.equal(await p.ev(`fedGet('kv',${J('cursor:' + URL1 + '#')}+S.fed.key.pub)`), null, 'no cursor kept');
  const h = n.hellos; await run(p, 10000);
  assert.ok(n.hellos > h, 'it reconnects');
  assert.equal(n.got.filter((f) => f.m === 'sub').length, 0);
});

test('C3: a node that hangs up right after the sub is not redialled every two seconds', async () => {
  const p = fedPage(), n = spy(p, URL1, { sub: (ws, f, node) => { node.net.later(() => ws.drop()); return true; } });
  await joinGame(p); await run(p, 1000);
  const h0 = n.hellos; await run(p, 60000);
  assert.ok(n.hellos - h0 <= 10, `backs off (${n.hellos - h0} hellos in a minute; every two seconds would be 30)`);
});

test('C4: a sealed deal waiting for its sender\'s announce survives a reload and opens once the announce comes', async () => {
  const { p, n } = await game([ann('alice')]);
  const mine = json(p, 'S.fedp.mine[0]'), to = p.ev('S.fed.key.pub');
  const o = sealRec('bob', 'offer', p.net.now(), { to, deal: 'peering', basis: mine.id, terms: { at: ['fra'], via: 'ix' } }, to, mine.body.box);
  await resync(p, n, [o]);
  assert.ok(await until(async () => (await settle(5), (await p.ev(`fedGet('kv','dpend#'+S.fed.key.pub)`) || []).length === 1)), 'kept in IndexedDB');
  // A reload: the memory is gone, the session starts again.
  p.ev('fedStop();FED.dpend=[];window.__dl=[];fedOn("deal",e=>__dl.push(e.id));fedWake();');
  await resync(p, n, [ann('bob', { name: 'Bob Net' }, p.net.now() - 30)]);
  assert.ok(await until(async () => (await settle(5), p.ev('__dl.length') === 1)), 'the deal opened');
  assert.equal(p.ev('__dl[0]'), rid(o));
  assert.equal((await p.ev(`fedGet('kv','dpend#'+S.fed.key.pub)`)).length, 0, 'and left the store');
});

test('C4: pending deals are capped per network, oldest first, and expire after 30 days', async () => {
  const { p } = await game([ann('alice')]);
  const r = await p.ev(`(async()=>{const f=S.fed;for(let i=0;i<300;i++)await fedDealIn(f,{rec:{v:1,kind:'offer',key:'${key('zed').pub}',t:${NOW}+i,body:{to:f.key.pub,enc:'x'}},id:'p'+i,slot:0,server:'s'});
    const o=await fedGet('kv','dpend#'+f.key.pub);return o.length+' '+o[0].id;})()`);
  assert.equal(r, '256 p44');
  p.ev(`FED.now=()=>${NOW + 31 * DAY}`);
  await p.ev('fedDealRetry(S.fed)');
  assert.equal((await p.ev(`fedGet('kv','dpend#'+S.fed.key.pub)`)).length, 0);
});

test('C5: offline boards show this network\'s own row, never another save\'s', async () => {
  const p = fedPage(), n = p.net.node(URL1);
  n.ranks = { slot: 0, n: 1, rows: [], me: { rank: 7, value: 1234 } };
  await joinGame(p); await run(p, 2000);
  assert.equal((await p.ev('fedRankView({board:"pops"})')).me.rank, 7);
  await run(p, 1000);
  n.kill(); await joinGame(p); await run(p, 2000);
  const v = await p.ev('fedRankView({board:"pops"})');
  assert.equal(v.me, null);
});

test('C6: a record taken by the servers left leaves the queue; replaced records leave no trace', async () => {
  const p = fedPage(), n2 = p.net.node(URL2); p.net.node(URL1); n2.up = false;
  await joinGame(p, URL1); await p.ev(`fedJoin(${J(URL2)})`); await run(p, 3000);
  await p.ev("(async()=>{const r=await fedSignMine('leave',{});fedQueue(r);})()"); await run(p, 2000);
  assert.ok(p.ev("S.fed.out.some(r=>r.kind==='leave')"), 'waits for the second server');
  const s1 = await p.ev("(async()=>{const r=await fedSignRec(S.fed.key.priv,'stats',fedStatsBody(),fedNow());fedQueue(r);return fedRid(r);})()");
  await run(p, 2000);
  assert.ok(p.ev(`FED.sent.has(${J(s1)})`), 'taken by one server');
  await p.ev("(async()=>{const r=await fedSignRec(S.fed.key.priv,'stats',{...fedStatsBody(),pies:7},fedNow()+1);fedQueue(r);})()");
  assert.equal(p.ev(`FED.sent.has(${J(s1)})`), false, 'the replaced stats leaves FED.sent');
  await p.ev(`fedLeave(${J(URL2)})`); await run(p, 2000);
  await p.ev("(async()=>{const r=await fedSignRec(S.fed.key.priv,'stats',fedStatsBody(),fedNow()+2);fedQueue(r);})()"); await run(p, 3000);
  assert.equal(p.ev('S.fed.servers.join()'), URL1);
  assert.equal(p.ev("S.fed.out.map(r=>r.kind).join()"), '', 'nothing left waiting');
});

test('C7: a new announce replaces the queued one even when the queue is full', async () => {
  const p = fedPage(); p.ev('ACT.start({})');
  const r = p.ev(`(()=>{const f=fedNewState();f.out=[{kind:'announce',key:'k',t:1,body:{n:0}}];for(let i=0;i<64;i++)f.out.push({kind:'offer',key:'k',t:1,body:{n:i}});
    const ok=fedQueue({kind:'announce',key:'k',t:2,body:{n:1}},f);return ok+' '+f.out.filter(x=>x.kind==='announce').map(x=>x.t).join()+' '+f.out.length;})()`);
  assert.equal(r, 'true 2 65');
  const b = p.ev(`(()=>{const f=fedNewState();f.out=[];for(let i=0;i<64;i++)f.out.push({kind:'offer',key:'k',t:1,body:{n:i}});return fedQueue({kind:'offer',key:'k',t:2,body:{n:99}},f);})()`);
  assert.equal(b, false, 'offers are still refused when full');
});

/* ---------- gameplay ---------- */

test('G1: a save with many ended deals keeps its running ones on load, and ended ones are pruned as deals are added', async () => {
  const p = fedPage(); p.ev('ACT.start({})');
  const k = key('alice').pub;
  const r = p.ev(`(()=>{const B='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',id=i=>B[i>>6]+B[i&63]+'A'.repeat(41);
    const mk=(i,st)=>({id:id(i),deal:'peering',key:'${k}',name:'A',asn:1,start:1,end:null,terms:{at:['fra'],via:'ix'},role:'peer',st,on:st==='run',rep:0,why:st==='over'?'term':'',ai:false});
    const deals=[];for(let i=0;i<300;i++)deals.push(mk(i,'over'));deals.push(mk(300,'run'));deals.push(mk(301,'wait'));
    const s={day:0,fed:{key:{pub:'${k}'},servers:[],deals}};fedSanitize(s);
    const L=s.fed.deals,f={deals:L.slice()};fedDealAdd(f,mk(400,'wait'));
    return [L.length,L.filter(d=>d.st!=='over').length,L[0].id,L.findIndex(d=>d.st==='run'),f.deals.length,f.deals[f.deals.length-1].id,f.deals[0].id].join(' ');})()`);
  const id = (i) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[i >> 6] + 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[i & 63] + 'A'.repeat(41);
  // 256 kept: the two running or waiting, then the newest 254 ended (46 to 299), in their order.
  assert.equal(r, ['256', '2', id(46), '254', '256', id(400), id(47)].join(' '));
});

test('G2: a seller books one renewal of a deal, and declines a second', async () => {
  const { p, n, offer } = await sellTransit('auto');
  const o1 = offer(0);
  await resync(p, n, [o1]);
  assert.ok(await until(async () => (await settle(5), p.ev('S.fed.deals.length') === 1)));
  p.ev('window.__ans=[];{const A=fedAnswer;fedAnswer=(s,r,id,why)=>{__ans.push([id,why]);return A(s,r,id,why);};}');
  const o2 = offer(5, rid(o1)), o3 = offer(9, rid(o1));
  await resync(p, n, [o2, o3]);
  assert.ok(await until(async () => (await settle(5), p.ev('__ans.length') === 1)));
  assert.equal(p.ev('S.fed.deals.length'), 2, 'one renewal booked');
  assert.equal(p.ev('__ans[0][0]'), rid(o3), 'the second is declined');
});

test('G3: a renewal accepted under review starts when the renewed deal ends (seller)', async () => {
  const { p, n, offer } = await sellTransit('review');
  const o1 = offer(0);
  await resync(p, n, [o1]);
  assert.ok(await until(async () => (await settle(5), p.ev('S.fedp.rq.length') === 1)));
  assert.equal(await p.ev(`fedAcceptRq('${rid(o1)}')`), null);
  const o2 = offer(5, rid(o1));
  await resync(p, n, [o2]);
  assert.ok(await until(async () => (await settle(5), p.ev('S.fedp.rq.length') === 1)));
  assert.equal(await p.ev(`fedAcceptRq('${rid(o2)}')`), null);
  const [a, b] = json(p, 'S.fed.deals');
  assert.equal(b.start, a.end, 'the renewal starts at the old end');
  assert.equal(b.end, a.end + 30 * DAY);
  p.ev('fedDealsOn(S,fedNow())');
  assert.equal(p.ev('S.fed.deals.filter(d=>d.on).length'), 1, 'only one bills now');
});

const LIT = "S.links.push({id:'D1',a:'ams',b:'fra',kind:'df',own:true,sys:'cl',ch:['zr4'],km:Math.round(kmBetween('ams','fra')*1.05),ready:0,day:0,cut:0,mo:100,trench:'own:D1',pairs:1});compute();";
async function sellWave(mode) {
  const { p, n } = await game([ann('alice')], LIT);
  p.ev(`fedTermsApply({pol:'open',rates:{wave:{routes:[{a:'ams',b:'fra'}],sizes:[{gbps:400,monthly:1e9}],term:90}},auto:{wave:'${mode}'}})`);
  assert.ok(await until(async () => (await settle(5), p.ev('!!(S.fedp.mine[0]&&S.fedp.mine[0].body.rates.wave)'))));
  const mine = json(p, 'S.fedp.mine[0]'), to = p.ev('S.fed.key.pub'), ceil = p.ev("fedWaveCeil('ams','fra',400)");
  const terms = { a: 'ams', b: 'fra', gbps: 400, monthly: ceil, term: 90 };
  const offer = (dt, renews) => sealRec('alice', 'offer', p.net.now() + dt, { to, deal: 'wave', basis: mine.id, terms, ...(renews ? { renews } : {}) }, to, mine.body.box);
  return { p, n, offer };
}

test('G4: renewing a wave on a full route counts the room of the wave it replaces (review)', async () => {
  const { p, n, offer } = await sellWave('review');
  const o1 = offer(0);
  await resync(p, n, [o1]);
  assert.ok(await until(async () => (await settle(5), p.ev('S.fedp.rq.length') === 1)));
  assert.equal(await p.ev(`fedAcceptRq('${rid(o1)}')`), null);
  p.ev('compute()');
  assert.equal(p.ev("fedWaveRoom('ams','fra',400)"), false, 'the route is full');
  const o2 = offer(5, rid(o1));
  await resync(p, n, [o2]);
  assert.ok(await until(async () => (await settle(5), p.ev('S.fedp.rq.length') === 1)));
  assert.equal(await p.ev(`fedAcceptRq('${rid(o2)}')`), null);
  assert.equal(p.ev('S.fed.deals.length'), 2);
});

test('G5: a consortium project with a share under the honest price costs the honest price', async () => {
  const { p, n } = await game([ann('alice')], "ACT.buildPop({city:'nyc'});");
  const o = rec('alice', 'offer', p.net.now(), { deal: 'consortium', terms: { name: 'Free Tube', a: 'ams', b: 'nyc', members: 2, share: 0, pairs: 16 } });
  await resync(p, n, [o]);
  assert.ok(await until(async () => (await settle(5), p.ev('S.fedp.cons.length') === 1)));
  const honest = p.ev("fedConsShare('ams','nyc',16)");
  assert.ok(honest > 0);
  assert.equal(p.ev('S.fedp.cons[0].sh'), honest, 'shown at the honest price');
  const c0 = p.ev('S.cash');
  // Funded at once (two members): the first fibre's goal pays its reward in the same step.
  assert.equal(await p.ev(`fedConsJoin('${rid(o)}')`), null);
  assert.equal(c0 - p.ev('S.cash'), honest - 10000, 'and charged it (less the goal reward)');
  assert.equal(p.ev('S.links.find(l=>l.seat).paid'), honest);
  // A project kept by an older game at a lower share is charged the honest price when funded.
  p.ev(`S.fedp.cons.push({id:'x'.repeat(43),k:'${key('alice').pub}',name:'Old',a:'ams',b:'nyc',m:2,sh:0,pr:16,sg:['${key('alice').pub}'],t:${NOW},st:'open',me:false})`);
  p.ev('S.cash=1e9');
  const c1 = p.ev('S.cash');
  assert.equal(await p.ev(`fedConsJoin('${'x'.repeat(43)}')`), null);
  assert.equal(c1 - p.ev('S.cash'), honest);
});

test('G6: a review queue declines the offers it lets go, so their sender is not left waiting', async () => {
  const { p, n } = await game([ann('alice')]);
  p.ev("fedTermsApply({pol:'open',rates:{},auto:{peering:'review'}})");
  assert.ok(await until(async () => (await settle(5), p.ev("S.fedp.mine[0]&&S.fedp.mine[0].body.auto.peering==='review'"))));
  const mine = json(p, 'S.fedp.mine[0]'), to = p.ev('S.fed.key.pub');
  const offers = [];
  for (let i = 0; i < 33; i++) offers.push(sealRec('alice', 'offer', p.net.now() + i, { to, deal: 'peering', basis: mine.id, terms: { at: ['fra'], via: 'ix' } }, to, mine.body.box));
  p.ev('window.__ans=[];{const A=fedAnswer;fedAnswer=(s,r,id,why)=>{__ans.push([id,why]);return A(s,r,id,why);};}');
  await resync(p, n, offers);
  // One requester keeps FEDP_RQ_PER (4) waiting, its newest; each one let go is declined.
  assert.ok(await until(async () => (await settle(5), p.ev('S.fedp.rq.length') === 4 && p.ev('__ans.length') === 29)));
  assert.deepEqual(json(p, '__ans.map(a=>a[1])'), Array(29).fill('declined'));
  assert.deepEqual(new Set(json(p, '__ans.map(a=>a[0])')), new Set(offers.slice(0, 29).map(rid)));
  assert.equal(p.ev(`S.fedp.rq.some(q=>q.id===${J(rid(offers[0]))})`), false);
  assert.equal(p.ev(`S.fedp.rq.some(q=>q.id===${J(rid(offers[32]))})`), true);
});

test('G8: policy and request modes are checked against their lists, not any key of an object', async () => {
  const { p } = await game([ann('alice')]);
  p.ev("fedTermsApply({pol:'open'})");
  p.ev("fedTermsApply({pol:'constructor'})");
  assert.equal(p.ev('S.fedp.pol'), 'open');
  p.ev("UI.fpDraft=null;fedTermsEdit('pol','toString');fedTermsEdit('a.peering','constructor')");
  assert.equal(p.ev('UI.fpDraft.pol'), 'open');
  assert.equal(p.ev("['auto','review','decline'].includes(UI.fpDraft.auto.peering)"), true);
  // A deal ended for a reason this version does not know (a save from elsewhere) still shows a state.
  p.ev("S.fed.deals.push({id:'y'.repeat(43),deal:'peering',key:'" + key('alice').pub + "',name:'A',asn:1,start:1,end:null,terms:{at:['fra'],via:'ix'},role:'peer',st:'over',on:false,rep:0,why:'constructor',ai:false})");
  assert.equal(typeof p.ev('fedDealState(S.fed.deals[S.fed.deals.length-1])'), 'string');
  assert.doesNotMatch(p.ev('fedDealState(S.fed.deals[S.fed.deals.length-1])'), /function|native/);
  assert.deepEqual(p.errors, []);
});
})();

// ─── federation-verify ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Rows a server ranks are checked (FEDERATION-PROTOCOL 9.5 rankwhy): the game asks for the signed records behind its
// own row and one row picked at random, works the value out itself and compares. An honest server passes; one that
// lies about a value or about the own row is caught, left out of the boards for a day, and named in the sheet.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { fedPage, joinGame, settle, until, URL1, NOW, SERVERS_JSON, PL, rec, rid, key, canon, signText } = require('./helpers/fed');

const slotOf = (t) => t - (t % 300);
function rcpt(r, t) {
  const x = { v: 1, kind: 'receipt', key: key('node1').pub, t: slotOf(t), body: { rec: rid(r), server: PL.id } };
  x.sig = signText(key('node1'), canon(x));
  return x;
}
const stats = (name, t, pops) => rec(name, 'stats', t, { mode: 'normal', pops, traffic: [], tier1: false, shareCountry: false });
const t0 = NOW - 3600, A = key('alice').pub, B = key('bob').pub;
const recs = { [A]: stats('alice', t0, { fra: 2 }), [B]: stats('bob', t0, { fra: 5 }) };
const row = (k, value, rank) => ({ rank, key: k, value, asn: 4200000001, ai: false });

async function setup(ranks) {
  const p = fedPage({ registry: SERVERS_JSON });
  const n = p.net.node(URL1);
  n.ranks = ranks;
  n.why = (f) => ({ slot: slotOf(NOW), items: recs[f.key] ? [{ rec: recs[f.key], rcpt: [rcpt(recs[f.key], t0)] }] : [] });
  await joinGame(p);
  assert.ok(await until(async () => (await settle(5), p.ev('fedStatus().state') === 'connected')));
  // The HUD's rank chip asks once on connecting (and its answer is spot-checked too): let it finish, then count afresh.
  assert.ok(await until(async () => (await settle(5), p.ev('FUR.at>0&&!FUR.busy&&!(FED.vb&&FED.vb.size)'))));
  await settle(20);
  n.asks.length = 0;
  p.ev('FED.bad={}');
  await p.ev("fedPut('kv','untrusted',{})");
  return { p, n };
}
const check = (p) => p.ev(`(async()=>{const c=FED.live.conns.get(${lit(URL1)}),req=fedRankReq({board:'pops'},[]);
  return fedRankCheck(c,req,fedRanksOk(await fedAskRetry(c,req)));})()`);
const bad = (p) => p.ev("fedUntrusted().then(b=>JSON.stringify(Object.values(b).map(x=>x.srv)))").then(JSON.parse);

test('an honest ranking passes: the own row and a row picked at random match their records', async () => {
  const { p, n } = await setup({ slot: slotOf(NOW), n: 2, rows: [row(B, 5, 1), row(A, 2, 2)], me: null });
  assert.equal(await check(p), true);
  assert.deepEqual(n.asks.filter((f) => f.m === 'rankwhy').map((f) => f.key).sort(), [A, p.ev('S.fed.key.pub')].sort(), 'the own row and alice (the pick)');
  assert.deepEqual(await bad(p), []);
  assert.deepEqual(p.errors, []);
});

test('a value that does not match its records is caught: the server is left out and named', async () => {
  const { p, n } = await setup({ slot: slotOf(NOW), n: 2, rows: [row(B, 5, 1), row(A, 3, 2)], me: null });
  assert.equal(await check(p), false);
  assert.equal(n.asks.filter((f) => f.m === 'rank').length, 2, 'asked again before blaming it');
  assert.deepEqual(await bad(p), [PL.id]);
  const v = JSON.parse(await p.ev("fedRankView({board:'pops'}).then(v=>JSON.stringify(v))"));
  assert.deepEqual([v.rows, v.untrusted], [[], [PL.id]], 'its rows are left out');
  p.ev("ACT.fuOpen({v:'boards'})");
  for (let i = 0; i < 20 && !/does not match its records/.test(p.ev("$('modalCard').textContent")); i++) await settle(10);
  assert.match(p.ev("$('modalCard').textContent"), /Packet Lunch sent a ranking that does not match its records/);
  // Kept for a day, then trusted again.
  p.ev('FED.bad=null');
  assert.deepEqual(await bad(p), [PL.id], 'kept in IndexedDB');
  p.net.t += 86401 * 1000;
  assert.deepEqual(await bad(p), []);
  assert.deepEqual(p.errors, []);
});

test('a lie about the own row is caught: ranked while it has no records', async () => {
  const { p } = await setup({ slot: slotOf(NOW), n: 2, rows: [row(B, 5, 1), row(A, 2, 2)], me: { rank: 1, value: 9 } });
  assert.equal(await check(p), false);
  assert.deepEqual(await bad(p), [PL.id]);
  assert.deepEqual(p.errors, []);
});

})();
