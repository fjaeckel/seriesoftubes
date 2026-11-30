// The NOC dashboard's customer list shows how much bandwidth each customer buys and sorts by it.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const setup = () => {
  const r = load();
  r.ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=6;S.offers=[];S.nextFail=S.nextEvent=1e6;if(!S.pops.fra)ACT.buildPop({city:'fra'})");
  r.ev(`S.biz=[{id:'c1',type:'dia',name:'Small Co',city:'fra',bw:2,rate:600,mood:90,since:0},
    {id:'c2',type:'isp',name:'Big ISP',city:'fra',bw:400,rate:15,mood:50,since:0},
    {id:'c3',type:'host',name:'Mid Host',city:'fra',bw:40,rate:60,mood:70,since:0}];compute();
    window.innerWidth=1280;UI.dtab='cust';UI.kf={};UI.custSort=null;$('dash').hidden=false;renderDash();`);
  return r;
};
const names = (ev) => JSON.parse(ev("JSON.stringify([...document.querySelectorAll('#custSec .row .nm')].map(e=>e.firstChild.textContent.trim()))"));

test('customer rows show their bandwidth', () => {
  const { ev, errors } = setup();
  const txt = ev("document.getElementById('custSec').textContent");
  assert.match(txt, /400 Gbps/);
  assert.match(txt, /40\.0 Gbps/);
  assert.match(txt, /2\.0 Gbps/);
  assert.deepEqual(errors, []);
});

test('the customer list sorts by bandwidth, biggest first, and flips on a second tap', () => {
  const { ev, errors } = setup();
  assert.equal(ev("!!document.querySelector('#custSec [data-act=\"custSort\"][data-args=\\'{\"k\":\"bw\"}\\']')"), true, 'a Bandwidth sort button');
  ev("ACT.custSort({k:'bw'})");
  assert.deepEqual(names(ev), ['Big ISP', 'Mid Host', 'Small Co']);
  ev("ACT.custSort({k:'bw'})");
  assert.deepEqual(names(ev), ['Small Co', 'Mid Host', 'Big ISP']);
  assert.equal(ev("bizGbps({type:'sdwan',bw:5,sites:['fra','ams','lon']})"), 15, 'SD-WAN counts every site');
  assert.deepEqual(errors, []);
});
