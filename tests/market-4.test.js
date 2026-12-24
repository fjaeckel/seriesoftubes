// Wholesale: a transit customer renews at its signed price,
// haggles a month before its term ends knowing its alternative, and leaves for a reason it names.

// ─── renewal and haggles ───────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// A Wholesale game in Frankfurt at customer level 2 with transit from two Tier 1s.
const game = t => {
  const h = load(); t.after(() => h.dom.window.close());
  h.ev(`beginGame('W','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip();closeModal();
    S.cash=1e9;S.lvl=2;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;S.pops.fra.rgen=3;
    ACT.buyTransit({city:'fra',net:'cog',tier:3});ACT.buyTransit({city:'fra',net:'lvl',tier:3});S.offers=[];compute()`);
  assert.equal(h.ev('txOn()'), true);
  return h;
};
const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
// A Frankfurt network of personality k that would sign today and sells nothing there itself, with loyalty (txLoyal()) ≤ lo.
const pick = (ev, k, lo = 1) => ev(`(()=>{const f=txFree();return NETS.find(n=>n.pops.includes('fra')&&!sellsAt(n,'fra')&&txCan(n,f)&&txPers(n.id).k==='${k}'&&txLoyal(n.id)<=${lo}).id;})()`);
// Signed at today's price, the way the player accepts a prospect; a full service mood.
const sign = (ev, id) => {
  ev(`S.offers.push({id:'tx_${id}',city:'fra',city2:null,name:NET['${id}'].name,type:'tcust',net:'${id}',bw:10,rate:txC(txQuote('fra',10,'${id}')),mk:mkt(),reqs:[],exp:S.day+40});
    ACT.accept({id:'tx_${id}'});txCust('${id}').mood=100;compute()`);
  return J(ev, `txCust('${id}')`);
};
const cust = (ev, id) => J(ev, `txCust('${id}')||null`);
// Move the end of its term to the first day from which its rolls (clR, a hash of the term) satisfy f.
const term = (ev, id, f) => ev(`(()=>{const b=txCust('${id}');delete b.hr;while(!(${f}))b.te++;return b.te;})()`);
// The general renewal keeps it and does not grow it: only the market decides.
const stays = "clR(b,'leave')>=0.6&&clR(b,'grow')>=0.3";
// The cheapest seller in Frankfurt cuts its price by p.
const rival = (ev, p) => ev(`(()=>{const s=txPx().q.fra[1];S.tx.war[s+'|fra']={n:2,d:S.day,p:${p}};txPx(true);return s;})()`);
const month = (ev, id) => ev(`(()=>{const b=txCust('${id}');for(let d=b.te-30;d<b.te;d++)clDay(d);})()`);
const end = (ev, id) => ev(`(()=>{const b=txCust('${id}');S.day=b.te;clDay(S.day);})()`);
const lost = (ev, why) => ev(`S.cl.mo.reduce((a,e)=>a+(e.lost['${why}']||0),0)`);

test('a quiet renewal after a deeper undercut keeps the signed price, also for a customer from a save without market state', t => {
  const { ev, errors } = game(t);
  const id = pick(ev, 'loyal'), b = sign(ev, id);
  const s = J(ev, 'packSave(S)');
  for (const k of ['m', 'war', 'ask', 'ovr', 'sl']) delete s.tx[k];
  ev(`S=migrate(JSON.parse(${lit(JSON.stringify(s))}));compute()`);
  assert.equal(cust(ev, id).rate, b.rate, 'it keeps its signed rate after loading');
  ev('ACT.txCut({i:2});compute()');
  term(ev, id, `${stays}&&clR(b,'hag')>=txPers(b.net).hag`);
  month(ev, id);
  assert.equal(cust(ev, id).hag, undefined, 'it does not ask');
  const te = cust(ev, id).te;
  end(ev, id);
  const now = cust(ev, id);
  assert.ok(now && now.te > te, 'it renews for a new term');
  assert.equal(now.rate, b.rate, 'at its signed price, not your lower one');
  assert.deepEqual(errors, []);
});

test('a renewal after a shallower undercut renews at your higher price, and the hike lowers its mood', t => {
  const { ev, errors } = game(t);
  ev('ACT.txCut({i:3})');
  const id = pick(ev, 'loyal'), b = sign(ev, id);
  ev('ACT.txCut({i:1});compute()');
  term(ev, id, stays);
  const md = ev(`txMd('${id}')`);
  end(ev, id);
  const now = cust(ev, id);
  assert.ok(now, 'a loyal network stays');
  assert.equal(now.rate, ev(`txC(txQuote('fra',10,'${id}'))`), 'at your price that day');
  assert.ok(now.rate > b.rate * 1.15, 'which is a hike');
  assert.equal(ev(`txMd('${id}')`), md + ev('TX_MOOD.hike'), 'its mood falls');
  assert.deepEqual(errors, []);
});

test('a price hunter facing a rival cut asks for its alternative; matching renews at the ask and warms it', t => {
  const { ev, errors } = game(t);
  const id = pick(ev, 'hunt'), b = sign(ev, id);
  rival(ev, ev('TX_WAR_MAX'));
  month(ev, id);
  const h = cust(ev, id).hag, alt = J(ev, `txAlt(txCust('${id}'))`);
  assert.ok(h, 'it asks');
  assert.equal(h.rate, ev(`txC(${alt.p})`), 'for its alternative');
  assert.ok(h.rate < b.rate, 'which is under its signed price');
  assert.ok(alt.s && ev('clDealsHtml()').includes(ev(`esc(NET['${alt.s}'].name)`)), 'Deals names the seller');
  const md = ev(`txMd('${id}')`), cid = cust(ev, id).id;
  ev(`ACT.renewMatch({id:'${cid}'})`);
  const now = cust(ev, id);
  assert.equal(now.rate, h.rate, 'matched: it renews at the asked price');
  assert.ok(now.te > b.te, 'for a new term');
  assert.equal(ev(`txMd('${id}')`), md + ev('TX_MOOD.match'), 'and its mood rises');
  assert.deepEqual(errors, []);
});

test('a price hunter facing your own deeper undercut asks for your price to new networks', t => {
  const { ev, errors } = game(t);
  const id = pick(ev, 'hunt'), b = sign(ev, id);
  ev('ACT.txCut({i:3});compute()');
  month(ev, id);
  const h = cust(ev, id).hag;
  assert.ok(h, 'it asks');
  assert.equal(h.rate, ev(`txC(txQuote('fra',10,'${id}'))`), 'for your quote to new networks');
  assert.ok(h.rate < b.rate);
  assert.deepEqual(errors, []);
});

test('a loyal customer haggles only one time in four, by the roll of its term', t => {
  const { ev, errors } = game(t);
  const id = pick(ev, 'loyal', 0.1);
  sign(ev, id);
  ev('ACT.txCut({i:3});compute()');
  assert.ok(ev(`(()=>{const b=txCust('${id}');return (txRenewPrice(b)-txC(txQuote('fra',10,b.net)))/txRenewPrice(b)>thrOut(b.net);})()`), 'your price beats its loyalty');
  term(ev, id, "clR(b,'hag')>=0.25");
  month(ev, id);
  assert.equal(cust(ev, id).hag, undefined, 'a roll over its habit: it does not ask');
  term(ev, id, "clR(b,'hag')<0.25");
  month(ev, id);
  assert.ok(cust(ev, id).hag, 'a roll under it: it asks');
  assert.deepEqual(errors, []);
});

test('service under its personality\'s floor: a quality-first customer leaves, a price hunter at the same mood stays', t => {
  const { ev, errors } = game(t);
  const q = pick(ev, 'qual'), h = pick(ev, 'hunt');
  sign(ev, q); sign(ev, h);
  for (const id of [q, h]) { ev(`txCust('${id}').mood=60`); term(ev, id, stays); end(ev, id); }
  assert.equal(cust(ev, q), null, 'quality first leaves');
  assert.equal(lost(ev, 'sad'), 1, 'and names the service');
  assert.ok(cust(ev, h), 'the price hunter renews');
  assert.deepEqual(errors, []);
});

test('a cheaper seller mid-term changes nothing until the term ends; then the customer leaves for it', t => {
  const { ev, errors } = game(t);
  const id = pick(ev, 'hunt'), b = sign(ev, id), rev = ev('R.rev.business');
  rival(ev, ev('TX_WAR_MAX'));
  ev(`(()=>{const b=txCust('${id}');for(let d=S.day;d<b.te-30;d+=7){S.day=d;clDay(d);}compute();})()`);
  assert.equal(cust(ev, id).rate, b.rate, 'it keeps paying its signed price');
  assert.equal(ev('R.rev.business'), rev, 'and so does the bill');
  term(ev, id, stays);
  end(ev, id);
  assert.equal(cust(ev, id), null, 'at the end of the term it leaves');
  assert.equal(lost(ev, 'cheap'), 1, 'for the cheaper seller');
  assert.equal(ev(`S.tx.no['${id}']`), undefined, 'no cool-down: its ledger decides when it comes back');
  assert.deepEqual(errors, []);
});

test('a hike gives a touchy customer a grudge: with its loyalty then under 0 it leaves for a seller no cheaper; fond of you it renews', t => {
  for (const [md, gone] of [[null, true], [100, false]]) {
    const { ev, errors } = game(t);
    ev('ACT.txCut({i:3})');
    const id = pick(ev, 'touchy', 0.15);
    sign(ev, id);
    if (md !== null) ev(`S.tx.m['${id}'].md=${md}`);
    ev('ACT.txCut({i:0});compute()');
    term(ev, id, stays);
    end(ev, id);
    assert.equal(ev(`txGrudge('${id}')&&txGrudge('${id}').gw`), 'hike', 'it holds a grudge for the hike');
    assert.equal(cust(ev, id) === null, gone, gone ? 'it does not renew' : 'it renews at your price');
    assert.equal(lost(ev, 'price'), gone ? 1 : 0, 'naming the grudge');
    assert.deepEqual(errors, []);
  }
});

test('a customer cancelling mid-term over outages counts as lost and sours; no cool-down: its mood keeps it away until your price wins it', t => {
  const { ev, errors } = game(t);
  // One whose saving at the street price a mood of −100 (thrIn + 0.25) outweighs.
  const id = ev("(()=>{const f=txFree();return NETS.find(n=>n.pops.includes('fra')&&!sellsAt(n,'fra')&&txCan(n,f)&&txLedger(n).g.tx<txLoyal(n.id)+txPers(n.id).loy+0.25).id;})()");
  sign(ev, id);
  const md = ev(`txMd('${id}')`);
  ev(`(()=>{window.__tr=S.transit;const b=txCust('${id}');b.mood=1;b.since=S.day-30;S.transit=[];compute();dayTick();})()`);
  assert.equal(cust(ev, id), null, 'it cancels');
  assert.equal(lost(ev, 'sad'), 1, 'and is tallied as lost over service');
  assert.ok(ev(`txMd('${id}')`) < md, 'its mood fell');
  ev('S.transit=__tr;S.offers=[];compute()');
  assert.equal(ev(`S.tx.no['${id}']`), undefined, 'no cool-down');
  // Soured further, your street price does not win it; at your deepest cut it is a prospect again.
  ev(`S.tx.cut=0;S.tx.m['${id}']={md:-100}`);
  assert.ok(ev(`txLedger(NET['${id}']).g.tx<thrIn('${id}')&&txCan(NET['${id}'],txFree())`), 'it could come, but the gain is under what it needs');
  assert.equal(ev(`txQual().some(x=>x.n.id==='${id}')`), false);
  ev(`S.tx.cut=TX_CUT.length-1;delete S.tx.m['${id}'];S.day+=30;txDecide(NET['${id}'],S.day)`);
  assert.equal(ev(`S.offers.filter(o=>o.type==='tcust'&&o.net==='${id}').length`), 1, 'a month on it can come back');
  assert.deepEqual(errors, []);
});
})();
