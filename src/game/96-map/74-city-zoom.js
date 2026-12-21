/* Cities by zoom: with a thousand cities a phone cannot show them all at once. Each city appears at the zoom where it
   stands CZ_D px on screen from the nearest more important city (bigger, a capital, a cable landing, an exchange), so
   zooming in fills the map in gently. Cities that matter to you now (your POPs and ports, offers, outages, links, the
   selection) show at any zoom. Cities never move, so a grid over the map, built once, lets drawing and taps look only
   at the cities near the screen or the finger. Display only: which cities exist and what they do is unchanged. */
const CZ={key:'',az:null,ix:null,nc:64,cell:0,nr:0,g:null,want:new Set()};
// Screen spacing (px) before a smaller neighbour shows; phones need more room per city.
const czD=()=>innerWidth<=760?34:26;
// National capitals that sit in a district of their own, which STATES lists like a state.
const CZ_FED=new Set(['AU-ACT','BR-DF','IN-DL','MX-CMX','NG-FC','PK-IS','US-DC']);
function czBuild(){const n=CITIES.length,D=czD(),Z0=ZMIN,R=D/Z0,ST=typeof STATES==='object'?STATES:{};
  const land=new Set();for(const c of CABLES)for(const p of c.pairs.concat(c.segs||[]))for(const id of [p[0],p[1]])land.add(id);
  // A national capital: a capital no state claims, or one in a federal district (regional capitals get less).
  const imp=C=>{const s=ST[C.st],nat=C.capital&&(!s||s.cap!==C.id||CZ_FED.has(C.st));
    return (C.P||0)*(nat?3:C.capital?1.5:1)*(land.has(C.id)?1.3:1)*(C.ix?1.3:1);};
  const ix=new Map(CITIES.map((C,i)=>[C.id,i])),sc=CITIES.map(imp),ord=CITIES.map((C,i)=>i).sort((a,b)=>sc[b]-sc[a]||(CITIES[a].id<CITIES[b].id?-1:1));
  // Nearest more important city, within R (farther ones would put the city below ZMIN anyway): an incremental grid of cells >= R.
  const az=new Float32Array(n),nq=Math.max(1,Math.floor(W/R)),qc=W/nq,qr=Math.ceil(H/qc)+1,Q=new Map(),
    col=x=>((Math.floor(x/qc)%nq)+nq)%nq,row=y=>clamp(Math.floor(y/qc),0,qr-1);
  for(const i of ord){const C=CITIES[i],c0=col(C.x),r0=row(C.y);let d=Infinity;
    for(let dc=-1;dc<=1;dc++)for(let r=r0-1;r<=r0+1;r++){const L=Q.get(((c0+dc)%nq+nq)%nq*4096+r);if(L)for(const j of L){const P=CITIES[j];let dx=C.x-P.x;dx-=W*Math.round(dx/W);const e=Math.hypot(dx,C.y-P.y);if(e<d)d=e;}}
    az[i]=d>=R?Z0:clamp(D/Math.max(d,1e-6),Z0,ZMAX);
    // Retired cities and campus parks (hidden in most games) never push a neighbour out of view.
    if(!C.off&&!cnPark(C)){const k=c0*4096+r0;let L=Q.get(k);if(!L)Q.set(k,L=[]);L.push(i);}}
  // The draw grid: about 31 px cells, each list sorted by appear-zoom so a frame stops at the first city still hidden.
  const nc=CZ.nc,cell=W/nc,nr=Math.ceil(H/cell)+1,g=Array.from({length:nc*nr},()=>[]);
  for(let i=0;i<n;i++){const C=CITIES[i];if(!isFinite(C.x)||!isFinite(C.y))continue;g[(((Math.floor(C.x/cell)%nc)+nc)%nc)*nr+clamp(Math.floor(C.y/cell),0,nr-1)].push(i);}
  for(const L of g)L.sort((a,b)=>az[a]-az[b]);
  Object.assign(CZ,{az,ix,cell,nr,g,key:n+'|'+D});}
// Up to date for the current city list and screen width; then the cities that matter to the player right now.
const czReady=()=>{if(CZ.key!==CITIES.length+'|'+czD())czBuild();};
function czFrame(){czReady();const w=CZ.want;w.clear();if(!S)return w;
  const add=c=>{if(c)w.add(c);};
  for(const c in S.pops)w.add(c);for(const c in S.ixp||{})w.add(c);add(S.home);
  for(const l of S.links||[]){w.add(l.a);w.add(l.b);}
  for(const o of S.offers||[])for(const c of bCities(o))add(c);
  for(const i of S.inc||[])add(i.ref);
  if(UI.sel&&UI.sel.type==='city')add(UI.sel.id);add(UI.hover);if(UI.snap)add(UI.snap.id);if(UI.drag)add(UI.drag.from);if(UI.pending){add(UI.pending.a);add(UI.pending.b);}
  if(UI.feed)for(const c of UI.feed)add(c);if(UI.dest)for(const c of UI.dest)add(c);
  if(S.monkey)add(S.monkey.c);
  if(S.fleet)for(const s of SHIPS)if(S.fleet[s.id])add(s.home);
  // A Hyperscaler's regions and troubled metros, as its map layer last worked them out (87-hyper-layer.js).
  if(S.hs&&HMAP.S===S){for(const o of HMAP.rg)add(o.c);for(const o of HMAP.mk)add(o.c);}
  return w;}
const czAz=C=>{czReady();const i=CZ.ix.get(C.id);return i===undefined?ZMIN:CZ.az[i];};
// The one rule for drawing and tapping a city (czFrame() first, once per frame or tap).
function cityShown(C){if((C.off||cnPark(C))&&!cityOn(C.id))return false;if(pzOn())return !!pzKind(C.id);return czAz(C)<=cam.z||CZ.want.has(C.id);}
// Every city in the map rect [x0,x1]×[y0,y1] (x unwrapped, any copy) whose appear-zoom is at most z.
function czEach(x0,x1,y0,y1,z,fn){const {nc,cell,nr,g,az}=CZ,c0=Math.floor(x0/cell),c1=Math.min(c0+nc-1,Math.floor(x1/cell)),r0=clamp(Math.floor(y0/cell),0,nr-1),r1=clamp(Math.floor(y1/cell),0,nr-1);
  for(let c=c0;c<=c1;c++){const b=((c%nc)+nc)%nc*nr;for(let r=r0;r<=r1;r++){for(const i of g[b+r]){if(az[i]>z)break;fn(CITIES[i]);}}}}
