// Scrub Shift (docs/scrub-shift.md): the War Room's traffic model, the attacker and how a fight feeds the day.
// One block per area, each in a function of its own so their names never clash.

// ─── fights ────────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Frankfurt, Amsterdam and London in a ring, a transit in each (Amsterdam's sells Flowspec), subscribers everywhere, a game
// server in Frankfurt; Paris is a POP of its own with no ports to the world. The first fight's lesson is skipped.
const SETUP = `beginGame('Scrubbers','fra',{mode:'normal',preset:'oncall',rules:{mods:['scrubshift']}});if(UI.pendGame)ACT.pitchSkip();closeModal();
  S.cash=1e9;S.lvl=4;S.nextFail=S.nextEvent=1e9;S.stats.wrQ=1;
  for(const c of ['ams','lon','par'])ACT.buildPop({city:c});for(const [a,b] of [['fra','ams'],['ams','lon'],['lon','fra'],['fra','par']]){UI.pending={a,b};ACT.buildLink({tier:1});}closeModal();
  for(const c of ['fra','ams','lon'])ACT.launchBB({city:c});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyTransit({city:'ams',net:'tng',tier:1});ACT.buyTransit({city:'lon',net:'tly',tier:1});
  S.biz.push({id:'g',type:'game',name:'Lag Lords',city:'fra',bw:10,rate:100,mood:80,since:0,reqs:[]});S.day=60;compute();`;
const attack = (ev, vec = 'ntp', o = '') => ev(`(()=>{const a={id:'x1',city:'fra',tgt:'g',vec:'${vec}',gbps:1,start:S.day,until:S.day+2,bh:false,carpet:false};wrNewAttack(a);${o}S.ev.ddos=a;compute();runNow(ddosNewsRun());return a.gbps;})()`);
const tf = ev => ev('wrEval(wrFight()).tf');
function setup(vec, o) { const p = load(); p.ev(SETUP); attack(p.ev, vec, o); return p; }

test('a condition matches a fraction of each component: ranges, distributions, the /24 and fragments', () => {
  const { ev, errors } = load();
  const m = (sig, conds) => ev(`wrMatch(${JSON.stringify(sig)},{c:wrConds(${JSON.stringify(conds)}).c})`);
  assert.equal(m({ proto: 'udp', sport: 123 }, 'proto=udp sport=123'), 1);
  assert.equal(m({ proto: 'udp', sport: 'rand' }, 'sport>1023'), 1, 'any high port');
  assert.ok(Math.abs(m({ sport: 'rand' }, 'sport<32768') - 31744 / 64512) < 1e-9, 'half the high ports');
  assert.ok(Math.abs(m({ len: { 1400: 0.7, 512: 0.3 } }, 'len>1000') - 0.7) < 1e-9, 'a share of a length mix');
  assert.equal(m({ dst: 'ip' }, 'dst=pfx'), 1, 'the /24 covers the address');
  assert.ok(Math.abs(m({ dst: { ip: 0.004, pfx: 0.996 } }, 'dst=ip') - 0.004) < 1e-9, 'a carpet barely touches the /32');
  assert.equal(m({ sport: '-', frag: 'yes' }, 'sport=53'), 0, 'fragments carry no ports');
  assert.equal(m({ sport: '-', frag: 'yes' }, 'sport!=53'), 1);
  assert.deepEqual(errors, []);
});

test('the flood is filtered only where a rule sits: the wrong POP saves nothing, the right ones do, and the clock holds', () => {
  const { ev, errors } = setup('ntp');
  assert.equal(ev('wrActive()'), true, 'the war room opened');
  const day = ev('S.day');let t0 = tf(ev);
  assert.ok(t0 < 0.6, `the flood hurts (${t0})`);
  ev('S.wr.f[0].at.nx=1e9');// no tricks from the attacker in this one
  // The day clock holds while the fight runs; the war-room clock moves instead.
  ev('UI.speed=1;runClock(DAY_MS*3)');t0 = tf(ev);
  assert.equal(ev('S.day'), day);
  assert.ok(ev('wrFight().t') >= 1 && ev('wrFight().t') <= 8, 'at most eight war-room seconds a frame');
  // Paris has no port to the world: the flood never enters there.
  assert.equal(ev("ACT.wrCmd({line:'acl par drop proto=udp sport=123 dst=pfx'}).at(-1).k"), 'out');
  ev('wrTick(5)');
  assert.ok(Math.abs(tf(ev) - t0) < 1e-9, 'a rule at the wrong POP saves nothing');
  for (const c of ['fra', 'ams', 'lon']) ev(`ACT.wrCmd({line:'acl ${c} drop proto=udp sport=123 dst=pfx'})`);
  ev('wrTick(1)');
  assert.ok(Math.abs(tf(ev) - t0) < 1e-9, 'not live yet');
  ev('wrTick(3)');
  assert.ok(tf(ev) > 0.9, `live at the POPs the flood enters at (${tf(ev)})`);
  assert.equal(ev("wrRuleStats(wrFight()).find(r=>r.w==='edge:par').hit"), 0);
  assert.deepEqual(errors, []);
});

test('a full port is lost before an edge ACL sees it; Flowspec at the transit saves it; a sloppy rule hurts everyone', () => {
  const { ev, errors } = setup('ntp');
  ev('for(const c of wrFight().cs)c.g*=12');
  const ams = ev("wrFight().x.ex.find(e=>e.c==='ams').k");
  const fac = () => ev(`wrEval(wrFight()).ex['${ams}'].fac`);
  assert.ok(fac() < 0.9, 'Amsterdam\'s port is full');
  ev("ACT.wrCmd({line:'acl ams drop proto=udp sport=123 dst=pfx'});wrTick(5)");
  assert.ok(fac() < 0.9, 'the edge ACL comes after the port');
  const nm = ev(`wrFight().x.ex.find(e=>e.k==='${ams}').nm`), cash = ev('S.cash');
  assert.equal(ev(`ACT.wrCmd({line:'fs ${nm} drop proto=udp sport=123 dst=pfx'}).at(-1).k`), 'out');
  assert.equal(ev('S.cash'), cash - ev('WR_FS_COST'), 'a Flowspec rule costs money');
  ev('wrTick(9)');
  assert.equal(fac(), 1, 'Flowspec drops it before the port');
  // Not every transit sells Flowspec.
  const fra = ev("wrFight().x.ex.find(e=>e.c==='fra').nm");
  assert.equal(ev(`ACT.wrCmd({line:'fs ${fra} drop proto=udp'}).at(-1).k`), 'err');
  // Dropping all UDP at a POP drops everyone's DNS, QUIC and games there.
  const col = ev('wrEval(wrFight()).col');
  ev("ACT.wrCmd({line:'acl lon drop proto=udp'});wrTick(4)");
  assert.ok(ev('wrEval(wrFight()).col') > col + 1, 'collateral');
  assert.ok(ev("wrRuleStats(wrFight()).find(r=>r.w==='edge:lon'&&r.c.length===1).fpo") > 1, 'and the rule says whose traffic it was');
  assert.deepEqual(errors, []);
});

test('beaten, the attacker changes tactics, and with no patience left goes home', () => {
  const { ev, errors } = setup('ntp');
  for (const c of ['fra', 'ams', 'lon']) ev(`ACT.wrCmd({line:'acl ${c} drop proto=udp sport=123 dst=ip'})`);
  const ids = ev("wrFight().cs.map(c=>c.id).join()");
  ev('for(let i=0;i<60&&wrFight()&&!wrFight().at.mu.length;i++)wrTick(1)');
  assert.ok(ev('wrFight().at.mu.length') >= 1, 'it mutated');
  assert.notEqual(ev("wrFight().cs.map(c=>c.id).join()"), ids);
  assert.ok(ev("wrFight().log.some(l=>l.k==='atk'&&l.l!==WR_SAY.hello)"), 'and said so');
  // A fresh flood held down from the start by an attacker on its last nerve: at its next look it goes home early.
  const p = setup('ntp');
  for (const c of ['fra', 'ams', 'lon']) p.ev(`ACT.wrCmd({line:'acl ${c} drop proto=udp sport=123 dst=pfx'})`);
  p.ev('S.wr.f[0].at.nx=1e9;wrTick(4)');
  assert.ok(p.ev('wrEval(wrFight()).tf') > 0.9, 'held down');
  p.ev('const f=wrFight();f.ck={tf:0,n:0};f.at.p=0.2;f.at.nx=f.t+3');
  p.ev('wrTick(5)');
  assert.equal(p.ev('wrActive()'), false, 'the fight is over');
  assert.equal(p.ev('UI.wrDone[0].f.at.gone'), 1, 'because the attacker gave up');
  assert.ok(p.ev('UI.wrDone[0].f.t<UI.wrDone[0].f.T'), 'before its time was out');
  assert.ok(p.ev('UI.wrDone[0].sc.avail') > 0.9, 'and the rest of the fight counts as served');
  assert.deepEqual(errors, []);
  assert.deepEqual(p.errors, []);
});

test('no days pile up behind a fight, and a fight that opens is never handed over before anyone sees it', () => {
  const { ev, errors } = setup('ntp');
  ev('S.wr.f[0].at.nx=1e9;S.wr.spd=4;UI.speed=1');
  const day = ev('S.day');
  ev('for(let i=0;i<4000&&wrActive();i++)runClock(250)');
  assert.equal(ev('wrActive()'), false);
  ev('runClock(250)');
  assert.equal(ev('S.day'), day, 'the fight saved up no days');
  // An attack that opens on the first of several days owed holds the rest of them.
  const n = ev('S.stats.wrN');
  ev("(()=>{const a={id:'x3',city:'lon',tgt:'bb:lon',vec:'dns',gbps:1,start:S.day,until:S.day+3,bh:false,carpet:false};wrNewAttack(a);(S.ev.ddosMore||(S.ev.ddosMore=[])).push(a);acc=4*DAY_MS;runClock(1);})()");
  assert.equal(ev('S.day'), day + 1);
  assert.equal(ev("wrActive()&&wrFight('x3').t"), 0, 'the fight is open, untouched');
  assert.equal(ev('S.stats.wrN'), n, 'and nothing was handed over unseen');
  assert.deepEqual(errors, []);
});

test('rule values are checked: out of range is refused, and a save never turns a bad rule into another', () => {
  const { ev, errors } = setup('ntp');
  const k = (line) => ev(`ACT.wrCmd({line:${JSON.stringify(line)}}).at(-1).k`);
  for (const bad of ['acl fra limit 1e999 proto=udp', 'acl fra limit 99999999 proto=udp', 'acl fra limit 0 proto=udp', `acl fra drop proto=udp sport=${'9'.repeat(400)}`,
    'acl fra drop proto=udp dport=65536', 'acl fra drop len>70000'])
    assert.equal(k(bad), 'err', bad);
  assert.equal(ev('wrRules().length'), 0);
  assert.equal(k('acl fra limit 500 proto=udp sport<=65535'), 'out');
  assert.equal(ev("ACT.wrCmd({line:'acl fra drop len>abc'}).at(-1).t"), "Can't read the match len>abc.", 'plain text: the War Room escapes it where it draws it');
  // A save with a damaged value: the rule goes, it is never read as another.
  ev("const s=JSON.parse(JSON.stringify(S));s.wrRules.push({id:7,w:'edge:fra',a:'limit',v:null,c:[{f:'proto',op:'=',v:'udp'}],on:0},{id:8,w:'edge:fra',a:'drop',v:0,c:[{f:'proto',op:'=',v:'udp'},{f:'sport',op:'=',v:null}],on:0});S=migrate(s);compute()");
  assert.equal(ev('JSON.stringify(wrRules().map(r=>r.id))'), '[1]');
  assert.deepEqual(errors, []);
});

test('each fight keeps its own time: handing one to the night shift moves no other, and actions name their fight', () => {
  const { ev, errors } = setup('ntp');
  ev("(()=>{const a={id:'x2',city:'lon',tgt:'bb:lon',vec:'dns',gbps:1,start:S.day,until:S.day+2,bh:false,carpet:false};wrNewAttack(a);(S.ev.ddosMore||(S.ev.ddosMore=[])).push(a);compute();runNow(ddosNewsRun());})()");
  assert.equal(ev('S.wr.f.length'), 2);
  ev("UI.wrTab='x2';ACT.wrCmd({id:'x1',line:'rtbh on'});ACT.wrCmd({id:'x1',line:'acl fra drop proto=udp sport=123 dst=pfx'})");
  assert.ok(ev("wrFight('x1').rt>=0&&wrFight('x2').rt===-1"), 'the console line ran on the fight it named');
  ev("ACT.wrKnob({id:'x1',k:'syncookies',on:true});ACT.wrRtbh({id:'nope',on:true})");
  assert.ok(ev("wrFight('x1').kn.syncookies>=0&&wrFight('x2').rt===-1"), 'so do the switches, and an unknown fight is no fight');
  ev("ACT.wrClose({id:'x2',handover:true})");
  assert.equal(ev('wrActive()&&wrFight().id'), 'x1');
  assert.equal(ev('wrEval(wrFight()).rt'), false, 'the blackhole is still 10 s away');
  assert.equal(ev('wrRuleStats(wrFight())[0].live'), false, 'and so is the rule');
  ev('wrTick(10)');
  assert.equal(ev('wrEval(wrFight()).rt'), true);
  assert.deepEqual(errors, []);
});

test('a clock an agent keeps cannot be stopped from the War Room', () => {
  const { ev, errors } = setup('ntp');
  ev('UI.clockLocked=true;ACT.wrPause();ACT.wrSpeed({v:4})');
  assert.equal(ev('S.wr.pz||S.wr.spd'), 1, 'refused');
  ev('S.wr.pz=true;UI.speed=1;runClock(3000)');
  assert.ok(ev('wrFight().t') >= 1, 'a pause left in a save does not hold it either');
  ev('UI.clockLocked=false;ACT.wrPause()');
  assert.equal(ev('S.wr.pz'), false, 'the player\'s own clock pauses as before');
  assert.deepEqual(errors, []);
});

test('an agent fights through the tools: reads the flood, adds rules, runs the War Room clock to a grade', () => {
  const { ev, errors } = load({ agent: true });
  ev(SETUP);attack(ev, 'ntp');
  const T = (tool, args = {}) => ev(`TUBES.call(${JSON.stringify(tool)},${JSON.stringify(args)})`);
  assert.match(T('status').warRoom.note, /day clock holds/, 'reads say a fight is open');
  assert.ok(T('clock').warRoom);
  const day = ev('S.day'), room = T('war_room', { field: 'sport', at: 'target' });
  assert.equal(room.open, true);
  const top = room.fight.top.fields.sport[0];
  assert.equal(top.match, 'sport=123', 'the reflector\'s port is the biggest at the target');
  for (const p of room.fight.points.filter((x) => x.k === 'edge'))
    assert.equal(T('act', { action: 'wrAddRule', args: { where: 'edge:' + p.c, act: 'drop', conds: `proto=udp ${top.match} dst=pfx` } }).outcome, 'applied');
  for (const bad of [0, -5, 'abc']) assert.throws(() => T('war_room_run', { seconds: bad }), /seconds/, String(bad));
  assert.throws(() => T('act', { action: 'wrPause' }), /not available|clock/, 'the War Room clock is the tools\' to keep');
  const before = T('war_room_run', { seconds: 5 });
  assert.equal(before.secondsRun, 5);
  assert.ok(before.fight.served > 0.9, `the rules work (${before.fight.served})`);
  assert.ok(before.rules.every((r) => r.live), 'and are live');
  let r = before;
  for (let i = 0; i < 5 && !r.fight.over; i++) r = T('war_room_run', { seconds: 500 });
  assert.ok(r.secondsRun <= 120);
  assert.equal(r.fight.over, true, 'the fight ended');
  assert.match(r.fight.grade, /^[SABCF]$/);
  assert.equal(ev('wrActive()'), false);
  assert.equal(ev('S.day'), day, 'the day clock held all along');
  assert.equal(T('status').warRoom, undefined);
  assert.throws(() => T('war_room_run', { seconds: 1 }), /No fight is open/);
  assert.equal(T('war_room').recent[0].grade, r.fight.grade);
  assert.deepEqual(errors, []);
});

test('the outcome feeds the day: handed over, the attack routes as the fight left it, and pays or costs', () => {
  const { ev, errors } = setup('ntp');
  assert.equal(ev('ddosReport(S.ev.ddos).tf'), 1, 'while the fight is open the flood waits');
  assert.equal(ev('ddosReport(S.ev.ddos).deliv'), 0);
  ev('S.wr.f[0].at.nx=1e9');// an attacker with no new ideas
  for (const c of ['fra', 'ams', 'lon']) ev(`ACT.wrCmd({line:'acl ${c} drop proto=udp sport=123 dst=pfx'})`);
  ev('wrTick(4)');
  const cash = ev('S.cash');
  ev("ACT.wrClose({handover:true})");
  assert.equal(ev('wrActive()'), false);
  assert.equal(ev('S.wr'), null);
  assert.ok(ev('S.ev.ddos.wrF&&S.ev.ddos.wrF.tf>0'), 'the outcome is on the attack');
  assert.equal(ev('S.stats.wrN'), 1);
  assert.ok(['S', 'A', 'B', 'C', 'F'].includes(ev('UI.wrDone[0].sc.grade')));
  const tfDay = ev('ddosReport(S.ev.ddos).tf');
  assert.ok(tfDay <= ev('S.ev.ddos.wrF.tf') + 1e-9, 'the day serves the target what the fight did');
  if (ev("['S','A','B'].includes(UI.wrDone[0].sc.grade)")) assert.ok(ev('S.cash') > cash, 'a good grade pays');
  assert.ok(ev('wrRules().every(r=>r.on===0)'), 'rules stay, live');
  // Rules scoped to the victim's prefix (dst=pfx) name it, and do nothing in another customer's fight.
  ev("(()=>{const a={id:'x2',city:'lon',tgt:'bb:lon',vec:'ntp',gbps:1,start:S.day,until:S.day+2,bh:false,carpet:false};wrNewAttack(a);S.ev.ddosMore.push(a);compute();runNow(ddosNewsRun());wrTick(1);})()");
  assert.ok(ev("wrRuleStats(wrFight('x2')).every(r=>r.hit===0&&r.fp===0)"), 'another prefix');
  assert.match(ev("wrRuleStats(wrFight('x2'))[0].txt"), /Lag Lords/);
  ev("ACT.wrClose({handover:true})");
  // The same flood with nothing done: it reaches the target through the day's routing.
  const p2 = setup('ntp');
  p2.ev("S.wr.f[0].at.nx=1e9;ACT.wrClose({handover:true})");
  assert.ok(p2.ev('ddosReport(S.ev.ddos).deliv') > ev('ddosReport(S.ev.ddos).deliv'), 'unfiltered, more of it is delivered');
  assert.equal(p2.ev('UI.wrDone[0].sc.grade'), 'F', 'doing nothing fails');
  // A day forced past an open war room hands the fight over first.
  const p3 = setup('dns');
  p3.ev('dayTick()');
  assert.equal(p3.ev('wrActive()'), false);
  assert.deepEqual(errors, []);
  assert.deepEqual(p2.errors, []);
  assert.deepEqual(p3.errors, []);
});

test('diverted, the flood fills every scrubbing center with a way back, nearest first, and old saves keep their one', () => {
  const p = load(), { ev, errors } = p; ev(SETUP);
  // Milan is a POP no backbone reaches: nothing could come back from there.
  ev("ACT.buildPop({city:'mil'});S.scrubs=['mil','ams','lon'].map(city=>({city,tier:0}))"); attack(ev, 'ntp', 'a.gbps=150;');
  ev("wrSet(wrFight(),'divert',true);wrRuleAdd(wrFight(),{where:'scrub',act:'drop',conds:'sport=123'});S.wr.clk+=20");
  const sc = () => JSON.parse(ev('JSON.stringify(wrEval(wrFight()).sc)')), two = sc();
  assert.deepEqual(two.l.map((q) => q.c), ['ams', 'lon']);
  assert.equal(two.l[0].g, 100, 'the nearest is full');
  assert.ok(two.l[1].g > 50 && two.l[1].g < 100, 'the rest spills to the next');
  assert.ok(two.fac === 1 && tf(ev) > 0.95, 'together they hold');
  ev('S=migrate(JSON.parse(JSON.stringify(S)));compute()');
  assert.deepEqual(sc(), two, 'a save keeps both');
  ev("const s1=JSON.parse(JSON.stringify(S));s1.wr.f[0].x.sc={c:'ams',g:100};S=migrate(s1);compute()");
  assert.deepEqual(sc().l, [{ c: 'ams', g: 100, cap: 100, busy: 0 }]);
  assert.ok(sc().fac < 0.7 && tf(ev) < 0.7, 'one alone is overrun');
  // A second fight gets only the room the first one leaves.
  ev("{const g=JSON.parse(JSON.stringify(wrFight()));g.id='x2';g.x.sc=[{c:'ams',g:100},{c:'lon',g:100}];S.wr.f.push(g)}");
  assert.deepEqual(JSON.parse(ev("JSON.stringify(wrEval(wrFight('x2')).sc.l)")).map((q) => [q.g, q.busy]), [[0, 100], [100, 0]]);
  // Two centers whose ways back share one 10G link get 10G between them, not each.
  ev("S.wr.f.pop();{const f=wrFight();S.wrRules=[];f.x.sc=[{c:'ams',g:100},{c:'lon',g:100}];f.x.bb={ams:[10,2,'l'],lon:[10,2,'l']};}");
  const r = JSON.parse(ev("JSON.stringify((()=>{const r=wrEval(wrFight());return {in:r.tg.in,col:r.col};})())"));
  assert.ok(r.in > 9 && r.in <= 10 && r.col < 2, JSON.stringify(r));
  assert.deepEqual(errors, []);
});

test('a save in the middle of a fight resumes it; a broken one repairs or starts the fight again', () => {
  const { ev, errors } = setup('dns');
  ev("ACT.wrCmd({line:'acl fra drop proto=udp sport=53 dst=pfx'});wrTick(7)");
  const before = ev('JSON.stringify([wrFight().t,wrFight().cs,wrRules()])');
  ev('S=migrate(JSON.parse(JSON.stringify(S)));compute()');
  assert.equal(ev('JSON.stringify([wrFight().t,wrFight().cs,wrRules()])'), before);
  ev('wrTick(3)');
  assert.equal(ev('wrFight().t'), 10);
  // A save that lost its component counter: new components never take an old one's id.
  ev('const s0=JSON.parse(JSON.stringify(S));s0.wr.f[0].q=1;S=migrate(s0);compute()');
  assert.ok(ev("wrFight().q>Math.max(...wrFight().cs.map(c=>+c.id.slice(1)))"));
  // Garbage in the fight: it is dropped, and the attack fights again from the next routing.
  ev("const s=JSON.parse(JSON.stringify(S));s.wr.f[0].x='nope';s.wr.f[0].cs=[{id:1,s:'x'}];s.wrRules.push({id:'a',w:'edge:mars',c:'?'});S=migrate(s);compute()");
  assert.equal(ev('wrActive()'), false);
  assert.equal(ev('S.ev.ddos.wrq'), 1);
  assert.equal(ev('wrRules().length'), 1, 'the rule for a city that is not there is gone');
  assert.equal(ev('wrHold()'), true, 'and the fight starts again');
  assert.equal(ev('wrFight().t'), 0);
  assert.deepEqual(errors, []);
});

test('a fight waits for the route worker: an attack with no report yet stays queued, and opens after the routing', () => {
  const { ev, errors } = load(); ev(SETUP);
  // The attack is queued, but R is still the routing from before it: no report for it in R.ddos.
  ev("window.__a={id:'x1',city:'fra',tgt:'g',vec:'ntp',gbps:1,start:S.day,until:S.day+2,bh:false,carpet:false};wrNewAttack(__a);S.ev.ddos=__a");
  assert.equal(ev('ddosReport(__a)'), null);
  assert.equal(ev('wrHold()'), false);
  assert.equal(ev('wrStart(__a)'), null);
  assert.equal(ev('__a.wrF'), undefined, 'not marked gone');
  assert.equal(ev('__a.wrq'), 1, 'still queued');
  ev('compute()');
  assert.equal(ev('wrHold()'), true, 'the fight opens once the routing has a report');
  assert.equal(ev('wrFight().id'), 'x1');
  assert.deepEqual(errors, []);
});

test('in Scrub Shift the customers floods love call clearly more often than in the classic game', () => {
  const count = (mods) => {
    const { ev, errors } = load();
    ev(SETUP.replace("rules:{mods:['scrubshift']}", `rules:{mods:${JSON.stringify(mods)}}`));
    const n = ev("(()=>{S.day=90;__reseed(777);S.offers=[];let n=0;for(let i=0;i<400;i++)spawnOffer();for(const o of S.offers)if(['game','host','scrub'].includes(o.type))n++;return n;})()");
    assert.deepEqual(errors, []);
    return n;
  };
  const classic = count([]), scrub = count(['scrubshift']);
  assert.ok(classic > 10, `the classic game sees some (${classic})`);
  assert.ok(scrub > 1.4 * classic, `${scrub} vs ${classic}`);
});

test('the classic game and old saves never see any of it', () => {
  const { ev, errors } = load();
  ev("beginGame('Classic','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e9;S.nextFail=S.nextEvent=1e9;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});S.day=60;compute()");
  ev("S.pops.fra.rgen=RG.findIndex(r=>r.fsN>=8);ddosAttack(false);Object.assign(S.ev.ddos,{vec:'dns',gbps:50});compute();runNow(ddosNewsRun())");
  assert.equal(ev('wrActive()'), false);
  assert.equal(ev('S.ev.ddos.wrq'), undefined);
  assert.ok(ev('ddosReport(S.ev.ddos).fs') > 0, 'automatic Flowspec still works');
  assert.equal(ev('wrHold()'), false);
  // A save from before Scrub Shift loads as it was.
  ev('const s=JSON.parse(JSON.stringify(S));delete s.wr;delete s.wrRules;S=migrate(s)');
  assert.equal(ev('S.wr'), null);
  assert.equal(ev('JSON.stringify(S.wrRules)'), '[]');
  assert.equal(ev("GAME_MODS.includes('scrubshift')&&!!MODE_OPTIONS.scrubshift"), true, 'the mod is on the title screen');
  assert.deepEqual(errors, []);
});

})();

// ─── the War Room ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const SETUP = `beginGame('Scrubbers','fra',{mode:'normal',preset:'oncall',rules:{mods:['scrubshift']}});if(UI.pendGame)ACT.pitchSkip();closeModal();
  S.cash=1e9;S.lvl=4;S.nextFail=S.nextEvent=1e9;
  for(const c of ['ams','lon'])ACT.buildPop({city:c});for(const [a,b] of [['fra','ams'],['ams','lon'],['lon','fra']]){UI.pending={a,b};ACT.buildLink({tier:1});}closeModal();
  for(const c of ['fra','ams','lon'])ACT.launchBB({city:c});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyTransit({city:'ams',net:'tng',tier:1});ACT.buyTransit({city:'lon',net:'tly',tier:1});
  S.biz.push({id:'g',type:'game',name:'Lag Lords',city:'fra',bw:10,rate:100,mood:80,since:0,reqs:[]});S.day=60;compute();
  const a={id:'x1',city:'fra',tgt:'g',vec:'ntp',gbps:1,start:S.day,until:S.day+2,bh:false,carpet:false};wrNewAttack(a);S.ev.ddos=a;compute();runNow(ddosNewsRun());`;
const click = (ev, sel) => ev(`(()=>{const b=document.querySelector(${JSON.stringify(sel)});if(!b)return false;b.click();return true;})()`);

test('the war room: tap a value into a rule, deploy it where the flood enters, and read the postmortem', () => {
  const { ev, errors } = load();
  ev(SETUP);
  ev('ACT.wrOpen({})');
  assert.equal(ev("$('wrBox').hidden"), false, 'the war room is on screen');
  // The classic DDoS card points at the War Room, with no automatic scrubbing to engage.
  ev("S.scrubs=[{city:'fra',tier:0}];S.scrubMode='ondemand';S.ddosAuto.scrub=false");
  assert.match(ev('ddosOne(S.ev.ddos)'), /wrOpen/);
  assert.doesNotMatch(ev('ddosOne(S.ev.ddos)+ddosSettings()'), /ddosEngage|ddosAuto/);
  ev("S.scrubs=[]");
  assert.equal(ev('!!S.wr.f[0].tut&&!!document.querySelector(".wrtut")'), true, 'the first fight comes with its lesson');
  // The biggest source port at the target is the reflector's; tapping it makes it a match.
  const ins = ev("JSON.parse(document.querySelector('#wrBox .wrrow').dataset.args).ins");
  assert.equal(ins, 'sport=123');
  assert.ok(click(ev, '#wrBox .wrrow'));
  assert.equal(ev('UI.wrB.m.join(" ")'), 'sport=123');
  // Rules: every POP the flood enters at, one deploy.
  ev("ACT.wrPane({p:'rules'})");
  for (const c of ['fra', 'ams', 'lon']) assert.ok(click(ev, `#wrBox [data-act="wrPlace"][data-args*="edge:${c}"]`), c);
  assert.ok(click(ev, '#wrBox [data-act="wrDeploy"]'));
  assert.equal(ev('wrRules().length'), 3);
  ev('wrTick(5);renderAll()');
  assert.ok(ev('wrStatus(wrFight()).tf') > 0.9, 'the flood is filtered');
  // A rule without dst hits everyone else's NTP: the rule says so, in red.
  assert.ok(ev("document.querySelectorAll('#wrBox .wrrule.fp').length") > 0, 'false positives show');
  // The console and the chat render.
  ev("ACT.wrPane({p:'con'});ACT.wrCmd({line:'top sport at net'});ACT.wrPane({p:'chat'})");
  assert.ok(ev("document.querySelectorAll('#wrBox .wrmsgb').length") > 0);
  // The night shift finishes the fight; the postmortem opens with its grade.
  ev('ACT.wrClose({handover:true})');
  assert.equal(ev("$('modal').className"), 'wrpm');
  assert.match(ev("document.querySelector('#modalCard .wrstamp').textContent"), /[SABCF]$/);
  assert.equal(ev("$('wrBox').hidden"), true);
  // Between fights the rules stay: the DDoS tab lists them, with what the unscoped ones cost every day, and deletes them.
  ev('closeModal();compute()');
  assert.ok(ev('R.wrLoss&&R.wrLoss.fra>0'), 'an unscoped rule drops real traffic every day');
  ev('ACT.ddosOpen({})');
  assert.equal(ev("document.querySelectorAll('#dash .wrrule.fp').length"), 3);
  assert.ok(click(ev, '#dash [data-act="wrDelAll"]'));
  assert.equal(ev('wrRules().length'), 0);
  assert.equal(ev('R.wrLoss'), undefined);
  assert.deepEqual(errors, []);
});

test('on a phone the war room keeps its height for the tab: one speed button, the hand-over in the header, the lesson in the tab', () => {
  const { ev, errors } = load();
  ev("innerWidth=360;innerHeight=740");
  ev(SETUP);
  ev('ACT.wrOpen({})');
  assert.equal(ev("document.querySelectorAll('#wrBox .wrctl [data-act=\"wrSpeed\"],#wrBox .wrctl [data-act=\"wrPause\"]').length"), 1);
  // The one speed button walks 1×, 2×, 4×, paused and back to 1×.
  const seen = [];
  for (let i = 0; i < 4; i++) { assert.ok(click(ev, '#wrBox .wrspd')); seen.push(ev("S.wr.pz?'pz':S.wr.spd")); }
  assert.deepEqual(seen, [2, 4, 'pz', 1]);
  // The lesson is the first line of the tab's content; the footer shows only to confirm a hand-over.
  assert.equal(ev("!!document.querySelector('#wrBox .wrbody>.wrtut.ph')"), true);
  assert.equal(ev("!!document.querySelector('#wrBox .wrfoot')"), false);
  assert.ok(click(ev, '#wrBox .wrctl [data-act="wrArm"]'));
  assert.equal(ev("!!document.querySelector('#wrBox .wrfoot .wrarm')"), true);
  assert.deepEqual(errors, []);
});
})();

// ─── the War Room on the NOC window ────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load, browser } = require('./harness');
const { until } = require('./net');

const SETUP = `UI.pitched=true;beginGame('Scrubbers','fra',{mode:'normal',preset:'oncall',rules:{mods:['scrubshift']}});if(UI.pendGame)ACT.pitchSkip();closeModal();
  S.cash=1e9;S.lvl=4;S.nextFail=S.nextEvent=1e9;S.stats.wrQ=1;UI.speed=0;
  for(const c of ['ams','lon'])ACT.buildPop({city:c});for(const [a,b] of [['fra','ams'],['ams','lon'],['lon','fra']]){UI.pending={a,b};ACT.buildLink({tier:1});}closeModal();
  for(const c of ['fra','ams','lon'])ACT.launchBB({city:c});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyTransit({city:'ams',net:'tng',tier:1});ACT.buyTransit({city:'lon',net:'tly',tier:1});
  S.biz.push({id:'g',type:'game',name:'Lag Lords',city:'fra',bw:10,rate:100,mood:80,since:0,reqs:[]});S.day=60;compute();save(true)`;
const FIGHT = "(()=>{const a={id:'x1',city:'fra',tgt:'g',vec:'ntp',gbps:1,start:S.day,until:S.day+2,bh:false,carpet:false};wrNewAttack(a);S.ev.ddos=a;compute();runNow(ddosNewsRun());S.wr.pz=true;NOC.dirty=true})()";
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const pump = (G) => G.ev('NOC.sent=-1e9;nocPump(performance.now())');
const settle = async (ev, cond, what) => assert.ok(await until(() => ev(cond)), what || cond);
const click = (h, sel) => h.ev(`(()=>{const b=document.querySelector(${JSON.stringify(sel)});if(!b)return false;b.click();return true;})()`);

test('the War Room on the NOC window: looking around stays there, every change runs in the game', async (t) => {
  const b = browser();
  const G = load({ browser: b });
  G.ev(SETUP);
  assert.equal(G.ev('JSON.stringify(nocWr())'), 'null', 'no fight, no grades: nothing extra in the copy');
  const W = load({ browser: b, url: 'https://tests.invalid/?noc=' + G.ev('UI.slot') });
  t.after(() => { G.dom.window.close(); W.dom.window.close(); });
  await settle(W.ev, 'UI.started===true');
  assert.equal(W.ev("!!document.querySelector('#nwWar .nw-calm')"), true, 'between fights: the shift\'s status');
  G.ev(FIGHT); pump(G);
  await settle(W.ev, "!!document.querySelector('#nwWar .wrhead')", 'the fight shows on the wallboard');
  assert.equal(W.ev("$('wrBox').innerHTML"), '', 'the game\'s own panel stays empty here');
  assert.equal(W.ev("!!document.querySelector('#nwWar [data-act=\"wrClose\"]:not([data-args*=handover])')"), false, 'nothing to hide');
  // A tap builds the rule here, and only here.
  assert.ok(click(W, '#nwWar .wrrow'));
  assert.equal(W.ev('UI.wrB.m.join(" ")'), 'sport=123');
  assert.equal(G.ev('UI.wrB'), undefined);
  W.ev("ACT.wrPane({p:'rules'})");
  for (const c of ['fra', 'ams', 'lon']) assert.ok(click(W, `#nwWar [data-act="wrPlace"][data-args*="edge:${c}"]`), c);
  const s0 = W.ev('JSON.stringify(S.wrRules)');
  assert.ok(click(W, '#nwWar [data-act="wrDeploy"]'));
  assert.equal(W.ev('JSON.stringify(S.wrRules)'), s0, 'the copy is never changed');
  await settle(G.ev, 'wrRules().length===3', 'deployed in the game, at every place picked');
  await settle(W.ev, "document.querySelectorAll('#nwWar .wrrule').length===3", 'and back on the wallboard');
  // The console: typed here, run there, its output back here.
  W.ev("ACT.wrPane({p:'con'});$('wrIn').value='rules';$('wrIn').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))");
  await settle(G.ev, "(UI.wrCon||[]).some(l=>l.k==='in'&&l.t==='rules')", 'the line ran in the game');
  await settle(W.ev, "/noc&gt; |noc> /.test($('nwWar').querySelector('.wrcon').innerHTML)&&$('nwWar').querySelector('.wrcon').textContent.includes('rules')");
  // The clock and the hand-over are the game's.
  assert.ok(click(W, '#nwWar [data-act="wrPause"]'));
  await settle(G.ev, 'S.wr.pz===false');
  W.ev("ACT.wrArm({on:true})");
  assert.ok(click(W, '#nwWar [data-act="wrClose"][data-args*="handover"]'));
  await settle(G.ev, '!wrActive()', 'handed over');
  pump(G);
  await settle(W.ev, "!!document.querySelector('#nwWar .nw-calm [data-act=\"wrPost\"]')", 'the grade is on the wallboard');
  assert.deepEqual(W.errors, []); assert.deepEqual(G.errors, []);
});
})();

// ─── levels ───
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
test('Dumpster Fire brings Scrub Shift; a Dumpster Fire game started before keeps its name and its rules', () => {
  const { ev, errors } = load();
  ev("showTitle();ACT.titleStep({s:'co'});ACT.titleCo({k:'global'});ACT.titleStep({s:'lvl'});ACT.titleLv({l:'extreme'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();closeModal()");
  assert.deepEqual(JSON.parse(ev('JSON.stringify([S.rules.level,S.rules.mods.includes("scrubshift"),wrOn()])')), ['extreme', true, true]);
  // a save from before Scrub Shift joined the level: same level name, and no Scrub Shift added to a game whose rules are locked
  ev("const o=JSON.parse(JSON.stringify(S));o.rules.mods=o.rules.mods.filter(m=>m!=='scrubshift');S=migrate(o)");
  assert.deepEqual(JSON.parse(ev('JSON.stringify([S.rules.level,S.rules.mods.includes("scrubshift"),wrOn()])')), ['extreme', false, false]);
  // anything else that does not match stays Custom
  ev("const o=JSON.parse(JSON.stringify(S));o.rules.mods=['optics'];S=migrate(o)");
  assert.equal(ev('S.rules.level'), 'custom');
  assert.deepEqual(errors, []);
});
})();
