const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = (ev, mods) => ev(`beginGame('Lifeline','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e12;S.lvl=LEVELS.length;ACT.buildPop({city:'ams'});S.links.push({id:'w1',a:'fra',b:'ams',kind:'wave',tier:0,km:450,mo:1,mult:1,cable:null,sub:false});compute()`);

test('Lifeline keeps the home POP: no action, sheet row or button can decommission it', () => {
  const { ev, dom, errors } = load();
  start(ev, ['lifeline']);
  ev("UI.decom=new Set(['fra']);ACT.decomGo()");
  assert.equal(ev("!!S.pops.fra"), true, 'the home POP survives a direct decommission');
  ev("ACT.decomOpen({city:'fra'})");
  assert.equal(ev('UI.decom.size'), 0, 'opening the sheet for home selects nothing');
  ev("ACT.decomToggle({city:'fra'})");
  assert.equal(ev('UI.decom.size'), 0, 'the home row cannot be ticked');
  const doc = dom.window.document;
  assert.equal(doc.querySelector('#modal [data-act="decomToggle"][data-args*="fra"]').disabled, true, 'the home checkbox is disabled');
  ev("UI.decom=new Set(['fra','ams']);ACT.decomGo()");
  assert.deepEqual(JSON.parse(ev('JSON.stringify(Object.keys(S.pops).sort())')), ['fra'], 'the other POPs in the same pick still go');
  ev("closeModal();UI.sel='fra';UI.tab='links';renderPanel()");
  assert.equal(doc.querySelector('[data-act="decomOpen"][data-args*="fra"]'), null, 'the city panel has no decommission button for home');
  assert.deepEqual(errors, []);
});

test('Lifeline: a POP with no live path to home serves 0%, and service returns with the path', () => {
  const { ev, errors } = load();
  start(ev, ['lifeline']);
  assert.deepEqual(JSON.parse(ev('JSON.stringify(R.untethered)')), {}, 'a linked POP is not cut off');
  ev("S.links=[];compute()");
  assert.equal(ev("R.untethered.ams"), 1);
  assert.equal(ev("sfOf(R,'ams')"), 0);
  assert.equal(ev("R.untethered.fra"), undefined, 'home itself is never cut off');
  ev("S.links.push({id:'w2',a:'fra',b:'ams',kind:'wave',tier:0,km:450,mo:1,mult:1,cable:null,sub:false});compute()");
  assert.equal(ev("R.untethered.ams"), undefined);
  ev("S.links.find(l=>l.id==='w2').cut=S.day+3;compute()");
  assert.equal(ev("sfOf(R,'ams')"), 0, 'a cut link isolates it too');
  ev("S.links.find(l=>l.id==='w2').cut=0;S.pops.fra.down=S.day+2;compute()");
  assert.deepEqual(JSON.parse(ev('JSON.stringify(R.untethered)')), {}, 'a home that is itself down cuts no one off');
  assert.deepEqual(errors, []);
});

test('Lifeline: a cut-off POP with its own transit puts nothing on it and counts as unserved everywhere', () => {
  const { ev, errors } = load();
  start(ev, ['lifeline']);
  ev("ACT.launchBB({city:'ams'});const n=Object.keys(NET).find(k=>sellsAt(NET[k],'ams'));ACT.buyTransit({city:'ams',net:n,tier:0});compute()");
  assert.ok(ev('R.egT.t||0') > 0, 'linked to home, Amsterdam uses its transit');
  ev("S.links=[];compute()");
  assert.equal(ev('R.untethered.ams'), 1);
  assert.ok(ev('R.cityDem.ams') > 0, 'people there still want traffic');
  assert.equal(ev('R.citySrv.ams'), 0, 'none of it is served');
  assert.equal(ev("R.useT[S.transit.find(t=>t.city==='ams').id]||0"), 0, 'the transit port carries nothing');
  assert.ok(ev('R.served') < ev('R.demand') - ev('R.cityDem.ams') + 1e-6, 'the traffic bar does not count it');
  assert.equal(ev('R.rev.eyeballs'), 0, 'and no one pays for it');
  assert.deepEqual(errors, []);
});

test('Lifeline: circuits and fiber leases between POPs cut off from home pay nothing until the island joins home', () => {
  const { ev, errors } = load();
  start(ev, ['lifeline']);
  // Amsterdam and Paris linked to each other only: an island without Frankfurt.
  ev(`ACT.buildPop({city:'par'});S.links=[{id:'ap',a:'ams',b:'par',kind:'wave',tier:0,km:430,mo:1,mult:1,cable:null,sub:false,ready:0}];
    S.biz.push({id:'c1',type:'l2vpn',name:'Circuit',city:'ams',city2:'par',bw:1,rate:500,reqs:[],route:'normal',mood:100,since:0});
    S.biz.push({id:'f1',type:'dfpair',name:'Pair',city:'ams',city2:'par',link:'ap',bw:1,rate:500,reqs:[],mood:100,since:0});compute()`);
  assert.equal(ev('R.untethered.ams'), 1);
  assert.equal(ev("R.l2.c1||0"), 0, 'the circuit is not carried');
  assert.equal(ev("bizSf(S.biz.find(b=>b.id==='c1'))"), 0);
  assert.equal(ev("bizSf(S.biz.find(b=>b.id==='f1'))"), 0, 'the fiber lease counts as down');
  assert.equal(ev('R.rev.business'), 0, 'neither pays');
  assert.match(ev("bizWhy(S.biz.find(b=>b.id==='c1')).join(' ')"), new RegExp(ev("tr('city_panel.lifeline_cut_off')")), 'the customer list says why');
  ev("S.links.push({id:'fa',a:'fra',b:'ams',kind:'wave',tier:0,km:450,mo:1,mult:1,cable:null,sub:false,ready:0});compute()");
  assert.equal(ev('R.untethered.ams'), undefined);
  assert.equal(ev("R.l2.c1"), 1, 'joined to home, the circuit is carried in full');
  assert.equal(ev("bizSf(S.biz.find(b=>b.id==='f1'))"), 1);
  assert.ok(ev('R.rev.business') > 0);
  assert.deepEqual(errors, []);
});

test('Without Lifeline, home can be decommissioned and a disconnected POP is not zeroed', () => {
  const { ev, errors } = load();
  start(ev, []);
  ev("S.links=[];compute()");
  assert.equal(ev('R.untethered'), undefined, 'other games carry no Lifeline results at all');
  assert.equal(ev("sfOf(R,'ams')"), 1, 'a disconnected POP is not zeroed');
  ev("UI.decom=new Set(['fra']);ACT.decomGo()");
  assert.equal(ev("!!S.pops.fra"), false);
  assert.deepEqual(errors, []);
});
