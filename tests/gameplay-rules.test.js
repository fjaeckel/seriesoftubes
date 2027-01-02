// The game's design rules (.claude/skills/gameplay-rules/SKILL.md): one test per rule id, on the live data.
// A rule may only be broken by an entry in EXCEPTIONS below, with its reason. Never delete a check to make it pass.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { load } = require('./harness');
const { lit } = require('../scripts/lib/js-literal');

// Every exception names what breaks the rule and why. One per line, sorted within each rule.
const EXCEPTIONS = {
  // W2: countries with fewer than two consumer networks of their own, because real life has fewer.
  W2: {
    AD: 'Andorra Telecom is by law the only telecom operator',
    BN: "Since 2019 the state's UNN owns every network in Brunei; the retail brands have none of their own",
    CU: 'Cuba has one state operator (ETECSA); Cubacel is its own mobile brand',
    DJ: 'Djibouti Telecom is the monopoly for homes and phones',
    ER: "EriTel, the state's, is the only network in Eritrea",
    FM: 'FSM Telecom is the only operator on Pohnpei',
    GL: 'Greenland has one operator (Tusass), for homes, phones and the cables',
    KP: 'Star JV is the only network in North Korea',
    MC: "Monaco Telecom is the principality's only fixed and mobile operator",
    MH: 'the Marshall Islands have one telco (NTA)',
    PN: 'Pitcairn has no network at all: land your own cable (#124)',
    SH: 'St Helena has one operator (Sure South Atlantic)',
    TM: 'Turkmentelecom is the state gateway, and TMCell the state mobile operator behind it',
    TV: 'Tuvalu Telecommunications Corporation is the only telco',
    YE: "In Sanaa, YemenNet is the only internet gateway; the mobile operators' data goes through it",
  },
  // W3: cities nobody sells transit in.
  W3: {
    ivc: 'Invercargill waits for its AI campus; nobody sells transit there yet',
    jub: 'Nobody sells transit in Juba: MTN and Zain haul it in from abroad',
    pcn: 'Pitcairn: no cable, no network, land your own (#124), or reach it with a pie dish (backhaul through orbit)',
    prr: 'Prince Rupert is a remote town with no carrier in it',
    smr: 'San Marino buys its transit from Italian carriers in Bologna and Rimini; nobody sells it in the town',
    sre: "Sucre has no exchange or carrier facility: Bolivia's transit is bought in La Paz",
    stg: 'Stuttgart is the Only Spätzle-IX scenario city: peering only, by design (#114)',
    yfb: 'Iqaluit has no fiber, only satellite: land your own cable (the real plan runs from Nuuk)',
    yyj: 'Victoria buys from Telus and Rogers, consumer networks only in the game: link it from Vancouver',
  },
  // N3: networks in no founding Tier 1's customer cone. Old saves need PNIs with the founding five for Tier 1,
  // so anyone outside their cones has to be peered with directly.
  N3: {
    abb: 'Australians buy only from Australian carriers (#148)',
    atl: 'transit-free in India',
    bcd: 'transit-free in Canada',
    blg: 'Australian, buys from Telstraya (#148)',
    btt: 'transit-free incumbent',
    cht: 'transit-free in Taiwan',
    clr: 'America Movil, transit-free across Latin America',
    cmb: 'China (#59): reached through the Chinese carriers',
    cmc: 'transit-free incumbent',
    cos: 'Greek incumbent, peers for its own reach',
    ctc: 'China (#59)',
    cun: 'China (#59)',
    cxc: 'buys from Spectre-um, which is transit-free',
    drz: 'a transit-free Tier 2',
    ert: 'Russia: buys from Rostelecomedy (#70)',
    etc: 'Cuba: buys from Sparkly Seabone, a Tier 1 only for games since 1.12',
    ets: 'transit-free in the Gulf',
    ftr: 'buys from Very-Zone, which is transit-free',
    inp: 'Australian, buys from Toilet Paper Group (#148)',
    jio: 'transit-free in India',
    kdi: 'transit-free in Japan',
    ktt: 'Korea: sender pays, peer with it yourself',
    lgu: 'Korea: sender pays',
    lnt: 'Australian (#148)',
    lpt: 'Australian (#148)',
    meo: 'Portuguese incumbent, peers for its own reach',
    mgf: 'Russia: buys from Rostelecomedy (#70)',
    npt: 'Australian (#148)',
    opt: 'Australian, buys from SingTell (#148)',
    pnt: 'Australian (#148)',
    rtc: 'Russia (#70)',
    sgt: 'a transit-free Tier 2',
    skb: 'Korea: sender pays',
    spc: 'transit-free incumbent',
    stb: 'satellite: peers for its own reach',
    stc: 'transit-free in Saudi Arabia',
    stj: 'North Korea’s only links are China Unicorn and Rostelecomedy',
    teg: 'owns the land crossing; transit-free',
    tim: 'buys from Sparkly Seabone, a Tier 1 only for games since 1.12',
    tmt: 'buys from Sparkly Seabone, a Tier 1 only for games since 1.12',
    tmx: 'transit-free in Mexico',
    tmy: 'Malaysian incumbent, peers for its own reach',
    tpr: 'Australian (#148)',
    tsf: 'Indonesian incumbent, peers for its own reach',
    tsy: 'Australian, transit-free (#148)',
    ttk: 'transit-free in Turkey',
    ups: 'European cable group, peers for its own reach',
    vdp: 'a transit-free Tier 2',
    viv: 'transit-free in Brazil',
    vzn: 'transit-free incumbent',
  },
  // N7: an exchange port where the network has no PoP.
  N7: {
    'spl:hba': 'Speedyloop reaches Hobart’s exchange over its own backhaul but sells no transit there',
  },
  // M3: subsystems that annoy the player but read no rule.
  M3: {},
};

// The real names the puns are based on. No network, cable, exchange, data center, router or optic may be called one.
const REAL_NAMES = [
  // Tier 1s and carriers
  'AT&T', 'Bell Aliant', 'BICS', 'Cogent', 'EXA Infrastructure', 'GlobalConnect', 'GTT', 'Hurricane Electric', 'Level 3', 'Level3', 'Liquid', 'Liquid Intelligent Technologies', 'Lumen', 'Northwestel', 'NTT', 'Orange', 'PCCW', 'SaskTel', 'Seacom', 'Singtel', 'Sparkle', 'Tata', 'Tata Communications', 'Telia', 'Telxius', 'Tusass', 'Vodafone', 'Zayo',
  // content and clouds
  'Akamai', 'Alibaba Cloud', 'Amazon', 'Amazon Web Services', 'AWS', 'Baidu', 'ByteDance', 'Disney', 'Disney+', 'Cloudflare', 'Facebook', 'Fastly', 'Google', 'Hulu', 'Mercado Libre', 'Meta', 'Microsoft', 'Netflix', 'OVH', 'OVHcloud', 'Scaleway', 'Tencent', 'TikTok', 'VK', 'VKontakte', 'Yandex',
  // eyeballs and incumbents
  ', ', 'A1', 'A1 Telekom Austria', 'Afghan Telecom', 'Africell', 'Airtel', 'AIS', 'Algérie Télécom', 'Altibox', 'Altice', 'America Movil', 'Andorra Telecom', 'Angola Cables', 'Antel', 'Areeba', 'ASTCA', 'ATH Kiribati', 'Aussie Broadband', 'AWCC', 'Azercell', 'Aztelekom', 'Batelco', 'Belize Telemedia', 'Bell', 'Bell Canada', 'Belong', 'Beltelecom', 'Bemobile', 'Bezeq International', 'BH Telecom', 'Bhutan Telecom', 'Bitė', 'Bouygues', 'Bouygues Telecom', 'Brisanet', 'BT', 'BTC', 'Cable & Wireless', 'Cable Bahamas', 'Cablenet', 'Celtiis', 'Cenpac', 'Comores Telecom', 'Congo Telecom', 'Crnogorski Telekom', 'CST', 'Cyta', 'Earthlink', 'Econet', 'EPTC', 'EriTel', 'FL1', 'Free', 'FSM Telecommunications Corporation', 'Gabon Telecom', 'Gamtel', 'GETESA', 'GO', 'Guyana Telephone & Telegraph', 'Hoi Internet', 'Hormuud', 'Hrvatski Telekom', 'Kazakhtelecom', 'Kcell', 'Kyrgyztelecom', 'L", ', 'Lao Telecom', 'Libyana', 'LTT', 'Magticom', 'Mattel', 'Mauritel', 'MCI', 'Melita', 'MobiCom', 'Moldtelecom', 'Monaco Telecom', 'MPT', 'Muni', 'Natcom', 'Ncell', 'Nepal Telecom', 'Niger Telecoms', 'O!', 'Ocean Link', 'Ogero', 'One Albania', 'Partner', 'SAFITEL', 'SBIN', 'SFR', 'Silknet', 'Slovak Telekom', 'SMART', 'Smart Axiata', 'Somtel', 'Speednet', 'Star JV', 'Sudani', 'Sudatel', 'Syrian Telecom', 'Syriatel', 'Tashi InfoComm', 'TashiCell', 'TCI', 'Team Telecom Armenia', 'Telecel', 'Telecom Liechtenstein', 'Telecom Vanuatu', 'Telekom Slovenije', 'Telenet San Marino', 'Telesur', 'Telia Lietuva', 'Timor Telecom', 'TNM', 'Togocom', 'Tojiktelecom', 'touch', 'Turkmentelecom', 'Tuvalu Telecommunications Corporation', 'Ucom', 'Unified National Networks', 'Unitel', 'Univision', 'UNN', 'Uztelecom', 'YemenNet', 'Zain',
  // exchanges and data centers
  'AMS-IX', 'ANIX', 'Any2', 'ArmIX', 'BALT-IX', 'BCIX', 'BENIN-IX', 'BFIX', 'BHNIX', 'Borneo-IX', 'btIX', 'BY-IX', 'CAMIX', 'CIX', 'CNX', 'CoreSite', 'CyIX', 'DANIX', 'DE-CIX', 'DigiCo', 'Digital Realty', 'Equinix', 'France-IX', 'GABIX', 'GREX', 'HIX', 'Interxion', 'IRAQ-IXP', 'iseek', 'IX.br', 'ix.kw', 'IXP-GUINEE', 'IXP-HN', 'IXP.ge', 'IXP.mk', 'IXPN', 'JPIX', 'KAZ-GOV-IX', 'KG-IX', 'KIVIX', 'LebIX', 'LINX', 'LIONEX1', 'Manama IX', 'MD-IX', 'Michcom-IX', 'MISPA-IXP', 'MIXP', 'MLIX', 'NAPAfrica', 'NetIX', 'NEXTDC', 'NIX', 'NIX.SK', 'NIXA', 'NL-ix', 'npIX', 'RegPEX', 'SIX', 'SIX.SK', 'SIXP', 'SKNIX', 'SNS-IX', 'SUR-IX', 'SVGIX', 'Tehran IX', 'Telehouse', 'TGIX', 'TIX', 'TJ-IX', 'VIX.VU', 'VNIX-HN', 'WIX-NZ', 'WLG-IX',
  // cables
  '2Africa', 'ALBA-1', 'Amitié', 'AMX-1', 'Antigua-St.Kitts', 'Antillas 1', 'ARCOS', 'ARIMAO', 'B3JS', 'BDSNi', 'CADMOS', 'CARCIP', 'Caribbean Regional Communications Infrastructure Program', 'Caribbean-Bermuda U.S.', 'CBUS', 'Ceiba-1', 'Ceiba-2', 'CFX-1', 'DARE1', 'Darwin-Jakarta-Singapore Cable', 'Deep Blue One', 'Dunant', 'East Micronesia Cable', 'East-West Cable', 'Eastern Caribbean Fiber System', 'EllaLink', 'Epic Malta-Sicily Cable System', 'Equiano', 'FALCON', 'Fibralink', 'Gemini Bermuda', 'GlobeNet', 'GO-1', 'Gondwana-2', 'Grace Hopper', 'Greenland Connect', 'Greenland Connect North', 'Hibernia Express', 'ICN1', 'Indonesia Global Gateway', 'Interchange Cable Network 1', 'JUNO', 'Jupiter', 'MAREA', 'Matrix', 'Matrix Cable System', 'MAYA-1', 'MedNautilus', 'Melita 1', 'Mid-Atlantic Crossing', 'North West Cable System', 'Pacific Caribbean Cable System', 'Pacific Crossing', 'PC-1', 'PCCS', 'PEACE', 'Pipe Pacific Cable', 'PPC-1', 'SEA-H2X', 'SEA-ME-WE 6', 'SG-SCS', 'South American Crossing', 'Southern Caribbean Fiber', 'TGN-Pacific', 'Thailand-Indonesia-Singapore', 'TIS', 'TLSSC', 'Tuvalu Vaka Cable', 'UGARIT', 'Vaka', 'X-Link',
  // cable ships, their operators and maintenance clubs
  'ACMA', 'ASEAN Explorer', 'ASEAN Protector', 'ASEAN Restorer', 'Cable Innovator', 'Cable Retriever', 'Global Marine', 'Léon Thévenin', 'MECMA', 'Orange Marine', 'Pierre de Fermat', 'René Descartes', 'SEAIOCMA', 'Sophie Germain', 'Sovereign', 'Wave Sentinel', 'Yokohama Zone',
  // rockets and satellite networks (Pie in the Sky)
  'Blue Origin', 'Falcon 9', 'Falcon Heavy', 'Iridium', 'Kuiper', 'OneWeb', 'Project Kuiper', 'SpaceX', 'Starship', 'Starlink',
  // vendors
  'Arista', 'Brocade', 'Ciena', 'Cisco', 'Extreme Networks', 'Huawei', 'Infinera', 'Juniper', 'MikroTik', 'Nokia',
];

const { ev, errors } = load();
ev('ACT.start({})');
const J = (s) => JSON.parse(ev(`JSON.stringify(${s})`));
const country = (cc) => { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(cc); } catch (e) { return cc; } };
const fail = (id, bad, fix) => assert.deepEqual(bad, [], `${id}: ${bad.join('; ')}. ${fix}`);
const ex = (id, k) => Object.prototype.hasOwnProperty.call(EXCEPTIONS[id] || {}, k);

// ---------- World ----------

test('W1: every city has a country code, a region and real coordinates', () => {
  const bad = J(`CITIES.filter(c=>!/^[A-Z]{2}$/.test(c.cc||'')||!['AM','SA','EU','AS','OC','AF'].includes(c.reg)||!(Math.abs(c.lat)<=90&&Math.abs(c.lon)<=180&&CITY_LL[c.id])||!c.land).map(c=>c.id+' ('+c.name+')')`);
  fail('W1', bad, 'give it cc (ISO 3166-1 alpha-2; territories have their own), reg, land and an entry in CITY_LL');
});

test('W2: every country on the map has at least two consumer networks of its own', () => {
  // "Own": the network names the country in its home markets (cc) and has a PoP there. Consumer networks are the
  // eyeballs, and the Tier 1 and Tier 2 incumbents (Doitsche, Tangerine) that sell to homes and phones there.
  const rows = J(`(()=>{const cs={};for(const c of CITIES)if(!c.off)(cs[c.cc]=cs[c.cc]||[]).push(c.id);
    return Object.keys(cs).sort().map(cc=>[cc,NETS.filter(n=>n.type!=='cdn'&&[].concat(n.cc||[]).includes(cc)&&n.pops.some(p=>CITY[p].cc===cc)).map(n=>n.name)]);})()`);
  const bad = rows.filter(([cc, own]) => own.length < 2 && !ex('W2', cc))
    .map(([cc, own]) => `${country(cc)} (${cc}) has ${own.length} own eyeball network${own.length === 1 ? '' : 's'}${own.length ? ': ' + own.join(', ') : ''}`);
  fail('W2', bad, 'add a real operator of that country (src/game/30-networks/32-homegrown-eyeballs.js) or list it in EXCEPTIONS with a reason');
  const stale = Object.keys(EXCEPTIONS.W2).filter((cc) => (rows.find((r) => r[0] === cc) || [cc, [1, 2]])[1].length >= 2);
  assert.deepEqual(stale, [], 'W2: these exceptions are no longer needed; remove them');
  // a network's home markets are places it really is
  const homeless = J(`NETS.filter(n=>n.cc).flatMap(n=>[].concat(n.cc).filter(cc=>!n.pops.some(p=>CITY[p].cc===cc)).map(cc=>n.name+' has no PoP in '+cc))`);
  fail('W2', homeless, 'a home market (cc) needs a PoP in that country');
});

test('W3: every city can buy transit from someone, or is a documented exception', () => {
  const bad = J(`CITIES.filter(c=>!c.off&&!NETS.some(n=>sellsAt(n,c.id))).map(c=>c.id)`).filter((c) => !ex('W3', c));
  fail('W3', bad, 'give a carrier a PoP there (with a price) or list the city in EXCEPTIONS with a reason');
});

test('W4: cables are consistent: real cities, two distinct ends, a length and unique ids', () => {
  const bad = J(`CABLE_PAIRS.filter(p=>!CITY[p.a]||!CITY[p.b]||p.a===p.b||!(p.km>0)||!CAB[p.cid]).map(p=>p.cid+':'+p.a+'-'+p.b)`);
  fail('W4', bad, 'fix the cable pair in src/game/20-world/60-cables.js');
  const ids = J('CABLES.map(c=>c.id)');
  assert.equal(new Set(ids).size, ids.length, 'W4: cable ids are unique');
  fail('W4', J("CABLES.filter(c=>!c.name||!c.pairs||!c.pairs.length).map(c=>c.id)"), 'every cable has a name and at least one landing pair');
});

test('W5: every island city can be reached: it shares its land, has a cable, or a beach to land one', () => {
  const bad = J(`CITIES.filter(c=>!c.off&&!CITIES.some(o=>o!==c&&!o.off&&(o.land===c.land||o.land2===c.land||c.land2===o.land))&&!landing(c.id)).map(c=>c.id)`);
  fail('W5', bad, 'land a cable there or give it beach:true');
});

test('W6: mainland China is reached only through Hong Kong and Seoul, and has no dark fiber for foreign networks', () => {
  fail('W6', J("CN_GATE.filter(g=>!CITY[g]||cnCity(g)||CITY[g].off)"), 'a gateway is a city on the map outside mainland China');
  fail('W6', J("CN_GATE.filter(g=>!CITIES.some(c=>cnCity(c.id)&&waveRoute(g,c.id,3,true)))"), 'every gateway reaches a Chinese city by some route');
  fail('W6', J("CITIES.filter(c=>!cnCity(c.id)&&!CN_GATE.includes(c.id)&&CITIES.some(x=>cnCity(x.id)&&(cnGateOk(c.id,x.id)||cnGateOk(x.id,c.id)))).map(c=>c.id)"), 'only a gateway links into mainland China');
  fail('W6', J("CITIES.filter(c=>cnCity(c.id)&&CITIES.some(x=>x!==c&&dfAllowed(c.id,x.id))).map(c=>c.id)"), 'no dark fiber to or inside mainland China');
  fail('W6', J("CITIES.filter(c=>cnCity(c.id)&&c.campus&&!cnPark(c)||cnPark(c)&&!c.cn).map(c=>c.id)"), 'the campus towns of mainland China are parks');
});

test('W7: branched cables are a real graph: known ends, BUs at sea, every pair routes and every segment is used', () => {
  const fix = 'fix the segs/bu of the cable in src/game/20-world/60-cables.js';
  fail('W7', J("CABLES.filter(c=>c.bu&&!c.segs).map(c=>c.id)"), 'branching units need segments');
  fail('W7', J("CABLES.filter(c=>c.segs).flatMap(c=>c.segs.flatMap(([a,b],i)=>[a,b].filter(e=>!CITY[e]&&!(c.bu&&c.bu[e])).map(e=>c.id+':'+i+' '+e)))"), `every segment end is a city or a declared BU; ${fix}`);
  fail('W7', J("CABLES.filter(c=>c.segs).flatMap(c=>c.segs.filter(([a,b])=>a===b).map(([a])=>c.id+' '+a))"), `a segment joins two different ends; ${fix}`);
  fail('W7', J("BUS.filter(u=>CITY[u.id]).map(u=>u.cid+':'+u.id)"), 'a BU id must not be a city id');
  fail('W7', J("BUS.filter(u=>CABLE_SEGS.filter(s=>s.cid===u.cid&&(s.a===u.id||s.b===u.id)).length<3).map(u=>u.cid+':'+u.id)"), `a branching unit joins at least three segments (a trunk in, a trunk out and a branch); ${fix}`);
  const wet = J(`(()=>{const big=COAST.filter(p=>ringArea(p)>=40);return BUS.filter(u=>{const x=((u.x%W)+W)%W;return big.some(p=>inPoly(x,u.y,p));}).map(u=>u.cid+':'+u.id);})()`);
  fail('W7', wet, 'a branching unit lies on the seabed: move it out to sea');
  fail('W7', J("CABLES.flatMap(c=>c.pairs.filter(p=>p.length<3).map(([a,b])=>({c,a,b}))).filter(({c,a,b})=>!c.segs||!(CABLE_PAIRS.find(p=>p.cid===c.id&&p.a===a&&p.b===b).segs||[]).length).map(({c,a,b})=>c.id+':'+a+'-'+b)"), `a pair without waypoints must route over the cable's segments; ${fix}`);
  fail('W7', J("CABLE_SEGS.filter(s=>!CABLE_PAIRS.some(p=>p.cid===s.cid&&p.segs&&p.segs.includes(s.i))).map(s=>s.cid+':'+s.i+' '+s.a+'-'+s.b)"), `every segment carries some pair; drop it or add the pair; ${fix}`);
});

test('W8: a pair never carries more than its spectrum allows (Real optics games)', () => {
  fail('W8', J("Object.keys(DF_SYS).filter(k=>!(DF_SYS[k].ghz>0)).concat(Object.keys(OPT).filter(k=>!(OPT[k].ghz>0)))"), 'every line system has a GHz budget per pair and every optic a width (ghz in 50-dark-fiber.js)');
  fail('W8', J("Object.keys(OPT).filter(o=>OPT[o].ghz>WW_GHZ*4)"), 'an alien wave of four blocks must fit any optic a buyer brings');
  const g = load();
  g.ev("beginGame('W8','fra',{mode:'normal',preset:'oncall',rules:{mods:['optics']}});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e10;S.lvl=10;S.nextFail=S.nextEvent=1e9;S.biz=[];S.offers=[];ACT.buildPop({city:'ams'});for(const c of ['fra','ams']){S.pops[c].rgen=13;S.pops[c].routers=RMAX;}");
  // Every line system, one and two pairs (seven of them since the menu of line systems: routers enough for all), short and long: optics added every way a player can, alien waves sold in between.
  const GJ = x => JSON.parse(g.ev(`JSON.stringify(${x})`));
  const bad = GJ(`(()=>{const bad=[],ks=Object.keys(OPT);let i=0;
    for(const sys of Object.keys(DF_SYS))for(const pairs of [1,2])for(const km of [400,2500]){const id='w8'+(i++);
      S.links.push({id,a:'fra',b:'ams',kind:'df',own:true,sys,ch:[],km,ready:0,day:0,cut:0,mo:1,trench:'own:'+id,pairs});compute();const l=S.links.at(-1);
      for(let step=0;step<400;step++){const o=ks[step%ks.length];
        if(step%7===3){if(freeCh(l)>0){const f=fiberOffer('wwave',l,()=>'W8 '+step);S.offers.push(f);ACT.accept({id:f.id});}}
        else if(step%5===1)ACT.setChCount({id,o,n:(l.ch||[]).filter(k=>k===o).length+1+step%9});else ACT.addCh({id,o});
        if(ghzUsed(l)+soldGhz(l)>ghzMax(l)){bad.push(sys+' ×'+pairs+' '+km+' km: '+ghzUsed(l)+'+'+soldGhz(l)+' GHz of '+ghzMax(l));break;}
        if((l.ch||[]).some(k=>optGhz(k,l)>sysWmax(l))){bad.push(sys+' takes an optic wider than it passes');break;}}}
    return bad;})()`);
  fail('W8', bad, 'chWhy(), setChCount() and the alien wave sales must refuse what no longer fits (ghzFree() in 60-requirements.js)');
  assert.ok(GJ("S.links.filter(l=>l.id.startsWith('w8')).every(l=>l.ch.length>0)&&S.biz.some(b=>b.type==='wwave')"), 'W8: the check lit optics and sold waves');
  assert.deepEqual(g.errors, []);
});

test('W9: a subsea pair never carries more than its power allows (Real optics games)', () => {
  fail('W9', J("[[0,28000],[3000,28000],[6000,24000],[10000,18000],[20000,18000]].filter(([km,g])=>subPwrKm(km)!==g).map(([km])=>km+' km: '+subPwrKm(km))"), 'subPwrKm() in 60-reach-and-subsea.js: 28T to 3,000 km, 24T at 6,000, 18T from 10,000');
  fail('W9', J("Array.from({length:120},(_,i)=>i*100).filter(km=>subPwrKm(km+100)>subPwrKm(km)).map(km=>km+' km')"), 'a longer route never gets more power a pair');
  const g = load();
  g.ev("beginGame('W9','fra',{mode:'normal',preset:'oncall',rules:{mods:['optics']}});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e10;S.lvl=10;S.nextFail=S.nextEvent=1e9;S.biz=[];S.offers=[];ACT.buildPop({city:'nyc'});for(const c of ['fra','nyc']){S.pops[c].rgen=13;S.pops[c].routers=8;}");
  // Cables of every length, one and two pairs, with and without upgrades, a seat: optics added every way a player can,
  // alien waves sold in between.
  const GJ = x => JSON.parse(g.ev(`JSON.stringify(${x})`));
  const bad = GJ(`(()=>{const bad=[],ks=Object.keys(OPT);let i=0;
    for(const km of [800,2000,4500,7000,12000])for(const pairs of [1,2])for(const up of [0,1,2]){const id='w9'+(i++);
      S.links.push({id,a:'fra',b:'nyc',kind:'df',own:true,sub:true,seat:up===2&&pairs===1?true:undefined,seaDesign:'standard',sys:'roadm',ch:[],km,cable:null,ready:0,day:0,cut:0,mo:1,trench:'own:'+id,pairs,subterminal:up===1?0:undefined,subengineering:up===1?0:undefined});compute();const l=S.links.at(-1);
      for(let step=0;step<200;step++){const o=ks[step%ks.length];
        if(step%7===3){if(freeCh(l)>0){const f=fiberOffer('wwave',l,()=>'W9 '+step);S.offers.push(f);ACT.accept({id:f.id});}}
        else if(step%11===5){const q=lpQuote(o,{fs:[l],cs:['fra','nyc']},'fra','nyc');if(!q.why)lpAdd(q,'fra','nyc');}
        else if(step%5===1)ACT.setChCount({id,o,n:(l.ch||[]).filter(k=>k===o).length+1+step%9});else ACT.addCh({id,o});
        if(dfLit(l)+lpGOn(l)>pwrMax(l)){bad.push(km+' km ×'+pairs+': lights '+dfLit(l)+' + '+lpGOn(l)+' express of '+pwrMax(l));break;}
        if(pwrOver(l)){bad.push(km+' km ×'+pairs+': a whole optic stranded, '+pwrSum(l)+' + '+soldSlots(l)+' blocks of '+pwrMax(l));break;}}}
    return bad;})()`);
  fail('W9', bad, 'chWhy(), setChCount() and the alien wave sales must refuse what only adds stranded capacity (pwrFree() in 60-requirements.js)');
  assert.ok(GJ("S.links.filter(l=>l.id.startsWith('w9')).every(l=>l.ch.length>0)&&S.links.some(l=>l.id.startsWith('w9')&&pwrFull(l))"), 'W9: the check lit optics up to the power limit');
  assert.ok(GJ("S.links.some(l=>l.id.startsWith('w9')&&lpGOn(l)>0)"), 'W9: the check lit express waves on the cables too');
  assert.deepEqual(g.errors, []);
});

test('W10: a land route follows the land: never shorter than the straight line, never across open sea, across borders only along a real corridor, and stitched it costs what the sea does (#527)', () => {
  const fix = 'run node scripts/land-routes.js';
  assert.equal(ev('landFp()'), ev('LAND_FP'), `W10: a city, a landmass or the coastline changed since the land routes were worked out: ${fix}`);
  try { execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'land-routes.js'), '--check'], { encoding: 'utf8', stdio: 'pipe' }); }
  catch (e) { assert.fail(`W10: src/game/20-world/68-land-routes.js is not what scripts/land-routes.js writes: ${fix}`); }
  // Every pair of cities on one landmass: an overland one runs at least the straight line, and not round the sea, except
  // inside one country, where it may run up to twice the straight line (Palermo to Rome by Messina).
  fail('W10', J(`(()=>{const bad=[];for(const A of CITIES)for(const B of CITIES){if(A.id>=B.id||!overland(A,B))continue;const s=kmBetween(A.id,B.id),k=landKm(A.id,B.id);
    if(k<s||(A.cc===B.cc?k>2*s:k>LAND_DETOUR*s&&k-s>LAND_SLACK))bad.push(A.id+'-'+B.id+': '+k+' km for '+s);}return bad;})()`), `landOk() and landKm() disagree; ${fix}`);
  // The sea is in the way: these straight lines are mostly water, so overland they go the long way round or not at all.
  fail('W10', J(`[['bom','sin'],['jed','sin'],['cpt','dkr'],['sjo','yyt'],['pkc','vvo'],['sto','hel'],['rom','tia']].filter(([a,b])=>!isSub(a,b)&&landKm(a,b)<kmBetween(a,b)*1.1).map(p=>p.join('-'))`), `a land route crosses open sea; ${fix}`);
  fail('W10', J(`[['sjo','yyt'],['sto','hel'],['sto','waw']].filter(([a,b])=>!isSub(a,b)).map(p=>p.join('-'))`), 'no overland option where land does not really join two cities');
  // Across borders, land routes follow the corridors carriers really sell (LAND_CORR); elsewhere it is by sea or hop by hop.
  fail('W10', J(`[['del','bkk'],['del','thr'],['bom','sin'],['jed','sin'],['cpt','dkr']].filter(([a,b])=>!isSub(a,b)).map(p=>p.join('-'))`), 'no corridor, no cross-border overland link');
  fail('W10', J(`[['mos','pek'],['cai','jnb'],['mia','mex'],['ist','thr'],['fra','hkg'],['fih','bzv'],['asb','thr'],['del','khi']].filter(([a,b])=>isSub(a,b)).map(p=>p.join('-'))`), 'a real terrestrial corridor is overland');
  // Straits set by hand (LG_JOIN, LG_CUT in scripts/lib/land-grid.js): Sicily's land reaches Rome round by Messina, and
  // no land route crosses Hormuz.
  assert.ok(J("landRaw(CIDX.pmo,CIDX.rom)>0&&landKm('pmo','rom')<2*kmBetween('pmo','rom')"), 'W10: Sicily is joined to Calabria across the Strait of Messina');
  assert.ok(J("!isSub('pmo','rom')"), 'W10: inside one country a route runs round a bay: Palermo to Rome is overland');
  const LG = require('../scripts/lib/land-grid'), cs = J('CITIES.map(C=>({id:C.id,lon:C.lon,lat:C.lat}))');
  const straits = LG.landRoutes(J('COAST_LL'), cs, [['bnd', 'dxb'], ['jib', 'sah'], ['cas', 'mad']]);
  assert.deepEqual([...straits.values()], [0, 0, 0], 'W10: no land route across Hormuz, Bab-el-Mandeb or Gibraltar');
  // Real places at narrow water and lakes the coastline leaves out ([lon, lat]): round the water (at least 1.5 times the
  // straight line), or no land route at all (0).
  const at = { bak: [49.87, 40.41], akt: [51.17, 43.65], ba: [-58.38, -34.6], mvd: [-56.16, -34.9], kla: [32.58, 0.35], mwz: [32.9, -2.52], mke: [-87.9, 43.04], grr: [-85.67, 42.96],
    ikt: [104.3, 52.29], uud: [107.6, 51.83], kwi: [47.98, 29.37], bus: [50.84, 28.97], aqj: [35.0, 29.53], shm: [34.33, 27.92], cph: [12.57, 55.68], mmx: [13.0, 55.6] };
  const pr = [['bak', 'akt', 0], ['ba', 'mvd', 0], ['aqj', 'shm', 0], ['kla', 'mwz', 1.5], ['mke', 'grr', 1.5], ['ikt', 'uud', 1.5], ['kwi', 'bus', 1.5], ['cph', 'mmx', 1]];
  const hv = (p, q) => { const R = Math.PI / 180, h = Math.sin((q[1] - p[1]) * R / 2) ** 2 + Math.cos(p[1] * R) * Math.cos(q[1] * R) * Math.sin((q[0] - p[0]) * R / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  const got = LG.landRoutes(J('COAST_LL'), Object.entries(at).map(([id, [lon, lat]]) => ({ id, lon, lat })), pr.map(([a, b]) => [a, b]));
  fail('W10', pr.filter(([a, b, x]) => { const k = got.get(a + '|' + b), s = hv(at[a], at[b]); return x === 0 ? k !== 0 : !(k >= x * s - 1 && (x > 1 || k <= s * 1.05)); }).map(([a, b]) => `${a}-${b}: ${got.get(a + '|' + b)} km`),
    'a strait or lake in scripts/lib/land-grid.js (LG_JOIN, LG_CUT, LG_WATER) no longer does its job');
  assert.equal(J("isSub('dxb','bnd')"), true);
  fail('W10', J(`[['fra','mad'],['nyc','lax'],['cai','jnb']].filter(([a,b])=>isSub(a,b)||landKm(a,b)!==kmBetween(a,b)).map(p=>p.join('-'))`), 'open land runs the straight line');
  // Stitched routes: the land wave costs at least the subsea rate over its length and every cable's wave on the pair.
  const bad = J(`(()=>{const bad=[],via=UI.via;let n=0;try{for(const A of CITIES)for(const B of CITIES){const a=A.id,b=B.id;if(a>=b||!stitched(a,b)||noTalk(a,b))continue;n++;
    UI.via='land';const w=waveRoute(a,b,1,false),g=geoMult(a,b)*waveMarket(a,b,true).m;
    for(const t of [0,LT.length-1]){const land=Math.round(waveMo(w.km,false,t)*w.wm),sea=[Math.round(waveMo(w.km,true,t)*g)];
      for(const c of cablesOk(a,b)){UI.via=c.cid;const x=waveRoute(a,b,1,false);sea.push(Math.round(waveMo(x.km,true,t)*x.wm));}
      if(land<Math.max(...sea)-1)bad.push(a+'-'+b+' '+LT[t].n+': '+land+' < '+Math.max(...sea));}}}finally{UI.via=via;}return n>100?bad:['only '+n+' stitched pairs'];})()`);
  fail('W10', bad, 'stitchX() in 12-land-routes.js must price a stitched land route at least like the sea');
  assert.ok(J("stitched('mos','pek')&&stitched('hkg','sin')&&!stitched('fra','mad')&&!stitched('nyc','mex')&&!stitched('per','syd')"), 'W10: stitched across borders outside Europe and North America, and between continents');
});

test('W11: no city is cut off: every city reaches another over land, or has a cable or a beach to land one (#602)', () => {
  const bad = J(`CITIES.filter(c=>!c.off&&!landing(c.id)&&!CITIES.some(o=>o!==c&&!o.off&&overland(c,o))).map(c=>c.id)`);
  fail('W11', bad, 'put its country on a real corridor (LAND_CORR in 12-land-routes.js, then node scripts/land-routes.js), or land a cable there');
  // A neighbour is not enough: Sumatra's cities reached each other and nobody else (#623). Only land and the cables
  // anyone can lease count here, as your own cable comes many levels later.
  const cut = J(`(()=>{const L=CITIES.filter(c=>!c.off),seen=new Set(['fra']),q=['fra'];while(q.length){const a=q.pop();
    for(const c of L)if(!seen.has(c.id)&&!noTalk(a,c.id)&&cnGateOk(a,c.id)&&(overland(CITY[a],c)||cablesFor(a,c.id).length)){seen.add(c.id);q.push(c.id);}}
    return L.filter(c=>!seen.has(c.id)&&(homeOk(c.id)||!c.beach)).map(c=>c.id);})()`);
  fail('W11', cut, 'nothing leads from there to the rest of the world: give its island or its group of cities a cable in 60-cables.js');
});

// ---------- Networks ----------

test('N1: network ids and ASNs are unique, ASNs are valid', () => {
  const ids = J('NETS.map(n=>n.id)'), asns = J('NETS.map(n=>n.asn)');
  fail('N1', ids.filter((x, i) => ids.indexOf(x) !== i), 'network ids must be unique');
  fail('N1', asns.filter((x, i) => asns.indexOf(x) !== i).map(String), 'ASNs must be unique');
  fail('N1', J("NETS.filter(n=>!Number.isInteger(n.asn)||n.asn<1||n.asn>4294967294||n.asn>=64512&&n.asn<=65534).map(n=>n.id)"), 'use the real, public ASN');
});

test('N2: names are puns: no network, cable, exchange, data center, router, optic or cable ship carries a real name', () => {
  const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();
  const real = new Set(REAL_NAMES.map(norm));
  const names = J(`[...NETS.map(n=>['network',n.name]),...CABLES.map(c=>['cable',c.name]),...XIX.map(x=>['exchange',x.name]),
    ...CITIES.flatMap(c=>[['exchange',c.ix],['data center',c.dc],['data center',c.dc2]]),...RG.map(r=>['router',r.n]),...Object.values(OPT).map(o=>['optic',o.n]),...Object.values(SEAT_ROUTES).flat().map(r=>['cable',r[2]]),...SHIPS.map(x=>['cable ship',x.n]),...LAY_SHIPS.map(n=>['cable ship',n]),...Object.values(SHIP_CLUBS).map(c=>['maintenance club',c.n]),...PIE_NAMES.map(n=>['rocket company',tr(n)]),...Object.values(ROCKETS).map(r=>['rocket',tr(r.n)]),...Object.values(CRUSTS).map(c=>['constellation',tr(c.n)]),...BIZ_T.tender.names.map(n=>['Tier 1 tender',n])].filter(x=>x[1])`);
  fail('N2', names.filter(([, n]) => real.has(norm(n))).map(([k, n]) => `${k} “${n}” is a real name`), 'find a pun');
  fail('N2', names.filter(([, n]) => /-ish\b/i.test(n)).map(([k, n]) => `${k} “${n}”`), 'no lazy -ish names: find a real pun, or keep the plain word');
});

test('N3: every network sits in a founding Tier 1’s customer cone, or is a documented island', () => {
  // The founding five (t1Need() of the oldest saves): every save can reach a network in their cones by peering with them.
  const out = J(`NETS.filter(n=>n.type!=='t1'&&n.type!=='cdn'&&!['lvl','ntt','tly','cog','tat'].some(t=>CONE_S[t].has(n.id))).map(n=>n.id)`);
  fail('N3', out.filter((id) => !ex('N3', id)).map((id) => `${id} (${ev(`NET.${id}.name`)})`), 'give it a realistic upstream (up) in a founding Tier 1’s cone, or list it in EXCEPTIONS with a reason');
  fail('N3', Object.keys(EXCEPTIONS.N3).filter((id) => !out.includes(id)), 'these exceptions are no longer needed; remove them');
  fail('N3', J("NETS.filter(n=>(n.up||[]).some(u=>!NET[u]||NET[u].type==='cdn'||u===n.id)).map(n=>n.id)"), 'an upstream is another network that exists and sells transit, never content');
});

test('N4: no upstream cycles', () => {
  const bad = J(`(()=>{const o=[];for(const n of NETS){const seen=new Set(),q=(n.up||[]).slice();while(q.length){const u=q.pop();if(u===n.id){o.push(n.id);break;}if(seen.has(u))continue;seen.add(u);q.push(...((NET[u]||{}).up||[]));}}return o;})()`);
  fail('N4', bad, 'a network cannot buy transit from its own customers');
});

test('N5: traffic shares are sane', () => {
  fail('N5', J("NETS.filter(n=>!(n.share>0&&n.share<0.2)).map(n=>n.id)"), 'every share is positive and below 20%');
  for (const t of ['NSH', 'NSH_CN', 'NSH_RU', 'NSH_KRX']) {
    assert.ok(Math.abs(ev(`Object.values(${t}).reduce((a,b)=>a+b,0)`) - 1) < 1e-9, `N5: ${t} sums to 1`);
    fail('N5', J(`Object.entries(${t}).filter(([k,v])=>!NET[k]||!(v>=0)).map(([k])=>k)`), `${t} only holds real networks, never negative`);
  }
  // the content giants carry the traffic, eyeballs mostly ask for it
  assert.ok(ev("NETS.filter(n=>n.type==='cdn').reduce((a,n)=>a+NSH[n.id],0)") > 0.3, 'N5: content is at least 30% of traffic');
});

test('N6: every network has a type, a peering policy and a translated blurb', () => {
  fail('N6', J(`NETS.filter(n=>!['t1','t2','cdn','eye'].includes(n.type)||!['open','selective','restrictive','paid'].includes(n.pol)||!n.blurb||!n.col).map(n=>n.id)`), 'set type, pol, col and blurb:tr(...)');
  fail('N6', J("NETS.filter(n=>n.pol==='selective'&&!(n.minIx>=1&&n.minPni>=1)).map(n=>n.id)"), 'selective networks state minIx and minPni');
  fail('N6', J("NETS.filter(n=>n.type==='t1'||n.type==='t2'?!(n.price>0):false).map(n=>n.id)"), 'carriers have a transit price');
});

test('N7: presence is real: PoPs are cities, exchange ports only where the network is', () => {
  fail('N7', J("NETS.filter(n=>!n.pops.length||n.pops.some(c=>!CITY[c])||new Set(n.pops).size!==n.pops.length).map(n=>n.id)"), 'PoPs are real, distinct city ids');
  const bad = J(`NETS.filter(n=>Array.isArray(n.ix)).flatMap(n=>n.ix.filter(c=>!XIXM[c]&&(!CITY[c]||!CITY[c].ix||!n.pops.includes(c))).map(c=>n.id+':'+c))`).filter((k) => !ex('N7', k));
  fail('N7', bad, 'an exchange port needs an exchange in that city and a PoP there');
});

test('N8: a POP\'s traffic to the networks that sell to homes goes mostly to those whose users live near it (#48)', () => {
  // Every city keeps its total and content keeps its share: only the split between home networks follows geography.
  const bad = J(`CITIES.filter(c=>{const a=locSh(NSH,c.id);let t=0;for(let j=0;j<NETS.length;j++){t+=a[j];if(!NETS[j].cc&&Math.abs(a[j]-(NSH[NETS[j].id]||0))>1e-12)return true;}return Math.abs(t-1)>1e-9;}).map(c=>c.id)`);
  fail('N8', bad, 'locSh() must keep a city\'s total and every share of a network without home markets');
  // At home a network's share is above its world share, far away below it.
  const far = J(`NETS.filter(n=>n.cc&&NSH[n.id]>0).flatMap(n=>{const cc=[].concat(n.cc),home=CITIES.find(c=>cc.includes(c.cc)),away=CITIES.find(c=>!locNets()[LOC_NIX.get(n.id)].reg.has(c.reg));
    const j=LOC_NIX.get(n.id),out=[];if(home&&!(locSh(NSH,home.id)[j]>NSH[n.id]))out.push(n.id+'@home');if(away&&!(locSh(NSH,away.id)[j]<NSH[n.id]))out.push(n.id+'@away');return out;})`);
  fail('N8', far, 'LOC_HOME > LOC_REG > LOC_FAR, and home markets (cc) are where the users are');
});

// ---------- Modes and rules ----------

test('M1: On-call is the classic game: the default rules, and what old saves load as', () => {
  assert.deepEqual(J("(({preset,mods,...r})=>r)(makeRules('oncall'))"), J("(({mods,...r})=>{for(const k of RULE_LATE)delete r[k];return r;})(RULE_DEF)"), 'M1: On-call is RULE_DEF');
  assert.deepEqual(J("(()=>{const o=S.rules;S.rules=makeRules('oncall');const v=Object.keys(RULE_OK).map(rule);S.rules=o;return v;})()"), J("Object.keys(RULE_OK).map(k=>RULE_DEF[k])"), 'M1: and plays as RULE_DEF');
  assert.equal(ev("(()=>{const o=S.rules;delete S.rules;const p=rulePreset();S.rules=o;return p;})()"), 'oncall', 'M1: no rules means On-call');
  // the seeded On-call games are the rest of the suite (tests/game.test.js, tests/modes-2.test.js); they must stay green
});

test('M2: presets are ordered: Best Effort never harsher than Change Freeze, Change Freeze never harsher than On-call, BGP at 3 a.m. never gentler', () => {
  const P = J('PRESETS'), C = J('CHAOS'), D = J('RULE_DEF'), lead = { quick: 0, real: 1 }, v = (p, k) => P[p][k] !== undefined ? P[p][k] : D[k];
  assert.ok(C[P.soft.chaos].m <= C[P.freeze.chaos].m && C[P.freeze.chaos].m <= C[P.oncall.chaos].m && C[P.oncall.chaos].m <= C[P.bgp.chaos].m, 'M2: chaos');
  assert.ok(lead[P.soft.lead] <= lead[P.freeze.lead] && lead[P.freeze.lead] <= lead[P.oncall.lead] && lead[P.oncall.lead] <= lead[P.bgp.lead], 'M2: lead times');
  assert.ok((!P.soft.market || P.freeze.market) && (!P.freeze.market || P.oncall.market), 'M2: market');
  // The softenings only Best Effort has: every other Normal preset keeps the classic game's.
  for (const k of ['sea', 'confs', 'broke', 'moods', 'pnis']) for (const p of ['freeze', 'oncall', 'bgp']) assert.equal(v(p, k), D[k], `M2: ${p} keeps ${k}`);
  assert.deepEqual(['sea', 'confs', 'broke', 'moods', 'pnis'].map((k) => v('soft', k)), ['timer', false, 'rescue', 'patient', 'instant'], 'M2: Best Effort softens them all');
  assert.ok(P.bgp.market && P.bgp.money === 'normal' && P.bgp.gates === 'ladder', 'M2: BGP keeps every hardship');
  // seeded: the same network for a year under each preset
  const n = {};
  for (const p of ['soft', 'freeze', 'oncall', 'bgp']) {
    const g = load();
    g.ev(`beginGame('Order','fra',${lit({ mode: 'normal', preset: p })});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});__reseed(4242);for(let i=0;i<360;i++)dayTick()`);
    n[p] = g.ev('S.inc.length+S.stats.survived+(S.stats.incidents||0)');
    assert.deepEqual(g.errors, []);
  }
  assert.ok(n.soft <= n.freeze && n.freeze <= n.oncall && n.oncall <= n.bgp, `M2: incidents in a year: soft ${n.soft}, freeze ${n.freeze}, on-call ${n.oncall}, bgp ${n.bgp}`);
});

test('M3: every subsystem that can annoy the player reads a rule', () => {
  // [function, what it must read]
  const reads = [['dayPost', 'chaosMul()'], ['fireEvent', "rule('market')"], ['ddosTick', 'ddosOff()'],
    ['soldOut', "rule('market')"], ['hwMul', "rule('market')"], ['leadDays', "rule('lead')"], ['pniLead', 'leadDays'],
    ['dfBuildDays', 'leadDays'], ['dayPreRun', "rule('clock')"], ['snub', "rule('market')"], ['failureRun', 'shipsOn()'],
    ['upcomingConfs', 'confsOn()'], ['pniLead', 'pniNow()'], ['dayPost', "rule('broke')"], ['dayPost', "rule('moods')"], ['toast', 'ncLevel('], ['ncPreset', 'rulePreset()']];
  fail('M3', reads.filter(([f, r]) => !ev(`typeof ${f}==='function'&&${f}.toString().includes(${lit(r)})`)).map(([f, r]) => `${f}() does not read ${r}`), 'gate it on the ruleset (src/game/40-progress/30-rules.js)');
  // and in play: no chaos and no market means a quiet year
  const g = load();
  g.ev("beginGame('Quiet','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();S.rules=makeRules('oncall',{chaos:'none',market:false});S.cash=1e9;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyIx({city:'fra',tier:1,signed:true});for(let i=0;i<360;i++)dayTick()");
  assert.equal(g.ev('S.inc.length+(S.stats.incidents||0)'), 0, 'M3: nothing breaks without chaos');
  assert.equal(g.ev("hwMul('rt')"), 1, 'M3: no hardware inflation without the market');
  assert.equal(g.ev("CITIES.slice(0,40).some(c=>soldOut('fra',c.id,1))"), false, 'M3: no sold-out routes without the market');
  assert.deepEqual(g.errors, []);
  assert.ok(Object.keys(EXCEPTIONS.M3).every((f) => ev(`typeof ${f}==='function'`)), 'M3: exceptions name real functions');
});

test('M4: scenarios and the weekly challenge always run On-call', () => {
  const g = load();
  const bad = [];
  for (const id of g.ev('JSON.stringify(SCN.map(x=>x.id))') && JSON.parse(g.ev('JSON.stringify(SCN.map(x=>x.id))'))) {
    g.ev(`beginGame('S','${id}'==='weekly'?'fra':SCN.find(x=>x.id==='${id}').city,{mode:'normal',preset:'bgp',rules:{chaos:'spicy'},scn:SCN.find(x=>x.id==='${id}')});if(UI.pendGame)ACT.pitchSkip()`);
    if (g.ev('S.rules.preset') !== 'oncall' || g.ev("rule('chaos')") !== 'normal') bad.push(id);
  }
  g.ev("ACT.startWeekly({sure:1});if(UI.pendGame)ACT.pitchSkip()");
  if (g.ev('S.scn&&S.scn.id') !== 'weekly' || g.ev('S.rules.preset') !== 'oncall') bad.push('weekly');
  fail('M4', bad, 'beginGame() must give scenarios On-call plus their own S.scn.rules');
  assert.deepEqual(g.errors, []);
});

test('M5: Sandbox has no locked feature', () => {
  const g = load();
  g.ev("beginGame('Box','fra',{mode:'sandbox'});if(UI.pendGame)ACT.pitchSkip()");
  assert.equal(g.ev('gatesOpen()'), true, 'M5: gates open');
  assert.equal(g.ev('lvl()'), g.ev('LEVELS.length'), 'M5: every level unlocked');
  assert.equal(g.ev('cabOpen()'), true, 'M5: own subsea cables');
  assert.equal(g.ev("rule('money')"), 'infinite', 'M5: money');
  assert.deepEqual(g.errors, []);
});

test('M6: a charter changes what you set out to do, never what things cost', () => {
  const bad = [];
  const g = load();
  g.ev("beginGame('Charter','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip()");
  if (!g.ev('charterDue()')) bad.push('a new Normal game does not ask for its charter');
  g.ev("ACT.charter({k:'broker'});S.lvl=1");
  const glass = (x) => g.ev(`JSON.stringify({opt:Object.keys(OPT).map(o=>optCost(o)),sys:Object.keys(DF_SYS).map(sysCost),dig:digCost(500),cab:ownCabCost(5000),rt:RG.map((r,i)=>routerCost(i,1))})`);
  const b = JSON.parse(glass());
  g.ev("S.charter='global';S.lvl=LEVELS.length");
  const c = JSON.parse(glass());
  for (const k of Object.keys(b)) if (JSON.stringify(b[k]) !== JSON.stringify(c[k])) bad.push(`a broker at level 1 pays other prices for ${k} than a backbone at the top level`);
  g.ev("S.charter='broker';S.lvl=1");
  if (g.ev('S.te') || (g.ev('ACT.buyTE()'), g.ev('S.te'))) bad.push('a broker skips the levels for something that is not glass (Auto-TE)');
  for (const o of ["{mode:'sandbox'}", "{mode:'puzzle'}", '{scn:SCN[0]}']) {
    const h = load();
    h.ev(`beginGame('X','fra',${o});if(UI.pendGame)ACT.pitchSkip()`);
    if (h.ev('charterDue()')) bad.push(`${o} asks for a charter`);
  }
  fail('M6', bad, 'the broker gets glass early, not cheaper; charters belong to Normal games only');
  assert.deepEqual(g.errors, []);
});

test('M7: a Hyperscaler sells cloud only, and its state lives only in its charter', () => {
  const bad = [];
  const g = load();
  g.ev("beginGame('Cloud','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();ACT.charter({k:'hyper'});S.cash=1e9;S.lvl=8;ACT.hsLaunch({cc:'DE'});ACT.buyTransit({city:S.home,net:'cog',tier:1});ACT.launchBB({city:S.home});compute()");
  if (g.ev('!!S.pops[S.home].bb')) bad.push('a Hyperscaler sells home broadband');
  g.ev("for(let i=0;i<60;i++){spawnOffer();dayTick();}");
  const kinds = JSON.parse(g.ev("JSON.stringify([...new Set(S.offers.concat(S.biz).map(o=>o.type))])"));
  if (kinds.some((k) => k !== 'cloud')) bad.push('a Hyperscaler is offered or signs classic kinds: ' + kinds.join(', '));
  if (!g.ev("S.offers.concat(S.biz).every(o=>o.type!=='cloud'||o.p.every(id=>own(CLOUD_PRODUCTS,id)))")) bad.push('a tenant buys a product that is not in the catalogue');
  if (g.ev("Object.keys(BIZ_T).includes('cloud')")) bad.push('the cloud kind is listed with the classic customer kinds');
  const c = load();
  c.ev("beginGame('Classic','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();ACT.charter({k:'global'});compute();for(let i=0;i<5;i++)dayTick()");
  if (c.ev("'hs' in S||'hs' in R")) bad.push('a classic game carries Hyperscaler state');
  assert.deepEqual(bad, []);
  assert.deepEqual(g.errors, []);
});

test('M8: a Hyperscaler never sells transit to players and cannot buy a network; computer-run partners set the price ceiling', () => {
  const bad = [];
  const g = load();
  g.ev("beginGame('Cloud','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();ACT.charter({k:'hyper'});fedP();compute()");
  if (g.ev("!!S.fedp.rates.transit||S.fedp.auto.transit!=='decline'")) bad.push('its published terms sell transit');
  g.ev("fedTermsApply({pol:'open',rates:{transit:{perGbps:1,commit:[],term:30}},auto:{transit:'auto'}})");
  if (g.ev("!!S.fedp.rates.transit||S.fedp.auto.transit!=='decline'")) bad.push('saving terms turns transit on');
  if (!g.ev("fedTheirAbsurd(S,{deal:'transit',terms:{mbps:1000,perGbps:1,term:30,at:['fra']}})")) bad.push('a transit request is not refused');
  const t = g.ev("JSON.stringify({...S,fedp:{...S.fedp,rates:{transit:{perGbps:5,commit:[],term:30}},auto:{...S.fedp.auto,transit:'auto'}}})");
  if (g.ev(`(()=>{const s=JSON.parse(${lit(t)});migrate(s);return !!s.fedp.rates.transit||s.fedp.auto.transit!=='decline';})()`)) bad.push('a save with a transit card loads with it');
  if (g.ev("FED_DEALS.join()") !== 'peering,transit,pni,swap,consortium,port,wave,cofound,edge,onramp') bad.push('a deal kind was added: check that none hands a network over');
  if (g.ev("fedRatesClean({edge:{monthly:1e9,cap:2,term:90}}).edge.monthly") > g.ev('HSF_NPC_MO')) bad.push('a host may charge more for an edge node than a computer-run ISP');
  fail('M8', bad, 'a cloud buys transit and reach from others, never sells transit, and players undercut the computer-run price');
  assert.deepEqual(g.errors, []);
});

test('M9: a Hyperscaler\'s bulk classes never push interactive traffic aside', () => {
  const bad = [];
  const g = load();
  const wave = (id, a, b, tier) => `S.links.push({id:'${id}',a:'${a}',b:'${b}',kind:'wave',tier:${tier},km:Math.round(kmBetween('${a}','${b}')),mo:1,cut:0,ready:0,trench:'${id}'});`;
  g.ev("beginGame('Cloud','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;" +
    "for(const c of ['par','ams','lon'])ACT.buildPop({city:c});for(const c in S.pops)S.pops[c].rgen=RG_TOP;for(const c of ['fra','par','lon'])ACT.buyTransit({city:c,net:'cog',tier:3});" +
    "S.hs.rg.par={t:0,ready:0,mw:5};S.hs.rg.lon={t:0,ready:0,mw:5};S.hs.cc.DE={d:300,since:0};S.hs.cc.FR={d:500,since:0};S.hs.cc.GB={d:450,since:0};S.links=[];" +
    wave('fp', 'fra', 'par', 1) + wave('pl', 'par', 'lon', 1) + wave('fa', 'fra', 'ams', 2) + wave('al', 'ams', 'lon', 1) +
    "S.hs.jobs.push({id:'big',n:'Overfit and Sons',a:'fra',b:'lon',g:12800,tb:1e7,done:0,due:S.day+40,fee:1,start:S.day});S.hs.own.push({id:'mine',n:0,k:2,a:'par',b:'lon',g:6400,tb:1e7,done:0,mw:16,start:S.day,due:S.day+50});S.hs.lag['fra>par']=5000;");
  const look = () => g.ev('JSON.stringify({cc:R.hs.cc,ten:R.hs.ten,door:R.hs.door,served:R.served,egT:R.egT,rev:R.rev.business})');
  for (const te of [false, true]) for (const pp of ['', 'scenic', 'diverse']) {
    g.ev(`S.te=${te ? "{on:true,l2:false,day:0,script:''}" : 'null'};S.core={lv:2,run:2,legacy:true};S.hs.pp={};${pp ? `S.hs.pp['fra|par']='${pp}';S.hs.pp['fra|lon']='${pp}';` : ''}compute()`);
    const on = look(), bulk = g.ev('R.hs.btw');
    g.ev('CX_BULK.length=0;compute()');
    const off = look();
    g.ev('CX_BULK.push(hsBulk);compute()');
    if (on !== off) bad.push(`te ${te}, paths '${pp}': users or tenants got something else with bulk on`);
    if (!(bulk > 0)) bad.push(`te ${te}, paths '${pp}': no bulk was carved at all`);
    if (!g.ev('S.links.every(l=>R.load[l.id]<=capOf(l)+1e-6)')) bad.push(`te ${te}, paths '${pp}': a link carries more than it can`);
  }
  fail('M9', bad, 'bulk takes only what interactive traffic leaves (38-hyper-traffic.js)');
  assert.deepEqual(g.errors, []);
});

test('M10: a Hyperscaler resells only its own glass, to carriers, cheaply, and never counts it toward levels or goals', () => {
  const bad = [];
  const g = load();
  const df = (id, b, own) => `S.links.push({id:'${id}',a:'fra',b:'${b}',kind:'df',own:${own},sys:'roadm',ch:Array(2).fill('zr4'),km:Math.round(kmBetween('fra','${b}')*1.05),ready:0,day:0,cut:0,mo:100,trench:'${id}',pairs:1});`;
  g.ev("beginGame('Cloud','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;" +
    "for(const c of ['par','ams'])ACT.buildPop({city:c});for(const c in S.pops)S.pops[c].rgen=RG_TOP;ACT.buyTransit({city:'fra',net:'cog',tier:3});S.hs.cc.DE={d:300,since:0};S.links=[];" +
    df('own1', 'par', true) + df('lease1', 'ams', false) + 'compute()');
  const lv = g.ev('custLevel()'), gs = g.ev('JSON.stringify(goals().map(x=>!!x.ok()))');
  for (let d = 0; d < 80; d++) {
    g.ev(`S.hs.rs.o=[];hsrSpawn(S.day+${d})`);
    for (const o of JSON.parse(g.ev('JSON.stringify(S.hs.rs.o)'))) {
      if (o.l !== 'own1') bad.push(`an offer on fiber it did not build (${o.l})`);
      const cap = g.ev("dfCap(S.links[0])");
      g.ev(`ACT.hsrTake({id:'${o.id}'});compute()`);
      if (o.k === 'w' && Math.abs(cap - o.g - g.ev('dfCap(S.links[0])')) > 1e-6) bad.push('a wave sold did not come off its own capacity');
    }
  }
  if (!g.ev("S.biz.length")) bad.push('nothing sold at all');
  if (!g.ev("S.biz.every(b=>(b.type==='dfpair'||b.type==='mwave')&&b.link==='own1'&&!BIZ_T[b.type].l2)")) bad.push('resale sold something other than a pair or a wave on its own fiber');
  if (g.ev("hsrWhy({l:'lease1',k:'iru'})") === '') bad.push('leased fiber can be resold');
  if (!(g.ev("hsrPrice(S.links[0],'w',100).mo/100") < g.ev("Math.min(...Object.values(CLOUD_TENANTS).map(K=>cloudRate(K.p)))") / 4)) bad.push('a wave earns as much as tenants');
  g.ev('for(const b of S.biz)b.rate*=1e4;compute()');
  if (g.ev('custLevel()') !== lv || g.ev('JSON.stringify(goals().map(x=>!!x.ok()))') !== gs) bad.push('resale counts toward levels or goals');
  fail('M10', bad, 'spare glass is a side income (38-hyper-resale.js)');
  assert.deepEqual(g.errors, []);
});

test('M11: rival clouds show every move before it lands, and a bid is always yours to win', () => {
  const bad = [];
  const g = load();
  g.ev("beginGame('Cloud','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;" +
    "for(const c of ['par','nyc','sin'])ACT.buildPop({city:c});for(const c in S.pops)S.pops[c].rgen=RG_TOP;ACT.buyTransit({city:'fra',net:'cog',tier:3});S.hs.rg.fra.t=2;S.offers=[];" +
    // Rival clouds introduced (the director, 38-hyper-director.js, lets them in once they are).
    "S.hs.dir.i.rv=0;compute()");
  for (const c of ['fra', 'par', 'nyc', 'sin']) {
    g.ev(`S.offers=[];for(const k of ['startup','ent','game'])S.offers.push(hsOffer(k,'${c}',10));hsRvDay(S.day)`);
    for (const o of JSON.parse(g.ev('JSON.stringify(S.offers)'))) {
      const x = JSON.parse(g.ev(`JSON.stringify(S.hs.rv.of['${o.id}'])`));
      if (x.w < 0) continue;
      if (!(x.d > g.ev('S.day'))) bad.push(`${c}: a bid decided the day it appeared`);
      if (!g.ev(`bRisk(S.offers.find(o=>o.id==='${o.id}')).includes(${lit(g.ev(`hsRvN(${x.w})`))})`)) bad.push(`${c}: a bid is not shown under its offer`);
      g.ev(`ACT.accept({id:'${o.id}'})`);
      if (!g.ev(`S.biz.some(b=>b.id==='${o.id}')`)) bad.push(`${c}: a contested offer could not be signed`);
    }
  }
  // Poached only after a warning, at least a few weeks ahead.
  g.ev("for(const b of hsTen()){b.mood=30;b.te=S.day+40}S.log=[]");
  let warned = 0;
  for (let i = 0; i < 40; i++) {
    g.ev('S.day++;hsRvDay(S.day)');
    const gone = g.ev('JSON.stringify(Object.keys(S.hs.rv.pc))');
    if (gone !== '[]' && !warned) bad.push('a tenant poached without a warning');
    if (g.ev('Object.keys(S.hs.rv.wn).length') && !warned) warned = i + 1;
  }
  if (!warned || warned > 15) bad.push('unhappy tenants were not warned weeks before renewal: ' + warned);
  if (g.ev('hsTen().length')) bad.push('unhappy tenants were never poached');
  fail('M11', bad, 'rivals make choices matter, never feel random-unfair (38-hyper-rivals.js)');
  assert.deepEqual(g.errors, []);
});

// Hyperscaler setups for M12 and M13: regions in Frankfurt, Paris, London, Amsterdam and Delhi (sizes seeded), users in
// Europe, Britain, India and the US, waves between them of seeded tiers, then each region taken out in turn.
function hsRules(seed) {
  const g = load({ seed });
  const wave = (id, a, b) => `S.links.push({id:'${id}',a:'${a}',b:'${b}',kind:'wave',tier:1+Math.floor(Math.random()*4),km:Math.round(kmBetween('${a}','${b}')),mo:1,cut:0,ready:0,trench:'${id}'});`;
  g.ev("beginGame('Cloud','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();ACT.charter({k:'hyper'});S.cash=1e12;S.lvl=8;S.nextFail=S.nextEvent=1e9;" +
    "for(const c of ['par','lon','ams','del'])ACT.buildPop({city:c});for(const c in S.pops){S.pops[c].rgen=RG_TOP;const n=NETS.find(n=>n.price&&sellsAt(n,c));ACT.buyTransit({city:c,net:n.id,tier:3});}" +
    "for(const c of ['fra','par','lon','ams','del'])S.hs.rg[c]={t:Math.floor(Math.random()*3),ready:0,mw:20};S.links=[];" +
    wave('fp', 'fra', 'par') + wave('fl', 'fra', 'lon') + wave('pl', 'par', 'lon') + wave('fa', 'fra', 'ams') + wave('al', 'ams', 'lon') + wave('fd', 'fra', 'del') +
    "for(const cc of ['DE','FR','NL','GB','IN','US','PL','IE'])S.hs.cc[cc]={d:50+Math.random()*900,since:0};S.hs.rep={fra:'lon',par:'ams',lon:'par',ams:'fra',del:'fra'};compute();hsDay(S.day)");
  return g;
}

test('M12: a Hyperscaler\'s failover never invents capacity', () => {
  const bad = [];
  for (const seed of [3, 7, 11]) {
    const g = hsRules(seed);
    for (const c of ['fra', 'par', 'lon', 'ams', 'del']) {
      g.ev(`S.hs.down={};S.hs.out={};S.hs.dx=null;hsRegionFail('${c}',2,'rule');compute()`);
      const x = JSON.parse(g.ev(`JSON.stringify({fo:R.hs.fo['${c}'],homed:hsHomedAt('${c}').map(k=>[k,R.hs.cc[k].parts.filter(p=>p[3]).map(p=>p[3])]),rg:R.hs.rg,ten:S.biz.filter(b=>b.rg==='${c}').map(b=>R.hs.ten[b.id].r)})`));
      for (const [k, rs] of x.homed) if (rs.some((r) => r !== x.fo)) bad.push(`seed ${seed}, ${c} down: ${k} served from ${rs} instead of the replica ${x.fo}`);
      for (const r of x.ten) if (r && r !== x.fo) bad.push(`seed ${seed}, ${c} down: a tenant moved to ${r}`);
      for (const [r, o] of Object.entries(x.rg)) if (o.load > o.g + 1e-6) bad.push(`seed ${seed}, ${c} down: ${r} serves ${o.load} with room for ${o.g}`);
      if (!g.ev('S.links.every(l=>(R.load[l.id]||0)<=capOf(l)+1e-6)')) bad.push(`seed ${seed}, ${c} down: a link carries more than it can`);
    }
    assert.deepEqual(g.errors, []);
    g.dom.window.close();
  }
  fail('M12', bad, 'a failed region\'s users go to its replica as far as it has room and the backbone carries them (38-hyper-failover.js)');
});

test('M13: residency never homes users outside their bloc', () => {
  const bad = [];
  for (const seed of [3, 7, 11]) {
    const g = hsRules(seed);
    for (const c of ['', 'fra', 'par', 'del']) {
      g.ev(`S.hs.down={};S.hs.out={};${c ? `hsRegionFail('${c}',2,'rule');` : ''}compute()`);
      const parts = JSON.parse(g.ev("JSON.stringify(Object.keys(R.hs.cc).flatMap(k=>R.hs.cc[k].parts.filter(p=>p[3]).map(p=>[k,p[3],hsResOk(k,p[3])])))"));
      for (const [k, r, ok] of parts) if (!ok) bad.push(`seed ${seed}${c ? `, ${c} down` : ''}: ${k} homed in ${r}`);
      if (g.ev("S.hs.cc.IN&&R.hs.cc.IN.parts.some(p=>p[3]&&CITY[p[3]].cc!=='IN')")) bad.push(`seed ${seed}: Indian users served abroad`);
    }
    g.ev("delete S.hs.rg.del;S.hs.down={};S.hs.out={};compute();const d=S.hs.cc.IN.d;for(let i=0;i<5;i++)dayTick();window.__d=[d,S.hs.cc.IN.d]");
    const [d0, d1] = JSON.parse(g.ev('JSON.stringify(__d)'));
    if (d0 !== d1) bad.push(`seed ${seed}: Indian users with no region at home grew or shrank (${d0} -> ${d1})`);
    assert.deepEqual(g.errors, []);
    g.dom.window.close();
  }
  fail('M13', bad, 'users of countries with residency laws are homed only in their country or bloc, and wait while there is none (38-hyper-residency.js)');
});

test('M14: zones never stand in for a region against metro-wide or legal trouble', () => {
  const bad = [];
  const R5 = ['fra', 'par', 'lon', 'ams', 'del'], GJ = (ev, x) => JSON.parse(ev(`JSON.stringify(${x})`));
  for (const seed of [3, 7, 11]) {
    const g = hsRules(seed);
    // Every region gets two live zones; whole-region trouble is let in (the director's gates passed).
    g.ev("S.day=Math.max(S.day,HS_DIR_BIG);Object.assign(S.hs.dir,{b:99,t:S.day,i:Object.fromEntries(Object.keys(HS_DIR_INTRO).map(k=>[k,0]))});" +
      "for(const c of Object.keys(S.hs.rg))S.hs.az[c]=[{r:0,n:0},{r:0,n:1}];compute()");
    for (const c of R5) {
      const reset = "S.inc=[];S.hs.down={};S.hs.out={};S.hs.dx=null;S.hs.lag={};for(const p in S.pops)delete S.pops[p].down;S.hs.pw[" + lit(c) + "]=hsPwDef(" + lit(c) + ");delete S.hs.law.mor[" + lit(c) + "];compute();";
      // A local failure: one zone out at most, the region live, no failover.
      for (const type of ['crash', 'power', 'oops', 'cleaner']) {
        const x = GJ(g.ev, `(()=>{${reset}S.pops[${lit(c)}].down=S.day+2;addInc({type:${lit(type)},ref:${lit(c)},until:S.day+2,msg:'m',cost:1});hsSoloSoft(S.inc[S.inc.length-1]);compute();return {live:hsLive(${lit(c)}),fo:R.hs.fo[${lit(c)}]||null,g:R.hs.rg[${lit(c)}].g,min:HS_T[S.hs.rg[${lit(c)}].t].g*(1+HS_AZ_G)*hsCut(${lit(c)})}})()`);
        if (!x.live || x.fo) bad.push(`seed ${seed}, ${c}: a ${type} with zones took the region down`);
        if (x.g < x.min - 1e-6) bad.push(`seed ${seed}, ${c}: a ${type} cost more than one zone (${x.g} < ${x.min})`);
      }
      // A region-wide failure: out, served from its replica only, backlog over the mark lost, zones or not.
      const f = GJ(g.ev, `(()=>{${reset}S.hs.lag[${lit(c)}+'>'+hsRepOf(${lit(c)})]=HS_RISK*4;const l0=S.hs.flost;hsRegionFail(${lit(c)},2,'rule');compute();return {out:hsOut(${lit(c)}),fo:R.hs.fo[${lit(c)}],rep:hsRepOf(${lit(c)},Object.keys(S.hs.rg)),lost:S.hs.flost-l0,parts:hsHomedAt(${lit(c)}).flatMap(k=>R.hs.cc[k].parts.filter(p=>p[3]).map(p=>p[3]))}})()`);
      if (!f.out) bad.push(`seed ${seed}, ${c}: zones kept a failed region up`);
      if (f.parts.some((r) => r !== f.fo)) bad.push(`seed ${seed}, ${c}: users of a failed region with zones served from ${f.parts}`);
      if (f.lost !== 1) bad.push(`seed ${seed}, ${c}: zones saved backlog lost at a region failure`);
      // The metro's grid squeezed: every zone shares the cut; a trip takes the region; a moratorium allows no new zone.
      const m = GJ(g.ev, `(()=>{${reset}S.hs.az[${lit(c)}]=[{r:0,n:0}];S.hs.pw[${lit(c)}].cap=hsTown(${lit(c)})+hsMwUsed(${lit(c)})*0.4;compute();const cut=hsCut(${lit(c)}),g=R.hs.rg[${lit(c)}].g,want=hsRgG(${lit(c)})*cut;
        S.hs.dir.w={c:${lit(c)},d:S.day,k:'cut',ok:0};S.hs.dir.c=null;hsTripDay(S.day);const trip=S.hs.down[${lit(c)}]>S.day;
        S.hs.law.mor[${lit(c)}]={a:S.day,f:S.day,u:S.day+100,m:0};ACT.hsZone({city:${lit(c)}});return {cut,g,want,trip,n:S.hs.az[${lit(c)}].length}})()`);
      if (!(m.cut < 1) || Math.abs(m.g - m.want) > 1e-6) bad.push(`seed ${seed}, ${c}: a grid squeeze spared the zones (${m.g} vs ${m.want})`);
      if (!m.trip) bad.push(`seed ${seed}, ${c}: a grid trip spared a region with zones`);
      if (m.n !== 1) bad.push(`seed ${seed}, ${c}: a zone was built during a moratorium`);
      g.ev(`S.hs.az[${lit(c)}]=[{r:0,n:0},{r:0,n:1}];` + reset);
    }
    // Residency and Chaos Kong do not care for zones either.
    const parts = GJ(g.ev, "(()=>{S.inc=[];S.hs.down={};S.hs.out={};compute();return Object.keys(R.hs.cc).flatMap(k=>R.hs.cc[k].parts.filter(p=>p[3]).map(p=>[k,p[3],hsResOk(k,p[3])]))})()");
    for (const [k, r, ok] of parts) if (!ok) bad.push(`seed ${seed}: with zones, ${k} homed in ${r}`);
    if (!g.ev("(()=>{runNow(hsKongRun());return Object.keys(S.hs.down).length===1})()")) bad.push(`seed ${seed}: Chaos Kong spared a region with zones`);
    assert.deepEqual(g.errors, []);
    g.dom.window.close();
  }
  fail('M14', bad, 'zones protect you from a bad day, regions from a bad year: a zone takes only one building\'s trouble (38-hyper-zones.js)');
});

// M15: a level whose regions all sit in Europe, at the line, can still open one on another continent, and pays for it.
test('M15: a Hyperscaler\'s region limit is soft: a new continent is never out of reach, and never free', () => {
  const bad = [];
  const EU = ['fra', 'par', 'ams', 'lon', 'ber', 'dus', 'stg', 'sto', 'bcn', 'mad', 'waw', 'prg', 'vie', 'bud', 'buh'];
  for (const lv of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]) {
    const g = load({ seed: 3 + lv });
    g.ev("beginGame('Cloud','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();ACT.charter({k:'hyper'});S.cash=1e12;" +
      `S.lvl=${lv};S.nextFail=S.nextEvent=1e9;const eu=${JSON.stringify(EU)}.slice(0,hsRgMax());` +
      "for(const c of eu.concat(['ash','sao','syd'])){if(c!==S.home)ACT.buildPop({city:c});}for(const c of eu)S.hs.rg[c]={t:c==='fra'?0:1,ready:0,mw:HS_T[c==='fra'?0:1].mw};compute()");
    const rent = 'Object.values(S.hs.rg).reduce((a,d)=>a+HS_T[d.t].mo,0)', rest = 'CX_COST.reduce((a,f)=>a+f(R),0)+Object.keys(S.hs.edge).length*HS_EDGE_MO';
    const max = g.ev('hsRgMax()');
    if (g.ev('hsRgN()') !== max) bad.push(`level ${lv}: setup holds ${g.ev('hsRgN()')} of ${max}`);
    let n = 0;
    for (const c of ['ash', 'sao', 'syd']) {
      g.ev(`ACT.hsRegion({city:'${c}'})`);
      if (g.ev(`!!S.hs.rg.${c}`)) bad.push(`level ${lv}: ${c} past the line built on one tap`);
      g.ev(`ACT.hsRegion({city:'${c}'});compute()`);
      if (!g.ev(`!!S.hs.rg.${c}`)) { bad.push(`level ${lv}: ${c} refused with ${max + n} regions (no ceiling, #452)`); break; }
      n++;
      const want = g.ev(`Math.round(${rent}*(1+Math.min(HS_OVER_MAX,HS_OVER*${n})))+${rest}`);
      if (g.ev('R.cost.cloud') !== want) bad.push(`level ${lv}: ${n} past the line costs ${g.ev('R.cost.cloud')}, not ${want}`);
    }
    assert.deepEqual(g.errors, []);
    g.dom.window.close();
  }
  fail('M15', bad, 'past the line a region is allowed and dear: no ceiling, HS_OVER on every region\'s rent each up to HS_OVER_MAX (37-hyper.js, #449, #452)');
});

// M16: region sites are the real-world list; China only with the licence, and nothing crosses the wall.
test('M16: Hyperscaler regions go where real clouds build, and nothing crosses the Great Firewall', () => {
  const bad = [];
  const g = load({ seed: 16 });
  g.ev("beginGame('Cloud','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();ACT.charter({k:'hyper'})");
  const off = JSON.parse(g.ev("JSON.stringify(CITIES.filter(c=>!c.off&&c.id!==S.home&&hsSite(c.id)&&HS_SITES[c.id]===undefined).map(c=>c.id))"));
  if (off.length) bad.push('sites off the list: ' + off.join());
  const cnEarly = JSON.parse(g.ev("JSON.stringify(CITIES.filter(c=>c.cn&&hsSite(c.id)).map(c=>c.id))"));
  if (cnEarly.length) bad.push('China sites without the licence: ' + cnEarly.join());
  g.ev("S.cnLic={state:'ok'}");
  const cnSites = JSON.parse(g.ev("JSON.stringify(CITIES.filter(c=>c.cn&&hsSite(c.id)).map(c=>c.id))"));
  if (!cnSites.length) bad.push('no China site with the licence');
  const leak = JSON.parse(g.ev("JSON.stringify(CITIES.filter(c=>hsSite(c.id)).flatMap(r=>[...new Set(CITIES.map(c=>c.cc))].filter(cc=>hsResOk(cc,r.id)&&(cc==='CN')!==!!r.cn).map(cc=>cc+'@'+r.id)).slice(0,5))"));
  if (leak.length) bad.push('users homed across the wall: ' + leak.join());
  const rep = g.ev("(()=>{const rs=['pek','sha','icn','tok','sin'];return rs.filter(c=>{const b=hsRepSuggest(c,rs);return b&&hsWall(c,b);}).join();})()");
  if (rep) bad.push('replica across the wall: ' + rep);
  g.ev("for(const c of ['pek','sha','zhy','icn','tok'])S.hs.rg[c]=S.hs.rg[c]||{t:1,ready:0,mw:HS_T[1].mw}");
  if (g.ev("(L=>!L||!!CITY[L].cn)(hsLakeAt(['pek','sha','zhy','icn','tok']))")) bad.push('a data lake behind the wall for regions outside');
  const leg = g.ev("(p=>p&&hsWall(p.a,p.b))(hsClPick(['pek','sjc','zhy']))");
  if (leg) bad.push('a training leg across the wall');
  assert.deepEqual(g.errors, []);
  fail('M16', bad, 'HS_SITES lists where regions go; hsWall keeps China apart (37-hyper-sites.js, 38-hyper-china.js)');
});

test('M17: Wholesale is opt-in and locked; only a Wholesale game sells transit to the networks on the map', () => {
  const bad = [];
  const g = load({ seed: 17 });
  const W = "beginGame('Wholesale','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip()";
  if (!g.ev("GAME_MODS.includes('wholesale')")) bad.push('Wholesale is not among the challenge options');
  // Opt-in: the default start is a classic game; other doors strip the option.
  g.ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip()");
  if (g.ev("modeOn('wholesale')||txOn()")) bad.push('a game started without ticking it is a Wholesale game');
  const smuggle = "S.rules.mods=['wholesale'];sanitize(S)";
  for (const [k, set] of [['sandbox', `S.mode='sandbox';${smuggle}`], ['puzzle', "ACT.pzStart({id:'hello'})"], ['scenario', `beginGame('Scn','stg',{scn:SCN.find(x=>x.id==='stg')});${smuggle}`]]) {
    g.ev(`${W};${set}`);
    if (g.ev("modeOn('wholesale')||txOn()")) bad.push(`a ${k} is a Wholesale game`);
  }
  // Locked: no action writes the rules, the title's switch only drafts the next game, a save keeps it, a cloud turns it off.
  const writers = JSON.parse(g.ev("JSON.stringify(Object.keys(ACT).filter(k=>/\\brules\\s*=[^=>]|\\bmods\\s*=[^=>]|mods\\.(push|splice|unshift)\\(/.test(String(ACT[k]))))"));
  if (writers.length) bad.push('actions that write the rules: ' + writers.join());
  g.ev(`${W};modeToggle('wholesale');S=migrate(JSON.parse(JSON.stringify(packSave(S))))`);
  if (!g.ev('txOn()&&challengeModsOn(S)')) bad.push('a Wholesale game lost the option (or may join multiplayer) after a toggle and a reload');
  g.ev("ACT.charter({k:'hyper'})");
  if (g.ev('txOn()')) bad.push('a Hyperscaler sells transit to networks');
  // A classic game never has a network as a transit customer, however long it plays.
  g.ev("UI.mods=[];ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=4;ACT.launchBB({city:'fra'});ACT.buyTransit({city:'fra',net:'cog',tier:1});for(let i=0;i<120;i++){if(i%3===0)spawnOffer();dayTick();}");
  assert.ok(g.ev("!modeOn('wholesale')&&S.day>=120"), 'M17: a classic game played for months');
  const tc = g.ev("[...S.offers,...S.biz].filter(x=>x.type==='tcust').length");
  if (tc) bad.push(`${tc} transit customers or prospects in a classic game`);
  // A Wholesale game never has a made-up downstream ISP: São Paulo and New York would bring provedores and ISPs.
  g.ev(`${W};S.cash=1e10;S.lvl=4;for(const c of ['sao','nyc'])ACT.buildPop({city:c});for(const c of ['fra','sao','nyc'])ACT.buyTransit({city:c,net:'cog',tier:1});window.__k=new Set();for(let i=0;i<120;i++){if(i%3===0)spawnOffer();dayTick();for(const x of [...S.offers,...S.biz])__k.add(x.type);}`);
  assert.ok(g.ev("txOn()&&S.day>=120&&__k.size>2"), 'M17: a Wholesale game played for months');
  if (g.ev("__k.has('isp')||__k.has('provedor')")) bad.push('a made-up downstream ISP in a Wholesale game');
  assert.deepEqual(g.errors, []);
  fail('M17', bad, 'Wholesale is a GAME_MODS option read only through txOn() (60-features/42-transit-market.js)');
});

// M18: a Tier 1 tender only while Tier 1 is held, always with the Tier 1 requirement, and leaving only after the cure.
test('M18: a Tier 1 tender comes only while Tier 1 is held, and its customer leaves only after the cure', () => {
  const bad = [];
  const g = load({ seed: 18 });
  g.ev("beginGame('M18','fra',{mode:'normal',preset:'oncall',rules:{mods:['wholesale']}});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e9;S.lvl=4;ACT.launchBB({city:'fra'});for(const c of ['lon','nyc'])ACT.buildPop({city:c});for(const c in S.pops){S.pops[c].rgen=3;ACT.buyTransit({city:c,net:'cog',tier:2});}compute()");
  // Day by day: the tenders step with the label off, on, and lost; every tender offered is signed at once.
  const run = (n, t1) => JSON.parse(g.ev(`(()=>{const out=[];for(let i=0;i<${n};i++){const d=++S.day;${t1}t1bDay(d);
    for(const o of S.offers.filter(t1bIs)){out.push({d,held:t1Held(),reqs:o.reqs});S.offers=S.offers.filter(x=>x!==o);S.biz.push(offerCustomer(o));}}return JSON.stringify(out);})()`));
  const before = run(200, 'S.tx.t1={r:20,m:0,l:0};');
  if (before.length) bad.push(`${before.length} tenders before Tier 1 was held`);
  const held = run(400, 'S.tx.t1.r=30;');
  if (!held.length) bad.push('no tender in 400 days of Tier 1');
  for (const o of held) if (!o.held || o.reqs[0] !== 'tier1') bad.push(`day ${o.d}: a tender ${o.held ? '' : 'while not held '}without the Tier 1 requirement first`);
  const n = g.ev('S.biz.filter(t1bIs).length');
  g.ev('t1Lost(S.day)');
  const lost = g.ev('S.day'), cure = g.ev('T1B_CURE');
  run(cure - 1, 'S.tx.t1.m=T1_GRACE+1;');
  if (g.ev('S.biz.filter(t1bIs).length') !== n) bad.push('a tender customer left before the cure ended');
  if (!g.ev('S.biz.filter(t1bIs).every(b=>REQS.tier1.ok(b))')) bad.push('the requirement failed during the cure (mood would fall over it)');
  run(1, 'S.tx.t1.m=T1_GRACE+1;');
  if (g.ev('S.biz.filter(t1bIs).length')) bad.push(`tender customers still there ${g.ev('S.day') - lost} days after Tier 1 was lost`);
  // No other offer ever carries the requirement, and a classic game never has the kind.
  if (g.ev("(()=>{S.offers=[];for(let i=0;i<2000;i++)spawnOffer();return S.offers.some(o=>(o.reqs||[]).includes('tier1')||o.type==='tender');})()")) bad.push('the offer bag drew a tender or its requirement');
  g.ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.tx.t1={r:30,m:0,l:0};for(let d=1;d<200;d++){S.day=d;t1bDay(d);}");
  if (g.ev("S.offers.some(t1bIs)")) bad.push('a tender in a classic game');
  assert.deepEqual(g.errors, []);
  fail('M18', bad, 'tenders come from t1bDay() only while t1Held() (60-features/49-transit-policy.js)');
});

// ---------- Content ----------

test('C1: every scenario has a goal its card checks, and none is won on day 0', () => {
  const g = load();
  const ids = JSON.parse(g.ev('JSON.stringify(SCN.map(x=>x.id))'));
  assert.equal(new Set(ids).size, ids.length, 'C1: scenario ids are unique');
  const bad = [];
  for (const id of ids) {
    g.ev(`ACT.startScn({id:'${id}',sure:1});if(UI.pendGame)ACT.pitchSkip()`);
    const def = `SCN.find(x=>x.id==='${id}')`;
    if (!g.ev(`!!(${def}.n&&${def}.d&&${def}.goal&&typeof ${def}.ok==='function'&&${def}.days>0&&CITY[${def}.city])`)) bad.push(id + ': incomplete definition');
    if (g.ev(`(()=>{try{return !!${def}.ok();}catch(e){return false;}})()`)) bad.push(id + ': won on day 0');
    if (!g.ev(`typeof SCN_PROG['${id}']==='function'&&scnProg().items.length>0`)) bad.push(id + ': no progress card (SCN_PROG)');
  }
  // The published weekly scenarios too: each committed week starts, has its goal type's card, and needs play.
  const wdir = path.join(__dirname, '..', 'site', 'scenarios', 'weekly');
  for (const f of fs.readdirSync(wdir).filter((x) => /^\d{4}-W\d{2}\.json$/.test(x))) {
    const j = fs.readFileSync(path.join(wdir, f), 'utf8'), id = 'weekly ' + f.slice(0, -5);
    if (!g.ev(`wsBegin(${j},'S')`)) { bad.push(id + ': the game rejects it'); continue; }
    g.ev('if(UI.pendGame)ACT.pitchSkip();closeModal();compute()');
    if (g.ev('wsOk()')) bad.push(id + ': won on day 0');
    if (!g.ev('scnProg().items.length>0&&!!scnName()&&!!wsGoalTxt(S.scn.wk)')) bad.push(id + ': no progress card or goal');
    if (g.ev('S.rules.preset') !== 'oncall') bad.push(id + ': not On-call (M4)');
  }
  fail('C1', bad, 'give it n, d, goal, ok(), days, a city and a SCN_PROG entry; its goal must need play');
  assert.deepEqual(g.errors, []);
});

test('C2: every puzzle has a 1-star and a 3-star reference solution (REF in the puzzles suite)', () => {
  const src = fs.readdirSync(__dirname).filter((f) => /^puzzles(-\d+)?\.test\.js$/.test(f)).map((f) => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
  const refs = [...src.matchAll(/^\s{2}([a-z0-9]+): \{ one: .*three: /gm)].map((m) => m[1]);
  fail('C2', J('PZ.map(p=>p.id)').filter((id) => !refs.includes(id)), 'add its reference solutions to REF in the puzzles suite (tests/puzzles-*.test.js) (that suite builds and scores them)');
});

test('C3: every player-facing string is translated in every language', () => {
  const out = execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'i18n-check.js')], { encoding: 'utf8' });
  assert.match(out, /en\.js: \d+ labels, 0 problems/, 'C3: ' + out);
  const langs = out.split('\n').filter((l) => /^[a-z]{2}\.js: \d+ missing/.test(l));
  assert.ok(langs.length >= 5, 'C3: every language is checked');
  fail('C3', langs.filter((l) => !/0 missing, 0 unused, 0 broken/.test(l)), 'run node scripts/i18n-add.js (add-strings skill)');
});

// ---------- Fun and fairness ----------

test('F1: new players get a gentle start: nothing breaks for 45 days, no sold-out routes for 90, no hardware inflation for 180', () => {
  const g = load();
  g.ev("beginGame('New','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip()");
  assert.ok(g.ev('S.nextFail') >= 45 && g.ev('S.nextEvent') >= 40, 'F1: first outage after day 45, first event after day 40');
  // the first events are only good news or harmless (a viral hit, a price change, a grant)
  const opts = JSON.parse(g.ev(`(()=>{let o=null;const f=eval('('+fireEvent.toString().replace('const e=pick(opts);','o=opts.slice();return;')+')');S.day=45;f();return JSON.stringify(o);})()`));
  fail('F1', opts.filter((e) => !['viral', 'price', 'grant'].includes(e)), 'no bad events before day 50');
  assert.equal(g.ev("(()=>{for(let d=0;d<90;d++){S.day=d;if(CITIES.some(c=>soldOut('fra',c.id,1)))return true;}return false;})()"), false, 'F1: nothing sold out in the first 90 days');
  assert.equal(g.ev("(()=>{S.day=180;return hwMul('rt');})()"), 1, 'F1: hardware prices hold for 180 days');
  // customers get 15 days before a bad day costs them mood
  g.ev("S.day=10;S.biz=[{id:'b1',city:'fra',city2:null,reqs:[],name:'X',type:'host',bw:5,rate:100,mood:80,since:5}];compute();dayTick()");
  assert.ok(g.ev("(S.biz[0]||{mood:0}).mood") >= 80, 'F1: no mood loss in a customer’s first 15 days');
  assert.deepEqual(g.errors, []);
});

test('F2: a simple build in a start city makes money within three months on On-call', () => {
  // Reference build: launch broadband, the cheapest 100G transit in town, and a port with a route server where there is an exchange.
  const bad = [];
  for (const city of ['fra', 'nyc', 'sin', 'jnb']) {
    const g = load();
    g.ev(`beginGame('Ref','${city}',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip()`);
    g.ev(`(()=>{const c='${city}',n=NETS.filter(n=>sellsAt(n,c)).sort((a,b)=>a.price*netMult(a,c)-b.price*netMult(b,c))[0];
      ACT.launchBB({city:c});ACT.buyTransit({city:c,net:n.id,tier:1});if(ixName(c)){ACT.buyIx({city:c,tier:1,signed:true});ACT.rs({city:c});}})()`);
    let month = 0;
    for (let m = 1; m <= 3 && !month; m++) { g.ev('for(let i=0;i<30;i++)dayTick()'); if (g.ev('R.revMo-R.costMo') > 0) month = m; }
    if (!month || g.ev('S.lost')) bad.push(`${city}: still losing money after 3 months (${Math.round(g.ev('R.revMo-R.costMo'))}/mo)`);
    assert.deepEqual(g.errors, []);
  }
  fail('F2', bad, 'a balance change made the start too hard; fix the balance, or argue for a new N in the gameplay-rules skill');
});

test('F3: a specialist path only brings customers you can already serve', () => {
  const g = load();
  g.ev("ACT.start({});S.cash=1e9;S.lvl=1;for(const c of ['nyc','chi','ash'])S.pops[c]=S.pops[c]||{day:0,bb:null,boost:0,down:0,routers:1,gen:false,rgen:0}");
  g.ev("S.links.push({id:'w',a:'nyc',b:'chi',kind:'wave',tier:2,km:kmBetween('nyc','chi'),cut:0,mo:0},{id:'d',a:'chi',b:'ash',kind:'df',own:true,sys:'roadm',ch:['zr4','zr4','zr4','zr4'],km:kmBetween('chi','ash'),sub:false,cable:null,mo:0,trench:'d',cut:0,day:0,ready:0,spares:false},{id:'e',a:'nyc',b:'ash',kind:'df',own:true,sys:'roadm',ch:['zr4'],km:kmBetween('nyc','ash'),sub:false,cable:null,mo:0,trench:'e',cut:0,day:0,ready:0,spares:false});compute()");
  const Jg = (x) => JSON.parse(g.ev(`JSON.stringify(${x})`));
  const sp = Jg('spots()');
  assert.ok(sp.length > 0, 'F3: the reference network is spotted');
  const bad = [];
  for (const s of sp) {
    const T = Jg(`BIZ_T.${s.t}`);
    if (!(T.lv > 1)) bad.push(`${s.t} needs no spotting at level 1`);
    if (![s.a, s.b].filter(Boolean).every((c) => g.ev(`!!S.pops['${c}']`))) bad.push(`${s.t} names a city without a POP`);
    if (s.k === 'lat' && !(g.ev(`bestLat('${s.a}','${s.b}')<=latMaxOf('${s.a}','${s.b}')`))) bad.push(`${s.t} ${s.a}–${s.b} is too slow`);
    if (s.k === 'df' && !(s.n >= T.opts[0] * 0.75)) bad.push(`${s.t} ${s.a}–${s.b} asks for far more than the fiber carries`);
  }
  fail('F3', bad, 'spots0() must only name what the network can serve, or nearly');
  assert.deepEqual(g.errors, []);
});

test('F4: the chaos monkey only visits On-call and BGP at 3 a.m., late, for 120 to 240 days, instead of the ordinary failures', () => {
  for (const preset of ['freeze', 'oncall', 'bgp']) {
    const g = load();
    g.ev(`beginGame('Monkey','fra',{mode:'normal',preset:'${preset}'});if(UI.pendGame)ACT.pitchSkip()`);
    g.ev("S.cash=1e9;S.lvl=4;for(const c of ['ams','lon','par'])ACT.buildPop({city:c});for(const [a,b] of [['fra','ams'],['ams','lon'],['lon','par'],['par','fra']]){UI.pending={a,b};ACT.buildLink({tier:1});}closeModal()");
    g.ev('for(let i=0;i<2;i++)dayTick()');
    if (preset === 'freeze') { assert.equal(g.ev('mkElig()'), false, 'F4: never in Change Freeze'); continue; }
    assert.ok(g.ev('S.monkey.next') >= 180, 'F4: not before day 180');
    g.ev('S.monkey.next=S.day;dayTick();S.nextFail=S.day');
    const len = g.ev('S.monkey.until-S.monkey.start');
    assert.ok(len >= 120 && len <= 240, `F4: a visit of ${len} days`);
    g.ev('for(let i=0;i<40;i++)dayTick()');
    assert.ok(g.ev('S.nextFail') <= g.ev('S.day'), 'F4: no ordinary failure fired during the visit');
    assert.ok(g.ev("S.inc.filter(i=>['cut','crash','power','site','transit','ixloop'].includes(i.type)).every(i=>i.until-i.start<=(rule('chaos')==='spicy'?11:7))"), 'F4: hits heal within a week (spicy stretches by half)');
    assert.deepEqual(g.errors, []);
  }
  const g = load();
  g.ev("beginGame('Monkey','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();S.mode='sandbox'");
  assert.equal(g.ev('mkElig()'), false, 'F4: never in Sandbox');
});

test('F5: rented capacity never outgrows the route\'s market (#203)', () => {
  const g = load();
  g.ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=4;S.biz=[];S.offers=[];for(const c of ['jed','gdx'])ACT.buildPop({city:c})");
  g.ev("S.links.push({id:'f',a:'jed',b:'gdx',kind:'df',own:true,sys:'roadm',ch:[],km:9089,ready:0,day:0,cut:0,mo:1,trench:'own:f',pairs:1});compute();__reseed(5);ACT.listFiber({id:'f',w:120,p:1})");
  g.ev('for(let d=0;d<1500;d++){S.day++;brTick();if(d%7===0)spawnOffer();}for(const o of S.offers.filter(o=>o.link===\'f\'))ACT.accept({id:o.id})');
  // The market moves and grows (37-fiber-market.js): never more than the route wants at its hottest, today.
  const most = g.ev("Math.max(brMarket('jed','gdx'),Math.round(brMarket('jed','gdx')*0.5*CM_HMAX*Math.pow(cmGrowth(S.day),0.7)))");
  assert.ok(g.ev("brSold('jed','gdx')") <= most, `F5: no more than the route wants (${g.ev("brSold('jed','gdx')")} of ${most})`);
  assert.ok(g.ev("brSold('jed','gdx')") <= 3, 'a road to nowhere still sells only a little');
  assert.deepEqual(g.errors, []);
});

test('F6: an alien wave is priced against its fiber, and a full route earns a few times its lease (#203)', () => {
  const g = load();
  g.ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=6;S.biz=[];S.offers=[]");
  for (const [a, b] of [['lon', 'par'], ['lon', 'nyc'], ['fra', 'sin'], ['nyc', 'sjc'], ['jed', 'gdx']]) {
    const r = JSON.parse(g.ev(`(()=>{const l={id:'f6${a}${b}',a:'${a}',b:'${b}',kind:'df',own:true,sys:'cl',ch:[],km:Math.round(kmBetween('${a}','${b}')),ready:0,day:0,cut:0,mo:1,pairs:2};S.links.push(l);
      const F=dfLeaseMo(l.km)+ampCount(l.km)*AMP_MO,M=brMarket(l.a,l.b),rs=[];
      for(let i=0;i<M;i++){const r=wwRate(l,1);rs.push(r);S.biz.push({id:uid(),type:'wwave',link:l.id,slots:1,rate:r,city:l.a,city2:l.b,name:'n'+i,bw:1,mood:80,since:0,reqs:[]});}
      return JSON.stringify({F,rs});})()`));
    assert.ok(r.rs[0] <= 0.3 * r.F + 1, `F6: ${a}-${b} first wave ${r.rs[0]} vs fiber ${r.F}`);
    for (let i = 1; i < r.rs.length; i++) assert.ok(r.rs[i] <= r.rs[i - 1], `F6: ${a}-${b} never dearer than the one before`);
    const full = r.rs.reduce((x, y) => x + y, 0);
    assert.ok(full < 8 * r.F, `F6: ${a}-${b} full route ${(full / r.F).toFixed(1)}× its lease`);
  }
  assert.deepEqual(g.errors, []);
});

test('F7: extra crews cut a build on land to half its planned time at most (#203)', () => {
  const g = load();
  g.ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e11;S.lvl=4;for(const c of ['fra','mad'])if(!S.pops[c])ACT.buildPop({city:c})");
  const km = Math.round(g.ev("kmBetween('fra','mad')")), days = g.ev(`dfBuildDays(${km})`), d0 = g.ev('S.day');
  g.ev(`S.links.push({id:'f7',a:'fra',b:'mad',kind:'df',own:true,sys:'roadm',ch:[],km:${km},ready:S.day+${days},day:S.day,cut:0,mo:1,trench:'own:f7',pairs:1});ACT.crews({id:'f7',all:1});for(let i=0;i<50;i++)ACT.crews({id:'f7'})`);
  assert.ok(g.ev("S.links.find(l=>l.id==='f7').ready") - d0 >= days / 2, 'F7: never under half the planned build');
  assert.deepEqual(g.errors, []);
});

test('F8: a managed wave costs your own capacity, rides one optic, and is priced against its fiber', () => {
  const g = load();
  g.ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=6;S.biz=[];S.offers=[];for(const c of ['fra','ams'])if(!S.pops[c])ACT.buildPop({city:c})");
  g.ev("S.links.push({id:'f',a:'fra',b:'ams',kind:'df',own:true,sys:'cl',ch:['zr4','zr4'],km:400,ready:0,day:0,cut:0,mo:1,trench:'own:f',pairs:1});compute()");
  const r = "cmRoutes().get('ams|fra')";
  for (const [p, land, sea] of [['w400', 2.7, 3.8], ['w800', 4.6, 6.6], ['w1600', 7.8, 11]]) {
    assert.ok(Math.abs(g.ev(`cmList(${r},'${p}')/cmList(${r},'w100')`) - land) < 1e-9, `F8: ${p} on land`);
    assert.ok(Math.abs(g.ev(`(()=>{const x={...${r},sub:true};return cmList(x,'${p}')/cmList(x,'w100')})()`) - sea) < 1e-9, `F8: ${p} on subsea`);
  }
  for (let i = 1; i < 4; i++) assert.ok(g.ev(`cmList(${r},CM_W[${i}])/CM_G[CM_W[${i}]]<cmList(${r},CM_W[${i - 1}])/CM_G[CM_W[${i - 1}]]`), 'F8: cheaper per bit');
  assert.ok(Math.abs(g.ev(`cmList(${r},'spec')/(dfLeaseMo(400)+ampCount(400)*AMP_MO)`) - 0.3) < 1e-9, 'F8: spectrum lists at 30%');
  for (let d = 0; d < 720; d += 9) { const x = g.ev(`cmIdx(${r},'spec',0,0,${d})`); assert.ok(x >= 0.7 - 1e-9 && x <= 1.35 + 1e-9, `F8: heat moves a price by ${x}`); }
  assert.equal(g.ev("cmSpare(S.links[S.links.length-1],'w800',0)"), 0, 'F8: no 800G wave on 400G optics');
  g.ev("cmSell(S.links[S.links.length-1],'w400',1,100,0);compute()");
  assert.equal(g.ev("dfLit(S.links[S.links.length-1])-dfCap(S.links[S.links.length-1])"), 400, 'F8: it comes out of your own capacity');
  g.ev("S.links[S.links.length-1].ch=[]");
  assert.equal(g.ev("fiberOk(S.biz.find(b=>b.type==='mwave'))"), false, 'F8: unlit, its customer is down');
  assert.deepEqual(g.errors, []);
});

test('F9: a latency contract is late, capped, achievable, paid for its latency and credited when over it (#137)', () => {
  const T = J('BIZ_T.lowlat');
  assert.ok(T.lv >= 7, `F9: from customer level 7, not ${T.lv}`);
  assert.ok(T.l2 && T.lat && T.sla, 'F9: a circuit with a latency limit and an SLA');
  assert.ok(Math.min(...T.opts) >= 1600 && Math.max(...T.opts) <= T.max && T.max <= 3200, 'F9: 1.6T and up, never past 3.2T');
  assert.equal(ev("(()=>{const x={type:'lowlat',bw:BIZ_T.lowlat.max};return clGrow(x)||x.bw!==BIZ_T.lowlat.max;})()"), false, 'F9: never grows past its most');
  // Per Gbps on the same route, the bare contract beats any other big circuit with every extra it can ask for.
  const best = ev("Math.max(...['hyper','ai','aiwan'].map(t=>BIZ_T[t].km))*(1+REQS.diverse.bonus+REQS.metro.bonus+REQS.sharks.bonus+REQS.gen.bonus)");
  assert.ok(T.km > best, `F9: ${T.km} per km-unit against the best other big circuit's ${best}`);
  const g = load();
  g.ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=BIZ_T.lowlat.lv-1;S.biz=[];S.offers=[];for(const c of ['nyc','chi','lon','fra','tok','sin'])if(!S.pops[c])ACT.buildPop({city:c});compute()");
  const spawn = (n) => g.ev(`(()=>{const out=[];for(let i=0;i<${n};i++){S.offers=[];spawnOffer();out.push(...S.offers.filter(o=>o.type==='lowlat'));}S.offers=[];return JSON.stringify(out);})()`);
  assert.deepEqual(JSON.parse(spawn(400)), [], 'F9: none below its level');
  g.ev('S.lvl=BIZ_T.lowlat.lv');
  const os = JSON.parse(spawn(400));
  assert.ok(os.length > 0, 'F9: offered at its level');
  for (const o of os) assert.ok(g.ev(`Math.min(latFloor('${o.city}','${o.city2}'),bestLat('${o.city}','${o.city2}'))<=${o.latMax}`), `F9: ${o.city}–${o.city2} in ${o.latMax} ms can be built`);
  g.ev("S.biz.push({id:'x',type:'lowlat',name:'X',city:'nyc',city2:'chi',bw:1600,rate:100,reqs:['lat'],latMax:0.1,mood:100,since:S.day-30});compute()");
  const cash = g.ev('S.cash');
  assert.equal(g.ev("lcBreach(S.biz.find(b=>b.id==='x'),S.day)"), g.ev('LC_MOOD'), 'F9: over its limit, it loses patience');
  assert.equal(Math.round(cash - g.ev('S.cash')), g.ev('Math.round(1600*100/monLen(S.day))'), "F9: and a day's fee comes back as a credit");
  assert.deepEqual(g.errors, []);
});

// D1–D4: DDoS as networks see it (#242). tests/ddos.test.js plays each one in detail.
const ddFra = (ev) => ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=4;S.nextFail=1e9;S.nextEvent=1e9;ACT.launchBB({city:'fra'});S.pops.fra.bb.d=40;ACT.buyTransit({city:'fra',net:'cog',tier:1});S.pops.fra.rgen=RG.findIndex(r=>r.fsN===8);S.biz.push({id:'g',type:'game',name:'G',city:'fra',bw:10,rate:1,mood:80,since:0,reqs:[]},{id:'d',type:'dia',name:'D',city:'fra',bw:5,rate:1,mood:80,since:0,reqs:[]});compute()");
const ddHit = (ev, g) => ev(`S.ev.ddos={id:'x',city:'fra',tgt:'g',vec:'dns',gbps:${g},start:S.day,until:S.day+2,bh:false};compute()`);
test('F10: growth goes sideways, plus one paid way up (#61, #323)', () => {
  // A PNI bundles eight members per router at its POP, up to 32; every other LAG stays at eight.
  assert.equal(ev('LAG_MAX'), 8, 'F10: transit, exchange and fabric LAGs hold eight members');
  const lim = J("[1,2,3,4,5,16].map(r=>{const o=S.pops.fra;S.pops.fra={routers:r};const m=pniLagMax('fra');if(o)S.pops.fra=o;else delete S.pops.fra;return m;})");
  assert.deepEqual(lim, [8, 16, 24, 32, 32, 32], 'F10: a PNI grows by eight members per router, up to 32');
  assert.equal(ev("(()=>{const o=S.pops.fra;S.pops.fra={routers:16,site2:true};const m=pniLagMax('fra');if(o)S.pops.fra=o;else delete S.pops.fra;return m;})()"), 64, 'F10: a second site takes a second bundle');
  assert.ok(ev('RMAX===16&&SITE_MAX===4&&SITE_COST.every((v,i)=>!i||v>SITE_COST[i-1])&&SITE_MO.every((v,i)=>!i||v>SITE_MO[i-1])'), 'F10: four buildings of 16 routers at most, each dearer than the one before');
  // Giant AI circuits land at campuses spread over many metros, no city more than two.
  const per = J("MEGA.reduce((m,x)=>(m[x.c]=(m[x.c]||0)+1,m),{})");
  assert.ok(Object.keys(per).length >= 30, `F10: campuses in at least 30 metros (${Object.keys(per).length})`);
  fail('F10', Object.entries(per).filter(([, n]) => n > 2).map(([c]) => c), 'no metro holds more than two campuses');
  fail('F10', J("MEGA.filter(m=>!CITY[m.c]).map(m=>m.c)"), 'campuses sit in real cities');
});

test('F17: the AI boom only adds, and scenarios have none (#626)', () => {
  const g = load({ seed: 17 }), run = (day, scn) => JSON.parse(g.ev(`(()=>{let s=99;const R0=Math.random;Math.random=()=>(s=(s*16807)%2147483647)/2147483647;S.day=${day};S.scn=${scn};
    const out=[];for(let i=0;i<400;i++){S.offers=[];spawnOffer();out.push(...S.offers.map(o=>[o.type,o.bw]));}Math.random=R0;S.scn=null;S.offers=[];return JSON.stringify(out);})()`));
  g.ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.cash=1e10;S.lvl=4;for(const c of ['nyc','ash','chi','dal'])ACT.buildPop({city:c});compute()");
  const kinds = (os) => os.filter(([t]) => !g.ev(`!!AI_X['${t}']`)).length, y1 = kinds(run('10', 'null')), y5 = kinds(run('dayOf(5,0,10)', 'null'));
  assert.ok(y5 > y1 * 0.85, `F17: ordinary offers keep their share: ${y1} of 400 in year 1, ${y5} in year 5`);
  assert.equal(g.ev('S.day=dayOf(5,0,10);S.scn={id:SCN[0].id,rules:{}};const _b=aiBoom()+"|"+megaOn().length;S.scn=null;_b'), `1|${g.ev('MEGA.filter(m=>!m.on).length')}`, 'F17: no boom in a scenario');
  assert.equal(g.ev("S.charter='hyper';const _h=aiBoom();S.charter='global';_h"), 1, 'F17: no boom for a Hyperscaler');
  assert.ok(g.ev('aiBoom()') > 1 && g.ev('aiBoom()') <= 3, 'F17: three times year 1 at most');
  assert.deepEqual(g.errors, []);
});

test('F11: in Real economics peering beats transit alone in the long run, outages and all, and without the challenge nothing of it applies (#564)', () => {
  // Two years of Berlin as On-call plays it, ports that grow with it and a POP built to last (generator, second router,
  // second carrier): transit alone, or both exchanges with everyone who will peer.
  const play = (peer, mods, seed) => {
    const g = load({ seed });
    g.ev(`beginGame('Ref','ber',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;
      ACT.launchBB({city:'ber'});for(const net of ['cog','drz'])ACT.buyTransit({city:'ber',net,tier:1});ACT.addGen({city:'ber'});ACT.addRouter({city:'ber'});
      const X=${peer}?ixIdsIn('ber'):[];for(const x of X){ACT.buyIx({city:x,tier:1,signed:true});ACT.rs({city:x});}
      for(let i=0;i<730;i++){S.offers=[];if(i%15===0)for(const x of X)for(const n of NETS)if(n.type==='cdn'&&onIx(n,'ber')&&!S.peers[n.id+'@'+x])ACT.peer({city:x,net:n.id});
        dayTick();for(const t of S.transit)if(R.useT[t.id]>lagCap(PORT[t.tier].g,t.n)*0.8)ACT.lagT({id:t.id,d:1});if(R.nodeLoad.ber>R.nodeCap.ber*0.8)ACT.addRouter({city:'ber'});}`);
    assert.deepEqual(g.errors, []);
    return JSON.parse(g.ev('JSON.stringify({users:S.pops.ber.bb.d,net:R.revMo-R.costMo,rep:S.pops.ber.bb.rep,inc:S.stats.incidents,eco:repCap("ber")*repSour()*txMul()*arpuOf("ber")*(1-accessCut("ber"))})'));
  };
  for (const seed of [11, 4242]) {
    const t = play(false, ['economics'], seed), p = play(true, ['economics'], seed);
    assert.ok(t.inc + p.inc > 0, 'F11: with outages on');
    assert.ok(p.users > t.users * 1.1, `F11: ${Math.round(p.users)}G of users with peering, ${Math.round(t.users)}G on transit alone; the reputation ceiling (38-reputation.js) must tell them apart`);
    assert.ok(p.net > t.net * 1.1, `F11: peering earns ${Math.round(p.net)} a month, transit alone ${Math.round(t.net)}`);
  }
  const c = play(false, [], 11);
  assert.equal(c.rep, undefined, 'F11: a classic game keeps no reputation');
  assert.equal(c.eco, 1, 'F11: nor any other price or ceiling of the challenge');
});

test('F12: a simple build makes money within three months in Real economics too, with the Live in Prod challenges on', () => {
  const bad = [];
  for (const city of ['fra', 'sin', 'jnb', 'lag', 'dxb']) {
    const g = load();
    g.ev(`beginGame('Ref','${city}',{mode:'normal',preset:'oncall',rules:{mods:[...new Set([...DIFF.realistic.m,'economics'])]}});if(UI.pendGame)ACT.pitchSkip()`);
    assert.equal(g.ev('realEco()&&!!S.rv'), true, 'F12: the challenges are on');
    g.ev(`(()=>{const c='${city}',n=NETS.filter(n=>sellsAt(n,c)).sort((a,b)=>transitPerG(a,c)-transitPerG(b,c))[0];
      ACT.launchBB({city:c});ACT.buyTransit({city:c,net:n.id,tier:1});if(ixName(c)){ACT.buyIx({city:c,tier:1,signed:true});ACT.rs({city:c});}})()`);
    let month = 0;
    for (let m = 1; m <= 3 && !month; m++) { g.ev('for(let i=0;i<30;i++)dayTick()'); if (g.ev('R.revMo-R.costMo') > 0) month = m; }
    if (!month || g.ev('S.lost')) bad.push(`${city}: still losing money after 3 months (${Math.round(g.ev('R.revMo-R.costMo'))}/mo)`);
    assert.deepEqual(g.errors, []);
  }
  fail('F12', bad, 'Real economics costs too much there (TX_MUL, ecoEase(), ACCESS_CUT in 10-economy.js)');
});

test('F13: in Real economics a business customer never leaves over how its city reaches content, only over bandwidth it does not get', () => {
  const g = load();
  g.ev("UI.mods=['economics'];ACT.pickStart({city:'per'});ACT.start({});S.rules.chaos='none';S.cash=1e9;ACT.launchBB({city:'per'});ACT.buyTransit({city:'per',net:'cog',tier:1});compute()");
  assert.ok(g.ev("R.citySrv.per/R.cityDem.per>0.99&&sfOf(R,'per')<0.98"), 'F13: homes feel the way to content');
  assert.ok(g.ev("sfBiz(R,'per')>0.99"), 'F13: businesses get what they pay for');
  g.ev("S.pops.per.bb.d=400;compute()");
  assert.ok(g.ev("sfBiz(R,'per')<0.9"), 'F13: a full port is still a breach');
  assert.deepEqual(g.errors, []);
});

test('F14: in Real economics a backbone to a hub pays on a short route, more than in the classic game (#499)', () => {
  // Berlin's 200G through its own ports, or over a leased 400G wave to Frankfurt's.
  const gain = (mods) => {
    const g = load();
    g.ev(`beginGame('Ref','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e9;S.lvl=8;
      window.set=haul=>{S.links=[];S.transit=[];S.ixp={};S.rs={};for(const c of ['fra','ber']){S.pops[c]={day:0,bb:{d:200,rep:0.9},boost:0,down:0,routers:3,gen:false,rgen:2};
        if(c==='fra'||!haul){S.ixp[c]=2;S.rs[c]=true;S.transit.push({id:c,net:'cog',city:c,tier:2,n:1,down:0});}}
        if(haul){UI.pending={a:'fra',b:'ber'};ACT.buildLink({tier:2});}compute();return R.revMo-R.costMo;}`);
    const a = g.ev('set(false)'), b = g.ev('set(true)');
    assert.equal(g.ev('S.links.length'), 1);
    assert.deepEqual(g.errors, []);
    return b - a;
  };
  const eco = gain(['economics']), classic = gain([]);
  assert.ok(eco > 1000 && eco > classic * 1.5, `F14: hauling earns ${Math.round(eco)} a month, ${Math.round(classic)} in the classic game (ECO_WAVE, TX_MUL)`);
});

test('F15: levels 14 to 16 ask for quality, not size, with limits a leased network can meet', () => {
  const { ev, errors } = load();
  assert.equal(ev('LV_REQ.slice(14).every(q=>q.pk===LV_REQ[13].pk&&q.pops===LV_REQ[13].pops&&q.ql)&&LV_REQ[13].ql==="metro"'), true, 'F15: no more traffic or POPs than level 13');
  assert.equal(ev('LV_REQ[12].pk===LV_REQ[13].pk&&LV_REQ[12].pk===QL_G0'), true, 'F15: the marks of level 13');
  assert.equal(ev('LEVELS.slice(13).every(L=>!L.era||L.era===1)'), true, 'F15: no new traffic era');
  // Leased waves alone are enough: over land they are within the limit, and two 400G hold the room on every ocean cable.
  assert.ok(ev("linkLat({kind:'wave',km:5000,sub:false,a:'fra',b:'mad'})/(5000*1.1/200)<QL_LAT"), 'F15: leased land waves are fast enough');
  assert.ok(ev("CABLE_PAIRS.every(c=>!subWaveWhy(2,c.km,true))&&LT[2].g*2>=QL_G"), 'F15: at most two waves on an ocean cable');
  // Wherever your best POPs are, the target is one you can build: no path through mainland China or a retired city (Seoul,
  // Taipei and Hanoi once had one), every hop of it leased, or your own glass under Autarky.
  const worst = (mods) => ev(`beginGame('Ref','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();latFloor('fra','fra');(()=>{
    const aut=modeOn('autarky'),n=CITIES.length,G=qlLand(),adj=CITIES.map(()=>[]),open=CITIES.map(c=>!qlShut(c)),big=new Set(['icn','tpe','han','bkk']);
    for(const r of QL_REG)CITIES.filter((c,i)=>open[i]&&c.reg===r).sort((a,b)=>b.P-a.P).slice(0,4).forEach(c=>big.add(c.id));
    for(let u=0;u<n;u++)for(let e=G.off[u];e<G.off[u+1];e++)if(open[u]&&open[G.nb[e]])adj[u].push([G.nb[e],G.km[e]*(aut?1.1:1.3)/200+0.05]);
    for(const c of CABLE_PAIRS){const a=CIDX[c.a],b=CIDX[c.b];if(!open[a]||!open[b]||noTalk(c.a,c.b))continue;const w=c.km*(aut?1.1:CAB[c.cid].lat||1)/200+0.05;adj[a].push([b,w]);adj[b].push([a,w]);}
    let q=0;for(const a of big){const D=new Array(n).fill(Infinity),done=new Set();D[CIDX[a]]=0;
      for(;;){let u=-1;for(let i=0;i<n;i++)if(!done.has(i)&&D[i]<Infinity&&(u<0||D[i]<D[u]))u=i;if(u<0)break;done.add(u);for(const [v,w] of adj[u])D[v]=Math.min(D[v],D[u]+w);}
      for(const b of big)if(CITY[a].reg!==CITY[b].reg&&isFinite(qlFloor(a,b)))q=Math.max(q,D[CIDX[b]]/qlFloor(a,b)/qlLat());}
    return q;})()`);
  for (const mods of [[], ['geopolitics'], ['autarky']]) assert.ok(worst(mods) <= 1, `F15: a level 15 target nobody can build (${mods})`);
  assert.deepEqual(errors, []);
});

test('F16: levels 17 to 32 ask one test each, every target is one the map can meet, and none is met on arrival', () => {
  const { ev, errors } = load();
  assert.equal(ev('LV_REQ.slice(16).map(q=>q.ql).join()'), ev('QX_KINDS.join()'), 'F16: one test a level, in order');
  assert.equal(ev('LEVELS.length===LV_REQ.length&&LEVELS.slice(16).every(L=>L.n&&L.q&&L.req&&L.unlock)'), true);
  for (const mods of [[], ['geopolitics'], ['autarky']]) {
    ev(`beginGame('Ref','fra',{mode:'normal',preset:'oncall',rules:{mods:${JSON.stringify(mods)}}});if(UI.pendGame)ACT.pitchSkip();closeModal()`);
    assert.ok(ev('new Set(qxOpen().filter(c=>CITY_LL[c.id]).map(c=>qxZone(c.id))).size') >= ev('QX_TZ'), `F16: every time zone has a city you may open a POP in (${mods})`);
    assert.equal(ev('qxBig().length'), ev('QX_BIG'), `F16: the biggest cities (${mods})`);
  }
  // compute() sends 85% of a cache network's traffic toward its caches; the rest is live and personal.
  assert.ok(ev('QX_CACHE') < 0.85, 'F16: caches can serve the share asked for');
  // Right-sized routers: each POP of the big fixture on the model and count that draws least for its load, at 80%.
  ev(`S=migrate(JSON.parse(${lit(fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8'))}));UI.started=true;closeModal();compute()`);
  const ideal = ev(`(()=>{let kw=0;for(const c in S.pops){const L=R.nodeLoad[c]||0,p=S.pops[c],f=R.nodeCap[c]/(RG[p.rgen||0].cap*(p.routers||1));let b=Infinity;
    for(const m of RG){if(m.lvl>13)continue;const n=Math.max(1,Math.ceil(L/(m.cap*f*0.8))),u=L/(m.cap*f*n);b=Math.min(b,qxKw(m)*n*(QX_IDLE_P+(1-QX_IDLE_P)*u));}kw+=b;}return kw*1000/R.served;})()`);
  assert.ok(ideal < ev('QX_W') * 0.75, `F16: right-sized routers draw ${ideal.toFixed(2)} W per Gbps`);
  // A network grown for size passes none of them as it arrives (quality-climb.slow.test.js climbs them all).
  ev("S.rules.chaos='none';qxMorning(S.day)");
  for (let i = 16; i < 32; i++) assert.equal(ev(`S.lvl=${i};qxMorning(S.day);qlOk(${i})`), false, `F16: level ${i + 1} met on arrival`);
  assert.deepEqual(errors, []);
});

test('D1: attack sizes come from the world, never from your network', () => {
  const g = load();
  ddFra(g.ev);
  g.ev('S.day=400');
  const draw = () => g.ev("__reseed(8);JSON.stringify(Array.from({length:500},()=>ddosSize({tgt:'d'})))");
  const a = draw();
  g.ev('S.pops.fra.bb.d*=10;compute()');
  assert.equal(draw(), a, 'D1: ten times the subscribers, the same attacks');
  assert.ok(Math.max(...JSON.parse(a)) <= g.ev('DD_REC'), 'D1: never past the record');
  g.ev('S.day=10');
  assert.ok(Math.max(...JSON.parse(g.ev("__reseed(8);JSON.stringify(Array.from({length:500},()=>ddosSize({tgt:'d'})))"))) <= 2 * g.ev('ddMaxPort()'), 'D1: early floods stay within twice your biggest port');
  assert.deepEqual(g.errors, []);
});
test('D2: a full port slows everyone on it', () => {
  const g = load();
  ddFra(g.ev);
  ddHit(g.ev, 200);
  assert.equal(g.ev('R.ddos[0].full'), 1, 'D2: the port is full');
  assert.ok(g.ev("bizSf(S.biz.find(b=>b.id==='d'),linkIds())") < 0.9, 'D2: the bystander loses traffic');
  assert.deepEqual(g.errors, []);
});
test('D3: only upstream tools and scrubbing keep a flood off your ports; Flowspec works behind them, within its budget', () => {
  const g = load();
  ddFra(g.ev);
  ddHit(g.ev, 200);
  assert.ok(g.ev('R.ddos[0].fs') > 0 && g.ev('R.ddos[0].full') === 1, 'D3: Flowspec drops what got in, the port stays full');
  assert.deepEqual(JSON.parse(g.ev('JSON.stringify(R.fsUse.fra)')), { used: 1, cap: 8 }, 'D3: one rule of the router\'s own eight');
  g.ev("S.transit[0].clean=true;compute()");
  assert.equal(g.ev('R.ddos[0].full'), 0, 'D3: a clean pipe scrubs upstream');
  g.ev("S.transit[0].clean=false;S.scrubs=[{city:'fra',tier:1}];S.scrubMode='always';compute()");
  assert.equal(g.ev('R.ddos[0].full'), 0, 'D3: an engaged center pulls it off the ports');
  assert.deepEqual(g.errors, []);
});
test('D4: RTBH costs only the target', () => {
  const g = load();
  ddFra(g.ev);
  ddHit(g.ev, 200);
  g.ev("ACT.rtbh({id:'x'})");
  assert.equal(g.ev("bizSf(S.biz.find(b=>b.id==='g'),linkIds())"), 0, 'D4: the target is dark');
  assert.ok(g.ev("bizSf(S.biz.find(b=>b.id==='d'),linkIds())") >= 0.97, 'D4: everyone else is saved');
  g.ev('S.ev.ddos.until=S.day;dayTick()');
  assert.equal(g.ev('S.stats.ddosSac'), 1, 'D4: sacrificed, not held');
  assert.equal(g.ev('S.stats.ddosOk||0'), 0);
  assert.deepEqual(g.errors, []);
});

// ---------- Orbit ----------

// A Tier 1 one step from the win (as in tests/pie-2.test.js).
const pieT1 = (g) => {
  g.ev("S.cash=1e11;S.lvl=6;for(const x of GOALS)S.done[x.id]=0;delete S.done.t1;ACT.launchBB({city:'fra'});S.pops.fra.bb.d=500;S.transit=[];S.ixp={};S.peers={};S.pni=[];S.grace=null;S.nextFail=1e9;S.nextEvent=1e9");
  g.ev("for(const n of t1Need())S.pni.push({id:'p'+n.id,net:n.id,city:'fra',tier:2});compute();for(const n of NETS)if(!R.reachable[n.id]){if(!S.pops[n.pops[0]])S.pops[n.pops[0]]={day:0,bb:null,boost:0,down:0,routers:1,gen:false};S.pni.push({id:'i'+n.id,net:n.id,city:n.pops[0],tier:0});}compute()");
};
test('O1: the rocket company unlocks on a Tier 1 win of its version, in sandbox, or at customer level 28', () => {
  const g = load();
  g.ev("beginGame('Pie','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip()");
  assert.equal(g.ev('S.pieV'), 1, 'O1: newGame() sets pieV');
  pieT1(g);
  assert.equal(g.ev('pieOn()'), false, 'O1: locked before the win');
  g.ev('checkGoals()');
  assert.equal(g.ev('pieOn()&&pieCanBuild()'), true, 'O1: open on the win');
  g.ev("const o=JSON.parse(JSON.stringify(S));delete o.pieV;delete o.pie;S=migrate(o);compute();checkGoals()");
  assert.equal(g.ev('pieOn()'), false, 'O1: an old won save stays locked');
  g.ev("const o=JSON.parse(JSON.stringify(S));o.pieV=1;o.pie={};o.scn={id:'redsea'};S=migrate(o)");
  assert.equal(g.ev('pieOn()'), false, 'O1: never in a scenario');
  const sb = load();
  sb.ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip()");
  assert.equal(sb.ev('S.day===0&&pieOn()&&pieCanBuild()'), true, 'O1: sandbox from day 0');
  const won = load();
  won.ev("beginGame('Pie','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip()");
  pieT1(won);
  won.ev("checkGoals();ACT.buildPop({city:'sin'});S.transit.push({id:'tt',city:'fra',net:'cog',tier:1,n:1,down:0});compute()");
  assert.equal(won.ev('pieCanBuild()'), false, 'O1: no longer Tier 1, nothing new');
  won.ev('S.lvl=28;S.ql=S.ql||qlNew();qxMorning(S.day)');
  assert.equal(won.ev('pieCanBuild()'), true, 'O1: from level 28 on, Tier 1 or not');
  // An old save, never Tier 1, gets the company at level 28 and not before.
  const old = load();
  old.ev("beginGame('Pie','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();const o=JSON.parse(JSON.stringify(S));delete o.pieV;delete o.pie;o.lvl=27;S=migrate(o);compute();qxMorning(S.day)");
  assert.equal(old.ev('!!S.pie||pieCanBuild()'), false, 'O1: an old save at 27 stays locked');
  old.ev('S.lvl=28;qxMorning(S.day)');
  assert.equal(old.ev('S.pieV===1&&!!S.pie&&pieOn()&&pieCanBuild()&&!isTier1()'), true, 'O1: an old save at 28');
  assert.deepEqual([...g.errors, ...sb.errors, ...won.errors, ...old.errors], []);
});

// A sandbox with London and New York (a transatlantic wave), Frankfurt, transit, a full dish at each, and a full Shortcrust.
const orbit = (las = true, n = 'CRUSTS.short.full') => { const g = load();
  g.ev("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip();S.nextFail=1e9;S.nextEvent=1e9;for(const c of ['lon','nyc','fra'])if(!S.pops[c])ACT.buildPop({city:c});S.links=[]");
  g.ev("S.links.push({id:'ln',a:'lon',b:'nyc',kind:'wave',tier:3,km:5818,sub:true,cable:'grace',cut:0,mo:1},{id:'lf',a:'lon',b:'fra',kind:'wave',tier:3,km:640,sub:false,cut:0,mo:1});for(const c of ['lon','nyc','fra'])ACT.buyTransit({city:c,net:'cog',tier:1})");
  g.ev(`ACT.pieFound();for(const c of ['lon','nyc','fra']){ACT.pieDish({city:c});S.pie.lic[CITY[c].cc]={state:'ok',until:1e6};}for(const x of S.pie.dishes)x.ant=PIE_ANT_MAX;S.pie.crusts.short.cohorts=[{n:${n},day:S.day,las:${las}}];compute()`);
  g.c = (id, a, b, t = 'hft', bw = 5) => g.ev(`S.biz.push({id:'${id}',type:'${t}',city:'${a}',city2:${b ? `'${b}'` : 'null'},bw:${bw},rate:1,reqs:[],latMax:null,route:'${b ? 'fast' : 'normal'}',name:'${id}',mood:100,since:0,sites:null});compute()`);
  g.sky = (id) => g.ev(`Object.keys(R.ef).some(k=>k.startsWith('pie:')&&R.ef[k].eg['l2:${id}']>0)`);
  return g; };

test('O2: a crust carries nothing under 40% and a growing share up to 60%; orbit never carries more than the dishes', () => {
  const g = orbit(true, 'Math.floor(CRUSTS.short.full*0.39)');
  g.c('h', 'lon', 'nyc'); g.c('p', 'pcn', null, 'pizza', 50);
  assert.equal(g.sky('h'), false, 'O2: a crust under 40% carried a circuit');
  assert.equal(g.ev('R.pie.sf.p'), 0, 'O2: a crust under 40% served a terminal');
  // from 40% to 60% the share it carries grows from nothing to all of its pies' capacity: a slope, not a cliff
  const cap = (p) => g.ev(`S.pie.crusts.short.cohorts=[{n:Math.round(CRUSTS.short.full*${p}),day:S.day,las:true}];compute();(R.pie.crust.find(c=>c.id==='short')||{cap:0}).cap`);
  const caps = [0.4, 0.45, 0.5, 0.55, 0.6, 0.8].map(cap), G = g.ev('CRUSTS.short.g');
  assert.ok(caps[0] < G * 0.01, `O2: at 40% it carries ${caps[0]} G`);
  for (let i = 1; i < caps.length; i++) assert.ok(caps[i] > caps[i - 1], `O2: more pies, more traffic (${caps.join(', ')})`);
  assert.ok(Math.abs(caps[4] - G * 0.6) < G * 0.01 && Math.abs(caps[5] - G * 0.8) < G * 0.01, 'O2: baked from 60%, all of its coverage carries');
  g.ev("S.pie.crusts.short.cohorts=[{n:CRUSTS.short.full,day:S.day,las:true}];for(let i=0;i<20;i++)S.biz.push({id:'b'+i,type:'boat',city:'pcn',city2:null,bw:800,rate:1,reqs:[],route:'normal',name:'b'+i,mood:100,since:0,sites:null});compute()");
  for (const d of JSON.parse(g.ev('JSON.stringify(pieDishes())'))) assert.ok(g.ev(`R.pie.used.${d.city}`) <= d.g + 1e-6, `O2: the ${d.city} dish carries ${g.ev(`R.pie.used.${d.city}`)} G on ${d.g} G of antennas`);
  assert.deepEqual(g.errors, []);
});

test('O3: a cut-off pie dish carries only its own POP\'s traffic (backhaul) and local terminals, never transit between other cities', () => {
  const g = orbit();
  g.ev("ACT.buildPop({city:'syd'});ACT.pieDish({city:'syd'});S.pie.lic.AU={state:'ok',until:1e6};S.pops.syd.bb={d:5};S.pops.lon.bb={d:20};S.pops.nyc.bb={d:20};compute()");
  assert.ok(g.ev("R.pie.isl.includes('syd')"), 'O3: the island dish is flagged');
  g.c('h', 'lon', 'nyc'); g.c('s', 'lon', 'syd'); g.c('b', 'nyc', 'lon', 'l2vpn', 10); g.c('p', 'cbr', null, 'pizza', 5);
  const syd = g.ev("JSON.stringify(Object.keys(R.ef).filter(k=>k.includes('syd')))");
  assert.deepEqual(JSON.parse(syd), ['pie:bh:syd'], 'O3: the only edge at the island dish is its own backhaul');
  const ef = JSON.parse(g.ev("JSON.stringify(R.ef['pie:bh:syd'])"));
  assert.ok(ef.eg['l2:s'] > 0, "O3: Sydney's own circuit rides its backhaul");
  assert.ok(!ef.eg['l2:h'] && !ef.eg['l2:b'], 'O3: a circuit between two other cities crossed the island dish');
  // IP flows are counted by the POP they come from (and circuits by their far end): only Sydney's own
  assert.deepEqual(Object.keys(ef.dst).filter((c) => c !== 'syd' && !(c === 'lon' && ef.eg['l2:s'] > 0)), [], 'O3: another POP\'s traffic crossed the backhaul');
  assert.ok(ef.dst.syd > 0, "O3: Sydney's eyeballs and its terminal ride the backhaul");
  assert.ok(g.ev("Object.keys(R.ef).filter(k=>k.startsWith('pie:')&&k!=='pie:bh:syd').every(k=>Object.keys(R.ef[k].eg).every(e=>e.startsWith('l2:')))"), 'O3: IP traffic of a POP on the backbone crossed orbit');
  assert.deepEqual(g.errors, []);
});

test('O4: vacuum latency, and orbit never beats fiber under 3,000 km or carries bulk', () => {
  const g = orbit();
  g.c('h', 'lon', 'nyc');
  const km = g.ev("pieKm('lon','nyc')");
  assert.equal(g.sky('h'), true, 'O4: a long latency circuit takes the lasers');
  assert.ok(Math.abs(g.ev('R.l2lat.h') - g.ev(`pieSkyMs(${km},CRUSTS.short.alt)`)) < 1.5, 'O4: priced at c in vacuum along the great circle');
  assert.ok(Math.abs(g.ev('PIE_C') / 200 - 1.47) < 0.05, 'O4: vacuum (km/ms) is ~1.47x the glass the links are priced at (200 km/ms)');
  g.c('n', 'lon', 'fra');
  assert.equal(g.sky('n'), false, 'O4: orbit carried a route under 3,000 km');
  g.c('b', 'lon', 'nyc', 'l2vpn', 10);
  assert.equal(g.sky('b'), false, 'O4: orbit carried a circuit that does not need the latency');
  assert.equal(g.ev("Object.keys(R.ef).filter(k=>k.startsWith('pie:')).every(k=>Object.keys(R.ef[k].eg).every(e=>e.startsWith('l2:')))"), true, 'O4: IP traffic crossed orbit');
  g.ev("S.pie.crusts.short.cohorts=[{n:CRUSTS.short.full,day:S.day,las:false}];compute()");
  assert.equal(g.sky('h'), false, 'O4: no lasers, no space path');
  assert.deepEqual(g.errors, []);
});

test('O5: launches fail only with chaos on, never in the first 90 days after the unlock', () => {
  const fly = (setup, after) => {
    const g = load();
    g.ev(setup);
    if (!g.ev('gatesOpen()')) { pieT1(g); g.ev('checkGoals()'); }
    g.ev("ACT.buildPop({city:'sin'});ACT.pieFound();ACT.pieFactory();ACT.piePad({city:'sin'});S.pie.stock=100");
    g.ev(`S.day=S.pie.born+${after};S.pie.pads[0].next=0;Math.random=()=>0;ACT.pieLaunch({rk:'falcon',cr:'short'});S.pie.q[0].day=S.day;pieDay(S.day)`);
    assert.deepEqual(g.errors, []);
    return g.ev("pieLive('short')");
  };
  const oncall = "beginGame('Pie','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip()";
  assert.equal(fly(oncall, 89), 20, 'O5: quiet for 90 days');
  assert.equal(fly(oncall, 90), 0, 'O5: then chaos can take a launch');
  assert.equal(fly("ACT.modeSet({m:'sandbox'});ACT.start({});if(UI.pendGame)ACT.pitchSkip()", 400), 20, 'O5: chaos none, nothing fails');
  // orbit incidents and spats: the same gate
  const g = load();
  g.ev("beginGame('Pie','fra',{mode:'normal',preset:'oncall',rules:{gates:'open'}});if(UI.pendGame)ACT.pitchSkip();S.cash=1e12;ACT.pieFound()");
  assert.ok(g.ev('!!S.pie.co'), 'a company to annoy');
  assert.ok(g.ev("['pieIncDay','pieSpatDayAll'].every(f=>window[f].toString().includes('pieChaos()'))&&pieChaos.toString().includes('chaosMul()')&&pieChaos.toString().includes('PIE_QUIET')"), 'O5: incidents and spats read pieChaos()');
  assert.equal(g.ev('S.day=S.pie.born+89;pieChaos()'), false, 'O5: quiet for 90 days');
  assert.equal(g.ev('S.day=S.pie.born+90;pieChaos()'), true, 'O5: then they may come');
  assert.equal(g.ev("S.rules.chaos='none';pieChaos()"), false, 'O5: never without chaos');
  assert.deepEqual(g.errors, []);
});

test('O7: a fresh Tier 1 cannot afford a full Shortcrust in its first year', () => {
  // Reference: the big-network benchmark save, a won network far larger than a fresh Tier 1. A year of its profit at
  // today's revenue (costs ignored, so generously) plus the largest loan any bank offers (12x monthly revenue), and the
  // most the Ex-Im Pie Bank lends a rocket company on top.
  const g = load();
  const save = fs.readFileSync(path.join(__dirname, 'fixtures', 'big-network.json'), 'utf8');
  g.ev(`S=migrate(JSON.parse(${lit(save)}));compute()`);
  const rev = g.ev('R.revMo'), loan = g.ev('Math.max(...Object.values(BANKS).map(b=>b.amt[1]))') * rev + g.ev('pieEximCap()'), cash = Math.max(0, g.ev('S.cash'));
  const year = 12 * rev + loan + Math.min(cash, 12 * rev);
  const full = g.ev("pieFullCost('short')");
  assert.ok(full > 5e9, `O7: a full Shortcrust costs ${Math.round(full / 1e6)}M`);
  assert.ok(year < full, `O7: ${Math.round(year / 1e6)}M in a year buys a full Shortcrust (${Math.round(full / 1e6)}M); make orbit dearer`);
  assert.deepEqual(g.errors, []);
});

// O7's other half (a full lasered Shortcrust pays back in 5 to 10 years, never sooner) is played through the game loop
// in tests/pie-balance.slow.test.js, so it counts launches, aging, incidents, churn and every running cost.

test('no page errors while checking the rules', () => {
  assert.deepEqual(errors, []);
});
