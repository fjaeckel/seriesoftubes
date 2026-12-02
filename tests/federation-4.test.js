// Multiplayer federation: servers, gossip, trust, deals, waves and its screens. (part 4 of 5)
// One block per area, each in a function of its own so their names never clash.

// ─── fed-review-flow ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Answering requests from other players on a phone (94-dashboard/92-fedplay.js, 90-actions/94-fedplay.js): the
// Multimode sheet's "Waiting for your answer" list answers in place, a tap on a requester opens that network's own
// sheet (by its key: ASNs can collide), which names it, shows what it asks and has a Back to the list where it was
// and a Next to the following request. Local state only: the federation's reads are fixed answers and signing is a
// stub, so nothing here opens a socket or reads a server.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const crypto = require('node:crypto');
const { load } = require('./harness');

const J = lit;
const K = (n) => crypto.createHash('sha256').update('fed-review-flow ' + n).digest('base64url');
// Hop Along and Hop Scotch share an ASN on purpose (§3.4: the key is who a network is, not its number).
const NETS = ['Ping Floyd', 'Packet Shakur', 'Hop Along', 'Hop Scotch', 'Routing Stones', 'Byte Club', 'Tubular Bells', 'Fiber Optimist']
  .map((name, i) => ({ key: K(i), name, asn: i === 3 ? 4200000102 : 4200000100 + i }));
const STUBS = `(()=>{const now=FED.now(),U1='wss://a.example/fed',N=${J(NETS)};
  const SRVS=[{id:'sA',name:'Packet Lunch',source:'registry',sync:'open',nodes:[{url:U1,key:${J(K('nA'))}}],operators:[${J(K('oA'))}],langs:['en'],noLogs:true,desc:'',answered:now-60}];
  window.RF={SRVS,N,U1};FU.can=true;FED.set=()=>0;FED.clear=()=>{};// no timers: nothing refreshes on its own
  Object.assign(window,{fedServers:async()=>SRVS.slice(),fedOpKey:async()=>null,fedGet:async()=>null,fedVotesTidy:async()=>{},fedShunned:async()=>[],fedHides:async()=>null,
    fedExclInfo:async()=>({shunned:false,confirmed:false,servers:[],reasons:[]}),fedAsn:async()=>4200000999,fedCatalogLoad:async()=>true,fedNetsStats:async()=>new Map(),
    fedWake:()=>{},fedPlayRefresh:async()=>{},fedPlayRun:async()=>{},fedRankView:async()=>null,
    fedSignMine:async(kind,body,f)=>({v:1,kind,key:f.key.pub,t:FED.now(),body,sig:'x'}),
    fedNetworks:async()=>N.map(n=>({key:n.key,srv:['sA'],quiet:{state:'active',factor:1000},rec:{t:now,body:{name:n.name,asn:n.asn,home:'DE',policy:'open',pops:['fra'],ix:['fra'],cust:1,day:10}}}))});})()`;
// Requests waiting for review, oldest first: [network index, deal]. Routing Stones asks twice.
const RQ = [[0, 'peering'], [1, 'transit'], [2, 'peering'], [3, 'peering'], [4, 'peering'], [4, 'transit']];

// A joined game on a phone held upright (360 px), the eight players in play, RQ waiting for this network's answer.
// The width is set after the game starts: a new game at 360 px in jsdom never gets past its first screen.
function joined() {
  const p = load();
  p.ev("ACT.start({});S.cash=1e8;ACT.launchBB({city:'fra'})");
  p.ev('window.innerWidth=360;window.innerHeight=740');
  p.ev(STUBS);
  p.ev(`(()=>{const now=FED.now(),me=${J(K('me'))};
    S.fed={...fedNewState(),on:true,key:{pub:me,priv:${J(K('priv'))}},servers:[RF.U1],joined:Math.floor(now/86400)-40,deals:[]};
    FED.live={fed:S.fed,conns:new Map()};FED.st={[RF.U1]:{state:'connected',since:now-60,server:'sA',node:RF.U1}};
    S.fedn={h:'rf',nets:RF.N.map((n,i)=>({k:n.key,name:n.name,asn:n.asn,home:'DE',pops:['fra'],ix:['fra'],mix:[300,600,100],tr:1000*(i+1),cust:1,pol:'open',q:1000,st:'active',ai:false,t1:false,bid:'b'+i,at:now}))};
    const T={peering:{at:['fra'],via:'ix'},transit:{mbps:10000,perGbps:120,term:90,at:['fra']}};
    fedP().rq=${J(RQ)}.map(([n,deal],i)=>({id:'rq'+i,rec:{v:1,kind:'offer',key:RF.N[n].key,t:now-600+i,body:{deal,terms:T[deal]}}}));
    FEDN.h='';compute();})()`);
  assert.equal(p.ev('isPhone()'), true, 'a phone layout');
  assert.equal(p.ev('S.fedn.nets.length'), 8);
  return p;
}
// Lets the sheet's loads and the answers' promises finish (no timers run: FED.set is a stub).
const settle = async (p) => {
  for (let i = 0; i < 30; i++) { await new Promise((r) => setTimeout(r, 2)); if (p.ev('!!(FU.loading||FU.loadNext)')) await p.ev('FU.loading||null'); }
};
// Arrays made in the page are of its realm: read them back as JSON, so deepEqual compares only what they hold.
const js = (p, x) => JSON.parse(p.ev(`JSON.stringify(${x})`));
const click = (p, sel) => p.ev(`(()=>{const b=document.querySelector(${J(sel)});if(!b)throw new Error('no button '+${J(sel)});b.click();})()`);
// Which sheet is open: the Multimode sheet's view, or a player network's sheet by the name in its title.
const sheet = (p) => p.ev("(()=>{const f=$('modalCard').querySelector('.fedui');return $('modal').hidden?'closed':f?'fu:'+f.dataset.fu:'net:'+$('modalCard').querySelector('h2').textContent.trim();})()");
// The Multimode sheet's list: each request row's network name, AS number and key fingerprint as shown.
const LIST = "#modalCard .fedui .fp-wait .fp-rq";
const listed = (p) => js(p, `[...document.querySelectorAll(${J(LIST)})].map(r=>r.querySelector('.fp-rqh .nm').textContent.split('·')[0].replace(/AS\\d+.*$/s,'').trim())`);
const rowOf = (p, name) => { const i = listed(p).indexOf(name); assert.ok(i >= 0, name + ' waits in the list'); return i; };
const inRow = (p, name, sel) => {
  const i = rowOf(p, name);
  p.ev(`(()=>{const b=[...document.querySelectorAll(${J(LIST)})][${i}].querySelector(${J(sel)});if(!b)throw new Error('no '+${J(sel)}+' for '+${J(name)});b.click();})()`);
};
// A player network's sheet: its header (eyebrow), the requests of its own that wait (deal names), its Next button.
const eyebrow = (p) => p.ev("$('modalCard').querySelector('.eyebrow').textContent");
const own = (p) => js(p, "[...document.querySelectorAll('#modalCard .fp-wait .fp-rq .fp-rqh .nm')].map(x=>x.textContent.trim())");
const backInHead = (p) => p.ev("(()=>{const h=$('modalCard').firstElementChild,b=h&&h.querySelector(':scope>[data-act=\"fpBack\"]');return b?b.getAttribute('aria-label'):null;})()");

test('Accept and Decline in the waiting list answer that request and keep the list, even after another player\'s sheet was open', async () => {
  const p = joined();
  // Earlier, another player's sheet was open (from the players card: no Back, only ×) and closed with ×.
  await p.ev(`ACT.fpNet({key:RF.N[6].key})`);
  assert.equal(sheet(p), 'net:Tubular Bells');
  assert.equal(backInHead(p), null, 'opened from the players card: nothing to go back to');
  click(p, '#modalCard [data-act="closeModal"]');
  assert.equal(sheet(p), 'closed');
  // The pink Review button opens the Multimode sheet, where six requests from five networks wait.
  p.ev('ACT.fpQueue()'); await settle(p);
  assert.equal(sheet(p), 'fu:home');
  assert.deepEqual(listed(p), ['Ping Floyd', 'Packet Shakur', 'Hop Along', 'Hop Scotch', 'Routing Stones', 'Routing Stones']);
  inRow(p, 'Packet Shakur', '[data-act="fpAccept"]'); await settle(p);
  assert.equal(sheet(p), 'fu:home', 'the list stays: no other player\'s sheet opens over it');
  assert.deepEqual(js(p, "S.fed.deals.map(d=>[d.name,d.deal,d.st])"), [['Packet Shakur', 'transit', 'run']], 'the deal tapped, with the network tapped');
  assert.deepEqual(listed(p), ['Ping Floyd', 'Hop Along', 'Hop Scotch', 'Routing Stones', 'Routing Stones'], 'the answered request leaves the list at once');
  inRow(p, 'Hop Along', '[data-act="fpDecline"]'); await settle(p);
  assert.equal(sheet(p), 'fu:home');
  assert.deepEqual(listed(p), ['Ping Floyd', 'Hop Scotch', 'Routing Stones', 'Routing Stones']);
  assert.equal(p.ev("S.fedp.rq.some(q=>q.rec.key===RF.N[2].key)"), false, 'Hop Along\'s request is declined');
  assert.equal(p.ev("S.fedp.rq.some(q=>q.rec.key===RF.N[3].key)"), true, 'not the one of Hop Scotch, which shares its ASN');
  assert.deepEqual(p.errors, []);
});

})();

// ─── federation-abuse ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// What a player with a modified game (or a script with valid keys) can push through the servers into other players'
// games, one regression test each: flooding the announce store, renewing someone else's deal, inflating a seller's
// books, a changing founded day, filling the consortium list and the review queue, choosing the day's leaker and
// co-founding terms off the lists. Fake nodes, a virtual clock; seeded, nothing left to luck.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { fedPage, joinGame, settle, until, URL1, NOW, rec, rid, key, asn, box, sealRec } = require('./helpers/fed');
const { load } = require('./harness');

const DAY = 86400;
const AUTO = { peering: 'auto', transit: 'auto', pni: 'review', swap: 'review', consortium: 'review', port: 'auto', wave: 'auto' };
const J = lit;
function ann(name, over = {}, t = NOW - 60) {
  const k = key(name);
  return rec(name, 'announce', t, { name: over.name || 'Ping Floyd', asn: asn(k.pub), box: box(name), home: 'DE', day: 400, founded: 20000, pops: ['fra', 'ams', 'lon'], ix: ['fra', 'ams'], cust: 30,
    mix: { content: 600, eyeball: 300, enterprise: 100 }, traffic: { in: 40000, out: 90000 }, policy: 'open', rates: {}, auto: AUTO, ...over });
}
const json = (p, x) => JSON.parse(p.ev(`JSON.stringify(${x})`));
const plain = (v) => JSON.parse(JSON.stringify(v));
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
const spyAnswers = (p) => p.ev('window.__ans=[];{const A=fedAnswer;fedAnswer=(s,r,id,why)=>{__ans.push([id,why]);return A(s,r,id,why);};}');
// Selling transit (auto): the card is announced; offer(from, dt, over) is a transit offer on it from that network.
async function sellTransit(feed = [ann('alice')], card = { perGbps: 1, commit: [], term: 30 }) {
  const { p, n } = await game(feed);
  p.ev(`fedTermsApply({pol:'open',rates:{transit:${J(card)}},auto:{transit:'auto',peering:'auto'}})`);
  assert.ok(await until(async () => (await settle(5), p.ev('!!(S.fedp.mine[0]&&S.fedp.mine[0].body.rates.transit)'))), 'card announced');
  const mine = json(p, 'S.fedp.mine[0]'), to = p.ev('S.fed.key.pub');
  const offer = (from, dt, over = {}) => sealRec(from, 'offer', p.net.now() + dt,
    { to, deal: 'transit', basis: mine.id, terms: { mbps: 10000, perGbps: mine.body.rates.transit.perGbps, term: 30, at: ['fra'] }, ...over }, to, mine.body.box);
  return { p, n, offer, mine, to };
}

test('a flood of new networks never pushes a partner out of the store, nor ends its deal', async () => {
  const { p, n, offer } = await sellTransit([ann('alice'), ann('bob', { name: 'Bob Net' })]);
  await resync(p, n, [offer('alice', 0)]);
  assert.ok(await until(async () => (await settle(5), p.ev("S.fed.deals.length===1&&S.fed.deals[0].st==='run'"))), 'deal runs');
  const alice = key('alice').pub, bob = key('bob').pub;
  // Bob has been known for ten days (no deal): history, so he outlasts networks first heard just now.
  p.ev(`(async()=>{const o=await fedGet('ann',${J(bob)});o.fs=o.heard-10*86400;await fedPut('ann',${J(bob)},o);})()`);
  await settle(5);
  await p.ev(`(async()=>{const now=fedNow(),A=S.fedp.mine[0].body;for(let i=0;i<5600;i++){const k=('s'+i).padEnd(42,'Q')+'A';
     await fedAnnPut({rec:{v:1,kind:'announce',key:k,t:now-5,body:{...A,name:'Sybil '+i,asn:4200000001}},id:('i'+i).padEnd(43,'Z')},fedSlot(now),'x');}})()`);
  assert.ok(await p.ev("fedCount('ann')") <= 5500, 'the store stays bounded');
  assert.ok(await p.ev(`fedGet('ann',${J(alice)})`), 'the partner stays');
  assert.ok(await p.ev(`fedGet('ann',${J(bob)})`), 'a network known for long stays');
  await p.ev('fedPlayRefresh()'); await settle(10);
  assert.equal(p.ev('S.fed.deals[0].st'), 'run');
  // Even with its announce gone from this browser (another save's flood, a cleared store), the deal goes on...
  await p.ev(`fedDel('ann',${J(alice)})`);
  await p.ev('fedPlayRefresh()'); await settle(10);
  assert.equal(p.ev('S.fed.deals[0].st'), 'run');
  // ...until the partner itself is silent long enough to be dark; the decline is still sealed for it, with the box the deal kept.
  p.ev('window.__q=[];{const Q=fedQueue;fedQueue=(r,f)=>{__q.push(r.kind);return Q(r,f);};}');
  p.ev(`S.fed.deals[0].heard=fedNow()-40*86400`);
  await p.ev('fedPlayRefresh()'); await settle(20);
  assert.deepEqual(json(p, '[S.fed.deals[0].st,S.fed.deals[0].why]'), ['over', 'quiet']);
  assert.ok(await until(async () => (await settle(5), p.ev("__q.includes('decline')"))), 'the decline is queued');
  assert.deepEqual(p.errors, []);
});

test('a partner that leaves the federation ends its deals at once', async () => {
  const { p, n, offer } = await sellTransit();
  await resync(p, n, [offer('alice', 0)]);
  assert.ok(await until(async () => (await settle(5), p.ev("S.fed.deals.length===1&&S.fed.deals[0].st==='run'"))));
  await p.ev(`fedLeft(${J(key('alice').pub)},fedNow())`);
  await p.ev('fedPlayRefresh()'); await settle(10);
  assert.deepEqual(json(p, '[S.fed.deals[0].st,S.fed.deals[0].why]'), ['over', 'quiet']);
});

test('only the network a deal is with can renew it', async () => {
  const { p, n, offer, mine, to } = await sellTransit([ann('alice'), ann('mallory', { name: 'Mallory' })]);
  const o1 = offer('alice', 0);
  await resync(p, n, [o1]);
  assert.ok(await until(async () => (await settle(5), p.ev('S.fed.deals.length') === 1)));
  const X = rid(o1);
  spyAnswers(p);
  // Mallory names Alice's deal as the one an automatic peering offer of hers renews: declined, nothing booked.
  const m = sealRec('mallory', 'offer', p.net.now() + 2, { to, deal: 'peering', basis: mine.id, renews: X, terms: { at: ['fra'], via: 'pni' } }, to, mine.body.box);
  await resync(p, n, [m]);
  assert.ok(await until(async () => (await settle(5), p.ev('__ans.length') === 1)));
  assert.deepEqual(json(p, '__ans'), [[rid(m), 'conditions']]);
  assert.equal(p.ev(`fedRenewal(S.fed,${J(X)},${J(key('mallory').pub)})`), null);
  // Alice's own renewal is booked.
  const o2 = offer('alice', 9, { renews: X });
  await resync(p, n, [o2]);
  assert.ok(await until(async () => (await settle(5), p.ev('S.fed.deals.length') === 2)));
  assert.equal(p.ev(`fedRenewal(S.fed,${J(X)},${J(key('alice').pub)}).id`), rid(o2));
  assert.equal(p.ev('__ans.length'), 1);
  assert.deepEqual(p.errors, []);
});

test('a transit buyer cannot commit past the card nor report its way into the seller\'s books', async () => {
  const { p, n, offer } = await sellTransit([ann('alice')], { perGbps: 500, commit: [{ mbps: 10000, off: 0 }], term: 30 });
  spyAnswers(p);
  const big = offer('alice', 0);
  const huge = offer('alice', 1, { terms: { mbps: 1e9, perGbps: 500, term: 30, at: ['fra'] } });
  await resync(p, n, [huge]);
  assert.ok(await until(async () => (await settle(5), p.ev('__ans.length') === 1)));
  assert.deepEqual(json(p, '__ans'), [[rid(huge), 'conditions']], 'a commit of 1 Pbps on a 10G card is declined');
  await resync(p, n, [big]);
  assert.ok(await until(async () => (await settle(5), p.ev("S.fed.deals.some(d=>d.st==='run')"))));
  // The buyer reports a petabit crossing: the seller counts at most what the deal's exits carry (twice the commit).
  const k = key('alice').pub;
  p.ev(`fedDealsTick(S,fedNow(),new Set(),new Set(),new Map([[${J(k)},{traffic:[{key:S.fed.key.pub,in:1e9,out:1e9}]}]]))`);
  assert.equal(p.ev('S.fed.deals[0].rep'), 20000);
  assert.equal(p.ev('(()=>{const C={},V={};fedMoney(C,V,R);return V.fed;})()'), 20 * p.ev('S.fed.deals[0].terms.perGbps'));
  // A save holding such a deal from before is repaired on load, not refused.
  const r = json(p, `(()=>{const s=JSON.parse(JSON.stringify(S));s.fed.deals[0].terms.mbps=1e9;s.fed.deals[0].rep=2e9;sanitize(s);return [s.fed.deals[0].terms.mbps,s.fed.deals[0].rep];})()`);
  assert.deepEqual(r, [100000, 200000]);
  assert.deepEqual(p.errors, []);
});

test('a network\'s founded day never changes, and a late newcomer claim is refused', async () => {
  const p = load();
  p.ev("ACT.start({});S.fed=fedNewState();");
  const out = await p.ev(`(async()=>{const k='M'.repeat(43),now=1767312100,b={name:'M',founded:20000},put=(t,f)=>fedAnnPut({rec:{v:1,kind:'announce',key:k,t,body:{...b,founded:f}},id:('i'+t).padEnd(43,'Z')},t,'x');
    const a=await put(now,20000),b2=await put(now+10,20450),c=await put(now+20,20000);const o=await fedGet('ann',k);
    return [a,b2,c,o.rec.t,o.fd];})()`);
  assert.deepEqual(plain(out), [true, false, true, 1767312120, 20000]);
  // The newcomer price claims a join day after this browser first heard of the network: declined.
  const miss = p.ev(`(()=>{const k='N'.repeat(43);FEDN.ann.set(k,{key:k,rec:{body:{founded:20450}},heard:1767312100,fs:20400*86400});
    return [fedTheirMiss(S,{deal:'peering',terms:{at:[],via:'ix',founded:20450}},k).map(m=>m.l),
      (FEDN.ann.get(k).fs=20449*86400,fedTheirMiss(S,{deal:'peering',terms:{at:[],via:'ix',founded:20450}},k).map(m=>m.l))];})()`);
  assert.deepEqual(plain(miss), [['newcomer'], []]);
});

test('one network cannot fill the consortium list or the review queue', async () => {
  const p = load();
  p.ev('ACT.start({});S.fed=fedNewState();');
  const r = p.ev(`(()=>{const mk=(i,k)=>({key:k,t:1767312100+i,body:{deal:'consortium',terms:{name:'Spam '+i,a:'fra',b:'ams',members:16,share:0,pairs:1}}});
    const id=i=>(i+'').padStart(43,'A');for(let i=0;i<24;i++)fedConsSeen(S,mk(i,'M'.repeat(43)),id(i));
    const mal=S.fedp.cons.filter(c=>c.k==='M'.repeat(43)).map(c=>c.name);
    const legit=fedConsSeen(S,mk(99,'L'.repeat(43)),id(99));return {mal,legit,len:S.fedp.cons.length};})()`);
  assert.deepEqual(plain(r), { mal: ['Spam 22', 'Spam 23'], legit: true, len: 3 });
  // A full list (other authors, two each) lets go the oldest of the author with the most, never refuses a newcomer.
  const r2 = p.ev(`(()=>{S.fedp.cons=[];const mk=(i,k)=>({key:k,t:1767312100+i,body:{deal:'consortium',terms:{name:'P'+i,a:'fra',b:'ams',members:16,share:0,pairs:1}}});
    for(let i=0;i<24;i++)fedConsSeen(S,mk(i,String.fromCharCode(65+(i>>1)).repeat(43)),(i+'').padStart(43,'B'));
    const ok=fedConsSeen(S,mk(50,'z'.repeat(43)),'Z'.repeat(43));return [ok,S.fedp.cons.length,S.fedp.cons.some(c=>c.name==='P0')];})()`);
  assert.deepEqual(plain(r2), [true, 24, false]);
  // The review queue: 32 offers from one network leave another network's genuine request waiting.
  const q = p.ev(`(()=>{const P=S.fedp;P.rq=[{id:'g'.repeat(43),rec:{key:'G'.repeat(43),body:{}}}];const out=[];
    for(let i=0;i<32;i++){const old=fedRqRoom(P,'M'.repeat(43));if(old)out.push(old.id);P.rq.push({id:(i+'').padStart(43,'m'),rec:{key:'M'.repeat(43),body:{}}});}
    return {len:P.rq.length,genuine:P.rq.some(x=>x.rec.key==='G'.repeat(43)),gone:out.length};})()`);
  assert.deepEqual(plain(q), { len: 5, genuine: true, gone: 28 });
  // A full queue of several requesters lets go the oldest of the one with the most.
  const q2 = p.ev(`(()=>{const P=S.fedp,ks=['B','B','B','A','A','A','A'];for(let c=0;c<25;c++)ks.push(String.fromCharCode(67+(c/3|0)));
    P.rq=ks.map((c,i)=>({id:(i+'').padStart(43,'q'),rec:{key:c.repeat(43),body:{}}}));const old=fedRqRoom(P,'Z'.repeat(43));return [old&&old.rec.key[0],P.rq.length];})()`);
  assert.deepEqual(plain(q2), ['A', 31]);
});

test('the day\'s leaker is never a network first heard lately, and co-founding terms stay on the lists', () => {
  const p = load();
  p.ev("ACT.start({});S.fed=fedNewState();S.fed.key={pub:'B'.repeat(43)};");
  const r = p.ev(`(()=>{const D=20500,old='A'.repeat(43),fresh='C'.repeat(43);
    FEDN.ann=new Map([[old,{key:old,rec:{body:{founded:20000}},heard:D*86400,fs:20100*86400}],[fresh,{key:fresh,rec:{body:{founded:20000}},heard:D*86400,fs:(D-5)*86400}]]);
    S.fedn={h:'x',nets:[old,fresh].map(k=>({k,st:'active'}))};const won=new Set();for(let d=D;d<D+25;d++)won.add(fedLeaker(S,d));return [...won].sort();})()`);
  assert.ok(!r.includes('C'.repeat(43)), 'a key first heard 5 days ago never leaks');
  assert.deepEqual(plain(r), ['A'.repeat(43), 'B'.repeat(43)]);
  const m = p.ev(`[3650,180].map(term=>fedTheirAbsurd(S,{deal:'cofound',terms:{at:'fra',share:250,term}})).concat([fedTheirAbsurd(S,{deal:'cofound',terms:{at:'fra',share:999,term:180}})])`);
  assert.deepEqual(plain(m), [true, false, true]);
});
})();

// ─── federation-exchanges ──────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Exchanges players run (89-fedplay-ix.js, docs/FEDERATION-PROTOCOL.md §5.1 rates.ix.members, §5.3 cofound): ports and
// co-founders you sell count as player members of your exchange and draw computer-run networks in faster; with feature
// ix2 your announce lists who is on it, so a port there reaches them; co-founding shares the cost and the fees; the
// Multimode sheet lists exchanges players run, where a port would save transit, and where founding one would gather
// players. Fake nodes, a virtual clock.
const test = require('node:test');
const assert = require('node:assert/strict');
const { advanceUntil, fedPage, joinGame, settle, until, URL1, NOW, rec, rid, key, asn, box, sealRec } = require('./helpers/fed');

const DAY = 86400;
const AUTO = { peering: 'auto', transit: 'auto', pni: 'review', swap: 'review', consortium: 'review', port: 'auto', wave: 'auto' };
const IX2 = ['state', 'ix2'];
function ann(name, over = {}, t = NOW - 60) {
  const k = key(name);
  return rec(name, 'announce', t, { name: over.name || 'Ping Floyd', asn: asn(k.pub), box: box(name), home: 'DE', day: 400, founded: 20000, pops: ['fra', 'ams', 'lon'], ix: ['fra', 'ams'], cust: 30,
    mix: { content: 600, eyeball: 300, enterprise: 100 }, traffic: { in: 40000, out: 90000 }, policy: 'open', rates: {}, auto: AUTO, ...over });
}
const json = (p, x) => JSON.parse(p.ev(`JSON.stringify(${x})`));
const pid = (name) => 'fp' + key(name).pub.slice(0, 12).replace(/[-_]/g, 'x');
const txt = (p) => p.ev("$('modalCard').textContent");
// A joined game at Frankfurt (broadband, transit, a port at the exchange) with a POP in Amsterdam; feats: what the node
// lists in its welcome (ix2 or not).
async function game(feed, { feats = ['state'], setup = '' } = {}) {
  const p = fedPage(), n = p.net.node(URL1, { feats });
  n.got = []; const take = n.take.bind(n); n.take = (ws, text) => { n.got.push(JSON.parse(text)); take(ws, text); };
  n.feed = feed.map((r) => ({ rec: r, rcpt: [] }));
  assert.equal(await joinGame(p), null);
  p.ev('S.fed.joined-=100');
  p.ev("S.cash=1e8;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyIx({city:'fra',tier:1,signed:1});ACT.buildPop({city:'ams'});" + setup);
  assert.ok(await until(async () => (await settle(5), p.ev('fedStatus().state') === 'connected')), 'connected');
  const nets = feed.filter((r) => r.kind === 'announce').length;
  assert.ok(await advanceUntil(p, () => p.ev(`!!(S.fedn&&S.fedn.nets.length===${nets}&&S.fedp&&S.fedp.mine.length)`), { step: 1000, max: 60000 }), 'players built');
  await p.ev('fedPlayRefresh()');
  await settle(10);
  p.ev('compute()');
  return { p, n };
}
async function resync(p, n, recs) {
  n.feed = recs.map((r) => ({ rec: r, rcpt: [] }));
  for (const ws of n.socks) ws.drop();
  await settle(10);
  assert.ok(await advanceUntil(p, () => p.ev("fedStatus().state==='connected'"), { step: 2500, max: 100000 }), 'reconnected');
  await settle(20);
}
// Sells ports on your exchange and waits for the announce that says so.
async function sellPorts(p) {
  await p.ev("fedTermsApply({pol:'open',rates:{ix:{ports:[{mbps:10000,monthly:800}],join:'anyone'}}})");
  assert.ok(await advanceUntil(p, () => p.ev('!!(S.fedp.mine[0]&&S.fedp.mine[0].body.rates.ix)')), 'port card announced');
}
const IXCARD = (at, members) => ({ ports: [{ mbps: 10000, monthly: 800 }, { mbps: 100000, monthly: 4000 }], join: 'anyone', at, ...(members ? { members } : {}) });

test('every computer-run network id is a Net (§5): the shape an announce may list', () => {
  const p = fedPage();
  assert.deepEqual(json(p, "NETS.filter(n=>!n.fed&&!/^[a-z0-9]{2,8}$/.test(n.id)).map(n=>n.id)"), []);
  assert.equal(p.ev("fedNetId('q6-YSQabcdefghijk').length>8"), true, 'a player network never passes for one');
});

test('player members: ports and co-founders you sell are members of your exchange, named, and draw networks in faster', async () => {
  const { p } = await game([ann('alice', { pops: ['fra', 'ams', 'lon', 'nte'] })], { setup: "ACT.buildPop({city:'nte'});ACT.foundIx({city:'nte'});" });
  const ka = key('alice').pub;
  assert.ok(p.ev('!!S.myIx.nte'), 'founded in Nantes, which has no exchange yet');
  assert.equal(p.ev("fedIxNext('nte',10)"), 10, 'no players: the usual wait');
  // Alice (an AI player) buys a 10G port on it.
  p.ev(`S.fedn.nets[0].ai=true;S.fedn.h='ai';compute();
    S.fed.deals.push({id:${JSON.stringify(rid(ann('bob')))},deal:'port',key:'${ka}',name:'Ping Floyd',asn:1,start:fedNow()-60,end:fedNow()+30*${DAY},terms:{at:'nte',mbps:10000,monthly:800,term:30},role:'sell',st:'run',on:false,rep:0,why:'',ai:true,renews:null});
    fedDealsOn(S,fedNow())`);
  assert.deepEqual(json(p, "fedIxPl('nte').map(d=>d.key)"), [ka]);
  assert.equal(p.ev("fedIxNext('nte',10)"), 8, 'a quarter faster per player');
  assert.equal(p.ev("fedIxNext('nte',17)"), 14);
  assert.equal(p.ev('S.myIx.nte.members.length'), 0, 'a player takes no computer member slot');
  // The exchange's panel names the player, with the robot.
  const h = p.ev("ixBlock('nte',false)");
  assert.match(h, /Players with a port/);
  assert.match(h, /🤖 Ping Floyd/);
  assert.match(h, /networks join 1\.25× faster/);
  assert.match(h, /10\.0 Gbps port · pays \$800\/mo/);
  // The day loop waits less for the next network.
  p.ev('S.myIx.nte.next=S.day+1;dayTick()');
  assert.ok(p.ev('S.myIx.nte.next-S.day') <= 14, 'the next look comes at most 14 days on');
  // Eight players count at most: never less than a day.
  assert.equal(p.ev("(()=>{const l=fedIxPl;fedIxPl=()=>Array(20).fill({});const v=fedIxNext('nte',10);fedIxPl=l;return v;})()"), 3);
  assert.deepEqual(p.errors, []);
});

test('ix2: the announce lists who is on your exchange and how you take co-founding, only while every server takes it', async () => {
  const setup = "ACT.buildPop({city:'nte'});ACT.foundIx({city:'nte'});";
  const { p, n } = await game([], { feats: IX2, setup });
  assert.deepEqual(n.got.find((f) => f.m === 'hello').feats, ['ix2', 'cloud'], 'the game lists ix2 (and cloud) in its hello');
  const nets = json(p, "NETS.filter(n=>!n.fed&&n.type!=='t1').slice(0,3).map(n=>n.id)");
  p.ev(`S.myIx.nte.members=${JSON.stringify(nets)}`);
  assert.equal(p.ev('fedIx2()'), true);
  await sellPorts(p);
  const b = json(p, 'S.fedp.mine[0].body');
  assert.deepEqual(b.rates.ix.members, [{ at: 'nte', nets, players: 0 }]);
  assert.equal(b.auto.cofound, 'review');
  assert.equal(p.ev(`FED_BODY.announce(S.fedp.mine[0].body,{rec:{t:S.fedp.mine[0].t},asn:S.fedp.mine[0].body.asn})`), null, 'a valid announce');
  // A server that does not list ix2 (relay 4.0): neither field.
  const o = await game([], { setup });
  o.p.ev(`S.myIx.nte.members=${JSON.stringify(nets)}`);
  assert.equal(o.p.ev('fedIx2()'), false);
  await sellPorts(o.p);
  const b2 = json(o.p, 'S.fedp.mine[0].body');
  assert.deepEqual(Object.keys(b2.rates.ix).sort(), ['at', 'join', 'ports']);
  assert.equal(b2.auto.cofound, undefined);
  assert.deepEqual(p.errors, []);
  assert.deepEqual(o.p.errors, []);
});

test('a port on a player\'s exchange reaches its founder and its members; listed in the Multimode sheet and the looking glass', async () => {
  const p0 = fedPage(), m = json(p0, "NETS.filter(n=>!n.fed&&n.type!=='t1').slice(0,2).map(n=>n.id)");
  const alice = ann('alice', { rates: { ix: IXCARD(['ams'], [{ at: 'ams', nets: [...m, 'zz9'], players: 3 }]) } });
  const { p } = await game([alice]);
  const ka = key('alice').pub;
  assert.deepEqual(json(p, 'S.fedn.nets[0].x'), { ams: { n: m, p: 3 } }, 'the snapshot keeps the members, unknown ids left out');
  // The Multimode sheet lists her exchange: city, players, cheapest port, and a button for a port.
  p.ev("innerWidth=360;innerHeight=740;ACT.fuOpen({v:'home'})");
  await advanceUntil(p, () => /Exchanges run by players/.test(txt(p)), { max: 10000 });
  assert.match(txt(p), /Exchanges run by players/);
  assert.match(txt(p), /Ping Floyd.*Amsterdam · 3 players · ports from \$800\/mo/);
  const b = p.ev(`[...document.querySelectorAll('#modalCard [data-act="fpNet"]')].map(x=>x.dataset.args).find(a=>a.includes('"at":"ams"'))`);
  assert.ok(b, 'a Get a port button');
  assert.deepEqual(JSON.parse(b), { key: ka, at: 'ams', deal: 'port' });
  // It opens her sheet with the port request first, Amsterdam picked.
  await p.ev(`ACT.fpNet(${b})`);
  assert.equal(p.ev("document.querySelector('#modal .fp-ask').dataset.deal"), 'port');
  assert.ok(p.ev("document.querySelector('#modal .fp-ask').classList.contains('fp-focus')"));
  // Bought: it reaches Alice and her exchange's computer-run members, billed monthly.
  assert.equal(await p.ev(`fedRequest('${ka}','port',{at:'ams',mbps:10000})`), null);
  await settle(10);
  p.ev('compute()');
  const ex = json(p, "fedDealExits().filter(x=>x.city==='ams').map(x=>({set:[...x.set],cap:x.cap}))");
  assert.equal(ex.length, 1);
  assert.deepEqual(ex[0].set.sort(), [pid('alice'), ...m].sort());
  assert.equal(p.ev('R.cost.fed'), 800);
  // The looking glass lists it too, now as your port.
  p.ev("ACT.fuOpen({v:'glass'})");
  await advanceUntil(p, () => /Exchanges run by players/.test(txt(p)), { max: 10000 });
  assert.match(txt(p), /Ping Floyd.*Amsterdam.*your port/);
  assert.deepEqual(p.errors, []);
});

test('co-founding, the founder\'s side: invite from the exchange panel, the setup and monthly shares in, the fee share out', async () => {
  const pops = ['fra', 'ams', 'lon', 'nte'];
  const setup = "ACT.buildPop({city:'nte'});ACT.foundIx({city:'nte'});";
  const { p, n } = await game([ann('alice', { pops, auto: { ...AUTO, cofound: 'review' } }), ann('bob', { name: 'Packet Lunch', pops })], { feats: IX2, setup });
  const ka = key('alice').pub, kb = key('bob').pub, me = p.ev('S.fed.key.pub');
  // Not selling ports yet: the panel says to, and an offer misses it.
  assert.match(p.ev("ixBlock('nte',false)"), /Sell ports on your exchange first/);
  assert.ok(json(p, `fedOffer('${ka}','cofound',{at:'nte'}).miss.map(x=>x.l)`).includes('ixsell'));
  await sellPorts(p);
  p.ev(`S.myIx.nte.members=${JSON.stringify(json(p, "NETS.filter(n=>!n.fed&&n.type!=='t1').slice(0,3).map(n=>n.id)"))}`);
  // The panel lists players with a POP there to invite; the button opens the player's sheet with co-founding first.
  const h = p.ev("ixBlock('nte',false)");
  assert.match(h, /Co-founders \(0 of 2\)/);
  assert.match(h, new RegExp(`data-act="fpNet"[^>]*${ka.slice(0, 10)}[^>]*cofound`));
  await p.ev(`ACT.fpNet({key:'${ka}',at:'nte',deal:'cofound'})`);
  assert.equal(p.ev("document.querySelector('#modal .fp-ask').dataset.deal"), 'cofound');
  assert.match(txt(p), /25% of the exchange in Nantes · \$20\.0k once · \$750\/mo · 180 days/);
  // Bob's announce has no auto.cofound (an older game): declined before anything is sent.
  assert.deepEqual(json(p, `fedOffer('${kb}','cofound',{at:'nte'}).miss.map(x=>x.l)`), ['declines']);
  const x = json(p, `fedOffer('${ka}','cofound',{at:'nte',share:250,term:180})`);
  assert.deepEqual(x.miss, []);
  assert.deepEqual(x.terms, { at: 'nte', share: 250, setup: 20000, monthly: 750, term: 180 });
  await p.ev(`ACT.fpReq({key:'${ka}',deal:'cofound',at:'nte',share:250,term:180})`);
  await settle(10);
  const d0 = json(p, "S.fed.deals.find(d=>d.deal==='cofound')");
  assert.equal(d0.role, 'sell');
  assert.equal(d0.st, 'wait');
  // Alice accepts: the setup share comes in once, the monthly share every month, and her share of the fees goes out.
  const cash = p.ev('S.cash');
  await resync(p, n, [ann('alice', { pops, auto: { ...AUTO, cofound: 'review' } }), rec('alice', 'accept', p.net.now(), { offer: d0.id, to: me })]);
  assert.ok(await advanceUntil(p, () => p.ev("S.fed.deals.find(d=>d.deal==='cofound').st==='run'")), 'accepted');
  assert.equal(p.ev('S.cash'), cash + 20000);
  p.ev('compute()');
  assert.equal(p.ev('R.rev.fed'), 750);
  assert.equal(p.ev('R.cost.fed'), 3 * 1500 * 250 / 1000);
  assert.deepEqual(json(p, "fedIxPl('nte').map(d=>d.deal)"), ['cofound']);
  assert.match(p.ev("ixBlock('nte',false)"), /co-founder · 25% · pays \$750\/mo/);
  assert.match(p.ev("ixBlock('nte',false)"), /Co-founders \(1 of 2\)/);
  // The announce counts her among the players.
  await p.ev('fedAnnounceMaybe(true)');
  assert.equal(p.ev('S.fedp.mine[0].body.rates.ix.members[0].players'), 1);
  // At most two co-founders.
  p.ev(`S.fed.deals.push({...S.fed.deals.find(d=>d.deal==='cofound'),id:${JSON.stringify(rid(ann('carol')))},key:'${kb}'})`);
  assert.ok(json(p, `fedOffer('${ka}','cofound',{at:'nte'}).miss.map(x=>x.l)`).includes('cofull'));
  // No renewal button for co-founding; it ends like other deals.
  assert.doesNotMatch(p.ev('fedDealRow(S.fed.deals.find(d=>d.deal===\'cofound\'))'), /fpRenew/);
  assert.deepEqual(p.errors, []);
});

test('co-founding, the co-founder\'s side: reviewed, paid once and monthly, earns its share of the founder\'s member fees', async () => {
  const p0 = fedPage(), m = json(p0, "NETS.filter(n=>!n.fed&&n.type!=='t1').slice(0,4).map(n=>n.id)");
  const pops = ['fra', 'ams', 'lon', 'nte'];
  const alice = ann('alice', { pops, rates: { ix: IXCARD(['nte'], [{ at: 'nte', nets: m, players: 1 }]) } });
  const { p, n } = await game([alice], { feats: IX2, setup: "ACT.buildPop({city:'nte'});" });
  const ka = key('alice').pub;
  const mine = json(p, 'S.fedp.mine[0]'), to = p.ev('S.fed.key.pub');
  assert.equal(mine.body.auto.cofound, 'review', 'it takes co-founding offers, by hand');
  const terms = { at: 'nte', share: 250, setup: 20000, monthly: 750, term: 180 };
  const offer = sealRec('alice', 'offer', p.net.now(), { to, deal: 'cofound', basis: mine.id, terms }, to, mine.body.box);
  const greedy = sealRec('alice', 'offer', p.net.now() + 1, { to, deal: 'cofound', basis: mine.id, terms: { ...terms, setup: 60000 } }, to, mine.body.box);
  await resync(p, n, [alice, offer, greedy]);
  assert.ok(await advanceUntil(p, () => p.ev('S.fedp.rq.length') === 2), 'both wait for review');
  p.ev('ACT.dash()');
  assert.match(p.ev("$('dash').textContent"), /Co-founding.*25% of the exchange in Nantes/);
  // More than a quarter of the founding cost for a quarter: refused when accepted.
  assert.deepEqual(JSON.parse(JSON.stringify(await p.ev(`fedAcceptRq('${rid(greedy)}')`))).miss.map((x) => x.l), ['fair']);
  const cash = p.ev('S.cash');
  assert.equal(await p.ev(`fedAcceptRq('${rid(offer)}')`), null);
  const d = json(p, "S.fed.deals.find(d=>d.deal==='cofound')");
  assert.equal(d.role, 'buy');
  assert.equal(d.st, 'run');
  assert.equal(p.ev('S.cash'), cash - 20000);
  p.ev('compute()');
  assert.equal(p.ev('R.cost.fed'), 750);
  assert.equal(p.ev('R.rev.fed'), m.length * 1500 * 250 / 1000, 'a quarter of the fees of the four members her announce lists');
  // Its port reaches Alice and those members.
  const ex = json(p, "fedDealExits().filter(x=>x.city==='nte').map(x=>[...x.set])");
  assert.deepEqual(ex[0].sort(), [pid('alice'), ...m].sort());
  // Not enough cash: missing.
  p.ev('S.cash=10');
  assert.ok(json(p, `fedTheirMiss(S,{deal:'cofound',terms:${JSON.stringify(terms)}},'${ka}')`).map((x) => x.l).includes('cash'));
  assert.deepEqual(p.errors, []);
});

test('saves: members in the snapshot, co-founding deals and terms are checked; old saves load with the defaults', () => {
  const p = fedPage();
  p.ev('ACT.start({})');
  const k = key('alice').pub, nets = json(p, "NETS.filter(n=>!n.fed).slice(0,2).map(n=>n.id)");
  const clean = (x) => json(p, `fednClean({nets:[{k:'${k}',name:'Ping Floyd',asn:4200000001,pops:['fra'],ix:[],mix:[600,300,100]${x === undefined ? '' : ',x:' + JSON.stringify(x)}}]}).nets[0].x||null`);
  assert.equal(clean(undefined), null, 'a save from before has none');
  assert.deepEqual(clean({ ams: { n: [...nets, 'nope', 7], p: 2 } }), { ams: { n: nets, p: 2 } });
  assert.deepEqual(clean({ atlantis: { n: nets, p: 1 }, ams: { n: 'x' } }), null);
  assert.deepEqual(clean({ ams: { n: nets, p: 99 } }), { ams: { n: nets, p: 0 } });
  // Terms from before co-founding get the default, a running co-founding deal is kept, a broken one dropped.
  p.ev("S.fedp=fedPNew();delete S.fedp.auto.cofound;fedpSanitize(S)");
  assert.equal(p.ev('S.fedp.auto.cofound'), 'review');
  const deal = (terms) => json(p, `fedDealClean({id:${JSON.stringify(rid(rec('alice', 'offer', NOW, {})))},deal:'cofound',key:'${k}',name:'Ping Floyd',asn:1,start:${NOW},end:${NOW + 180 * DAY},terms:${JSON.stringify(terms)},role:'buy',st:'run',on:true})`);
  assert.equal(deal({ at: 'nte', share: 250, setup: 20000, monthly: 750, term: 180 }).role, 'buy');
  assert.equal(deal({ at: 'nte', share: 600, setup: 20000, monthly: 750, term: 180 }), null);
  assert.deepEqual(p.errors, []);
});
})();

// ─── federation-report ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Reporting a network (§5.10, 60-features/88-fed-report.js, 95-modals/49-fed-report.js): a player picks a pre-made
// reason and which joined servers' operators get it, and may mute the network too; the report is signed and put only to
// those servers, never queued for every server. Only an operator's game follows reports, and its panel counts them per
// network. Fake relay nodes on a virtual clock, no network.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { fedPage, joinGame, settle, URL1, SERVERS_JSON, PL, NOW, key, rec, rid, box, asn } = require('./helpers/fed');

const txt = (p) => p.ev("$('modalCard').textContent");
const click = (p, sel) => p.ev(`(()=>{const b=document.querySelector(${lit(sel)});if(!b)throw new Error('no '+${lit(sel)});b.click();})()`);
const val = (p, x) => JSON.parse(p.ev(`JSON.stringify(${x})`));
const aval = async (p, x) => JSON.parse(await p.ev(`(async()=>JSON.stringify(await (${x})))()`));
// The core's timers and the sheets' async loads run, then the page is quiet (as in federation-3.test.js).
async function run(p, ms = 3000) {
  for (let t = 0; t < ms; t += 500) { p.net.advance(500); await settle(); await new Promise((r) => setTimeout(r, 5)); }
  let last = null, same = 0;
  for (let i = 0; i < 400 && same < 4; i++) {
    const busy = p.ev('!!(typeof FU!=="undefined"&&(FU.loading||FU.loadNext||FU.busy))');
    if (busy) await p.ev('FU.loading||null');
    await settle(20); await new Promise((r) => setTimeout(r, 5));
    const html = p.ev("($('modalCard')||{}).innerHTML||''");
    same = !busy && html === last ? same + 1 : 0; last = html;
  }
}
const spy = (n) => { n.got = []; const take = n.take.bind(n); n.take = (ws, text) => { n.got.push(JSON.parse(text)); take(ws, text); }; return n; };
const ann = (name, t) => rec(name, 'announce', t, { name: 'Net ' + name, asn: asn(key(name).pub), box: box(name), home: 'DE', day: 120, founded: 20000, pops: ['fra'], ix: ['fra'], cust: 7,
  mix: { content: 200, eyeball: 700, enterprise: 100 }, traffic: { in: 1000, out: 900 }, policy: 'open', rates: {}, auto: { peering: 'auto', transit: 'auto', pni: 'review', swap: 'review', consortium: 'review', port: 'auto' } });
const M = key('mallory').pub;
async function joined(o = {}) {
  const p = fedPage({ registry: SERVERS_JSON, ...o }), n = spy(p.net.node(URL1));
  assert.equal(await joinGame(p), null);
  await run(p);
  // Mallory's network, heard on the joined server.
  const a = ann('mallory', NOW - 600);
  await p.ev(`fedAnnPut({rec:${JSON.stringify(a)},id:${JSON.stringify(rid(a))}},${NOW - 600},${JSON.stringify(PL.id)})`);
  return { p, n };
}

test('a player reports a network to its server\'s operators: a reason, the servers, and mute too if asked', async () => {
  const { p, n } = await joined();
  p.ev(`ACT.fuOpen({v:'net',key:${JSON.stringify(M)}})`);
  await run(p, 500);
  click(p, '#modalCard [data-act="fuReport"]');
  await run(p, 500);
  assert.equal(p.ev("$('modalCard').querySelector('.fedui').dataset.fu"), 'report');
  assert.match(txt(p), /Net mallory/);
  assert.match(txt(p), /Cheating.*Offensive name.*Spam.*Abuse/s, 'the four pre-made reasons, nothing to type');
  assert.equal(p.ev("document.querySelectorAll('#modalCard textarea, #modalCard input[type=text]').length"), 0, 'no free text');
  assert.equal(p.ev(`document.querySelector('#modalCard input[data-act="fuRepPick"][data-args*="srv"]').checked`), true, 'the server it was seen on is picked');
  assert.equal(p.ev(`document.querySelector('#modalCard [data-act="fuRepGo"]').disabled`), true, 'no reason picked yet');
  click(p, '#modalCard [data-act="fuRepPick"][data-args*="offensive_name"]');
  click(p, '#modalCard input[data-act="fuRepPick"][data-args*="mute"]');
  await run(p, 300);
  assert.equal(p.ev(`document.querySelector('#modalCard [data-act="fuRepGo"]').disabled`), false);
  click(p, '#modalCard [data-act="fuRepGo"]');
  await run(p, 500);
  const reps = n.puts.filter((r) => r.kind === 'report');
  assert.equal(reps.length, 1);
  assert.deepEqual(reps[0].body, { server: PL.id, target: M, reason: 'offensive_name' });
  assert.equal(reps[0].key, p.ev('S.fed.key.pub'), 'signed by the reporting network');
  assert.equal(val(p, 'S.fed.out').filter((r) => r.kind === 'report').length, 0, 'never queued for every joined server');
  assert.deepEqual(val(p, 'S.fed.muted'), [M], 'muted too, as asked');
  assert.match(p.ev("document.body.textContent"), /Reported to the operators of Packet Lunch\./);
  assert.equal(p.ev("$('modalCard').querySelector('.fedui').dataset.fu"), 'net', 'back where it came from');
  // The sheet remembers it was reported.
  p.ev(`ACT.fuReport({key:${JSON.stringify(M)}})`);
  await run(p, 500);
  assert.match(txt(p), /you reported it/);
  // Never about oneself, only pre-made reasons, only joined and connected servers.
  assert.equal((await p.ev(`fedReport(S.fed.key.pub,'spam',[${JSON.stringify(PL.id)}])`)).error, 'bad_field');
  assert.equal((await p.ev(`fedReport(${JSON.stringify(M)},'he is rude',[${JSON.stringify(PL.id)}])`)).error, 'bad_field');
  assert.deepEqual(await aval(p, `fedReport(${lit(M)},'spam',['${'A'.repeat(43)}'])`), { ok: [], failed: [{ srv: 'A'.repeat(43), error: 'offline' }] });
  assert.deepEqual(p.errors, []);
});

test('the game stops a player at ten networks a day, and says what a server refused', async () => {
  const { p, n } = await joined();
  for (let i = 0; i < 9; i++) assert.deepEqual((await aval(p, `fedReport(${lit(key('t' + i).pub)},'spam',[${lit(PL.id)}])`)).ok, [PL.id]);
  // The same network again replaces the report: it is not one more.
  assert.deepEqual((await aval(p, `fedReport(${lit(key('t0').pub)},'abuse',[${lit(PL.id)}])`)).ok, [PL.id]);
  assert.deepEqual((await aval(p, `fedReport(${lit(M)},'spam',[${lit(PL.id)}])`)).ok, [PL.id]);
  assert.equal((await p.ev(`fedReport(${JSON.stringify(key('t10').pub)},'spam',[${JSON.stringify(PL.id)}])`)).error, 'too_many');
  // A day later it may report again; what the server refuses is shown in the sheet.
  p.net.t0 += 86401;
  n.refuse = 'too_many';
  p.ev(`ACT.fuReport({key:${JSON.stringify(key('t10').pub)}})`);
  await run(p, 500);
  click(p, '#modalCard [data-act="fuRepPick"][data-args*="spam"]');
  await run(p, 300);
  click(p, '#modalCard [data-act="fuRepGo"]');
  await run(p, 500);
  assert.match(txt(p), /enough reports for today/);
  assert.deepEqual(p.errors, []);
});

test('only an operator\'s game follows reports, keeps those of its own server and counts them per network', async () => {
  const p = fedPage({ registry: SERVERS_JSON }), n = spy(p.net.node(URL1)), t = NOW - 3600;
  const r1 = rec('bob', 'report', t, { server: PL.id, target: M, reason: 'spam' }), r2 = rec('carol', 'report', t + 60, { server: PL.id, target: M, reason: 'abuse' });
  const r3 = rec('bob', 'report', t - 600, { server: PL.id, target: M, reason: 'cheating' }); // older than bob's r1: replaced
  const other = rec('dave', 'report', t, { server: 'B'.repeat(43), target: M, reason: 'spam' });
  n.feed = [r3, r1, r2, other, ann('bob', t), ann('carol', t)].map((r) => ({ rec: r, rcpt: [] }));
  // A player's game: the node sends it no report, and it would keep none.
  assert.equal(await joinGame(p), null);
  await run(p);
  assert.ok(!n.got.some((f) => f.m === 'sub' && f.kinds.includes('report')), 'a player does not ask for reports');
  await p.ev(`fedRecs(FED.live.conns.get(${JSON.stringify(URL1)}),[{rec:${JSON.stringify(r1)},rcpt:[]}])`);
  assert.equal(await p.ev("fedGet('kv','reports')"), null, 'no report kept without an operator key');
  // With Anna's operator key: a sub of its own for reports.
  assert.equal(await p.ev(`fedOpKeySet(${JSON.stringify(key('anna').seed)})`), true);
  await run(p);
  assert.ok(n.got.some((f) => f.m === 'sub' && f.kinds.join() === 'report'), 'reports followed from their own cursor');
  const kept = await aval(p, "fedGet('kv','reports')");
  assert.deepEqual(kept.map((x) => x.rec.body.reason).sort(), ['abuse', 'spam'], 'the newest per reporter and network; another server\'s are not kept');
  assert.deepEqual(await aval(p, `fedReportsFor(${lit(PL.id)})`), [{ target: M, reasons: { abuse: 1, spam: 1 }, reporters: [key('carol').pub, key('bob').pub], t: t + 60 }]);
  // The operator panel: counts, the reporters' network names only on demand, and the existing actions.
  p.ev(`ACT.fuOpen({v:'server',id:${JSON.stringify(PL.id)}})`);
  await run(p, 500);
  assert.match(txt(p), /Reports from players/);
  assert.match(txt(p), /Abuse 1 · Spam 1 · 2 players reported it/);
  assert.doesNotMatch(txt(p), /Net bob/);
  click(p, '#modalCard [data-act="fuRepWho"]');
  await run(p, 300);
  assert.match(txt(p), /Reported by: Net carol, Net bob/);
  click(p, '#modalCard .fu-op [data-act="fuOpHide"]');
  await run(p, 500);
  assert.deepEqual(n.puts.find((r) => r.kind === 'hide').body.hide, [M]);
  assert.match(txt(p), /hidden here/);
  click(p, '#modalCard .fu-op [data-act="fuOpShun"]');
  await run(p, 500);
  const vote = n.puts.find((r) => r.kind === 'shun');
  assert.deepEqual(vote.body, { server: PL.id, target: M, reason: 'abuse' });
  assert.match(txt(p), /voted to shun/);
  // The key removed: reports go with it and are not followed any more.
  await p.ev('fedOpKeyDel()');
  assert.equal(await p.ev("fedGet('kv','reports')"), null);
  assert.equal(n.got.filter((f) => f.m === 'unsub').length >= 2, true, 'votes and reports unsubscribed');
  assert.deepEqual(p.errors, []);
});

})();

// ─── federation-sealed ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Private deals (§5.3, §9.3, §10.7): offers and declines travel sealed for the other party, so a relay operator reads
// neither terms nor reasons; and one server cannot end other players' deals by listing a network as excluded: that
// hides it and stops new deals, while running deals end only once a majority of the joined servers (and at least two)
// confirm it. Fake nodes, a virtual clock.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fedPage, joinGame, settle, until, URL1, NOW, rec, rid, key, asn, box, sealRec, openRec } = require('./helpers/fed');

const json = (p, x) => JSON.parse(p.ev(`JSON.stringify(${x})`));
const ann = (name, over = {}, t = NOW - 60) => rec(name, 'announce', t, { name: over.name || 'Ping Floyd', asn: asn(key(name).pub), box: box(name), home: 'DE', day: 400, founded: 20000,
  pops: ['fra', 'ams', 'lon'], ix: ['fra', 'ams'], cust: 30, mix: { content: 600, eyeball: 300, enterprise: 100 }, traffic: { in: 40000, out: 90000 }, policy: 'open', rates: {},
  auto: { peering: 'auto', transit: 'auto', pni: 'review', swap: 'review', consortium: 'review', port: 'auto' }, ...over });
// A joined game at Frankfurt and Amsterdam with exchange ports; the node's feed brings `feed`.
async function game(feed) {
  const p = fedPage(), n = p.net.node(URL1);
  n.feed = feed.map((r) => ({ rec: r, rcpt: [] }));
  assert.equal(await joinGame(p), null);
  p.ev("S.cash=1e8;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyIx({city:'fra',tier:1,signed:1});ACT.buildPop({city:'ams'});ACT.buyIx({city:'ams',tier:1})");
  const nets = feed.filter((r) => r.kind === 'announce').length, ready = `!!(S.fedn&&S.fedn.nets.length===${nets}&&S.fedp&&S.fedp.mine.length)`;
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

test('the box key comes from the identity seed; what this game seals only the other party opens, bound to the record', async () => {
  const p = fedPage();
  p.net.node(URL1).up = false;
  await joinGame(p);
  // The same seed gives the same box in the game and in Node (the vectors' derivation): nothing new in the save.
  assert.equal(await p.ev(`fedBoxPub('${key('carol').seed}')`), box('carol'));
  const me = p.ev('S.fed.key.pub'), myBox = await p.ev('fedBoxPub(S.fed.key.priv)');
  assert.equal(p.ev("JSON.stringify(S.fed).includes('box')"), false, 'the save holds no box key');
  // Sealing needs Bob's box, from his announce.
  await assert.rejects(p.ev(`fedSignMine('offer',{to:'${key('bob').pub}',deal:'peering',basis:'${'A'.repeat(43)}',terms:{at:['fra'],via:'ix'}})`), /nobox/);
  await p.ev(`fedPut('ann','${key('bob').pub}',{rec:${JSON.stringify(ann('bob'))},id:'x',heard:${NOW},srv:[]})`);
  const terms = { mbps: 10000, perGbps: 810, term: 90, at: ['fra'] };
  const r = JSON.parse(await p.ev(`fedSignMine('offer',{to:'${key('bob').pub}',deal:'transit',basis:'${'A'.repeat(43)}',terms:${JSON.stringify(terms)}}).then(JSON.stringify)`));
  assert.deepEqual(Object.keys(r.body).sort(), ['enc', 'to'], 'only to and the box travel');
  assert.equal(JSON.stringify(r).includes('810'), false, 'no price in clear');
  assert.equal((await p.ev(`fedCheck(${JSON.stringify(r)},${NOW})`)).ok, true, 'a valid record for every node');
  // Bob opens it; Carol, with any key she has, does not.
  assert.deepEqual(openRec('bob', r, me, myBox).terms, terms);
  assert.equal(openRec('carol', r, me, myBox), null);
  assert.equal(openRec('carol', r, key('bob').pub, box('bob')), null);
  // The game opens what Bob seals for it, and nothing moved to another record (t or to changed, signed again).
  const from = sealRec('bob', 'decline', NOW, { offer: rid(r), to: me, reason: 'conditions' }, me, myBox);
  await p.ev(`fedPut('ann','${key('bob').pub}',{rec:${JSON.stringify(ann('bob'))},id:'x',heard:${NOW},srv:[]})`);
  assert.deepEqual(JSON.parse(await p.ev(`fedOpenRec(S.fed,${JSON.stringify(from)}).then(JSON.stringify)`)).body, { offer: rid(r), to: me, reason: 'conditions' });
  const moved = rec('bob', 'decline', NOW + 1, from.body);
  assert.equal(await p.ev(`fedOpenRec(S.fed,${JSON.stringify(moved)})`), null, 'a changed t fails');
  const other = rec('bob', 'decline', NOW, { ...from.body, offer: 'B'.repeat(43) });
  assert.equal(await p.ev(`fedOpenRec(S.fed,${JSON.stringify(other)})`), null, 'a changed offer id fails');
  // A browser without X25519 does not offer multiplayer.
  const q = fedPage();
  q.ev("ACT.start({});FED_CAN.p=null;window.__d=crypto.subtle.deriveBits;crypto.subtle.deriveBits=function(a,...x){return a&&a.name==='X25519'?Promise.reject(new Error('no')):__d.call(this,a,...x);}");
  try { assert.equal(await q.ev(`fedJoinWhy('${URL1}')`), 'crypto'); } finally { q.ev('crypto.subtle.deriveBits=__d'); }
  assert.deepEqual(p.errors, []);
  assert.deepEqual(q.errors, []);
});

test('a sealed offer whose sender is not known yet waits for its announce; one that does not open is dropped', async () => {
  const p = fedPage(), n = p.net.node(URL1);
  await joinGame(p);
  await settle();
  const me = p.ev('S.fed.key.pub'), myBox = await p.ev('fedBoxPub(S.fed.key.priv)');
  p.ev('window.__deals=[];fedOn("deal",d=>__deals.push(d.rec.body.deal))');
  const swap = { deal: 'swap', terms: { give: { a: 'fra', b: 'ams', mbps: 10 }, take: { a: 'lon', b: 'par', mbps: 10 }, term: 30 } };
  const ok = sealRec('bob', 'offer', NOW - 10, { to: me, ...swap }, me, myBox);
  // Sealed for this network with the wrong box: valid on the wire, never opened.
  const bad = sealRec('bob', 'offer', NOW - 9, { to: me, ...swap }, me, box('carol'));
  await resync(p, n, [ok, bad]);
  assert.equal(p.ev('__deals.length'), 0, 'nothing before Bob\'s box is known');
  await resync(p, n, [rec('bob', 'announce', NOW - 5, ann('bob').body)]);
  assert.ok(await until(async () => (await settle(5), p.ev('__deals.length') === 1)), 'opened once his announce came');
  assert.deepEqual(json(p, '__deals'), ['swap']);
  assert.deepEqual(p.errors, []);
});

// Puts another joined server's excluded list in place (as fedExclIn keeps it) and makes the game look again.
async function listedBy(p, urls, keys) {
  for (const u of urls) await p.ev(`fedPut('kv',fedExclKey('${u}',S.fed.key.pub),{at:${NOW},srv:'${'S'.repeat(42)}${u.length % 10}',keys:${JSON.stringify(keys)},me:null,reasons:[]});if(!S.fed.servers.includes('${u}'))S.fed.servers.push('${u}');FED.xgen++`);
  await p.ev('fedPlayRefresh()');
  await settle(10);
}
const U2 = 'wss://two.example.net/fed', U3 = 'wss://three.example.org/fed';

test('one server listing a network hides it and refuses new deals, but running deals go on with a notice', async () => {
  const { p, n } = await game([ann('alice'), ann('bob', { name: 'Hop Dog' })]);
  const ka = key('alice').pub, kb = key('bob').pub;
  assert.equal(await p.ev(`fedRequest('${ka}','peering',{via:'ix'})`), null);
  await listedBy(p, [URL1], [ka, kb]);
  // Running: still on, routed, and the sheet says why it goes on.
  const d = json(p, 'S.fed.deals[0]');
  assert.equal(d.st, 'run');
  assert.equal(d.on, true);
  assert.notEqual(p.ev(`S.fedn.nets.find(x=>x.k==='${ka}').st`), 'dark');
  p.ev(`innerWidth=360;innerHeight=640;ACT.fpNet({key:'${ka}'})`);
  assert.match(p.ev("$('modal').textContent"), /Excluded by relay\.example\.net\. Your running deals continue until other servers confirm it/);
  // No new deals either way; Bob, with nothing running, is hidden (dark) and off the boards.
  assert.deepEqual(json(p, `fedOffer('${ka}','transit',{}).miss.map(x=>x.l)`), ['excluded']);
  assert.deepEqual(JSON.parse(JSON.stringify(await p.ev(`fedRequest('${kb}','peering',{via:'ix'})`))).miss.map((x) => x.l), ['excluded']);
  assert.equal(p.ev(`S.fedn.nets.find(x=>x.k==='${kb}').st`), 'dark');
  assert.ok(JSON.parse(await p.ev('fedShunned().then(l=>JSON.stringify(l))')).includes(kb));
  // An offer from Bob is answered with a sealed excluded.
  const me = p.ev('S.fed.key.pub'), myBox = await p.ev('fedBoxPub(S.fed.key.priv)');
  await resync(p, n, [sealRec('bob', 'offer', p.net.now(), { to: me, deal: 'swap', terms: { give: { a: 'fra', b: 'ams', mbps: 10 }, take: { a: 'fra', b: 'ams', mbps: 10 }, term: 30 } }, me, myBox)]);
  assert.ok(await until(async () => (await settle(5), n.puts.some((x) => x.kind === 'decline' && (openRec('bob', x, me, myBox) || {}).reason === 'excluded'))), 'declined: excluded');
  assert.deepEqual(p.errors, []);
});

test('running deals end when two of three joined servers list the network, not when one of three does', async () => {
  const { p } = await game([ann('alice')]);
  const ka = key('alice').pub;
  assert.equal(await p.ev(`fedRequest('${ka}','peering',{via:'ix'})`), null);
  // Three joined servers have sent lists; only one lists Alice.
  await listedBy(p, [URL1], [ka]);
  await listedBy(p, [U2, U3], []);
  assert.equal(p.ev('S.fed.deals[0].st'), 'run', 'one of three: not confirmed');
  assert.equal(p.ev(`fedExclConfirmed(1,3)`), false);
  // A second one lists her: a majority of three and at least two.
  await listedBy(p, [U2], [ka]);
  assert.equal(p.ev('S.fed.deals[0].st'), 'over');
  assert.equal(p.ev('S.fed.deals[0].why'), 'excluded');
  assert.ok(p.ev("S.log.some(e=>/federation excluded/.test(e.t))"));
  // The rule: a strict majority of the servers that sent a list, and at least two.
  assert.deepEqual([[1, 1], [2, 2], [2, 3], [2, 4], [3, 4], [3, 5]].map(([m, k]) => p.ev(`fedExclConfirmed(${m},${k})`)), [false, true, true, false, true, true]);
  assert.deepEqual(p.errors, []);
});

test('a deal is never sealed with a nonce that is not from the secure random source', async () => {
  const p = fedPage();
  assert.ok(p.ev('/crypto\\.getRandomValues\\(a\\);return a;/.test(fedNonce12.toString())'));
  assert.ok(!p.ev('/FED\\.rand/.test(fedNonce12.toString())'), 'no fallback to the game\'s own random numbers');
  const n = p.ev('Array.from(fedNonce12()).join()'), m = p.ev('Array.from(fedNonce12()).join()');
  assert.notEqual(n, m);
});
})();

// ─── federation-shun ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Shunning (docs/plans/federation.md): votes are for operators only (§9.3, §12). A player's game learns from each server
// it joined which networks are excluded, never the votes; an excluded network's own game learns which reasons were
// given, without counts, and plays on solo; an operator's game gets the votes and counts the tally itself.
const test = require('node:test');
const assert = require('node:assert/strict');
const { advanceUntil, fedPage, joinGame, settle, until, URL1, NOW, PL_ENTRY, rec, key, b64, sha } = require('./helpers/fed');

const DAY = 86400, sid = (n) => b64(sha('server ' + n)), M = key('mallory').pub;
// Six registry servers old and alive enough to vote (need = max(5, div(6 + 3, 4)) = 5), each with one operator, and the
// joined server (Packet Lunch, not a voter) so the game knows its nodes and operators.
const REG = { asOf: NOW - (NOW % DAY), at: NOW, servers: [PL_ENTRY, ...[1, 2, 3, 4, 5, 6].map((n) => ({ id: sid(n), name: 'S' + n, operators: [key('op' + n).pub], nodes: [], listed: NOW - 60 * DAY - (NOW % DAY), answered: NOW - (NOW % DAY) }))] };
const vote = (n, reason, t = NOW - DAY) => rec('op' + n, 'shun', t, { server: sid(n), target: M, reason });
const run = async (p, ms = 2000) => { for (let t = 0; t < ms; t += 250) { p.net.advance(250); await settle(); } };
const spy = (n) => { n.got = []; const take = n.take.bind(n); n.take = (ws, text) => { n.got.push(JSON.parse(text)); take(ws, text); }; return n; };

test('a player\'s game never gets or keeps a vote: its servers say who is excluded, and it keeps that offline', async () => {
  const p = fedPage(), n = spy(p.net.node(URL1));
  // Even a node that sent votes to anyone: the game keeps none without an operator key.
  n.feed = [vote(1, 'spam'), vote(2, 'spam'), vote(3, 'cheating'), vote(4, 'spam'), vote(5, 'abuse')].map((r) => ({ rec: r, rcpt: [] }));
  n.ops = [];
  n.exclude([M]);
  await p.ev(`fedPut('kv','registry',${JSON.stringify(REG)})`);
  await joinGame(p);
  await run(p);
  const sub = n.got.find((f) => f.m === 'sub');
  assert.ok(!sub.kinds.includes('shun') && !sub.kinds.includes('unshun'), 'the game does not ask for votes');
  assert.deepEqual(n.got.filter((f) => f.m === 'auth').map((f) => f.key), [await p.ev('S.fed.key.pub')], 'it proves its own key, and no operator key');
  assert.ok(n.got.findIndex((f) => f.m === 'auth') < n.got.indexOf(sub), 'auth comes before the sub');
  assert.deepEqual(JSON.parse(JSON.stringify(await p.ev('fedShunned()'))), [M]);
  assert.equal(await p.ev("fedGet('kv','votes')"), null, 'no vote kept');
  assert.deepEqual(JSON.parse(JSON.stringify(await p.ev(`fedExclInfo(${JSON.stringify(M)})`))), { shunned: true, confirmed: false, servers: [{ srv: PL_ENTRY.id, url: URL1 }], reasons: [], banned: '' }, 'no reasons for other networks; one server alone does not confirm it');
  // The server goes away: the last list stays.
  n.kill();
  await run(p);
  assert.deepEqual(JSON.parse(JSON.stringify(await p.ev('fedShunned()'))), [M], 'kept while offline');
  // Back, with the shun lifted.
  n.up = true;
  n.excl = [];
  await run(p, 10000);
  assert.ok(await until(async () => (await settle(5), (await p.ev('fedShunned()')).length === 0)), 'lifted when the server says so');
  assert.deepEqual(p.errors, []);
});

test('excluded lists of every joined server count, and a paged list is joined before it is kept', async () => {
  const p = fedPage(), n = p.net.node(URL1);
  await joinGame(p);
  await run(p);
  const c = 'FED.live.conns.get(' + JSON.stringify(URL1) + ')';
  p.ev(`fedExclIn(${c},{m:'excluded',keys:[${JSON.stringify(key('alice').pub)}],more:true})`);
  await settle(20);
  assert.deepEqual(JSON.parse(JSON.stringify(await p.ev('fedShunned()'))), [], 'nothing kept from a first page');
  p.ev(`fedExclIn(${c},{m:'excluded',keys:[${JSON.stringify(M)},'not a key'],more:false})`);
  assert.ok(await until(async () => (await settle(5), (await p.ev('fedShunned()')).length === 2)));
  // Another joined server's list (kept from before) adds to it.
  await p.ev(`fedPut('kv',fedExclKey('wss://other.example.net/fed',S.fed.key.pub),{at:1,keys:[${JSON.stringify(key('bob').pub)}],reasons:[]});S.fed.servers.push('wss://other.example.net/fed')`);
  assert.equal((await p.ev('fedShunned()')).length, 3, 'the union over joined servers');
  void n;
  assert.deepEqual(p.errors, []);
});

test('the excluded network\'s own game is told which reasons were given, no counts, and plays on solo', async () => {
  const p = fedPage(), n = p.net.node(URL1);
  n.exclude([M], ['abuse', 'spam', 'secret plans']);
  p.ev('ACT.start({})');
  p.ev(`S.fed=fedNewState();S.fed.key=${JSON.stringify({ pub: M, priv: key('mallory').seed })}`);
  assert.equal(await p.ev(`fedJoin(${JSON.stringify(URL1)})`), null);
  await run(p);
  const info = JSON.parse(JSON.stringify(await p.ev('fedExclInfo(S.fed.key.pub)')));
  assert.deepEqual(info, { shunned: true, confirmed: false, servers: [{ srv: PL_ENTRY.id, url: URL1 }], reasons: ['abuse', 'spam'], banned: '' }, 'only the pre-made reasons, as a set, and which server lists it');
  const cash = p.ev('S.cash');
  for (let i = 0; i < 10; i++) p.ev('dayTick()');
  assert.equal(p.ev('S.day'), 10);
  assert.notEqual(p.ev('S.cash'), cash);
  assert.deepEqual(p.errors, []);
});

test('an operator\'s game gets the votes of its server and counts the tally itself', async () => {
  const p = fedPage(), n = spy(p.net.node(URL1));
  n.feed = [vote(1, 'spam'), vote(2, 'spam'), vote(3, 'cheating'), vote(4, 'spam'), rec('op9', 'shun', NOW - DAY, { server: sid(9), target: M, reason: 'spam' })].map((r) => ({ rec: r, rcpt: [] }));
  await p.ev(`fedPut('kv','registry',${JSON.stringify(REG)})`);
  assert.equal(await p.ev(`fedOpKeySet(${JSON.stringify(key('anna').seed)})`), true);
  await joinGame(p);
  // Proving the key is signing work that finishes in real time: wait for it, not for a fixed stretch of game time.
  assert.ok(await advanceUntil(p, () => n.got.some((f) => f.m === 'auth' && f.key === key('anna').pub)), 'the operator key is proved');
  assert.ok(await advanceUntil(p, () => n.got.some((f) => f.m === 'sub' && f.kinds.join() === 'shun,unshun')), 'and the votes followed');
  assert.ok(await until(async () => (await settle(5), ((await p.ev("fedGet('kv','votes')")) || []).length === 4)), 'the vote from an unknown server is not even kept');
  assert.equal((await p.ev(`fedShunInfo(${JSON.stringify(M)})`)).shunned, false, 'four registered votes are not enough');
  // The fifth vote arrives with the next sync.
  n.feed = [{ rec: vote(5, 'abuse'), rcpt: [] }];
  for (const ws of n.socks) ws.drop();
  await run(p, 6000);
  assert.ok(await until(async () => (await settle(5), (await p.ev(`fedShunInfo(${JSON.stringify(M)})`)).shunned)));
  const info = JSON.parse(JSON.stringify(await p.ev(`fedShunInfo(${JSON.stringify(M)})`)));
  assert.deepEqual(info, { voters: 6, need: 5, votes: 5, shunned: true, reasons: { abuse: 1, cheating: 1, spam: 3 } });
  // Withdrawn below the threshold, it lifts only after 7 days.
  await p.ev(`fedVotesAdd([{id:'u',rec:${JSON.stringify(rec('op5', 'unshun', NOW, { server: sid(5), target: M }))}}])`);
  p.ev(`FED.now=()=>${NOW + 6 * DAY}`);
  assert.equal((await p.ev(`fedShunInfo(${JSON.stringify(M)})`)).shunned, true, 'still shunned 6 days later');
  p.ev(`FED.now=()=>${NOW + 7 * DAY}`);
  assert.equal((await p.ev(`fedShunInfo(${JSON.stringify(M)})`)).shunned, false, 'lifted after 7 days below');
  // The operator key removed from this device: the votes go with it, and are not followed any more.
  await p.ev('fedOpKeyDel()');
  assert.equal(await p.ev("fedGet('kv','votes')"), null);
  assert.ok(n.got.some((f) => f.m === 'unsub'), 'the votes are not followed any more');
  assert.deepEqual(p.errors, []);
});

// Found in WebKit by scripts/fed-e2e.js: a tally read while new votes were still being written kept the old votes,
// with the new cache key, until the next vote or slot.
test('a tally read while votes are being written does not keep the old votes', async () => {
  const p = fedPage();
  await p.ev(`fedPut('kv','registry',${JSON.stringify(REG)})`);
  assert.equal(await p.ev(`fedOpKeySet(${JSON.stringify(key('anna').seed)})`), true);
  await p.ev(`fedVotesAdd(${JSON.stringify([1, 2, 3, 4].map((n) => ({ id: 'v' + n, rec: vote(n, 'spam') })))})`);
  assert.equal((await p.ev(`fedShunInfo(${JSON.stringify(M)})`)).votes, 4);
  // The fifth vote's write is held back; the operator panel reads the tally meanwhile.
  p.ev("FED.slowPut=fedPut;FED.held=null;fedPut=(s,k,v)=>s==='kv'&&k==='votes'?new Promise(r=>{FED.held=()=>r(FED.slowPut(s,k,v));}):FED.slowPut(s,k,v);");
  p.ev(`FED.adding=fedVotesAdd([{id:'v5',rec:${JSON.stringify(vote(5, 'spam'))}}])`);
  assert.ok(await until(async () => (await settle(5), await p.ev('!!FED.held'))), 'the write started');
  assert.equal((await p.ev(`fedShunInfo(${JSON.stringify(M)})`)).votes, 4, 'not written yet');
  await p.ev('(FED.held(),fedPut=FED.slowPut,FED.adding)');
  const info = JSON.parse(JSON.stringify(await p.ev(`fedShunInfo(${JSON.stringify(M)})`)));
  assert.equal(info.votes, 5);
  assert.equal(info.shunned, true);
  assert.deepEqual(p.errors, []);
});

test('votes left on a device without an operator key are deleted when a session starts', async () => {
  const p = fedPage();
  p.net.node(URL1);
  await p.ev(`fedPut('kv','votes',[{id:'v',rec:${JSON.stringify(vote(1, 'spam'))}}])`);
  await joinGame(p);
  await run(p);
  assert.equal(await p.ev("fedGet('kv','votes')"), null);
  assert.deepEqual(p.errors, []);
});
})();

// ─── federation-total ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The total traffic board (FEDERATION-PROTOCOL 5.2, 10.4): stats carry the network's whole traffic as the HUD shows it,
// the server ranks its 95th percentile (vectors boards/018 to 020), and the leaderboard sheet has its chip and note.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fedPage, NOW, key } = require('./helpers/fed');

test('stats carry total: traffic served in Mbps, past 1 Pbps up to 1 Ebps, in valid records', async () => {
  const p = fedPage();
  p.ev("ACT.start({});S.fed=fedNewState();R.served=12.3456");
  const b = JSON.parse(p.ev('JSON.stringify(fedStatsBody())'));
  assert.equal(b.total, 12000, 'in steps of about 20%');
  // Traffic that moves a little keeps the same body, so no new stats record goes out every slot.
  p.ev('R.served=12.9');
  assert.equal(JSON.parse(p.ev('JSON.stringify(fedStatsBody())')).total, 12000);
  p.ev('R.served=14.1');
  assert.equal(JSON.parse(p.ev('JSON.stringify(fedStatsBody())')).total, 15000);
  assert.deepEqual([0, 0.4, 1, 32, 111, 999, 1000].map((v) => p.ev(`fedStep(${v})`)), [0, 0, 1, 30, 120, 1000, 1000]);
  // Past 1 Pbps, totals and announce traffic are Traffic (up to 10^12 Mbps, FEDERATION-PROTOCOL 2.1), so a network that
  // big ranks as what it carries, not as 1.00 Pbps on every board.
  p.ev('R.served=5e6');
  assert.equal(JSON.parse(p.ev('JSON.stringify(fedStatsBody())')).total, 5e9, '5 Pbps reads as 5 Pbps, not 1');
  // The checker takes it: only the signature fails on this made-up record.
  assert.equal(await p.ev("fedCheck({v:1,kind:'stats',key:'" + key('alice').pub + "',t:" + NOW + ",body:fedStatsBody(),sig:'" + 'A'.repeat(86) + "'}," + NOW + ").then(c=>c.error)"), 'bad_sig');
  p.ev('R.served=2e9');
  assert.equal(JSON.parse(p.ev('JSON.stringify(fedStatsBody())')).total, 1e12, 'capped at the Traffic limit, 1 Ebps');
  assert.deepEqual([1.2e9, 4.4e11, 2e12].map((v) => p.ev(`fedStep(${v})`)), [1.2e9, 4e11, 1e12]);
  const k = key('alice');
  p.ev(`S.fed.key=${JSON.stringify({ pub: k.pub, priv: k.seed })};S.fed.op={seed:'x'};R.served=2e7`);
  const ann = JSON.parse(await p.ev('fedAnnBody().then(b=>JSON.stringify(b.traffic))'));
  assert.equal(ann.in, 2e10, 'announce traffic in: 20 Pbps');
  assert.equal(ann.out, 3e9, 'announce traffic out follows the mix (all eyeballs: 15%), past 1 Pbps too');
  assert.deepEqual(p.errors, []);
});

})();

// ─── federation-waves ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Waves sold between players (docs/FEDERATION-PROTOCOL.md §5.1 rates.wave, §10.10): the buyer gets a wave link like a
// leased one, billed monthly, gone when the deal ends; the seller earns the price and the wave comes off its lit fiber.
// Fake nodes, a virtual clock.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { fedPage, joinGame, settle, until, URL1, NOW, rec, rid, key, asn, box, sealRec } = require('./helpers/fed');

const DAY = 86400;
const AUTO = { peering: 'auto', transit: 'auto', pni: 'review', swap: 'review', consortium: 'review', port: 'auto', wave: 'auto' };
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
  // An established player (joined 100 days ago): it pays card prices, not the newcomer price (§10.10).
  p.ev("S.fed.joined-=100");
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
async function resync(p, n, recs) {
  n.feed = recs.map((r) => ({ rec: r, rcpt: [] }));
  for (const ws of n.socks) ws.drop();
  await settle(10);
  p.net.advance(5000);
  await settle(20);
}
const CARD = { routes: [{ a: 'ams', b: 'fra' }, { a: 'fra', b: 'lon' }], sizes: [{ gbps: 100, monthly: 900 }, { gbps: 400, monthly: 2400 }], term: 90 };

test('a wave bought from a player: what is missing, then a link that routes, billed monthly, gone at the end of its term', async () => {
  const { p } = await game([ann('alice', { rates: { wave: CARD } })], "ACT.launchBB({city:'ams'});");
  const k = key('alice').pub;
  // No POP in London; routers that only take 100G.
  assert.deepEqual(json(p, `fedOffer('${k}','wave',{at:'fra|lon',mbps:100000}).miss.map(x=>x.l)`), ['ends']);
  assert.deepEqual(json(p, `fedOffer('${k}','wave',{at:'ams|fra',mbps:400000}).miss.map(x=>x.l)`), ['gear']);
  assert.match(p.ev(`fedMissText(fedOffer('${k}','wave',{at:'ams|fra',mbps:400000}).miss)`), /400G/);
  // Their sheet lists the card and asks for a wave, with what a computer-run vendor would charge.
  p.ev(`innerWidth=360;innerHeight=640;UI.fpSel={};fedNetModal('${k}')`);
  const sheet = p.ev("$('modal').textContent");
  assert.match(sheet, /Waves on Amsterdam–Frankfurt, Frankfurt–London, 90 days minimum/);
  assert.match(sheet, /computer-run vendor charges/);
  assert.ok(p.ev(`[...document.querySelectorAll('#modal [data-act="fpReq"]')].some(b=>JSON.parse(b.dataset.args).deal==='wave')`));
  p.ev('closeModal()');
  p.ev("S.pops.fra.rgen=1;S.pops.ams.rgen=1;");
  const x = json(p, `fedOffer('${k}','wave',{at:'ams|fra',mbps:400000})`);
  assert.deepEqual(x.miss, []);
  assert.deepEqual(x.terms, { a: 'ams', b: 'fra', gbps: 400, monthly: 2400, term: 90 });
  // Automatic acceptance: it runs at once, and the buyer's game has a 400G wave Amsterdam–Frankfurt.
  assert.equal(await p.ev(`fedRequest('${k}','wave',{at:'ams|fra',mbps:400000})`), null);
  const d = json(p, "S.fed.deals.find(x=>x.deal==='wave')");
  assert.equal(d.role, 'buy');
  assert.equal(d.st, 'run');
  const l = json(p, 'S.links.find(l=>l.fwv)');
  assert.equal(l.fwv, d.id);
  assert.equal(l.kind, 'wave');
  assert.equal(p.ev(`LT[${l.tier}].g`), 400);
  p.ev('compute()');
  assert.equal(p.ev('R.cost.fed'), 2400, 'billed its monthly price');
  assert.ok(p.ev(`R.load['${l.id}']`) > 0, 'Amsterdam\'s customers reach transit in Frankfurt over it');
  // The link panel names the seller and has no decommission; ending is the deal's.
  p.ev(`UI.sel={type:'link',id:'${l.id}'};renderPanel()`);
  assert.match(p.ev("$('panel').textContent"), /Wave from Ping Floyd/);
  p.ev(`ACT.rmLink({id:'${l.id}'});ACT.rmLink({id:'${l.id}'})`);
  assert.ok(p.ev(`S.links.some(l=>l.id==='${l.id}')`), 'not handed back from the panel');
  // A save keeps it; an old save without the deal loses the link with it.
  const txt = p.ev('JSON.stringify(S)');
  assert.equal(p.ev(`(()=>{const s=JSON.parse(${lit(txt)});migrate(s);return s.links.filter(l=>l.fwv).length;})()`), 1);
  assert.equal(p.ev(`(()=>{const s=JSON.parse(${lit(txt)});s.fed.deals=s.fed.deals.filter(d=>d.deal!=='wave');migrate(s);return s.links.filter(l=>l.fwv).length;})()`), 0);
  assert.equal(p.ev(`(()=>{const s=JSON.parse(${lit(txt)});delete s.fedp;migrate(s);return s.fedp===null&&s.links.filter(l=>l.fwv).length;})()`), 1, 'deals kept without terms');
  // The term runs out: the deal is over and the link gone.
  p.ev(`fedDealsOn(S,${d.end})`);
  assert.equal(p.ev("S.fed.deals.find(x=>x.deal==='wave').why"), 'term');
  assert.equal(p.ev('S.links.some(l=>l.fwv)'), false);
  p.ev('compute()');
  assert.equal(p.ev('R.cost.fed||0'), 0);
  assert.deepEqual(p.errors, []);
});

test('selling waves: the card lists lit routes under the ceiling; an accepted wave earns and takes room on the fiber, never oversold', async () => {
  // One 400G optic lit Amsterdam–Frankfurt.
  const lit = "S.links.push({id:'D1',a:'ams',b:'fra',kind:'df',own:true,sys:'cl',ch:['zr4'],km:Math.round(kmBetween('ams','fra')*1.05),ready:0,day:0,cut:0,mo:100,trench:'own:D1',pairs:1});compute();";
  const { p, n } = await game([ann('alice')], lit);
  assert.deepEqual(json(p, 'fedWaveLit()'), ['ams|fra']);
  p.ev("fedTermsApply({pol:'open',rates:{wave:{routes:[{a:'ams',b:'fra'},{a:'fra',b:'nyc'}],sizes:[{gbps:400,monthly:1e9}],term:90}},auto:{wave:'review'}})");
  const ceil = p.ev("fedWaveCeil('ams','fra',400)");
  assert.equal(p.ev('S.fedp.rates.wave.sizes[0].monthly'), ceil, 'capped at what a computer-run vendor charges');
  assert.ok(await until(async () => (await settle(5), p.ev('!!(S.fedp.mine[0]&&S.fedp.mine[0].body.rates.wave)'))), 'card announced');
  const mine = json(p, 'S.fedp.mine[0]');
  assert.deepEqual(mine.body.rates.wave.routes, [{ a: 'ams', b: 'fra' }], 'only routes lit today are published');
  assert.equal(mine.body.auto.wave, 'review');
  // The editor: a lit route toggles, the default card is under the ceiling.
  p.ev("UI.fpDraft=null;fedTermsEdit('wv.on','0');fedTermsEdit('wv.on','1')");
  assert.ok(p.ev("UI.fpDraft.rates.wave.sizes.every(x=>x.monthly<=fedWaveCeil('ams','fra',x.gbps))"));
  p.ev("fedTermsEdit('wv.r','ams|fra')");
  assert.equal(p.ev('UI.fpDraft.rates.wave.routes.length'), 0);
  p.ev('innerWidth=360;innerHeight=640;fedTermsModal()');
  assert.match(p.ev("$('modal').textContent"), /Sell waves/);
  p.ev("UI.fpDraft=null;closeModal()");
  // Two offers for a 400G wave: the first accepted earns the price and takes the optic's 400G; no room for the second.
  const to = p.ev('S.fed.key.pub'), terms = { a: 'ams', b: 'fra', gbps: 400, monthly: ceil, term: 90 };
  const o1 = sealRec('alice', 'offer', p.net.now(), { to, deal: 'wave', basis: mine.id, terms }, to, mine.body.box);
  const o2 = sealRec('alice', 'offer', p.net.now() + 1, { to, deal: 'wave', basis: mine.id, terms: { ...terms, term: 180 } }, to, mine.body.box);
  await resync(p, n, [o1, o2]);
  assert.ok(await until(async () => (await settle(5), p.ev('S.fedp.rq.length') === 2)), 'both wait for review');
  p.ev('ACT.dash()');
  assert.match(p.ev("$('dash').textContent"), /400G wave Amsterdam–Frankfurt/);
  assert.equal(p.ev("dfCap0(S.links.find(l=>l.id==='D1'))"), 400);
  assert.equal(await p.ev(`fedAcceptRq('${rid(o1)}')`), null);
  const d = json(p, "S.fed.deals.find(x=>x.deal==='wave')");
  assert.equal(d.role, 'sell');
  p.ev('compute()');
  assert.equal(p.ev('R.rev.fed'), ceil);
  assert.equal(p.ev("mwG(S.links.find(l=>l.id==='D1'))"), 400, 'counted like a managed wave sold');
  assert.equal(p.ev("dfCap0(S.links.find(l=>l.id==='D1'))"), 0);
  assert.equal(p.ev('S.links.some(l=>l.fwv)'), false, 'the seller gets no link');
  assert.deepEqual(JSON.parse(JSON.stringify(await p.ev(`fedAcceptRq('${rid(o2)}')`))).miss.map((x) => x.l), ['room']);
  // At the end of its term the room comes back.
  p.ev(`fedDealsOn(S,${d.end})`);
  assert.equal(p.ev("mwG(S.links.find(l=>l.id==='D1'))"), 0);
  assert.deepEqual(p.errors, []);
});

test('the shared rule takes only the published card: route, size, price and term', async () => {
  const { p } = await game([]);
  const A = { id: 'A1', kind: 'announce', key: 'kA', t: NOW - DAY, body: { rates: { wave: CARD }, auto: AUTO } };
  const off = (terms) => `fedDeal(${JSON.stringify([A])},{id:'O1',key:'kB',t:${NOW},body:${JSON.stringify({ to: 'kA', deal: 'wave', basis: 'A1', terms })}},null,null)`;
  const ok = { a: 'ams', b: 'fra', gbps: 400, monthly: 2400, term: 90 };
  assert.deepEqual(json(p, off(ok)), { ok: true, auto: true, start: NOW, end: NOW + 90 * DAY });
  for (const bad of [{ ...ok, a: 'fra', b: 'nyc' }, { ...ok, gbps: 800 }, { ...ok, monthly: 2000 }, { ...ok, term: 30 }]) assert.equal(json(p, off(bad)).error, 'bad_terms');
  const old = { ...A, body: { rates: {}, auto: { ...AUTO, wave: undefined } } };
  assert.equal(json(p, `fedDeal(${JSON.stringify([old])},{id:'O1',key:'kB',t:${NOW},body:${JSON.stringify({ to: 'kA', deal: 'wave', basis: 'A1', terms: ok })}},null,null)`).error, 'declined', 'an announce from before waves declines them');
  assert.deepEqual(p.errors, []);
});
})();

// ─── federation-wire ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// What the end-to-end run against the real relay (scripts/fed-e2e.js) found in the client's side of the wire (§9.3):
// a refused subscription is asked again, an unsub names its sub, an ack may come without a record id, catalog answers
// span frames, a cursor is kept only for a page handled whole, and a network picked in the looking glass becomes a
// place in the game even when more networks are known than the game models. A node is its server's only at its
// listed URL, and frames waiting to be handled are bounded (FED_HELD). Fake nodes on a virtual clock.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fedPage, joinGame, settle, until, URL1, NOW, PL_ENTRY, rec, key, asn, box, b64, sha } = require('./helpers/fed');

// A node that records every frame it is sent, and can be told how to answer some of them.
function spy(p, o = {}) {
  const n = p.net.node(URL1);
  n.got = [];
  const take = n.take.bind(n);
  n.take = (ws, text) => { const f = JSON.parse(text); n.got.push(f); if (o[f.m] && o[f.m](ws, f, n) !== false) return; take(ws, text); };
  return n;
}
const run = async (p, ms = 1000) => { for (let t = 0; t < ms; t += 250) { p.net.advance(250); await settle(); } };
const ann = (name, t, tr = 2) => rec(name, 'announce', t, { name: name + ' Net', asn: asn(key(name).pub), box: box(name), home: 'DE', day: 10, founded: 20454, pops: ['fra'], ix: [], cust: 1,
  mix: { content: 0, eyeball: 1000, enterprise: 0 }, traffic: { in: tr, out: tr }, policy: 'open', rates: {}, auto: { peering: 'review', transit: 'decline', pni: 'decline', swap: 'decline', consortium: 'decline', port: 'decline' } });

test('a sub answered rate_limited is sent again after the retry the node gave', async () => {
  const p = fedPage();
  let first = true;
  const n = spy(p, { sub: (ws, f, node) => { if (!first) return false; first = false; node.send(ws, { m: 'err', id: f.id, code: 'rate_limited', retry: 3 }); } });
  await joinGame(p);
  await run(p, 1000);
  assert.equal(n.got.filter((f) => f.m === 'sub').length, 1);
  assert.equal(await p.ev('fedStatus().state'), 'connected', 'a refused sub does not drop the connection');
  await run(p, 3000);
  assert.equal(n.got.filter((f) => f.m === 'sub').length, 2, 'subscribed again after 3 s');
  assert.deepEqual(p.errors, []);
});

test('a ranking refused rate_limited several times in a row is asked again until the node answers', async () => {
  const p = fedPage();
  let refused = 0;
  spy(p, { rank: (ws, f, node) => { if (refused >= 4) return false; refused++; node.send(ws, { m: 'err', id: f.id, code: 'rate_limited', retry: 1 }); } });
  await joinGame(p);
  await run(p);
  refused = 0;
  const got = p.ev(`fedAskRetry(FED.live.conns.get(${JSON.stringify(URL1)}),{m:'rank',board:'pops',measure:'total',division:'all'}).then(a=>a&&a.m)`);
  await run(p, 12000);
  assert.equal(await got, 'ranks', 'answered after four refusals, not given up');
  assert.equal(refused, 4);
});

test('an unsub names the id of its sub, and an ack without a record id is a valid frame', async () => {
  const p = fedPage();
  const n = spy(p);
  await joinGame(p);
  await run(p, 2000);
  assert.equal(await p.ev(`fedFrame('{"m":"ack","id":3}','node').error||null`), null, 'the ack of an unsub carries only its id');
  await p.ev('fedOpChain(FED.live.conns.get(' + JSON.stringify(URL1) + ').srv)');
  await run(p);
  const sub = n.got.filter((f) => f.m === 'sub').at(-1), un = n.got.find((f) => f.m === 'unsub');
  assert.deepEqual(sub.kinds, ['genesis', 'operators', 'server']);
  assert.ok(un, 'an unsub was sent');
  assert.equal(un.id, sub.id, 'the unsub names the sub it ends');
  assert.deepEqual(p.errors, []);
});

test('a catalog answer split over several frames is joined', async () => {
  const p = fedPage();
  const n = spy(p, { servers: (ws, f, node) => { node.send(ws, { m: 'catalog', id: f.id, entries: [{ a: 1 }], more: true }); node.send(ws, { m: 'catalog', id: f.id, entries: [{ a: 2 }, { a: 3 }] }); } });
  await joinGame(p);
  await run(p);
  const got = JSON.parse(await p.ev(`fedAsk(FED.live.conns.get(${JSON.stringify(URL1)}),{m:'servers'},true).then(a=>JSON.stringify(a.entries))`));
  assert.deepEqual(got, [{ a: 1 }, { a: 2 }, { a: 3 }]);
  assert.ok(n.got.some((f) => f.m === 'servers'));
});

test('sub pages are handled in order, so the cursor kept is the last page\'s', async () => {
  const p = fedPage();
  // A long first page and a short second one: handled side by side, the first would finish last and win.
  const long = Array.from({ length: 40 }, (_, i) => ({ rec: ann('page' + i, NOW - 50), rcpt: [] }));
  spy(p, { sub: (ws, f, node) => { node.send(ws, { m: 'recs', id: f.id, items: long, cursor: 'e-1', more: true }); node.send(ws, { m: 'recs', id: f.id, items: [long[0]], cursor: 'e-2', more: false }); } });
  await joinGame(p);
  assert.ok(await until(async () => (await run(p, 250), (await p.ev('fedNetworks()')).length === 40)));
  await run(p, 1000);
  assert.equal(await p.ev(`fedGet('kv','cursor:'+${JSON.stringify(URL1)}+'#'+S.fed.key.pub)`), 'e-2');
  assert.deepEqual(p.errors, []);
});

test('five shun votes arriving together, each in its own frame, are all counted (an operator\'s game)', async () => {
  const DAY = 86400, sid = (n) => b64(sha('server ' + n));
  const REG = { asOf: NOW - (NOW % DAY), at: NOW, servers: [PL_ENTRY, ...[1, 2, 3, 4, 5].map((n) => ({ id: sid(n), name: 'S' + n, operators: [key('op' + n).pub], nodes: [], listed: NOW - 60 * DAY - (NOW % DAY), answered: NOW - (NOW % DAY) }))] };
  const p = fedPage();
  // The relay sends live records one frame each, right after the backlog.
  spy(p, { sub: (ws, f, node) => { node.send(ws, { m: 'recs', id: f.id, items: [], cursor: 'e-1', more: false });
    for (let i = 1; i <= 5; i++) node.send(ws, { m: 'recs', id: f.id, items: [{ rec: rec('op' + i, 'shun', NOW - DAY, { server: sid(i), target: key('mallory').pub, reason: 'spam' }), rcpt: [] }], cursor: 'e-' + (i + 1), more: false }); } });
  await p.ev(`fedPut('kv','registry',${JSON.stringify(REG)})`);
  // Votes reach only an operator's game: this device holds Anna's operator key of the joined server.
  await p.ev(`fedOpKeySet(${JSON.stringify(key('anna').seed)})`);
  await joinGame(p);
  await run(p, 2000);
  assert.ok(await until(async () => (await settle(5), ((await p.ev("fedGet('kv','votes')")) || []).length === 5)), 'every vote kept');
  assert.equal((await p.ev(`fedShunInfo(${JSON.stringify(key('mallory').pub)})`)).shunned, true, 'five votes: shunned');
  assert.deepEqual(p.errors, []);
});

test('only a page on a loopback host dials a *.localhost node over plain ws:// (development, §9.1)', async () => {
  const p = fedPage();
  const sock = (u, h) => p.ev(`fedSock(${JSON.stringify(u)},${JSON.stringify(h)})`);
  assert.equal(await sock('wss://relay.localhost:8443/fed', 'localhost'), 'ws://relay.localhost:8443/fed');
  assert.equal(await sock('wss://relay.localhost/fed', '127.0.0.1'), 'ws://relay.localhost/fed');
  assert.equal(await sock('wss://a.relay.localhost', 'game.localhost'), 'ws://a.relay.localhost');
  // The page players load, or a node that is not on this machine: TLS as always.
  assert.equal(await sock('wss://relay.localhost:8443/fed', 'seriesoftub.es'), 'wss://relay.localhost:8443/fed');
  assert.equal(await sock('wss://relay.example.net/fed', 'localhost'), 'wss://relay.example.net/fed');
  assert.equal(await sock('wss://relay.localhost.example.net/fed', 'localhost'), 'wss://relay.localhost.example.net/fed');
  assert.equal(await sock('wss://relay.localhost:8443/fed', 'localhost.example.net'), 'wss://relay.localhost:8443/fed');
});

test('a message type this game does not know is skipped, never a reason to hang up (§9.2)', async () => {
  const p = fedPage();
  await joinGame(p);
  await run(p, 1000);
  const n = p.net.node(URL1);
  for (const ws of n.socks) n.send(ws, { m: 'from_the_future', id: 7, stuff: [1, 2, 3] });
  await run(p, 1000);
  assert.equal(await p.ev('fedStatus().state'), 'connected');
  assert.deepEqual(p.errors, []);
});

// fedReady (88-fed-net.js): a node counts as its server's only at the URL the catalog lists for that node key. A server
// claiming another's identity from its own URL could otherwise pass our challenge on to a real node of it, then the
// auth we sign for it.
test('a welcome claiming a known server\'s node key from another URL is dropped not_node, before any auth', async () => {
  const { SERVERS_JSON, PL } = require('./helpers/fed');
  const p = fedPage({ registry: SERVERS_JSON });
  const FAKE = 'wss://lookalike.example.org/fed';
  const n = p.net.node(FAKE, { key: 'node1', server: PL.id });   // Packet Lunch's node1 key, at the wrong address
  n.got = [];
  const take = n.take.bind(n);
  n.take = (ws, text) => { n.got.push(JSON.parse(text)); take(ws, text); };
  assert.equal(await joinGame(p, FAKE), null);
  assert.ok(await until(async () => (await run(p, 250), p.ev("(FED.errs||[]).some(e=>e.why==='not_node')"))), 'dropped not_node');
  const e = JSON.parse(p.ev("JSON.stringify((FED.errs||[]).find(e=>e.why==='not_node'))"));
  assert.equal(e.node, FAKE);
  assert.equal(e.srv, null, 'a claim that failed the node check is attributed to no server');
  assert.ok(n.got.some((f) => f.m === 'hello'), 'it was dialled and said hello');
  assert.deepEqual(n.got.filter((f) => ['challenge', 'auth', 'put', 'sub'].includes(f.m)), [], 'no challenge, no auth, nothing else sent to it');
  assert.equal(n.auths.length, 0);
  assert.notEqual(await p.ev('fedStatus().state'), 'connected');
  assert.deepEqual(p.errors, []);
});

// FED_HELD: frames waiting to be handled are bounded; a node that streams faster than the tab handles them is dropped.
for (const [what, setup, frame] of [
  ['subscription pages (fedSubQ)', 'fedRecs=()=>new Promise(()=>{})', (sub) => ({ m: 'recs', id: sub, items: [], cursor: 'x', more: true })],
  ['unasked catalog frames (gossip)', 'fedGossip=()=>new Promise(()=>{})', () => ({ m: 'catalog', entries: [] })],
]) {
  test(`a flood of more than FED_HELD ${what} drops the node as slow`, async () => {
    const p = fedPage();
    let sock = null, subId = null;
    spy(p, { sub: (ws, f) => { sock = ws; subId = f.id; return false; } });
    await joinGame(p);
    assert.ok(await until(async () => (await run(p, 250), subId !== null && p.ev('fedStatus().state') === 'connected')), 'connected and subscribed');
    const held = p.ev('FED_HELD');
    assert.equal(held, 256);
    p.ev(setup);                                                   // nothing handled ever finishes: every frame waits
    for (let i = 0; i < held; i++) sock.onmessage({ data: JSON.stringify(frame(subId)) });
    await settle();
    assert.equal(p.ev("(FED.errs||[]).some(e=>e.why==='slow')"), false, `${held} waiting is still fine`);
    assert.equal(p.ev('fedStatus().state'), 'connected');
    sock.onmessage({ data: JSON.stringify(frame(subId)) });
    await settle();
    assert.equal(p.ev("(FED.errs||[]).some(e=>e.why==='slow')"), true, 'one more: dropped as slow');
    assert.notEqual(p.ev('fedStatus().state'), 'connected');
    assert.deepEqual(p.errors, []);
  });
}
})();
