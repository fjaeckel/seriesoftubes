// #513: an offer shows the same warnings in the Deals tab as in its city's panel: a cloud tenant's bundle, what it wants
// from you that you do not have yet, no slot left for it. Such an offer is not "ready to sign".
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function game(t, w = 360) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(`ACT.start({});ACT.charter({k:'hyper'});closeModal();S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;UI.speed=0;window.innerWidth=${w};` +
    "S.offers=[hsOffer('ent',S.home,10)];compute()");
  return h;
}
const deals = (h) => { h.ev("ACT.leftTab({t:'deals'})"); return h.dom.window.document.getElementById('leftBody'); };
const city = (h) => { h.ev("selectCity(S.home);UI.tab='cust';renderPanel()"); return h.dom.window.document.getElementById('panelBody'); };
const whys = (el) => [...el.querySelectorAll('.why')].map((x) => x.textContent.trim()).filter((x) => /Wants:|slot/i.test(x));

test('#513 a cloud tenant\'s wants show in the Deals tab as they do in the city, and it is not ready to sign', (t) => {
  const h = game(t);
  const wants = JSON.parse(h.ev('JSON.stringify(hsOfferWants(S.offers[0]))'));
  assert.ok(wants.length > 0, 'the tenant wants something you do not have');
  const inCity = whys(city(h)), inDeals = whys(deals(h));
  assert.ok(inCity.some((x) => x.includes(wants[0])), 'the city shows it');
  assert.deepEqual(inDeals, inCity, 'the Deals tab shows the same');
  assert.match(deals(h).querySelector('.dl-o').textContent, /☁️/, 'and what the bundle is');
  assert.equal(h.ev('dlSt(S.offers[0])'), 1, 'not ready to sign');
  assert.doesNotMatch(deals(h).querySelector('.dl-o').textContent, /Ready to sign/);
  assert.deepEqual(h.errors, []);
});

test('#513 no slot left: said in the Deals tab too, and Accept is refused there as well', (t) => {
  const h = game(t, 1280);
  // Every slot of the home region taken by tenants already signed.
  h.ev("const r=hsRgs()[0];for(let i=hsSlotsUsed(r);i<hsSlots(r);i++)S.biz.push({id:'t'+i,type:'cloud',city:r,rg:r,bw:1,rate:1,mood:90,name:'T'+i,p:['vm'],ck:'startup',reqs:[]});compute()");
  assert.equal(h.ev('hsSlotFree()'), false);
  assert.ok(whys(deals(h)).some((x) => x === h.ev("tr('hyper.no_slots')")));
  assert.equal(h.ev('dlSt(S.offers[0])'), 1);
  h.ev("document.querySelector('#leftBody .dl-o [data-act=\"accept\"]').click()");
  assert.equal(h.ev('S.offers.length'), 1, 'still an offer');
  assert.deepEqual(h.errors, []);
});

test('#513 a tenant with nothing missing is ready to sign, and a classic game\'s offers are unchanged', (t) => {
  const h = game(t);
  h.ev("hsOfferWants=()=>[];S.offers[0].reqs=[];compute()");
  assert.equal(h.ev('dlSt(S.offers[0])'), 2);
  assert.deepEqual(whys(deals(h)), []);
  const c = load();
  t.after(() => c.dom.window.close());
  c.ev("ACT.start({});closeModal();S.cash=1e9;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});compute();S.offers=[{id:'o1',city:'fra',name:'Test Co',type:'dia',bw:5,rate:600,reqs:[],exp:S.day+30}];compute()");
  assert.equal(c.ev("hsOfferNote(S.offers[0])"), '');
  assert.equal(c.ev('dlSt(S.offers[0])'), 2);
  assert.deepEqual(c.errors, []);
});
