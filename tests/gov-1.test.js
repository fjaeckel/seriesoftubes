// Public sector (80-simulation/61-gov.js): legacy circuits, public-safety networks and government WANs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// POPs in these cities (no transit needed for circuits), and own dark fiber between neighbours in the list.
const net = (cities) => `(()=>{const cs=${JSON.stringify(cities)};for(const c of cs)S.pops[c]=S.pops[c]||{day:0,bb:null,boost:0,down:0,routers:1,gen:false,rgen:RG.length-1};
  for(let i=1;i<cs.length;i++){const a=cs[i-1],b=cs[i];S.links.push({id:'g'+i,a,b,kind:'df',own:true,sys:'roadm',ch:['tp16','tp16'],km:kmBetween(a,b),sub:isSub(a,b),cable:null,mo:0,trench:'g'+i,cut:0,day:0,ready:0,spares:false});}})()`;
const US = ['nyc', 'chi', 'den', 'sea'];
// Page objects come from another realm: compare them as JSON.
const js = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));

test('government offers come in one country, at your POPs, and leave the seeded offer stream alone', () => {
  const { ev, errors } = load();
  ev(`ACT.start({});S.cash=1e8;S.lvl=6;S.core.lv=S.core.run=1;${net(US)};compute()`);
  const kinds = js(ev, `(()=>{const k=new Set();for(let d=0;d<400;d++){S.offers=S.offers.filter(o=>!BIZ_T[o.type].gov);govSpawn(d);for(const o of S.offers)if(BIZ_T[o.type].gov){k.add(o.type);
    if(!o.sites.every(c=>S.pops[c]&&CITY[c].cc==='US'))throw new Error('site outside US or without a POP: '+o.sites);
    if(new Set(o.sites).size!==o.sites.length)throw new Error('a site twice');}}return [...k].sort();})()`);
  assert.deepEqual(kinds, ['atc', 'e911', 'govfed', 'govloc', 'govst', 'p25', 'tdm']);
  ev('__reseed(7);S.offers=[];S.day=200;govDay(200)');
  assert.equal(ev('Math.random()'), ev('__reseed(7);Math.random()'), 'govDay draws nothing from the seeded stream');
  assert.deepEqual(errors, []);
});

test('a legacy circuit needs emulation shelves, reads as T1, never grows, and goes at the copper switch-off', () => {
  const { ev, errors } = load();
  ev(`ACT.start({});S.cash=1e8;${net(['nyc', 'chi'])};compute()`);
  ev("S.offers.push({id:'t1',city:'nyc',city2:null,sites:['nyc','chi'],name:'Elevator Pitch Lift Phones',type:'tdm',bw:0.001544,rate:Math.round(550*2/0.001544),reqs:['cem'],exp:S.day+40})");
  assert.equal(ev("REQS.cem.ok(S.offers.find(o=>o.id==='t1'))"), false);
  assert.match(ev("bTerms(S.offers.find(o=>o.id==='t1'))"), /T1/);
  const q = js(ev, "reqFix(S.offers.find(o=>o.id==='t1'))");
  assert.deepEqual(q.items.map((x) => x.k + ':' + x.city), ['cem:nyc', 'cem:chi']);
  ev(`ACT.acceptFix({id:'t1',cost:${q.cost}});compute()`);
  const b = "S.biz.find(b=>b.id==='t1')";
  assert.ok(ev(`!!${b}&&REQS.cem.ok(${b})`), 'signed, with a shelf at both ends');
  assert.ok(ev('govMo()') > 0, 'the shelves cost upkeep');
  assert.equal(ev(`clGrow(${b})`), false, 'a T1 stays a T1');
  // The switch-off: asked once, then migrated on the deadline unless kept.
  ev(`S.day=yearStart(govSunYear('US'))+1;govDay(S.day)`);
  assert.equal(ev("S.gov.sun.US.st"), 'ask');
  ev("ACT.govSun({cc:'US',a:'mig'})");
  assert.equal(ev("S.gov.sun.US.st"), 'mig');
  assert.ok(ev(`!${b}||(govEth(${b})&&${b}.bw===GOV_ETH&&!${b}.reqs.includes('cem'))`), 'moved to Ethernet, or left');
  assert.equal(ev("Object.keys(S.gov.cem).length"), 0, 'no shelf left with nothing to emulate');
  assert.deepEqual(errors, []);
});

test('an emergency call network that goes dark brings a fine and holds government offers', () => {
  const { ev, errors } = load();
  ev(`ACT.start({});S.cash=1e8;${net(['nyc', 'chi', 'den'])};compute()`);
  ev("S.biz.push({id:'sos',city:'nyc',city2:null,sites:['nyc','chi','den'],name:'911 Lifeline Link',type:'e911',bw:1,rate:12000,reqs:['incountry'],mood:100,since:S.day});S.day=200;compute();govDay(S.day)");
  assert.equal(ev("S.gov.c.sos.ok"), 1, 'fully served first');
  assert.equal(ev("REQS.incountry.ok(S.biz.find(b=>b.id==='sos'))"), true);
  const cash = ev('S.cash');
  ev("S.pops.chi.down=S.day+3;compute();govDay(S.day)");
  assert.ok(ev('S.cash') < cash - 100000, 'fined');
  assert.ok(ev('S.gov.inq') > ev('S.day'), 'the inquiry holds new government deals');
  const c2 = ev('S.cash');
  ev('govDay(S.day)');
  assert.equal(ev('S.cash'), c2, 'one fine per outage');
  assert.deepEqual(errors, []);
});

test('saves keep government state, and an old save without it loads', () => {
  const { ev, errors } = load();
  ev(`ACT.start({});S.cash=1e8;${net(['nyc', 'chi'])};S.gov=govBlank();S.gov.cem.nyc=3;S.gov.cem.zzz=1;S.gov.sun.US={st:'keep',d:5};S.gov.sun.bad={st:'x'};S.gov.c.gone={ok:1}`);
  ev('S=migrate(JSON.parse(JSON.stringify(S)))');
  assert.deepEqual(js(ev, 'S.gov.cem'), { nyc: 3 });
  assert.deepEqual(js(ev, 'S.gov.sun'), { US: { st: 'keep', d: 5 } });
  assert.deepEqual(js(ev, 'S.gov.c'), {});
  ev('delete S.gov;S=migrate(JSON.parse(JSON.stringify(S)));compute();govDay(S.day)');
  assert.ok(ev('S.gov&&typeof S.gov.cem==="object"'));
  assert.deepEqual(errors, []);
});

test('a government network on Option B can crash core POPs with a bad update, unless the defence is bought', () => {
  const { ev, errors } = load();
  ev(`ACT.start({});S.cash=1e8;S.core.lv=S.core.run=1;${net(US)};compute()`);
  ev("S.biz.push({id:'fed',city:'nyc',city2:null,sites:['nyc','chi','den','sea'],name:'Ministry of Packets',type:'govfed',bw:2,rate:5000,reqs:['incountry'],mood:100,since:S.day});S.day=GOV_BOMB_START;govDay(S.day)");
  assert.equal(ev('govIcOf(S.biz.find(b=>b.id==="fed"))'), 'b', 'Option B until answered');
  assert.ok(ev('govBombRisk()') > 0);
  // Force the roll: the first day from GOV_BOMB_START whose hashed draw fires, then fire it.
  const day = ev('(()=>{for(let d=GOV_BOMB_START;d<GOV_BOMB_START+200000;d++)if(govR("bomb|"+d)<govBombRisk())return d;return -1;})()');
  assert.ok(day > 0);
  ev(`S.day=${day};govBombDay(S.day)`);
  assert.ok(ev("Object.values(S.pops).some(p=>p.down>S.day)"), 'core POPs crashed');
  // With every defence, the same day does nothing to the core.
  ev("for(const c in S.pops)S.pops[c].down=0;S.inc=[];for(const k in GOV_DEF)ACT.govDef({k});govBombDay(S.day)");
  assert.equal(ev("Object.values(S.pops).some(p=>p.down>S.day)"), false);
  // Option A takes their routes out of your core.
  ev("ACT.govIc({id:'fed',ic:'a'})");
  assert.equal(ev('govBombRisk()'), 0);
  ev('S=migrate(JSON.parse(JSON.stringify(S)))');
  assert.equal(ev('S.gov.c.fed.ic'), 'a');
  assert.equal(ev("Object.keys(S.gov.def).length"), 3);
  assert.deepEqual(errors, []);
});
