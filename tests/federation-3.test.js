// Multiplayer federation: servers, gossip, trust, deals, waves and its screens. (part 3 of 5)
// One block per area, each in a function of its own so their names never clash.

// ─── fed-leave ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Leaving multiplayer takes the other players' networks with it (#450): a save that left (or never could stay joined)
// does not keep asking for traffic to players it can no longer reach, so 100% reach and happy customers come back.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const KEYS = 'abcdefgh'.split('').map(c => c + 'bcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQ');
const net = (k, i) => `{k:${JSON.stringify(k)},name:'Player ${i}',asn:${64512 + i},home:'FR',pops:['par'],ix:[],mix:[300,300,400],tr:5e6,cust:3,pol:'open',q:1000,st:'active',ai:false,t1:true,bid:'',at:1}`;

// A transit-free Tier 1 in Frankfurt reaching every computer-run network, joined to a server, next to eight player
// Tier 1s no cone carries (so they are unreachable and cost the customer service).
function setup() {
  const p = load();
  const { ev } = p;
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=6;for(const g of GOALS)S.done[g.id]=0;delete S.done.t1;ACT.launchBB({city:'fra'});S.pops.fra.bb.d=20");
  ev("S.transit=[];S.ixp={};S.peers={};S.pni=[];S.grace=null;for(const n of t1Need())S.pni.push({id:'p'+n.id,net:n.id,city:'fra',tier:2});compute()");
  ev("for(const n of NETS)if(!R.reachable[n.id])S.pni.push({id:'i'+n.id,net:n.id,city:'fra',tier:2});compute()");
  ev(`S.fed=fedNewState();S.fed.on=true;S.fed.servers=['wss://fed.example.org/fed'];S.fedn=fednClean({nets:[${KEYS.map(net).join(',')}]});S.fedLw=true;compute()`);
  ev("S.biz.push({id:'h',name:'Host',type:'host',city:'fra',bw:1,rate:100,reqs:[],mood:80,day:0,since:-100});compute()");
  assert.ok(ev('fedLost()') > 0.05, 'joined: the players are out of reach');
  assert.ok(ev("bizSf(S.biz.find(b=>b.id==='h'))") < 0.95, 'joined: the customer is short');
  return p;
}
const solo = (ev) => {
  assert.equal(ev('S.fedn'), null, 'the players\' networks are gone');
  assert.equal(ev('S.fedLw'), false, 'the NOC warning is cleared');
  assert.equal(ev('NETS.filter(n=>n.fed).length'), 0);
  assert.equal(ev('fedLost()'), 0);
  assert.ok(ev("bizSf(S.biz.find(b=>b.id==='h'))") > 0.999, 'the customer is served in full again');
  assert.ok(ev('R.reach') > 0.999, '100% reach');
};

test('leaving the last server drops the players\' networks; leaving one of two keeps them', () => {
  const { ev, errors } = setup();
  ev("S.fed.servers.push('wss://two.example.org/fed');ACT.fedLeave({url:'wss://two.example.org/fed'});compute()");
  assert.equal(ev('S.fed.on'), true, 'still joined to one server');
  assert.equal(ev('S.fedn.nets.length'), 8, 'still playing with the others');
  ev('ACT.fedLeave({});compute()');
  assert.equal(ev('S.fed.on'), false);
  solo(ev);
  for (let d = 0; d < 3; d++) ev('dayTick()');
  solo(ev);
  assert.deepEqual(errors, []);
});

test('a save that left before this fix (multiplayer off, networks kept) loads repaired', () => {
  const { ev, errors } = setup();
  ev('S.fed.on=false;S.fed.servers=[];save(true)');
  const txt = ev('JSON.stringify(packSave(S))');
  // The warning flag goes with the next day's look (fedLostDay), as for any save with no players left out.
  ev(`S=migrate(JSON.parse(${JSON.stringify(txt)}));compute();fedLostDay()`);
  solo(ev);
  // A joined save keeps its neighbours (offline, it routes the same): only "off" drops them.
  const p = setup();
  p.ev('S.fed.key=null;S.fed.on=true');
  const kept = p.ev(`(()=>{const s=JSON.parse(JSON.stringify(packSave(S)));s.fed.on=true;fedpSanitize(s);return s.fedn&&s.fedn.nets.length;})()`);
  assert.equal(kept, 8);
  assert.deepEqual(errors, []);
  assert.deepEqual(p.errors, []);
});

})();

// ─── fed-ux ────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Multimode screens, compact (95-modals/47-49-fed-*.js, 94-dashboard/92-fedplay.js): the sheet says where you stand
// and what waits for an answer (Accept and Decline per request, the terms on a tap), settings fold away once joined,
// the server list leads with a recommended server and folds servers only heard of, the boards show a short first page
// with the own row in it or pinned, the looking glass and the players card show a first page. Local state only: the
// federation's reads are replaced by fixed answers, so nothing here opens a socket or reads a server.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const crypto = require('node:crypto');
const { load } = require('./harness');

// Keys that pass the record checks, the same every run.
const K = (n) => crypto.createHash('sha256').update('fed-ux ' + n).digest('base64url');
const NAMES = Array.from({ length: 52 }, (_, i) => 'Player Net ' + i);
const STUBS = `(()=>{const now=FED.now(),K=${lit(NAMES.map((n, i) => K(i)))},U1='wss://a.example/fed',U2='wss://b.example/fed';
  const SRVS=[{id:'sA',name:'Packet Lunch',source:'registry',sync:'open',nodes:[{url:U1,key:${lit(K('nA'))}}],operators:[${lit(K('oA'))}],langs:['en'],noLogs:true,desc:'',answered:now-60},
    {id:'sB',name:'Hop Shop',source:'registry',sync:'open',nodes:[{url:U2,key:${lit(K('nB'))}}],operators:[${lit(K('oB'))}],langs:['fr'],noLogs:false,desc:'',answered:now-3600},
    {id:'sC',name:'Lag Lagoon',source:'registry',sync:'selective',nodes:[{url:'wss://c.example/fed',key:${lit(K('nC'))}}],operators:[${lit(K('oC'))}],langs:['it'],noLogs:false,desc:'',answered:now-86400},
    {id:'sE',name:'Ping Pong Palace',source:'gossip',sync:'open',nodes:[{url:'wss://e.example/fed',key:${lit(K('nE'))}}],operators:[${lit(K('oE'))}],langs:[],noLogs:false,desc:'',seen:now-60}];
  const N=${lit(NAMES)}.map((name,i)=>({key:K[i],name,asn:4200000100+i,home:'DE'}));
  window.UX={SRVS,N,U1,U2,slice:null};FU.can=true;FED.set=()=>0;FED.clear=()=>{};// no timers: nothing refreshes on its own
  Object.assign(window,{fedServers:async()=>SRVS.slice(),fedOpKey:async()=>null,fedGet:async()=>null,fedVotesTidy:async()=>{},fedShunned:async()=>[],fedHides:async()=>null,
    fedExclInfo:async()=>({shunned:false,confirmed:false,servers:[],reasons:[]}),fedAsn:async()=>4200000999,fedCatalogLoad:async()=>true,fedNetsStats:async()=>new Map(),
    fedWake:()=>{},fedPlayRefresh:async()=>{},fedPlayRun:async()=>{},fedRankView:async()=>UX.slice,
    fedNetworks:async()=>N.slice(0,30).map(n=>({key:n.key,srv:['sA'],quiet:{state:'active',factor:1000},rec:{t:now,body:{name:n.name,asn:n.asn,home:'DE',policy:'open',pops:['fra'],ix:['fra'],cust:1,day:10}}}))});})()`;

// A joined game (two servers, one connected), 8 players in play, `rq` requests to review and `out` of its own waiting,
// and a board of 50 rows with this network at `rank`.
function joined(o = {}) {
  const p = load();
  p.ev("ACT.start({});S.cash=1e8;ACT.launchBB({city:'fra'})");
  p.ev(STUBS);
  p.ev(`(()=>{const now=FED.now(),me=${lit(K('me'))},rank=${o.rank || 63};
    S.fed={...fedNewState(),on:true,key:{pub:me,priv:${lit(K('priv'))}},servers:[UX.U1,UX.U2],joined:Math.floor(now/86400)-40,deals:[]};
    FED.live={fed:S.fed,conns:new Map()};FED.st={[UX.U1]:{state:'connected',since:now-60,server:'sA',node:UX.U1},[UX.U2]:{state:'offline',since:now-600,server:'sB',node:UX.U2}};
    const rows=UX.N.slice(0,50).map((n,i)=>({key:n.key,rank:i+1,value:5e6-i*1000,asn:n.asn,name:n.name,home:'DE'}));
    if(rank<=50)rows[rank-1]={...rows[rank-1],key:me,name:S.name};
    UX.slice={rows,me:{rank,value:rank<=50?rows[rank-1].value:900},n:300,at:null,untrusted:[]};
    S.fedn={h:'ux',nets:UX.N.slice(0,8).map((n,i)=>({k:n.key,name:n.name,asn:n.asn,home:'DE',pops:['fra'],ix:['fra'],mix:[300,600,100],tr:1000*(i+1),cust:1,pol:'open',q:1000,st:'active',ai:false,t1:false,bid:'b'+i,at:now}))};
    const P=fedP();P.rq=[...Array(${o.rq ?? 2})].map((_,i)=>({id:'rq'+i,rec:{v:1,kind:'offer',key:UX.N[i].key,t:now,body:i?{deal:'transit',terms:{mbps:10000,perGbps:120,term:90,at:['fra']}}:{deal:'peering',terms:{at:['fra'],via:'ix'}}}}));
    S.fed.deals=[...Array(${o.out ?? 1})].map((_,i)=>({id:'d'+i,key:UX.N[10+i].key,name:UX.N[10+i].name,deal:'peering',role:'buy',terms:{at:['fra'],via:'ix'},st:'wait',start:now,end:null,on:false}));
    FEDN.h='';compute();})()`);
  return p;
}
const settle = async (p) => { for (let i = 0; i < 20; i++) { await new Promise((r) => setTimeout(r, 5)); if (!p.ev('!!(FU.loading||FU.loadNext)')) break; await p.ev('FU.loading||null'); } };
const q = (p, sel) => p.ev(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
const txt = (p) => p.ev("$('modalCard').textContent");

test('the Multimode sheet says where you stand and lists what waits for an answer, settings folded', async () => {
  const p = joined({ rq: 2, out: 1 });
  p.ev("ACT.fuOpen({v:'home'})"); await settle(p);
  assert.match(p.ev("document.querySelector('#modalCard .fu-where').textContent"), /connected.*AS4200000999/s, 'status and identity first');
  assert.match(txt(p), /Waiting for your answer/);
  assert.equal(q(p, '#modalCard .fp-wait .fp-rq'), 2, 'one card per request');
  assert.equal(q(p, '#modalCard .fp-rq [data-act="fpAccept"]'), 2);
  assert.equal(q(p, '#modalCard .fp-rq [data-act="fpDecline"]'), 2);
  // Accept and Decline come before the terms; the terms are one line until tapped.
  assert.equal(p.ev(`[...document.querySelectorAll('#modalCard .fp-rq')][1].firstElementChild.className`), 'fp-rqh');
  assert.equal(q(p, '#modalCard .fp-terms.open'), 0);
  p.ev(`ACT.fpFold({k:'t:rq1'})`);
  assert.equal(q(p, '#modalCard .fp-terms.open'), 1, 'a tap shows all the terms');
  assert.match(p.ev("document.querySelector('#modalCard .fp-terms.open').textContent"), /10(\.0)? Gbps/);
  // This network's own request, waiting for theirs, with a way to the player's sheet.
  assert.match(txt(p), /waiting for their answer/i);
  assert.equal(q(p, '#modalCard .fp-out [data-act="fpNet"]'), 1);
  // Settings and privacy fold away once joined, and unfold on a tap.
  assert.equal(q(p, '#modalCard [data-act="fuShare"]'), 0);
  assert.equal(q(p, '#modalCard [data-act="privacy"]'), 1, 'the privacy text stays one tap away');
  p.ev("ACT.fuFold({k:'set'})");
  assert.equal(q(p, '#modalCard [data-act="fuShare"]'), 2);
  assert.match(txt(p), /Share my country.*Muted networks.*Operating a server.*Leave for good/s);
  // Requests to review, from a toast or the players card, open this sheet.
  p.ev('ACT.fuClose();ACT.fpQueue()');
  assert.equal(p.ev("$('modalCard').querySelector('.fedui').dataset.fu"), 'home');
  assert.deepEqual(p.errors, []);
});

})();

// ─── federation-authority ──────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The authority (docs/FEDERATION-PROTOCOL.md 11.5, ADR 0006): seriesoftub.es's signed federation/authority.json. The
// game refuses to join a banned server or an out-of-date relay, leaves banned servers out of its list, and treats a
// banned network as excluded and confirmed. The file the build signs (scripts/authority.js) is the one the game reads.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { fedPage, joinGame, settle, until, NOW, PL, PL_ENTRY, URL1, rec, key, canon } = require('./helpers/fed');
const authority = require('../scripts/authority');

const AUTH = key('seriesoftub.es authority'), M = key('mallory').pub;
// An authority file signed at t: banned nets and servers (abuse, legal), relayMin from `from`.
function file(t, { nets = [], servers = [], relayMin, from } = {}) {
  const body = { ...(relayMin ? { relayMin, relayMinFrom: from } : {}), nets: nets.slice().sort().map((k) => ({ key: k, reason: 'abuse' })),
    servers: servers.slice().sort().map((id) => ({ id, reason: 'legal' })) };
  return canon(rec('seriesoftub.es authority', 'authority', t, body));
}
// A page whose site answers authority.json with text (and servers.json with nothing), the authority key pinned.
function page(text, o = {}) {
  const p = fedPage(o);
  p.w.__fetch = async (u) => (String(u).endsWith('authority.json') && text ? { ok: true, text: async () => text } : { ok: false, text: async () => '' });
  p.ev(`FED_AUTH_KEYS.push(${JSON.stringify(AUTH.pub)})`);
  return p;
}
const run = async (p, ms = 3000) => { for (let t = 0; t < ms; t += 250) { p.net.advance(250); await settle(); } };
const spy = (n) => { n.got = []; const take = n.take.bind(n); n.take = (ws, text) => { n.got.push(JSON.parse(text)); take(ws, text); }; return n; };

test('the build signs what the game verifies, and the pinned keys agree everywhere', async () => {
  assert.doesNotThrow(() => authority.pinned(), 'federation/authority-keys.json, the relay and the game pin the same keys');
  const seed = crypto.randomBytes(32).toString('base64url');
  const priv = crypto.createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.from(seed, 'base64url')]), format: 'der', type: 'pkcs8' });
  const pub = crypto.createPublicKey(priv).export({ format: 'der', type: 'spki' }).subarray(12).toString('base64url');
  assert.throws(() => authority.make('5.1.1', NOW, seed, []), /not one of the keys/, 'a key that is not pinned is refused at build');
  assert.equal(authority.make('5.1.1', NOW, null, [pub]), null, 'no key: no file');
  const text = authority.make('5.1.1', NOW, seed, [pub]);
  const p = page(null);
  const r = await p.ev(`fedAuthCheck(${JSON.stringify(text)},${NOW},[${JSON.stringify(pub)}]).then(r=>r.ok?{t:r.a.t,nets:r.a.nets.size,servers:r.a.servers.size}:r)`);
  const b = authority.bans();
  assert.deepEqual(JSON.parse(JSON.stringify(r)), { t: NOW, nets: b.nets.length, servers: b.servers.length });
  assert.equal(JSON.parse(JSON.stringify(await p.ev(`fedAuthCheck(${JSON.stringify(text)},${NOW})`))).error, 'not_authority', 'the build key is not the pinned key here');
  assert.deepEqual(p.errors, []);
});

test('relayMin applies seven days after its release, from the CHANGELOG date', () => {
  const pkg = require('../package.json');
  assert.equal(pkg.relayMin === undefined ? null : typeof authority.relayMin(pkg.version).relayMinFrom, pkg.relayMin === undefined ? null : 'number');
  if (pkg.relayMin) {
    const m = require('node:fs').readFileSync(require.resolve('../CHANGELOG.md'), 'utf8').match(new RegExp(`^## \\[${pkg.relayMin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\] — (\\d{4}-\\d{2}-\\d{2})`, 'm'));
    assert.equal(authority.relayMin(pkg.version).relayMinFrom, Date.parse(m[1] + 'T00:00:00Z') / 1000 + 604800);
  }
  assert.doesNotThrow(() => authority.bans(), 'federation/bans.json checks');
});

test('a banned server is not joined, is said to be cut off, and is left out of the server list', async () => {
  const p = page(file(NOW - 60, { servers: [PL.id] }));
  const n = spy(p.net.node(URL1));
  await p.ev(`fedPut('kv','registry',${JSON.stringify({ asOf: NOW, at: NOW, servers: [PL_ENTRY] })})`);
  await joinGame(p);
  await run(p);
  assert.ok(await until(async () => (await settle(5), (await p.ev(`(FED.st[${JSON.stringify(URL1)}]||{}).cut`)) === 'banned')), 'cut off as banned');
  assert.ok(!n.got.some((f) => f.m === 'sub' || f.m === 'auth'), 'nothing past the welcome');
  assert.equal(await p.ev('fedServersAllowed().then(l=>l.length)'), 0, 'not offered in the list');
  assert.equal(await p.ev('fedServers().then(l=>l.length)'), 1, 'still known to the catalog');
  assert.ok(await p.ev('fedErrs().some(e=>e.why==="banned")'), 'in the error log');
  assert.deepEqual(p.errors, []);
});

test('an out-of-date relay is not joined once relayMin is due; a current one is', async () => {
  const p = page(file(NOW - 60, { relayMin: '5.2.0', from: NOW - 1 }));
  const n = spy(p.net.node(URL1));
  n.impl = { name: 'tubes-relay', version: '5.1.9' };
  await joinGame(p);
  await run(p);
  assert.ok(await until(async () => (await settle(5), (await p.ev(`(FED.st[${JSON.stringify(URL1)}]||{}).cut`)) === 'outdated')), 'cut off as out of date');
  assert.ok(!n.got.some((f) => f.m === 'sub'));
  assert.deepEqual(p.errors, []);

  const q = page(file(NOW - 60, { relayMin: '5.2.0', from: NOW - 1 }));
  const m = spy(q.net.node(URL1));
  m.impl = { name: 'tubes-relay', version: '5.2.0' };
  await joinGame(q);
  await run(q);
  assert.ok(m.got.some((f) => f.m === 'sub'), 'a relay at relayMin is joined');
  assert.equal(await q.ev(`(FED.st[${JSON.stringify(URL1)}]||{}).cut||''`), '');
  assert.deepEqual(q.errors, []);
});

test('the version of a relay at a local address is not checked', async () => {
  const LAN = 'wss://192.168.1.20:8443/fed';
  const p = page(file(NOW - 60, { relayMin: '5.2.0', from: NOW - 1 }));
  const n = spy(p.net.node(LAN));
  n.impl = { name: 'tubes-relay', version: 'dev' };
  assert.equal(await p.ev(`fedAuthRefuse({relayMin:'5.2.0',from:${NOW - 1},nets:new Map(),servers:new Map()},{srv:'x',url:${JSON.stringify(LAN)},impl:{name:'tubes-relay',version:'dev'}})`), '');
  assert.equal(await p.ev(`fedAuthRefuse({relayMin:'5.2.0',from:${NOW - 1},nets:new Map(),servers:new Map()},{srv:'x',url:${JSON.stringify(URL1)},impl:{name:'tubes-relay',version:'dev'}})`), 'outdated');
  assert.deepEqual(p.errors, []);
});

test('a banned network is excluded and confirmed whatever the servers say, and its own game is told why', async () => {
  const p = page(file(NOW - 60, { nets: [M] }));
  p.net.node(URL1);
  await joinGame(p);
  await run(p);
  assert.ok(await until(async () => (await settle(5), (await p.ev('fedConfirmed()')).includes(M))), 'confirmed by the authority alone');
  const info = JSON.parse(JSON.stringify(await p.ev(`fedExclInfo(${JSON.stringify(M)})`)));
  assert.equal(info.shunned, true);
  assert.equal(info.confirmed, true);
  assert.equal(info.banned, 'abuse');
  // The banned network's own game: the home view says seriesoftub.es banned it.
  await p.ev("FED.auth.nets.set(S.fed.key.pub,'cheating');FED.xgen++");
  await p.ev("ACT.fuOpen({v:'home'})");
  await settle(40);
  assert.ok(await until(async () => (await settle(5), /seriesoftub\.es banned your network/.test(p.dom.window.document.body.textContent))), 'the home view says so');
  assert.deepEqual(p.errors, []);
});

test('an older or unsigned file never replaces a newer one, and the newest is kept for the next page', async () => {
  const p = page(file(NOW - 60, { nets: [M] }));
  p.net.node(URL1);
  await joinGame(p);
  await run(p);
  assert.ok(await until(async () => (await settle(5), (await p.ev('FED.auth&&FED.auth.t')) === NOW - 60)));
  p.w.__fetch = async () => ({ ok: true, text: async () => file(NOW - 120, {}) });
  await p.ev('FED.authAt=0;fedAuthLoad()');
  assert.equal(await p.ev('FED.auth.nets.size'), 1, 'an older file is ignored');
  p.w.__fetch = async () => ({ ok: true, text: async () => canon(rec('dan', 'authority', NOW, { nets: [], servers: [] })) });
  await p.ev('FED.authAt=0;fedAuthLoad()');
  assert.equal(await p.ev('FED.auth.nets.size'), 1, 'a file from another key is ignored');
  assert.equal(await p.ev("fedGet('kv','authority').then(o=>o&&o.t)"), NOW - 60, 'kept in the store');
  assert.deepEqual(p.errors, []);
});

test('signing by hand needs a pinned key, and the bans as committed', () => {
  const { execFileSync } = require('node:child_process');
  const os = require('node:os'), fs = require('node:fs'), path = require('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'auth-')), keyFile = path.join(dir, 'x.key');
  fs.writeFileSync(keyFile, crypto.randomBytes(32).toString('base64url') + '\n');
  let err = '';
  try { execFileSync(process.execPath, [require.resolve('../scripts/authority.js'), '--sign', '--key', keyFile, '--out', path.join(dir, 'a.json')], { encoding: 'utf8', stdio: 'pipe' }); } catch (e) { err = String(e.stderr); }
  assert.match(err, /not one of the keys in federation\/authority-keys\.json|not committed/, 'an unpinned key signs nothing');
  assert.ok(!fs.existsSync(path.join(dir, 'a.json')));
});
})();

// ─── federation-exports ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Shared saves and bug reports never carry a way to act as the network (docs/plans/federation.md, Identity): every
// export, every way, leaves out the private key and the queued signed records; only "Move to another device" keeps
// them, and only its import carries the identity over. Everything else imports detached.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { fedPage, joinGame, settle, URL1 } = require('./helpers/fed');

async function joined() {
  const p = fedPage({ gzip: true });
  p.net.node(URL1).up = false;// offline: the queue keeps its records
  await joinGame(p);
  await p.ev(`(async()=>{fedQueue(await fedSignMine('stats',fedStatsBody()));})()`);
  // Every file the game would hand over, as {name, text}.
  p.ev('window.__files=[];saveDl=(txt,nm,fn)=>__files.push({name:fn||saveFileName(nm),text:txt});');
  return p;
}
const files = (p) => JSON.parse(p.ev('JSON.stringify(__files)'));

test('only the move file contains the private key; every other export, link and copy leaves it and the queue out', async () => {
  const p = await joined();
  const priv = p.ev('S.fed.key.priv'), pub = p.ev('S.fed.key.pub'), id = p.ev('UI.slot');
  assert.equal(p.ev('S.fed.out.length'), 1);
  const sig = p.ev('S.fed.out[0].sig');
  // The menu's Export save (also what the bug report form asks for).
  p.ev('exportSave()');
  // This network from the list of networks, and another network's slot read straight from storage.
  p.ev(`exportSlot(${JSON.stringify(id)})`);
  p.ev(`save(true);localStorage.setItem('sot-save-v1:other',localStorage.getItem('sot-save-v1:'+UI.slot));slotIdxPut(slotIdx().concat([{...slotIdx()[0],id:'other'}]))`);
  p.ev("exportSlot('other')");
  await settle();
  // The transfer to another device (share sheet file and link) and the agent's state tool are covered by the same strip.
  const xfer = await p.ev(`xferText(${JSON.stringify(id)})`);
  const xferOther = await p.ev("xferText('other')");
  p.ev('fedExportMove()');
  const out = files(p);
  assert.equal(out.length, 4);
  const [a, b, c, move] = out;
  for (const f of [a, b, c, { name: 'xfer', text: xfer }, { name: 'xfer other', text: xferOther }]) {
    assert.ok(!f.text.includes(priv), `${f.name}: no private key`);
    assert.ok(!f.text.includes(sig), `${f.name}: no queued signed record`);
    assert.ok(f.text.includes(pub), `${f.name}: the public key stays, so a bug reproduces with the network as others saw it`);
    assert.doesNotMatch(f.name, /PRIVATE/);
  }
  assert.match(move.name, /^series-of-tubes-.*-move-PRIVATE\.json$/);
  assert.ok(move.text.includes(priv));
  assert.ok(move.text.includes(sig));
  // The save in the browser's own storage keeps it, of course: that is where the identity lives.
  assert.ok(p.ev("localStorage.getItem('sot-save-v1:'+UI.slot)").includes(priv));
  assert.deepEqual(p.errors, []);
});

test('importing an ordinary export gives a detached save; joining it makes a new identity', async () => {
  const p = await joined();
  const pub = p.ev('S.fed.key.pub');
  p.ev('exportSave()');
  const txt = files(p)[0].text;
  // The same file even with the key pasted back in by hand: only a move file carries an identity over.
  const forged = JSON.stringify({ ...JSON.parse(txt), S: { ...JSON.parse(txt).S, fed: { ...JSON.parse(txt).S.fed, key: { pub, priv: p.ev('S.fed.key.priv') } } } });
  for (const t of [txt, forged]) {
    p.ev(`(()=>{const r=parseSave(${lit(t)});UI.importing=r.s;ACT.importGo();})()`);
    await settle();
    assert.equal(p.ev('S.fed.on'), false);
    assert.equal(p.ev('S.fed.key.priv'), undefined);
    assert.equal(p.ev('S.fed.key.pub'), pub);
    assert.equal(p.ev('S.fed.out.length'), 0);
  }
  assert.equal(await p.ev(`fedJoin(${JSON.stringify(URL1)})`), null);
  assert.notEqual(p.ev('S.fed.key.pub'), pub, 'a new identity');
  assert.deepEqual(p.errors, []);
});

test('importing the move file carries the identity and the queue over, offline: the player joins again', async () => {
  const p = await joined();
  const priv = p.ev('S.fed.key.priv'), pub = p.ev('S.fed.key.pub');
  p.ev('fedExportMove()');
  const txt = files(p)[0].text;
  assert.equal(JSON.parse(txt).S.fed.on, true, 'the file says it was on');
  const q = fedPage();
  q.net.node(URL1).up = false;
  q.ev(`(()=>{const r=parseSave(${lit(txt)});importAsk(r);ACT.importGo();})()`);
  await settle();
  assert.equal(q.ev('S.fed.key.priv'), priv);
  assert.equal(q.ev('S.fed.out.length'), 1);
  assert.equal(q.ev('S.fed.on'), false, 'it arrives offline');
  assert.deepEqual(JSON.parse(q.ev('JSON.stringify(S.fed.servers)')), [], 'with no server to dial');
  assert.equal(q.ev('FED.live'), null, 'and nothing connects');
  // Joining again keeps the identity.
  assert.equal(await q.ev(`fedJoin(${JSON.stringify(URL1)})`), null);
  assert.equal(q.ev('S.fed.key.pub'), pub, 'the same network, rejoined');
  assert.deepEqual(q.errors, []);
});

test('a crafted move file or link never connects to the servers it names: they are shown, and only joined by hand', async () => {
  const q = fedPage();
  const s0 = JSON.parse(q.ev("ACT.start({});JSON.stringify(S)"));
  const evil = ['wss://evil.example/fed', 'wss://10.0.0.5:8443/fed'];
  s0.fed = { on: true, key: { pub: q.ev('S.fed?S.fed.key.pub:null') }, servers: [...evil, 'not a url'], out: [], muted: [], deals: [], share: true, joined: 0, last: 0 };
  const txt = JSON.stringify({ app: 'series-of-tubes', version: '9', move: true, S: s0 });
  const r = JSON.parse(q.ev(`(()=>{const r=parseSave(${lit(txt)});importAsk(r);return JSON.stringify({was:r.was,on:r.s.fed.on,servers:r.s.fed.servers});})()`));
  assert.deepEqual(r.was, evil, 'the servers the file names, checked, for the prompt only');
  assert.equal(r.on, false);
  assert.deepEqual(r.servers, []);
  const card = q.ev("$('modalCard').textContent");
  assert.match(card, /evil\.example/, 'the prompt names them');
  assert.match(card, /10\.0\.0\.5:8443/);
  assert.match(card, /arrives offline/);
  q.ev('ACT.importGo()');
  await settle();
  assert.equal(q.ev('!!(S.fed&&S.fed.on)'), false);
  assert.deepEqual(q.net.opened, [], 'no socket to any of them');
  assert.deepEqual(q.errors, []);
});

})();

// ─── federation-hardening ──────────────────────────────────────────────────────────────────────────────────────────
(() => {
// What other players send, and what an imported save carries, is untrusted: names never become markup, a hostile save
// cannot break compute(), only the right operators' votes and hide lists count, and big federations stay quick to
// rank. Each test is a regression test for one finding of the multiplayer review.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const fs = require('fs');
const path = require('path');
const { fedPage, joinGame, settle, until, URL1, NOW, PL, PL_ENTRY, rec, key, asn, box, b64, sha } = require('./helpers/fed');
const { load } = require('./harness');

const DAY = 86400, HOSTILE = '<img src=x onerror=alert(1)>';
const json = (p, x) => JSON.parse(p.ev(`JSON.stringify(${x})`));
const ann = (name, over = {}, t = NOW - 60) => rec(name, 'announce', t, { name: 'Ping Floyd', asn: asn(key(name).pub), box: box(name), home: 'DE', day: 400, founded: 20000, pops: ['fra', 'ams'], ix: ['fra'], cust: 30,
  mix: { content: 600, eyeball: 300, enterprise: 100 }, traffic: { in: 40000, out: 90000 }, policy: 'open', rates: {},
  auto: { peering: 'auto', transit: 'auto', pni: 'review', swap: 'review', consortium: 'review', port: 'auto' }, ...over });
// Markup that made it into the page: any element a name could have made, or any inline handler.
const injected = (p) => p.ev(`document.querySelectorAll('img[src="x"],[onerror]').length`);

test('a hostile player name never becomes markup: snapshot, NOC log, toasts, lists, traceroute, dashboard', async () => {
  const p = fedPage(), n = p.net.node(URL1);
  n.feed = [{ rec: ann('mallory', { name: HOSTILE }), rcpt: [] }];
  await joinGame(p);
  p.ev("S.cash=1e8;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1})");
  assert.ok(await until(async () => (p.net.advance(1000), await settle(5), p.ev('!!(S.fedn&&S.fedn.nets.length)'))), 'the player network arrived');
  const id = p.ev(`fedNetId(${JSON.stringify(key('mallory').pub)})`);
  p.ev('compute()');
  for (const name of [p.ev('S.fedn.nets[0].name'), p.ev(`NET['${id}'].name`)]) assert.doesNotMatch(name, /[<>"'&]/, 'stored as plain text');
  // A raw name (any path that skips the snapshot) never reaches "no longer Tier 1": player networks do not count for it.
  p.ev(`NET['${id}'].name=${JSON.stringify(HOSTILE)};S.transit=[];S.pni=t1Need().map(n=>({id:'t'+n.id,net:n.id,city:'fra',tier:1,n:1,ready:0}));
    R.reachable=Object.fromEntries(NETS.map(n=>[n.id,n.id!=='${id}']))`);
  const why = p.ev('t1Why()');
  assert.doesNotMatch(why, /img|onerror/, 'player networks are not in the reason');
  p.ev(`toast(tr('day_tick.you_are_no_longer_tier_1',{why:t1Why()}),'bad')`);
  assert.equal(injected(p), 0, 'toast');
  p.ev(`UI.left='noc';UI.leftOpen=true;renderAll()`);
  assert.equal(injected(p), 0, 'NOC log');
  // Back to the stored name: every list and modal that shows networks.
  p.ev(`NET['${id}'].name=S.fedn.nets[0].name;compute()`);
  for (const view of ["UI.left='nets';renderAll()", "UI.left='deals';renderAll()", `traceModal('fra','net:${id}')`, `ACT.fpNet&&ACT.fpNet({key:${JSON.stringify(key('mallory').pub)}})`, "ACT.fuOpen({v:'glass'})"]) {
    p.ev(view); await settle(20);
    assert.equal(injected(p), 0, view);
  }
  assert.deepEqual(p.errors, []);
});

test('an imported save cannot smuggle markup or broken numbers in its player networks, deals or terms', () => {
  const { ev, errors } = load();
  ev('ACT.start({})');
  const k = key('mallory').pub;
  const out = JSON.parse(ev(`JSON.stringify((()=>{const s=JSON.parse(JSON.stringify(packSave(S)));
    s.fed={on:false,key:null,servers:[],ai:null,out:[],muted:[],share:true,joined:0,last:0,deals:[
      {id:'C'.repeat(42)+'A',deal:'transit',key:'${k}',name:${JSON.stringify(HOSTILE)},asn:1,start:1,end:null,terms:{at:5,mbps:1000,perGbps:1,term:30},role:'buy',st:'run',on:true},
      {id:'D'.repeat(42)+'A',deal:'transit',key:'${k}',name:'x',asn:1,start:1,end:null,terms:{at:['fra'],mbps:1000,perGbps:1,term:30},role:'peer',st:'run',on:true},
      {id:'E'.repeat(42)+'A',deal:'pni',key:'${k}',name:'x',asn:1,start:1,end:null,terms:{at:'fra',mbps:1e400,setup:0,monthly:5,term:30},role:'buy',st:'run',on:true},
      {id:'F'.repeat(42)+'A',deal:'peering',key:'${k}',name:'x',asn:1,start:null,end:null,terms:{at:['fra'],via:'pni'},role:'peer',st:'run',on:true},
      {id:'G'.repeat(42)+'A',deal:'peering',key:'${k}',name:${JSON.stringify(HOSTILE)},asn:-5,start:1,end:null,terms:{at:['fra'],via:'pni'},role:'peer',st:'run',on:true,rep:1e400,extra:{deep:1}}]};
    s.fedn={h:'x',nets:[{k:'${k}',name:${JSON.stringify(HOSTILE)},asn:4200000001,home:'DE',pops:['fra'],ix:[],mix:[0,1000,0],tr:1e400,cust:1,pol:'open',q:1000,st:'active',ai:false,t1:true,bid:'',at:1}]};
    s.fedp={pol:'open',cond:{maxRatio:1e400},rates:{transit:{perGbps:1,term:30,commit:'x'}},auto:{},mine:[{id:'A'.repeat(43),t:5,body:{auto:{}}}],rq:[],
      cons:[{id:'B'.repeat(43),k:'${k}',name:${JSON.stringify(HOSTILE)},a:'fra',b:'ams',m:2,sh:5,pr:1,sg:['${k}'],t:1,st:'open'}],str:[{k:'${k}',mbps:1e400}]};
    const txt=JSON.stringify(s).replace('"extra"','"__proto__"');const r=parseSave(txt);if(r.err)return {err:r.err};
    // Multiplayer is off in this save, so its player networks are dropped (#450); they are still checked as a joined save would.
    const fn=fednClean(JSON.parse(txt).fedn);
    try{S=migrate(JSON.parse(JSON.stringify(r.s)));compute();renderAll();}catch(e){return {err:'THROW '+e.message};}
    return {deals:S.fed.deals.map(d=>[d.id[0],d.name,d.asn,d.rep,Object.keys(d).sort().join()]),fedn:S.fedn,net:fn.nets[0].name,tr:fn.nets[0].tr,cons:S.fedp.cons.map(c=>c.name),mine:S.fedp.mine.length,str:S.fedp.str.length,proto:Object.getPrototypeOf(S.fed.deals[0]||{})===Object.prototype};})())`));
  assert.equal(out.err, undefined, out.err);
  assert.deepEqual(out.deals.map((d) => d[0]), ['G'], 'bad terms, a wrong role, a running deal with no start: dropped');
  const [, name, asnV, rep, keys] = out.deals[0];
  assert.doesNotMatch(name, /[<>]/);
  assert.equal(asnV, 0);
  assert.equal(rep, 0);
  assert.equal(keys, 'ai,asn,box,deal,end,heard,id,key,name,on,renews,rep,role,st,start,terms,why', 'only the fields a deal has');
  assert.ok(out.proto);
  assert.equal(out.fedn, null, 'multiplayer off: no player networks');
  assert.doesNotMatch(out.net, /[<>]/);
  assert.equal(out.tr, 0);
  assert.ok(out.cons.every((c) => !/[<>]/.test(c)));
  assert.equal(out.mine, 0, 'an announce body that does not check is dropped');
  assert.equal(out.str, 0);
  for (let i = 0; i < 3; i++) ev('dayTick()');
  assert.equal(ev(`document.querySelectorAll('img[src="x"],[onerror]').length`), 0);
  assert.deepEqual(errors, []);
});

const sid = (n) => b64(sha('server ' + n));
const REG = { asOf: NOW - (NOW % DAY), at: NOW, servers: [PL_ENTRY, ...[1, 2, 3, 4, 5, 6].map((n) => ({ id: sid(n), name: 'S' + n, operators: [key('op' + n).pub], nodes: [], listed: NOW - 60 * DAY - (NOW % DAY), answered: NOW - (NOW % DAY) }))] };
const vote = (who, n, t = NOW - DAY, target = key('mallory').pub) => rec(who, 'shun', t, { server: sid(n), target, reason: 'spam' });
test('shun votes are kept only from operators of voting servers: junk cannot push real votes out (an operator\'s game)', async () => {
  const p = fedPage(), n = p.net.node(URL1);
  await p.ev(`fedOpKeySet(${JSON.stringify(key('anna').seed)})`);
  const junk = Array.from({ length: 40 }, (_, i) => vote('junk' + i, 1 + (i % 6), NOW - 10, key('alice').pub));
  n.feed = [...junk, vote('op1', 1), vote('op2', 2), vote('op3', 2), vote('op4', 4)].map((r) => ({ rec: r, rcpt: [] }));
  await p.ev(`fedPut('kv','registry',${JSON.stringify(REG)})`);
  await joinGame(p);
  assert.ok(await until(async () => (await settle(5), ((await p.ev("fedGet('kv','votes')")) || []).length === 3)));
  await settle(50);
  const kept = (await p.ev("fedGet('kv','votes')")).map((v) => v.rec.key).sort();
  assert.deepEqual(kept, [key('op1').pub, key('op2').pub, key('op4').pub].sort(), 'not from strangers, not for a server one does not operate');
  assert.deepEqual(p.errors, []);
});

test('an operator\'s shun tally over 4,096 votes is counted once per change of votes or registry', async () => {
  const p = fedPage();
  await p.ev(`fedOpKeySet(${JSON.stringify(key('anna').seed)})`);
  await joinGame(p);
  const servers = Array.from({ length: 20 }, (_, i) => ({ id: 's' + i, operators: ['op' + i], listed: NOW - 40 * DAY, answered: NOW - DAY }));
  await p.ev(`fedPut('kv','registry',${JSON.stringify({ asOf: NOW, at: NOW, servers })})`);
  // Target t gets a vote from servers s0..s5 (and s6 for the first 496): six or seven of the five needed.
  const votes = Array.from({ length: 4096 }, (_, i) => { const sv = Math.floor(i / 600); return { id: 'v' + i, rec: { kind: 'shun', key: 'op' + sv, t: NOW - 100 - (i % 50), body: { server: 's' + sv, target: 't' + (i % 600), reason: 'spam' } } }; });
  await p.ev(`fedPut('kv','votes',${JSON.stringify(votes)})`);
  p.ev('window.__tally=0;const f=fedShun;fedShun=(...a)=>{__tally++;return f(...a);}');
  const t0 = Date.now();
  const all = '(async()=>{const now=FED.now(),T=await fedShunTally(now);let n=0;for(let i=0;i<600;i++)if(fedShunOf(T,"t"+i,now).shunned)n++;return n;})()';
  const shunned = await p.ev(all);
  const ms = Date.now() - t0;
  console.log(`# shun tally of 4,096 votes: ${ms} ms`);
  assert.ok(ms < 600, `${ms} ms`);
  assert.equal(shunned, 600, 'six or seven servers (of 20 voting, 5 needed) voted against each');
  const once = p.ev('__tally');
  await p.ev(all);
  await p.ev("fedShunInfo('t1')");
  assert.equal(p.ev('__tally'), once, 'the same votes at the same moment: nothing counted again');
  p.ev('FED.vgen++');
  await p.ev(all);
  assert.ok(p.ev('__tally') > once, 'new votes are counted');
  assert.deepEqual(p.errors, []);
});

test('a hide list counts only when an operator of its own server signed it', async () => {
  const p = fedPage(), n = p.net.node(URL1);
  const reg = { asOf: NOW, at: NOW, servers: [{ id: PL.id, rid: PL.id, t: NOW - DAY, name: 'P', nodes: [{ key: key('node1').pub, url: URL1 }], operators: [key('op1').pub], listed: NOW - 60 * DAY, answered: NOW }] };
  const hide = (who, k) => rec(who, 'hide', NOW - 50, { server: PL.id, hide: [key(k).pub], names: [], refuse: [] });
  n.feed = [{ rec: hide('mallory', 'alice'), rcpt: [] }];
  await p.ev(`fedPut('kv','registry',${JSON.stringify(reg)})`);
  await joinGame(p);
  assert.ok(await until(async () => (await settle(5), p.ev('fedStatus().state') === 'connected')));
  await settle(50);
  assert.equal(await p.ev(`fedGet('kv','hide:'+${JSON.stringify(PL.id)})`), null, 'a stranger cannot hide anyone');
  n.feed = [{ rec: hide('op1', 'bob'), rcpt: [] }];
  for (const ws of n.socks) ws.drop();
  await settle();
  p.net.advance(5000);
  assert.ok(await until(async () => (await settle(5), !!(await p.ev(`fedGet('kv','hide:'+${JSON.stringify(PL.id)})`)))), 'the operator can');
  const ex = JSON.parse(await p.ev(`fedHides(${JSON.stringify(PL.id)}).then(h=>JSON.stringify(h?h.rec.body.hide:[]))`));
  assert.ok(ex.includes(key('bob').pub));
  // A list kept before this check (a stranger's) is not used.
  await p.ev(`(async()=>{const r=${lit(hide('mallory', 'carol'))};await fedPut('kv','hide:'+${lit(PL.id)},{rec:r,id:await fedId(r)});})()`);
  const ex2 = JSON.parse(await p.ev(`fedHides(${JSON.stringify(PL.id)}).then(h=>JSON.stringify(h?h.rec.body.hide:[]))`));
  assert.ok(!ex2.includes(key('carol').pub));
  assert.deepEqual(p.errors, []);
});

test('thousands of new announces do not read the whole store each time', async () => {
  const p = fedPage({ idb: false });
  p.ev('FED.idb=()=>null;window.__reads=0;const a=fedAll;fedAll=s=>{if(s===\'ann\')__reads++;return a(s);}');
  const r = await p.ev(`(async()=>{for(let i=0;i<6000;i++)await fedAnnPut({rec:{key:'k'+i,t:${NOW}-i,body:{}},id:'i'+i},${NOW}-i,null);return {reads:__reads,size:FEDDB.mem?FEDDB.mem.ann.size:-1};})()`);
  assert.ok(r.reads <= 2, `${r.reads} whole reads`);
  assert.ok(r.size <= 5500 && r.size >= 5000, `${r.size} kept`);
  const nets = await p.ev(`fedNetworks(${NOW}).then(l=>l.length)`);
  assert.equal(nets, r.size);
  assert.deepEqual(p.errors, []);
});

test('the MCP server\'s export_save never carries the multiplayer private key or the queue', () => {
  const { ev, dom } = load({ agent: true });
  const js = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'lib', 'mcp-headless.js'), 'utf8');
  dom.window.eval(js);
  ev('ACT.start({})');
  const k = key('alice');
  ev(`S.fed=fedNewState();S.fed.key=${JSON.stringify({ pub: k.pub, priv: k.seed })};S.fed.out=[${JSON.stringify(ann('alice'))}];S.fed.op={seed:'x'}`);
  const txt = ev("__mcpHeadless.exportSave('9.9.9')");
  assert.ok(!txt.includes(k.seed), 'no private key');
  const s = JSON.parse(txt).S;
  assert.deepEqual(s.fed.key, { pub: k.pub });
  assert.deepEqual(s.fed.out, []);
  assert.equal(s.fed.op, undefined);
  assert.equal(ev('S.fed.key.priv'), k.seed, 'the running game keeps its key');
});

test('only receipts of registry servers and the connected one set a board slot, and none dates a record before its time', async () => {
  const { ev } = load({ crypto: true });
  const t = NOW - 100, st = rec('alice', 'stats', t, { mode: 'normal', pops: { fra: 1 }, traffic: [], tier1: false, shareCountry: false });
  const id = b64(sha(require('./helpers/fed').canon(st)));
  const R = (node, server, at) => rec(node, 'receipt', at, { rec: id, server });
  const fake = b64(sha('a server made up in gossip')), here = b64(sha('the server we are on'));
  const srvs = [{ id: PL.id, source: 'registry', nodes: [{ key: key('node1').pub }] }, { id: fake, source: 'gossip', nodes: [{ key: key('node9').pub }] }];
  const place = (rcpts) => ev(`(async()=>{const c=await fedCheck(${lit(st)},${NOW});
    return fedPlace({srv:${lit(here)},nodeKey:${lit(key('node5').pub)}},c,${lit(rcpts)},${NOW},${lit(srvs)});})()`);
  const slot = t - (t % 300);
  assert.equal((await place([R('node1', PL.id, slot)])).slot, slot, 'a registry server\'s receipt counts');
  assert.equal((await place([R('node5', here, slot)])).slot, slot, 'so does the connected server\'s');
  assert.equal((await place([R('node9', fake, slot - 300), R('node1', PL.id, slot)])).slot, slot, 'a gossip-only server\'s does not');
  assert.equal((await place([R('node1', PL.id, slot - 8 * DAY), R('node1', PL.id, slot)])).slot, slot, 'a receipt 8 days before its record does not');
});

test('a game binds its auth to the node\'s nonce and the URL it dialled where the node offers it, and not elsewhere', async () => {
  const nonce = b64(sha('a welcome nonce'));
  const auths = async (o) => {
    const p = fedPage(), n = p.net.node(URL1, o);
    n.nonce = o.nonce;
    await joinGame(p);
    assert.ok(await until(async () => (p.net.advance(500), await settle(5), n.auths.length > 0)), 'the game proved its key');
    return { p, n, a: n.auths[0] };
  };
  const { p, n, a } = await auths({ feats: ['state', 'bind'], nonce });
  assert.equal(a.url, URL1, 'the URL dialled');
  const check = (nc, urls) => p.ev(`fedAuthErr(${JSON.stringify(a)},${JSON.stringify(n.key.pub)},${JSON.stringify(PL.id)},${p.net.now()},${JSON.stringify(nc)},${JSON.stringify(urls)})`);
  assert.equal(await check(nonce, [URL1]), null, 'good for this session of this node');
  assert.equal(await check(nonce, ['wss://other.example.net/fed']), 'bad_sig', 'relayed to another node');
  assert.equal(await check(b64(sha('another session')), [URL1]), 'bad_sig', 'replayed on another session');
  assert.equal((await auths({ feats: ['state'], nonce })).a.url, undefined, 'a node that does not list bind gets the older form');
});

test('a sealed deal whose plain text has a __proto__ member is not opened: nothing can be inherited past the checks', async () => {
  const p = fedPage();
  await joinGame(p);
  await settle();
  const bob = key('bob').pub;
  await p.ev(`fedPut('ann','${bob}',{rec:${JSON.stringify(ann('bob'))},id:'x',heard:${NOW},srv:[]})`);
  const open = (extra) => p.ev(`(async()=>{const me=S.fed.key.pub,plain=JSON.parse(${lit(JSON.stringify({ deal: 'peering', basis: 'A'.repeat(43), terms: { at: ['fra'], via: 'ix' } }).slice(0, -1))}+${lit(extra)}+'}');
    const env={v:1,kind:'offer',key:me,t:${NOW},body:{to:'${bob}'}},enc=await fedSeal(S.fed.key.priv,me,'${bob}',await fedBoxOf('${bob}'),env,plain);
    const o=await fedOpenRec(S.fed,await fedSignRec(S.fed.key.priv,'offer',{to:'${bob}',enc},${NOW}));return JSON.stringify(o?{renews:o.body.renews||null,own:Object.keys(o.body).sort()}:null);})()`).then(JSON.parse);
  assert.deepEqual(await open(''), { renews: null, own: ['basis', 'deal', 'terms', 'to'] }, 'the same offer without it opens');
  assert.equal(await open(`,"__proto__":{"renews":"${'B'.repeat(43)}"}`), null);
  assert.equal(await open(',"constructor":1'), null);
  assert.deepEqual(p.errors, []);
});
})();

// ─── federation-messages ───────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Records: what this game signs checks everywhere, and what arrives is untrusted (size, JSON, values, envelope, body,
// signature, time) before it is kept. Hostile frames and records change nothing and never throw.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fedPage, joinGame, settle, until, URL1, NOW, rec, key, asn, box, sealRec } = require('./helpers/fed');

const announce = (name, t, extra = {}) => rec(name, 'announce', t, { name: name + ' Net', asn: asn(key(name).pub), box: box(name), home: 'DE', day: 10, founded: 20454, pops: ['fra'], ix: ['fra'], cust: 1,
  mix: { content: 0, eyeball: 1000, enterprise: 0 }, traffic: { in: 1, out: 1 }, policy: 'open', rates: {}, auto: { peering: 'auto', transit: 'decline', pni: 'decline', swap: 'decline', consortium: 'decline', port: 'decline' }, ...extra });

test('what this game signs passes the same checks every node runs, and any change breaks the signature', async () => {
  const p = fedPage();
  p.net.node(URL1).up = false;
  await joinGame(p);
  const r = JSON.parse(await p.ev(`fedSignMine('stats',fedStatsBody()).then(r=>JSON.stringify(r))`));
  assert.equal(r.kind, 'stats');
  assert.equal(r.body.mode, 'normal');
  assert.deepEqual(r.body.pops, { fra: 1 });
  assert.equal('pies' in r.body, false, 'no Pie in the Sky company: no pies field');
  const check = (x) => p.ev(`fedCheck(${JSON.stringify(x)},${NOW}).then(c=>c.ok?'ok':c.error)`);
  assert.equal(await check(r), 'ok');
  assert.equal(await check({ ...r, body: { ...r.body, pops: { fra: 9 } } }), 'bad_sig');
  assert.equal(await check({ ...r, t: r.t + 1 }), 'bad_sig');
  assert.equal(await check(JSON.stringify(r, null, 2)), 'ok', 'whitespace on the wire is fine');
  // Announce: the ASN must be the key's.
  assert.equal(await check(announce('bob', NOW)), 'ok');
  assert.equal(await check(announce('bob', NOW, { asn: 4200000000 })), 'bad_field', 'an ASN that is not the key\'s');
  assert.deepEqual(p.errors, []);
});

test('hostile records are refused with their code, without an exception', async () => {
  const p = fedPage();
  const check = (x) => p.ev(`fedCheck(${JSON.stringify(x)},${NOW}).then(c=>c.ok?'ok':c.error)`);
  const ok = announce('bob', NOW);
  assert.equal(await check('x'.repeat(70000)), 'too_big', 'a frame over 64 KB');
  assert.equal(await check('{"__proto__":{"admin":true},"v":1}'), 'bad_name', 'a name that could reach a prototype');
  assert.equal(await p.ev('({}).admin'), undefined, 'nothing reaches a prototype');
  assert.equal(await check('[[[[[[[[[[1]]]]]]]]]]'), 'too_deep');
  assert.equal(await check('{"v":1e400}'), 'bad_number');
  assert.equal(await check('{"v":"\\ud800"}'), 'bad_string');
  assert.equal(await check({ ...ok, extra: '<img src=x onerror=alert(1)>' }), 'unknown_field');
  assert.equal(await check(announce('bob', NOW, { name: 'Evil‮gnp.exe' })), 'bad_field', 'bidi controls in names');
  assert.equal(await check(announce('bob', NOW, { name: '<b>Bold</b> Net' })), 'ok', 'markup is just text: shown as typed, never as HTML');
  assert.equal(await check(announce('bob', NOW + 601)), 'too_new');
  assert.equal(await check(rec('bob', 'stats', NOW - 777601, { mode: 'normal', pops: {}, traffic: [], tier1: false, shareCountry: false })), 'too_old');
  assert.equal(await check({ ...ok, kind: 'receipt' }), 'bad_kind');
  assert.equal(await check(null), 'bad_value');
  assert.deepEqual(p.errors, []);
});

test('records from a node: only valid ones are kept; a broken frame drops the connection, which comes back', async () => {
  const p = fedPage();
  const n = p.net.node(URL1);
  const good = announce('bob', NOW - 50), forged = { ...announce('carol', NOW - 50), key: key('bob').pub };
  const old = announce('bob', NOW - 5000, { name: 'Bob Old' });
  n.feed = [{ rec: forged, rcpt: [] }, { rec: 'junk' }, null, { rec: good, rcpt: [] }, { rec: old, rcpt: [] }, { rec: announce('mallory', NOW + 9999), rcpt: [] }];
  await joinGame(p);
  assert.ok(await until(async () => (await settle(5), (await p.ev('fedNetworks()')).length >= 1)));
  await settle();
  const nets = JSON.parse(await p.ev('fedNetworks().then(l=>JSON.stringify(l.map(x=>[x.key,x.rec.body.name])))'));
  assert.deepEqual(nets, [[key('bob').pub, 'bob Net']], 'only the valid, newest announce');
  // A frame that is not JSON: the connection goes, and the client tries again later; nothing throws.
  const hellos = n.hellos;
  for (const ws of n.socks) ws.onmessage({ data: '{"m":"recs"' });
  await settle();
  p.net.advance(5000);
  assert.ok(await until(async () => (await settle(5), n.hellos > hellos)));
  // A leave drops everything of that key at or before it.
  n.feed = [{ rec: rec('bob', 'leave', NOW, {}), rcpt: [] }];
  for (const ws of n.socks) ws.drop();
  await settle();
  p.net.advance(5000);
  assert.ok(await until(async () => (await settle(5), (await p.ev('fedNetworks()')).length === 0)));
  assert.deepEqual(p.errors, []);
});

test('deals addressed to this network reach the gameplay through the deal event; others are not passed on', async () => {
  const p = fedPage();
  const n = p.net.node(URL1);
  await joinGame(p);
  await settle();
  const me = p.ev('S.fed.key.pub');
  p.ev('window.__deals=[];fedOn("deal",d=>__deals.push([d.rec.body.to,d.rec.body.deal]))');
  // Sealed (§5.3): Bob's offer to this network opens with his box (from his announce); his offer to Carol is not ours.
  const myBox = await p.ev('fedBoxPub(S.fed.key.priv)');
  const offer = (to, tb) => sealRec('bob', 'offer', NOW - 10, { to, deal: 'swap', terms: { give: { a: 'fra', b: 'ams', mbps: 10 }, take: { a: 'lon', b: 'par', mbps: 10 }, term: 30 } }, to, tb);
  n.feed = [{ rec: announce('bob', NOW - 20), rcpt: [] }, { rec: offer(me, myBox), rcpt: [] }, { rec: offer(key('carol').pub, box('carol')), rcpt: [] }];
  for (const ws of n.socks) ws.drop();
  await settle();
  p.net.advance(5000);
  assert.ok(await until(async () => (await settle(5), p.ev('__deals.length') >= 1)));
  assert.deepEqual(JSON.parse(p.ev('JSON.stringify(__deals)')), [[me, 'swap']], 'opened, in clear for the gameplay');
  assert.deepEqual(p.errors, []);
});
})();

// ─── federation-ui ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The multiplayer interface (95-modals/47-49-fed-*.js): joining with the policy first, the settings sheet, the quiet
// status dot, invite links, the move-file warning, the operator key, the leaderboards with their filters, the looking
// glass and the operator panel, and every sheet at 360 px on a phone. Fake relay nodes on a virtual clock, no network.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { load } = require('./harness');
const { fedPage, joinGame, settle, URL1, URL2, SERVERS_JSON, PL, key, rec, rid, canon, signText, box } = require('./helpers/fed');

const txt = (p) => p.ev("$('modalCard').textContent");
const click = (p, sel) => p.ev(`(()=>{const b=document.querySelector(${lit(sel)});if(!b)throw new Error('no '+${lit(sel)});b.click();})()`);
// Lets the core's timers and the sheets' async loads run, then waits until the page is quiet: no sheet load queued or
// running, no action busy, and the sheet unchanged over several checks. WebCrypto and IndexedDB answer on their own
// time, so real milliseconds go by while waiting (up to a few seconds, never a fixed guess).
async function run(p, ms = 3000) {
  for (let t = 0; t < ms; t += 500) { p.net.advance(500); await settle(); await new Promise((r) => setTimeout(r, 5)); }
  let last = null, same = 0;
  for (let i = 0; i < 400 && same < 4; i++) {
    const busy = p.ev('!!(typeof FU!=="undefined"&&(FU.loading||FU.loadNext||FU.busy))');
    if (busy) await p.ev('FU.loading||null');
    await settle(20); await new Promise((r) => setTimeout(r, 5));
    const html = p.ev("($('modalCard')||{}).innerHTML||''") + p.ev('JSON.stringify(fedStatus().state)');
    same = !busy && html === last ? same + 1 : 0; last = html;
  }
}
// Values from the page's realm, as plain values of this one.
const val = (p, x) => JSON.parse(p.ev(`JSON.stringify(${x})`));
async function joined(o = {}) {
  const p = fedPage({ registry: SERVERS_JSON, ...o });
  const n = p.net.node(URL1);
  assert.equal(await joinGame(p), null);
  await run(p);
  return { p, n };
}
const ann = (name, t, body) => rec(name, 'announce', t, { name: 'Net ' + name, asn: 4200000001, box: box(name), home: 'DE', day: 120, founded: 20000, pops: ['fra', 'ams'], ix: ['fra'], cust: 7,
  mix: { content: 200, eyeball: 700, enterprise: 100 }, traffic: { in: 1000, out: 900 }, policy: 'open', rates: {}, auto: { peering: 'auto', transit: 'auto', pni: 'review', swap: 'review', consortium: 'review', port: 'auto' }, ...body });

test('without WebCrypto Ed25519 multiplayer is not offered anywhere', async () => {
  const p = load();
  p.ev('ACT.start({});ACT.settings({})');
  await settle(40);
  p.ev('refreshSettings()');
  assert.doesNotMatch(txt(p), /Multimode/);
  p.ev('ACT.menu({})');
  assert.equal(p.ev(`!!document.querySelector('#modalCard [data-act="fuOpen"]')`), false);
  assert.equal(p.ev("$('hFed').hidden"), true);
  assert.deepEqual(p.errors, []);
});

test('joining: the catalog with each policy first, names are public, the dot turns green; leaving turns it off', async () => {
  const p = fedPage({ registry: SERVERS_JSON });
  const n = p.net.node(URL1);
  p.ev('ACT.start({});ACT.settings({})');
  await run(p, 500);
  assert.match(txt(p), /Multimode/, 'Settings has a Multimode line once Ed25519 is known to work');
  click(p, '#modalCard [data-act="fuOpen"]');
  await run(p, 1000);
  click(p, '#modalCard .btns [data-act="fuOpen"][data-args*="join"]');
  await run(p, 1000);
  assert.match(txt(p), /name is public on every server you join: better not to use your real name/);
  const cards = val(p, `[...document.querySelectorAll('#modalCard .fu-srv')].map(c=>({first:c.firstElementChild.className,name:c.querySelector('b').textContent,reg:!!c.querySelector('.fu-tag.reg')}))`);
  assert.deepEqual(cards.map((c) => c.name).sort(), ['Hop Shop', 'Packet Lunch']);
  assert.ok(cards.every((c) => c.first === 'fu-pol' && c.reg), 'the policy comes first, registry entries are marked');
  assert.match(txt(p), /Open: syncs with every open server/);
  click(p, `#modalCard [data-act="fuJoin"][data-args*="relay.example.net"]`);
  await run(p);
  assert.equal(p.ev('S.fed.on'), true);
  assert.deepEqual(val(p, 'S.fed.servers'), [URL1]);
  assert.match(txt(p), /Joined Packet Lunch/);
  assert.match(txt(p), /Packet Lunch/, 'the joined server is listed by name');
  assert.equal(p.ev("$('hFed').hidden"), false);
  assert.equal(p.ev("$('hFed').className"), 'fed-dot connected');
  // The server dies: a quiet dot, no modal, no red toast.
  p.ev('ACT.fuClose()');
  assert.match(txt(p), /Settings/, 'opened from Settings, closing goes back there');
  p.ev('ACT.settingsClose()');
  n.kill();
  await run(p, 2000);
  assert.equal(p.ev("$('hFed').className"), 'fed-dot offline');
  assert.match(p.ev("$('hFed').title"), /offline since/);
  assert.equal(p.ev("$('modal').hidden"), true, 'no dialog');
  assert.equal(p.ev("document.querySelectorAll('#toasts .toast.bad').length"), 0, 'no red toast');
  p.ev("ACT.fuOpen({v:'home'})");
  await run(p, 500);
  click(p, `#modalCard [data-act="fuLeave"]`);
  await settle(20);
  assert.equal(p.ev('S.fed.on'), false);
  assert.equal(p.ev("$('hFed').hidden"), true);
  assert.deepEqual(p.errors, []);
});

test('ineligible modes are explained, a typed address is checked, queued actions say so', async () => {
  const p = fedPage({ registry: SERVERS_JSON });
  p.ev("ACT.start({});S.mode='sandbox';ACT.fuOpen({v:'join'})");
  await run(p, 1000);
  assert.match(txt(p), /Sandbox and open-gates networks play alone/);
  assert.equal(p.ev(`document.querySelectorAll('#modalCard [data-act="fuJoin"]').length`), 0);
  p.ev("S.mode='normal';delete S.rules;ACT.fuOpen({v:'join'})");
  await run(p, 1000);
  p.ev("$('fuUrl').value='http://nope.example'");
  click(p, '#modalCard [data-act="fuJoinTyped"]');
  await run(p, 500);
  assert.match(txt(p), /That is not a server address/);
  assert.equal(p.ev('S.fed'), null, 'nothing joined, nothing made');
  // Joined but offline: an offer waiting in the queue says it is queued.
  p.net.node(URL1).up = false;
  p.ev(`$('fuUrl').value=${JSON.stringify(URL1)}`);
  click(p, '#modalCard [data-act="fuJoinTyped"]');
  await run(p, 2000);
  assert.equal(p.ev('S.fed.on'), true);
  p.ev(`S.fed.out.push({kind:'offer'});fuDot();ACT.fuOpen({v:'home'})`);
  await run(p, 500);
  assert.match(txt(p), /1 action is queued: it goes out when a server answers/);
  assert.match(p.ev("$('hFed').title"), /1 action queued/);
  assert.deepEqual(p.errors, []);
});

test('an invite link is taken from the address bar, mentioned on the title screen, and offered when joining', async () => {
  const p = fedPage({ registry: SERVERS_JSON, url: 'https://tests.invalid/#join=' + encodeURIComponent(URL2) });
  await settle(20);
  assert.equal(p.ev('location.hash'), '');
  assert.equal(p.ev('UI.fedInvite'), URL2);
  p.ev('showTitle()');
  assert.match(txt(p), /You were invited to wss:\/\/second\.example\.org:8443\/fed/);
  p.ev("ACT.start({});ACT.fuOpen({v:'join'})");
  await run(p, 1000);
  assert.match(txt(p), /You were invited/);
  assert.equal(p.ev(`document.querySelector('#modalCard .fu-box .fu-srv b').textContent`), 'Packet Lunch', 'the invite is recognised as a node of a known server');
  // A broken invite is ignored.
  const q = fedPage({ url: 'https://tests.invalid/#join=javascript%3Aalert(1)' });
  await settle(20);
  assert.equal(q.ev('UI.fedInvite||null'), null);
  assert.deepEqual(p.errors, []);
  assert.deepEqual(q.errors, []);
});

test('settings: share my country, mutes, the move file behind its warning, the operator key, quitting', async () => {
  const { p } = await joined();
  p.ev("window.__files=[];saveDl=(txt,nm,fn)=>__files.push({name:fn,text:txt});ACT.fuOpen({v:'home'})");
  await run(p, 500);
  // Joined, the settings fold behind one button (and stay unfolded while the sheet is open).
  assert.doesNotMatch(txt(p), /Share my country/);
  click(p, '#modalCard [data-act="fuFold"][data-args*="set"]');
  assert.match(txt(p), /Share my country/);
  assert.match(txt(p), /never anything finer/);
  click(p, '#modalCard [data-act="fuShare"][data-args*="false"]');
  assert.equal(p.ev('S.fed.share'), false);
  p.ev(`fedMute(${JSON.stringify(key('bob').pub)},true);fuRender()`);
  assert.equal(p.ev(`document.querySelectorAll('#modalCard [data-act="fuMute"]').length`), 1);
  click(p, '#modalCard [data-act="fuMute"]');
  assert.deepEqual(val(p, 'S.fed.muted'), []);
  // The move file: a warning first, then the one file with the key.
  click(p, '#modalCard [data-act="fuOpen"][data-args*="move"]');
  assert.match(txt(p), /Anyone with this file can post as your network/);
  assert.match(txt(p), /Never attach it to a bug report/);
  assert.equal(p.ev('__files.length'), 0, 'nothing downloaded before the warning is accepted');
  click(p, '#modalCard [data-act="fuMoveGo"]');
  assert.equal(p.ev('__files.length'), 1);
  assert.match(p.ev('__files[0].name'), /-move-PRIVATE\.json$/);
  // The operator key: a bad paste is refused, a good one kept on the device (never in the save), and removable.
  click(p, '#modalCard [data-act="fuOpen"][data-args*="opkey"]');
  p.ev("$('fuOpIn').value='not a key'");
  click(p, '#modalCard [data-act="fuOpKeyGo"]');
  await run(p, 500);
  assert.match(txt(p), /That is not an operator key/);
  p.ev(`$('fuOpIn').value=${JSON.stringify(key('anna').seed)}`);
  click(p, '#modalCard [data-act="fuOpKeyGo"]');
  await run(p, 500);
  assert.match(txt(p), /Operator key on this device/);
  assert.doesNotMatch(p.ev('JSON.stringify(S)'), new RegExp(key('anna').seed));
  click(p, '#modalCard [data-act="fuOpKeyDel"]');
  await run(p, 500);
  assert.match(txt(p), /Operator key removed/);
  assert.equal(await p.ev('fedOpKey()'), null);
  // Quitting asks first, then sends a signed leave and forgets the identity.
  click(p, '#modalCard [data-act="fuOpen"][data-args*="quit"]');
  assert.match(txt(p), /Leave Multimode for good\?/);
  click(p, '#modalCard [data-act="fuQuit"]');
  await run(p, 6000);
  assert.equal(p.ev('S.fed.key'), null);
  assert.equal(p.ev('S.fed.on'), false);
  assert.deepEqual(p.errors, []);
});

test('a shunned player is told why and that solo play goes on; 14 days unreachable gives one gentle suggestion', async () => {
  const { p, n } = await joined();
  p.ev("fedExclInfo=async()=>({shunned:true,reasons:['cheating','spam']});ACT.fuOpen({v:'home'})");
  await run(p, 500);
  assert.match(txt(p), /The federation excluded your network/);
  assert.match(txt(p), /Spam/);
  assert.match(txt(p), /Cheating/);
  assert.doesNotMatch(txt(p), /Spam: |\d servers?\b/, 'the reasons, never how many servers chose each');
  assert.match(txt(p), /plays on as always, solo and offline/);
  p.ev('ACT.fuClose()');
  // Last reached 15 days ago (this device remembers), and the server is gone now.
  const pub = p.ev('S.fed.key.pub');
  p.ev(`localStorage.setItem('sot-fed-seen',JSON.stringify({[${JSON.stringify(pub)}]:{t:FED.now()-15*86400,told:0}}))`);
  n.kill();
  await run(p, 2000);
  assert.equal(p.ev(`[...document.querySelectorAll('#toasts .toast')].filter(t=>/not answered for two weeks/.test(t.textContent)).length`), 1);
  assert.equal(p.ev("document.querySelectorAll('#toasts .toast.bad').length"), 0);
  assert.equal(p.ev("$('modal').hidden"), true);
  p.net.advance(60000); await settle();
  assert.equal(p.ev(`[...document.querySelectorAll('#toasts .toast')].filter(t=>/not answered for two weeks/.test(t.textContent)).length`), 1, 'only once');
  p.ev("ACT.fuOpen({v:'home'})");
  await run(p, 500);
  assert.match(txt(p), /not answered for two weeks/);
  assert.deepEqual(p.errors, []);
});

// A board: Bob and Carol (AI) and this network, ranked by a fake server that filters as a relay does (only the
// filters these tests use), and their announces as heard from Packet Lunch.
async function seedBoard(p, n) {
  const me = p.ev('S.fed.key.pub'), now = p.ev('FED.now()');
  const nets = [{ key: key('bob').pub, value: 3, ai: false, pol: 'open' }, { key: key('carol').pub, value: 2, ai: true, model: 'm1', pol: 'selective' }, { key: me, value: 1, ai: false, pol: 'open' }];
  if (n) n.ranks = (f) => {
    const F = f.filters || {};
    if (f.measure === 'growth') return { slot: 0, n: 0, rows: [], me: null };
    const ok = (x) => !(f.division === 'ai' && !x.ai || f.division === 'human' && x.ai || F.model != null && x.model !== F.model || F.policy != null && x.pol !== F.policy);
    const rows = nets.filter(ok).map((x, i) => ({ rank: i + 1, key: x.key, value: x.value, asn: 4200000001, ai: x.ai }));
    const mi = rows.findIndex((r) => r.key === me);
    return { slot: now - (now % 300), n: rows.length, rows, me: { rank: mi >= 0 ? mi + 1 : null, value: 1 } };
  };
  if (n) n.facets = { models: ['m1'], harnesses: ['h1'], from: ['DE'], homes: ['DE'] };
  for (const [nm, pol] of [['bob', 'open'], ['carol', 'selective']]) {
    const r = ann(nm, now - 100, { name: nm === 'bob' ? 'Bob <b>Net</b>' : 'Carol Bot', policy: pol, ...(pol === 'selective' ? { cond: { minMbps: 0, maxRatio: 300, minShared: 1, rpki: false, tier1: false, ai: true } } : {}) });
    await p.ev(`fedAnnPut({rec:${JSON.stringify(r)},id:${JSON.stringify(rid(r))}},${now - 100},${JSON.stringify(PL.id)})`);
  }
}

test('leaderboards: three boards, divisions with robot badges, own row in place, filters combine, offline "as of"', async () => {
  const { p, n } = await joined();
  await seedBoard(p, n);
  p.ev("ACT.fuOpen({v:'boards'});ACT.fuQ({k:'board',v:'pops'})");
  await run(p, 500);
  const rows = () => val(p, `[...document.querySelectorAll('#modalCard .fu-board .fu-row:not(.fu-me)')].map(r=>r.querySelector('.fu-nm').textContent.trim()+(r.querySelector('.fu-bot')?' 🤖':''))`);
  assert.deepEqual(rows(), ['Bob ‹b›Net‹/b›', 'Carol Bot 🤖'], 'names as typed, markup turned into look-alikes (fedSafeName); the AI with its robot');
  assert.equal(p.ev(`document.querySelectorAll('#modalCard .fu-board b b').length`), 0, 'a typed name is never markup');
  assert.match(p.ev(`document.querySelector('#modalCard .fu-board .fu-me').textContent`), /^3.*you/s, 'own row in place with its rank');
  assert.match(txt(p), /All your servers, merged/);
  assert.doesNotMatch(txt(p), /as of /, 'a fresh answer');
  click(p, '#modalCard [data-act="fuQ"][data-args*="\\"ai\\""]');
  await run(p, 500);
  assert.deepEqual(rows(), ['Carol Bot 🤖']);
  assert.match(txt(p), /not in this slice/);
  click(p, '#modalCard [data-act="fuQ"][data-args*="\\"all\\""]');
  await run(p, 500);
  // More filters: a second sheet; a policy chip filters and shows as an active chip that removes itself.
  click(p, '#modalCard [data-act="fuOpen"][data-args*="filters"]');
  await run(p, 500);
  assert.equal(p.ev("$('modalCard').querySelector('.fedui').dataset.fu"), 'filters');
  for (const t of [/AI setup/, /Region/, /Home market/, /Players from/, /Network age/, /Tier 1/, /Peering policy/, /Peers with me/]) assert.match(txt(p), t);
  click(p, '#modalCard [data-act="fuQ"][data-args*="selective"]');
  await run(p, 500);
  assert.match(txt(p), /Show 1 network/);
  p.ev(`(()=>{const s=$('fuF_model');s.value='m1';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await run(p, 500);
  assert.equal(p.ev('UI.fu.q.model'), 'm1');
  click(p, '#modalCard .cta [data-act="fuOpen"]');
  await run(p, 500);
  assert.deepEqual(rows(), ['Carol Bot 🤖']);
  assert.equal(p.ev(`document.querySelectorAll('#modalCard .fu-chip.act').length`), 2);
  click(p, '#modalCard .fu-chip.act[data-args*="policy"]');
  click(p, '#modalCard .fu-chip.act[data-args*="model"]');
  await run(p, 500);
  assert.equal(rows().length, 2);
  // The boards open on now; the 24-hour board is asked once here, so it is kept for offline below.
  assert.equal(p.ev('fuQ().measure'), 'now');
  click(p, '#modalCard [data-act="fuQ"][data-args*="measure"][data-args*="\\"total\\""]');
  await run(p, 500);
  assert.equal(rows().length, 2);
  // Growth needs two days of records: nobody yet, and it says why.
  click(p, '#modalCard [data-act="fuQ"][data-args*="growth"]');
  await run(p, 500);
  assert.match(txt(p), /third day/);
  // Offline: the last answer of a slice, "as of" when it came.
  n.kill();
  await run(p, 500);
  click(p, '#modalCard [data-act="fuQ"][data-args*="measure"][data-args*="\\"total\\""]');
  await run(p, 500);
  assert.equal(rows().length, 2);
  assert.match(txt(p), /as of /, 'offline: the time of the kept answer');
  assert.ok(!n.asks.some((f) => f.m === 'board'));
  assert.deepEqual(p.errors, []);
});

test('looking glass: servers, policies, players; votes and the tally only for an operator, with the operator panel', async () => {
  const { p, n } = await joined();
  await seedBoard(p, n);
  const now = p.ev('FED.now()'), target = key('bob').pub;
  const vote = rec('anna', 'shun', now - 3600, { server: PL.id, target, reason: 'spam' });
  p.ev("ACT.fuOpen({v:'glass'})");
  await run(p, 500);
  assert.match(txt(p), /2 servers known/);
  assert.match(txt(p), /Packet Lunch In the registry/);
  assert.match(txt(p), /syncs openly · 2 players · 3 operators/);
  assert.doesNotMatch(txt(p), /Shun votes/, 'players see no votes');
  // A network's read-only status: no tally for a player.
  click(p, `#modalCard [data-act="fuOpen"][data-args*=${lit(JSON.stringify(target).slice(1, -1))}]`);
  await run(p, 500);
  assert.match(txt(p), /AS4200000001/);
  assert.doesNotMatch(txt(p), /votes needed|Shun votes|Excluded by the federation/);
  assert.equal(p.ev(`document.querySelectorAll('#modalCard .fu-op').length`), 0, 'no operator tools without an operator key');
  // Excluded by the joined server: shown as the outcome only.
  n.exclude([target]);
  for (const ws of n.socks) ws.drop();
  await run(p, 6000);
  p.ev(`ACT.fuOpen({v:'net',key:${JSON.stringify(target)}})`);
  await run(p, 500);
  assert.match(txt(p), /Excluded by the federation/);
  assert.doesNotMatch(txt(p), /votes needed/);
  // With Anna's operator key: the votes and the tally, the panel on her server, and hide and shun on the network.
  assert.equal(await p.ev(`fedOpKeySet(${JSON.stringify(key('anna').seed)})`), true);
  await p.ev(`fedVotesAdd([{id:${JSON.stringify(rid(vote))},rec:${JSON.stringify(vote)}}])`);
  p.ev("ACT.fuOpen({v:'glass'})");
  await run(p, 500);
  assert.match(txt(p), /Packet Lunch voted to shun Bob ‹b›Net‹\/b› · Spam/);
  assert.match(txt(p), /Only server operators see votes/);
  p.ev(`ACT.fuOpen({v:'net',key:${JSON.stringify(target)}})`);
  await run(p, 500);
  assert.match(txt(p), /1 of 5 votes needed/);
  assert.match(txt(p), /Spam: 1 server/);
  p.ev(`ACT.fuOpen({v:'server',id:${JSON.stringify(PL.id)}})`);
  await run(p, 500);
  for (const t of [/Operator panel/, /Proposals to sign/, /Node status/, /Recent errors/]) assert.match(txt(p), t);
  assert.match(txt(p), /wss:\/\/relay\.example\.net\/fed\s*connected/);
  assert.match(txt(p), /second\.example\.org:8443\/fed\s*not in use by this game/);
  p.ev(`ACT.fuOpen({v:'net',key:${JSON.stringify(target)}})`);
  await run(p, 500);
  assert.match(txt(p), /Operator actions on Packet Lunch/);
  assert.match(txt(p), /This server votes to shun it \(Spam\)/);
  click(p, '#modalCard [data-act="fuOpHide"][data-args*="\\"hide\\""]');
  await run(p, 500);
  const hide = n.puts.find((r) => r.kind === 'hide');
  assert.ok(hide, 'a signed hide went out');
  assert.deepEqual(hide.body.hide, [target]);
  assert.match(txt(p), /Unhide/);
  click(p, '#modalCard [data-act="fuOpShun"]');// withdraw the vote
  await run(p, 500);
  assert.ok(n.puts.some((r) => r.kind === 'unshun' && r.body.target === target));
  click(p, '#modalCard [data-act="fuOpShun"][data-args*="cheating"]');
  await run(p, 500);
  assert.ok(n.puts.some((r) => r.kind === 'shun' && r.body.reason === 'cheating'));
  // Only pre-made reasons: anything else is refused before signing.
  assert.equal((await p.ev(`fedOpShun(${JSON.stringify(PL.id)},${JSON.stringify(target)},'i do not like them')`)).error, 'bad_field');
  assert.deepEqual(p.errors, []);
});

test('every multiplayer sheet works on a 360 px phone, in portrait and landscape, with the tab bar', async () => {
  const { p, n } = await joined();
  await seedBoard(p, n);
  await p.ev(`fedOpKeySet(${JSON.stringify(key('anna').seed)})`);
  const css = p.ev(`[...document.querySelectorAll('style')].map(s=>s.textContent).join('')`);
  assert.doesNotMatch(css, /fu-chips[^{]*\{[^}]*overflow-x:auto/, 'no chip row scrolls sideways');
  for (const [w, h] of [[360, 740], [740, 360]]) {
    p.ev(`window.innerWidth=${w};window.innerHeight=${h};renderTabbar()`);
    assert.equal(p.ev('isPhone()'), true);
    assert.equal(p.ev("$('tabbar').hidden"), false, 'the tab bar stays');
    for (const v of [{ v: 'home' }, { v: 'join' }, { v: 'boards' }, { v: 'filters' }, { v: 'glass' }, { v: 'server', id: PL.id }, { v: 'net', key: key('bob').pub }, { v: 'move' }, { v: 'quit' }, { v: 'opkey' }]) {
      p.ev(`ACT.fuOpen(${JSON.stringify(v)})`);
      await run(p, 500);
      assert.equal(p.ev("$('modal').hidden"), false, v.v);
      assert.equal(p.ev("$('modalCard').querySelector('.fedui').dataset.fu"), v.v);
      assert.ok(p.ev(`!!document.querySelector('#modalCard [data-act="fuClose"]')`), `${v.v}: can be closed`);
      // Nothing is laid out wider than the phone: no fixed widths in the sheet.
      assert.equal(p.ev(`[...document.querySelectorAll('#modalCard [style]')].filter(e=>/(^|;)\\s*(min-)?width:\\s*[4-9]\\d\\dpx/.test(e.getAttribute('style'))).length`), 0, v.v);
      assert.doesNotMatch(txt(p), /fedui\./, `${v.v}: no label shows untranslated`);
    }
    // "More filters" is a second sheet on phones, with its own way back to the board.
    p.ev("ACT.fuOpen({v:'boards'})");
    await run(p, 300);
    click(p, '#modalCard .fu-more');
    await run(p, 300);
    assert.equal(p.ev("$('modalCard').querySelector('.fedui').dataset.fu"), 'filters');
    click(p, '#modalCard .fu-back');
    await run(p, 300);
    assert.equal(p.ev("$('modalCard').querySelector('.fedui').dataset.fu"), 'boards');
  }
  assert.deepEqual(p.errors, []);
});

test('the operator panel lists a pending proposal and signs it with the operator key', async () => {
  const { p, n } = await joined();
  const now = p.ev('FED.now()'), body = { server: PL.id, prev: PL.server.body.head, action: 'add_operator', target: key('dave').pub };
  const prop = { v: 1, kind: 'operators', key: key('anna').pub, t: now - 100, body };
  prop.sigs = [{ key: key('anna').pub, sig: signText(key('anna'), canon(prop)) }];
  n.feed = [{ rec: PL.genesis }, ...PL.chain.map((r) => ({ rec: r })), { rec: prop }];
  n.cosigns = [];
  const take = n.take.bind(n);
  n.take = (ws, t) => { const f = JSON.parse(t); if (f.m === 'cosign') { n.cosigns.push(f); n.send(ws, { m: 'ack', id: f.id, rid: f.rid, dup: false }); return; } take(ws, t); };
  await p.ev(`fedOpKeySet(${JSON.stringify(key('ben').seed)})`);
  p.ev(`ACT.fuOpen({v:'server',id:${JSON.stringify(PL.id)}})`);
  await run(p, 1000);
  assert.match(txt(p), /Add an operator/);
  assert.match(txt(p), /1 of 3 signatures/);
  click(p, '#modalCard [data-act="fuOpSign"]');
  await run(p, 1000);
  assert.equal(n.cosigns.length, 1);
  assert.equal(n.cosigns[0].key, key('ben').pub);
  const { sigs, ...unsigned } = prop;
  assert.equal(n.cosigns[0].rid, rid(unsigned));
  assert.deepEqual(p.errors, []);
});

test('closing a modal gives keyboard focus back to what opened it', async () => {
  const p = load();
  p.ev("ACT.start({});const b=document.createElement('button');b.id='opener';document.body.appendChild(b);b.focus();document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));ACT.menu({})");
  assert.notEqual(p.ev('document.activeElement.id'), 'opener', 'focus moved into the modal');
  p.ev('closeModal()');
  assert.equal(p.ev('document.activeElement.id'), 'opener');
  // Closed with a click, focus is not handed back: Space would press the opener again instead of pausing (#381).
  p.ev("const b=document.getElementById('opener');b.focus();ACT.menu({});document.getElementById('modalCard').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));closeModal()");
  assert.notEqual(p.ev('document.activeElement.id'), 'opener');
  assert.deepEqual(p.errors, []);
});
})();

// ─── federation-update ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Relay versions and update notices (docs/RELAY.md "Update notices", FEDERATION-PROTOCOL 9.3 welcome and update, 10.8
// entry impl): the looking glass shows what each node of a server runs, from the node's welcome or its server's own
// catalog entry; an operator's panel shows the update banner a node sends only to sessions that proved an operator
// key, louder for a security fix, with the notes link only when it is https. Fake nodes, no network.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fedPage, joinGame, settle, until, URL1, NOW, SERVERS_JSON, PL, key } = require('./helpers/fed');

const txt = (p) => p.ev("$('modalCard').textContent");
const html = (p) => p.ev("$('modalCard').innerHTML");
const entry = (s, path, seen, impl) => ({ genesis: s.genesis, chain: s.chain, server: s.server, path, seen, impl });
const [N1, N2] = PL.server.body.nodes;
async function open(p, v) { p.ev(`ACT.fuOpen(${JSON.stringify(v)})`); for (let i = 0; i < 40; i++) { p.net.advance(200); await settle(5); } }

test('the looking glass shows each node\'s relay version: from its welcome, else from its server\'s entry', async () => {
  const p = fedPage({ registry: SERVERS_JSON });
  const n = p.net.node(URL1);
  n.impl = { name: 'tubes-relay', version: '3.6.0' };
  // The server's own entry: the second node runs 3.5.0; an item for a node it does not have and a malformed one are left out.
  n.gossip = [entry(PL, [PL.id], NOW - 60, [{ node: N1.key, name: 'tubes-relay', version: '3.4.0' }, { node: N2.key, name: 'tubes-relay', version: '3.5.0' },
    { node: key('stranger').pub, name: 'tubes-relay', version: '9.9.9' }, { node: N2.key, name: 'tubes-relay', version: '<b>x</b>' }])];
  assert.equal(await joinGame(p), null);
  assert.ok(await until(async () => (await settle(5), JSON.parse(await p.ev('fedServers().then(l=>JSON.stringify(l))')).some((s) => s.relays && s.relays[N2.key]))));
  const s = JSON.parse(await p.ev('fedServers().then(l=>JSON.stringify(l))')).find((x) => x.id === PL.id);
  assert.deepEqual(s.relays, { [N1.key]: { name: 'tubes-relay', version: '3.4.0' }, [N2.key]: { name: 'tubes-relay', version: '3.5.0' } });
  assert.deepEqual(JSON.parse(p.ev('JSON.stringify(FED.st[' + JSON.stringify(URL1) + '].impl)')), { name: 'tubes-relay', version: '3.6.0' });
  await open(p, { v: 'server', id: PL.id });
  // The node this game is connected to said 3.6.0 itself: that wins over the entry's older 3.4.0.
  assert.match(txt(p), /Relay software\s*relay\.example\.net relay 3\.6\.0\s*second\.example\.org:8443 relay 3\.5\.0/);
  assert.doesNotMatch(txt(p), /9\.9\.9|<b>x/);
  // A player sees no operator panel and no update banner.
  assert.equal(p.ev("document.querySelectorAll('#modalCard .fu-upd').length"), 0);
  assert.deepEqual(p.errors, []);
});

test('an operator gets the update banner, louder for a security fix; the notes link is https only', async () => {
  const p = fedPage({ registry: SERVERS_JSON });
  const n = p.net.node(URL1);
  n.update = { version: '3.7.0', security: true, notes: 'https://github.com/fjaeckel/seriesoftubes/releases/tag/v3.7.0', source: 'feed' };
  assert.equal(await joinGame(p), null);
  await settle(20);
  assert.equal(p.ev('JSON.stringify(FED.upd)'), '{}', 'no notice before an operator key is proved');
  assert.equal(await p.ev(`fedOpKeySet(${JSON.stringify(key('anna').seed)})`), true);
  assert.ok(await until(async () => (await settle(5), p.ev(`!!FED.upd[${JSON.stringify(PL.id)}]`))));
  await open(p, { v: 'server', id: PL.id });
  assert.match(txt(p), /Operator panel\s*⚠️ Security update available\s*Relay 3\.7\.0 fixes a security issue/);
  assert.equal(p.ev("document.querySelector('#modalCard .fu-upd').className"), 'fu-box fu-upd bad');
  const a = p.ev("(()=>{const a=document.querySelector('#modalCard .fu-upd a');return a&&[a.getAttribute('href'),a.rel,a.target].join(' ')})()");
  assert.equal(a, 'https://github.com/fjaeckel/seriesoftubes/releases/tag/v3.7.0 noopener noreferrer _blank');

  // From GitHub releases (relay.json could not be read), a plain update, a link that is not https: no link.
  p.ev(`fedIn([...FED.live.conns.values()][0],${JSON.stringify(JSON.stringify({ m: 'update', version: '3.8.0', security: false, notes: 'javascript:alert(1)', source: 'github' }))})`);
  await open(p, { v: 'server', id: PL.id });
  assert.match(txt(p), /⬆️ Update available\s*Relay 3\.8\.0 is out\. Update your nodes when you can\. From GitHub releases\./);
  assert.equal(p.ev("document.querySelector('#modalCard .fu-upd').className"), 'fu-box fu-upd');
  assert.equal(p.ev("document.querySelectorAll('#modalCard .fu-upd a').length"), 0);
  // A malformed notice changes nothing and does not drop the connection.
  p.ev(`fedIn([...FED.live.conns.values()][0],${JSON.stringify(JSON.stringify({ m: 'update', version: '<img src=x onerror=alert(1)>', security: true }))})`);
  assert.equal(p.ev(`FED.upd[${JSON.stringify(PL.id)}].version`), '3.8.0');
  assert.equal(p.ev('fedStatus().state'), 'connected');
  assert.doesNotMatch(html(p), /onerror/);
  // On a phone the banner fits: nothing wider than the screen.
  p.ev('window.innerWidth=360;window.innerHeight=740;renderTabbar()');
  await open(p, { v: 'server', id: PL.id });
  assert.equal(p.ev('isPhone()'), true);
  assert.equal(p.ev("document.querySelectorAll('#modalCard .fu-upd').length"), 1);
  assert.deepEqual(p.errors, []);
});

test('fedUpdOf and fedImpls keep only well-formed values', () => {
  const p = fedPage({ registry: SERVERS_JSON });
  const u = (f) => JSON.parse(p.ev(`JSON.stringify(fedUpdOf(${JSON.stringify(f)}))`));
  assert.deepEqual(u({ version: '3.6.0', security: 'yes', notes: 'https://a.example/n' }), { version: '3.6.0', security: false, notes: 'https://a.example/n', github: false });
  assert.equal(u({ version: '3.6.0', source: 'github' }).github, true);
  assert.equal(u({ version: '3.6.0', source: 'gossip' }).github, false, 'gossip is no update source');
  assert.equal(u({ version: '3.6.0', notes: 'https://user:pw@a.example/' }).notes, null);
  assert.equal(u({ version: '3.6.0', notes: 'http://a.example/' }).notes, null);
  assert.equal(u({ version: 'x'.repeat(41) }), null);
  assert.equal(u({}), null);
  const im = (l) => JSON.parse(p.ev(`JSON.stringify(fedImpls(${JSON.stringify(l)},${JSON.stringify(PL.server.body.nodes)}))`));
  assert.deepEqual(im('nope'), {});
  assert.deepEqual(im(Array(17).fill({ node: N1.key, name: 'tubes-relay', version: '1.0.0' })), {}, 'more than 16: ignored');
  assert.deepEqual(im([{ node: N1.key, name: 'other-relay', version: '0.1' }]), { [N1.key]: { name: 'other-relay', version: '0.1' } });
  assert.deepEqual(p.errors, []);
});
})();
