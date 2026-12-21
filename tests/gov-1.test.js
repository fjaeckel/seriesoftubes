// Public sector (80-simulation/61-gov.js): legacy circuits, public-safety networks and government WANs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// POPs in these cities (no transit needed for circuits), and own dark fiber between neighbours in the list.
const net = (cities) => `(()=>{const cs=${JSON.stringify(cities)};for(const c of cs)S.pops[c]=S.pops[c]||{day:0,bb:null,boost:0,down:0,routers:1,gen:false,rgen:RG.length-1};
  for(let i=1;i<cs.length;i++){const a=cs[i-1],b=cs[i];S.links.push({id:'g'+i,a,b,kind:'df',own:true,sys:'roadm',ch:['tp16','tp16'],km:kmBetween(a,b),sub:isSub(a,b),cable:null,mo:0,trench:'g'+i,cut:0,day:0,ready:0,spares:false});}})()`;
const US = ['bos', 'nyc', 'phl', 'chi', 'den', 'sea'];
// Page objects come from another realm: compare them as JSON.
const js = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));

test('government offers come in one country, at your POPs, and leave the seeded offer stream alone', () => {
  const { ev, errors } = load();
  ev(`ACT.start({});S.cash=1e8;S.lvl=6;S.core.lv=S.core.run=1;${net(US)};compute()`);
  const kinds = js(ev, `(()=>{const k=new Set();for(let d=0;d<400;d++){S.offers=S.offers.filter(o=>!BIZ_T[o.type].gov);govSpawn(d);for(const o of S.offers)if(BIZ_T[o.type].gov){k.add(o.type);
    const cs=bCities(o);if(!cs.every(c=>S.pops[c])||new Set(cs.map(c=>CITY[c].cc)).size!==1)throw new Error('sites in two countries or without a POP: '+cs);
    if(new Set(cs).size!==cs.length)throw new Error('a site twice');if(o.type==='tele'&&!(o.latMax<=5))throw new Error('a relay wants 5 ms');}}return [...k].sort();})()`);
  assert.deepEqual(kinds, ['atc', 'e911', 'elect', 'govfed', 'govloc', 'govst', 'p25', 'rail', 'school', 'tdm', 'tele'], 'no defence or intelligence without clearance');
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

test('security clearance: a POP in a rival bloc refuses it, a granted one opens defence offers, and a new rival POP takes it away', () => {
  const { ev, errors } = load();
  ev(`ACT.start({});S.cash=1e9;S.lvl=8;${net(US)};S.pops.hkg={day:0,bb:null,boost:0,down:0,routers:1,gen:false,rgen:RG.length-1};compute();S.gov=govBlank()`);
  assert.ok(ev("govClrCands().includes('US')"));
  ev("ACT.govClr({cc:'US'})");
  assert.equal(ev("S.gov.clr.US"), undefined, 'refused at once, and free: a POP in Hong Kong');
  ev("delete S.pops.hkg;compute();ACT.govClr({cc:'US'})");
  assert.equal(ev("S.gov.clr.US.st"), 'rev');
  ev("S.day=S.gov.clr.US.d;govDay(S.day)");
  assert.equal(ev("S.gov.clr.US.st"), 'ok');
  const kinds = js(ev, `(()=>{const k=new Set();for(let d=0;d<400;d++){S.offers=[];govSpawn(d);for(const o of S.offers)k.add(o.type);}return [...k];})()`);
  assert.ok(kinds.includes('def') && kinds.includes('intel'), 'defence and intelligence call once cleared');
  // A POP in a rival bloc's country: a review with a deadline, then the clearance is gone.
  ev("S.pops.sha={day:0,bb:null,boost:0,down:0,routers:1,gen:false,rgen:RG.length-1};govDay(S.day)");
  assert.equal(ev("S.gov.clr.US.st"), 'warn');
  ev("S.day=S.gov.clr.US.d;govDay(S.day)");
  assert.equal(ev("S.gov.clr.US"), undefined);
  ev('S.gov.clr.DE={st:"ok",d:1};S.gov.enc.nyc=2;S.gov.told.US=1;S=migrate(JSON.parse(JSON.stringify(S)))');
  assert.deepEqual(js(ev, '[S.gov.clr.DE.st,S.gov.enc.nyc,S.gov.told.US]'), ['ok', 2, 1]);
  assert.deepEqual(errors, []);
});

test('sovereign orbit capacity lands only at home; state carriers take what you do not sign; TETRA replacements slip; disasters call', () => {
  const { ev, errors } = load();
  ev("beginGame('Sky','fra',{mode:'normal',preset:'oncall',rules:{gates:'open'}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e12;S.nextFail=1e9;S.nextEvent=1e9;S.monkey&&(S.monkey.next=1e9)");
  ev("for(const c of ['sin','ams','bru','lon'])ACT.buildPop({city:c});ACT.pieFound();ACT.pieFactory();ACT.piePad({city:'sin'});for(const c of ['ams','bru','fra','sin'])ACT.pieDish({city:c});for(const cc of ['NL','BE','DE','SG'])ACT.pieLic({cc})");
  ev("pieCohort('short',1200,true);S.day=S.pie.born+120;compute();S.pie.stock=400;S.lvl=8;S.gov=govBlank();S.gov.clr.NL={st:'ok',d:0}");
  ev("for(let i=0;i<400&&!S.offers.some(o=>o.type==='govsat');i++){S.day++;govSatDay(S.day);}");
  const o = js(ev, "S.offers.find(o=>o.type==='govsat')");
  assert.equal(ev(`CITY['${o.city}'].cc`), 'NL', 'offered only where you are cleared');
  assert.equal(ev(`pieDishes()[pieServe('${o.city}','govsat').k].city`), 'ams', 'it lands on the Dutch dish');
  assert.equal(ev("(()=>{const L=pieServe('bru','govsat');return L&&pieDishes()[L.k].city})()"), 'bru', 'a Belgian one would land in Belgium');
  // A state carrier: an offer in the Emirates is handed over unless signed by o.inc.
  ev("S.offers.push({id:'ae1',city:'dxb',city2:null,name:'Town Hall Tubes',type:'govloc',bw:1,rate:2400,reqs:[],exp:S.day+40});govIncMark(S.offers.at(-1),S.day)");
  const inc = ev("S.offers.find(o=>o.id==='ae1').inc");
  assert.ok(inc > ev('S.day') && inc <= ev('S.day') + 9);
  ev(`govIncDay(${inc - 1})`);
  assert.ok(ev("S.offers.some(o=>o.id==='ae1')"));
  ev(`govIncDay(${inc})`);
  assert.ok(ev("!S.offers.some(o=>o.id==='ae1')"), 'the incumbent got it');
  // TETRA backhaul in the Netherlands: a year on, the replacement slips and it pays more, once a year.
  ev("S.biz.push({...offerCustomer({id:'tt',city:'ams',sites:['ams','bru'],name:'Copy That Public Safety',type:'p25',bw:0.1,rate:40000,reqs:[]}),since:S.day-361})");
  ev('govEsnDay(S.day);govEsnDay(S.day)');
  assert.equal(ev("S.biz.find(b=>b.id==='tt').rate"), 44000);
  // Disaster relief only calls with chaos on.
  ev("S.rules=S.rules||{};const c0=chaosMul();for(let i=0;i<3000&&!S.offers.some(o=>o.type==='relief');i++){S.day++;govReliefDay(S.day);}");
  assert.equal(ev("S.offers.some(o=>o.type==='relief')"), ev('chaosMul()>0'));
  ev('S=migrate(JSON.parse(JSON.stringify(S)))');
  assert.equal(ev("S.gov.c.tt.esn"), 1);
  assert.deepEqual(errors, []);
});

test('government contracts run 10 to 15 years', () => {
  const { ev, errors } = load();
  ev('ACT.start({})');
  const yrs = js(ev, "['tdm','p25','e911','govfed','def','intel','school','tele','govsat'].map(t=>{const s=new Set();for(let i=0;i<40;i++)s.add(Math.round((clTerm({type:t,city:'nyc',city2:null,name:'n'+i},0))/365));return [...s].sort((a,b)=>a-b);})");
  for (const y of yrs) assert.ok(y[0] >= 10 && y.at(-1) <= 15, JSON.stringify(y));
  assert.equal(ev("clKind('elect')"), null, 'events have no term');
  assert.deepEqual(errors, []);
});
