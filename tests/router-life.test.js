// Router lifecycle and procurement (#594, #404, #339): end of sale and support, aging, second-hand routers, the spares
// shelf and favourite models.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, preset) => ev(`beginGame('Shelf Life','fra',{mode:'normal',preset:'${preset || 'oncall'}',rules:{mods:[]}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=6;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;rlcDay(S.day)`);

test('a model reaches end of sale, then end of support: used routers and spares keep a POP going, and old ones break more', () => {
  const { ev, errors } = load();
  start(ev);
  ev("ACT.upRouter({city:'fra',g:1});rlcDay(S.day)");
  const eos = ev('rgEnd(1,0)'), eosup = ev('rgEnd(1,1)');
  assert.ok(eos > ev('S.day') && eosup > eos, 'the Edge Lord is sold, then supported for a while');
  assert.equal(ev("rRisk('fra')"), 1, 'new routers crash as before');

  ev(`S.day=${eos};rlcDay(S.day)`);
  assert.equal(ev('rgNew(1)'), false, 'no longer sold new');
  assert.equal(ev('S.rlc.w[1]'), 2, 'the player was told');
  assert.equal(ev("rRisk('fra')"), 1, 'five years old, but supported: fine to run');
  assert.equal(ev("rHwFault('fra')"), null, 'and no hardware faults from age');
  ev('ACT.spareBuy({g:1})');
  assert.equal(ev('shelfN(1)'), 0, 'no new spares after end of sale');
  const cash = ev('S.cash');
  ev("ACT.addRouter({city:'fra'})");
  assert.equal(ev("S.pops.fra.routers"), 2, 'the POP still grows');
  assert.equal(cash - ev('S.cash'), ev("routerCost(1,1,'used')"), 'with a second-hand router');
  assert.ok(ev('S.pops.fra.rday') < ev('S.day') - 365, 'which came old');
  ev('ACT.spareBuy({g:1,u:1})');
  assert.equal(ev('shelfN(1)'), 1, 'a used spare goes on the shelf');

  ev(`S.day=${eosup}+3*365;rlcDay(S.day)`);
  assert.equal(ev('rgSup(1)'), false);
  assert.ok(ev("rRisk('fra')") > 2, 'old routers out of support crash much more');
  // A hardware fault: the spare goes straight in, the next one waits for eBuy.
  ev('window.__r=Math.random;Math.random=()=>0');
  assert.equal(ev("rHwFault('fra').k"), 'shelf');
  assert.equal(ev('shelfN(1)'), 0);
  const c2 = ev('S.cash'), f = ev("rHwFault('fra')");
  ev('Math.random=window.__r');
  assert.equal(f.k, 'ebuy');
  assert.ok(f.n > 0 && c2 > ev('S.cash'), 'longer, and the part costs');

  // Best Effort has no lifecycle.
  start(ev, 'soft');
  ev(`S.day=${eosup}+3*365;rlcDay(S.day)`);
  assert.ok(ev('rgNew(1)&&rgSup(1)') && ev("rRisk('fra')") === 1, 'Best Effort routers never reach end of sale');
  assert.deepEqual(errors, []);
});

test('removed routers can go on the shelf and back, favourites shape the next model, and an old save starts its clock on load', () => {
  const { ev, errors } = load();
  start(ev);
  ev("ACT.upRouter({city:'fra',g:1});ACT.addRouter({city:'fra'});ACT.rKeep({v:true});ACT.rmRouter({city:'fra'})");
  assert.equal(ev('shelfN(1)'), 1, 'the removed router is on the shelf, not sold');
  const cash = ev('S.cash');
  ev("ACT.addRouter({city:'fra'})");
  assert.equal(cash - ev('S.cash'), ev("routerCost(1,1,'shelf')"), 'and goes back in for the install only');
  assert.equal(ev('shelfN(1)'), 0);

  // A swap the shelf fills still pays out the old routers' resale.
  ev("ACT.rKeep({v:false});while(shelfN(2)<S.pops.fra.routers)ACT.spareBuy({g:2});S.pops.fra.rupDay=-1");
  const c4 = ev('S.cash'), back = ev('popResale(S.pops.fra)');
  ev("ACT.upRouter({city:'fra',g:2})");
  assert.ok(back > 0 && ev('S.cash') - c4 === back, 'the shelf pays for the swap, eBuy for the old ones');
  // A standard POP takes its extra routers from the shelf, and never second-hand.
  ev("S.popStd={g:2,rt:3};ACT.spareBuy({g:2});ACT.buildPop({city:'ams'})");
  assert.equal(ev('shelfN(2)'), 0, 'the spare went into the new POP');
  assert.equal(ev('S.pops.ams.ru||0'), 0);

  ev('ACT.rgFav({g:7})');
  assert.equal(ev('rgNext(1)'), 7, 'a favourite of the next class is the next model');
  ev("UI.tab='links';UI.models=true;UI.sel={type:'city',id:'fra'};renderPanel()");
  assert.equal(ev("[...document.querySelectorAll('#panelBody [data-act=upRouter]')].filter(b=>JSON.parse(b.dataset.args).g===2).length"), 0, 'other models hide behind Show all');

  // Second-hand routers, in any game: a POP of them crashes more, and a crash waits for eBuy unless a spare is shelved.
  start(ev, 'soft');
  ev("ACT.upRouter({city:'fra',g:1,u:1})");
  assert.equal(ev('S.pops.fra.ru'), 1, 'the swap bought a used router');
  assert.equal(ev("rRisk('fra')"), 2, 'which crashes twice as often');
  ev('window.__r=Math.random;Math.random=()=>0');
  const f = ev("rHwFault('fra')");
  ev('Math.random=window.__r');
  assert.equal(f.k, 'ebuy', 'no vendor RMA for second-hand gear');
  assert.ok(f.n >= 5, 'and it comes back slower');
  const cash2 = ev('S.cash');
  ev("ACT.rmRouter({city:'fra'})");
  assert.equal(ev('S.cash'), cash2, 'one router cannot be removed');
  ev("ACT.addRouter({city:'fra'});ACT.rKeep({v:false})");
  const c3 = ev('S.cash');
  ev("ACT.rmRouter({city:'fra'})");
  assert.equal(ev('S.cash') - c3, ev('Math.round(RG[1].cost*USED_RESALE)'), 'a used router goes first, for next to nothing');
  assert.equal(ev('S.pops.fra.ru||0'), 0);

  // An old save: no lifecycle, no router ages. Its routers are new on the day it loads.
  const day = ev('S.day=900');
  const s = JSON.parse(ev("JSON.stringify((()=>{const s=JSON.parse(JSON.stringify(S));delete s.rlc;delete s.rsp;for(const c in s.pops)delete s.pops[c].rday;sanitize(s);return {t0:s.rlc.t0,rday:s.pops.fra.rday,rsp:s.rsp};})())"));
  assert.deepEqual(s, { t0: day, rday: day, rsp: {} });
  assert.deepEqual(errors, []);
});
