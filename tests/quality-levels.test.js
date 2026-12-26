// Customer levels 14 to 16: the tests of quality (60-features/99-quality-levels.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const BIG = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
const J = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
const small = () => {
  const g = load();
  g.ev("beginGame('Ref','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();closeModal();S.rules.chaos='none';S.cash=1e9");
  return g;
};

test('level 14: the paper test darkens a metro, names the cities that suffer and puts everything back', () => {
  const { ev, errors } = load();
  ev(`S=migrate(JSON.parse(${lit(BIG)}));UI.started=true;closeModal();S.lvl=13;S.rules.chaos='none';compute()`);
  const top = J(ev, 'qlTop()');
  assert.equal(top.length, 10);
  ev('window.s0=JSON.stringify(S);window.r0=R');
  const worst = ev(`qlTop().map(c=>qlMetroTrial(qlAsk(c)).length).join()`).split(',').map(Number);
  assert.ok(worst.some((n) => n > 0), 'a network built for size has metros others hang on');
  assert.equal(ev('JSON.stringify(S)===s0&&R===r0'), true, 'nothing went down');
  ev('dayTick();closeModal()');
  assert.equal(ev('Object.keys(S.ql.m).length'), 1, 'one metro a day');
  ev('for(const c of qlTop())qlPut(c,[])');
  assert.equal(ev('qlMetros()'), true);
  assert.equal(ev('qlOk(13)'), ev('qlBig()'));
  ev(`qlPut(qlTop()[3],['ber'])`);
  assert.equal(ev('qlOk(13)'), false, 'one metro others hang on is enough');
  ev('qlPut(qlTop()[3],[]);S.day+=QL_OLD+1');
  assert.equal(ev('qlMetros()'), false, 'an old answer does not count');
  assert.deepEqual(errors, []);
});

test('level 15: a route counts when it is fast and has the room, and the window names the fastest path', () => {
  const { ev, errors } = small();
  const link = (slower, tier) => ev(`S.links=[{id:'x',a:'nyc',b:'fra',kind:'wave',tier:${tier},km:1000,sub:true,cable:null,mo:1,mult:1,cut:0,day:0}];
    S.links[0].km*=latFloor('nyc','fra')*${slower}/linkLat(S.links[0]);compute();JSON.stringify(qlRoutes().map(x=>x.ok))`);
  ev("S.lvl=14;for(const c of ['fra','nyc'])S.pops[c]=S.pops[c]||{day:0,bb:null,boost:0,down:0,routers:2,gen:false,rgen:3};S.ql.h=['fra','nyc'];compute()");
  assert.equal(link(1.1, 3), '[true]');
  assert.equal(link(1.1, 2), '[false]', '400G is not enough room');
  assert.equal(link(1.4, 3), '[false]', 'the long way round is not fast');
  // From one end to the other, the cities named are on a path as fast as the floor.
  assert.equal(ev(`(()=>{const P=['fra',...qlVia('fra','syd'),'syd'];let s=0;for(let i=1;i<P.length;i++)s+=latFloor(P[i-1],P[i]);return P.length>2&&Math.abs(s-latFloor('fra','syd'))<1e-6})()`), true);
  assert.deepEqual(errors, []);
});

test('level 16: twelve bad days are allowed, the thirteenth ends the year, a full year passes it', () => {
  const { ev, errors } = small();
  // The mornings alone, with a made-up result: bad(d) says which days fall short.
  ev(`window.year=bad=>{S.lvl=15;S.ql=qlNew();S.day=1000;S.ql.y={s:1000,b:0,q:4};const r=R;for(let d=1001;d<=1365&&S.ql.y;d++){S.day=d;R={...r,demand:60000,served:bad(d-1000)?59000:60000,cityDem:{},citySrv:{}};qlMorning(d);}R=r;return S.ql;}`);
  assert.equal(ev('year(d=>d<=12).yd'), 1365);
  // Where outages never stop and nobody may repair, the budget is bigger.
  assert.deepEqual(J(ev, "(()=>{const r=S.rules,o=[qlBad()];S.rules=makeRules('bgp',{});o.push(qlBad());S.rules=makeRules('bgp',{mods:['perseverance']});o.push(qlBad());S.rules=r;return o;})()"), [12, 20, 28]);
  assert.equal(ev('qlOk(15)'), true);
  const lost = J(ev, 'year(d=>d%20===0)');
  assert.equal(lost.yd, 0);
  assert.deepEqual(lost.last, { d: 1260, b: 13, n: 260 });
  assert.equal(ev('qlYearCan()'), true, 'and it can be started again');
  // The dark metro's own traffic does not count on its day, only what others lose.
  const day = (lon, fra) => ev(`(()=>{const r=R;R={...r,demand:70000,served:${lon}+${fra},cityDem:{lon:10000,fra:60000},citySrv:{lon:${lon},fra:${fra}}};const b=qlBadDay({s:0,c:'lon',cd:9},10);R=r;return b})()`);
  assert.equal(day(0, 60000), false);
  assert.equal(day(0, 59000), true);
  assert.deepEqual(errors, []);
});

test('level 16: four real blackouts a year, each a day long and one per quarter', () => {
  const { ev, errors } = load();
  ev(`S=migrate(JSON.parse(${lit(BIG)}));UI.started=true;closeModal();S.lvl=15;S.rules.chaos='none';S.ql.y={s:S.day,b:0,q:0};compute()`);
  const q = J(ev, '[0,1,2,3].map(k=>qlDarkDay(S.ql.y,k)-S.ql.y.s)');
  q.forEach((d, k) => assert.ok(d >= 91 * k + 15 && d < 91 * (k + 1), `blackout ${k + 1} on day ${d}`));
  ev(`S.day=qlDarkDay(S.ql.y,0)-1;dayTick();closeModal()`);
  const y = J(ev, 'S.ql.y');
  assert.equal(y.q, 1);
  assert.equal(ev('popUp(S.ql.y.c)'), false, 'it is dark');
  ev('dayTick();closeModal()');
  assert.equal(ev(`popUp('${y.c}')`), true, 'and back the next day');
  assert.deepEqual(errors, []);
});

test('a blackout is one day at 3 a.m. too, and past level 14 the metros can be tested while a customer asks', () => {
  const { ev, errors } = load();
  ev(`S=migrate(JSON.parse(${lit(BIG)}));UI.started=true;closeModal();S.lvl=15;S.rules.chaos='spicy';S.ql.y={s:S.day,b:0,q:0};S.day=qlDarkDay(S.ql.y,0);compute();for(const x of qlDayRun(S.day));`);
  assert.equal(ev('S.pops[S.ql.y.c].down'), ev('S.day+1'));
  assert.equal(ev('S.inc.at(-1).until'), ev('S.day+1'));
  assert.equal(ev('qlCanTest()'), false);
  ev("S.biz.push({...S.biz[0],id:'em',reqs:['metros']});for(const c of qlTop())S.ql.m[c]={d:S.day,b:['ber']}");
  assert.equal(ev('qlCanTest()&&!qlSafe()'), true);
  ev('S.day+=QL_OLD+1');
  assert.equal(ev('qlSafe()'), true, 'old bad news is no news');
  assert.deepEqual(errors, []);
});

test('the quality tests survive a save, and a broken one is repaired', () => {
  const { ev, errors } = small();
  const q = { m: { fra: { d: 3, b: ['ber'] } }, h: ['fra'], y: { s: 4, b: 2, q: 1, c: 'fra', cd: 5 }, last: { d: 2, b: 13, n: 40 }, yd: 0 };
  ev(`S.day=9;S.lvl=15;S.ql=${lit(q)};S=migrate(JSON.parse(JSON.stringify(S)))`);
  assert.deepEqual(J(ev, 'S.ql'), q);
  ev(`S.ql={m:{nope:1,fra:{d:'x',b:'y'}},h:['zz',7,'fra','ber'],y:{s:1e9,b:-4,q:99,c:'<b>'},last:5,yd:NaN};S=migrate(JSON.parse(JSON.stringify(S)))`);
  assert.deepEqual(J(ev, 'S.ql'), { m: {}, h: ['fra'], y: { s: 9, b: 0, q: 4 }, last: null, yd: 0 });
  ev('delete S.ql;S=migrate(JSON.parse(JSON.stringify(S)));S.lvl=14;after();ACT.qlOpen()');
  assert.deepEqual(errors, []);
});

// ─── levels 17 to 32 (60-features/99-quality-trials.js) ───
const big = (lvl) => {
  const g = load();
  g.ev(`S=migrate(JSON.parse(${lit(BIG)}));UI.started=true;closeModal();S.lvl=${lvl};S.rules.chaos='none';compute();qxMorning(S.day)`);
  return g;
};

test('levels 18 and 21: a cut on paper takes its links down, names who suffers and puts everything back', () => {
  const { ev, errors } = big(17);
  assert.equal(ev('qlKind()'), 'sea');
  const keys = J(ev, "qxKeys('sea')");
  assert.equal(keys.length, 10);
  assert.ok(keys.every((k) => k.startsWith('sea:')));
  ev('window.s0=JSON.stringify(S);window.r0=R');
  const hurt = J(ev, `qxKeys('sea').map(k=>qlMetroTrial(qlAsk(k)).length)`);
  assert.ok(hurt.some((n) => n > 0), 'a network built for size hangs on some ocean cable');
  assert.equal(ev('JSON.stringify(S)===s0&&R===r0'), true, 'nothing went down');
  // With a metro dark as well more cities suffer, and the cable never lands in that metro.
  ev('S.lvl=20');
  const two = J(ev, "qxKeys('two')").map((k) => J(ev, `(()=>{const x=qxSplit(${lit(k)});return [x.keep,!qxLanding(x.u,x.c)];})()`));
  assert.deepEqual(two[0], [0.9, true]);
  ev('S.lvl=17;dayTick();closeModal()');
  assert.equal(ev('Object.keys(S.qx.m).length'), 1, 'one cut a day');
  ev("for(const k of qxKeys('sea'))qxPut(k,[])");
  assert.equal(ev('qlOk(17)'), true);
  ev(`qxPut(qxKeys('sea')[2],['ber'])`);
  assert.equal(ev('qlOk(17)'), false, 'one cable others hang on is enough');
  ev(`qxPut(qxKeys('sea')[2],[]);S.day+=QL_OLD+1`);
  assert.equal(ev('qlOk(17)'), false, 'an old answer does not count');
  assert.deepEqual(errors, []);
});

test('level 17: floods count in a row from the day the level was reached', () => {
  const { ev, errors } = big(16);
  ev('S.rules.chaos="normal";S.ddosLog=[]');
  const add = (o) => ev(`S.ddosLog.unshift({d:S.day,s:S.day,g:100,v:'udp',c:'fra',t:'',n:'',o:'${o}',w:1,x:0,bh:0,sc:0,hk:0})`);
  for (let i = 0; i < 4; i++) add('h');
  assert.equal(ev('ddosOff()||qxFloods()'), 4);
  assert.equal(ev('qlOk(16)'), false);
  add('s');
  assert.equal(ev('qxFloods()'), 0, 'a blackholed flood starts the count again');
  for (let i = 0; i < 5; i++) add('h');
  assert.equal(ev('qlOk(16)'), true);
  ev('S.qx.at=S.day+1');
  assert.equal(ev('qxFloods()'), 0, 'floods before the level was reached do not count');
  assert.deepEqual(errors, []);
});

test('levels 22 to 26: a run counts good days in a row, a bad day starts it again, and the season forgives slips', () => {
  const { ev, errors } = big(21);
  assert.equal(ev('qlKind()'), 'tidy');
  ev('window.good=true;qxTidy=()=>({ok:good,hot:0,idle:0,n:1})');
  const morning = (n) => ev(`for(let i=0;i<${n};i++){S.day++;qxMorning(S.day);}`);
  morning(29);
  assert.equal(ev('qlOk(21)'), false);
  ev('good=false');
  morning(1);
  assert.equal(ev('qxRun("tidy")'), 0, 'a bad day starts again');
  ev('good=true');
  morning(31);
  assert.equal(ev('qlOk(21)'), true);
  // The season: six slips are forgiven, the seventh starts it again.
  ev('S.lvl=25;window.lean=d=>true;qxLeanNow=()=>lean(S.day)');
  morning(1);
  assert.equal(ev('S.qx.lv'), 25, 'a new level starts its runs afresh');
  ev('window.s=S.day;lean=d=>(d-s)%20!==7');
  morning(118);
  assert.equal(ev('S.qx.ln.b'), 6);
  assert.equal(ev('qlOk(25)'), false);
  morning(2);
  assert.equal(ev('qlOk(25)'), true);
  ev('S.lvl=26;qxMorning(++S.day);S.lvl=25;S.qx.lv=25;S.qx.lnd=0;S.qx.ln={s:S.day,b:6};lean=d=>false');
  morning(1);
  assert.deepEqual(J(ev, 'S.qx.ln'), { s: ev('S.day'), b: 0 }, 'the seventh slip starts the season again');
  assert.deepEqual(errors, []);
});

test('the last year\'s cuts fall one a quarter, the card shows every new test on a phone, and saves are repaired', () => {
  const { ev, errors } = big(31);
  ev('S.qx.y={s:S.day,b:0,q:0,k:0}');
  const q = J(ev, "[0,1,2,3].map(k=>qxDay(S.qx.y,k,'k')-S.qx.y.s)");
  q.forEach((d, k) => assert.ok(d >= 91 * k + 15 && d < 91 * (k + 1), `cut ${k + 1} on day ${d}`));
  ev(`S.day=qxDay(S.qx.y,0,'k');const n=S.inc.length;window.n0=n;for(const x of qxDayRun(S.day))if(x&&x!==DAY_REST)compute();`);
  assert.equal(ev('S.qx.y.k'), 1);
  assert.equal(ev("S.inc.slice(n0).some(i=>i.type==='cut')"), true, 'a real cut');
  // Every test on the level card and in its window, at phone width.
  ev('window.innerWidth=360;UI.left="goals";UI.leftOpen=true');
  for (let lv = 16; lv < 32; lv++) {
    ev(`S.lvl=${lv};renderAll();ACT.qlOpen();closeModal()`);
    const k = ev('qlKind()');
    assert.ok(ev(`qlItems('${k}').every(x=>document.getElementById('leftBody').textContent.includes(x.l))`), `level ${lv + 1} card (${k})`);
  }
  const ok = { lv: 31, at: 4, m: { 'sea:cab:x': { d: 3, b: ['ber'] } }, dr: { fra: 2 }, st: { tidy: 5 }, ln: { s: 4, b: 2 }, lnd: 0, y: { s: 4, b: 2, q: 1, k: 1, c: 'fra', cd: 5 }, yd: 0, last: null };
  ev(`S.day=9;S.qx=${lit(ok)};S=migrate(JSON.parse(JSON.stringify(S)))`);
  assert.deepEqual(J(ev, 'S.qx'), ok);
  ev(`S.qx={lv:'x',m:{nope:{d:1,b:[]},'land:t':{d:'x',b:['zz','fra',4]},'sea:u':{d:8,b:['zz','fra',4]}},dr:{zz:1,fra:'x'},st:{tidy:1e9,bogus:3},ln:7,y:{s:1e9,b:-4,q:99,k:99,c:'<b>'},yd:NaN};S=migrate(JSON.parse(JSON.stringify(S)))`);
  assert.deepEqual(J(ev, 'S.qx'), { lv: 0, at: 0, m: { 'sea:u': { d: 8, b: ['fra'] } }, dr: { fra: 0 }, st: { tidy: 9 }, ln: null, lnd: 0, y: { s: 9, b: 0, q: 4, k: 4 }, yd: 0, last: null });
  ev('delete S.qx;S=migrate(JSON.parse(JSON.stringify(S)));S.lvl=31;after();ACT.qlOpen()');
  assert.deepEqual(errors, []);
});

test('nothing from before a level counts for it: drills, paper answers, and a week for tests of how the network is', () => {
  const { ev, errors } = big(19);
  assert.equal(ev('qlKind()'), 'drill');
  ev('for(const c of qlTop().slice(0,QX_DRILL))qxDrill(c,S.day-1)');
  assert.equal(ev('qlOk(19)'), false, 'drills from before the level');
  ev('S.day++;for(const c of qlTop().slice(0,QX_DRILL))qxDrill(c,S.day)');
  assert.equal(ev('qlOk(19)'), true);
  // The hook: a drill nobody noticed is written down for its city, one that hurt is not.
  ev("S.monkey.dr={c:'fra',q:[],n:1,log:[{d:S.day,k:'cut',a:'fra',f:0,h:'room'}]};delete S.qx.dr.fra;for(const x of mkDrillRun(S.day));");
  assert.equal(ev('S.qx.dr.fra'), ev('S.day'));
  ev("S.monkey.dr={c:'ber',q:[],n:1,log:[{d:S.day,k:'cut',a:'ber',f:1,h:'room'}]};for(const x of mkDrillRun(S.day));");
  assert.equal(ev('S.qx.dr.ber'), undefined);
  // A paper answer from the level before does not count, and one key is tested at most once a day.
  ev("S.lvl=17;qxMorning(++S.day);for(const k of qxKeys('sea'))S.qx.m[k]={d:S.day-1,b:[]}");
  assert.equal(ev('qlOk(17)'), false);
  ev("S.qx.m={};const k=qxKeys('sea')[0];S.qx.m[k]={d:S.day,b:['ber']}");
  assert.notEqual(ev('qxDue(S.day,"sea")'), ev("qxKeys('sea')[0]"), 'not again today');
  // Tests of how the network is: met today is not enough, it holds for a week of mornings after the level opened.
  ev('qxNow=()=>true');
  for (const lv of [22, 24, 26, 27, 28, 29, 30]) {
    const k = ev(`S.lvl=${lv};qxMorning(++S.day);qlKind()`);
    assert.equal(ev(`qlOk(${lv})`), false, `${k} on arrival`);
    ev('for(let i=0;i<QX_HOLD-1;i++)qxMorning(++S.day)');
    assert.equal(ev(`qlOk(${lv})`), false, `${k} after six days`);
    ev('qxMorning(++S.day)');
    assert.equal(ev(`qlOk(${lv})`), true, `${k} after a week`);
  }
  assert.deepEqual(errors, []);
});

test('the measures of levels 22 to 31 on the big network: it passes none, and the actions of 18 and 32 work', () => {
  const { ev, errors } = big(21);
  const m = J(ev, '{tidy:qxTidy().ok,watts:qxWatts(),port:qxPortOk(),cache:qxCache(),mesh:qxMesh().filter(x=>x.ok).length,reach:qxBig().filter(qxGood).length,cable:qxCable(),dsn:qxDsn().filter(x=>x.ok).length,tz:qxZones().size,lean:qxLeanNow()}');
  assert.equal(m.tidy, false);
  assert.ok(m.watts > ev('QX_W'), `watts ${m.watts}`);
  assert.equal(m.port, false);
  assert.ok(m.cache > 0.5 && m.cache < ev('QX_CACHE'), `cache ${m.cache}`);
  assert.ok(m.mesh < ev('QX_RING.length') && m.reach < ev('QX_BIG') && m.cable < ev('QL_G') && m.dsn < 3 && m.tz < ev('QX_TZ'), JSON.stringify(m));
  assert.equal(m.lean, false);
  // Level 18's button tests one cut now; any other key is refused.
  ev("S.lvl=17;qxMorning(++S.day);ACT.qxTest({key:qxKeys('sea')[0]});ACT.qxTest({key:'sea:nope'});closeModal()");
  assert.deepEqual(J(ev, 'Object.keys(S.qx.m)'), [ev("qxKeys('sea')[0]")]);
  // The last year starts only while level 32 is next, once, and its four cuts are real and one a quarter.
  ev('ACT.qxYear()');
  assert.equal(ev('S.qx.y'), null);
  ev('S.lvl=31;qxMorning(++S.day);ACT.qxYear();closeModal()');
  assert.equal(ev('S.qx.y.s'), ev('S.day'));
  const cuts = [];
  for (let k = 0; k < 4; k++) {
    ev(`S.day=qxDay(S.qx.y,${k},'k');window.n0=S.inc.length;for(const x of qxDayRun(S.day))if(x&&x!==DAY_REST)compute();`);
    cuts.push(ev("S.qx.y.k+':'+S.inc.slice(n0).some(i=>i.type==='cut')"));
  }
  assert.deepEqual(cuts, ['1:true', '2:true', '3:true', '4:true']);
  ev('S.qx.y=null;S.qx.yd=S.day;ACT.qxYear()');
  assert.equal(ev('S.qx.y'), null, 'not again once passed');
  assert.deepEqual(errors, []);
});
