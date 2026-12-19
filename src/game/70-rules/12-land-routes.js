/* Land routes (#527). Fiber between two cities on one landmass follows the land, not the straight line, and across
   borders only along corridors carriers really built: Mumbai to Singapore goes by sea or hop by hop. Each route's
   length was worked out ahead of time on a grid over the game's own coastline (scripts/lib/land-grid.js, written into LAND_KM by scripts/land-routes.js); the game only reads it,
   so nothing of it runs at load or in play.
   - landKm(a,b): the land route's km, never less than the straight line (kmBetween()).
   - overland(): one landmass (landmass()) and land really joins them (landOk()): a route exists; across borders at
     most LAND_DETOUR times the straight line or LAND_SLACK km longer (more means the sea is in the way: build it hop
     by hop; inside one country any route the table holds, up to twice the straight line), and two
     countries outside Europe or North and Central America lie on one real terrestrial corridor (LAND_CORR).
   - stitched(a,b): a long route across borders outside Europe and North America, or any route between continents, is
     put together from several carriers' pieces, so nobody sells it for less than the subsea route (stitchX()).
   A link keeps the km it was built with (l.km): only new quotes and new builds follow the land route. */
const LAND_DETOUR=1.5,LAND_SLACK=300,STITCH_KM=1500,STITCH_FREE=['EU','AM'],STITCH_DF=WAVE_SUBX,LAND_NOTE=1.15;
let LANDM=null;
// A pair's entry in LAND_KM, by city index: its km, 0 where land does not join them, undefined where it runs straight.
function landRaw(i,j){if(!LANDM){LANDM=new Map();for(const id in LAND_KM){const u=CIDX[id];if(u===undefined)continue;
    for(const e of LAND_KM[id].split(',')){const v=CIDX[e.slice(0,-3)];if(v!==undefined)LANDM.set(Math.min(u,v)*4096+Math.max(u,v),parseInt(e.slice(-3),36));}}}
  return LANDM.get(i<j?i*4096+j:j*4096+i);}
/* Where land routes really run across borders. Inside Europe, and between the United States, Canada and Mexico
   (LAND_OPEN), dense networks reach everywhere. Elsewhere a carrier sells a cross-border land route only along a
   corridor someone built, so both countries must lie on one of these, named for the systems they stand for. Between corridors you build
   it hop by hop: India to Myanmar and Myanmar to Thailand are real, India to Thailand as one circuit is not. 'EU' stands
   for every country of the Europe region. */
const LAND_OPEN=['CA','MX','US'],landOpen=C=>C.reg==='EU'||LAND_OPEN.includes(C.cc);
const LAND_CORR={
  andes:'AR BO BR CL CO EC GY PE PY SR UY VE', // Silica, Internexa: South America is joined up, but not across the Darién
  cab:'AO CD CF CG CM GA GQ TD', // the Central African Backbone; Kinshasa–Brazzaville is 20 km across the river
  capecairo:'AO BI BW CD EG ET DJ KE LS MW MZ NA RW SD SS SZ TZ UG ZA ZM ZW', // one carrier's land link from the Cape to Cairo, and Angola–Namibia
  centralasia:'AF CN IR KG KZ RU TJ TM TR UZ', // Kazakh and Russian transit to China; Trans-Asia-Europe runs Turkmenistan–Iran–Turkey
  ecowas:'BF BJ CI CM GH GM GN GW LR ML MR NE NG SL SN TG', // the West African backbone, not joined to the south
  eurasia:'EU BY CN HK KZ MN RU', // Transit Europe-Asia and its kin, through Russia to China
  gulf:'AE BH IQ JO KW OM QA SA YE', // the Gulf states' own crossings, and Yemen's to Saudi Arabia and Oman
  hispaniola:'DO HT', // one island, one border
  horn:'DJ ER ET SD SO', // the Horn of Africa: Eritrea to Sudan and Ethiopia, Djibouti and Somaliland to Ethiopia
  indochina:'CN HK KH LA MM MO MY SG TH VN', // mainland Southeast Asia and south China
  khyber:'AF PK', // through the Khyber Pass and Chaman
  levant:'IL IQ JO LB SY', // the Levant's crossings (Israel's closed borders stay closed in Geopolitics games: GEO_IL_NO, GEO_FROZEN)
  maghreb:'DZ EG LY MA TN', // the North African coast road
  persia:'EU AM AZ GE IQ IR KW TR', // Europe-Persia Express Gateway, the Turkey-Iraq transit
  redca:'BZ CR GT HN MX NI PA SV', // Central America's backbone, along the power lines from Mexico to Panama
  silkroad:'CN PK', // over the Khunjerab pass
  southasia:'BD BT IN MM NP', // India's links to its neighbours, Myanmar included
  taftan:'IR PK', // Pakistan's fiber to Iran over the border at Taftan
  tumen:'KP RU', // the Russian line over the Friendship Bridge, North Korea's other way out
  wagah:'IN PK', // over the border at Wagah–Attari (closed in Geopolitics games: GEO_FROZEN)
};
const LANDC={};for(const k in LAND_CORR)for(const c of LAND_CORR[k].split(' '))(LANDC[c]=LANDC[c]||[]).push(k);
// Two cities of two countries share a corridor ('EU' meets every country of the Europe region).
const landCorr=(A,B)=>{const a=(LANDC[A.cc]||[]).concat(A.reg==='EU'?LANDC.EU||[]:[]),b=(LANDC[B.cc]||[]).concat(B.reg==='EU'?LANDC.EU||[]:[]);return a.some(k=>b.includes(k));};
// A cross-border route that needs a corridor: two countries, not both in one open region.
const landNeedsCorr=(A,B)=>A.cc!==B.cc&&!(landOpen(A)&&landOpen(B)&&(A.reg==='EU')===(B.reg==='EU'));
// Two countries on two continents.
const xCont=(A,B)=>A.reg!==B.reg&&A.cc!==B.cc;
// Land joins two cities of one landmass: there is a route, not much longer than the straight line, and across borders
// a corridor.
function landOk(A,B){const k=landRaw(CIDX[A.id],CIDX[B.id]);if(k===0)return false;if(landNeedsCorr(A,B)&&!landCorr(A,B))return false;if(k===undefined)return true;
  // Inside one country a carrier runs round a bay or a gulf (Palermo to Rome by Messina); the detour limit is for routes
  // across borders, where nobody sells the long way round. The table already leaves out routes over twice as long.
  if(A.cc===B.cc)return true;const s=kmBetween(A.id,B.id);return !(k>LAND_DETOUR*s&&k-s>LAND_SLACK);}
// The length of a land route between a and b.
function landKm(a,b){const s=kmBetween(a,b),k=landRaw(CIDX[a],CIDX[b]);return k>s?k:s;}
// What a new link between a and b runs without a cable: the land route where land joins them, else the straight line.
const linkKm=(a,b)=>isSub(a,b)?kmBetween(a,b):landKm(a,b);
// Why two cities of one landmass have no land route ('' when they have one, or are on two landmasses).
function landNoWhy(a,b){const A=CITY[a],B=CITY[b];if(!landmass(A,B)||landOk(A,B))return '';
  const k=landKm(a,b),s=kmBetween(a,b),sea=landRaw(CIDX[a],CIDX[b])===0||k>LAND_DETOUR*s&&k-s>LAND_SLACK,h=inlandNo(a,b);
  return sea?(h?tr('land_routes.no_land_route_sea_hop'):tr('land_routes.no_land_route_the_sea_is')):h?tr('land_routes.no_land_route_no_carrier_hop'):tr('land_routes.no_land_route_no_carrier_sells');}
// One landmass, no land route, and a city with no cable landing: no cable joins them either, only hops overland (#600).
const inlandNo=(a,b)=>!(landing(a)&&landing(b))&&landmass(CITY[a],CITY[b])&&!landOk(CITY[a],CITY[b]);
// The order screens' note when the land route runs a lot longer than the straight line.
function landNote(a,b){if(isSub(a,b))return '';const x=landKm(a,b)/kmBetween(a,b);return x>=LAND_NOTE?tr('land_routes.the_land_route_runs_x',{x:x.toFixed(1)}):'';}
// Stitched: two countries, and between continents, or longer than STITCH_KM outside Europe and North America.
function stitched(a,b){const A=CITY[a],B=CITY[b];if(A.cc===B.cc||isSub(a,b))return false;
  return xCont(A,B)||!(STITCH_FREE.includes(A.reg)&&STITCH_FREE.includes(B.reg))&&landKm(a,b)>STITCH_KM;}
/* The multiplier on a land wave's price (waveMo(km,false,…)) that makes a stitched route cost at least what the sea
   does: the subsea rate over the land route's length, and every cable's own wave on the pair (bf: its border price). The
   size of the wave cancels out, so one multiplier holds for every tier, and a link keeps it in l.mult (a thousandth
   more, so rounding never takes it under). */
function stitchX(a,b,km,bf){const g=geoMult(a,b)*waveMarket(a,b,true).m;let x=WAVE_SUBX*g;
  for(const c of cablesOk(a,b))x=Math.max(x,waveKm(c.km)*WAVE_SUBX*bf*CAB[c.cid].price*g/waveKm(km));return x*1.001;}
// A leased fiber pair over land: stitched routes at the subsea premium.
const dfLeaseAB=(a,b,km)=>Math.round(dfLeaseMo(km)*(stitched(a,b)?STITCH_DF:1));
// What LAND_KM was worked out from (cities, landmasses, corridors, the coastline): a test compares it with LAND_FP, so a city that
// is added or moved without running scripts/land-routes.js is caught.
function landFp(){const c=CITIES.map(C=>[C.id,C.lon,C.lat,C.land,C.land2||'',C.cc]).sort((x,y)=>x[0]<y[0]?-1:x[0]>y[0]?1:0);let n=0,t=0;
  for(const r of COAST_LL)for(const p of r){n++;t+=p[0]*3+p[1];}return hstr(JSON.stringify([c,LAND_ON,SEALED,LAND_OPEN,LAND_CORR,n,Math.round(t)])).toString(36);}
