/* Land routes (#527). Fiber between two cities on one landmass follows the land, not the straight line: Mumbai to
   Dubai goes round the Arabian Sea, and Mumbai to Singapore, round the Bay of Bengal, is too far to sell as one link. Each route's length was worked out ahead of time on a grid over the game's
   own coastline (scripts/lib/land-grid.js, written into LAND_KM by scripts/land-routes.js); the game only reads it,
   so nothing of it runs at load or in play.
   - landKm(a,b): the land route's km, never less than the straight line (kmBetween()).
   - overland(): one landmass (landmass()) and land really joins them (landOk()): a route exists, at most LAND_DETOUR
     times the straight line or LAND_SLACK km longer (more means the sea is in the way: build it hop by hop), and
     between continents at most STITCH_KM long.
   - stitched(a,b): a long route across borders outside Europe and North America, or any route between continents, is
     put together from several carriers' pieces, so nobody sells it for less than the subsea route (stitchX()).
   A link keeps the km it was built with (l.km): only new quotes and new builds follow the land route. */
const LAND_DETOUR=1.2,LAND_SLACK=300,STITCH_KM=1500,STITCH_FREE=['EU','AM'],STITCH_DF=WAVE_SUBX,LAND_NOTE=1.15;
let LANDM=null;
// A pair's entry in LAND_KM, by city index: its km, 0 where land does not join them, undefined where it runs straight.
function landRaw(i,j){if(!LANDM){LANDM=new Map();for(const id in LAND_KM){const u=CIDX[id];if(u===undefined)continue;
    for(const e of LAND_KM[id].split(',')){const v=CIDX[e.slice(0,-3)];if(v!==undefined)LANDM.set(Math.min(u,v)*4096+Math.max(u,v),parseInt(e.slice(-3),36));}}}
  return LANDM.get(i<j?i*4096+j:j*4096+i);}
// Two countries on two continents.
const xCont=(A,B)=>A.reg!==B.reg&&A.cc!==B.cc;
// Land joins two cities of one landmass: there is a route, not much longer than the straight line, and not a long one
// between continents.
function landOk(A,B){const k=landRaw(CIDX[A.id],CIDX[B.id]);if(k===0)return false;const x=xCont(A,B);if(k===undefined&&!x)return true;
  const s=kmBetween(A.id,B.id);return !(k>LAND_DETOUR*s&&k-s>LAND_SLACK)&&!(x&&Math.max(k||0,s)>STITCH_KM);}
// The length of a land route between a and b.
function landKm(a,b){const s=kmBetween(a,b),k=landRaw(CIDX[a],CIDX[b]);return k>s?k:s;}
// What a new link between a and b runs without a cable: the land route where land joins them, else the straight line.
const linkKm=(a,b)=>isSub(a,b)?kmBetween(a,b):landKm(a,b);
// Why two cities of one landmass have no land route ('' when they have one, or are on two landmasses).
function landNoWhy(a,b){const A=CITY[a],B=CITY[b];if(!landmass(A,B)||landOk(A,B))return '';
  const k=landKm(a,b),s=kmBetween(a,b);return landRaw(CIDX[a],CIDX[b])===0||k>LAND_DETOUR*s&&k-s>LAND_SLACK?tr('land_routes.no_land_route_the_sea_is'):tr('land_routes.no_land_route_between_continents');}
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
// What LAND_KM was worked out from (cities, landmasses, the coastline): a test compares it with LAND_FP, so a city that
// is added or moved without running scripts/land-routes.js is caught.
function landFp(){const c=CITIES.map(C=>[C.id,C.lon,C.lat,C.land,C.land2||'',C.cc]).sort((x,y)=>x[0]<y[0]?-1:x[0]>y[0]?1:0);let n=0,t=0;
  for(const r of COAST_LL)for(const p of r){n++;t+=p[0]*3+p[1];}return hstr(JSON.stringify([c,LAND_ON,SEALED,STITCH_KM,n,Math.round(t)])).toString(36);}
