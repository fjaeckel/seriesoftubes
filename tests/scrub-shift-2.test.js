// Scrub Shift (docs/scrub-shift.md): the War Room's screen with several fights, what it escapes, and when its clock stands.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const SETUP = `beginGame('Scrubbers','fra',{mode:'normal',preset:'oncall',rules:{mods:['scrubshift']}});if(UI.pendGame)ACT.pitchSkip();closeModal();
  S.cash=1e9;S.lvl=4;S.nextFail=S.nextEvent=1e9;S.stats.wrQ=1;UI.speed=1;
  for(const c of ['ams','lon'])ACT.buildPop({city:c});for(const [a,b] of [['fra','ams'],['ams','lon'],['lon','fra']]){UI.pending={a,b};ACT.buildLink({tier:1});}closeModal();
  for(const c of ['fra','ams','lon'])ACT.launchBB({city:c});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyTransit({city:'ams',net:'tng',tier:1});ACT.buyTransit({city:'lon',net:'tly',tier:1});
  S.biz.push({id:'g',type:'game',name:'Lag Lords',city:'fra',bw:10,rate:100,mood:80,since:0,reqs:[]});S.day=60;compute();
  const a={id:'x1',city:'fra',tgt:'g',vec:'ntp',gbps:1,start:S.day,until:S.day+2,bh:false,carpet:false};wrNewAttack(a);S.ev.ddos=a;compute();runNow(ddosNewsRun());`;
const SECOND = "(()=>{const a={id:'x2',city:'lon',tgt:'bb:lon',vec:'ntp',gbps:1,start:S.day,until:S.day+2,bh:false,carpet:false};wrNewAttack(a);S.ev.ddosMore.push(a);compute();runNow(ddosNewsRun());wrRender();})()";
const args = (ev, sel) => ev(`[...document.querySelectorAll(${JSON.stringify(sel)})].map(b=>JSON.parse(b.dataset.args))`);

test('with two fights, every switch and quick command names the fight it is drawn for, and the hand-over only that one', () => {
  const { ev, errors } = load();
  ev(SETUP); ev("S.scrubs=[{city:'fra',tier:0}]"); ev(SECOND);
  assert.equal(ev('S.wr.f.length'), 2);
  // The NOC window draws fight B while the game tab shows A: its buttons must still act on B.
  ev("UI.wrTab='x1';UI.wrPane='rules';UI.wrArm=true;document.body.insertAdjacentHTML('beforeend','<div id=\"tB\">'+wrHtml(wrFight('x2'),false,true)+'</div>')");
  for (const act of ['wrRtbh', 'wrDivert', 'wrKnob']) {
    const a = args(ev, `#tB [data-act="${act}"]`);
    assert.ok(a.length && a.every((x) => x.id === 'x2'), act);
  }
  assert.ok(args(ev, '#tB [data-act="wrClose"]').every((x) => x.id === 'x2'), 'hand over this fight');
  ev("UI.wrPane='con';$('tB').innerHTML=wrHtml(wrFight('x2'),false,true)");
  const q = args(ev, '#tB [data-act="wrCmd"]');
  assert.ok(q.length && q.every((x) => x.id === 'x2'), 'quick commands');
  // And they act on it: RTBH from B's drawing, with A on show.
  ev("UI.wrPane='rules';$('tB').innerHTML=wrHtml(wrFight('x2'),false,true);document.querySelector('#tB [data-act=\"wrRtbh\"]').click()");
  assert.ok(ev("wrFight('x2').rt>=0&&wrFight('x1').rt<0"));
  assert.deepEqual(errors, []);
});

test('the console keeps what you are typing, and its focus, while a second fight starts and ends', () => {
  const { ev, errors } = load();
  ev(SETUP);
  ev("ACT.wrOpen({});ACT.wrPane({p:'con'});window._in=$('wrIn');_in.value='acl fra drop sport=123';_in.focus()");
  ev(SECOND);
  assert.equal(ev('!!document.querySelector("#wrBox .wrfights:not([hidden])")'), true, 'the fights get tabs');
  assert.equal(ev("$('wrIn')===_in&&_in.value"), 'acl fra drop sport=123');
  assert.equal(ev('document.activeElement===_in'), true);
  ev("wrResolve(wrFight('x2'),true);UI._wrPm=(UI.wrDone||[])[0];wrRender()");
  assert.equal(ev('S.wr.f.length'), 1);
  assert.equal(ev("$('wrIn')===_in&&_in.value"), 'acl fra drop sport=123');
  assert.equal(ev('document.activeElement===_in'), true);
  assert.deepEqual(errors, []);
});

test('what the player typed is escaped where it is drawn, and a console line\'s kind is one of three', () => {
  const { ev, errors } = load();
  ev(SETUP);
  ev("ACT.wrOpen({});ACT.wrPane({p:'con'});ACT.wrCmd({line:'host drop len>abc'})");
  const con = ev("document.querySelector('#wrBox .wrcon').textContent");
  assert.match(con, /Can't read the match len>abc\./);
  ev("ACT.wrPane({p:'rules'});$('wrMatchIn').value='len>abc';ACT.wrMatchAdd()");
  assert.equal(ev("document.querySelector('#wrBox .wrmsg').textContent"), "Can't read the match len>abc.");
  // The NOC window's copy of the console: only the three kinds, never a class from elsewhere.
  ev("nocWrState({con:[{k:'out\" onclick=\"x',t:'a'},{k:'err',t:'b'}]})");
  assert.equal(ev("UI.wrCon.map(l=>l.k).join(',')"), 'err');
  ev("UI.wrCon=[{k:'x\" y',t:'c'}];ACT.wrPane({p:'con'})");
  assert.equal(ev("document.querySelector('#wrBox .wrcon>div').className"), 'out');
  assert.deepEqual(errors, []);
});

test('a paused game shows the fight paused, with a way to play on; an agent\'s clock leaves no clock buttons', () => {
  for (const w of [1280, 360]) {
    const { ev, errors } = load();
    ev(`innerWidth=${w};innerHeight=${w > 400 ? 800 : 740}`);
    ev(SETUP); ev('ACT.wrOpen({});UI.wrPeek=false;wrRender()');
    assert.equal(ev("!!document.querySelector('#wrBox .wrgp')"), false, 'running: no notice');
    ev('UI.speed=0;renderHUD()');
    assert.equal(ev("!!document.querySelector('#wrBox .wrgp')"), true, `${w}: says the game is paused`);
    assert.equal(ev("!!document.querySelector('#wrBox .wrctl .wrspd')"), false, `${w}: no running clock on a phone`);
    ev("document.querySelector('#wrBox .wrgp').click()");
    assert.equal(ev('UI.speed>0'), true, 'one tap plays on');
    assert.equal(ev("!!document.querySelector('#wrBox .wrgp')"), false);
    // A window over the game holds its clock too.
    ev("openModal('<p>hi</p>');wrRender()");
    assert.equal(ev("!!document.querySelector('#wrBox span.wrgp')"), true, 'held by a window');
    ev('closeModal();UI.clockLocked=true;wrRender()');
    assert.equal(ev("document.querySelectorAll('#wrBox .wrctl [data-act=\"wrSpeed\"],#wrBox .wrctl [data-act=\"wrPause\"]').length"), 0);
    assert.deepEqual(errors, []);
  }
});

test('clues follow the fight: the flood of the moment, what is unusual, where a filter is missing, and what a rule would hit', () => {
  const { ev, errors } = load();
  ev(SETUP); ev("{const f=wrFight();f.tut=0;f.at.nx=1e9;for(const e of f.x.ex)e.cap=1e6;wrTick(1);ACT.wrOpen({})}");
  const clue = () => ev('wrClue(wrFight())');
  const rule = (where, conds) => ev(`wrRuleAdd(wrFight(),{where:'${where}',act:'drop',conds:'${conds}'})`);
  // The reflector's port stands out against an ordinary day; the high ports real clients use do not.
  const top = ev("wrTop(wrFight(),'sport')");
  const ntp = top.find((x) => x.v === '123'), eph = top.find((x) => x.v === 'eph');
  assert.ok(ntp.amount > 100 * ntp.usual && Math.abs(eph.amount / eph.usual - 1) < 0.01);
  assert.equal(clue().fld, 'sport');
  assert.ok(ev("!!document.querySelector('#wrBox .wrclue [data-act=\"wrField\"]')"), 'a tap goes to the field');
  // One POP covered: the clue names the ones left open, and only those. All covered: it holds.
  rule('edge:fra', 'sport=123 dst=pfx'); ev('wrTick(5)');
  assert.match(clue().where, /Amsterdam, London|London, Amsterdam/); assert.doesNotMatch(clue().where, /Frankfurt/);
  for (const c of ['ams', 'lon']) rule('edge:' + c, 'sport=123 dst=pfx');
  ev('wrTick(5)');
  assert.equal(clue().ok, true);
  // New tactics: the name and the field follow. GRE has no ports, so its row makes no match of them.
  ev("{const f=wrFight();f.cs=wrVecComps(f,'gre',f.g0);wrTick(1);renderAll()}");
  assert.equal(clue().fld, 'proto');
  assert.match(ev("document.querySelector('#wrBox .wrhead .eyebrow').textContent"), /GRE/);
  assert.equal(ev("wrTop(wrFight(),'sport').find(x=>x.v==='-').insert"), null);
  // The preview: precise, scoped, and sloppy.
  const pv = (m) => ev(`wrPreview(wrFight(),{w:['edge:fra'],m:'${m}'.split(' ')})`);
  assert.equal(pv('proto=gre').a, 1); assert.equal(pv('proto=gre').u, 0);
  assert.ok(pv('proto=udp').u > 0.5 && pv('proto=udp').o > 0.2); assert.equal(pv('proto=udp dst=pfx').o, 0);
  // A full port comes before any edge filter: upstream where the carrier sells it (Amsterdam's does).
  ev("{const f=wrFight();S.wrRules=[];for(const e of f.x.ex)if(e.c==='ams')e.cap=e.lg+1;wrTick(1)}");
  assert.equal(clue().where, ev("tr('wr.clue_port_fs',{x:'ams-t1'})"));
  // Rules at the scrubber see nothing until the traffic is diverted there.
  ev("S.scrubs=[{city:'fra',tier:0}];wrFight().x.sc=[{c:'fra',g:1e5}]"); rule('scrub', 'proto=gre'); ev('wrTick(3)');
  assert.equal(clue().where, ev("tr('wr.clue_divert')"));
  assert.deepEqual(errors, []);
});

test('a rule deployed after a wrong one was deleted does its own job, under its own number', () => {
  const { ev, errors } = load();
  ev(SETUP); ev('wrFight().at.nx=1e9');
  const add = (m) => ev(`['fra','ams','lon'].map(c=>wrRuleAdd(wrFight(),{where:'edge:'+c,act:'drop',conds:'${m}'}).id)`);
  const wrong = add('sport=53'); ev('wrTick(5)');
  ev(`for(const id of ${JSON.stringify(wrong)})wrRuleDel(id)`);ev('delete S.wr.rid');ev("S.wrRules=[{id:9,w:'edge:fra',a:'drop',v:0,c:[{f:'sport',op:'=',v:19}],on:0}];wrRuleDel(9)");
  assert.ok(add('sport=123').every((id) => !wrong.includes(id) && id !== 9), 'a number is not reused, not even a standing rule\'s');
  ev('wrTick(5)');
  assert.ok(ev('wrStatus(wrFight()).tf') > 0.9, 'the right rule filters');
  assert.deepEqual(errors, []);
});

test('clues hold up in the awkward cases: a carpet under RTBH, one sloppy rule at every POP, SYN volume, half a match, no scrubber', () => {
  const { ev, errors } = load();
  ev(SETUP); ev("{const f=wrFight();f.tut=0;f.at.nx=1e9;for(const e of f.x.ex)e.cap=1e6;wrTick(1)}");
  const where = () => ev('wrClue(wrFight()).where'), t = (l, v = {}) => ev(`tr('${l}',${JSON.stringify(v)})`);
  const all = (m) => ev(`['fra','ams','lon'].map(c=>wrRuleAdd(wrFight(),{where:'edge:'+c,act:'drop',conds:'${m}'}).id)`);
  const flood = (v, x = 1) => ev(`{const f=wrFight();S.wrRules=[];f.cs=wrVecComps(f,'${v}',f.g0*${x});wrTick(1)}`);
  // The blackhole keeps the customer dark whatever the flood does.
  ev("wrMut(wrFight(),'carpet');wrSet(wrFight(),'rtbh',true);wrTick(11)");
  assert.equal(where(), t('wr.clue_rtbh'));
  ev("wrSet(wrFight(),'rtbh',false)");
  // Copies of a sloppy rule share the damage; one of them is still named.
  const ids = all('sport=443'); all('sport=123'); ev('wrTick(5)');
  assert.ok(ids.some((id) => where() === t('wr.clue_fp', { id })));
  // Half of a random source port is the answer the ACK clue hints at.
  flood('ack'); all('proto=tcp sport<32768 dst=pfx'); ev('wrTick(5)');
  assert.equal(where(), '');
  // SYN cookies on, what is left is volume: a place to filter again.
  flood('syn'); ev("wrSet(wrFight(),'syncookies',true);wrTick(4)");
  assert.equal(ev('wrClue(wrFight()).what'), t('wr.clue_syn_volume')); assert.match(where(), /Frankfurt/);
  // A scrub rule left from another day, and no scrubber now: no advice to divert. A peer that ignores RTBH: none to blackhole.
  flood('ntp'); ev("S.wrRules=[{id:90,w:'scrub',a:'drop',v:0,c:[{f:'sport',op:'=',v:123}],on:0}]");
  assert.match(where(), /Frankfurt/);
  ev("for(const e of wrFight().x.ex)Object.assign(e,{cap:e.lg+1,fs:0,t1:0,rl:1})");
  assert.match(where(), /RTBH/); assert.equal(where(), t('wr.clue_port_lost', { x: /\w+-t\d/.exec(where())[0] }));
  assert.deepEqual(errors, []);
});
