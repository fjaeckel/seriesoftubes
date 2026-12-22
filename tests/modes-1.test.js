// Modes, presets, rules, levels, badges and the calendar. (part 1 of 2)
// One block per area, each in a function of its own so their names never clash.

// ─── badges-variants ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Badge variants by ruleset preset (2.0): On-call earns the standard badge, Change Freeze a frosted one and BGP at
// 3 a.m. a fiery one; Sandbox and puzzles earn none. A harder preset upgrades a badge you already have.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// The preset is read from S.rules.preset until the ruleset feature lands with rulePreset().
const start = (ev, preset) => {
  ev("localStorage.removeItem('sot-badges');ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e8;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
  if (preset) ev(`S.rules={preset:'${preset}'}`);
  ev("S.ach={};S.achP={};compute()");
};
const earnHello = (ev) => ev("S.pni.push({id:'x',net:'nfx',city:'fra',tier:0});compute();checkBadges()");
const hof = (ev) => JSON.parse(ev("localStorage.getItem('sot-badges')||'{}'"));

test('Change Freeze earns frosted badges and BGP at 3 a.m. fiery ones, shown in the toast and the list', () => {
  for (const [p, name, cls] of [['freeze', /Freeze-dried/, 'v-freeze'], ['bgp', /Forged at 3 a\.m\./, 'v-bgp']]) {
    const { ev, dom, errors } = load();
    start(ev, p);
    ev("window.__t=[];const _t=toast;toast=(h,...a)=>{window.__t.push(h);return _t(h,...a);}");
    earnHello(ev);
    assert.equal(ev('S.achP.hello'), p);
    assert.match(ev("window.__t.join(' ')"), name, `${p}: the toast names the variant`);
    ev("UI.left='goals';UI.leftOpen=true;UI.sel=null;renderLeft();ACT.leftFold({k:'badges'})");
    const card = dom.window.document.querySelector(`#leftBody .bdg.on.${cls}`);
    assert.ok(card, `${p}: the badge list shows the variant`);
    assert.match(card.textContent, name);
    assert.equal(hof(ev).hello.v, p, 'remembered on this device');
    assert.deepEqual(errors, []);
  }
});

test('a harder preset upgrades a badge, an easier one never downgrades it', () => {
  const { ev, errors } = load();
  start(ev, 'freeze');
  earnHello(ev);
  const day = ev('S.ach.hello');
  ev("window.__t=[];const _t=toast;toast=(h,...a)=>{window.__t.push(h);return _t(h,...a);}");
  ev("S.rules.preset='oncall';checkBadges()");
  assert.equal(ev('S.achP.hello'), 'oncall', 'On-call beats Change Freeze');
  assert.match(ev("window.__t.join(' ')"), /Badge upgraded/);
  ev("S.day+=10;S.rules.preset='bgp';checkBadges()");
  assert.equal(ev('S.achP.hello'), 'bgp');
  assert.equal(ev('S.ach.hello'), day, 'the day it was first earned stays');
  ev("window.__t=[];S.rules.preset='freeze';checkBadges()");
  assert.equal(ev('S.achP.hello'), 'bgp', 'never downgraded');
  assert.equal(ev("window.__t.length"), 0, 'and no toast');
  const h = hof(ev).hello;
  assert.deepEqual(Object.keys(h.vs).sort(), ['bgp', 'freeze', 'oncall'], 'the collection holds every variant earned');
  assert.equal(h.v, 'bgp', 'the shelf shows the best one');
  assert.deepEqual(errors, []);
});

test('old saves and old halls of fame keep loading, as standard badges', () => {
  const { ev, errors } = load();
  start(ev);
  // a 1.x save: S.ach holds days, no S.achP; a 1.x hall of fame: {d, n} per badge
  ev("localStorage.setItem('sot-badges',JSON.stringify({hello:{d:'2025-01-02',n:'Old'},t1:{d:'2025-03-04',n:'Old'},junk:5}))");
  ev("const o=JSON.parse(JSON.stringify(S));o.ach={hello:12,t1:'400'};delete o.achP;S=migrate(o)");
  assert.equal(ev('S.achP.hello'), 'oncall');
  assert.equal(ev('S.ach.t1'), 400, 'days are numbers');
  assert.deepEqual(JSON.parse(ev("JSON.stringify(Object.keys(S.achP).sort())")), ['hello', 't1']);
  const h = JSON.parse(ev('JSON.stringify(hof())'));
  assert.equal(h.hello.v, 'oncall');
  assert.equal(h.hello.vs.oncall, '2025-01-02');
  assert.equal(h.junk, undefined, 'broken entries are dropped');
  // a hand-edited variant is not trusted
  ev("const o=JSON.parse(JSON.stringify(S));o.achP={hello:'lava',t1:'bgp'};S=migrate(o)");
  assert.equal(ev('S.achP.hello'), 'oncall');
  assert.equal(ev('S.achP.t1'), 'bgp');
  ev("localStorage.setItem('sot-badges','[1,2]')");
  assert.equal(ev('JSON.stringify(hof())'), '{}');
  ev("UI.left='goals';UI.leftOpen=true;renderLeft()");
  // new games start with an empty variant map
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip()");
  assert.equal(ev('JSON.stringify(S.achP)'), '{}');
  assert.deepEqual(errors, []);
});

test('a variant named after an Object prototype key is not a variant', () => {
  const { ev, errors } = load();
  start(ev);
  for (const k of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    ev(`const o=JSON.parse(JSON.stringify(S));o.ach={hello:3};o.achP={hello:${lit(k)}};S=migrate(o)`);
    assert.equal(ev('S.achP.hello'), 'oncall', k);
    assert.equal(ev(`bvar(${lit(k)}).k`), 'oncall', `bvar(${k})`);
    ev(`S.rules={preset:${lit(k)}}`);
    assert.equal(ev('badgeVar()'), 'oncall', `badgeVar() under preset ${k}`);
  }
  ev("S.rules={preset:'oncall'};S.achP.hello='constructor';shareCanvas()");
  assert.deepEqual(errors, []);
});

})();

// ─── bankrupt-warnings ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// A bankruptcy is never a mystery: a balloon loan is announced about two months, one month and a week before it takes
// its whole balance in one go (and says when that would sink you), the bankruptcy screen lists the day's bad news, and
// a young cloud's lost data costs at most a month of its revenue.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A balloon of amount over three months, taken today; days ticked one by one until it pops (or the game is lost).
function balloon(ev, amount, cash) {
  ev(`S.cash=${cash};S.nextFail=S.nextEvent=1e9;S.loans=[];S.loanOffers=[{id:'bl',bank:'balloon',amount:${amount},exp:S.day+20,covs:[],apr:0.12,term:3,pay:0,model:'balloon'}];ACT.takeLoan({id:'bl'});S.cash=${cash};S.log=[]`);
  const notes = [];
  for (let i = 0; i < 100 && ev("S.loans.some(l=>l.id==='bl')") && !ev('S.lost'); i++) {
    ev('dayTick();closeModal()');
    for (const e of JSON.parse(ev("JSON.stringify((S.log||[]).filter(e=>e.d===S.day&&/balloon/i.test(e.t)).map(e=>({d:e.d,k:e.k,t:e.t})))"))) notes.push(e);
  }
  return notes;
}

test('a balloon is announced two months, one month and a week ahead, with what it will take', () => {
  const { ev, errors } = load({ seed: 3 });
  ev("ACT.start({});S.rules=makeRules('freeze')");
  const start = ev('S.day');
  const notes = balloon(ev, 100000, 1e7);
  const warn = notes.filter(e => /is due in about/.test(e.t)), pop = notes.find(e => /popped/.test(e.t));
  assert.ok(pop, 'it popped');
  assert.deepEqual(warn.map(e => pop.d - e.d).map(x => (x >= 58 && x <= 62 ? 60 : x >= 28 && x <= 31 ? 30 : x)), [60, 30, 7], 'about 60, 30 and 7 days ahead');
  assert.ok(warn.every(e => e.k === '' && /About \$1\d\dk/.test(e.t)), 'with the amount, calm when it fits: ' + warn.map(e => e.t).join(' | '));
  assert.ok(start < warn[0].d);
  assert.deepEqual(errors, []);
});

test('a penalty on a balloon grows the balloon and never starts monthly payments (#531)', () => {
  const { ev, errors } = load({ seed: 3 });
  ev("ACT.start({});S.rules=makeRules('freeze');S.cash=1e7;S.nextFail=S.nextEvent=1e9;S.loans=[];S.loanOffers=[{id:'bl',bank:'balloon',amount:500000,exp:S.day+20,covs:['oddpops'],apr:0.12,term:24,pay:0,model:'balloon'}];ACT.takeLoan({id:'bl'})");
  ev("ACT.buildPop({city:'ams'})");
  assert.equal(ev('COVS.oddpops.ok()'), false, 'the condition is broken');
  const bal0 = ev("S.loans.find(l=>l.id==='bl').bal");
  for (let i = 0; i < 26; i++) ev('dayTick();closeModal()');
  const l = JSON.parse(ev("JSON.stringify(S.loans.find(l=>l.id==='bl'))"));
  assert.equal(l.breach >= 10, true, 'the penalty came');
  assert.ok(l.bal > bal0, 'the fee is added to what is owed');
  assert.equal(l.pay, 0, 'still nothing to pay each month');
  ev('compute()');
  assert.equal(ev('R.cost.loans'), 0, 'no loan payments in the costs');
  // A save from before the fix carries a monthly payment on its balloon: it loads without one.
  ev("const o=JSON.parse(JSON.stringify(S));o.loans.find(l=>l.id==='bl').pay=31337;S=migrate(o)");
  assert.equal(ev("S.loans.find(l=>l.id==='bl').pay"), 0);
  assert.deepEqual(errors, []);
});

test('a young cloud\'s lost data costs at most a month of its revenue', () => {
  const { ev, errors } = load({ seed: 3 });
  ev("ACT.start({});ACT.charter({k:'hyper'});S.cash=5e6;compute()");
  ev('R.revMo=40000');
  assert.equal(ev('hsLossFee(500)'), 40000, 'a month of revenue, not the $250k base');
  ev('R.revMo=5e6');
  assert.equal(ev('hsLossFee(500)'), ev('HS_LOSS_FEE+500*HS_LOSS_TB'), 'a big cloud pays the base and the TB price');
  assert.equal(ev('hsLossFee(1e6)'), ev('HS_LOSS_MAX'));
  ev('S.cash=100000');
  assert.equal(ev('hsLossFee(1e6)'), 150000, 'never more than leaves $50k in the red');
  assert.deepEqual(errors, []);
});
})();

// ─── call-the-bank ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// Calling a bank (#251). rating() comes from revenue and costs, so the tests pin it and the revenue to the case at hand:
// what is under test is what a rating gets you, not how a rating is earned.
function game(t, rt = 'AAA', rev = 5e6) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(`ACT.start({});closeModal();UI.speed=0;S.nextFail=S.nextEvent=1e9;S.loanOffers=[];S.loans=[];window.__rt=${lit(rt)};rating=()=>window.__rt;R.revMo=${rev};`);
  return h;
}
// Arrays from the page belong to another realm: JSON brings them over, so deepEqual compares what is in them.
const json = (ev, code) => JSON.parse(ev(`JSON.stringify(${code})`));
const offers = (ev) => json(ev, 'S.loanOffers');
const bank = (ev) => { ev('ACT.bank({})'); return ev("$('bankCard').textContent"); };
const buttons = (ev) => { ev('ACT.bank({})'); return json(ev, "[...document.querySelectorAll('#bankCard [data-act=\"callBank\"]')].map(b=>[JSON.parse(b.dataset.args).amount,b.disabled])"); };

test('each rating gets its own bank, rate, conditions and payment, and better credit is never worse', (t) => {
  const { ev, errors } = game(t);
  const seen = {};
  for (const rt of ['AA', 'AAA']) {
    ev(`window.__rt='${rt}';ACT.callBank({amount:1e6})`);
    const [o] = offers(ev);
    seen[rt] = o;
    assert.equal(o.amount, 1e6);
    assert.equal(o.term, 36);
    assert.equal(o.exp, ev('S.day') + 25);
    assert.equal(o.pay, ev(`Math.round(annuity(1e6,${o.apr},36))`));
    assert.ok(!o.share, 'no slice of revenue on a called loan');
    assert.equal(ev(`rIdx(window.__rt)>=rIdx(BANKS['${o.bank}'].min)`), true, 'the bank would lend at this rating');
    assert.equal(ev(`${lit(o.covs)}.every(c=>!!COVS[c])`), true, 'conditions the game knows');
  }
  assert.deepEqual([seen.AA.bank, seen.AAA.bank], ['gs', 'gs']);
  assert.deepEqual([seen.AA.apr, seen.AAA.apr], [0.075, 0.06]);
  assert.equal(ev('S.loanOffers[0].covs!==CALL_TERMS.AAA.covs'), true, 'an offer has its own list, not the table');
  // The usual conditions, and weird ones on top: one at AAA, two at AA.
  assert.deepEqual(seen.AAA.covs, ['golf', ...json(ev, 'callOdd(CALL_TERMS.AAA)')]);
  assert.deepEqual(seen.AA.covs, ['golf', 'continents2', ...json(ev, 'callOdd(CALL_TERMS.AA)')]);
  assert.equal(seen.AAA.covs.length, 2);
  assert.equal(new Set(seen.AA.covs).size, 4, 'two different weird ones');
  assert.deepEqual(errors, []);
});

test('the limit is months of revenue by rating, less debt; equity is not debt', (t) => {
  const { ev, errors } = game(t, 'AA', 3e5); // 6 x 300k = 1.8M
  assert.deepEqual(buttons(ev), [[1e5, false], [5e5, false], [1e6, false], [5e6, true], [1e7, true]]);
  assert.match(bank(ev), /up to \$1\.80M more/);
  ev('ACT.callBank({amount:5e6})');
  assert.equal(offers(ev).length, 0, 'over the limit is refused as well as greyed out');
  ev('window.__rt="AAA"');
  assert.equal(ev('callLimit(CALL_TERMS.AAA)'), 2.4e6);

  ev("window.__rt='AA';S.loans.push({id:'l1',bank:'db',bal:9e5,covs:[],amount:9e5,start:S.day,left:12,apr:.1,pay:1})");
  assert.deepEqual(buttons(ev), [[1e5, false], [5e5, false], [1e6, true], [5e6, true], [1e7, true]]);
  ev("S.loans.push({id:'l2',bank:'vult',bal:0,amount:7e6,share:.1,covs:[],start:S.day})");
  assert.equal(ev('callLimit(CALL_TERMS.AA)'), 9e5, 'an investor is not a creditor, whatever their bal says');
  ev("S.loans.find(l=>l.id==='l2').bal=7e6");
  assert.equal(ev('callLimit(CALL_TERMS.AA)'), 9e5);
  ev("S.loans[0].bal=9e9");
  assert.equal(ev('callLimit(CALL_TERMS.AA)'), 0, 'never below zero');
  assert.match(bank(ev), /up to \$0 more/);
  assert.deepEqual(errors, []);
});

test('only the amounts on the buttons can be asked for', (t) => {
  const { ev, errors } = game(t);
  for (const a of ['"1000000"', '-1e6', '0', '123456', '1e12', 'NaN', 'null', '{}', 'undefined']) {
    ev(`ACT.callBank({amount:${a}})`);
    assert.equal(offers(ev).length, 0, String(a));
  }
  assert.deepEqual(buttons(ev).map((b) => b[0]), [1e5, 5e5, 1e6, 5e6, 1e7]);
  assert.deepEqual(errors, []);
});

test('calling moves no money; taking the offer makes an ordinary loan', (t) => {
  const { ev, errors } = game(t);
  ev('S.cash=1000;ACT.callBank({amount:1e6})');
  assert.equal(ev('S.cash'), 1000);
  assert.equal(ev('S.loans.length'), 0);
  assert.equal(ev('$("hBank").hidden'), false, 'the badge counts it straight away, paused or not');
  assert.equal(ev('JSON.parse(slotRaw(UI.slot)).loanOffers.length'), 1, 'saved right away');
  assert.match(bank(ev), /Offers.*Goldman Sacks\$1\.00M/s, 'the offer is on its card');
  ev('ACT.takeLoan({id:S.loanOffers[0].id})');
  assert.equal(ev('S.cash'), 1000 + 1e6);
  assert.equal(offers(ev).length, 0);
  const l = ev('S.loans[0]');
  assert.equal(l.bal, 1e6);
  assert.equal(l.apr, 0.06);
  assert.equal(l.left, 36);
  assert.equal(l.share, 0);
  assert.equal(l.call, undefined);
  ev('S.cash=1e7;for(let m=0;m<40&&S.loans.length;m++){loanTick(S.day+=31);R.revMo=5e6;}');
  assert.ok(ev('S.loans.length===0||S.loans[0].left<36'), 'it pays down like any other');
  assert.deepEqual(errors, []);
});

test('calling rolls no dice: the game after it goes on exactly the same', (t) => {
  const run = (call) => {
    const { ev, dom, errors } = load();
    t.after(() => dom.window.close());
    ev(`ACT.start({});closeModal();UI.speed=0;rating=()=>'AAA';R.revMo=5e6;window.__n=0;const mr=Math.random;Math.random=function(){window.__n++;return mr();};`);
    if (call) ev('ACT.callBank({amount:1e5})');
    assert.deepEqual(errors, []);
    return [ev('window.__n'), ev('Math.random()')];
  };
  assert.deepEqual(run(true), run(false));
});

test('a save holding a called offer loads, and the offer can still be taken', (t) => {
  const { ev, errors } = game(t);
  ev('ACT.callBank({amount:5e5})');
  ev('window.__s2=migrate(JSON.parse(JSON.stringify(S)));S=__s2;compute();');
  assert.equal(offers(ev).length, 1);
  ev('ACT.bank({});ACT.takeLoan({id:S.loanOffers[0].id})');
  assert.equal(ev('S.loans[0].amount'), 5e5);
  // An offer from a save that names no bank we know is dropped by sanitize, called or not.
  ev("window.__s3=JSON.parse(JSON.stringify(S));__s3.loanOffers=[{id:'x',bank:'nope',call:1,amount:1,covs:[],exp:1e9}];S=migrate(__s3);compute();");
  assert.equal(offers(ev).length, 0);
  assert.deepEqual(errors, []);
});

})();

// ─── conference-quiet ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #101: once you have made Tier 1, conferences stop announcing themselves: no 30-day reminders, no report when one
// happens, no note from the sales engineer who booked it. What they do is unchanged, and the Deals panel still lists them.
// Nothing pops up, but the notices are kept in the NOC log like any other; de-peerings go the same way.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const setup = t1 => {
  const r = load();
  r.ev("ACT.start({});S.cash=1e9;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
  r.ev(t1 ? 'S.done.t1=1' : 'delete S.done.t1');
  // Record every notification the conference code raises (toasts land in the NOC log too, so this catches both).
  r.ev("window.__t=[];const __o=toast;toast=(h,...a)=>{__t.push(String(h));return __o(h,...a)}");
  return r;
};
// A non-capacity conference: the day 30 days before it, and the day itself.
const CF = "CONFS.find(c=>!c.cap)";
const run = (ev, reg) => ev(`(()=>{const cf=${CF},d=confDay(cf,0),k=confKey(cf,0);
  S.day=d-30;confTick(d-30);${reg ? "S.confReg[k]=true;" : ''}S.day=d;confTick(d);return JSON.stringify(window.__t)})()`);

test('#101 after Tier 1, conferences say nothing, but attending still works and the Deals panel still lists them', () => {
  const { ev, errors } = setup(true);
  const t = JSON.parse(run(ev, true));
  assert.deepEqual(t, [], 'no reminder and no report');
  assert.doesNotMatch(ev("document.getElementById('toasts').textContent"), /in 30 days|shook a lot of hands/, 'nothing pops up');
  assert.ok(ev("S.log.some(e=>/comes to .* in 30 days/.test(e.t))"), 'the reminder is in the NOC log');
  assert.ok(ev("S.log.some(e=>/You shook a lot of hands/.test(e.t))"), 'and so is the report');
  assert.ok(ev('!!(S.conf&&S.conf.until>S.day)'), 'the conference still gave its glow');
  assert.ok(ev(`(()=>{S.day=confDay(${CF},1)-20;return /Attend/.test(confSection())})()`), 'still listed in Deals');
  assert.deepEqual(errors, []);
});

test('after Tier 1, a de-peering and the peering spat are in the NOC log, not in a toast', () => {
  for (const t1 of [false, true]) {
    const { ev, errors } = setup(t1);
    const ix = ev('Object.keys(XIXM)[0]');
    ev(`S.nextFail=S.nextEvent=S.day+99;S.peers['ggl@${ix}']=true;window.snub=()=>({why:'Testing.'});dayTick()`);
    assert.equal(ev(`'ggl@${ix}' in S.peers`), false, 'the session ends either way');
    assert.equal(ev('S.stats.depeered'), 1, 'and still counts');
    assert.ok(ev("S.log.some(e=>/de-peered you/.test(e.t))"), 'in the NOC log either way');
    assert.equal(/de-peered you/.test(ev("document.getElementById('toasts').textContent")), !t1, t1 ? 'quiet' : 'a toast before Tier 1');
    // The spat is between Cogentle and Goggle: it only comes up for someone who buys transit from Cogentle, and it
    // is the last event on the list then, so the highest draw picks it.
    ev("document.getElementById('toasts').innerHTML='';ACT.buyTransit({city:'fra',net:'cog',tier:1});document.getElementById('toasts').innerHTML='';const __r=Math.random;Math.random=()=>0.999;try{fireEvent();}finally{Math.random=__r;}");
    assert.ok(ev("S.ev.depeer>S.day&&S.inc.some(i=>i.type==='depeer')"), 'the spat still happens, with its incident in the NOC');
    assert.ok(ev("S.log.some(e=>/Peering spat/.test(e.t)||/Peering spat/.test(e.h))"), 'in the NOC log either way');
    assert.equal(/Peering spat/.test(ev("document.getElementById('toasts').textContent")), !t1);
    assert.deepEqual(errors, []);
  }
});
})();

// ─── modes ─────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

test('sandbox: endless money, every unlock, nothing breaks, no badges', () => {
  const { ev, errors } = load();
  ev("ACT.modeSet({m:'sandbox'});ACT.start({})");
  assert.equal(ev("S.mode"), 'sandbox');
  assert.equal(ev("S.lvl"), ev("LEVELS.length"));
  assert.equal(ev("LEVELS.length"), 13);
  ev("S.cash=5;for(let i=0;i<120;i++)dayTick()");
  assert.ok(ev("S.cash") >= 1e8, 'money refills');
  assert.equal(ev("S.stats.incidents"), 0, 'no failures');
  assert.equal(ev("Object.keys(S.ach||{}).length"), 0, 'no badges in sandbox');
  assert.match(ev("document.getElementById('hAsn').textContent"), /Sandbox/);
  assert.deepEqual(errors, []);
});

test('scenarios: rules apply, goals complete, deadlines fail, seeds repeat', () => {
  const { ev, errors } = load();
  ev("ACT.scenarios()");
  assert.match(ev("document.getElementById('modalCard').textContent"), /Weekly challenge/);
  ev("ACT.startScn({id:'stg'})");
  assert.equal(ev("S.home"), 'stg');
  ev("ACT.buyTransit({city:'stg',net:'drz',tier:1})");
  assert.equal(ev("S.transit.length"), 0, 'no transit in the Spätzle-IX scenario');
  ev("ACT.startScn({id:'redsea',sure:1})");
  assert.equal(ev("cablesOk('mrs','sin').length"), 0, 'Red Sea routes are gone');
  assert.ok(ev("cablesFor('mrs','sin').length") > 0);
  ev("ACT.startScn({id:'carnaval',sure:1})");
  assert.ok(ev("S.biz.some(b=>b.type==='event'&&b.start===90)"), 'Carnaval is pre-booked');
  ev("S.day=99;S.scn.done=0;dayTick()");
  assert.ok(ev("!!S.scn.failed"), 'deadline passes');
  assert.match(ev("document.getElementById('modalCard').textContent"), /Time's up/);
  // weekly: same seed gives the same first random numbers
  ev("ACT.startWeekly({sure:1})");const a = ev("[Math.random(),Math.random()].join()");
  ev("ACT.startWeekly({sure:1})");const b = ev("[Math.random(),Math.random()].join()");
  assert.equal(a, b);
  ev("S.stats.peak=1234;S.day=364;dayTick()");
  assert.match(ev("document.getElementById('modalCard').textContent"), /score/i);
  assert.ok(ev("!!JSON.parse(localStorage.getItem('sot-scn')).weekly"));
  assert.deepEqual(errors, []);
});

test('completing a scenario records it and unlocks a badge', () => {
  const { ev, errors } = load();
  ev("localStorage.removeItem('sot-scn');ACT.startScn({id:'spat'});R.reach=1;R.served=200;scnTick(10)");
  assert.equal(ev("S.scn.done"), 10);
  assert.ok(ev("!!JSON.parse(localStorage.getItem('sot-scn')).spat"));
  ev("checkBadges()");
  assert.ok(ev("S.ach.scen1!==undefined"));
  assert.deepEqual(errors, []);
});

test('traceroute shows hops, the exit and the AS path', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;S.lvl=4;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
  ev("ACT.buildPop({city:'ams'});UI.via=null;openLinkModal('fra','ams');ACT.buildLink({tier:1});closeModal();ACT.buyTransit({city:'ams',net:'lvl',tier:1});ACT.buyIx({city:'fra',tier:1,signed:true});ACT.rs({city:'fra'});compute()");
  let r = JSON.parse(ev("JSON.stringify(traceroute('fra',{net:'nfx'}))"));
  assert.match(r.text, /traceroute to/);
  assert.match(r.text, /ams/, 'goes via Amsterdam to transit');
  assert.deepEqual(r.asPath.slice(0, 2), [ev('S.asn'), ev("NET.lvl.asn")]);
  r = JSON.parse(ev("JSON.stringify(traceroute('fra',{net:'akm'}))"));
  assert.match(r.why, /peering/i, 'open network over the IX route server');
  r = JSON.parse(ev("JSON.stringify(traceroute('ams',{city:'fra'}))"));
  assert.match(r.text, /fra/);
  ev("S.links[0].cut=S.day+3;compute()");
  r = JSON.parse(ev("JSON.stringify(traceroute('fra',{net:'nfx'}))"));
  assert.ok(/unreachable/.test(r.text) || /peering/i.test(r.why));
  ev("ACT.trace({city:'fra'})");
  assert.match(ev("document.getElementById('modalCard').textContent"), /Traceroute/);
  ev("ACT.share()");
  assert.deepEqual(errors, []);
});

test('conferences: register, attend, and selective peers get easier for a while', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;for(const g of GOALS)S.done[g.id]=0");
  ev("S.day=confDay(CONFS.find(c=>c.c==='fra'),0)-20;ACT.leftTab({t:'deals'})");
  assert.match(ev("document.body.textContent"), /DENOG/);
  const key = ev("upcomingConfs(30).find(c=>c.c==='fra').key");
  ev(`ACT.confGo({key:'${key}'})`);
  const need0 = ev("(()=>{R.demTo.nfx=0;return peerOk('nfx','ix','fra').why})()");
  ev("for(let i=0;i<21;i++)dayTick()");
  assert.ok(ev("S.conf&&S.conf.until>S.day"), 'conference glow is on');
  const need1 = ev("(()=>{R.demTo.nfx=0;return peerOk('nfx','ix','fra').why})()");
  assert.notEqual(need0, need1, 'threshold dropped');
  ev("checkGoals()");
  assert.ok(ev("S.ach.hallway!==undefined"));
  assert.deepEqual(errors, []);
});

test('the guided tutorial walks through the first steps and can be skipped', () => {
  const { ev, dom, errors } = load();
  dom.window.__TUBES_TUT__ = true;
  ev("localStorage.removeItem('sot-tut');ACT.start({})");
  assert.equal(ev("document.getElementById('coach').hidden"), false);
  assert.match(ev("document.getElementById('coach').textContent"), /Launch broadband/);
  ev("ACT.launchBB({city:S.home});renderAll()");
  assert.match(ev("document.getElementById('coach').textContent"), /Step 2/);
  ev("ACT.tutSkip()");
  assert.equal(ev("document.getElementById('coach').hidden"), true);
  assert.equal(ev("localStorage.getItem('sot-tut')"), '1');
  assert.deepEqual(errors, []);
});

test('animations can be switched off, on or follow the system, and the choice sticks', () => {
  const { ev, errors } = load();
  ev("ACT.start({});ACT.menu()");
  assert.match(ev("document.getElementById('modalCard').textContent"), /Settings/);
  ev("ACT.settings()");
  assert.match(ev("document.getElementById('modalCard').textContent"), /Animations/);
  ev("ACT.animSet({v:'off'})");
  assert.equal(ev("document.documentElement.classList.contains('no-anim')"), true);
  assert.equal(ev("animOn()"), false);
  ev("floater(0,0,'x','#000')");
  assert.equal(ev("FLOATS.length"), 0, 'no floating text when off');
  assert.equal(ev("localStorage.getItem('sot-anim')"), 'off');
  ev("ACT.animSet({v:'on'})");
  assert.equal(ev("document.documentElement.classList.contains('anim-force')"), true);
  assert.equal(ev("animOn()"), true);
  ev("ACT.soundSet({v:'off'})");
  assert.equal(ev("UI.muted"), true);
  assert.deepEqual(errors, []);
});

test('the map draws at every zoom, with and without animations, without throwing', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;S.lvl=4;ACT.launchBB({city:'fra'});for(const c of ['ams','lon','nyc'])ACT.buildPop({city:c});UI.via=null;openLinkModal('fra','ams');ACT.buildLink({tier:1});closeModal();compute()");
  for (const z of [0.35, 0.8, 1.4, 3, 6]) ev(`cam.z=${z};draw(performance.now());draw(0)`);
  ev("ACT.animSet({v:'off'});frame(performance.now()+16)");
  assert.ok(ev("ctx&&ctx.calls.n") > 100, 'the canvas was actually drawn on');
  assert.deepEqual(errors, []);
});

test('RouteScript: parses safely, reports errors helpfully, and changes routing', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;S.lvl=4;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
  ev("ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyTransit({city:'fra',net:'lvl',tier:1});ACT.coreUp();ACT.coreUp();ACT.buyTE();compute()");
  let p = JSON.parse(ev("JSON.stringify(teParse('spill at 80%\\ncap transit cogentle at 3 gbps\\nprefer ix for goggle\\nnonsense here\\navoid transit for gogle'))"));
  assert.equal(p.errors.length, 2, 'the nonsense line and the typo fail');
  assert.match(p.errors[1], /Did you mean Goggle/, 'typos get a suggestion');
  p = JSON.parse(ev("JSON.stringify(teParse('avoid transit for zzzzqqq').errors)"));
  assert.match(p[0], /unknown network/);
  assert.match(ev("teParse('drain pariss').errors[0]"), /Did you mean Paris/);
  // A short name several cities share means the one where you have a POP (Mexico City, Medan and Medellín).
  assert.match(ev("teParse('drain med').errors[0]"), /unknown city/);
  assert.deepEqual(JSON.parse(ev("(()=>{S.pops.mde=S.pops.fra;const d=[...teParse('drain med').drain];delete S.pops.mde;return JSON.stringify(d)})()")), ['mde']);
  // Deployed, a name keeps its city whatever POPs come and go, and a script from before Charlotte was on the map still means Charlottetown.
  assert.deepEqual(JSON.parse(ev("(()=>{const te=S.te;S.te={on:true};const o=[],r=()=>o.push([...teRules().drain]);S.pops.mea=S.pops.fra;teSet('drain med');r();S.pops.mde=S.pops.fra;r();delete S.pops.mea;r();teSet('drain med\\nspill at 80%');r();delete S.pops.mde;S.te=te;return JSON.stringify(o)})()")), [['mea'], ['mea'], ['mea'], ['mea']]);
  assert.deepEqual(JSON.parse(ev("(()=>{const s=JSON.parse(JSON.stringify(S));s.te={on:true,script:'drain charlotte\\navoid link med-paris'};sanitize(s);const a=s.te.at;s.te.at={med:'mea',x:'nowhere'};sanitize(s);return JSON.stringify([a,s.te.at])})()")), [{ charlotte: 'yyg', med: 'mde', paris: 'par' }, { med: 'mea' }]);
  assert.equal(ev("teParse('alert(1)').n"), 0, 'nothing is ever evaluated');
  const cog = "R.useT[S.transit.find(t=>t.net==='cog').id]||0";
  const before = ev(cog);
  ev("ACT.teEdit();document.getElementById('teSrc').value='cap transit cogentle at 3 gbps';ACT.teDeploy()");
  assert.ok(ev(cog) <= 3.0001 && before > 3, `Cogentle capped (${before} -> ${ev(cog)})`);
  assert.ok(ev("R.useT[S.transit.find(t=>t.net==='lvl').id]") > 0, 'overflow went to the other upstream');
  // a fat-fingered deploy earns its badge
  ev("ACT.teEdit();document.getElementById('teSrc').value='drain frankfurt\\ncap transit level tree at 0 gbps\\ncap transit cogentle at 0 gbps';ACT.teDeploy();checkGoals()");
  assert.ok(ev("S.ach.fat!==undefined"));
  // errors block a deploy
  ev("ACT.teEdit();document.getElementById('teSrc').value='spill at 5%';ACT.teDeploy()");
  assert.match(ev("document.getElementById('modalCard').textContent"), /commit failed/);
  ev("ACT.teClear()");
  assert.equal(ev("S.te.script"), '');
  assert.deepEqual(errors, []);
});

test('RouteScript BGP: local-pref and prepending move transit, protected customers go first, the optimizer drafts a script', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;S.lvl=4;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'})");
  ev("ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyTransit({city:'fra',net:'lvl',tier:1});ACT.coreUp();ACT.coreUp();ACT.buyTE();for(let i=0;i<30;i++)dayTick();compute()");
  const use = n => ev(`R.useT[S.transit.find(t=>t.net==='${n}').id]||0`);
  const p = JSON.parse(ev("JSON.stringify(teParse('prefer transit level tree\\navoid transit cogentle\\nprepend transit cogentle 2\\nprotect customers\\nprepend transit cogentle 9'))"));
  assert.equal(p.n, 4);
  assert.match(p.errors[0], /prepend 1 to 3/);
  assert.equal(p.up.lvl, 'prefer');
  assert.equal(p.prep.cog, 2);
  ev("S.te.script='prefer transit level tree';compute()");
  assert.ok(use('cog') < 1e-6 && use('lvl') > 0, 'local-pref sends everything to the preferred upstream');
  const tot = use('lvl');
  ev("S.te.script='prepend transit level tree 2';compute()");
  assert.ok(use('lvl') < tot * 0.5 && use('cog') > 0, 'prepending moves traffic off, but not all of it');
  assert.ok(Math.abs(use('lvl') + use('cog') - tot) < 0.5, 'nothing is lost');
  // Congest the city, then protect business customers: they keep their service, home users take the hit.
  ev("S.biz.push({id:uid(),city:'fra',city2:null,reqs:[],name:'Test DIA',type:'dia',bw:5,rate:600,mood:100,since:0});S.pops.fra.bb.d*=40;S.te.script='';compute()");
  const plain = ev("bizSf(S.biz[S.biz.length-1])");
  assert.ok(plain < 0.95, `the city is congested (${plain})`);
  ev("S.te.script='protect customers';compute()");
  assert.ok(ev("bizSf(S.biz[S.biz.length-1])") >= 0.95, 'protected customer stays happy (95%+ served)');
  assert.ok(ev("sfOf(R,'fra')") <= plain + 0.01, 'the city as a whole is not better off');
  const draft = ev('teOptimize()');
  assert.match(draft, /spill at 85%/);
  assert.match(draft, /protect customers/);
  assert.match(draft, /prefer transit cogentle/);
  assert.match(draft, /peers at DE-KICKS/);
  assert.equal(ev('teParse(teOptimize()).errors.length'), 0, 'the draft is a valid script');
  // With room to spare, protecting customers would only cost a second routing pass, so it is not suggested.
  ev("S.pops.fra.bb.d=5;S.te.script='';compute()");
  assert.ok(ev("sfOf(R,'fra')") >= 0.95);
  assert.doesNotMatch(ev('teOptimize()'), /protect customers/);
  ev("S.te.script='';ACT.teEdit();ACT.teOpt()");
  assert.match(ev("document.getElementById('teSrc').value"), /Suggested by the optimizer/);
  assert.deepEqual(errors, []);
});

test('#27 new networks get a random name, and "Another one" never repeats it', () => {
  const { ev, errors } = load();
  assert.ok(ev("NETWORK_NAMES.every(n=>n.length<=24)&&new Set(NETWORK_NAMES).size===NETWORK_NAMES.length"));
  const first = ev("document.getElementById('nmIn').value");
  assert.ok(ev(`NETWORK_NAMES.includes(${lit(first)})`));
  let prev = first;
  for (let i = 0; i < 40; i++) {
    ev("ACT.randomName()");
    const now = ev("document.getElementById('nmIn').value");
    assert.notEqual(now, prev);
    prev = now;
  }
  ev("document.getElementById('nmIn').value='My Own Net';ACT.start({})");
  assert.equal(ev("S.name"), 'My Own Net');
  assert.deepEqual(errors, []);
});

test('iPhone home-screen app fills the screen when iOS reports a short viewport', () => {
  const { ev, dom, errors } = load();
  const w = dom.window;
  const set = (o, k, v) => Object.defineProperty(o, k, { value: v, configurable: true });
  set(w.navigator, 'userAgent', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148');
  set(w.navigator, 'standalone', true);
  set(w, 'screen', { width: 390, height: 844 });
  set(w, 'innerWidth', 390); set(w, 'innerHeight', 797);   // one status bar short
  ev('resize()');
  assert.equal(ev("document.documentElement.classList.contains('iosfix')"), true);
  assert.equal(ev("document.documentElement.style.getPropertyValue('--app-h')"), '844px');
  assert.equal(ev('CH'), 844, 'the map is drawn to the real bottom');
  // landscape: the short side of the screen
  set(w, 'innerWidth', 844); set(w, 'innerHeight', 370);
  ev('resize()');
  assert.equal(ev('CH'), 390);
  // once fixed, iOS reports a full viewport: the fix must stay on, or the strip comes back
  set(w, 'innerWidth', 390); set(w, 'innerHeight', 844);
  ev('resize()');
  assert.equal(ev("document.documentElement.classList.contains('iosfix')"), true);
  assert.equal(ev('CH'), 844);
  // Safari in a tab leaves the page alone
  set(w.navigator, 'standalone', false); set(w, 'innerHeight', 700);
  ev('resize()');
  assert.equal(ev("document.documentElement.classList.contains('iosfix')"), false);
  assert.equal(ev('CH'), 700);
  assert.deepEqual(errors, []);
});

test('phones in the browser get the install pitch before a new game, then can still play', () => {
  const { ev, dom, errors } = load();
  const w = dom.window;
  const set = (o, k, v) => Object.defineProperty(o, k, { value: v, configurable: true });
  set(w.navigator, 'userAgent', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1');
  set(w, 'innerWidth', 390); set(w, 'innerHeight', 760);
  ev('showTitle()');
  assert.match(ev("document.getElementById('modal').textContent"), /Get the free app/, 'title screen card: on iPhone, the App Store app');
  ev('ACT.start({})');
  const modal = () => ev("document.getElementById('modal').textContent");
  assert.equal(ev('!!S&&UI.started'), false, 'the game waits for the pitch');
  assert.match(modal(), /Get the free app/);
  assert.match(modal(), /does not carry over/, 'iPhone players learn to install first');
  assert.match(modal(), /Add to Home Screen/);
  ev('ACT.pitchSkip()');
  assert.equal(ev('UI.started&&!!S.pops[S.home]'), true, 'playing in the browser still works');
  // only once per session
  ev('ACT.newgame();ACT.start({})');
  assert.equal(ev('UI.started'), true);
  // Other phones have no App Store app: they still get the home-screen install card.
  set(w.navigator, 'userAgent', 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36');
  ev('closeModal();showTitle()');
  assert.match(ev("document.getElementById('modal').textContent"), /Best played as an app/, 'Android: the install card');
  assert.deepEqual(errors, []);
});

test('#34 scenario goal, progress and customer level are always in view', () => {
  const { ev, dom, errors } = load();
  ev("ACT.startScn({id:'darien',sure:1})");
  ev("UI.left='goals';UI.leftOpen=true;UI.sel=null;renderAll()");
  const left = () => dom.window.document.getElementById('leftBody').textContent;
  assert.match(left(), /Mind the Gap/);
  assert.match(left(), /Bogotá on your network/);
  assert.match(left(), /days left/);
  assert.match(left(), /Customer level 1 of 13/);
  assert.equal(ev("$('hScn').hidden"), false, 'scenario chip in the top bar');
  const f0 = ev('scnProg().f');
  // Bogotá's cables land in Cartagena: across the sea, then overland.
  ev("S.cash=1e8;UI.via='pccs';openLinkModal('pan','ctg');ACT.buildLink({tier:1});closeModal();UI.via=null;openLinkModal('ctg','bog');ACT.buildLink({tier:1});closeModal();compute();renderAll()");
  assert.ok(ev('scnProg().f') > f0, 'progress moves when a goal step is reached');
  assert.match(ev("$('hScnVal').textContent"), /%/);
  assert.match(ev("$('hTier').textContent"), /Lv 1/);
  // every scenario has measurable progress
  for (const id of JSON.parse(ev("JSON.stringify(SCN.filter(s=>s.ok).map(s=>s.id))"))) {
    ev(`ACT.startScn({id:'${id}',sure:1})`);
    const P = JSON.parse(ev('JSON.stringify(scnProg())'));
    assert.ok(P && P.items.length > 0, `${id} shows progress`);
  }
  ev('ACT.startWeekly({sure:1})');
  assert.match(ev('scnCard()'), /score/);
  assert.deepEqual(errors, []);
});

test('Flood Season: attacks keep coming, grow, and only count when service held', () => {
  const { ev, errors } = load();
  ev("ACT.startScn({id:'flood',sure:1})");
  assert.equal(ev("S.scn.id"), 'flood');
  assert.ok(ev('S.lvl') >= 4, 'starts with bigger gear unlocked: a 10T scrubbing center');
  // a few weeks in: several attacks start on their own schedule
  let n = 0;
  for (let i = 0; i < 40; i++) { ev('dayTick()'); if (ev('ddosAll().some(a=>a.start===S.day)')) n++; }
  assert.ok(n >= 4, `attacks keep coming (${n} in 40 days)`);
  assert.ok(ev('(S.stats.ddosOk||0)+(S.stats.ddosLost||0)') >= 3, 'finished attacks are scored');
  // Scoring: held only if the target got 97% and nobody else lost 1%; a flood you blackhole is sacrificed, not held.
  ev("S.stats.ddosOk=0;S.stats.ddosOkBig=0;S.stats.ddosLost=0;S.stats.ddosSac=0;ddosDone({city:'ams',gbps:1500,worst:0.99});ddosDone({city:'ams',gbps:20,worst:0.5});ddosDone({city:'ams',gbps:30,worst:1,colMax:0.05});ddosDone({city:'ams',gbps:40,worst:0,sac:1})");
  assert.equal(ev('S.stats.ddosOk'), 1);
  assert.equal(ev('S.stats.ddosOkBig'), 1, 'a terabit flood held counts as terabit');
  assert.equal(ev('S.stats.ddosLost'), 2, 'the target down, or everyone else hurt');
  assert.equal(ev('S.stats.ddosSac'), 1);
  const P = JSON.parse(ev('JSON.stringify(scnProg())'));
  assert.match(P.items.map((x) => x.l).join(' '), /Floods held.*Terabit floods held/);
  ev('S.stats.ddosOk=20;S.stats.ddosOkBig=5;scnTick(S.day)');
  assert.ok(ev('!!S.scn.done'), 'the goal completes');
  assert.deepEqual(errors, []);
});

test('#114 Only Spätzle-IX can be won by peering alone', () => {
  const { ev, errors } = load();
  ev("ACT.startScn({id:'stg',sure:1})");
  assert.equal(ev("scnRule('local')&&scnRule('noTransit')"), true);
  assert.match(ev("SCN.find(x=>x.id==='stg').goal"), /50%.*300 Gbps/);
  assert.deepEqual(JSON.parse(ev("JSON.stringify(scnProg().items.map(x=>x.max))")), [0.5, 300]);
  // a game saved before the fix picks the rule up on load
  ev("const o=JSON.parse(JSON.stringify(S));delete o.scn.rules.local;migrate(o);window.__mig=o.scn.rules.local");
  assert.equal(ev('window.__mig'), true);
  // the rule stays inside this scenario
  ev("ACT.start({})");
  assert.equal(ev("scnRule('local')"), false);
  assert.deepEqual(errors, []);
});


test('Flood Season keeps attacking and escalating after both success and timeout', () => {
  for (const outcome of ['done', 'failed']) {
    const { ev, errors, dom } = load();
    ev("ACT.startScn({id:'flood',sure:1});S.cash=1e9;S.nextFail=1e9;S.nextEvent=1e9");
    if (outcome === 'done') ev('S.stats.ddosOk=20;S.stats.ddosOkBig=5;S.day=100');
    else ev('S.day=365');
    ev('scnTick(S.day)');
    assert.ok(ev(`!!S.scn.${outcome}`));
    assert.ok([...dom.window.document.querySelectorAll('#modal [data-act="closeModal"]')].some(b=>b.textContent==='Keep playing'));
    ev('ACT.closeModal();S.scn.nextDdos=S.day+1;dayTick()');
    assert.equal(ev('S.ev.ddos.start'), ev('S.day'), 'Keep playing still spawns attacks');
    const before = ev('S.day');
    ev('S.scn.nextDdos=S.day+1;S.day+=8;dayTick()');
    assert.ok(ev('ddosAll().at(-1).start') > before, 'subsequent attacks keep coming');
    // Escalating frequency belongs to spicy chaos; calmer games keep the old 3 to 7 days.
    ev("S.rules.chaos='spicy'");
    const gaps = JSON.parse(ev('const old=Math.random;Math.random=()=>0.5;S.day=0;const early=floodGap();S.day=1000;const late=floodGap();Math.random=old;JSON.stringify([early,late])'));
    assert.ok(gaps[1] < gaps[0], 'frequency keeps increasing with scenario age');
    const sizes = JSON.parse(ev('const old=Math.random;Math.random=()=>0.2;S.day=0;ddosAttack();const early=ddosAll().at(-1).gbps;S.day=1000;ddosAttack();const late=ddosAll().at(-1).gbps;Math.random=old;JSON.stringify([early,late])'));
    assert.ok(sizes[1] > sizes[0], 'intensity keeps increasing with scenario age');
    assert.deepEqual(errors, []);
    dom.window.close();
  }
});
})();

// ─── new-game-speed ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('#186 a new network starts at half speed, even after a game at 8×', () => {
  const { ev, dom, errors } = load();
  ev("ACT.start({});ACT.speed({v:8})");
  assert.equal(ev('UI.speed'), 8);
  ev("ACT.newgame();ACT.start({})");
  assert.equal(ev('UI.speed'), 0.5, 'normal game');
  assert.ok(dom.window.document.getElementById('sp0.5').classList.contains('on'), 'the HUD shows ½×');
  ev("ACT.speed({v:0});ACT.newgame();UI.mode='sandbox';ACT.start({})");
  assert.equal(ev('UI.speed'), 0.5, 'sandbox, and a paused game does not stay paused');
  ev("ACT.speed({v:4});ACT.startScn({id:SCN[0].id,sure:1})");
  assert.equal(ev('UI.speed'), 0.5, 'scenario');
  ev("ACT.speed({v:2});ACT.startWeekly({sure:1})");
  assert.equal(ev('UI.speed'), 0.5, 'weekly challenge');
  assert.deepEqual(errors, []);
});

test('#186 a saved game still continues at the speed it was saved at', () => {
  const a = load();
  a.ev("ACT.start({});ACT.speed({v:4});save(true)");
  const b = load({ storage: { 'sot-save-v1': a.ev("slotRaw(UI.slot)") } });
  assert.equal(b.ev('UI.speed'), 4);
  assert.deepEqual(a.errors, []);
  assert.deepEqual(b.errors, []);
});
})();

// ─── outcast-mode ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = ev => ev("beginGame('Outcast','fra',{mode:'normal',preset:'oncall',rules:{mods:['outcast']}});if(UI.pendGame)ACT.pitchSkip()");

test('Outcast blocks built-in IX ports and additions without blocking own IXes or PNIs', () => {
  const { ev, errors } = load();
  start(ev);
  assert.equal(ev("peerOk('cog','ix','fra').why"), ev("tr('sold_out.outcast_blocks_public_ix_peering')"), 'public IX refusals use their own short reason');
  ev("S.cash=1e12;ACT.buyIx({city:'fra',tier:1,signed:true})");
  assert.equal(ev('S.ixp.fra'), undefined, 'even a signed purchase cannot add a public IX port');
  ev("S.ixp.fra=0;S.ixn={fra:1};ACT.lagIx({city:'fra',d:1})");
  assert.equal(ev('S.ixn.fra'), 1, 'a direct action cannot add a public IX LAG member');
  assert.doesNotMatch(ev("ixBlock('fra',false)"), /data-act="buyIx"/, 'the POP panel hides public port purchases');
  assert.doesNotMatch(ev("connUp({k:'ix',id:'fra'})"), /data-act="buyIx"|data-act="lagIx"[^>]+d&amp;quot;?:1/, 'the connections dashboard hides upgrades and LAG additions');
  assert.equal(ev("opsTplQuote('ams').ix"), null, 'the POP template does not include a public IX port');

  const city = ev("CITIES.find(c=>!c.ix&&!c.cn&&!c.off).id");
  ev(`S.lvl=LEVELS.length;ACT.buildPop({city:'${city}'});ACT.foundIx({city:'${city}'})`);
  assert.equal(ev(`!!S.myIx['${city}']`), true, 'founding your own exchange remains available');
  assert.notEqual(ev(`peerOk('cog','ix','${city}').why`), ev("tr('sold_out.outcast_blocks_public_ix_peering')"), 'peering at your own IX is not refused');
  ev("window.__pni=NETS.filter(n=>!n.fed&&n.pol==='open'&&n.pops.includes('fra')).map(n=>pniQuote('fra',n.id,1)).find(q=>q&&!q.why);if(window.__pni)ACT.pni({city:'fra',net:window.__pni.net,tier:1})");
  assert.ok(ev('window.__pni'), 'a valid PNI quote remains available');
  assert.equal(ev("S.pni.some(p=>p.net===window.__pni.net&&p.city==='fra')"), true);
  assert.deepEqual(errors, []);
});

test('Outcast is never offered a loan that asks for public IX peering (#574)', () => {
  const { ev, errors } = load();
  const covs = () => JSON.parse(ev("rating=()=>'AAA';const seen=new Set();for(let i=0;i<300;i++){S.loanOffers=[];spawnLoanOffer(false);for(const o of S.loanOffers)o.covs.forEach(c=>seen.add(c));}JSON.stringify([...seen])"));
  ev('ACT.start({})');
  assert.ok(covs().includes('spaetzle'), 'a normal game does get the Spätzle-IX condition');
  start(ev);
  assert.ok(!covs().includes('spaetzle'), 'Outcast cannot buy a public IX port, so no lender asks for one');
  assert.deepEqual(errors, []);
});

test('additional modifiers survive Normal saves and are cleared from Sandbox and scenarios', () => {
  const { ev, errors } = load();
  start(ev);
  ev('S=migrate(JSON.parse(JSON.stringify(S)))');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.rules.mods)')), ['outcast']);
  assert.equal(ev("modeOn('outcast')"), true);
  ev("S.mode='sandbox';S.rules.mods=['outcast'];sanitize(S)");
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.rules.mods)')), []);
  assert.equal(ev("modeOn('outcast')"), false);
  ev("beginGame('Scenario','stg',{scn:SCN.find(x=>x.id==='stg')});S.rules.mods=['outcast'];sanitize(S)");
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.rules.mods)')), []);
  assert.equal(ev("modeOn('outcast')"), false);
  assert.deepEqual(errors, []);
});

test('Outcast and Multimode cannot be selected or joined together', () => {
  const { ev, dom, errors } = load();
  ev("FU.can=true;UI.mode='normal';UI.mods=[];UI.fs={on:false,url:null,typed:'',inv:null,note:null};showTitle();ACT.titleStep({s:'co'});ACT.titleStep({s:'lvl'});ACT.titleLv({l:'normal'});ACT.titleLv({l:'custom'})");
  const doc=dom.window.document;
  assert.ok(doc.querySelector('#fsTog'), 'Multimode is available before a challenge option is selected');
  doc.querySelector('[data-mode-id=outcast]').click();
  assert.equal(doc.querySelector('#fsTog'), null, 'selecting Outcast hides the Multimode switch');
  ev("UI.fs.on=true;UI.fs.url='wss://s1.seriesoftub.es/fed'");
  assert.equal(ev('fsChoice()'), undefined, 'a remembered server choice is ignored in challenge mode');
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip()");
  assert.equal(ev('S.fed'), null, 'a challenge-mode game starts without Multimode');
  assert.equal(ev('fedEligible(S)'), false);
  assert.deepEqual(errors, []);
});
})();

// ─── perseverance-mode ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods) => ev(`beginGame('Perseverance','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9`);
const cut = ev => ev("addInc({type:'cut',ref:'x',until:S.day+5,msg:'Snip',cost:5000,fix:'Rush it'});const i=S.inc[S.inc.length-1];i.id");

test('Perseverance: outages carry no rush repair, and the intern has no repair order', () => {
  const { ev, errors } = load();
  start(ev, ['perseverance']);
  const id = cut(ev);
  assert.equal(ev(`S.inc.find(i=>i.id===${JSON.stringify(id)}).cost`), 0, 'no price on the repair');
  const cash = ev('S.cash');
  ev(`S.inc.find(i=>i.id===${JSON.stringify(id)}).cost=5000;ACT.fixInc({id:${JSON.stringify(id)}})`);
  assert.equal(ev('S.cash'), cash, 'a direct fixInc is refused');
  assert.equal(ev("opsCtl('repair')"), false);
  assert.equal(ev("opsUse('repair')"), false, 'the order neither shows nor runs');

  start(ev, []);
  const id2 = cut(ev);
  assert.equal(ev(`S.inc.find(i=>i.id===${JSON.stringify(id2)}).cost`), 5000, 'other games keep the rush repair');
  assert.equal(ev("opsUse('repair')"), true);
  assert.deepEqual(errors, []);
});

})();

// ─── outcast-advice ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// What a Frankfurt start offers about public exchanges (#555). With Outcast none of it could be followed.
function offers(mods) {
  const { ev, dom, errors } = load();
  ev(`beginGame('Advice','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e12;S.lvl=LEVELS.length;S.ops.tpl.ix=true;compute()`);
  const own = ev("CITIES.find(c=>!c.ix&&!c.cn&&!c.off&&!c.ru).id");
  ev(`ACT.buildPop({city:'${own}'});ACT.foundIx({city:'${own}'});ACT.foundIx({city:'fra'});compute()`);
  const net = ev("ixMembers('fra').find(id=>NET[id].pol==='open'&&!NET[id].fed&&!NET[id].tail)");
  const far = ev("CITIES.find(c=>c.ix&&!S.pops[c.id]&&FABS.some(f=>f.cities.includes(c.id)&&f.cities.includes('fra'))).id");
  const fab = ev(`FABS.find(f=>f.cities.includes('${far}')&&f.cities.includes('fra')).id`);
  const remoteBlock = /data-act="openVxc"/.test(ev(`cityPanel('${far}')`));
  ev(`window.__t=[];const t0=toast;toast=(h,...a)=>{__t.push(h);return t0(h,...a);};ACT.buyNni({city:'fra',prov:'${fab}',tier:0});ACT.buyVxc({a:'fra',b:'${far}',prov:'${fab}',t:0})`);
  ev("ACT.opsHire({id:'annie'});closeModal();opsModal()");
  const tpl = [...dom.window.document.querySelectorAll('#modalCard [data-act="opsTpl"]')].map(b => JSON.parse(b.dataset.args).k);
  const r = {
    ownIx: ev(`!!S.myIx['${own}']`),
    foundInPublicCity: ev('!!S.myIx.fra'),
    circuit: ev("S.links.some(l=>l.kind==='vxc')"),
    tplShown: tpl.length > 0,
    rivalIx: ev("!!S.myIx['fra~you']"),
    lagTip: ev(`(R.useIx['${own}']=ixCap('${own}'),hotPorts().some(h=>h.k==='ix'&&h.tip===tr('hot_ports_and_rank.upgrade_the_ix_port_or_add')))`),
    routeServerHint: ev(`offTransitHint('${net}','fra')===tr('link_panels.open_peer_join_the_route_server',{ix:ixName('fra')})`),
    publicIxCounted: ev("peerIx('fra').tot>0"),
    joinAllRs: /data-act="utilityRouteServers"/.test(ev('pmBulkHtml([])')),
    tplIx: tpl.includes('ix'),
    remoteBlock,
    remoteIx: ev(`cityPanel('${far}').includes(tr('city_panel.remote_peering_at_the_ix'))`),
    ixPortToast: ev("__t.some(h=>h.includes(tr('links.now_grab_an_ix_port_there')))"),
  };
  assert.deepEqual(errors, []);
  return r;
}

test('Outcast gives no advice about public IX ports, route servers or LAGs, and plain games are unchanged', () => {
  const advice = ['rivalIx', 'lagTip', 'routeServerHint', 'publicIxCounted', 'joinAllRs', 'tplIx', 'remoteBlock', 'remoteIx', 'ixPortToast'];
  const plain = offers([]), out = offers(['outcast']);
  for (const k of advice) assert.equal(plain[k], true, `a plain game still offers ${k}`);
  for (const k of advice) assert.equal(out[k], false, `Outcast offers no ${k}`);
  // The rules stay as they are: your own exchange and the circuit work, and Frankfurt's public IX keeps its city id (a rival is 'fra~you', #422).
  // An Outcast template saved with the IX port on (set above) still opens, with the other parts.
  for (const r of [plain, out]) assert.deepEqual([r.ownIx, r.foundInPublicCity, r.circuit, r.tplShown], [true, false, true, true]);
});
})();
