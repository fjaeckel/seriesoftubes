// DDoS and failures: floods, scrubbing and the chaos monkey.
// One block per area, each in a function of its own so their names never clash.

// ─── chaos-monkey ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// A small network on a fixed seed: Frankfurt, Amsterdam, London and Paris in a ring, with a spur out to Zurich. Built and
// played 60 days once per preset, then each test gets a fresh page with that save (building it took most of the file).
const NETS_BY_PRESET = {};
function net(preset) {
  if (!NETS_BY_PRESET[preset]) {
    const { ev, dom } = load();
    ev(`beginGame('Monkey Testers','fra',${lit({ mode: 'normal', preset })});if(UI.pendGame)ACT.pitchSkip()`);
    ev("S.cash=1e9;S.lvl=4;for(const c of ['ams','lon','par','zrh'])ACT.buildPop({city:c})");
    ev("ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1})");
    ev("for(const [a,b] of [['fra','ams'],['ams','lon'],['lon','par'],['par','fra'],['fra','zrh']]){UI.pending={a,b};ACT.buildLink({tier:1});}closeModal()");
    ev('for(let i=0;i<60;i++)dayTick();S.inc=[];for(const l of S.links)l.cut=0;compute()');
    NETS_BY_PRESET[preset] = ev('JSON.stringify(S)');
    dom.window.close();
  }
  const { ev, errors, dom } = load();
  ev(`S=migrate(JSON.parse(${lit(NETS_BY_PRESET[preset])}));UI.started=true;UI.pitched=true;closeModal();compute()`);
  return { ev, errors, dom };
}
const link = (ev, a, b) => `S.links.find(l=>(l.a==='${a}'&&l.b==='${b}')||(l.a==='${b}'&&l.b==='${a}'))`;

test('a visit lasts 120 to 240 days, snips every couple of weeks and pauses the usual failures; weak spots have no way round', () => {
  const { ev, errors } = net('oncall');
  // Weak spots are tubes with no other way round: the spur, not the ring.
  assert.equal(ev(`mkWeak(${link(ev, 'fra', 'zrh')})`), true);
  assert.equal(ev(`mkWeak(${link(ev, 'fra', 'ams')})`), false);
  ev('S.monkey.next=S.day;dayTick()');
  const len = ev('S.monkey.until-S.monkey.start');
  assert.ok(len >= 120 && len <= 240, `visit of ${len} days`);
  ev('S.nextFail=S.day');
  const nf = ev('S.nextFail');
  ev('for(let i=0;i<60;i++)dayTick()');
  assert.ok(ev('S.monkey.n') >= 2, 'it snipped');
  assert.equal(ev('S.nextFail'), nf, 'no ordinary failure fired while it was here');
  assert.ok(ev("S.inc.some(i=>i.type==='cut')||S.stats.survived>0"));
  // It leaves on time, and the ordinary failures wait a little before they start again.
  ev('for(let i=0;i<200&&S.monkey.on;i++)dayTick()');
  assert.equal(ev('S.monkey.on'), 0);
  assert.ok(ev('S.monkey.next>S.day+200'));
  assert.ok(ev('S.nextFail>=S.day'));
  assert.deepEqual(errors, []);
});

test('a banana sends it home early, for a price', () => {
  const { ev, errors, dom } = net('bgp');
  ev("S.monkey.next=S.day;dayTick();UI.left='noc';renderLeft()");
  assert.ok(dom.window.document.querySelector('[data-act=mkBanana]'), 'the NOC card offers a banana');
  const cash = ev('S.cash'), cost = ev('mkBananaCost()');
  ev('ACT.mkBanana({})');
  assert.equal(ev('S.monkey.on'), 0);
  assert.equal(ev('S.cash'), cash - cost);
  assert.equal(ev('S.stats.mkSurv||0'), 0);
  ev('S.cash=0;S.monkey.next=S.day;dayTick();ACT.mkBanana({})');
  assert.equal(ev('S.monkey.on'), 1, 'no banana without the cash');
  assert.deepEqual(errors, []);
});

test('saves keep the monkey; old and broken saves are repaired', () => {
  const { ev, errors } = net('oncall');
  ev('S.monkey.next=S.day;dayTick();const t=JSON.stringify(packSave(S));S=migrate(JSON.parse(t))');
  assert.equal(ev('S.monkey.on'), 1);
  assert.ok(ev('S.monkey.until>S.day'));
  ev("const o=JSON.parse(JSON.stringify(packSave(S)));delete o.monkey;S=migrate(o)");
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.monkey)')), { next: null, on: 0, lv: 1 });
  ev("const o=JSON.parse(JSON.stringify(packSave(S)));o.monkey={on:1,until:'soon',n:-3,hurt:99,c:'<b>'};S=migrate(o)");
  assert.equal(ev('S.monkey.n'), 0);
  assert.equal(ev('S.monkey.hurt'), 0);
  assert.equal(ev('S.monkey.c'), ev('S.home'));
  assert.ok(ev('S.monkey.until>=S.monkey.start'));
  ev('for(let i=0;i<5;i++)dayTick()');
  assert.deepEqual(errors, []);
});

// One hit of a visit, on a thing of our choosing.
const visit = "Object.assign(S.monkey,{on:1,start:S.day,until:S.day+200,snip:1e9,n:0,hurt:0,log:[],lv:1,c:'fra'});compute()";

test('each hit is judged where it lands: a small city going dark counts, a second router or a generator takes it', () => {
  const { ev, errors } = net('oncall');
  ev(visit);
  // Zurich is a sliver of the traffic, well under the 3% that used to be the only test.
  ev("S.pops.zrh.bb={d:0.5};S.pops.fra.bb.d=40;compute()");
  assert.ok(ev("R.cityDem.zrh>0&&R.cityDem.zrh<R.demand*0.03&&R.citySrv.zrh/R.cityDem.zrh>0.9"), 'small, and served');
  const hit = (k, o) => { ev(`runNow(mkHitRun({k:'${k}',o:${o}},0))`); return JSON.parse(ev('JSON.stringify(S.monkey.log.at(-1))')); };
  const crash = hit('crash', "'zrh'");
  assert.deepEqual([crash.f, crash.c, crash.h], [1, 'zrh', 'router']);
  ev("S.inc.slice().forEach(clearInc);S.pops.zrh.routers=2;S.pops.zrh.gen=true;compute()");
  assert.equal(hit('crash', "'zrh'").f, 0, 'the second router takes over');
  assert.equal(hit('power', "'zrh'").f, 0, 'the generator starts');
  assert.equal(ev('S.inc.length'), 0);
  const tr = hit('transit', 'S.transit[0]');
  assert.deepEqual([tr.f, tr.h], [1, 'transit'], 'the only transit');
  assert.equal(ev('S.monkey.n+"/"+S.monkey.hurt'), '4/2');
  // A leased pair is in no traffic figure, but its customer notices; a circuit that shrank that morning does not.
  ev("S.inc.slice().forEach(clearInc);const l=S.links[0];S.biz=[{id:'df1',type:'dfpair',city:l.a,city2:l.b,link:l.id,bw:1,rate:1,mood:90,name:'Dark'}];l.ready=0;compute()");
  const cut = hit('cut', 'S.links[0]');
  assert.deepEqual([cut.f, cut.p], [1, 100]);
  assert.equal(ev("S.biz=[{id:'v',type:'l2vpn',city:'fra',city2:'ams',bw:5}];mkScore({served:10,cityDem:{},citySrv:{},l2:{v:10}},{served:10,cityDem:{},citySrv:{},l2:{v:5}}).f"), false);
  // A banana while the hit is being routed: the visit is over, nothing more is written or broken.
  ev("S.biz=[];S.inc.slice().forEach(clearInc);compute();S.monkey.lv=4;const n0=S.monkey.n,g=mkSnipRun();g.next();ACT.mkBanana();globalThis.rest=g.next();globalThis.n0=n0");
  assert.deepEqual(JSON.parse(ev('JSON.stringify([rest.done,S.monkey.log===undefined,S.monkey.last.n===n0])')), [true, true, true]);
  assert.deepEqual(errors, []);
});

test('clean hits earn a share, a clean visit earns it all and brings a smarter monkey, a bad one a dimmer one', () => {
  const { ev, errors } = net('oncall');
  const leave = (n, hurt, lv) => { ev(`${visit};Object.assign(S.monkey,{n:${n},hurt:${hurt},lv:${lv}})`); const c = ev('S.cash'); ev('mkLeave()'); return [ev('S.cash') - c, ev('S.monkey.lv')]; };
  const full = ev('mkBonus()');
  assert.deepEqual(leave(10, 0, 1), [full, 2]);
  const [part, same] = leave(10, 2, 2);
  assert.ok(part > 0 && part < full * 1.25 / 2, 'half the bonus at most once something hurt');
  assert.equal(same, 2);
  assert.deepEqual(leave(10, 10, 2), [0, 1]);
  assert.equal(leave(10, 0, 4)[1], 4, 'there is a top rank');
  assert.deepEqual(errors, []);
});

test('a drill tries one trick a day on one POP, mends each the next day, pays nothing and leaves a report', () => {
  const { ev, errors, dom } = net('freeze');// where no monkey ever visits by itself
  ev('S.nextFail=S.nextEvent=1e9;S.stats.ddos=0;ddosTick=()=>{}');
  const stats = ev('S.stats.incidents+"/"+S.stats.survived'), cash = ev('S.cash'), cost = ev('mkDrillCost()');
  ev("ACT.mkDrillAsk({city:'zrh'})");
  dom.window.document.querySelector('#modal [data-act=mkDrill]').click();
  if (!ev('S.monkey.dr')) ev("ACT.mkDrill({city:'zrh',cost:mkDrillCost()})");
  assert.equal(ev('S.cash'), cash - cost);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.monkey.dr.q)')), ['cut', 'crash', 'power'], 'what Zurich has');
  ev("ACT.mkDrill({city:'fra',cost:mkDrillCost()})");
  assert.equal(ev('S.monkey.dr.c'), 'zrh', 'one at a time');
  ev('dayTick()');
  assert.equal(ev('S.inc.length'), 1);
  assert.ok(ev('S.inc.every(i=>i.until===S.day+1&&!i.cost)'));
  // It survives a save in the middle.
  ev('S=migrate(JSON.parse(JSON.stringify(packSave(S))));compute()');
  for (let i = 0; i < 3; i++) ev('dayTick()');
  assert.equal(ev('S.monkey.dr'), undefined);
  assert.equal(ev('S.inc.length'), 0, 'all mended');
  assert.deepEqual(JSON.parse(ev('JSON.stringify([S.monkey.last.c,S.monkey.last.n,S.monkey.last.pay,S.monkey.last.log.map(x=>x.h)])')), ['zrh', 3, 0, ['path', 'router', 'gen']]);
  assert.equal(ev('S.stats.incidents+"/"+S.stats.survived'), stats, 'nothing to farm');
  ev('ACT.mkReport()');
  assert.ok(dom.window.document.querySelectorAll('#modal [data-act=mkGo]').length === 3);
  ev("closeModal();S.scn={id:'x',days:9,mods:[],rules:{}}");
  assert.equal(ev('mkDrillOn()'), false, 'not in a scenario');
  // Nonsense in a save is dropped.
  ev("S.scn=undefined;const o=JSON.parse(JSON.stringify(packSave(S)));o.monkey.last.log=[{k:'<b>',a:'zrh',h:'path'},{k:'cut',a:'nowhere',h:'path'},7,null];o.monkey.lv=99;o.monkey.dr={c:'zrh',q:['cut','cut','x'],n:-1,log:'no'};S=migrate(o)");
  assert.deepEqual(JSON.parse(ev('JSON.stringify([S.monkey.lv,S.monkey.last.log,S.monkey.dr])')), [4, [], { c: 'zrh', q: ['cut'], n: 1, log: [] }]);
  assert.deepEqual(errors, []);
});

})();

// ─── ddos-floods ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Where a flood goes and who pays for it: junk enters at its ingress ports and rides your backbone to the victim.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// Frankfurt has the eyeballs and no transit; all transit is in Amsterdam, 100G of wave away.
const remoteTransit = (ev, flip) => {
  ev("ACT.start({});S.cash=1e9;S.nextFail=1e9;S.nextEvent=1e9;ACT.buildPop({city:'ams'});ACT.launchBB({city:'fra'});S.links.push({id:'L',a:'fra',b:'ams',kind:'wave',tier:1,km:400,mo:1,cut:0});ACT.buyTransit({city:'ams',net:NETS.find(n=>sellsAt(n,'ams')).id,tier:1})");
  if (flip) ev("const p=S.pops;S.pops={ams:p.ams,fra:p.fra}");
  ev("compute()");
};

test('a flood loads the backbone and the victim as on main, whatever order the POPs were built in', () => {
  const out = [];
  for (const flip of [false, true]) {
    const { ev, errors } = load({ seed: 5 });
    remoteTransit(ev, flip);
    assert.ok(ev("sfOf(R,'fra')") > 0.95, 'fine before the attack');
    ev("S.day=60;ddosAttack();Object.assign(S.ev.ddos,{city:'fra',tgt:'bb:fra',vec:'http',gbps:300});compute()");
    assert.equal(ev('R.load.L'), 100, 'the junk fills the wave between the transit and the victim');
    assert.ok(ev('R.nodeLoad.fra') >= 100, "and the victim's router");
    assert.ok(ev("sfOf(R,'fra')") < 0.05, 'the victim goes dark');
    assert.equal(ev("sfOf(R,'ams')"), 1);
    out.push(ev("JSON.stringify([R.load.L,Object.values(R.useT)[0],sfOf(R,'fra'),R.ddos.length])"));
    assert.deepEqual(errors, []);
  }
  assert.equal(out[0], out[1], 'POP build order does not change the outcome');
});

test('fourteen attacks on a big network keep the save small, and 2.0 saves with entry ports still load', () => {
  const fs = require('node:fs'), path = require('node:path');
  const fx = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8'));
  const { ev, errors } = load({ seed: 3 });
  ev(`S=migrate(JSON.parse(${lit(JSON.stringify(fx.S || fx))}));UI.started=true;compute()`);
  const before = ev('JSON.stringify(S).length');
  ev("S.day=Math.max(S.day,50);for(let i=0;i<14;i++){S.ddosStarts=[];ddosAttack(false);}compute()");
  assert.equal(ev('ddosAll().length'), 14);
  assert.ok(ev('JSON.stringify(S).length') - before < 10000, 'a few hundred bytes per attack');
  // Saves from 2.0 and 2.1 brought each attack in on one port: that is dropped, and the attack spreads (#242).
  ev("S.ev.ddos.entries=Array.from({length:300},(_,i)=>({k:'p',id:'x'+i,city:S.ev.ddos.city,lab:'',share:1}));S.ev.ddos.entry={k:'t',lab:'Distributed ingress'};S=migrate(JSON.parse(JSON.stringify(S)));compute()");
  assert.equal(ev('S.ev.ddos.entries'), undefined);
  assert.equal(ev('S.ev.ddos.entry'), undefined);
  assert.equal(ev('ddosAll().length'), 14);
  assert.match(ev('ddosPanel()'), /🚨/);
  assert.deepEqual(errors, []);
});

test('spicy chaos stretches exactly the attack (or outage) an incident is about, and saves keep it', () => {
  const { ev, errors } = load({ seed: 99 });
  ev("beginGame('R','fra',{mode:'normal',preset:'bgp'});if(UI.pendGame)ACT.pitchSkip();S.cash=1e12;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buildPop({city:'ams'});S.links.push({id:'L',a:'fra',b:'ams',kind:'wave',tier:1,km:400,mo:1,cut:0});S.day=50");
  // A link that happens to be cut until the same day as the next attacks must stay as it is.
  ev("S.links[0].cut=S.day+2");
  // The third draw of an attack is its length: 0 makes it one day.
  for (let k = 0; k < 4; k++) ev("const old=Math.random;let n=0;Math.random=()=>n++===2?0:old();ddosAttack();Math.random=old");
  const rows = JSON.parse(ev("JSON.stringify(S.inc.filter(i=>i.type==='ddos').map(i=>[i.until,ddosAll(S,false).find(a=>a.id===i.atk).until]))"));
  assert.equal(rows.length, 4);
  for (const [inc, atk] of rows) { assert.equal(atk, inc, 'the attack lasts as long as its incident'); assert.equal(inc, 52, 'one day, stretched by half'); }
  assert.equal(ev('S.links[0].cut'), 52, 'an unrelated cut ending the same day is not stretched');
  // The longest spicy attack (7 days, stretched to 11) survives a reload.
  ev("S.ev.ddos.until=S.day+11;S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.ev.ddos.until-S.day'), 11);
  ev("S.ev.ddos.until=S.day+40;S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.ev.ddos.until-S.ev.ddos.start'), 11, 'but not longer');
  // Outages are found by their ref: a fiber cut stretches its own link only.
  ev("S.links.push({id:'M',a:'fra',b:'ams',kind:'wave',tier:1,km:400,mo:1,cut:S.day+4});S.links[0].cut=S.day+4;S.links[0].trench='T';addInc({type:'cut',ref:'T',until:S.day+4,msg:'x'})");
  assert.equal(ev("S.links[0].cut-S.day"), 6);
  assert.equal(ev("S.links.find(l=>l.id==='M').cut-S.day"), 4);
  assert.deepEqual(errors, []);
});

test('an imported save cannot put HTML in a Flood Season attacker\'s name', () => {
  const { ev, dom, errors } = load({ seed: 5 });
  ev("ACT.startScn({id:'flood',sure:1});S.day=10;ddosAttack();S.ev.ddos.who='<img src=x id=pwn>';S=migrate(JSON.parse(JSON.stringify(S)))");
  assert.equal(ev('S.ev.ddos.who'), undefined, 'only names from the list survive a load');
  ev('S.ev.ddos.who="<img src=x id=pwn2>";ddosDone(S.ev.ddos)');
  assert.equal(dom.window.document.getElementById('pwn'), null);
  assert.equal(dom.window.document.getElementById('pwn2'), null, 'and the toast escapes it anyway');
  assert.deepEqual(errors, []);
});

test('Flood Season escalates from ordinary floods to monsters, and goes for the people you serve', () => {
  const { ev, errors } = load({ seed: 5 });
  ev("ACT.startScn({id:'flood',sure:1});S.cash=1e9;S.nextFail=1e9;S.nextEvent=1e9;ACT.launchBB({city:'ams'});ACT.buyTransit({city:'ams',net:NETS.find(n=>sellsAt(n,'ams')).id,tier:1});compute()");
  const sizes = JSON.parse(ev("const o=[];for(let i=0;i<60;i++){dayTick();for(const a of ddosAll())if(a.start===S.day)o.push(a.gbps);}JSON.stringify(o)"));
  assert.ok(sizes.length >= 8 && sizes.some(g => g < 100), `a flood every few days, ordinary ones among them (${sizes.join(' ')})`);
  // A third are monsters, and they grow through the year.
  const mix = (day) => JSON.parse(ev(`S.day=${day};__reseed(77);JSON.stringify(Array.from({length:300},()=>ddosSize({tgt:'bb:ams'})))`));
  const early = mix(60), late = mix(360), big = (xs) => xs.filter((g) => g >= 800);
  assert.ok(big(early).length > 70 && big(early).length < 130, `${big(early).length} of 300 are monsters`);
  const med = (xs) => xs.slice().sort((a, b) => a - b)[xs.length >> 1];
  assert.ok(med(big(late)) > med(big(early)) * 1.4, 'and they grow');
  // Ten empty POPs: floods still go for Amsterdam, where the subscribers are.
  ev("for(const c of ['lon','par','fra','mad','mil','vie','waw','sto','osl','hel'])ACT.buildPop({city:c});compute();S.ev.ddos=null;S.ev.ddosMore=[];S.ddosStarts=[]");
  ev("for(let i=0;i<10;i++){S.ddosStarts=[];ddosAttack(false);}");
  assert.deepEqual(JSON.parse(ev('JSON.stringify([...new Set(ddosAll().map(a=>a.city))])')), ['ams']);
  // A terabit flood on Amsterdam's subscribers: lost without scrubbing, held with a 10T center.
  ev("S.ev.ddosMore=[];S.ev.ddos={id:'e',city:'ams',tgt:'bb:ams',vec:'http',gbps:1500,start:S.day,until:S.day+2};compute()");
  assert.ok(ev('ddosSf(S.ev.ddos)') < 0.97, 'unmitigated: not held');
  ev("S.scrubs=[{city:'ams',tier:2}];S.scrubMode='always';compute()");
  assert.ok(ev('ddosSf(S.ev.ddos)') >= 0.97, 'scrubbed: held');
  assert.ok(ev('ddosCol(S.ev.ddos)') < 0.01);
  assert.deepEqual(errors, []);
});
})();

// ─── ddos-model ────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// DDoS, as networks see it (#242): sizes come from the world, a flood enters on every port the internet reaches you
// on, a full port slows everyone on it, RTBH saves everyone but the target, Flowspec cleans inside within each router's
// rule budget, and an engaged scrubbing center pulls the flood onto its own ingress.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// Frankfurt with 200 G of subscribers, one 100G Cogentle transit, a game server (the target) and a DIA customer.
function fra(ev, rg = 'Arrrhipster 7280R') {
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=4;S.nextFail=1e9;S.nextEvent=1e9;ACT.launchBB({city:'fra'});S.pops.fra.bb.d=40;ACT.buyTransit({city:'fra',net:'cog',tier:1})");
  ev(`S.pops.fra.rgen=RG.findIndex(r=>r.n===${lit(rg)})`);
  ev("S.biz.push({id:'g',type:'game',name:'Lag Lords',city:'fra',bw:10,rate:100,mood:80,since:0,reqs:[]},{id:'d',type:'dia',name:'Bystander',city:'fra',bw:5,rate:100,mood:80,since:0,reqs:[]});compute()");
}
const flood = (ev, o) => ev(`(()=>{const a=Object.assign({id:'a'+Math.random().toString(36).slice(2,7),city:'fra',tgt:'g',vec:'dns',gbps:200,start:S.day,until:S.day+2,bh:false},${lit(o || {})});if(!S.ev.ddos)S.ev.ddos=a;else S.ev.ddosMore.push(a);compute();return a.id})()`);
const rep = (ev, id, expr) => ev(`(()=>{const m=ddosReport(ddosAll().find(a=>a.id==='${id}'));return ${expr};})()`);
const sfB = (ev, id) => ev(`bizSf(S.biz.find(b=>b.id==='${id}'),linkIds())`);

test('sizes come from the world: the same draws give the same floods however big you are', () => {
  const { ev, errors } = load({ seed: 3 });
  const SAVE = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
  ev(`S=migrate(JSON.parse(${lit(SAVE)}));S.day=400;compute()`);
  const draw = () => JSON.parse(ev("__reseed(42);JSON.stringify(Array.from({length:2000},()=>ddosSize({tgt:ddosPickTgt()[0]})))"));
  const xs = draw().sort((a, b) => a - b);
  assert.ok(xs[1000] < 60, `median ${xs[1000]} G on a network carrying ${Math.round(ev('R.demand'))} G`);
  assert.ok(xs[1999] <= ev('DD_REC'), 'never past the record');
  assert.ok(xs[1980] > 300, 'but the tail is real');
  ev("for(const c in S.pops)if(S.pops[c].bb)S.pops[c].bb.d*=10;compute()");
  assert.deepEqual(draw().sort((a, b) => a - b), xs, 'ten times the subscribers, the same attacks');
  assert.deepEqual(errors, []);
});

test('a flood bigger than its port fills it and slows everyone on it; Flowspec behind the port cannot help', () => {
  const { ev, errors } = load();
  fra(ev);
  const id = flood(ev, { gbps: 200 });
  assert.equal(rep(ev, id, 'm.full'), 1, 'the 100G transit is full');
  assert.ok(rep(ev, id, 'm.fs') > 50, 'Flowspec drops what got in');
  assert.ok(sfB(ev, 'd') < 0.9, `the bystander is slowed: ${sfB(ev, 'd')}`);
  assert.ok(ev(`ddosCol(ddosAll()[0])`) >= 0.01, 'and it counts as collateral');
  assert.ok(ev("R.ddosHot.fra") === 1, 'the map marks the full port');
  assert.match(ev("ddosOne(ddosAll()[0])"), /RTBH the target/, 'the NOC suggests RTBH');
  assert.deepEqual(errors, []);
});

test('RTBH saves everyone else and sends only the target dark', () => {
  const { ev, errors } = load();
  fra(ev);
  const id = flood(ev, { gbps: 200 });
  const mood = ev("S.biz.find(b=>b.id==='g').mood");
  ev(`ACT.rtbh({id:'${id}'})`);
  assert.equal(rep(ev, id, 'm.full'), 0, 'the port is clear: transit dropped it upstream');
  assert.equal(sfB(ev, 'g'), 0, 'the target is dark');
  assert.ok(sfB(ev, 'd') >= 0.97, 'the bystander is fine');
  assert.equal(ev("S.biz.find(b=>b.id==='g').mood"), mood - 25, 'the target remembers');
  // While it lasts the target's mood does not bleed every day, and it is not counted as held.
  ev('dayTick()');
  assert.equal(ev("S.biz.find(b=>b.id==='g').mood"), mood - 25);
  ev(`ddosAll()[0].until=S.day;dayTick()`);
  assert.equal(ev('S.stats.ddosSac'), 1);
  assert.equal(ev('S.stats.ddosOk||0'), 0);
  assert.deepEqual(errors, []);
});

test('Flowspec rules are finite on each router: the third flood on a two-rule router passes unfiltered', () => {
  const { ev, errors } = load();
  fra(ev, 'Mikrowtik CCR');
  const ids = [flood(ev, { gbps: 5 }), flood(ev, { gbps: 5, start: ev('S.day') + 0.1 }), flood(ev, { gbps: 5, start: ev('S.day') + 0.2 })];
  assert.deepEqual(ids.map((id) => rep(ev, id, 'm.fsAt.length')), [1, 1, 0]);
  assert.deepEqual(JSON.parse(rep(ev, ids[2], 'JSON.stringify(m.fsFull)')), ['fra']);
  assert.deepEqual(JSON.parse(ev("JSON.stringify(R.fsUse.fra)")), { used: 2, cap: 2 });
  // A carpet bomb needs four rules: none fit.
  ev("S.ev.ddos=null;S.ev.ddosMore=[];compute()");
  const c = flood(ev, { gbps: 5, carpet: true });
  assert.equal(rep(ev, c, 'm.fsAt.length'), 0);
  // No signature, no rule: an HTTP flood never matches.
  ev("S.ev.ddos=null;S.ev.ddosMore=[];S.pops.fra.rgen=RG.findIndex(r=>r.fsN===42);compute()");
  const h = flood(ev, { gbps: 5, vec: 'http' });
  assert.equal(rep(ev, h, 'm.fs'), 0);
  ev("selectCity('fra');UI.tab='infra';renderPanel()");
  assert.match(ev("document.getElementById('panelBody').textContent"), /Flowspec rules0 \/ 42 in use/);
  assert.deepEqual(errors, []);
});

test('held, sacrificed and got through are scored at the end', () => {
  const { ev, errors } = load();
  fra(ev);
  flood(ev, { gbps: 2, until: ev('S.day') + 1 });
  ev('dayTick();dayTick()');
  assert.equal(ev('S.stats.ddosOk'), 1, 'a small flood is held');
  flood(ev, { gbps: 200, until: ev('S.day') + 1 });
  ev('dayTick();dayTick()');
  assert.equal(ev('S.stats.ddosLost'), 1);
  assert.equal(ev('S.stats.ddosCol'), 1, 'it hurt the bystander');
  assert.deepEqual(errors, []);
});

test('saves before 2.2 load: an attack on a city finds its target, and an IX blackhole is dropped', () => {
  const { ev, errors } = load();
  fra(ev);
  ev("const s=JSON.parse(JSON.stringify(packSave(S)));s.ev={ddos:{id:'old',city:'fra',vec:'dns',gbps:80,until:S.day+2,start:S.day,bh:false,ixbh:true,entry:{k:'t',id:'x',lab:'y'}},ddosMore:[{id:'o2',city:'fra',vec:'ntp',gbps:5,until:S.day+2,start:S.day,tgt:'nobody'}]};S=migrate(s);compute()");
  assert.equal(ev('S.ev.ddos.tgt'), 'g', 'the most attractive customer in the city');
  assert.equal(ev('S.ev.ddos.ixbh'), undefined);
  assert.equal(ev('S.ev.ddos.entry'), undefined);
  assert.equal(ev('S.ev.ddosMore[0].tgt'), 'g');
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.ddosAuto)')), { rtbh: false, scrub: true });
  ev("const s=JSON.parse(JSON.stringify(packSave(S)));s.ddosAuto='yes';s.stats.ddT='x';S=migrate(s)");
  assert.deepEqual(JSON.parse(ev('JSON.stringify(S.ddosAuto)')), { rtbh: false, scrub: true });
  ev('for(let i=0;i<3;i++)dayTick()');
  assert.deepEqual(errors, []);
});

test('a DDoS-protection customer under attack who goes down, or is blackholed, is paid out once per attack', () => {
  const { ev, errors } = load();
  fra(ev);
  ev("S.biz.push({id:'p',type:'scrub',name:'Shield',city:'fra',bw:5,rate:900,mood:80,since:0,reqs:[]});compute()");
  flood(ev, { tgt: 'p', vec: 'http', gbps: 60, until: ev('S.day') + 3 });
  ev('dayTick();dayTick()');
  assert.equal(ev('S.stats.sla'), 1, 'once, not every day');
  assert.ok(ev("S.biz.find(b=>b.id==='p').mood") < 80, 'and it remembers');
  // A second attack on the same customer bills again; one on someone else does not bill it.
  flood(ev, { tgt: 'p', vec: 'http', gbps: 60, until: ev('S.day') + 2 });
  flood(ev, { tgt: 'g', vec: 'http', gbps: 1, until: ev('S.day') + 2 });
  ev('dayTick()');
  assert.equal(ev('S.stats.sla'), 2);
  assert.deepEqual(errors, []);
});

test('a sacrificial PNI takes all of its peer\'s junk, and a clean pipe scrubs a transit upstream', () => {
  const { ev, errors } = load();
  fra(ev);
  ev("ACT.buyTransit({city:'fra',net:'lvl',tier:1});S.transit[0].clean=true;compute()");
  const id = flood(ev, { gbps: 150 });
  const ports = JSON.parse(rep(ev, id, 'JSON.stringify(m.portList.map(p=>[p.lab,Math.round(p.off)]))'));
  assert.equal(ports.length, 2);
  assert.ok(ports.find((p) => /Cogentle/.test(p[0]))[1] < ports.find((p) => !/Cogentle/.test(p[0]))[1] / 5, `the clean pipe took most of its share: ${lit(ports)}`);
  // A PNI with a network that also comes in over transit: once sacrificial, that network's junk goes only there.
  ev("S.pni.push({id:'px',city:'fra',net:'ggl',tier:1,ready:0,sacrif:true});S.ev.ddos=null;S.ev.ddosMore=[];compute()");
  const id2 = flood(ev, { gbps: 150 });
  assert.ok(rep(ev, id2, "m.portList.some(p=>p.k==='p')"), 'junk arrives on the sacrificial PNI');
  assert.deepEqual(errors, []);
});

test('the nearest scrubbing center takes a flood first, and a far one it spills to costs the target latency', () => {
  const { ev, errors } = load();
  fra(ev);
  ev("for(const c of ['ams','nyc'])ACT.buildPop({city:c});UI.pending={a:'fra',b:'ams'};ACT.buildLink({tier:1});UI.pending={a:'ams',b:'nyc'};ACT.buildLink({tier:1});closeModal();S.scrubs=[{city:'nyc',tier:0},{city:'ams',tier:1}];S.scrubMode='always';compute()");
  const id = flood(ev, { gbps: 1050 });
  const parts = JSON.parse(rep(ev, id, 'JSON.stringify(m.parts.map(p=>[p.city,Math.round(p.a)]))'));
  assert.deepEqual(parts, [['ams', 1000], ['nyc', 50]]);
  assert.ok(ev("R.haul.find(q=>q.to==='nyc').ms") > ev("R.haul.find(q=>q.to==='ams').ms"), 'across the Atlantic and back');
  assert.match(ev("ddosOne(ddosAll()[0])"), /detour via New York/);
  assert.deepEqual(errors, []);
});

})();

// ─── ddos-scrub-clean ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #289: the clean traffic a scrubbing center sends back to its target is the target's own traffic, not the flood.
// On a link it must not show as DDoS junk, which made a 12 G attack look like hundreds of gigs of junk on the backbone.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

test('#289 a flood that does ride the backbone is still DDoS junk', () => {
  const { ev, errors } = load();
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=4;S.nextFail=1e9;S.nextEvent=1e9;ACT.launchBB({city:'fra'});S.pops.fra.bb.d=40");
  ev("ACT.buildPop({city:'ams'});UI.pending={a:'fra',b:'ams'};ACT.buildLink({tier:1});closeModal();ACT.buyTransit({city:'ams',net:'cog',tier:1})");
  ev("S.biz.push({id:'g',type:'game',name:'Lag Lords',city:'fra',bw:10,rate:100,mood:80,since:0,reqs:[]})");
  ev("S.ev.ddos={id:'atk',city:'fra',tgt:'g',vec:'ack',gbps:20,start:S.day,until:S.day+2,bh:false};compute()");
  const net = JSON.parse(ev("JSON.stringify(R.ef[edgeKey(S.links.find(l=>l.a==='fra'&&l.b==='ams'||l.a==='ams'&&l.b==='fra'))].net)"));
  assert.ok(net.junk > 1, `junk on the link: ${lit(net)}`);
  assert.ok(!(net.scrub > 0));
  assert.deepEqual(errors, []);
});
})();

// ─── scrub-local-center ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #345: a flood was shared between every scrubbing center by size, so a customer in a city with its own center still
// had part of each attack hauled across an ocean. The nearest center with room now takes the flood, and only what it
// cannot clean spills to the next nearest, as the city panel promises ("a center here keeps the detour short").
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// Frankfurt and New York joined over Amsterdam, a DDoS-protection customer in Frankfurt under attack, centers always on.
function setup(ev, scrubs, gbps) {
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=4;S.nextFail=1e9;S.nextEvent=1e9;ACT.launchBB({city:'fra'});S.pops.fra.bb.d=40;ACT.buyTransit({city:'fra',net:'cog',tier:1})");
  ev("for(const c of ['ams','nyc'])ACT.buildPop({city:c});UI.pending={a:'fra',b:'ams'};ACT.buildLink({tier:1});UI.pending={a:'ams',b:'nyc'};ACT.buildLink({tier:1});closeModal()");
  ev(`S.biz.push({id:'s',type:'scrub',name:'Shield Co',city:'fra',bw:10,rate:100,mood:80,since:0,reqs:[]});S.scrubs=${lit(scrubs)};S.scrubMode='always'`);
  ev(`S.ev.ddos={id:'atk',city:'fra',tgt:'s',vec:'dns',gbps:${gbps},start:S.day,until:S.day+2,bh:false};compute()`);
}
const parts = (ev) => JSON.parse(ev("(()=>{const m=ddosReport(ddosAll()[0]);return JSON.stringify(m.parts.map(p=>[p.city,Math.round(p.a),Math.round(p.cleaned)]))})()"));

test('#345 a flood bigger than every center is pulled in by the nearest, and the rest is not cleaned', () => {
  const { ev, errors } = load();
  setup(ev, [{ city: 'ams', tier: 0 }, { city: 'fra', tier: 0 }], 300);
  assert.deepEqual(parts(ev), [['fra', 200, 100], ['ams', 100, 100]]);
  assert.equal(Math.round(ev("ddosReport(ddosAll()[0]).over")), 100);
  // A center whose POP is down takes nothing: the next nearest does.
  ev("S.scrubs.push({city:'nyc',tier:0});S.pops.ams.down=S.day+5;S.ev.ddos.gbps=150;compute()");
  assert.deepEqual(parts(ev), [['fra', 100, 100], ['nyc', 50, 50]]);
  assert.deepEqual(errors, []);
});
})();

// ─── ddos-islands ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #591: a flood came in on every port you have, even at POPs no backbone joins to the target, so an attack on a POP
// on its own filled ports, Flowspec rules and bystanders' traffic halfway round the world. The internet only reaches
// the target through the POPs on its own island, as its normal traffic does.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('#591 a flood on a POP no link joins enters only there, and leaves the other POPs alone', () => {
  const { ev, errors } = load();
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=4;S.nextFail=1e9;S.nextEvent=1e9;ACT.buildPop({city:'nyc'});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyTransit({city:'nyc',net:'cog',tier:1})");
  ev("for(const c of ['fra','nyc'])S.pops[c].rgen=RG.findIndex(r=>r.n==='Arrrhipster 7280R')");
  ev("S.biz.push({id:'g',type:'game',name:'Lag Lords',city:'nyc',bw:10,rate:100,mood:80,since:0,reqs:[]},{id:'d',type:'dia',name:'Bystander',city:'fra',bw:5,rate:100,mood:80,since:0,reqs:[]});compute()");
  assert.equal(ev("S.links.length"), 0, 'Frankfurt and New York are islands');
  ev("S.ev.ddos={id:'atk',city:'nyc',tgt:'g',vec:'dns',gbps:300,start:S.day,until:S.day+2,bh:false};compute()");
  const m = JSON.parse(ev("(()=>{const m=ddosReport(ddosAll()[0]);return JSON.stringify({ports:[...new Set(m.portList.map(p=>p.city))],fs:m.fsAt,full:m.full})})()"));
  assert.deepEqual(m.ports, ['nyc'], 'it enters only on New York\'s ports');
  assert.deepEqual(m.fs, ['nyc'], 'and only New York\'s routers spend a Flowspec rule');
  assert.equal(m.full, 1, 'New York\'s transit is full');
  assert.ok(ev("bizSf(S.biz.find(b=>b.id==='d'),linkIds())") >= 0.97, 'the bystander in Frankfurt is fine');
  assert.notEqual(ev("R.ddosHot.fra"), 1, 'Frankfurt\'s ports are not marked hot');
  assert.deepEqual(errors, []);
});
})();
