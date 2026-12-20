// Panels, folds, toasts, settings, help, search and the phone layouts. (part 2 of 3)
// One block per area, each in a function of its own so their names never clash.

// ─── audio-early ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A stand-in for the browser's AudioContext: starts suspended, like one made before any tap.
const fake = "window.AudioContext=function(){FAKE_AC.made++;this.state='suspended';this.currentTime=0;this.destination={};this.resume=()=>{FAKE_AC.resumed++;this.state='running';return Promise.resolve();};" +
  "this.createOscillator=()=>({frequency:{},connect:(g)=>g,start(){},stop(){}});this.createGain=()=>({gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect:(d)=>d});};window.FAKE_AC={made:0,resumed:0};AC=null;";

test('the audio context is made ahead of the first tap, and the tap only wakes it', () => {
  const { ev, errors } = load();
  ev(fake + "UI.muted=false;audioEarly()");
  assert.equal(ev("FAKE_AC.made"), 1, 'made a moment after loading');
  assert.equal(ev("AC.state"), 'suspended', 'and silent until a tap');
  ev("audioInit()");
  assert.equal(ev("FAKE_AC.made"), 1, 'the tap does not make another');
  assert.equal(ev("FAKE_AC.resumed"), 1, 'it wakes the one there is');
  ev("audioInit()");
  assert.equal(ev("FAKE_AC.resumed"), 1, 'a running one is left alone');
  assert.deepEqual(errors, []);
});

test('muted players get no audio context until they tap, as before', () => {
  const { ev, errors } = load();
  ev(fake + "UI.muted=true;audioEarly()");
  assert.equal(ev("FAKE_AC.made"), 0);
  ev("audioInit()");
  assert.equal(ev("FAKE_AC.made"), 1, 'a tap still makes one, so unmuting later plays sound');
  assert.deepEqual(errors, []);
});

test('a refused resume is caught, not an unhandled rejection', async () => {
  const { ev, errors } = load();
  ev(fake + "UI.muted=false;audioEarly();AC.resume=()=>Promise.reject(new Error('not allowed'))");
  ev("audioInit()");
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(errors, []);
});
})();

// ─── bank-ux ───────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The bank: offers compare at a glance (amount, monthly, what they cost on top, term, rate, the catch), cheapest first,
// the cheapest whose conditions you already keep marked as the best deal; running loans show how far along they are; the credit rating explains itself behind "?".
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function game(t, w = 1440) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(`ACT.start({});closeModal();UI.speed=0;S.nextFail=S.nextEvent=1e9;S.loanOffers=[];S.loans=[];S.cash=2e6;window.innerWidth=${w};`);
  return h;
}
// An offer as spawnLoanOffer() makes it, from a bank picked here, with fixed terms.
const offer = (ev, id, bank, o) => ev(`S.loanOffers.push(Object.assign({id:'${id}',bank:'${bank}',amount:1e6,exp:S.day+20,covs:BANKS['${bank}'].covs.slice()},${JSON.stringify(o)}))`);
const card = (ev) => ev("$('bankCard')");
const q = (ev, sel) => ev(`[...document.querySelectorAll('#bankCard ${sel}')].map(e=>e.textContent.trim())`);

test('offers are compact cards: cheapest first and marked, with monthly, cost on top, term and rate side by side', (t) => {
  const { ev, errors } = game(t);
  offer(ev, 'dear', 'rev', { apr: 0.2, term: 12, pay: Math.round(1e6 * 0.2 / 12 / (1 - Math.pow(1 + 0.2 / 12, -12))) });
  offer(ev, 'cheap', 'spk', { apr: 0.05, term: 24, pay: Math.round(1e6 * 0.05 / 12 / (1 - Math.pow(1 + 0.05 / 12, -24))) });
  offer(ev, 'vult', 'vult', { share: 0.12 });
  offer(ev, 'bal', 'balloon', { apr: 0.12, term: 12, pay: 0, model: 'balloon' });
  ev('S.ixp.stg=1;ACT.bank({})');
  const ids = JSON.parse(ev("JSON.stringify([...document.querySelectorAll('#bankCard .boffer [data-act=\"takeLoan\"]')].map(b=>JSON.parse(b.dataset.args).id))"));
  assert.deepEqual(ids, ['cheap', 'dear', 'bal', 'vult'], 'cheapest for what it lends first; a share of revenue forever last');
  assert.equal(ev("document.querySelectorAll('#bankCard .boffer.best').length"), 1);
  assert.match(q(ev, '.boffer.best')[0], /Spätzle-Sparkasse/);
  assert.match(q(ev, '.boffer.best')[0], /Best deal/);
  const facts = q(ev, '.boffer.best .bf');
  assert.equal(facts.length, 4);
  assert.match(facts.join('|'), /Monthly.*\|Cost\+\$.*\|Term24 mo\|Rate5\.0%/);
  assert.equal(ev(`offerCost(S.loanOffers.find(o=>o.id==='cheap'))`), ev("(o=>o.pay*24-1e6)(S.loanOffers.find(o=>o.id==='cheap'))"));
  // The catch: what comes with the money besides the rate, as tags; and the conditions.
  const bal = q(ev, '.boffer').find(t => /Ballooney/.test(t));
  assert.match(bal, /Nothing to pay until the end/);
  assert.match(bal, /then about \$1\.1\dM at once/);
  assert.match(q(ev, '.boffer').find(t => /Vultures/.test(t)), /12% of revenue, forever/);
  assert.deepEqual(errors, []);
});

test('an offer whose conditions you break today says so on the card, and is not the best deal', (t) => {
  const { ev, errors } = game(t);
  offer(ev, 'cheap', 'spk', { apr: 0.05, term: 24, pay: Math.round(1e6 * 0.05 / 12 / (1 - Math.pow(1 + 0.05 / 12, -24))) });
  offer(ev, 'dear', 'rev', { apr: 0.2, term: 12, pay: Math.round(1e6 * 0.2 / 12 / (1 - Math.pow(1 + 0.2 / 12, -12))) });
  ev('delete S.ixp.stg;ACT.bank({})');
  assert.match(q(ev, '.boffer')[0], /1 condition broken now/);
  assert.match(q(ev, '.boffer')[0], /Spätzle/, 'still listed first: it is the cheapest');
  assert.match(q(ev, '.boffer.best')[0], /Revoloot/, 'the best deal is the cheapest you can take as you are');
  // Every offer breaks something: nothing is marked.
  ev("S.loanOffers=S.loanOffers.filter(o=>o.id==='cheap');S.loanOffers.push(Object.assign({},S.loanOffers[0],{id:'c2'}));UI._bh=null;renderBank()");
  assert.equal(ev("document.querySelectorAll('#bankCard .boffer.best').length"), 0);
  // The deadline is never cut off: it comes before the bank's blurb.
  const meta = ev("document.querySelector('#bankCard .boffer .bblurb').textContent");
  assert.ok(meta.indexOf('offer ends in') < meta.indexOf(ev("BANKS.spk.blurb")));
  assert.deepEqual(errors, []);
});

test('no offers: the empty state says when banks call', (t) => {
  const { ev } = game(t);
  assert.match(ev("(ACT.bank({}),$('bankCard').textContent)"), /Banks call about once every 40 days/);
  ev('S.cash=6e8;ACT.bank({})');
  assert.match(ev("$('bankCard').textContent"), /The banks have stopped calling/);
});

test('a running loan: how much is repaid as a bar, kept conditions folded, early repay still two taps', (t) => {
  const { ev, errors } = game(t);
  offer(ev, 'l1', 'spk', { apr: 0.05, term: 24, pay: 44000 });
  ev("S.ixp.stg=1;ACT.takeLoan({id:'l1'});const l=S.loans[0];l.bal=l.amount*0.4;ACT.bank({})");
  assert.match(q(ev, '.bloan')[0], /60% repaid/);
  assert.equal((q(ev, '.bloan')[0].match(/\$400k/g) || []).length, 1, 'what is still owed is said once');
  assert.equal(ev("document.querySelector('#bankCard .bloan .bprog .bar i').style.width"), '60%');
  assert.match(q(ev, '.bloan .bcovs')[0], /2 conditions kept/);
  assert.equal(ev("document.querySelectorAll('#bankCard .bloan .bcov').length"), 0, 'kept conditions fold away');
  ev("document.querySelector('#bankCard .bloan .bcovs').click()");
  assert.equal(ev("document.querySelectorAll('#bankCard .bloan .bcov').length"), 2);
  // A broken one shows by itself.
  ev("delete S.ixp.stg;ACT.bank({})");
  assert.ok(ev("document.querySelectorAll('#bankCard .bloan .bcov').length") > 0);
  ev("ACT.repayLoan({id:'l1'})");
  assert.equal(ev('S.loans.length'), 1, 'repaying costs money: it still asks first');
  ev("ACT.repayLoan({id:'l1'})");
  assert.equal(ev('S.loans.length'), 0);
  assert.deepEqual(errors, []);
});

test('the credit rating explains itself behind "?"', (t) => {
  const { ev, errors } = game(t);
  ev('S.loanStrikes=2;ACT.bank({})');
  assert.equal(ev("document.querySelectorAll('#bankCard .bwhy').length"), 0);
  ev("document.querySelector('#bankCard .btiles .hb').click()");
  const why = ev("$('bankCard').querySelector('.bwhy').textContent");
  assert.match(why, /Making a profit/);
  assert.match(why, /2 bank penalties on your record/);
  assert.match(why, /from AA up you can call the bank/);
  assert.equal(ev("document.querySelector('#bankCard .btiles .hb').getAttribute('aria-expanded')"), 'true');
  ev('ACT.bankClose();ACT.bank({})');
  assert.equal(ev("document.querySelectorAll('#bankCard .bwhy').length"), 0, 'it starts folded again');
  assert.deepEqual(errors, []);
});
})();

// ─── chart-legend ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.nextFail=1e9;S.nextEvent=1e9;S.hist=[];for(let d=1;d<=40;d++)S.hist.push({d,dem:100+d,srv:90+d,c:10,p:20,ix:30,t:40+d,l2:5,rev:1000+d*10,cost:900+d*5})";
const dash = ev => ev("(renderDash(),$('dash').innerHTML)");

test('NOC legend entries hide and show a series, and the scale follows the rest', () => {
  const { ev, errors } = load();
  ev(start); ev("$('dash').hidden=false");
  let h = dash(ev);
  assert.match(h, /data-ch="traffic"/);
  assert.match(h, /data-ch="money"/);
  assert.equal((h.match(/class="lg"/g) || []).length, 8, 'six traffic entries and two money ones, all on');
  const stacked = html => (html.match(/fill-opacity="\.85"/g) || []).length;
  assert.equal(stacked(h), 5);
  ev("ACT.chartToggle({c:'traffic',k:'t'})");
  h = ev("$('dash').innerHTML");
  assert.equal(stacked(h), 4, 'transit is gone from the stack');
  assert.match(h, /class="lg off" aria-pressed="false"[^>]*data-args="[^"]*&quot;k&quot;:&quot;t&quot;/);
  ev("ACT.chartToggle({c:'traffic',k:'ix'})");
  assert.equal(stacked(ev("$('dash').innerHTML")), 3, 'several at once');
  ev("ACT.chartToggle({c:'traffic',k:'t'})");
  assert.equal(stacked(ev("$('dash').innerHTML")), 4, 'a second click brings it back');
  // Hiding the last visible series shows everything again instead of an empty chart.
  ev("UI.chartOff={}");
  for (const k of ['c', 'p', 'ix', 'l2', 'dem']) ev(`ACT.chartToggle({c:'traffic',k:'${k}'})`);
  assert.equal(stacked(ev("$('dash').innerHTML")), 1, 'only transit left');
  ev("ACT.chartToggle({c:'traffic',k:'t'})");
  assert.equal(stacked(ev("$('dash').innerHTML")), 5);
  // Nonsense is ignored, and the other chart is untouched.
  ev("ACT.chartToggle({c:'nope',k:'t'});ACT.chartToggle({c:'money',k:'zzz'})");
  assert.equal(ev("JSON.stringify(UI.chartOff.money||{})"), '{}');
  assert.deepEqual(errors, []);
});

test('hovering a NOC chart shows the day and every visible series; leaving hides it', () => {
  const { ev, dom, errors } = load();
  const doc = dom.window.document;
  ev(start); ev("$('dash').hidden=false;renderDash()");
  const svg = doc.querySelector('svg.chart[data-ch="traffic"]');
  svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 600, height: 180, right: 600, bottom: 180 });
  const move = (t, x) => t.dispatchEvent(new dom.window.MouseEvent('pointermove', { clientX: x, clientY: 60, bubbles: true }));
  move(svg, 50 + 542);   // the right edge of the plot: the newest day
  const tip = doc.querySelector('.chtip');
  assert.ok(tip && !tip.hidden, 'tooltip appears');
  assert.match(tip.textContent, /Y1 · /);
  assert.match(tip.textContent, /Transit/);
  assert.match(tip.textContent, /Demand/);
  assert.match(tip.textContent, /Total/);
  assert.equal(tip.textContent.includes('80.0 Gbps'), true, 'newest transit 40+40 Gbps');
  ev("ACT.chartToggle({c:'traffic',k:'t'})");
  move(doc.querySelector('svg.chart[data-ch="traffic"]'), 50);
  assert.doesNotMatch(tip.textContent, /Transit/, 'hidden series are left out');
  assert.match(tip.textContent, /Gbps/);
  move(doc.body, 10);
  assert.equal(tip.hidden, true, 'moving away hides it');
  assert.deepEqual(errors, []);
});

test('the "how it arrives" bars on the Traffic tab show the same tip with each way in and its share', () => {
  const { ev, dom, errors } = load();
  const doc = dom.window.document;
  ev("ACT.start({});S.cash=1e8;S.nextFail=1e9;S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});compute();UI.dtab='traffic';$('dash').hidden=false;renderDash()");
  const bars = [...doc.querySelectorAll('.mix[data-mix]')].filter(b => Object.keys(JSON.parse(b.dataset.mix)).length);
  assert.ok(bars.length, 'a network with traffic has a bar');
  assert.equal(bars[0].hasAttribute('title'), false, 'no plain browser tooltip next to ours');
  assert.match(bars[0].getAttribute('aria-label'), /Gbps/);
  bars[0].dispatchEvent(new dom.window.MouseEvent('pointermove', { clientX: 100, clientY: 100, bubbles: true }));
  const tip = doc.querySelector('.chtip');
  assert.ok(tip && !tip.hidden);
  assert.match(tip.textContent, /Transit.*Gbps · \d+%/);
  assert.equal(doc.querySelector('.chcur').hidden, true, 'no cursor line for a bar');
  doc.body.dispatchEvent(new dom.window.MouseEvent('pointermove', { clientX: 5, clientY: 5, bubbles: true }));
  assert.equal(tip.hidden, true);
  assert.deepEqual(errors, []);
});

test('the Traffic tab legend picks which ways in count, and the table follows', () => {
  const { ev, dom, errors } = load();
  const doc = dom.window.document;
  ev("ACT.start({});S.cash=1e8;S.nextFail=1e9;S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyIx({city:'fra',tier:1,signed:true});ACT.rs({city:'fra'});compute();UI.dtab='traffic';$('dash').hidden=false;renderDash()");
  const rows = () => doc.querySelectorAll('.tbl tbody tr').length;
  const kinds = () => new Set([...doc.querySelectorAll('.tbl .mix[data-mix]')].flatMap(b => Object.keys(JSON.parse(b.dataset.mix))));
  const all = rows();
  assert.ok(kinds().has('t'), 'transit carries something');
  assert.equal(doc.querySelectorAll('.legend .lg').length, 4, 'one entry per way in');
  ev("ACT.chartToggle({c:'mix',k:'t'})");
  assert.equal(kinds().has('t'), false, 'transit is out of every bar');
  assert.ok(rows() < all, 'networks that only came in over transit are gone');
  assert.equal(doc.querySelectorAll('.legend .lg.off').length, 1);
  ev("ACT.chartToggle({c:'mix',k:'t'})");
  assert.equal(rows(), all, 'switching it back restores the table');
  assert.deepEqual(errors, []);
});
})();

// ─── find-city ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const start = "ACT.start({});S.nextFail=1e9;S.nextEvent=1e9";

test('find a city by its name, without accents, by country or by its exchange (#218)', () => {
  const { ev, errors } = load();
  ev(start);
  const find = q => ev(`findCities(${lit(q)}).join()`).split(',');
  assert.equal(find('amster')[0], 'ams', 'the start of a name');
  assert.equal(find('AMSTERDAM')[0], 'ams', 'any case');
  assert.equal(find('sao paulo')[0], 'sao', 'accents are optional');
  assert.equal(find('paulo')[0], 'sao', 'a word inside the name');
  assert.ok(find('germany').includes('fra'), 'the country in English');
  assert.ok(find('germany').includes('muc'));
  assert.ok(find('Brezn')[0] === 'muc', 'the exchange');
  assert.ok(find('germany').length <= ev('FIND_N'), 'a short list');
  assert.equal(ev("findCities('zzqqxx').length"), 0);
  // Names first, then countries: "san" finds San José before cities in some country with "san" in it.
  assert.equal(ev("findCities('san').every((c,i,a)=>i===0||fold(CITY[a[i-1]].name).includes('san')||!fold(CITY[c].name).includes('san'))"), true);
  // An empty box lists your own POPs.
  assert.equal(ev("findCities('').join()"), ev("Object.keys(S.pops).join()"));
  assert.deepEqual(errors, []);
});

test('the search box opens with / or the HUD button, Enter jumps to the first city, Escape closes', () => {
  const { ev, dom, errors } = load();
  const doc = dom.window.document;
  ev(start);
  const key = (k, t) => (t || doc.body).dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: k, bubbles: true }));
  key('/');
  assert.equal(ev("$('modal').hidden"), false, '/ opens it');
  assert.ok(doc.getElementById('findIn'), 'with a search field');
  const inp = doc.getElementById('findIn');
  inp.value = 'tokyo';
  inp.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  assert.match(doc.getElementById('findList').textContent, /Tokyo/);
  key('Enter', inp);
  assert.equal(ev("$('modal').hidden"), true, 'Enter jumps');
  assert.equal(ev('UI.sel&&UI.sel.id||UI.sel'), 'tok', 'and selects Tokyo');
  assert.equal(ev('cam.x'), ev('CITY.tok.x'), 'with the map on it');
  // The HUD button, then a tap on a result.
  doc.querySelector('#hud .chip.find').click();
  assert.equal(ev("$('modal').hidden"), false);
  const i2 = doc.getElementById('findIn');
  i2.value = 'nowhere at all';
  i2.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  assert.match(doc.getElementById('findList').textContent, /Nothing matches/);
  key('Escape', i2);
  assert.equal(ev("$('modal').hidden"), true, 'Escape closes');
  ev("ACT.findOpen();ACT.findGo({city:'syd'})");
  assert.equal(ev('cam.x'), ev('CITY.syd.x'));
  ev("ACT.findGo({city:'atlantis'})");
  assert.equal(ev('cam.x'), ev('CITY.syd.x'), 'unknown ids are ignored');
  // Typing / in another text field types a slash.
  ev("ACT.rename()");
  key('/', doc.getElementById('rnIn'));
  assert.equal(ev("!!$('findIn')"), false);
  assert.deepEqual(errors, []);
});

test('in German, a German country name finds the city, and the search works on a phone', () => {
  const { ev, dom, errors } = load({ lang: 'de' });
  ev(start + ";if(ACT.pitchSkip)ACT.pitchSkip();window.innerWidth=360;ACT.findOpen()");
  assert.ok(ev("findCities('deutschland').includes('fra')"), 'Deutschland');
  assert.ok(ev("findCities('germany').includes('fra')"), 'and Germany still works');
  assert.match(dom.window.document.getElementById('modalCard').textContent, /Alles finden/);
  assert.doesNotMatch(dom.window.document.getElementById('modalCard').textContent, /\/ /, 'no keyboard tip on a phone');
  assert.deepEqual(errors, []);
});
})();

// ─── help-privacy ──────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// How multiplayer works and the privacy sheet (95-modals/61-help-more.js, actions 90-actions/89-help-privacy.js):
// they render in every language without a raw label, open from How to play, Settings and the multiplayer sheet, and
// Back returns to the sheet they were opened from. Fake relay nodes on a virtual clock, no network.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { load } = require('./harness');
const { fedPage, settle, SERVERS_JSON } = require('./helpers/fed');

const txt = (p) => p.ev("$('modalCard').textContent");
const info = (p) => p.ev("(document.querySelector('#modalCard [data-info]')||{dataset:{}}).dataset.info||null");
const click = (p, sel) => p.ev(`(()=>{const b=document.querySelector(${lit(sel)});if(!b)throw new Error('no '+${lit(sel)});b.click();})()`);

for (const lang of ['en', 'de']) {
  test(`help and privacy sheets in ${lang}: every label translated, nothing unfilled`, () => {
    const p = load(lang === 'en' ? {} : { lang });
    p.ev('ACT.start({})');
    for (const [name, src] of [['multiplayer help', 'showMpHelp()'], ['privacy', 'showPrivacy()']]) {
      p.ev(src);
      const t = txt(p);
      assert.ok(t.length > 600, `${lang} ${name}: has its text`);
      assert.doesNotMatch(t, /\b(mphelp|privacy|fedui|common)\.[a-z0-9_]+/, `${lang} ${name}: no raw label`);
      assert.doesNotMatch(t, /\{[a-z]\w*\}|undefined|NaN/, `${lang} ${name}: nothing unfilled`);
      const missing = JSON.parse(p.ev("JSON.stringify([...document.querySelectorAll('#modalCard [data-act]')].map(b=>b.dataset.act).filter(a=>!ACT[a]))"));
      assert.deepEqual(missing, [], `${lang} ${name}: every button has its action`);
    }
    assert.deepEqual(p.errors, []);
  });
}

test('privacy opens from Settings and Back returns to Settings, and How to play offers it', () => {
  const p = load();
  p.ev('ACT.start({});ACT.settings({})');
  click(p, '#modalCard [data-act="privacy"]');
  assert.equal(info(p), 'privacy');
  assert.match(txt(p), /What servers never keep/);
  assert.match(txt(p), /stats\.seriesoftub\.es/);
  assert.equal(p.ev('UI.setOpen'), false, 'Settings does not redraw over the sheet');
  click(p, '#modalCard .btns [data-act="infoBack"]');
  assert.match(txt(p), /Settings/);
  assert.equal(info(p), null);
  assert.equal(p.ev('UI.setOpen'), true);
  // From How to play: privacy is always there; How multiplayer works needs the browser to sign (not in plain jsdom).
  p.ev('ACT.settingsClose&&ACT.settingsClose({});showHelp()');
  assert.equal(p.ev(`!!document.querySelector('#modalCard [data-act="helpMp"]')`), false);
  click(p, '#modalCard [data-act="privacy"]');
  assert.equal(info(p), 'privacy');
  click(p, '#modalCard [data-act="infoBack"]');
  assert.match(txt(p), new RegExp(p.ev("tr('help.how_the_internet_works_here')")));
  // × closes everything.
  p.ev("ACT.privacy({from:'help'})");
  click(p, '#modalCard [data-act="infoClose"]');
  assert.equal(p.ev("$('modal').hidden"), true);
  assert.deepEqual(p.errors, []);
});

test('privacy works from the title screen and in a puzzle', () => {
  const p = load();
  p.ev('showTitle();ACT.settings({})');
  click(p, '#modalCard [data-act="privacy"]');
  assert.equal(info(p), 'privacy');
  click(p, '#modalCard [data-act="infoBack"]');
  assert.match(txt(p), /Settings/);
  assert.ok(p.ev("PZ_ACTS.has('privacy')&&PZ_ACTS.has('helpMp')&&PZ_ACTS.has('infoBack')&&PZ_ACTS.has('infoClose')"));
  assert.deepEqual(p.errors, []);
});

async function run(p) { for (let i = 0; i < 20; i++) { p.net.advance(200); await settle(); await new Promise((r) => setTimeout(r, 5)); } }

test('with multiplayer: How to play and the multiplayer sheet open both sheets, and Back finds its way', async () => {
  const p = fedPage({ registry: SERVERS_JSON });
  p.ev('ACT.start({});ACT.settings({})');
  await run(p);
  click(p, '#modalCard [data-act="fuOpen"]');
  await run(p);
  assert.equal(p.ev("($('modalCard').querySelector('.fedui')||{dataset:{}}).dataset.fu"), 'home');
  click(p, '#modalCard .fu-info [data-act="helpMp"]');
  assert.equal(info(p), 'mp');
  for (const w of ['Joining', 'Deals are private', 'Newcomers and mentors', 'When a server is down', 'private key', 'Leaderboards']) assert.ok(txt(p).includes(w), `help says ${w}`);
  // mp help → privacy → back to mp help → back to the multiplayer sheet → its × back to Settings.
  click(p, '#modalCard .btns [data-act="privacy"]');
  assert.equal(info(p), 'privacy');
  click(p, '#modalCard .btns [data-act="infoBack"]');
  assert.equal(info(p), 'mp');
  click(p, '#modalCard .btns [data-act="infoBack"]');
  await run(p);
  assert.equal(p.ev("($('modalCard').querySelector('.fedui')||{dataset:{}}).dataset.fu"), 'home');
  click(p, '#modalCard [data-act="fuClose"]');
  assert.match(txt(p), /Settings/, 'the multiplayer sheet still closes back to Settings');
  // How to play offers the multiplayer page where multiplayer works.
  p.ev('showHelp()');
  click(p, '#modalCard [data-act="helpMp"]');
  assert.equal(info(p), 'mp');
  click(p, '#modalCard .btns [data-act="infoBack"]');
  assert.match(txt(p), new RegExp(p.ev("tr('help.how_the_internet_works_here')")));
  assert.deepEqual(p.errors, []);
});

test('the sheets fit a 360 px phone, in portrait and landscape, with the tab bar', () => {
  const p = load();
  p.ev('ACT.start({})');
  for (const [w, h] of [[360, 740], [740, 360]]) {
    p.ev(`window.innerWidth=${w};window.innerHeight=${h};renderTabbar()`);
    assert.equal(p.ev('isPhone()'), true);
    for (const src of ['showMpHelp()', 'showPrivacy()']) {
      p.ev(src);
      assert.equal(p.ev("$('tabbar').hidden"), false, 'the tab bar stays');
      assert.ok(p.ev(`!!document.querySelector('#modalCard [data-act="infoClose"]')`), `${src}: can be closed`);
      assert.equal(p.ev(`[...document.querySelectorAll('#modalCard [style]')].filter(e=>/(^|;)\\s*(min-)?width:\\s*[4-9]\\d\\dpx/.test(e.getAttribute('style'))).length`), 0, `${src}: no fixed width wider than a phone`);
    }
  }
  assert.deepEqual(p.errors, []);
});

// What leaves the device in Multimode, as the records really carry it (89-fedplay-terms.js fedAnnBody, 86-fed-state.js
// fedStatsBody and its hook, 88-fed-report.js): both privacy texts name every part, and say Share my country starts on.
test('the privacy texts name everything a server gets, and that Share my country is on until turned off', () => {
  const p = load();
  p.ev('ACT.start({})');
  assert.equal(p.ev('fedNewState().share'), true, 'the default the texts describe');
  const sheet = (p.ev('showPrivacy()'), p.ev("$('modalCard').textContent"));
  const page = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'site', 'privacy.html'), 'utf8').replace(/\s+/g, ' ');
  for (const [what, inSheet, inPage] of [
    ['each partner network\'s traffic', /traffic it exchanges with each other player's network/, /traffic it exchanges with each other player's network/],
    ['traffic mix', /traffic mix/, /traffic mix/],
    ['game day and the day it joined', /the game day and the real day it joined/, /the game day it is on and the real day it joined/],
    ['Tier 1 / Tier 2', /Tier 1 or Tier 2/, /Tier 1 or Tier 2/],
    ['AI model and harness', /AI model and harness/, /AI model and the tool \(harness\)/],
    ['reports go to operators', /A report you send about another network \(which network, and why\) goes to that server's operators/, /a report you send about another network: which network and the reason you picked, for the operators/],
    ['country on by default', /Share my country is on, and it is on until you turn it off/, /It is on when you join, until you turn it off/],
  ]) {
    assert.match(sheet, inSheet, `the sheet: ${what}`);
    assert.match(page, inPage, `privacy.html: ${what}`);
  }
  assert.deepEqual(p.errors, []);
});
})();

// ─── keyboard-shortcuts ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.nextFail=1e9;S.nextEvent=1e9;S.cash=1e9";
const keyer = dom => (k, t, o) => (t || dom.window.document.body).dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: k, bubbles: true, ...o }));

test('[ and ] step through your POPs in name order, wrap around, and move the map there', () => {
  const { ev, dom, errors } = load();
  const key = keyer(dom);
  ev(start + ";for(const c of ['par','lon','ams'])ACT.buildPop({city:c})");
  assert.equal(ev("popOrder().join()"), 'ams,fra,lon,par', 'Amsterdam, Frankfurt, London, Paris');
  const sel = () => ev('UI.sel&&UI.sel.type==="city"?UI.sel.id:null');
  assert.equal(sel(), 'fra', 'the game starts on the home POP');
  key(']'); assert.equal(sel(), 'lon');
  assert.equal(ev('cam.x'), ev('CITY.lon.x'), 'with the map on it');
  key(']'); assert.equal(sel(), 'par');
  key(']'); assert.equal(sel(), 'ams', '] wraps to the first');
  key('['); assert.equal(sel(), 'par', '[ wraps to the last');
  key('['); assert.equal(sel(), 'lon');
  // Nothing selected, or a city without a POP: ] starts at the first POP, [ at the last.
  ev('UI.sel=null'); key(']'); assert.equal(sel(), 'ams');
  ev('UI.sel=null'); key('['); assert.equal(sel(), 'par');
  ev("selectCity('tok')"); key(']'); assert.equal(sel(), 'ams');
  // The NOC dashboard steps aside so the POP can be seen.
  ev("ACT.dash()"); assert.equal(ev("$('dash').hidden"), false);
  key(']'); assert.equal(sel(), 'fra'); assert.equal(ev("$('dash').hidden"), true);
  // Not while typing, not with Ctrl or Cmd, not behind an open window.
  key(']', null, { ctrlKey: true }); key(']', null, { metaKey: true }); assert.equal(sel(), 'fra');
  key(']', null, { altKey: true }); assert.equal(sel(), 'lon', 'Option or AltGr types [ ] on many layouts');
  ev("ACT.rename()");
  key(']', dom.window.document.getElementById('rnIn'));
  key(']');
  assert.equal(sel(), 'lon');
  assert.equal(ev("$('modal').hidden"), false);
  assert.deepEqual(errors, []);
});

test('$ steps through the open offers, soonest to expire first, and marks each one in its city', () => {
  const { ev, dom, errors } = load();
  const doc = dom.window.document, key = keyer(dom);
  ev(start + ";S.offers=[];for(let i=0;i<60&&S.offers.length<3;i++)spawnOffer()");
  assert.equal(ev('S.offers.length'), 3);
  // Two offers in Frankfurt (a POP) and one in Tokyo (no POP), expiring Tokyo first, then both in Frankfurt.
  ev("(([a,b,c])=>{Object.assign(a,{city:'fra',city2:null,exp:S.day+30,name:'Alpha'});Object.assign(b,{city:'tok',city2:null,exp:S.day+10,name:'Bravo'});Object.assign(c,{city:'fra',city2:null,exp:S.day+20,name:'Charlie'});})(S.offers);UI.tab='up'");
  const sel = () => ev('UI.sel&&UI.sel.id'), marked = () => [...doc.querySelectorAll('#panelBody .row.on .nm')].map(e => e.textContent);
  key('$'); assert.equal(sel(), 'tok'); assert.deepEqual(marked(), ['Bravo'], 'the soonest to expire first, marked in its city');
  assert.equal(ev('cam.x'), ev('CITY.tok.x'), 'with the map on it');
  key('$'); assert.equal(sel(), 'fra'); assert.equal(ev('UI.tab'), 'cust', 'a POP opens on Customers, where its offers are');
  assert.deepEqual(marked(), ['Charlie']);
  key('$'); assert.equal(sel(), 'fra'); assert.deepEqual(marked(), ['Alpha'], 'a second offer in the same city gets its own press');
  key('$'); assert.deepEqual(marked(), ['Bravo'], 'and round again');
  ev("selectCity('ams')"); assert.equal(ev('UI.offerAt'), null, 'selecting something else clears the mark');
  key('$'); assert.deepEqual(marked(), ['Bravo'], 'so $ starts from the top');
  ev('ACT.decline({id:UI.offerAt})'); key('$'); assert.deepEqual(marked(), ['Charlie'], 'a declined offer drops out');
  ev('S.offers=[]'); key('$');
  assert.match(doc.getElementById('toasts').textContent, /No open offers right now/, 'no offers: it says so');
  assert.deepEqual(errors, []);
});

test('- and = zoom the map out and in around its middle, within the zoom limits', () => {
  const { ev, dom, errors } = load();
  const key = keyer(dom);
  ev(start + ';cam.z=1');
  const x = ev('cam.x'), z = () => ev('cam.z');
  key('='); assert.ok(Math.abs(z() - 1.25) < 1e-9);
  key('+'); assert.ok(Math.abs(z() - 1.5625) < 1e-9, '+ zooms in too');
  key('-'); key('_'); assert.ok(Math.abs(z() - 1) < 1e-9, '- and _ zoom out');
  assert.ok(Math.abs(ev('cam.x') - x) < 1e-6, 'the middle of the map stays put');
  ev('cam.z=ZMAX'); key('='); assert.equal(z(), ev('ZMAX'));
  ev('cam.z=ZMIN'); key('-'); assert.equal(z(), ev('ZMIN'));
  ev("cam.z=1;ACT.rename()"); key('=', dom.window.document.getElementById('rnIn')); key('='); assert.equal(z(), 1, 'not while a window is open');
  assert.deepEqual(errors, []);
});

test('the arrow keys and W A S D move the map while held, at the same speed on screen at any zoom', (t) => {
  const { ev, dom, errors } = load();
  // A key left held (a failed assertion) would keep the page's frame loop, and this test file, running.
  t.after(() => dom.window.dispatchEvent(new dom.window.Event('blur')));
  const doc = dom.window.document, key = keyer(dom);
  const up = k => doc.body.dispatchEvent(new dom.window.KeyboardEvent('keyup', { key: k, bubbles: true }));
  const at = () => [ev('cam.x'), ev('cam.y')].map(v => Math.round(v * 100) / 100);
  // Frames are driven by hand: panAt=null makes the first one a start, the next one 50 ms later moves.
  const frames = (a, b) => ev(`panAt=null;panFrame(${a});panFrame(${b})`);
  ev(start + ';cam.z=1;cam.x=1000;cam.y=500');
  key('ArrowRight'); frames(1000, 1050); assert.deepEqual(at(), [1035, 500], '700 px a second: 35 px in 50 ms');
  up('ArrowRight'); frames(1000, 1050); assert.deepEqual(at(), [1035, 500], 'letting go stops it');
  key('w'); key('a'); frames(0, 50); assert.deepEqual(at(), [1000, 465], 'W and A together: up and left');
  up('w'); up('A');
  assert.equal(ev('panHeld.size'), 0, 'a key let go with Shift held still counts');
  ev('cam.z=2'); key('s'); frames(0, 50); assert.deepEqual(at(), [1000, 482.5], 'zoomed in, the same 35 px on screen');
  frames(0, 2000); assert.deepEqual(at(), [1000, 500], 'a slow frame moves at most 50 ms worth');
  up('s');
  key('ArrowDown'); key('ArrowDown', null, { repeat: true }); assert.equal(ev('panHeld.size'), 1, 'key repeat is the same key');
  dom.window.dispatchEvent(new dom.window.Event('blur')); assert.equal(ev('panHeld.size'), 0, 'leaving the window lets go');
  key('d'); ev('ACT.keys()'); frames(0, 50); assert.deepEqual(at(), [1000, 500], 'a window opening stops it');
  assert.equal(ev('panHeld.size'), 0);
  ev('closeModal();ACT.dash()'); key('ArrowLeft'); assert.equal(ev('panHeld.size'), 0, 'arrows scroll the NOC dashboard instead');
  ev("$('dash').hidden=true;ACT.rename()"); key('a', doc.getElementById('rnIn')); key('a'); assert.equal(ev('panHeld.size'), 0, 'not while typing or behind a window');
  ev('closeModal()'); key('ArrowLeft', null, { altKey: true }); key('ArrowLeft', null, { metaKey: true });
  assert.equal(ev('panHeld.size'), 0, 'Alt or Cmd with an arrow is the browser\'s');
  assert.deepEqual(errors, []);
});

test('n opens the NOC dashboard, and n followed by a letter opens one of its tabs', () => {
  const { ev, dom, errors } = load();
  const key = keyer(dom), open = () => !ev("$('dash').hidden"), tab = () => ev("UI.dtab||'overview'");
  ev(start);
  key('n'); assert.ok(open(), 'n opens it');
  assert.equal(tab(), 'overview');
  key('c'); assert.equal(tab(), 'conn', 'n c: Connections');
  key('n'); assert.ok(open(), 'n does not close it, so n c can switch tabs without a flash');
  key('u'); assert.equal(tab(), 'cust');
  for (const [l, t] of [['o', 'overview'], ['t', 'traffic'], ['r', 'routers'], ['k', 'links'], ['l', 'lease'], ['c', 'conn']]) { key('n'); key(l); assert.equal(tab(), t, 'n ' + l); }
  key('o'); assert.equal(tab(), 'conn', 'a letter on its own does nothing');
  key('n'); key('Shift'); key('T'); assert.equal(tab(), 'traffic', 'Shift on the way does not cancel it');
  key('n'); ev('keyLead=Date.now()-KEY_LEAD-1'); key('c'); assert.equal(tab(), 'traffic', 'too late: the letter stands alone');
  key('n'); key('x'); key('c'); assert.equal(tab(), 'traffic', 'another key in between ends the wait');
  key('Escape'); assert.ok(!open(), 'Escape closes it');
  key('n'); key('c', null, { ctrlKey: true }); assert.equal(tab(), 'traffic', 'not with Ctrl');
  ev("$('dash').hidden=true;ACT.rename()"); key('n', dom.window.document.getElementById('rnIn')); key('n');
  assert.ok(!open(), 'not while typing or behind a window');
  assert.deepEqual(errors, []);
});

test('? shows every keyboard shortcut and closes again; Help links to it on a computer, not on a phone', () => {
  const { ev, dom, errors } = load();
  const doc = dom.window.document, key = keyer(dom);
  ev(start);
  key('?');
  assert.equal(ev("$('modal').className"), 'keys', '? opens the list');
  const txt = doc.getElementById('modalCard').textContent;
  for (const s of ['Keyboard shortcuts', 'Move around the map', 'Space', 'Pause or play', 'Find anything', 'Previous or next of your POPs', 'Next open offer, soonest to expire first', 'Zoom the map out or in', 'NOC dashboard', 'Connections', 'Leased lines', 'Esc', 'Show this list'])
    assert.ok(txt.includes(s), s);
  for (const k of ['←', '↑', '↓', '→', 'w', 'a', 's', 'd', '[', ']', '$', '-', '=', '/', '?', '0', '4', 'n', 'o', 'u', 'c', 't', 'r', 'l']) assert.ok([...doc.querySelectorAll('#modalCard .kbd')].some(e => e.textContent === k), k);
  key('?', null, { repeat: true }); assert.equal(ev("$('modal').hidden"), false, 'holding ? does not flicker it');
  key('?'); assert.equal(ev("$('modal').hidden"), true, '? again closes it');
  key('?'); key('Escape'); assert.equal(ev("$('modal').hidden"), true, 'so does Escape');
  // Another window stays as it is, and ? in a text field is just a question mark.
  ev("ACT.findOpen()"); key('?'); assert.equal(ev("$('modal').className"), 'find');
  key('?', doc.getElementById('findIn')); assert.equal(ev("$('modal').className"), 'find');
  ev('closeModal();ACT.help()');
  const link = doc.querySelector('#modalCard [data-act="keys"]');
  assert.ok(link, 'Help has a Keyboard shortcuts button');
  link.click(); assert.equal(ev("$('modal').className"), 'keys');
  ev("closeModal();window.innerWidth=360;ACT.help()");
  assert.equal(doc.querySelector('#modalCard [data-act="keys"]'), null, 'not on a phone, which has no keys');
  assert.deepEqual(errors, []);
});

test('on the title screen, Help opens the shortcut list and both ways out lead back to the title', () => {
  const { ev, dom, errors } = load();
  const doc = dom.window.document, key = keyer(dom), title = () => !ev("$('modal').hidden") && ev("$('modal').className") !== 'keys';
  assert.ok(ev('!S'), 'no game yet');
  ev('ACT.help()');
  doc.querySelector('#modalCard [data-act="keys"]').click();
  assert.equal(ev("$('modal').className"), 'keys', 'the button works before a game starts');
  key('?'); assert.ok(title(), '? goes back to the title, not to an empty map');
  ev('ACT.help()'); doc.querySelector('#modalCard [data-act="keys"]').click();
  doc.querySelector('#modalCard .btns [data-act="helpClose"]').click(); assert.ok(title(), 'and so does its button');
  assert.deepEqual(errors, []);
});

test('with the AZERTY layout chosen, Z Q S D move the map and W undoes, and the choice stays on this device (#582)', (t) => {
  const { ev, dom, errors } = load();
  t.after(() => dom.window.dispatchEvent(new dom.window.Event('blur')));
  const doc = dom.window.document, key = keyer(dom);
  const up = k => doc.body.dispatchEvent(new dom.window.KeyboardEvent('keyup', { key: k, bubbles: true }));
  const at = () => [ev('cam.x'), ev('cam.y')].map(v => Math.round(v * 100) / 100);
  const frames = () => ev('panAt=null;panFrame(0);panFrame(50)');
  ev(start + ';cam.z=1;cam.x=1000;cam.y=500;window.__u=0;ACT.undo=()=>{window.__u++;}');
  // On a phone the settings window offers the choice too (a tablet can have a keyboard).
  ev('window.innerWidth=360;ACT.settings()');
  doc.querySelector('#modalCard [data-act="kbSet"][data-args*="azerty"]').click();
  ev('closeModal();window.innerWidth=1280');
  key('z'); key('q'); frames(); assert.deepEqual(at(), [965, 465], 'Z and Q together: up and left');
  up('z'); up('q'); assert.equal(ev('panHeld.size'), 0);
  key('w'); frames(); assert.deepEqual(at(), [965, 465], 'W does not move the map');
  ev('UI.undo={}'); key('z'); up('z'); assert.equal(ev('__u'), 0, 'Z no longer undoes');
  key('w'); assert.equal(ev('__u'), 1, 'W does');
  ev('ACT.keys()'); assert.match(ev("$('modalCard').textContent"), /z q s d/, 'the shortcut list shows the keys to press');
  ev('closeModal()');
  // A new page on the same device starts with AZERTY.
  const again = load({ storage: { 'sot-prefs': ev("localStorage.getItem('sot-prefs')") } });
  again.ev(start + ';cam.z=1;cam.x=1000;cam.y=500');
  again.dom.window.document.body.dispatchEvent(new again.dom.window.KeyboardEvent('keydown', { key: 'q', bubbles: true }));
  again.ev('panAt=null;panFrame(0);panFrame(50)');
  assert.equal(Math.round(again.ev('cam.x')), 965, 'Q moves left after a reload');
  again.dom.window.dispatchEvent(new again.dom.window.Event('blur'));
  assert.deepEqual(errors, []);
  assert.deepEqual(again.errors, []);
});
})();

// ─── link-panel-compact ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The link panel is short: on a dark fiber the optics come first, one row per model in use with − count +, and what only
// explains or is rarely needed (other models, the spares shelf, the line system, selling, traffic, the metric) is a
// one-line summary or a button that unfolds it, once you run a real network.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

function setup(ev, pops) {
  ev(`ACT.start({});S.cash=1e9;S.lvl=13;S.day=100;for(const g of GOALS)S.done[g.id]=0;
   S.pops.fra.rgen=mainRG(4);S.pops.fra.routers=16;for(const c of ${JSON.stringify(pops)})S.pops[c]={...S.pops.fra};
   S.links=[{id:'fiber',a:'fra',b:'ams',kind:'df',own:true,sub:false,sys:'lite',km:400,ch:['zr4','zr4','zr8'],ready:0,day:0,cut:0,mo:1},
            {id:'wave',a:'fra',b:'ams',tier:0,km:400,sub:false,cable:null,mo:500,cut:0,day:0}];
   S.spares={zr4:2};compute();UI.sel={type:'link',id:'fiber'};renderPanel();`);
}
// Section titles in order: a plain heading, or the title of a section that folds to one line.
const heads = doc => [...doc.querySelectorAll('#panelBody .scroll>section')].map(x => { const h = x.querySelector(':scope>h3,:scope>.psh .pst'); return h ? h.firstChild.textContent.trim() : ''; });
const folded = (doc, k) => !doc.querySelector(`#panelBody section.psec[data-sec="${k}"]`).classList.contains('on');

test('a dark fiber on a real network: optics first, grouped counts, one stepper row per model, the rest folded', () => {
  const { ev, dom, errors } = load();
  try {
    setup(ev, ['ams', 'par', 'lon']);
    const doc = dom.window.document, body = doc.getElementById('panelBody');
    assert.ok(ev('pnVet()'));
    const hs = heads(doc), at = k => hs.indexOf(ev(`tr('${k}')`));
    assert.equal(at('common.capacity'), 0);
    assert.equal(at('common.optics'), 1, 'optics come right after capacity');
    assert.ok(at('common.line_system') < at('link_panels.selling_spare_capacity'), 'selling comes after the hardware');
    assert.ok(at('link_panels.selling_spare_capacity') < at('link_panels.what_s_on_this_link') && at('link_panels.what_s_on_this_link') < at('common.routing_metric'));
    assert.equal(doc.querySelector('.osum').textContent, '2× 400ZR+, 1× 800ZR+');
    // The latency sits in the header next to the length.
    assert.match(doc.querySelector('#panelBody .ph .eyebrow').textContent, /400 km · \d+\.\d ms/);
    assert.ok(![...doc.querySelectorAll('#panelBody .kv span')].some(x => x.textContent === ev("tr('common.latency')")));
    // The models in use only; the two that need a bigger line system wait behind "Other models (2)".
    assert.deepEqual([...doc.querySelectorAll('.orow form.optic-count')].map(f => f.dataset.optic), ['zr4', 'zr8']);
    const foldBtns = () => [...doc.querySelectorAll('.pnfold [data-act="panelFold"]')].map(b => JSON.parse(b.dataset.args).k);
    assert.deepEqual(foldBtns(), ['ox', 'sp'], 'other models and the shelf share one row');
    // The line system, selling, traffic and metric are one line each, with what matters in the summary.
    for (const k of ['ls', 'sell', 'traf', 'met']) assert.ok(folded(doc, k), k);
    assert.match(doc.querySelector('section[data-sec="ls"] .pss').textContent, /amplifiers/);
    assert.match(doc.querySelector('section[data-sec="sell"] .pss').textContent, /Free channels \d+\/\d+/);
    assert.equal(doc.querySelector('section[data-sec="met"] .pss').textContent, ev("tr('common.normal')"));
    for (const a of ['regen', 'upSys', 'spares', 'listFiber', 'setMetric']) assert.equal(doc.querySelectorAll(`#panelBody [data-act="${a}"]`).length, 0, a);
    ev("ACT.panelFold({k:'s:ls',o:1});ACT.panelFold({k:'s:sell',o:1});ACT.panelFold({k:'s:met',o:1})");
    for (const a of ['regen', 'spares', 'setMetric']) assert.ok(doc.querySelector(`#panelBody [data-act="${a}"]`), a);
    ev("ACT.panelFold({k:'s:ls',o:0});ACT.panelFold({k:'s:sell',o:0});ACT.panelFold({k:'s:met',o:0})");
    assert.ok(folded(doc, 'ls') && folded(doc, 'sell') && folded(doc, 'met'));
    for (const r of doc.querySelectorAll('.orow')) {
      const c = r.querySelector('.ochg');
      assert.ok(c.querySelector('[data-act="rmCh"]') && c.querySelector('[data-act="addCh"]') && c.querySelector('form.optic-count input'));
      assert.ok(c.querySelector('form.optic-count button').hidden, 'Apply only shows once a count is typed');
    }
    assert.ok(!body.textContent.includes(ev("tr('link_panels.each_channel_is_a_pair_of')")));
    assert.ok(!body.textContent.includes(ev("tr('link_panels.unplugged_optics_go_on_the_spares')")));
    assert.ok(!body.textContent.includes(ev("tr('link_panels.spare_optics_and_amplifier_cards_on')")));
    assert.equal(doc.querySelectorAll('[data-act="sellSpare"]').length, 0);
    // Nothing is lost: each fold opens.
    ev("ACT.panelFold({k:'ox'})");
    assert.deepEqual([...doc.querySelectorAll('.orow form.optic-count')].map(f => f.dataset.optic), ['zr4', 'zr8', 'tp16', 'tp32']);
    ev("ACT.panelFold({k:'sp'})");
    assert.equal(doc.querySelectorAll('[data-act="sellSpare"]').length, 1);
    assert.ok(doc.querySelector('[data-act="buySpare"]'));
    ev("ACT.panelFold({k:'h:opt'});ACT.panelFold({k:'h:ls'});ACT.panelFold({k:'h:sell'});ACT.panelFold({k:'s:ls',o:1});ACT.panelFold({k:'s:sell',o:1})");
    for (const k of ['link_panels.each_channel_is_a_pair_of', 'link_panels.spare_optics_and_amplifier_cards_on', 'link_panels.other_carriers_rent_what_you_do'])
      assert.ok(body.innerHTML.includes(ev(`tr('${k}')`)), k);
    // Typing a count shows Apply with the price; the stepper still works.
    const f = doc.querySelector('form.optic-count[data-optic="zr8"]');
    f.elements.count.value = '3'; f.elements.count.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    assert.equal(f.querySelector('button').hidden, false);
    f.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    assert.equal(ev("S.links[0].ch.filter(k=>k==='zr8').length"), 3);
    [...doc.querySelectorAll('[data-act="rmCh"]')].find(b => JSON.parse(b.dataset.args).o === 'zr8').click();
    assert.equal(ev("S.links[0].ch.filter(k=>k==='zr8').length"), 2);
    // The redundancy check is a button in the Redundancy section, giving the fiber up is the last and quietest thing.
    const secs = [...doc.querySelectorAll('#panelBody .scroll>section')];
    assert.ok(doc.querySelector('[data-act="linkCheck"]').closest('section').querySelector('[data-act="addParallel"]'));
    const last = secs[secs.length - 1].querySelector('button');
    assert.equal(last.dataset.act, 'rmLink'); assert.ok(last.classList.contains('ghost') && last.classList.contains('quiet'));
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});

test('an offer for a dark fiber opens its selling section by itself, with Accept on the first screen', () => {
  const { ev, dom, errors } = load();
  try {
    setup(ev, ['ams', 'par', 'lon']);
    const doc = dom.window.document;
    ev("S.offers.push({id:'o1',link:'fiber',type:'dfpair',name:'Acme Pairs',what:'a spare pair',rate:1000,exp:S.day+20,city:'fra',city2:'ams'});renderPanel()");
    const sec = doc.querySelector('section[data-sec="sell"]');
    assert.ok(sec.classList.contains('on'));
    assert.ok(sec.querySelector('.psf'), 'flagged in the heading');
    assert.ok(sec.querySelector('[data-act="accept"]'));
    assert.equal(sec.querySelectorAll('[data-act="listFiber"]').length, 0, 'only the offer until "Show all"');
    ev("ACT.panelFold({k:'s:sell',o:1})");
    assert.ok(doc.querySelector('section[data-sec="sell"] [data-act="accept"]'));
    assert.match(doc.querySelector('section[data-sec="sell"]').textContent, /Free channels/);
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});

test('early on a dark fiber still explains itself and shows every model and the shelf', () => {
  const { ev, dom, errors } = load();
  try {
    setup(ev, ['ams']);
    const doc = dom.window.document, body = doc.getElementById('panelBody');
    assert.ok(!ev('pnVet()'));
    assert.equal(doc.querySelectorAll('.orow form.optic-count').length, 4);
    assert.ok(body.textContent.includes(ev("tr('link_panels.each_channel_is_a_pair_of')")));
    assert.ok(body.innerHTML.includes(ev("OPT.zr4.blurb")));
    assert.equal(doc.querySelectorAll('[data-act="sellSpare"]').length, 1);
    assert.equal(body.querySelectorAll('button.hb').length, 0);
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});

test('every kind of link has the one-line header class, and a fiber being built or dark renders', () => {
  const { ev, dom, errors } = load();
  try {
    setup(ev, ['ams', 'par', 'lon']);
    const doc = dom.window.document;
    ev(`S.links.push({id:'vx',a:'fra',b:'ams',kind:'vxc',prov:Object.keys(FAB)[0],vt:0,km:400,sub:false,mo:500,cut:0,day:0},
      {id:'bld',a:'fra',b:'par',kind:'df',own:true,sub:false,sys:'roadm',km:500,ch:[],ready:S.day+50,day:S.day,cut:0,mo:1},
      {id:'sea',a:'fra',b:'lon',kind:'df',own:true,sub:true,seaDesign:'standard',sys:'roadm',km:900,ch:['tp16'],ready:0,day:0,cut:0,mo:1,cname:'Test',pairs:1,trench:'own:sea'});compute()`);
    for (const id of ['fiber', 'wave', 'vx', 'bld', 'sea']) {
      ev(`UI.sel={type:'link',id:'${id}'};renderPanel()`);
      assert.ok(doc.querySelector('#panelBody .ph.lph h2'), id);
      const secs = [...doc.querySelectorAll('#panelBody .scroll>section')], last = secs[secs.length - 1].querySelector('button');
      assert.ok(last.classList.contains('ghost') && /^(rmLink|cancelVxc)$/.test(last.dataset.act), id + ': the destructive action is last');
    }
    ev("UI.sel={type:'link',id:'bld'};renderPanel()");
    assert.ok(!doc.querySelector('#panelBody').innerHTML.includes(ev("tr('link_panels.selling_spare_capacity')")), 'nothing to sell before it is ready');
    assert.ok(doc.querySelector('.orow [data-act="addCh"]'), 'optics can be pre-installed');
    ev("UI.sel={type:'link',id:'sea'};renderPanel()");
    // Terminal upgrades show while one would help; otherwise they wait behind their own button.
    if (!doc.querySelector('[data-act="subUpgrade"]')) ev("ACT.panelFold({k:'su'})");
    assert.ok(doc.querySelector('[data-act="subUpgrade"]'));
    ev("ACT.panelFold({k:'s:ls',o:1})");
    assert.ok(doc.querySelector('[data-act="spares"]'));
    assert.equal(doc.querySelectorAll('[data-act="regen"]').length, 0, 'no regen sites under the sea');
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});
})();

// ─── onboarding-flow ───────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The first minutes of a new game: title steps → (phone) install pitch → the six tutorial steps, played by
// clicking the buttons the coach points at, on a phone and on a desktop. Each step's pink glow must sit on a real,
// rendered button that does the step, so the coach never points at something that is not there.
const test = require('node:test');
const assert = require('node:assert/strict');
const { lit } = require('../scripts/lib/js-literal');
const { load } = require('./harness');

const VIEWS = { phone: 390 };

function begin(width) {
  const page = load();
  const { ev, dom } = page;
  dom.window.__TUBES_TUT__ = true;
  dom.window.__TUBES_CHARTER__ = true;
  ev(`window.innerWidth=${width};localStorage.removeItem('sot-tut');`);
  return page;
}
// The glowing button, checked to be the only one and not inside anything hidden.
function glow(ev) {
  return ev(`(()=>{const g=[...document.querySelectorAll('.coach-glow')];if(g.length!==1)return {n:g.length};const b=g[0];
    let hid=false;for(let e=b;e;e=e.parentElement)if(e.hidden)hid=true;
    return {n:1,act:b.dataset.act||b.id,args:b.dataset.args||'',hid,id:b.id||''};})()`);
}
const click = (ev, sel) => ev(`(()=>{const b=document.querySelector(${lit(sel)});if(!b)return false;b.click();return true;})()`);
const step = (ev) => ev("S.tut");
const coach = (ev) => ev("document.getElementById('coach').hidden?null:document.getElementById('coach').textContent");

for (const [view, width] of Object.entries(VIEWS)) {
  test(`the tutorial's glow points at a real button at every step (${view})`, () => {
    const { ev, errors } = begin(width);
    const phone = view === 'phone';
    assert.equal(ev('isPhone()'), phone);
    // Build a network, the company (Global backbone), the level, Start building.
    assert.ok(click(ev, '#modal .tbuild'), 'Build a network');
    assert.ok(click(ev, '#modal .tco[data-co="global"]'));
    assert.ok(click(ev, '#modal .tgo [data-act="titleStep"]'), 'Next');
    assert.ok(click(ev, '#modal [data-act="start"]'), 'Start building');
    if (phone) {
      assert.match(ev("$('modal').innerHTML"), /pitchSkip/, 'phones get the install pitch first');
      assert.ok(click(ev, '#modal [data-act="pitchSkip"]'));
    }
    assert.equal(ev("$('modal').hidden"), true, 'no charter picker: the company was picked on the title');
    assert.equal(ev('S.charter'), 'global');

    // 1: Launch broadband, in the open home city.
    assert.equal(step(ev), 0);
    assert.match(coach(ev), /Step 1 of 6/);
    let g = glow(ev);
    assert.deepEqual([g.n, g.act, g.hid], [1, 'launchBB', false]);
    assert.ok(click(ev, '.coach-glow'));

    // 2: the Transit tab, then a carrier's port inside it.
    assert.equal(step(ev), 1);
    g = glow(ev);
    assert.deepEqual([g.act, g.args, g.hid], ['tab', '{"t":"up"}', false]);
    click(ev, '.coach-glow');
    g = glow(ev);
    assert.deepEqual([g.act, g.hid], ['buyTransit', false], 'the glow moves onto a port once the tab is open');
    click(ev, '.coach-glow');

    // 3: Peering tab, a port with a price list (not DE-KICKS' "price on request"), then the route server.
    assert.equal(step(ev), 2);
    g = glow(ev);
    assert.deepEqual([g.act, g.args], ['tab', '{"t":"peer"}']);
    click(ev, '.coach-glow');
    g = glow(ev);
    assert.equal(g.act, 'buyIx');
    assert.equal(ev(`isDk(${JSON.stringify(JSON.parse(g.args).city)})`), false, 'a challenger IX, not a sales quote');
    click(ev, '.coach-glow');
    assert.equal(ev("$('modal').hidden"), true, 'no quote window');
    g = glow(ev);
    assert.equal(g.act, 'rs', 'then Join route server');
    click(ev, '.coach-glow');

    // 4: the speed control of this layout (the HUD's 1× on a desktop, the tab bar's Speed on a phone).
    assert.equal(step(ev), 3);
    assert.match(coach(ev), /½ speed/);
    assert.ok(ev(phone ? "!!document.querySelector('#tabbar:not([hidden]) [data-act=\"phoneSpeed\"]')" : "!$('sp1').hidden"));
    g = glow(ev);
    assert.equal(g.n, 1);
    if (!phone) assert.equal(g.id, 'sp1');
    click(ev, '.coach-glow');
    assert.equal(ev('UI.speed'), 1, 'one tap is 1×');
    ev('renderAll()');
    assert.equal(glow(ev).n, 0, 'done: no glow inviting a second tap while the days run');
    ev("UI.speed=0;while(S.day<5)dayTick();renderAll()");

    // 5: the Infra tab, then "Link to a city", whose empty list starts with the nearest cities.
    assert.equal(step(ev), 4);
    assert.match(coach(ev), /Link to a city/);
    g = glow(ev);
    assert.deepEqual([g.act, g.args], ['tab', '{"t":"links"}']);
    click(ev, '.coach-glow');
    g = glow(ev);
    assert.equal(g.act, 'findLink');
    click(ev, '.coach-glow');
    assert.equal(ev("$('modal').className"), 'find');
    const rows = ev("[...document.querySelectorAll('#findList [data-act=\"linkTo\"]')].map(b=>JSON.parse(b.dataset.args).b)");
    assert.ok(rows.length >= 5, 'nearby cities are offered before anything is typed');
    const km = [...rows].map((c) => ev(`kmBetween(S.home,${JSON.stringify(c)})`));
    assert.deepEqual(km, [...km].sort((a, b) => a - b), 'nearest first');
    assert.match(ev("$('findList').textContent"), / km/);
    click(ev, '#findList [data-act="linkTo"]');
    assert.ok(click(ev, '#modal [data-act="buildLink"]'), 'the link window offers a link');
    assert.equal(ev('S.links.length'), 1);

    // 6: Deals (the tab of this layout), then Accept on an offer that is ready.
    assert.equal(step(ev), 5);
    g = glow(ev);
    assert.ok(['leftTab', 'phoneTab'].includes(g.act) && /deals/.test(g.args), 'a Deals tab (jsdom has no layout, so either one)');
    assert.ok(ev(phone ? "!!document.querySelector('#tabbar [data-act=\"phoneTab\"][data-args*=\\'\"deals\"\\']')" : "!!document.querySelector('#leftTabs [data-act=\"leftTab\"][data-args*=\\'\"deals\"\\']')"));
    ev(phone ? "ACT.phoneTab({t:'deals'})" : "ACT.leftTab({t:'deals'})");
    ev("S.offers=[];for(let i=0;i<200&&!S.offers.some(o=>o.city===S.home&&!o.b);i++)dayTick();UI.speed=0;renderAll()");
    const ready = ev("[...document.querySelectorAll('#left [data-act=\"accept\"]')].length");
    assert.ok(ready > 0, 'an offer to sign');
    g = glow(ev);
    assert.equal(g.act, 'accept', 'the glow sits on Accept once Deals is open');
    click(ev, '.coach-glow');
    if (ev('S.biz.length') === 0) { ev("for(const o of [...S.offers])ACT.accept({id:o.id})"); }
    assert.ok(ev('S.biz.length') > 0);
    ev('renderAll()');
    assert.equal(step(ev), null, 'tutorial over');
    assert.equal(coach(ev), null);
    assert.equal(ev("document.querySelectorAll('.coach-glow').length"), 0);
    assert.match(ev("$('toasts').textContent"), /Your Goals take it from here/);
    assert.deepEqual(errors, []);
  });
}

test('a new network with no transit is told how to reach the networks it lists', () => {
  const { ev, errors } = load();
  ev("ACT.start({});ACT.leftTab({t:'nets'})");
  assert.match(ev("$('leftBody').textContent"), /You reach nobody yet/);
  ev("ACT.launchBB({city:S.home});ACT.buyTransit({city:S.home,net:NETS.find(n=>sellsAt(n,S.home)).id,tier:0});compute();renderAll()");
  assert.ok(ev('R.reach') > 0);
  assert.doesNotMatch(ev("$('leftBody').textContent"), /You reach nobody yet/);
  assert.deepEqual(errors, []);
});

test('the coach fits a phone screen and moves out of the way of a full-height sheet', () => {
  const { ev, errors } = load();
  const css = ev("[...document.querySelectorAll('style')].map(s=>s.textContent).join('\\n')");
  assert.match(css, /#coach\{box-sizing:border-box;/, 'its width includes its padding and border');
  assert.match(css, /body\.sheet-open:has\(#panel\.full:not\(\[hidden\]\)[^{]*\) #coach\{bottom:calc\(var\(--tabbar\) \+ 8px\)\}/);
  assert.deepEqual(errors, []);
});

test('Help describes linking by tap and where the dashboard is on a phone', () => {
  const { ev, errors } = load();
  ev("ACT.start({});ACT.help()");
  const t = ev("$('modal').textContent");
  assert.match(t, /Link to a city/);
  assert.match(t, /Open NOC dashboard in the NOC tab/);
  assert.deepEqual(errors, []);
});

test('after the tutorial, no stale hint: a goal met on day 0 is stored as 0', () => {
  const { ev, errors } = load();
  ev("ACT.start({});UI.speed=0");
  assert.equal(ev("$('hint').hidden?null:$('hint').textContent"), 'Tap your city, then Launch broadband', 'before launching, the hint says what to do');
  ev("ACT.launchBB({city:S.home});ACT.buyTransit({city:S.home,net:NETS.find(n=>sellsAt(n,S.home)).id,tier:0});after()");
  assert.equal(ev('S.done.bb'), 0, 'met on day 0');
  assert.match(ev("$('hint').textContent"), /drag from your pink router/, 'next: the first fiber');
  ev("S.links.push({id:'x',a:S.home,b:'ams',kind:'wave',tier:0,km:1,mo:1,day:0});renderHint()");
  assert.equal(ev("$('hint').hidden"), true, 'and nothing once there is fiber');
  assert.deepEqual(errors, []);
});

test('a loaded save past the early game never shows the coach; a mid-tutorial one keeps its step; junk is repaired', () => {
  const fs = require('fs'), path = require('path');
  const big = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8'));
  const { ev, errors } = load();
  for (const tut of [0, 3, 5]) {
    big.tut = tut;
    ev(`S=migrate(${JSON.stringify(big)});UI.started=true;compute();renderAll()`);
    assert.equal(ev('S.tut'), null, `step ${tut} on a network with fiber and customers`);
    assert.equal(ev("$('coach').hidden"), true);
    assert.equal(ev("$('hint').hidden"), true, 'no first-minute hint on a late game either');
  }
  ev("ACT.start({});UI.speed=0;ACT.launchBB({city:S.home});S.tut=1;S=migrate(JSON.parse(JSON.stringify(S)));renderAll()");
  assert.equal(ev('S.tut'), 1, 'a real step of a game in its first minutes stays');
  assert.match(ev("$('coach').textContent"), /Step 2 of 6/);
  for (const bad of ['"x"', '-1', '99', '1.5', '{}']) {
    ev(`S.tut=${bad};S=migrate(JSON.parse(JSON.stringify(S)));renderAll()`);
    assert.equal(ev('S.tut'), null, `tut ${bad}`);
  }
  assert.deepEqual(errors, []);
});

test('a phone on its side keeps the Deals sheet open through an action', () => {
  const { ev, errors } = load();
  ev("innerWidth=844;innerHeight=390;window.matchMedia=q=>({matches:/coarse/.test(q),addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});dispatchEvent(new Event('resize'))");
  ev("UI.pitched=true;ACT.start({});UI.speed=0");
  assert.equal(ev('isPhone()'), true);
  ev("ACT.phoneTab({t:'deals'})");
  assert.equal(ev('UI.leftOpen'), true);
  ev('after()');
  assert.equal(ev('UI.leftOpen'), true, 'renderAll does not tuck it away as on a tablet');
  assert.deepEqual(errors, []);
});

test('upright phones: Skip sits in the step line, and toasts move above the coach while it covers their spot', () => {
  const { ev, errors } = load();
  const css = ev("[...document.querySelectorAll('style')].map(s=>s.textContent).join('\\n')");
  assert.match(css, /@media \(max-width:760px\) and \(orientation:portrait\),\(orientation:landscape\) and \(max-height:500px\) and \(pointer:coarse\)\{\s*#coach\{display:block\}[^@]*#coach>\.b\{position:absolute;top:6px;right:8px/);
  assert.match(css, /@media \(max-width:760px\) and \(orientation:portrait\) and \(min-height:700px\)\{\s*body\.sheet-open:has\(#coach:not\(\[hidden\]\)\) #toasts\{top:calc\(env\(safe-area-inset-top,0px\) \+ 54px\) !important;bottom:auto !important;z-index:17\}/);
  assert.deepEqual(errors, []);
});
})();

// ─── pop-sticky-sections ───────────────────────────────────────────────────────────────────────────────────────────
(() => {
// What you unfold in a POP's panel stays unfolded on the next POP, so adding a peering port to ten POPs in a row is
// one click each. The choice belongs to the kind of block, never to a city, and never to the save.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { load } = require('./harness');
const BIG = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');

// The late-game network (104 POPs). storage: what this browser already remembers; width: the screen.
function big(t, { storage, width } = {}) {
  const g = load({ storage });
  t.after(() => g.dom.window.close());
  g.dom.window.__big = BIG;
  g.ev(`${width ? `window.innerWidth=${width};` : ''}S=migrate(JSON.parse(window.__big));UI.started=true;UI.speed=0;UI.sel=null;closeModal();compute()`);
  return g;
}
const q = (g, s) => [...g.dom.window.document.querySelectorAll('#panelBody ' + s)];
const sec = (g, k) => q(g, `.psec[data-sec="${k}"]`)[0];
const on = (g, k) => { const s = sec(g, k); return s ? s.classList.contains('on') : undefined; };
const head = (g, k) => q(g, `.psec[data-sec="${k}"] .psb`)[0];
// The fold of each exchange row ("Get a port" on one you have not joined, "Change" on one you have), in list order.
const xRows = (g) => q(g, '[data-act="panelFold"]').filter((b) => /^x:/.test(JSON.parse(b.dataset.args).k));
const xOpen = (g) => xRows(g).map((b) => b.getAttribute('aria-expanded') === 'true');
const buy = (g) => q(g, '[data-act="buyIx"]:not([disabled])');
const at = (g, c, tab) => g.ev(`selectCity('${c}');${tab ? `ACT.tab({t:'${tab}'})` : ''}`);
const stored = (g) => g.dom.window.localStorage.getItem('sot-folds');
const prefs = (g) => g.ev('JSON.stringify(pnPrefs())');
// ev() hands back arrays of the page's own realm; a plain copy compares with deepEqual.
const plain = (x) => JSON.parse(JSON.stringify(x));

test('unfold the exchange section and "Get a port" once, and every POP you move to has them open: a port is one click', (t) => {
  const g = big(t), { ev, errors } = g;
  // Three single-exchange POPs where you have no port yet.
  for (const c of ['drw', 'mrs', 'per']) assert.equal(ev(`ixIdsIn('${c}').length+':'+(S.ixp['${c}']===undefined)`), '1:true', c);
  at(g, 'drw', 'peer');
  assert.equal(on(g, 'ix'), false, 'nothing needs you there, so the section is folded');
  assert.equal(buy(g).length, 0);
  head(g, 'ix').click();                      // click 1: the section
  assert.deepEqual(xOpen(g), [false]);
  xRows(g)[0].click();                        // click 2: "Get a port"
  assert.ok(buy(g).length > 0, 'the port sizes');
  // By the map, by Find, by the keys: the next POP starts the same way.
  for (const hop of ["selectCity('mrs')", "ACT.focusCity({city:'per'})"]) {
    ev(hop);
    assert.equal(on(g, 'ix'), true, hop);
    assert.deepEqual(xOpen(g), [true], hop);
    assert.ok(buy(g).length > 0, hop + ': the port sizes are there without a click');
  }
  // One click, and the port is bought.
  buy(g)[0].click();
  assert.notEqual(ev("S.ixp['per']"), undefined);
  assert.deepEqual(errors, []);
});

test('only what you opened opens: a city with three exchanges opens the one you opened, and the rest stays as it was', (t) => {
  const g = big(t), { ev, errors } = g;
  // An exchange is told apart by its place in its city's list: the first is the incumbent.
  // Joined or not does not matter: it is the place in the list ('x:ams' is Amsterdam's, which you have joined).
  assert.deepEqual(plain(ev("['x:mnl','x:mnl~2','x:mnl~3','x:ams','x:nowhere','x:mnl~99','h:ix','s:decom','std','rtc'].map(pnKind)")),
    ['x0', 'x1', 'x2', 'x0', '', '', 'h:ix', '', 'std', 'rtc']);
  ev("for(const x of ['dxb','dxb~2'])delete S.ixp[x];compute()");
  at(g, 'mnl', 'peer');
  ev("ACT.panelFold({k:'s:ix',o:1})");
  const rows = xRows(g);
  assert.equal(rows.length, 3);
  assert.deepEqual(xOpen(g), [false, false, false]);
  rows[1].click();                            // the second exchange only
  assert.deepEqual(xOpen(g), [false, true, false], 'a tap on one row does not move the others');
  at(g, 'dxb');
  assert.deepEqual(xOpen(g), [false, true], 'the second exchange of the next city; the incumbent stays folded');
  // Once you have a port the same tap is "Change": the place in the list is what counts, not whether you joined.
  ev("S.ixp.dxb=0;compute()");              // a port there now (set directly: what this checks is the fold)
  at(g, 'mnl');
  assert.deepEqual(xOpen(g), [false, true, false]);
  at(g, 'dxb');
  assert.deepEqual(xOpen(g), [false, true], 'the second exchange is still the one that is open');
  assert.equal(ev("pnKind('x:dxb')"), 'x0');
  assert.deepEqual(errors, []);
});

test('folding a block forgets it, so the next POP is back to what it would have shown', (t) => {
  const g = big(t), { ev, errors } = g;
  at(g, 'drw', 'peer');
  head(g, 'ix').click(); head(g, 'pni').click(); xRows(g)[0].click();
  assert.equal(prefs(g), '{"s:ix":1,"s:pni":1,"x0":1}');
  head(g, 'pni').click();                     // fold one again
  assert.equal(on(g, 'pni'), false);
  assert.equal(prefs(g), '{"s:ix":1,"x0":1}');
  at(g, 'mrs');
  assert.deepEqual([on(g, 'ix'), on(g, 'pni')], [true, false]);
  head(g, 'ix').click(); xRows(g).length && assert.equal(xOpen(g).length, 0, 'a folded section has no rows');
  ev("ACT.panelFold({k:'x:mrs',o:0})");
  assert.equal(prefs(g), '{}');
  assert.equal(stored(g), null, 'nothing left to remember');
  at(g, 'per');
  assert.equal(on(g, 'ix'), false);
  assert.deepEqual(errors, []);
});

test('the Infra tab: a section you open follows you, and a city without it (no fabric to join) keeps the choice', (t) => {
  const g = big(t), { ev, errors } = g;
  at(g, 'ams', 'links');
  assert.ok(sec(g, 'nni'), 'Amsterdam is on an interconnection fabric');
  assert.equal(on(g, 'nni'), false);
  assert.equal(on(g, 'power'), false);
  q(g, '.pnjump [data-act="panelJump"]').find((b) => JSON.parse(b.dataset.args).k === 'nni').click();   // a chip unfolds what it jumps to
  head(g, 'power').click();
  assert.equal(on(g, 'nni'), true);
  assert.equal(prefs(g), '{"s:nni":1,"s:power":1}');
  at(g, 'drw');
  assert.equal(sec(g, 'nni'), undefined, 'no fabric in Darwin: no section');
  assert.equal(on(g, 'power'), true);
  assert.equal(prefs(g), '{"s:nni":1,"s:power":1}', 'kept while it is not shown');
  at(g, 'ash');
  assert.deepEqual([on(g, 'nni'), on(g, 'power'), on(g, 'scrub'), on(g, 'metro')], [true, true, false, false], 'and open again, and nothing else opened');
  assert.deepEqual(errors, []);
});

test('not everything follows you: a list\'s page and Decommission start closed on the next POP', (t) => {
  const g = big(t), { ev, errors } = g;
  const [a, b] = ev("Object.keys(S.pops).filter(c=>S.pni.filter(p=>p.city===c).length>4).sort().slice(0,2)");
  assert.ok(a && b, 'two POPs with PNIs');
  at(g, a, 'peer');
  head(g, 'pni').click();
  ev("ACT.panelMore({k:'cache',n:4})");
  assert.ok(ev("pnState().n.cache") > 4, 'a longer page here');
  at(g, b);
  assert.equal(on(g, 'pni'), true, 'the PNI section follows you');
  assert.equal(ev("pnState().n.cache"), undefined, 'the length of a list does not');
  assert.equal(prefs(g), '{"s:pni":1}');
  // Decommission: a button that shuts a POP down is opened on purpose.
  at(g, a, 'links');
  ev("ACT.panelFold({k:'s:decom',o:1})");
  assert.equal(on(g, 'decom'), true);
  at(g, b);
  assert.equal(on(g, 'decom'), false);
  assert.equal(prefs(g), '{"s:pni":1}');
  assert.ok(!/decom/.test(stored(g)));
  assert.deepEqual(errors, []);
});

test('this browser remembers it, validated like any stored value; the save is never touched', (t) => {
  const g = big(t), { ev, errors } = g;
  const save = ev('JSON.stringify(S)'), fields = ev('Object.keys(S).join()');
  at(g, 'drw', 'peer');
  head(g, 'ix').click(); xRows(g)[0].click();
  assert.equal(stored(g), '{"s:ix":1,"x0":1}');
  at(g, 'mrs');
  assert.equal(ev('JSON.stringify(S)'), save, 'nothing of it is in S, so no default in newGame() or repair in sanitize()');
  assert.equal(ev('Object.keys(S).join()'), fields);
  // A new page in the same browser starts from it.
  const h = big(t, { storage: { 'sot-folds': stored(g) } });
  at(h, 'per', 'peer');
  assert.equal(on(h, 'ix'), true);
  assert.deepEqual(xOpen(h), [true]);
  // Anything else is ignored: unknown kinds, other values, damaged text.
  for (const [raw, want] of [
    ['{"s:decom":1,"x9":1,"t9":1,"p9":1,"x":1,"t":1,"xj0":1,"xc2":1,"h:":1,"h:ix pni":1,"h:toolongkey":1,"h:IX":1,"__proto__":1,"bogus":1}', '{}'],
  ]) {
    const x = big(t, { storage: { 'sot-folds': raw } });
    assert.deepEqual(Object.keys(JSON.parse(x.ev('JSON.stringify(pnPrefs())'))).sort(), Object.keys(JSON.parse(want)).sort(), raw);
    assert.deepEqual(x.errors, [], raw);
  }
  assert.deepEqual(errors, []);
});

test('a young network is left as it was: every section open, nothing remembered', (t) => {
  const g = load(), { ev, errors } = g;
  t.after(() => g.dom.window.close());
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e8;selectCity(S.home);ACT.tab({t:'peer'})");
  assert.ok(ev('Object.keys(S.pops).length') < 4);
  assert.deepEqual(q(g, '.psec').map((x) => x.classList.contains('on')), [true, true, true]);
  ev("ACT.panelFold({k:'s:pni',o:0});ACT.panelFold({k:'s:pni',o:1});ACT.panelFold({k:'s:ix',o:0})");
  assert.equal(prefs(g), '{}');
  assert.equal(stored(g), null);
  // And a choice made on a big network does not close or open anything in one.
  ev("pnPrefs()['s:ix']=1");
  assert.equal(ev("pnStuck('s:ix')"), false);
  assert.deepEqual(errors, []);
});

test('on a phone the same: the sheet keeps what you opened from POP to POP, and opens nothing more', (t) => {
  const g = big(t, { width: 360 }), { ev, errors } = g;
  assert.equal(ev('isPhone()'), true);
  at(g, 'drw', 'peer');
  head(g, 'ix').click(); xRows(g)[0].click();
  const shown = () => q(g, '.psec.on').map((s) => s.dataset.sec);
  for (const c of ['mrs', 'drw']) {
    ev(`selectCity('${c}')`);
    assert.ok(buy(g).length > 0, c);
    assert.equal(ev("$('panel').classList.contains('full')"), false, 'the sheet is back to its usual height, as for any POP');
    assert.ok(!shown().includes('pni'), c + ': the PNI section is not opened for you');
  }
  // The short way round: Find, then the keys, then a tab and back.
  ev("ACT.focusCity({city:'mnl'})");
  assert.deepEqual(xOpen(g), [true, false, false], 'one block of three');
  ev("ACT.tab({t:'cust'});ACT.tab({t:'peer'})");
  assert.equal(on(g, 'ix'), true, 'a tab and back');
  assert.deepEqual(errors, []);
});
})();

// ─── space-after-click ─────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #381: Space after clicking a button pauses the game, instead of pressing that button again.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

test('#381 Space pauses after a button was clicked, and still presses a button reached with Tab', () => {
  const { ev, dom, errors } = load();
  try {
    const w = dom.window, d = w.document;
    ev("ACT.start({});S.nextFail=1e9;S.nextEvent=1e9;S.cash=1e9;ACT.speed({v:1});renderAll()");
    const b = d.querySelector('#hud [data-act], [data-act]');
    assert.ok(b, 'a button to click');
    const space = t => { const k = new w.KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true }); t.dispatchEvent(k); return k; };
    // Clicked with the mouse: it keeps focus, and Space pauses instead of pressing it again.
    b.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true }));
    b.focus();
    assert.equal(d.activeElement, b);
    const k = space(b);
    assert.equal(ev('UI.speed'), 0, 'Space paused the game');
    assert.ok(k.defaultPrevented, 'the browser does not press the button too');
    assert.notEqual(d.activeElement, b, 'the clicked button lets go of focus');
    space(d.body); assert.equal(ev('UI.speed'), 1, 'Space plays again');
    // Reached with Tab: Space presses the button, as keyboards expect.
    d.body.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', bubbles: true }));
    b.focus();
    const k2 = space(b);
    assert.equal(ev('UI.speed'), 1, 'Space on a button reached with Tab does not pause');
    assert.ok(!k2.defaultPrevented, 'and the browser presses the button');
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});

test('#381 Space pauses after the bank or a window is closed with a click (Chrome focuses clicked buttons)', () => {
  const { ev, dom, errors } = load();
  try {
    const w = dom.window, d = w.document;
    ev("ACT.start({});S.nextFail=1e9;S.nextEvent=1e9;S.cash=1e9;ACT.speed({v:1});renderAll()");
    const space = t => { const k = new w.KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true }); t.dispatchEvent(k); return k; };
    // Click like Chrome: pointerdown, the button takes focus, then the click.
    const click = b => { b.dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true })); b.focus(); b.dispatchEvent(new w.MouseEvent('click', { bubbles: true, detail: 1 })); };
    const opener = d.querySelector('[data-act="bank"]');
    assert.ok(opener, 'a Bank button');
    click(opener);
    assert.equal(d.getElementById('bankBox').hidden, false, 'the bank opened');
    click(d.querySelector('#bankBox [data-act="bankClose"]'));
    assert.equal(d.getElementById('bankBox').hidden, true, 'the bank closed');
    assert.notEqual(d.activeElement, opener, 'a click does not hand focus back to the Bank button');
    assert.ok(!d.getElementById('bankBox').contains(d.activeElement), 'nor leave it on the hidden close button');
    const t = d.activeElement || d.body;
    const k = space(t);
    assert.equal(ev('UI.speed'), 0, 'Space paused the game');
    assert.ok(k.defaultPrevented, 'and pressed no button');
    assert.equal(d.getElementById('bankBox').hidden, true, 'the bank stayed shut');
    space(d.body); assert.equal(ev('UI.speed'), 1, 'Space plays again');
    // A keyboard still gets its place back: Escape closes the bank and focus returns to the Bank button.
    d.body.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', bubbles: true }));
    opener.focus(); ev('ACT.bank()');
    d.getElementById('bankCard').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
    assert.equal(d.getElementById('bankBox').hidden, true);
    assert.equal(d.activeElement, opener, 'Escape hands focus back');
    assert.deepEqual(errors, []);
  } finally { dom.window.close(); }
});
})();

// ─── topbar-menu ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The top bar, the network menu, How to play's foot and the start screen: what moved where, and that it still works.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.nextFail=1e9;S.nextEvent=1e9;closeModal()";
const css = dom => [...dom.window.document.querySelectorAll('style')].map(s => s.textContent).join('\n');

test('sound is one tap away in the menu, shows its state and flips in place; the top bar keeps it only for puzzles', () => {
  const { ev, dom, errors } = load();
  const d = dom.window.document;
  ev(start); ev("UI.muted=false;ACT.menu()");
  const tile = () => d.querySelector('#modalCard .mtile[data-act="mute"]');
  assert.ok(tile(), 'the Sound tile is there');
  assert.match(tile().textContent, /Sound\s+On/); assert.equal(tile().getAttribute('aria-pressed'), 'true');
  tile().click();
  assert.equal(ev('UI.muted'), true);
  assert.equal(ev("$('modal').hidden"), false, 'the menu stays open');
  assert.match(tile().textContent, /Sound\s+Off/); assert.equal(tile().getAttribute('aria-pressed'), 'false');
  assert.equal(ev("localStorage.getItem('sot-mute')"), '1', 'and it is remembered');
  tile().click(); assert.equal(ev('UI.muted'), false); assert.match(tile().textContent, /Sound\s+On/);
  // Phones get the same tile; the NOC's own window is for screens that have room for one.
  ev("window.innerWidth=390;closeModal();renderAll();ACT.menu()");
  assert.ok(tile()); assert.match(d.querySelector('#modalCard [data-act="nocWindow"]').className, /hide-sm/);
  const c = css(dom);
  assert.match(c, /\.speed #muteBtn\{display:none\}body\.pz \.speed #muteBtn\{display:block\}/);
  assert.equal(d.querySelector('#hud [data-act="help"]'), null); assert.equal(d.querySelector('#hud [data-act="nocWindow"]'), null);
  assert.deepEqual(errors, []);
});

test('iPhone and iPad in a browser are offered the App Store app, everyone else a link to it in the menu', () => {
  const { ev, dom, errors } = load();
  const d = dom.window.document, AS = 'a[href="https://apps.apple.com/app/id6839522258"]';
  // A desktop browser: no card, but the menu and the start screen link to the app.
  ev("window.innerWidth=1280;localStorage.removeItem('sot-install-card');installCard=null;showTitle()");
  assert.equal(d.querySelector('#modalCard .ascard'), null);
  assert.ok(d.querySelector('#modalCard .ver ' + AS), 'the start screen footer links to the app');
  // An iPhone: the card sells the App Store app, not a home-screen bookmark, and so does the pitch before a new game.
  ev("Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',configurable:true});window.innerWidth=390;installCard=null;showTitle()");
  assert.ok(d.querySelector('#modalCard .ascard ' + AS), 'the card links to the App Store');
  assert.equal(d.querySelector('#modalCard .icard [data-act="install"]'), null, 'no home-screen install button on the card');
  ev("UI.pitched=false;beginGame('Test','fra',{mode:'normal',preset:'oncall'})");
  assert.ok(d.querySelector('#modal .ascta ' + AS), 'the pitch leads with the App Store');
  assert.ok(d.querySelector('#modal .ishome .isteps'), 'the home-screen steps are still there, folded away');
  d.querySelector('#modal [data-act="pitchSkip"]').click();
  assert.equal(ev("!!S&&S.name"), 'Test', 'playing in the browser anyway still starts the game');
  ev("closeModal();ACT.menu()");
  assert.ok(d.querySelector('#modal .menu-plugs ' + AS), 'the menu links to the app');
  assert.deepEqual(errors, []);
});

test('start screen: the install card shows on the first visits or until closed, then it is one line; Settings keeps the card', () => {
  const { ev, dom, errors } = load();
  const d = dom.window.document;
  ev("window.innerWidth=390;localStorage.removeItem('sot-install-card');installCard=null;showTitle()");
  assert.ok(d.querySelector('#modalCard .icard'), 'first visit: the card');
  assert.equal(ev("localStorage.getItem('sot-install-card')"), '1');
  ev("showTitle();showTitle()"); assert.equal(ev("localStorage.getItem('sot-install-card')"), '1', 'counted once per visit, not per render');
  ev("installCard=null;showTitle();installCard=null;showTitle()"); assert.ok(d.querySelector('#modalCard .icard'), 'third visit: still the card');
  ev("installCard=null;showTitle()");
  assert.equal(d.querySelector('#modalCard .icard'), null, 'fourth visit: no card');
  assert.ok(d.querySelector('#modalCard .iline [data-act="install"]'), 'but a line that still installs');
  // Closing it is for good.
  ev("localStorage.removeItem('sot-install-card');installCard=null;showTitle()");
  d.querySelector('#modalCard .icard [data-act="installHide"]').click();
  assert.equal(d.querySelector('#modalCard .icard'), null); assert.ok(d.querySelector('#modalCard .iline'));
  assert.equal(ev("localStorage.getItem('sot-install-card')"), 'x');
  ev("installCard=null;showTitle()"); assert.equal(d.querySelector('#modalCard .icard'), null, 'still closed on the next visit');
  assert.ok(d.querySelector('#nmIn'), 'the start screen is still the start screen');
  ev("ACT.settings()"); assert.ok(d.querySelector('#modalCard .icard'), 'Settings always has the card');
  assert.equal(d.querySelector('#modalCard .icard .ix'), null);
  // Storage that throws: the card simply stays.
  ev("ACT.settingsClose();installCard=null;Storage.prototype.getItem=()=>{throw new Error('no')};showTitle()");
  assert.ok(d.querySelector('#modalCard .icard'));
  assert.deepEqual(errors, []);
});

test('a badge note in the NOC log opens the wall of badges itself, not just the Goals tab; old saves keep opening', () => {
  const { ev, dom, errors } = load();
  ev(start);
  ev("UI.fold={};UI.left='noc';S.ach={};BADGES[0].ok=()=>true;checkBadges()");
  const id = ev("(S.log.find(e=>e.o&&e.o.a==='badges')||{}).id");
  assert.ok(id, 'a badge was unlocked and logged with its own target');
  assert.equal(ev("!!document.querySelector('#leftBody .badges,#leftBody .bgrid,#leftBody .badge')&&leftFolded('badges')"), false);
  ev(`ACT.logOpen({id:${JSON.stringify(id)}})`);
  assert.equal(ev('UI.left'), 'goals'); assert.equal(ev("leftFolded('badges')"), true, 'the grid is open');
  assert.equal(ev("document.querySelector('#leftBody .bhead [data-act=\"leftFold\"]').textContent"), '▾ ' + ev("tr('common.hide')"));
  assert.equal(ev("document.querySelector('#leftBody .bhead [data-act=\"leftFold\"]').getAttribute('aria-expanded')"), 'true');
  // The target survives a save, and a goal note still opens just the tab.
  assert.equal(ev("JSON.stringify(migrate(JSON.parse(JSON.stringify(S))).log.find(e=>e.o&&e.o.a==='badges').o)"), '{"a":"badges"}');
  ev("UI.fold={};S.log.unshift({id:'old1',t:'x',k:'goal',at:Date.now(),d:S.day,o:{a:'tab',v:'goals'}});UI.left='noc';ACT.logOpen({id:'old1'})");
  assert.equal(ev('UI.left'), 'goals'); assert.equal(ev("leftFolded('badges')"), false);
  assert.deepEqual(errors, []);
});

test('tapping a badge toast opens Goals with the wall of badges unfolded, and the toast goes', () => {
  const { ev, dom, errors } = load();
  const d = dom.window.document;
  ev(start);
  ev("UI.fold={};UI.left='noc';S.ach={};BADGES[0].ok=()=>true;$('toasts').innerHTML='';checkBadges()");
  const t = d.querySelector('#toasts .toast.btoast');
  assert.ok(t, 'the badge toast is tappable');
  assert.equal(t.dataset.act, 'badgesOpen'); assert.equal(t.getAttribute('role'), 'button');
  assert.match(css(dom), /\.toast\.btoast\{pointer-events:auto;cursor:pointer\}/);
  ev("window.innerWidth=390;renderAll();selectCity(S.home)");
  t.querySelector('.tx').click();
  assert.equal(ev('UI.left'), 'goals'); assert.equal(ev('UI.leftOpen'), true); assert.equal(ev("leftFolded('badges')"), true);
  assert.equal(ev('UI.sel'), null, 'on a phone the city sheet makes way');
  assert.equal(d.querySelectorAll('#toasts .btoast').length, 0);
  assert.ok(d.querySelector('#leftBody .badges'), 'the grid is shown');
  assert.deepEqual(errors, []);
});
})();
