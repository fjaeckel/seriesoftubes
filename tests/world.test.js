// The world: cities, countries, borders and where cables land.
// One block per area, each in a function of its own so their names never clash.

// ─── any-home-city ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const choose = (ev, v) => ev(`(()=>{const s=document.getElementById('homeSel');s.value=${lit(v)};s.dispatchEvent(new Event('change',{bubbles:true}));})()`);

test('picking any city starts the network there, and the line under the drawer follows the choice', () => {
  const { ev, errors } = load();
  ev("ACT.titleStep({s:'co'})");
  choose(ev, 'lis');
  assert.equal(ev('UI.startCity'), 'lis');
  assert.equal(ev("document.getElementById('homeWhat').textContent"), 'Lisbon · ' + ev("REG[CITY.lis.reg]"), 'and names the city in full');
  choose(ev, 'nyc');
  assert.equal(ev("document.getElementById('homeWhat').textContent"), ev("tr('title.huge_eyeball_market_pricey')"), 'a suggested home says what it is like');
  choose(ev, 'akl');
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip()");
  assert.equal(ev('S.home'), 'akl');
  assert.ok(ev("!!S.pops.akl"), 'the first POP is in Auckland');
  assert.ok(ev("NETS.some(n=>sellsAt(n,'akl'))"), 'with transit to buy');
  assert.deepEqual(errors, []);
});
})();

// ─── au-north ──────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #255: northern Australia. Port Hedland lands the cable up to Darwin and the one out to Singapore, Townsville is North
// Queensland's data centre, Alice Springs sits in the middle with no sea at all. In the wet season (November to April)
// a cut on land in the tropical north takes twice as long to reach.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const J = (ev, code) => JSON.parse(ev(`JSON.stringify(${code})`));

test('#255 the wet season doubles the time to reach a cut in the tropical north, and only there', () => {
  const { ev, errors } = load();
  ev("ACT.start({});S.cash=1e9;S.lvl=6;for(const g of GOALS)S.done[g.id]=0;S.nextFail=S.nextEvent=1e9;");
  const cut = (a, b, month) => {
    ev(`S.day=dayOf(cal(S.day).y,${month},15);S.inc=[];S.links=[{id:'l',a:'${a}',b:'${b}',kind:'wave',sub:false,tier:0,km:kmBetween('${a}','${b}'),cut:0,mo:1000}];compute();`);
    ev("Math.random=(()=>{let s=7;return()=>{s=(s*16807)%2147483647;return s/2147483647;};})();fireFailure('cut')");
    const i = J(ev, "S.inc.find(i=>i.type==='cut')");
    return { days: i.until - ev('S.day'), msg: i.msg };
  };
  const wet = cut('tsv', 'bne', 0), dry = cut('tsv', 'bne', 6), south = cut('syd', 'mel', 0);
  assert.equal(wet.days, dry.days * 2, 'January takes twice as long as July in Townsville');
  assert.match(wet.msg, /wet season washed out the track/);
  assert.doesNotMatch(dry.msg, /wet season/);
  assert.equal(south.days, dry.days, 'Sydney–Melbourne has no wet season');
  assert.equal(ev("CITY.drw.wet&&CITY.phe.wet&&!CITY.asp.wet"), true, 'Darwin is tropical too; Alice Springs is desert');
  assert.deepEqual(errors, []);
});
})();

// ─── bilbao-landing ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

const start = "ACT.start({});S.cash=1e9;S.nextFail=1e9;S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0";

test('transit and peers in Bilbao: the big carriers, Drizzle Electric and Tangerine Telecom; old saves still load', () => {
  const { ev, errors } = load();
  ev(start);
  for (const n of ['lvl', 'cog', 'skl', 'drz', 'tng']) assert.equal(ev(`NET.${n}.pops.includes('bio')`), true, `${n} is in Bilbao`);
  assert.equal(ev("CITY_PDB.bio.join()"), '1,8,1341', 'PeeringDB: one facility, eight networks');
  ev("ACT.buildPop({city:'bio'})");
  for (const n of ['drz', 'tng']) {
    ev(`ACT.buyTransit({city:'bio',net:'${n}',tier:1})`);
    assert.equal(ev(`S.transit.some(t=>t.city==='bio'&&t.net==='${n}')`), true, `${n} sells transit in Bilbao`);
  }
  // A save from before: a Marea link between Ashburn and Madrid.
  ev("ACT.buildPop({city:'ash'});ACT.buildPop({city:'mad'})");
  const save = JSON.parse(ev("JSON.stringify(Object.assign(JSON.parse(JSON.stringify(S)),{links:[{id:'old1',a:'ash',b:'mad',kind:'wave',tier:2,km:6500,mo:100,cut:0,sub:true,cable:'marea',ready:0}]}))"));
  const out = JSON.parse(ev(`JSON.stringify(sanitize(JSON.parse(${lit(JSON.stringify(save))})).links.map(l=>[l.a,l.b,l.cable]))`));
  assert.deepEqual(out, [['ash', 'mad', null]], 'the link survives as a plain subsea link');
  for (const z of [0.35, 1.4, 6]) ev(`cam.z=${z};draw(performance.now())`);
  assert.deepEqual(errors, []);
});
})();

// ─── border-closed-links ───────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #329: a link a political event takes down (the Gulf spat, Russia's sovereign internet drill) is drawn broken on
// the map, so its panel must say why and for how long, and the link modal must warn before you lease one.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.cash=1e9;S.lvl=13;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;";
const panel = ev => ev("document.getElementById('panel').textContent");

test('#329 a link down for the Gulf spat says so in its panel, with the days left', () => {
  const { ev, errors } = load();
  ev(start + "ACT.launchBB({city:'doh'});S.pops.auh={day:0,bb:null,boost:0,down:0,routers:1,gen:false,rgen:3};compute()");
  ev("S.links.push({id:'w1',a:'doh',b:'auh',kind:'wave',tier:0,km:300,sub:false,mo:1,cut:0,day:0})");
  const id = 'w1';
  ev('S.ev.gulf=S.day+40;compute()');
  assert.equal(ev(`linkDown(S.links.find(l=>l.id==='${id}'))`), true, 'the spat takes it down');
  ev(`selectLink('${id}')`);
  assert.match(panel(ev), /Border closed/);
  assert.match(panel(ev), /Qatar/);
  assert.match(panel(ev), /Back in 40 days/);
  // Leasing another one now warns that it stays dark.
  ev("openLinkModal('doh','auh')");
  assert.match(ev("document.getElementById('modalCard').textContent"), /stay dark/);
  assert.match(ev("dfModalBody('doh','auh',300,0)"), /stay dark/, 'dark fiber warns too');
  // On a phone the panel is a bottom sheet with the same note.
  ev(`closeModal();window.innerWidth=390;selectLink('${id}')`);
  assert.match(panel(ev), /Border closed/);
  ev('window.innerWidth=1280');
  // After the spat, nothing about it.
  ev('S.ev.gulf=0;compute();closeModal()');
  ev(`selectLink('${id}')`);
  assert.doesNotMatch(panel(ev), /Border closed/);
  ev("openLinkModal('doh','auh')");
  assert.doesNotMatch(ev("document.getElementById('modalCard').textContent"), /stay dark/);
  assert.deepEqual(errors, []);
});
})();

// ─── borders-overland ──────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Fiber over land inside one country: cities on land with no road in (Russia's Arctic and Kamchatka, Alaska, Greenland's
// towns) can be dug to from the rest of their own country, and only their own. North and South Korea, like Kyiv and
// Moscow, get no circuit between them at all.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.cash=1e9;S.lvl=13;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;";

test('cities of one country on one piece of land can build terrestrial fiber between them', () => {
  const { ev, errors } = load();
  ev(start);
  for (const [a, b, why] of [['pvs', 'dyr', 'Pevek–Anadyr, both Chukotka'], ['pvs', 'mos', 'Pevek–Moscow, across Russia'], ['pkc', 'dyr', 'Kamchatka–Anadyr'],
    ['jnu', 'sea', 'Juneau–Seattle, both US'], ['brw', 'ome', "Alaska's Arctic coast"], ['nuk', 'sis', "Greenland's towns, one island"]]) {
    assert.equal(ev(`isSub('${a}','${b}')`), false, `${why}: over land`);
    assert.equal(ev(`dfAllowed('${a}','${b}')`), true, `${why}: dark fiber can be built`);
    assert.equal(ev(`landMult('${a}','${b}')`) < 45, true, `${why}: not priced as a crossing between continents`);
  }
  // Inside one country the route may run the long way round (#527): Kamchatka to Vladivostok, round the Sea of Okhotsk.
  assert.equal(ev("isSub('pkc','vvo')"), false, 'Kamchatka–Vladivostok: Russia may dig round the Sea of Okhotsk');
  assert.ok(ev("landKm('pkc','vvo')") > 1.5 * ev("kmBetween('pkc','vvo')"), 'Kamchatka–Vladivostok runs round the sea');
  ev("UI.lmode='wave';openLinkModal('pvs','dyr')");
  assert.match(ev("document.getElementById('modalCard').textContent"), /Terrestrial/);
  assert.deepEqual(errors, []);
});

test('no circuit of any kind between North and South Korea, and still none between Kyiv and Moscow', () => {
  const { ev, errors } = load();
  ev(start + "ACT.launchBB({city:'icn'});S.pops.fnj={day:0,bb:null,boost:0,down:0,routers:1,gen:false,rgen:3};compute()");
  for (const [a, b, msg] of [['icn', 'fnj', /North and South Korea/], ['fnj', 'icn', /North and South Korea/], ['kyv', 'mos', /Kyiv and Moscow/]]) {
    ev(`UI.pending=null;openLinkModal('${a}','${b}')`);
    assert.match(ev("document.getElementById('modalCard').textContent"), msg);
    assert.equal(ev('UI.pending'), null, 'nothing to order');
    assert.equal(ev(`dfAllowed('${a}','${b}')`), false);
  }
  // Even an action called directly (an agent, a stale window) builds nothing.
  const n = ev('S.links.length');
  ev("UI.pending={a:'icn',b:'fnj'};ACT.buildLink({tier:0});UI.pending={a:'icn',b:'fnj'};UI.dfSrc='build';ACT.orderDf();UI.pending={a:'icn',b:'fnj'};ACT.orderCable()");
  assert.equal(ev('S.links.length'), n);
  // Seoul and Pyongyang are still on one landmass, but a latency customer cannot count on a link between them.
  assert.ok(ev("latFloor('icn','fnj')") > ev("latMaxOf('icn','fnj')"));
  assert.deepEqual(errors, []);
});
})();

// ─── capitals ──────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Every UN member's capital is a city on the map (Vatican City is served from Rome, five kilometres away). Each region's
// list grows as its capitals arrive; a capital is there when a city of that country sits within 25 km of it, or carries
// its name.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const { ev } = load();
const cities = JSON.parse(ev('JSON.stringify(CITIES.filter(c=>!c.off).map(c=>({id:c.id,name:c.name,cc:c.cc,ll:[c.lon,c.lat],capital:!!c.capital})))'));
const R = Math.PI / 180, km = (a, b) => 6371 * Math.acos(Math.min(1, Math.sin(a[1] * R) * Math.sin(b[1] * R) + Math.cos(a[1] * R) * Math.cos(b[1] * R) * Math.cos((a[0] - b[0]) * R)));
const at = (k, ll) => cities.find((c) => c.cc === k.slice(0, 2) && (km(c.ll, ll) < 25 || c.name === k.slice(3)));
const missing = (caps) => Object.entries(caps).filter(([k, ll]) => !at(k, ll)).map(([k]) => k);

const AMERICAS = {
  'AG Saint John\'s': [-61.85, 17.12], 'BS Nassau': [-77.35, 25.05], 'BB Bridgetown': [-59.62, 13.10], 'BZ Belmopan': [-88.77, 17.25], 'BO Sucre': [-65.26, -19.03],
  'BR Brasília': [-47.88, -15.79], 'CA Ottawa': [-75.70, 45.42], 'CL Santiago': [-70.67, -33.45], 'CO Bogotá': [-74.07, 4.71], 'CR San José': [-84.08, 9.93],
  'CU Havana': [-82.37, 23.11], 'DM Roseau': [-61.39, 15.30], 'DO Santo Domingo': [-69.93, 18.49], 'EC Quito': [-78.47, -0.18], 'SV San Salvador': [-89.19, 13.69],
  'GD Saint George\'s': [-61.75, 12.05], 'GT Guatemala City': [-90.51, 14.63], 'GY Georgetown': [-58.16, 6.80], 'HT Port-au-Prince': [-72.34, 18.54],
  'HN Tegucigalpa': [-87.19, 14.07], 'JM Kingston': [-76.79, 17.97], 'MX Mexico City': [-99.13, 19.43], 'NI Managua': [-86.25, 12.13], 'PA Panama City': [-79.52, 8.98],
  'PY Asunción': [-57.58, -25.26], 'PE Lima': [-77.04, -12.05], 'KN Basseterre': [-62.72, 17.30], 'LC Castries': [-60.99, 14.01], 'VC Kingstown': [-61.22, 13.16],
  'SR Paramaribo': [-55.20, 5.85], 'TT Port of Spain': [-61.51, 10.66], 'US Washington': [-77.04, 38.91], 'UY Montevideo': [-56.16, -34.90], 'VE Caracas': [-66.90, 10.49],
  'AR Buenos Aires': [-58.38, -34.60],
};

const EUROPE = {
  'AL Tirana': [19.82, 41.33], 'AD Andorra la Vella': [1.52, 42.51], 'AT Vienna': [16.37, 48.21], 'BY Minsk': [27.56, 53.90], 'BE Brussels': [4.35, 50.85],
  'BA Sarajevo': [18.41, 43.86], 'BG Sofia': [23.32, 42.70], 'HR Zagreb': [15.98, 45.81], 'CY Nicosia': [33.38, 35.19], 'CZ Prague': [14.44, 50.08],
  'DK Copenhagen': [12.57, 55.68], 'EE Tallinn': [24.75, 59.44], 'FI Helsinki': [24.94, 60.17], 'FR Paris': [2.35, 48.86], 'DE Berlin': [13.40, 52.52],
  'GR Athens': [23.73, 37.98], 'HU Budapest': [19.04, 47.50], 'IS Reykjavik': [-21.94, 64.15], 'IE Dublin': [-6.26, 53.35], 'IT Rome': [12.50, 41.90],
  'LV Riga': [24.11, 56.95], 'LI Vaduz': [9.52, 47.14], 'LT Vilnius': [25.28, 54.69], 'LU Luxembourg': [6.13, 49.61], 'MT Valletta': [14.51, 35.90],
  'MD Chișinău': [28.86, 47.01], 'MC Monaco': [7.42, 43.74], 'ME Podgorica': [19.26, 42.44], 'NL Amsterdam': [4.90, 52.37], 'MK Skopje': [21.43, 41.99],
  'NO Oslo': [10.75, 59.91], 'PL Warsaw': [21.01, 52.23], 'PT Lisbon': [-9.14, 38.72], 'RO Bucharest': [26.10, 44.43], 'RU Moscow': [37.62, 55.76],
  'SM San Marino': [12.45, 43.94], 'RS Belgrade': [20.46, 44.79], 'SK Bratislava': [17.11, 48.15], 'SI Ljubljana': [14.51, 46.06], 'ES Madrid': [-3.70, 40.42],
  'SE Stockholm': [18.07, 59.33], 'CH Bern': [7.45, 46.95], 'UA Kyiv': [30.52, 50.45], 'GB London': [-0.13, 51.51],
};

const MIDEAST = {
  'AF Kabul': [69.17, 34.53], 'AM Yerevan': [44.51, 40.18], 'AZ Baku': [49.87, 40.41], 'BH Manama': [50.59, 26.23], 'GE Tbilisi': [44.79, 41.72],
  'IR Tehran': [51.39, 35.69], 'IQ Baghdad': [44.37, 33.31], 'IL Jerusalem': [35.21, 31.77], 'JO Amman': [35.93, 31.95], 'KZ Astana': [71.45, 51.17],
  'KW Kuwait City': [47.99, 29.38], 'KG Bishkek': [74.59, 42.87], 'LB Beirut': [35.50, 33.89], 'OM Muscat': [58.41, 23.59], 'PK Islamabad': [73.05, 33.68],
  'QA Doha': [51.53, 25.29], 'SA Riyadh': [46.68, 24.71], 'SY Damascus': [36.29, 33.51], 'TJ Dushanbe': [68.77, 38.56], 'TR Ankara': [32.86, 39.93],
  'TM Ashgabat': [58.38, 37.95], 'AE Abu Dhabi': [54.37, 24.45], 'UZ Tashkent': [69.24, 41.30], 'YE Sanaa': [44.19, 15.37],
};

const AFRICA = {
  'AO Luanda': [13.23, -8.84], 'BF Ouagadougou': [-1.53, 12.37], 'BI Gitega': [29.92, -3.43], 'BJ Porto-Novo': [2.63, 6.50], 'BW Gaborone': [25.91, -24.65],
  'CD Kinshasa': [15.27, -4.32], 'CF Bangui': [18.56, 4.39], 'CG Brazzaville': [15.24, -4.27], 'CI Yamoussoukro': [-5.28, 6.82], 'CM Yaoundé': [11.50, 3.87],
  'CV Praia': [-23.51, 14.93], 'DJ Djibouti': [43.15, 11.59], 'DZ Algiers': [3.06, 36.75], 'EG Cairo': [31.24, 30.04], 'ER Asmara': [38.93, 15.32],
  'ET Addis Ababa': [38.75, 9.03], 'GA Libreville': [9.45, 0.39], 'GH Accra': [-0.19, 5.60], 'GM Banjul': [-16.58, 13.45], 'GN Conakry': [-13.68, 9.64],
  'GQ Malabo': [8.78, 3.75], 'GW Bissau': [-15.60, 11.86], 'KE Nairobi': [36.82, -1.29], 'KM Moroni': [43.26, -11.70], 'LR Monrovia': [-10.80, 6.30],
  'LS Maseru': [27.48, -29.31], 'LY Tripoli': [13.19, 32.89], 'MA Rabat': [-6.84, 34.02], 'MG Antananarivo': [47.52, -18.88], 'ML Bamako': [-8.00, 12.64],
  'MR Nouakchott': [-15.98, 18.09], 'MU Port Louis': [57.50, -20.16], 'MW Lilongwe': [33.79, -13.96], 'MZ Maputo': [32.57, -25.97], 'NA Windhoek': [17.08, -22.56],
  'NE Niamey': [2.11, 13.51], 'NG Abuja': [7.49, 9.06], 'RW Kigali': [30.06, -1.94], 'SC Victoria': [55.45, -4.62], 'SD Khartoum': [32.53, 15.50],
  'SL Freetown': [-13.23, 8.48], 'SN Dakar': [-17.45, 14.69], 'SO Mogadishu': [45.32, 2.05], 'SS Juba': [31.58, 4.86], 'ST São Tomé': [6.73, 0.34],
  'SZ Mbabane': [31.14, -26.31], 'TD N’Djamena': [15.04, 12.13], 'TG Lomé': [1.22, 6.13], 'TN Tunis': [10.18, 36.81], 'TZ Dodoma': [35.74, -6.16],
  'UG Kampala': [32.58, 0.35], 'ZA Pretoria': [28.19, -25.75], 'ZM Lusaka': [28.32, -15.39], 'ZW Harare': [31.05, -17.83],
};

const ASIAPAC = {
  'AU Canberra': [149.13, -35.28], 'BD Dhaka': [90.41, 23.81], 'BN Bandar Seri Begawan': [114.94, 4.89], 'BT Thimphu': [89.64, 27.47], 'CN Beijing': [116.40, 39.90],
  'FJ Suva': [178.44, -18.14], 'FM Palikir': [158.16, 6.92], 'ID Jakarta': [106.85, -6.21], 'IN New Delhi': [77.21, 28.61], 'JP Tokyo': [139.69, 35.69],
  'KH Phnom Penh': [104.92, 11.56], 'KI Tarawa': [172.98, 1.33], 'KP Pyongyang': [125.76, 39.04], 'KR Seoul': [126.98, 37.57], 'LA Vientiane': [102.63, 17.97],
  'LK Sri Jayawardenepura Kotte': [79.89, 6.89], 'MH Majuro': [171.38, 7.09], 'MM Naypyidaw': [96.13, 19.76], 'MN Ulaanbaatar': [106.92, 47.92], 'MV Malé': [73.51, 4.18],
  'MY Kuala Lumpur': [101.69, 3.14], 'NP Kathmandu': [85.32, 27.72], 'NR Yaren': [166.92, -0.55], 'NZ Wellington': [174.78, -41.29], 'PG Port Moresby': [147.18, -9.44],
  'PH Manila': [120.98, 14.60], 'PW Ngerulmud': [134.62, 7.50], 'SB Honiara': [159.95, -9.43], 'SG Singapore': [103.82, 1.35], 'TH Bangkok': [100.50, 13.76],
  'TL Dili': [125.57, -8.56], 'TO Nukuʻalofa': [-175.20, -21.14], 'TV Funafuti': [179.19, -8.52], 'VN Hanoi': [105.85, 21.03], 'VU Port Vila': [168.32, -17.73],
  'WS Apia': [-171.76, -13.83],
};

test('the five tables are the 193 UN members, each once', () => {
  const all = [AMERICAS, EUROPE, MIDEAST, ASIAPAC, AFRICA].flatMap((t) => Object.keys(t).map((k) => k.slice(0, 2)));
  assert.equal(all.length, 193);
  assert.equal(new Set(all).size, 193);
});

test('every capital of Africa is a city', () => {
  assert.equal(Object.keys(AFRICA).length, 54);
  assert.deepEqual(missing(AFRICA), []);
});

test('every capital of Asia and the Pacific is a city', () => {
  assert.equal(Object.keys(ASIAPAC).length, 36);
  assert.deepEqual(missing(ASIAPAC), []);
});

test('every capital of the Middle East, the Caucasus and Central Asia is a city', () => {
  assert.equal(Object.keys(MIDEAST).length, 24);
  assert.deepEqual(missing(MIDEAST), []);
  // Bahrain is an island on its cables; the groups already in the game serve the new countries they really run
  assert.ok(ev("CITY.bah.land!==CITY.ruh.land&&CABLE_PAIRS.some(p=>p.cid==='falcon'&&(p.a==='bah'||p.b==='bah'))"));
  for (const [n, cc] of [['stc', 'KW'], ['ord', 'IQ'], ['tng', 'JO'], ['mgf', 'TJ'], ['zai', 'BH']]) assert.ok(ev(`[].concat(NET.${n}.cc).includes('${cc}')`), `${n} serves ${cc}`);
});

test('every capital of Europe is a city', () => {
  assert.equal(Object.keys(EUROPE).length, 44, 'the 44 UN members in Europe (Turkey is with the Middle East)');
  assert.deepEqual(missing(EUROPE), []);
  // the islands land their real cables, and the group networks really serve the new countries
  for (const c of ['mla', 'nic']) assert.ok(ev(`CABLE_PAIRS.some(p=>p.cid==='peace'&&(p.a==='${c}'||p.b==='${c}'))`), `${c} on PEACE`);
  for (const [n, cc] of [['aat', 'HR'], ['tng', 'MD'], ['mts', 'BA'], ['mgt', 'MK'], ['vdp', 'AL'], ['tim', 'SM']]) assert.ok(ev(`[].concat(NET.${n}.cc).includes('${cc}')`), `${n} serves ${cc}`);
});

test('every capital of the Americas is a city', () => {
  assert.equal(Object.keys(AMERICAS).length, 35, 'the 35 UN members of the Americas');
  assert.deepEqual(missing(AMERICAS), []);
});

test('capitals are flagged, so the density rule lets small ones sit near a big city', () => {
  const unflagged = Object.entries(AMERICAS).map(([k, ll]) => at(k, ll))
    .filter((c) => c && !['BS', 'BB', 'BR', 'CA', 'CL', 'CO', 'CR', 'CU', 'DO', 'EC', 'GT', 'JM', 'MX', 'PA', 'PY', 'PE', 'TT', 'US', 'UY', 'VE', 'AR'].includes(c.cc)).filter((c) => !c.capital).map((c) => c.id);
  assert.deepEqual(unflagged, []);
});
})();

// ─── china-gateways ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Mainland China, closer to how it works: a new link into it starts at a gateway (CN_GATE: Hong Kong or Seoul); only
// the state carriers own fiber there, so foreign networks lease waves; a carrier's POPs stand in the big cities, licensed,
// the campus towns being for the Hyperscaler's partners; the licence is a real joint venture's price and wait; the
// regular border loses a tenth on average. Links a save already has into China keep loading and carrying traffic.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.cash=1e9;S.lvl=13;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;S.cnLic={state:'ok'};";
const pop = c => `S.pops.${c}={day:0,bb:null,boost:0,down:0,routers:1,gen:false,rgen:3};`;
const links = (ev, a, b) => ev(`S.links.filter(l=>[l.a,l.b].sort().join()===[${JSON.stringify(a)},${JSON.stringify(b)}].sort().join()).length`);
const modal = ev => ev("document.getElementById('modal').textContent");
function game(t) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev(start + ['fra', 'tok', 'sin', 'mos', 'hkg', 'icn', 'pek', 'sha'].map(pop).join('') + 'compute()');
  return h;
}
const wave = (ev, a, b) => ev(`UI.pending={a:'${a}',b:'${b}'};UI.via='';UI.cnPrem=false;UI.route='';ACT.buildLink({tier:0})`);

test('a wave into mainland China is leased only from Hong Kong or Seoul', (t) => {
  const { ev, errors } = game(t);
  for (const [a, b] of [['fra', 'pek'], ['tok', 'sha'], ['sin', 'sha'], ['mos', 'pek'], ['pek', 'fra']]) {
    wave(ev, a, b);
    assert.equal(links(ev, a, b), 0, `${a}–${b} is refused`);
  }
  ev("openLinkModal('fra','pek')");
  assert.match(modal(ev), /only in Hong Kong and Seoul/);
  wave(ev, 'hkg', 'pek');
  assert.equal(links(ev, 'hkg', 'pek'), 1, 'Hong Kong–Beijing over land');
  wave(ev, 'icn', 'sha');
  assert.equal(links(ev, 'icn', 'sha'), 1, 'Seoul–Shanghai under the sea');
  wave(ev, 'sin', 'hkg');
  assert.equal(links(ev, 'sin', 'hkg'), 1, 'Hong Kong itself is open to everyone');
  // Inside China, from China: no border, no gate needed.
  wave(ev, 'pek', 'sha');
  assert.equal(links(ev, 'pek', 'sha'), 1);
  assert.equal(ev("hsOpsWaveQuote('fra','pek',10)"), null, "the Hyperscaler's wave order never quotes one either");
  assert.deepEqual(errors, []);
});

test('the big cities of mainland China open in every game, with the licence and through the gateways like Beijing', (t) => {
  const { ev, errors } = game(t);
  assert.equal(ev("hyper()"), false);
  assert.equal(ev("['gzh','ctu','wuh'].every(cityOn)&&!cityOn('zhy')"), true, 'on the map, and the campus towns are not');
  ev("S.cnLic={state:'none'};ACT.buildPop({city:'gzh'})");
  assert.equal(ev("!!S.pops.gzh"), false, 'no POP without a licence');
  ev("S.cnLic={state:'ok'};ACT.buildPop({city:'gzh'});ACT.buildPop({city:'hak'})");
  assert.equal(ev("!!S.pops.gzh&&!!S.pops.hak"), true);
  wave(ev, 'sin', 'gzh');
  assert.equal(links(ev, 'sin', 'gzh'), 0, 'Singapore is no gateway');
  wave(ev, 'hkg', 'gzh');
  assert.equal(links(ev, 'hkg', 'gzh'), 1);
  wave(ev, 'gzh', 'hak');
  assert.equal(links(ev, 'gzh', 'hak'), 1, 'Hainan is one cable hop away');
  assert.equal(ev("dfAllowed('gzh','ctu')||homeOk('gzh')"), false, 'no fiber of your own, and nobody starts there');
  assert.deepEqual(errors, []);
});

test('a save with a wave into China from elsewhere keeps it, and it still carries traffic', (t) => {
  const h = load();
  t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  ev(start + "ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});" + pop('pek') +
    "S.links.push({id:'old1',a:'fra',b:'pek',kind:'wave',border:true,premium:false,tier:0,km:7781,sub:false,mo:1,mult:3,trench:'old1',cut:0,day:0});ACT.launchBB({city:'pek'});compute()");
  ev("(()=>{const q=parseSave(JSON.stringify(packSave(S)));S=migrate(q.s);compute()})()");
  assert.equal(ev("S.links.some(l=>l.id==='old1')"), true);
  assert.ok(ev("(R.load&&R.load.old1)||0") > 0, 'traffic still crosses on it');
  assert.deepEqual(errors, []);
});
})();

// ─── city-size ─────────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A game with three POPs around Europe, and a hook that keeps the cities cityRoom() saw on the last frame.
function game(t) {
  const h = load();
  t.after(() => h.dom.window.close());
  h.ev("ACT.start({});S.lvl=6;S.cash=1e9;for(const c of ['ams','lon','par'])ACT.buildPop({city:c});UI.speed=0;compute()");
  h.ev("window.__v=null;const o=cityRoom;cityRoom=(v,s)=>{o(v,s);window.__v=v;}");
  return h;
}
// Draw one frame at a zoom and return what each visible city got: tier, room, dot or not, label or not.
const frame = (ev, z, x = 1040, y = 300) => {
  ev(`window.__v=null;cam.x=${x};cam.y=${y};cam.z=${z};draw(0)`);
  return JSON.parse(ev("JSON.stringify((window.__v||[]).map(v=>({id:v.C.id,P:v.C.P,t:cTier(v.C.id),sx:v.sx,sy:v.sy,r:v.r,dem:v.dem,pr:v.pr,ly:v.ly})))"));
};
const near = (a, b) => Math.hypot(a.sx - b.sx, a.sy - b.sy) < a.r + b.r - 1e-6;

test('five city sizes from eyeballs: megacities are rare, outposts are huts', t => {
  const { ev, errors } = game(t);
  assert.equal(ev("cTier('sha')"), 4, 'Shanghai');
  assert.equal(ev("cTier('nyc')"), 4, 'New York');
  assert.equal(ev("cTier('dks')"), 0, 'Dikson');
  const n = JSON.parse(ev("JSON.stringify([0,1,2,3,4].map(t=>CITIES.filter(C=>cTier(C.id)===t).length))"));
  assert.ok(n.every(x => x > 0), `every size is used: ${n}`);
  assert.ok(n[4] <= 20, `megacities stay rare: ${n[4]}`);
  // bigger cities draw bigger, near and far
  assert.equal(ev("[1,2,3,4].every(t=>SKY_H[t]>SKY_H[t-1]&&SKY_W[t]>SKY_W[t-1]&&FAR_R[t]>FAR_R[t-1])"), true);
  assert.deepEqual(errors, []);
});

test('a city above another needs less room than one beside it: Tallinn keeps its skyline under Helsinki', t => {
  const { ev, errors } = game(t);
  // The same two cities, the same distance apart on screen: stacked they both fit, side by side the smaller is a dot.
  const room = (dx, dy) => JSON.parse(ev(`JSON.stringify((()=>{const v=[{C:CITY.hel,sx:500,sy:300},{C:CITY.tll,sx:${500 + dx},sy:${300 + dy}}];cityRoom(v,1.35);return v.map(x=>x.dem);})())`));
  assert.deepEqual(room(0, 45), [false, false], 'above each other');
  assert.deepEqual(room(45, 0), [false, true], 'side by side');
  // And on the map, where the city finder lands (zoom 7): both capitals drawn, Tallinn at its real spot.
  const f = frame(ev, 7, ev('CITY.tll.x'), ev('CITY.tll.y'));
  assert.deepEqual(['hel', 'tll'].map(id => f.find(v => v.id === id).dem), [false, false]);
  assert.deepEqual(errors, []);
});

test('a big city keeps its name among the dots of small ones, and never over another name', t => {
  const { ev, errors } = game(t);
  // Moscow with a ring of dots right where its name goes: covered, not a reason to leave it nameless.
  ev("for(let i=0;i<24;i++){const c={...CITY.dks,id:'q'+i,x:CITY.mos.x-40+(i%12)*7,y:CITY.mos.y+(i<12?14:-26),P:1};CITIES.push(c);CITY[c.id]=c;CIDX[c.id]=CITIES.length-1;}");
  const f = frame(ev, 1.7, ev('CITY.mos.x'), ev('CITY.mos.y')), mos = f.find(v => v.id === 'mos');
  assert.ok(f.some(v => v.id[0] === 'q' && v.dem), 'dots around it');
  assert.notEqual(mos.ly, null);
  assert.deepEqual(errors, []);
});

test('Tallinn is a harbour town like Helsinki: on land, with its bay right above it', t => {
  const { ev, errors } = game(t);
  // Half a map pixel is about 5 km here: the drawn bay reaches down to where Tallinn is drawn.
  const shore = id => JSON.parse(ev(`JSON.stringify((c=>[onLand(c.x,c.y),onLand(c.x,c.y-0.5)])(CITY.${id}))`));
  assert.deepEqual(shore('tll'), [true, false]);
  assert.deepEqual(errors, []);
});
})();

// ─── colombia-coast ────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// #416 follow-up: Colombia's Caribbean cables land where they really do, in Cartagena (PCCS, ARCOS, CFX-1) and
// Barranquilla (AMX-1), not 2,600 m up in Bogotá. Older saves keep the waves and IRUs they hold on the old pairs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load: load0 } = require('./harness');

const load = t => { const h = load0(); t.after(() => h.dom.window.close()); return h; };
const pairs = (ev, cid) => JSON.parse(ev(`JSON.stringify(CABLE_PAIRS.filter(p=>p.cid==='${cid}').map(p=>p.a+'-'+p.b))`));

test('an older save keeps its waves and IRUs on the old pairs, still drawn to Bogotá', t => {
  const { ev, errors } = load(t);
  ev("ACT.start({});S.cash=1e9;for(const c of ['mia','bog','kin'])if(!S.pops[c])ACT.buildPop({city:c});");
  // What a save from before holds: a PCCS wave Miami–Bogotá and a CFX-1 IRU Kingston–Bogotá.
  ev("S.links.push({id:'old1',a:'mia',b:'bog',kind:'wave',tier:2,km:2400,sub:true,cable:'pccs',cut:0,mo:9000},{id:'old2',a:'bog',b:'kin',kind:'df',km:1900,sub:true,cable:'cfx',cut:0,mo:20000,pairs:1,sys:'lite',ch:['zr4']})");
  ev('S=migrate(JSON.parse(JSON.stringify(S)));compute()');
  const kept = JSON.parse(ev("JSON.stringify(S.links.filter(l=>l.id.startsWith('old')).map(l=>[l.id,l.a,l.b,l.cable]))"));
  assert.deepEqual(kept, [['old1', 'mia', 'bog', 'pccs'], ['old2', 'bog', 'kin', 'cfx']], 'both kept, cables and all');
  for (const [id, a, b] of [['old1', 'mia', 'bog'], ['old2', 'bog', 'kin']]) {
    const p = JSON.parse(ev(`JSON.stringify(cablePair(S.links.find(l=>l.id==='${id}').cable,'${a}','${b}'))`));
    assert.ok(p, `${id}: its cable still resolves`);
    assert.deepEqual([p.a, p.b], [a, b], `${id}: in the link's direction`);
    const ends = [p.pts[0], p.pts[p.pts.length - 1]], A = JSON.parse(ev(`JSON.stringify([CITY.${a}.x,CITY.${a}.y])`)), B = JSON.parse(ev(`JSON.stringify([CITY.${b}.x,CITY.${b}.y])`)), W = ev('W');
    const at = (q, c) => Math.abs(q[1] - c[1]) < 1e-9 && Math.abs(((q[0] - c[0]) % W + W + W / 2) % W - W / 2) < 1e-9;
    assert.ok(at(ends[0], A) && at(ends[1], B), `${id}: drawn from ${a} to ${b}`);
  }
  assert.ok(ev("R.reachable&&S.links.find(l=>l.id==='old1').cut===0"), 'the wave is up');
  assert.deepEqual(errors, []);
});
})();

// ─── islands-and-arctic ────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Caribbean (#125), the south-west Indian Ocean (#152), Pitcairn (#124), and Alaska, northern British Columbia
// and Russia's Arctic and Pacific coasts (#145).
const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./harness');

function start(ev) { ev("ACT.start({});S.cash=1e9;S.lvl=6;for(const g of GOALS)S.done[g.id]=0"); }
const lands = (ev, cid, a, b) => ev(`CABLE_PAIRS.some(p=>p.cid==='${cid}'&&[p.a,p.b].sort().join()==='${[a, b].sort().join()}')`);

test('Pitcairn: no cable and no network, but you may land your own, and the UK pays while the islanders are online (#124)', () => {
  const { ev, errors } = load();
  start(ev);
  assert.equal(ev("CABLE_PAIRS.some(p=>p.a==='pcn'||p.b==='pcn')"), false, 'no cable lands there');
  assert.equal(ev("NETS.some(n=>n.type!=='cdn'&&n.pops.includes('pcn'))"), false, 'no provider but you');
  assert.equal(ev("landing('pcn')"), true, 'a beach for your own cable');
  assert.ok(ev("isFinite(ownCabKm('ppt','pcn'))&&ownCabKm('ppt','pcn')<4000"), 'a sea route from Tahiti');
  // the grant needs a POP with broadband that is nearly fully served
  ev("ACT.buildPop({city:'pcn'});compute()");
  assert.equal(ev('R.rev.grant'), 0, 'no grant without broadband');
  ev("ACT.launchBB({city:'pcn'});compute()");
  const served = ev("sfOf(R,'pcn')");
  assert.equal(ev('R.rev.grant'), served >= 0.9 ? ev('GRANT_MO') : 0);
  // islanders served: the grant shows in the monthly revenue
  ev("R.citySrv.pcn=R.cityDem.pcn");
  assert.equal(ev("grantOn(R)"), true);
  ev("S.pops.pcn.down=S.day+3");
  assert.equal(ev("grantOn(R)"), false, 'not while the POP is down');
  ev("S.pops.pcn.down=0;UI.sel={type:'city',id:'pcn'};renderPanel()");
  assert.match(ev("document.body.innerHTML"), /UK grant/);
  assert.deepEqual(errors, []);
});

test('saves with POPs in the new places survive a save and reload', () => {
  const { ev, errors } = load();
  start(ev);
  for (const c of ['sju', 'run', 'anc', 'vvo', 'pcn']) ev(`ACT.buildPop({city:'${c}'})`);
  ev("const o=JSON.parse(JSON.stringify(S));S=migrate(o);compute()");
  assert.ok(ev("['sju','run','anc','vvo','pcn'].every(c=>!!S.pops[c])"));
  assert.deepEqual(errors, []);
});
})();

// ─── north-america ─────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const { ev } = load();
const J = (s) => JSON.parse(ev(`JSON.stringify(${s})`));
const R = Math.PI / 180, km = (a, b) => 6371 * Math.acos(Math.min(1, Math.sin(a[1] * R) * Math.sin(b[1] * R) + Math.cos(a[1] * R) * Math.cos(b[1] * R) * Math.cos((a[0] - b[0]) * R)));
const cities = J('CITIES.filter(c=>!c.off).map(c=>({id:c.id,name:c.name,cc:c.cc,ll:[c.lon,c.lat]}))');
// A capital is on the map when a city of its country sits within 25 km of it.
const has = (cc, ll) => cities.some((c) => c.cc === cc && km(c.ll, ll) < 25);

test('every US state capital and Washington, DC is a city', () => {
  const caps = { Montgomery: [-86.30, 32.37], Juneau: [-134.42, 58.30], Phoenix: [-112.07, 33.45], 'Little Rock': [-92.29, 34.75], Sacramento: [-121.49, 38.58],
    Denver: [-104.99, 39.74], Hartford: [-72.68, 41.76], Dover: [-75.52, 39.16], Tallahassee: [-84.28, 30.44], Atlanta: [-84.39, 33.75], Honolulu: [-157.86, 21.31],
    Boise: [-116.20, 43.62], Springfield: [-89.65, 39.80], Indianapolis: [-86.16, 39.77], 'Des Moines': [-93.61, 41.59], Topeka: [-95.68, 39.05], Frankfort: [-84.87, 38.20],
    'Baton Rouge': [-91.15, 30.45], Augusta: [-69.78, 44.31], Annapolis: [-76.49, 38.98], Boston: [-71.06, 42.36], Lansing: [-84.56, 42.73], 'Saint Paul': [-93.09, 44.95],
    Jackson: [-90.18, 32.30], 'Jefferson City': [-92.17, 38.58], Helena: [-112.03, 46.59], Lincoln: [-96.70, 40.81], 'Carson City': [-119.77, 39.16], Concord: [-71.54, 43.21],
    Trenton: [-74.76, 40.22], 'Santa Fe': [-105.94, 35.69], Albany: [-73.76, 42.65], Raleigh: [-78.64, 35.78], Bismarck: [-100.78, 46.81], Columbus: [-82.99, 39.96],
    'Oklahoma City': [-97.52, 35.47], Salem: [-123.03, 44.94], Harrisburg: [-76.88, 40.27], Providence: [-71.41, 41.82], Columbia: [-81.03, 34.00], Pierre: [-100.35, 44.37],
    Nashville: [-86.78, 36.16], Austin: [-97.74, 30.27], 'Salt Lake City': [-111.89, 40.76], Montpelier: [-72.58, 44.26], Richmond: [-77.44, 37.54], Olympia: [-122.90, 47.04],
    Charleston: [-81.63, 38.35], Madison: [-89.40, 43.07], Cheyenne: [-104.82, 41.14], Washington: [-77.04, 38.91] };
  assert.equal(Object.keys(caps).length, 51);
  assert.deepEqual(Object.entries(caps).filter(([, ll]) => !has('US', ll)).map(([n]) => n), []);
});

test('every Canadian provincial and territorial capital, and Greenland on its cables', () => {
  const caps = { Victoria: [-123.37, 48.43], Edmonton: [-113.49, 53.55], Regina: [-104.62, 50.45], Winnipeg: [-97.14, 49.90], Toronto: [-79.38, 43.65], 'Quebec City': [-71.21, 46.81],
    Fredericton: [-66.64, 45.96], Halifax: [-63.57, 44.65], Charlottetown: [-63.13, 46.24], "St. John's": [-52.71, 47.56], Whitehorse: [-135.06, 60.72], Yellowknife: [-114.37, 62.45],
    Iqaluit: [-68.52, 63.75], Ottawa: [-75.70, 45.42] };
  assert.deepEqual(Object.entries(caps).filter(([, ll]) => !has('CA', ll)).map(([n]) => n), []);
  // Greenland: no road and no fiber over the ice, so each town is its own landmass, reached on Greenland Connect's real landings.
  const gl = J("CITIES.filter(c=>c.cc==='GL').map(c=>({id:c.id,land:c.land,cab:CABLE_PAIRS.some(p=>p.a===c.id||p.b===c.id)}))");
  assert.deepEqual(gl.map((c) => c.id).sort(), ['aas', 'nuk', 'qaq', 'sis']);
  assert.equal(new Set(gl.map((c) => c.land)).size, 4, 'one landmass per town');
  assert.ok(gl.every((c) => c.cab), 'every town lands a cable');
  for (const [a, b] of [['rek', 'qaq'], ['qaq', 'nuk'], ['nuk', 'yyt'], ['nuk', 'sis'], ['sis', 'aas']])
    assert.ok(J(`CABLES.some(c=>c.pairs.some(p=>(p[0]==='${a}'&&p[1]==='${b}')||(p[0]==='${b}'&&p[1]==='${a}')))`), `${a}–${b} has a cable`);
  assert.ok(J("CABLES.find(c=>c.id==='gcon').pairs.some(p=>p[0]==='rek'&&p[1]==='mtl')"), 'the old Reykjavik–Montreal pair stays for saves');
});

test('who sells transit in the new cities', () => {
  const sellers = (c) => J(`NETS.filter(n=>sellsAt(n,'${c}')).map(n=>n.id)`);
  for (const c of ['was', 'aus', 'pir', 'mpv']) assert.ok(sellers(c).includes('lvl'), `${c}: Level Tree`);
  for (const c of ['yeg', 'ywg', 'yxe', 'yqb']) assert.ok(sellers(c).includes('drz'), `${c}: on its exchange, per PeeringDB`);
  assert.ok(sellers('yqr').includes('skt'), 'Regina: SaskTell-Tale');
  for (const n of ['lvl', 'cog', 'drz']) assert.ok(sellers('phl').includes(n), `Philadelphia: ${n}`);
  for (const c of ['yfc', 'yyg', 'yyt']) assert.ok(sellers(c).includes('bal'), `${c}: Bell Alien`);
  for (const c of ['yxy', 'yzf']) assert.deepEqual(sellers(c), ['nwt'], `${c}: only the north's carrier`);
  for (const c of ['nuk', 'qaq', 'sis', 'aas']) assert.deepEqual(sellers(c), ['tus'], `${c}: only Too Sassy`);
  // Iqaluit has only satellites: nobody sells, but a beach takes your own cable.
  assert.deepEqual(sellers('yfb'), []);
  assert.equal(J("CITY.yfb.beach"), true);
});

test('the big US markets beyond the capitals are cities with transit, drawn apart from the towns beside them', () => {
  const metros = ['bwi', 'crl', 'dtw', 'jax', 'lvs', 'mke', 'orf', 'pdx', 'pit', 'sdo', 'sfo', 'stl', 'tpa'];
  for (const c of metros) {
    assert.equal(J(`CITY.${c}&&CITY.${c}.cc`), 'US', c);
    assert.ok(J(`NETS.filter(n=>sellsAt(n,'${c}')).map(n=>n.id)`).includes('lvl'), `${c}: Level Tree`);
  }
  // Milwaukee sits by Mount Pleasant and Baltimore by Annapolis: links must not overlap.
  for (const [a, b] of [['mke', 'mtp'], ['bwi', 'anp']]) assert.ok(J(`Math.hypot(CITY.${a}.x-CITY.${b}.x,CITY.${a}.y-CITY.${b}.y)`) > 5, `${a} apart from ${b}`);
  for (const c of ['jax', 'orf']) assert.equal(J(`CITY.${c}.beach`), true, `${c} lands cables`);
});
})();

// ─── philippines ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// The Philippines: Manila's exchanges and networks, Cebu, Davao and the cables that really land there.
const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./harness');

function start(ev) { ev("ACT.start({});S.cash=1e9;S.lvl=6;for(const g of GOALS)S.done[g.id]=0"); }
const ids = (ev, js) => JSON.parse(ev(`JSON.stringify(${js})`));

test('Manila: an exchange the player founded there before GotchaFIX existed keeps working', () => {
  const { ev, errors } = load();
  start(ev);
  ev("ACT.buildPop({city:'mnl'});S.myIx.mnl={name:'Mine-IX Manila',members:['dto','tail0'],next:0};S.ixp.mnl=2");
  ev('const o=JSON.parse(JSON.stringify(S));sanitize(o);window.__o=o');
  assert.equal(ev('__o.myIx.mnl.name'), 'Mine-IX Manila');
  ev('S=__o;after()');
  assert.equal(ev("ixName('mnl')"), 'Mine-IX Manila');
  assert.deepEqual(ids(ev, "ixMembers('mnl')"), ['dto', 'tail0']);
  // and nobody can found a second one now that a real exchange runs in Manila
  ev("delete S.myIx.mnl;delete S.ixp.mnl;ACT.foundIx({city:'mnl'})");
  assert.ok(ev('!S.myIx.mnl'));
  assert.deepEqual(errors, []);
});

test('Davao: a saved link on a Bi-Frosted or SEA-US pair that moved keeps working, without the cable', () => {
  const { ev, errors } = load();
  start(ev);
  for (const c of ['mnl', 'jkt', 'hkg']) ev(`ACT.buildPop({city:'${c}'});S.pops.${c}.rgen=3`);
  ev("UI.via='sjcph';UI.route='same';openLinkModal('mnl','hkg');ACT.buildLink({tier:2});closeModal()");
  ev("UI.via='sjcph';UI.route='same';openLinkModal('mnl','hkg');ACT.buildLink({tier:2});closeModal()");
  assert.equal(ev('S.links.length'), 2);
  // as an old save had them: Bi-Frosted Jakarta–Manila and an untouched Manila–Hong Kong link
  ev("const l=S.links[0];l.a='jkt';l.b='mnl';l.km=kmBetween('jkt','mnl');l.cable='bifrost'");
  ev('const o=JSON.parse(JSON.stringify(S));sanitize(o);window.__o=o');
  assert.equal(ev('__o.links.length'), 2, 'the link survives');
  assert.equal(ev("__o.links.find(l=>l.a==='jkt').cable"), null, 'its cable tag is dropped');
  assert.equal(ev("__o.links.find(l=>l.b==='hkg').cable"), 'sjcph', 'a pair that still exists keeps its cable');
  ev('S=__o;after();compute()');
  ev('cam.z=1;draw(0)');
  assert.deepEqual(errors, []);
});
})();

// ─── land-routes ───────────────────────────────────────────────────────────────────────────────────────────────────
(() => {
// Land routes follow the land (#527): a land route's length is the way round the sea, priced at least like the sea when
// it is stitched across many borders, and where land does not really join two cities there is no overland option. Links
// a save already has keep their length, price and latency.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const start = "ACT.start({});S.cash=1e9;S.lvl=13;S.nextFail=S.nextEvent=1e9;for(const g of GOALS)S.done[g.id]=0;";
const pop = c => `S.pops.${c}={day:0,bb:null,boost:0,down:0,routers:1,gen:false,rgen:3};`;
const card = ev => ev("document.getElementById('modalCard').textContent");

test('a wave round the South China Sea is quoted, built and priced at its land length, and costs at least what the cable does', () => {
  const { ev, errors } = load();
  ev(start + ['hkg', 'sin', 'bom', 'del', 'bkk', 'pkc', 'vvo'].map(pop).join('') + 'compute()');
  assert.equal(ev("landKm('hkg','sin')") > ev("kmBetween('hkg','sin')") * 1.15, true, 'the land route runs round the South China Sea');
  ev("UI.via='land';UI.route='';UI.lmode='wave';window.innerWidth=360;openLinkModal('hkg','sin')");
  const m = card(ev);
  assert.match(m, new RegExp(ev("landKm('hkg','sin').toLocaleString()") + ' km'), 'the order screen shows the land length');
  assert.ok(m.includes(ev("tr('land_routes.the_land_route_runs_x',{x:(landKm('hkg','sin')/kmBetween('hkg','sin')).toFixed(1)})")), 'and how much longer it runs');
  assert.ok(m.includes(ev("tr('land_routes.stitched_from_several_carriers')")), 'and that it is stitched from several carriers');
  ev('ACT.buildLink({tier:0});closeModal()');
  const l = JSON.parse(ev("JSON.stringify(S.links.find(l=>l.a==='hkg'&&l.b==='sin'))"));
  assert.equal(l.km, ev("landKm('hkg','sin')"));
  assert.equal(l.sub, false);
  const sea = ev("Math.min(...cablesOk('hkg','sin').map(c=>{UI.via=c.cid;const w=waveRoute('hkg','sin',1,false);return Math.round(waveMo(w.km,true,0)*w.wm);}))");
  assert.ok(l.mo >= sea, `the land wave (${l.mo}) costs at least the cheapest cable's (${sea})`);
  // Stockholm to Warsaw round the Baltic is too far across borders, and India to Singapore or Thailand is on no corridor a
  // carrier sells: no direct overland link (build it hop by hop; from inland Warsaw or Delhi not by sea either), and the order screens say why.
  for (const [a, b, why] of [['sto', 'waw', 'land_routes.no_land_route_sea_hop'], ['bom', 'sin', 'land_routes.no_land_route_no_carrier_sells'], ['del', 'bkk', 'land_routes.no_land_route_no_carrier_hop']]) {
    assert.equal(ev(`isSub('${a}','${b}')`), true, `${a}–${b}`);
    ev(`UI.via='';UI.lmode='wave';openLinkModal('${a}','${b}')`);
    assert.ok(card(ev).includes(ev(`tr('${why}')`)), `${a}–${b} says why`);
    ev(`closeModal();UI.lmode='df';openLinkModal('${a}','${b}')`);
    assert.ok(card(ev).includes(ev(`tr('${why}')`)), `${a}–${b}: the dark fiber tab too`);
    ev('closeModal()');
  }
  ev('window.innerWidth=1280');
  assert.deepEqual(errors, []);
});

// Asmara has no cable landing, so before the Horn of Africa had a corridor it reached nothing at all (#602).
test('Asmara links over land to its neighbours, and a dark fiber or a wave to Djibouti can be ordered (#602)', () => {
  const { ev, errors } = load();
  ev(start + ['asm', 'jib', 'krt', 'add'].map(pop).join('') + 'compute()');
  for (const b of ['jib', 'krt', 'add']) assert.equal(ev(`isSub('asm','${b}')`), false, `asm–${b} is overland`);
  ev("UI.via='';UI.lmode='df';UI.dfSrc='build';openLinkModal('asm','jib')");
  assert.ok(!card(ev).includes(ev("tr('land_routes.no_land_route_no_carrier_hop')")), 'no "No land route"');
  const n = ev('S.links.length');
  ev("closeModal();UI.lmode='wave';openLinkModal('asm','jib');ACT.buildLink({tier:0});closeModal()");
  assert.equal(ev('S.links.length'), n + 1, 'the wave is built');
  assert.deepEqual(errors, []);
});

test('a route to an inland city that no carrier sells is not called subsea, nor sent by sea (#600)', () => {
  const { ev, errors } = load();
  ev(start + ['cas', 'bko', 'alg', 'nim'].map(pop).join('') + 'compute()');
  for (const [a, b] of [['cas', 'bko'], ['alg', 'nim']]) {
    for (const m of ['wave', 'df']) {
      ev(`UI.via='';UI.lmode='${m}';window.innerWidth=360;openLinkModal('${a}','${b}')`);
      const eb = ev("document.querySelector('#modalCard .eyebrow').textContent"), t = card(ev);
      assert.ok(!eb.includes(ev("tr('common.subsea_a6be')")), `${a}–${b} (${m}): not labelled subsea: ${eb}`);
      assert.ok(t.includes(ev("tr('land_routes.no_land_route_no_carrier_hop')")), `${a}–${b} (${m}): build it hop by hop`);
      assert.ok(!t.includes(ev("tr('land_routes.no_land_route_no_carrier_sells')")), `${a}–${b} (${m}): no "go by sea"`);
      assert.ok(!t.includes(ev(`tr('own_cable.city_has_no_cable_landing_station',{city:CITY['${b}'].name})`)), `${a}–${b} (${m}): no sea option to grey out`);
      ev('closeModal()');
    }
  }
  // A coastal pair on one landmass still goes by sea.
  ev("UI.lmode='wave';openLinkModal('bom','sin')");
  assert.ok(ev("document.querySelector('#modalCard .eyebrow').textContent").includes(ev("tr('common.subsea_a6be')")));
  ev('closeModal();window.innerWidth=1280');
  assert.deepEqual(errors, []);
});

test('links a save already has keep their length, price and latency, even where land no longer joins the cities', () => {
  const { ev, errors } = load();
  ev(start + ['bom', 'sin', 'sto', 'hel'].map(pop).join(''));
  // As an old save had them: straight across the bay, and Stockholm–Helsinki overland across the Baltic.
  ev("S.links.push({id:'old1',a:'bom',b:'sin',kind:'wave',border:false,premium:false,tier:1,km:kmBetween('bom','sin'),sub:false,cable:null,mo:6700,mult:1.7,trench:'old1',cut:0,day:0})");
  ev("S.links.push({id:'old2',a:'sto',b:'hel',kind:'df',own:true,sys:'lite',ch:['zr4'],km:kmBetween('sto','hel'),sub:false,cable:null,mo:59,trench:'old2',cut:0,day:0,ready:0})");
  const before = JSON.parse(ev("JSON.stringify(S.links.map(l=>[l.km,l.mo,linkLat(l)]))"));
  ev("(()=>{const q=parseSave(JSON.stringify(packSave(S)));S=migrate(q.s);compute()})()");
  assert.deepEqual(JSON.parse(ev("JSON.stringify(S.links.map(l=>[l.km,l.mo,linkLat(l)]))")), before, 'nothing moved');
  assert.equal(ev("isSub('sto','hel')"), true, 'a new link there needs a cable');
  assert.ok(ev("R.load.old2>=0&&!linkDown(S.links.find(l=>l.id==='old2'))"), 'the old one still carries traffic');
  assert.equal(ev("Math.round(waveMo(S.links[0].km,false,2)*S.links[0].mult)"), ev("Math.round(waveMo(kmBetween('bom','sin'),false,2)*1.7)"), 'an upgrade is priced on the length it was built with');
  assert.deepEqual(errors, []);
});
})();
