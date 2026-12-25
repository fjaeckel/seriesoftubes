// Wholesale: the peering policy with consequences (who the player refuses, the preview, the Tier 1 club, no PNI with a customer).
// One block per area, each in a function of its own so their names never clash.

// ─── policy ──────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Frankfurt and Amsterdam, a port on AMS-IX with its route server. wh: a Wholesale game.
function setup(ev, wh) {
  ev(`beginGame('Wholesale','fra',{mode:'normal',preset:'oncall',rules:{mods:${wh ? "['wholesale']" : '[]'}}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=6;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;
    ACT.launchBB({city:'fra'});ACT.buildPop({city:'ams'});S.pops.ams.rgen=3;ACT.buyIx({city:'ams',tier:1});ACT.rs({city:'ams'});ACT.buyTransit({city:'fra',net:'cog',tier:1});compute()`);
  assert.equal(ev('txOn()'), !!wh);
}
// Members of AMS-IX: open networks that buy transit, under the lowest bar and above the highest; one that buys from nobody.
const pickNets = ev => JSON.parse(ev(`JSON.stringify((()=>{const m=ixMembers('ams').map(id=>NET[id]),up=n=>!!(n.up&&n.up.length);
  return {small:m.find(n=>up(n)&&n.pol==='open'&&n.share<TX_BAR[0]).id,big:m.find(n=>up(n)&&n.pol==='open'&&n.share>=TX_BAR[2]).id,free:m.find(n=>!up(n)).id};})())`));
const ses = ev => JSON.parse(ev("JSON.stringify([...ixSessions('ams')].sort())"));

test('Wholesale Selective refuses networks under the bar that buy transit and keeps the route server for the big ones', () => {
  const { ev, errors } = load();
  setup(ev, true);
  const n = pickNets(ev);
  ev(`S.peers['${n.small}@ams']=true;ACT.peerPol({p:'selective',bar:0,ok:1});compute()`);
  assert.equal(ev('ppol()'), 'selective');
  let s = ses(ev);
  assert.ok(!s.includes(n.small), 'a network under the bar gets no session, though it asked');
  assert.ok(s.includes(n.big), 'an open network above the bar comes through the route server');
  assert.equal(ev(`!!S.peers['${n.small}@ams']`), true, 'its request is kept');
  assert.equal(ev(`peerOk('${n.small}','ix','ams').ok`), false, 'asking again is refused with a reason');
  // The peering desk declines a small network that buys transit (first real candidate, see peering-1's REAL sequence).
  const cand = ev("ixMembers('ams').find(id=>{const n=NET[id];return !S.peers[id+'@ams']&&!merged(id)&&n.type!=='t1'&&n.type!=='cdn'&&n.pol!=='paid'&&n.share<=0.006;})");
  ev(`S.tx.bar=2;S.pdesk=pdeskNew(Math.floor(S.day/7));const q=[0.01,0.01,0.01,0.01,0.01];Math.random=()=>q.length?q.shift():0.5;peeringDeskDay(S.day)`);
  assert.ok(ev(`!!(NET['${cand}'].up&&NET['${cand}'].up.length)&&!ixSessions('ams').has('${cand}')`), 'the candidate buys transit and is under the bar');
  assert.equal(ev(`!!S.peers['${cand}@ams']`), false, 'the desk made no session');
  assert.equal(ev('S.pdesk.d'), 1, 'and counted it as declined');
  // Closed keeps only the networks that buy transit from nobody.
  ev(`S.peers['${n.free}@ams']=true;ACT.peerPol({p:'closed',ok:1});compute()`);
  s = ses(ev);
  assert.ok(s.includes(n.free), 'a network that buys from nobody still peers');
  assert.ok(s.every(id => ev(`!(NET['${id}'].up||[]).length`)), 'nobody who buys transit keeps a session');
  assert.deepEqual(errors, []);
});

test('a PNI with a refused network keeps carrying traffic', () => {
  const { ev, errors } = load();
  setup(ev, true);
  const net = ev("NETS.filter(n=>n.pops.includes('fra')&&n.up&&n.up.length&&n.pol==='open'&&n.type==='eye').sort((a,b)=>b.share-a.share)[0].id");
  ev(`S.pni.push({id:'pk',city:'fra',net:'${net}',tier:1,ready:0});ACT.peerPol({p:'closed',ok:1});compute()`);
  assert.equal(ev(`txRefuses('${net}')`), true, 'the policy refuses it at exchanges');
  assert.ok(ev("R.usePni.pk") > 0, 'its PNI still carries its traffic');
  assert.deepEqual(errors, []);
});

test('without Wholesale the policy leaves sessions exactly as before', () => {
  const { ev, errors } = load();
  setup(ev, false);
  const n = pickNets(ev);
  ev(`S.peers['${n.small}@ams']=true;S.peers['${n.free}@ams']=true`);
  // The classic rule, as it was: requested sessions, the route server only under Open, and an exchange you run.
  const old = `(c=>{const s=new Set();for(const id of ixMembers(c)){const n=NET[id];
    if(S.peers[id+'@'+c]&&!snub(id,c)&&!(isRemote(c)&&noRemote(id)))s.add(id);else if(S.rs[c]&&n.pol==='open'&&ppol()==='open')s.add(id);
    else if(S.myIx[c]&&(n.pol==='open'||n.pol==='selective'))s.add(id);}return JSON.stringify([...s].sort());})('ams')`;
  for (const p of ['open', 'selective', 'closed']) {
    ev(`ACT.peerPol({p:'${p}'})`);
    assert.equal(JSON.stringify(ses(ev)), ev(old), p);
  }
  assert.deepEqual(errors, []);
});

test('Open, then Closed, then Open again ends with the sessions it started with', () => {
  const { ev, errors } = load();
  setup(ev, true);
  const n = pickNets(ev);
  ev(`S.peers['${n.small}@ams']=true;S.peers['${n.big}@ams']=true;compute()`);
  const s0 = ses(ev), peers0 = ev('JSON.stringify(S.peers)');
  ev("ACT.peerPol({p:'closed',ok:1});compute()");
  assert.ok(ses(ev).length < s0.length);
  ev("ACT.peerPol({p:'open'});compute()");
  assert.deepEqual(ses(ev), s0);
  assert.equal(ev('JSON.stringify(S.peers)'), peers0, 'no request was forgotten');
  assert.deepEqual(errors, []);
});

test('a stricter policy shows what it ends and changes nothing until confirmed', () => {
  const { ev, errors } = load();
  setup(ev, true);
  const n = pickNets(ev);
  ev(`S.peers['${n.small}@ams']=true;compute()`);
  const before = ev('JSON.stringify([S.ppol,S.tx,S.peers,[...ixSessions("ams")]])'), s0 = ses(ev).length;
  const v = JSON.parse(ev("JSON.stringify(txPolPreview('closed',0))"));
  ev("ACT.peerPol({p:'closed'})");
  assert.equal(ev("!$('modal').hidden"), true, 'a window asks first');
  assert.equal(ev('JSON.stringify([S.ppol,S.tx,S.peers,[...ixSessions("ams")]])'), before, 'nothing changed yet');
  ev("closeModal();ACT.peerPol({p:'closed',ok:1});compute()");
  assert.equal(ev('ppol()'), 'closed');
  assert.equal(v.end, s0 - ses(ev).length, 'the preview counted the sessions that ended');
  assert.ok(v.lost >= 1 && v.mo > 0, 'and the networks left without a free path, at a transit price');
  ev("ACT.peerPol({p:'open'})");
  assert.equal(ev('ppol()'), 'open', 'a looser policy needs no confirmation');
  assert.deepEqual(errors, []);
});

test('transit customers count toward the Tier 1 club in a Wholesale game only', () => {
  const missing = ev => ev("JSON.stringify(t1Club().missing)");
  for (const wh of [true, false]) {
    const { ev, errors } = load();
    setup(ev, wh);
    const nets = JSON.parse(ev("JSON.stringify(NETS.filter(n=>n.up&&n.up.length&&n.type==='eye').slice(0,8).map(n=>n.id))"));
    ev(`for(const id of ${JSON.stringify(nets)})S.biz.push({id:uid(),type:'tcust',net:id,name:NET[id].name,city:'fra',cities:['fra'],bw:10,rate:10,start:S.day,mood:80});R.sessions=12`);
    const lines = [ev("tr('exchanges.20_peering_sessions_n',{n:12})"), ev("tr('exchanges.20_sessions_and_customers_n',{n:20})")];
    const m = JSON.parse(missing(ev));
    assert.equal(lines.some(l => m.includes(l)), !wh, wh ? '12 sessions and 8 customers make 20' : '12 sessions are not 20');
    assert.equal(ev('R.sessions'), 12, 'the session count itself is untouched');
    assert.deepEqual(errors, []);
  }
});

test('no PNI with a transit customer', () => {
  const { ev, errors } = load();
  setup(ev, true);
  const net = ev("NETS.find(n=>n.pops.includes('fra')&&n.up&&n.up.length&&n.pol==='open'&&n.type==='eye').id");
  assert.equal(ev(`pniQuote('fra','${net}',1).why`), '', 'a PNI can be ordered before');
  ev(`S.biz.push({id:uid(),type:'tcust',net:'${net}',name:NET['${net}'].name,city:'fra',cities:['fra'],bw:10,rate:10,start:S.day,mood:80})`);
  assert.equal(ev(`pniQuote('fra','${net}',1).why`), ev(`tr('pni_orders.net_is_your_transit_customer',{net:esc(NET['${net}'].name)})`));
  assert.equal(ev(`txRefuses('${net}')`), true, 'and no exchange session either');
  assert.deepEqual(errors, []);
});
})();
