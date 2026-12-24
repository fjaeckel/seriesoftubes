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
