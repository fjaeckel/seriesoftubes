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
