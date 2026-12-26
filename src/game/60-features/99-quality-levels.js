/* ---------- Levels 14 to 16: how good a network is, not how big ----------
   LV_REQ's last three levels carry a test (ql) on top of the marks of level 13, and none of them brings more traffic:
   metro  no city may depend on one metro. A paper test: each day one of the QL_TOP busiest metros is routed as if it were
          dark (qlMetroTrial(), in play in the route worker), and every other city must still get QL_KEEP of its traffic.
          Judged city by city: the network's average hides the ones that suffer. Extra sites in a metro never help.
   lat    the best POP on each continent (S.ql.h, fixed on reaching level 14) reaches every other within QL_LAT of the
          fastest path you could build (qlFloor()), counting only city pairs with QL_G of room. Orbit does not count.
   year   the player starts a year (QL_YEAR) at QL_SRV served with an error budget of qlBad() bad days, as real operators
          run on. Once a quarter a busy metro really goes dark for a day; its own traffic does not count then.
   Each needs QL_G0 carried that day, so nobody shrinks a network to pass. S.ql: m {city: {d: the day of its last test,
   b: the cities that suffered}}, h (the six POPs), y {s: start, b: bad days, q: blackouts so far, c, cd: the dark metro
   and the day it is dark}, last {d, b, n: days it lasted}, yd (the day the year was passed). Routing never reads it. */
const QL_LV=13,QL_G0=50000,QL_TOP=10,QL_KEEP=0.95,QL_OLD=30,QL_AGAIN=20,QL_LAT=1.2,QL_LAT_OWN=1.35,QL_G=800,QL_YEAR=365,QL_SRV=0.995,QL_BAD=12,QL_BAD_HARD=8,QL_Q=4;
const qlNew=()=>({m:{},h:[],y:null,last:null,yd:0});
// A classic ladder only: the Hyperscaler has its own (LV_X), puzzles have no days.
const qlOn=()=>!!S&&!!S.ql&&(S.lvl||1)>=QL_LV&&!lvX()&&!pzOn()&&!!rule('clock');
const qlKind=()=>{const q=qlOn()&&LV_REQ[S.lvl];return q&&q.ql&&!(S.scn&&QX_KINDS.includes(q.ql))?q.ql:null;};// scenarios end at 16// the test the next level asks for
const qlBig=()=>R.served+LV_EPS>=QL_G0;
const qlTop=()=>Object.keys(S.pops).filter(c=>(R.cityDem[c]||0)>1).sort((a,b)=>R.cityDem[b]-R.cityDem[a]||(a<b?-1:1)).slice(0,QL_TOP);
// --- losing a metro
const qlFresh=c=>{const t=S.ql.m[c];return !!t&&S.day-t.d<=QL_OLD;};
const qlHeld=c=>qlFresh(c)&&!S.ql.m[c].b.length;
const qlMetros=()=>{const T=qlTop();return T.length===QL_TOP&&T.every(qlHeld);};
// What an emergency network signs for: no busy metro known to take another city down with it.
const qlSafe=()=>!!S.ql&&qlTop().every(c=>!qlFresh(c)||!S.ql.m[c].b.length);
// Someone on the books, or about to be, who asks for that: the metros stay worth testing past level 14.
const qlWanted=()=>[...S.biz,...S.offers].some(b=>(b.reqs||[]).includes('metros'));
const qlCanTest=()=>qlOn()&&(qlKind()==='metro'||qlWanted());
/* The test itself, on the game it is given (f0: the share of its traffic each city gets today): which cities would
   suffer, worst first. Shares, not Gbps: a customer who left this morning is not the metro's fault.
   S and R are put back after, as in opsDarkTrial(), and so are the tables routing keeps (29-route-cache.js): a dark metro
   moves their keys, and tomorrow would build them all again. */
const qlShare=x=>R.cityDem[x]>1?(R.citySrv[x]||0)/R.cityDem[x]:0;
// The key may also name a cut, alone or with the metro (levels 17 to 32: qxSplit() in 99-quality-trials.js).
function qlMetroTrial({metro:key,f0}){const {c,u,keep}=qxSplit(key),p=c&&S.pops[c];if(c&&!p)return [];const R0=R,hot=UI.hotMap,d0=p&&p.down,K={...RC},
    L=u?S.links.filter(l=>cutHits(l,u)):[],e0=L.map(l=>l.cut);
  try{if(p)p.down=S.day+1;for(const l of L)l.cut=Math.max(l.cut||0,S.day+1);compute();const out=[];for(const x in f0)if(x!==c&&f0[x]>0&&R.cityDem[x]>1){const f=qlShare(x)/f0[x];if(f<keep)out.push([x,f]);}
    return out.sort((a,b)=>a[1]-b[1]).map(x=>x[0]);}
  finally{if(p){if(d0===undefined)delete p.down;else p.down=d0;}L.forEach((l,i)=>{if(e0[i]===undefined)delete l.cut;else l.cut=e0[i];});R=R0;UI.hotMap=hot;Object.assign(RC,K);}}
const qlAsk=c=>({metro:c,f0:Object.fromEntries(Object.keys(S.pops).map(x=>[x,qlShare(x)]))});
const qlPut=(c,b)=>{S.ql.m[c]={d:S.day,b:b.slice(0,12)};};
// Which metro is due: never tested first, then the oldest; one that passed keeps for QL_AGAIN days. Past level 14 only an
// emergency network needs it, less often.
function qlDue(d){const m=qlKind()==='metro';if(!m&&!qlWanted())return null;
  // Every other day once each has an answer: a test is a whole routing (in play on the route worker).
  if(d%2&&(!m||qlTop().every(c=>S.ql.m[c])))return null;
  return qlTop().filter(c=>popUp(c)&&!(qlHeld(c)&&d-S.ql.m[c].d<QL_AGAIN)).sort((a,b)=>(S.ql.m[a]?S.ql.m[a].d:-1)-(S.ql.m[b]?S.ql.m[b].d:-1))[0]||null;}
// --- latency between continents
const QL_REG=['EU','AM','AS','SA','AF','OC'];
function qlHubs(){const h=S.ql.h;for(const r of QL_REG){if(h.some(c=>S.pops[c]&&!qlShut(CITY[c])&&CITY[c].reg===r))continue;
    const c=Object.keys(S.pops).filter(x=>CITY[x].reg===r&&!qlShut(CITY[x])).sort((a,b)=>(R.cityDem[b]||0)-(R.cityDem[a]||0)||(a<b?-1:1))[0];if(c)h.push(c);}
  S.ql.h=h.filter(c=>S.pops[c]&&!qlShut(CITY[c])).sort((a,b)=>QL_REG.indexOf(CITY[a].reg)-QL_REG.indexOf(CITY[b].reg));return S.ql.h;}
/* The fastest path between two of them, as latFloor(), but only through cities you can open a POP in: a floor that runs
   through mainland China or a retired town asks for what nobody can build (Seoul could not pass). Every hop of it is one
   a carrier leases at most 18% slower, so QL_LAT can always be met. Worked out per city, for the map as it is. */
const QL_FL=new Map();let QL_FK='',QL_LD=null;
// How much slower than that floor is fine. Your own cable is up to a third longer than the ones waves are leased on.
const qlLat=()=>modeOn('autarky')?QL_LAT_OWN:QL_LAT;
// The land routes of LANDG; under Autarky only those you may dig yourself.
function qlLand(){const G=LANDG;if(!modeOn('autarky'))return G;if(QL_LD)return QL_LD;
  const off=new Int32Array(G.off.length),nb=[],km=[];
  for(let u=0;u<CITIES.length;u++){off[u]=nb.length;for(let e=G.off[u];e<G.off[u+1];e++)if(dfAllowed(CITIES[u].id,CITIES[G.nb[e]].id)){nb.push(G.nb[e]);km.push(G.km[e]);}}
  off[CITIES.length]=nb.length;return QL_LD={off,nb:Int32Array.from(nb),km:Float64Array.from(km)};}
const qlShut=c=>!!c.cn||!!c.off||!!c.ixOnly||!bizCity(c.id)||!!isleOf(c.id);
function qlFloors(a){const k=S.asn+'|'+geoOn()+'|'+modeOn('autarky');if(k!==QL_FK){QL_FL.clear();QL_LD=null;QL_FK=k;}
  let D=QL_FL.get(a);if(D)return D;latFloor(a,a);
  const n=CITIES.length,H={D:new Float64Array(n).fill(Infinity),hp:new Int32Array(n),pos:new Int32Array(n).fill(-1),n:0},C=latCables(),L=qlLand();
  // A closed city starts out closer than any path could bring it, so none runs through it.
  for(let i=0;i<n;i++)if(qlShut(CITIES[i]))H.D[i]=-Infinity;
  latPush(H,CIDX[a],0);while(H.n)latSettle(H,L,C);QL_FL.set(a,D=H.D);return D;}
const qlFloor=(a,b)=>{const d=qlFloors(a)[CIDX[b]];return d>=0?d:Infinity;};
// Every route between them: {a, b, ms, best, ok}. Remembered while the routing and the day are the same.
let QL_RT={R:null,d:-1,S:null,L:[]};
function qlRoutes(){if(QL_RT.R===R&&QL_RT.d===S.day&&QL_RT.S===S&&QL_RT.L.length)return QL_RT.L;
  const h=qlHubs(),room=new Map(),key=l=>l.a<l.b?l.a+'|'+l.b:l.b+'|'+l.a,L=[];
  for(const l of lpHops())if(!linkDown(l)&&popUp(l.a)&&popUp(l.b))room.set(key(l),(room.get(key(l))||0)+capOf(l));
  const G=latGraph(l=>popUp(l.a)&&popUp(l.b)&&(room.get(key(l))||0)>=QL_G-LV_EPS,QL_G);
  for(let i=0;i<h.length;i++){const D=latRun(G,h[i]);for(let j=i+1;j<h.length;j++){const best=qlFloor(h[i],h[j]),ms=latAt(G,D,h[i],h[j]);
    // A frozen border can leave no path to build at all: that one is not held against the network.
    L.push({a:h[i],b:h[j],ms,best,ok:!isFinite(best)||ms<=best*qlLat()});}}
  QL_RT={R,d:S.day,S,L};return L;}
// The cities on the fastest path itself, for a route that is too slow: back from b, each time to the city the floor
// reached it from. Only the window asks.
function qlVia(a,b){const D=qlFloors(a),C=latCables(),G=qlLand(),s=CIDX[a],P=[];let v=CIDX[b];
  while(D[v]>=0&&isFinite(D[v])&&P.length<20){let u=-1;
    for(let e=G.off[v];e<G.off[v+1]&&u<0;e++)if(Math.abs(D[G.nb[e]]+G.km[e]*1.1/200+0.05-D[v])<1e-9)u=G.nb[e];
    for(let e=C.off[v];e<C.off[v+1]&&u<0;e++)if(Math.abs(D[C.nb[e]]+C.w[e]/200+0.05-D[v])<1e-9)u=C.nb[e];
    if(u<0||u===s)break;P.unshift(CITIES[u].id);v=u;}
  return P;}
const qlFast=()=>{const L=qlRoutes();return L.length===15&&L.every(x=>x.ok);};
// --- the year
// More bad days where more breaks: with outages all the time (spicy), and where nobody may repair anything (Perseverance).
const qlBad=()=>QL_BAD+(rule('chaos')==='spicy'?QL_BAD_HARD:0)+(modeOn('perseverance')?QL_BAD_HARD:0);
const qlYearCan=()=>qlKind()==='year'&&!S.ql.y&&!S.lost;
// The day of blackout k (0 to 3): anywhere in the middle of its quarter, set by the ASN and the start so luck stays as it was.
const qlDarkDay=(y,k)=>y.s+Math.floor(QL_YEAR/QL_Q)*k+15+hstr(S.asn+'|qlday|'+y.s+'|'+k)%60;
// Was yesterday bad? The dark metro's own traffic is left out on its day.
function qlBadDay(y,d){const x=y.cd===d-1?y.c:null,o=x&&R.cityDem[x]||0,s=R.served+(R.gfwLost||0)-(x&&R.citySrv[x]||0),n=R.demand-o;
  return !(n>0)||s/n<QL_SRV||s+LV_EPS+o<QL_G0;}
function* qlDayRun(d){if(!qlOn())return;const Q=S.ql;
  if(S.lvl>QL_LV&&(Q.h.length<6||Q.h.some(c=>!S.pops[c])))qlHubs();
  const c=qlDue(d);if(c){const b=yield qlAsk(c);if(S.pops[c]&&Array.isArray(b))qlPut(c,b);}
  yield* qxDayRun(d);// levels 17 to 32
  const y=Q.y;if(!y)return;
  if(y.q<QL_Q&&d>=qlDarkDay(y,y.q)){const L=qlTop().filter(popUp);if(L.length){const m=L[hstr(S.asn+'|qlc|'+y.s+'|'+y.q)%L.length],msg=tr('quality.blackout_msg',{city:CITY[m].name});
    y.q++;y.c=m;y.cd=d;S.pops[m].down=Math.max(S.pops[m].down||0,d+1);const was=S.pops[m].down;addInc({type:'power',ref:m,until:d+1,msg,cost:0});
    // One day, also at 3 a.m., where everything else lasts longer (stretchInc()).
    S.inc[S.inc.length-1].until=d+1;S.pops[m].down=was;
    toast(`<b>${tr('quality.blackout')}</b><br>${esc(msg)}`,'bad',[],{a:'city',v:m});sfx('alert');yield;}}}
// Counted the morning after, once the day's repairs are in: a bad day more, the budget gone, or the year done.
function qlMorning(d){qxMorning(d);const Q=S&&S.ql,y=Q&&Q.y;if(!y||!qlOn()||d<=y.s)return;
  if(qlBadDay(y,d)){y.b++;
    if(y.b>qlBad()){Q.last={d,b:y.b,n:d-y.s};Q.y=null;ntc('goal',tr('quality.year_lost',{n:Q.last.n,max:qlBad()}),'bad',[{l:tr('quality.see_test'),act:'qlOpen',args:{}}]);return;}}
  if(d-y.s>=QL_YEAR){Q.last={d,b:y.b,n:QL_YEAR};Q.y=null;Q.yd=d;}}
// Does the network pass level i's test (LV_REQ[i].ql)? A level already reached is never asked again.
function qlOk(i){const k=LV_REQ[i].ql;if(!k||i<(S.lvl||1))return true;if(i>(S.lvl||1)||!qlOn())return false;
  return k==='year'?S.ql.yd>0:QX_KINDS.includes(k)?qxOk(k):qlBig()&&(k==='metro'?qlMetros():qlFast());}
// Saves: all of it checked here (50-sanitize.js).
function qlSane(s){const q=s.ql&&typeof s.ql==='object'&&!Array.isArray(s.ql)?s.ql:{},o=qlNew(),D=s.day;
  if(q.m&&typeof q.m==='object')for(const c of Object.keys(q.m)){const t=q.m[c];if(isCity(c)&&s.pops[c]&&t&&Array.isArray(t.b))o.m[c]={d:int(t.d,0,D,0),b:t.b.filter(x=>typeof x==='string'&&isCity(x)).slice(0,12)};}
  if(Array.isArray(q.h)){const seen=new Set();for(const c of q.h)if(typeof c==='string'&&isCity(c)&&s.pops[c]&&!seen.has(CITY[c].reg)){seen.add(CITY[c].reg);o.h.push(c);}}
  const y=q.y;if(y&&typeof y==='object'){o.y={s:int(y.s,0,D,D),b:int(y.b,0,QL_BAD+2*QL_BAD_HARD,0),q:int(y.q,0,QL_Q,0)};if(isCity(y.c)){o.y.c=y.c;o.y.cd=int(y.cd,0,D,0);}}
  const l=q.last;if(l&&typeof l==='object')o.last={d:int(l.d,0,D,0),b:int(l.b,0,QL_YEAR,0),n:int(l.n,0,QL_YEAR,0)};
  o.yd=int(q.yd,0,D,0);s.ql=o;}
// --- the level card (94-dashboard/10-progress.js) and its window
const qlRow=(l,v,max)=>({l,v,max,txt:`${v} / ${max}`});
function qlItems(k){if(QX_KINDS.includes(k))return qxItems(k);const Q=S.ql,out=[];
  if(k==='metro'){const T=qlTop();out.push(qlRow(tr('quality.metros_safe'),T.filter(qlHeld).length,QL_TOP));}
  else if(k==='lat')out.push(qlRow(tr('quality.routes_fast'),qlRoutes().filter(x=>x.ok).length,15));
  else if(Q.y){const y=Q.y;out.push(qlRow(tr('quality.days'),Math.min(QL_YEAR,S.day-y.s),QL_YEAR),{l:tr('quality.bad_days'),v:0,max:0,txt:`${y.b} / ${qlBad()}`},{l:tr('quality.blackouts'),v:0,max:0,txt:`${y.q} / ${QL_Q}`});}
  return out;}
const qlBtn=()=>{const k=qlKind(),b=(k?btn(k==='year'&&!S.ql.y||k==='last'&&!S.qx.y&&!S.qx.yd?tr('quality.start_year'):tr('quality.see_test'),'qlOpen',{},'sm'):'')+(k!=='metro'&&qlCanTest()?btn(tr('quality.metro_title'),'qlOpen',{k:'metro'},'ghost sm'):'');return b?`<div class="btns">${b}</div>`:'';};
const qlNames=(L,n)=>L.slice(0,n).map(c=>esc(CITY[c].name)).join(', ')+(L.length>n?' +'+(L.length-n):'');
function qlModal(k=qlKind()){if(!k)return;if(QX_KINDS.includes(k))return qxModal(k);const Q=S.ql;let t,lead,body='';
  if(k==='metro'){t=tr('quality.metro_title');lead=tr('quality.metro_lead',{n:QL_TOP,p:pct(QL_KEEP)});
    body=qlTop().map(c=>{const m=qlFresh(c)?Q.m[c]:null;return `<div class="row"><div class="grow"><div class="nm">${m?m.b.length?'❌':'✅':'⏳'} ${esc(CITY[c].name)}</div><div class="meta">${!m?tr('quality.not_tested'):m.b.length?tr('quality.would_hurt',{cities:qlNames(m.b,4)}):tr('quality.nobody_hurt')}${m?' · '+dateStr(m.d):''}</div></div>${popUp(c)?btn(tr('quality.test'),'qlTest',{city:c},'ghost sm'):''}</div>`;}).join('')+`<p class="note">${tr('quality.metro_note')}</p>`;}
  else if(k==='lat'){t=tr('quality.lat_title');lead=tr('quality.lat_lead',{p:pct(qlLat()-1),g:fmtG(QL_G)});
    body=qlRoutes().slice().sort((a,b)=>a.ok-b.ok).map(x=>`<div class="row"><div class="grow"><div class="nm">${x.ok?'✅':'❌'} ${esc(CITY[x.a].name)} ⇄ ${esc(CITY[x.b].name)}</div><div class="meta">${isFinite(x.ms)?tr('quality.ms_of',{ms:x.ms.toFixed(1),max:(x.best*qlLat()).toFixed(1)}):isFinite(x.best)?tr('quality.ms_none',{max:(x.best*qlLat()).toFixed(1)}):tr('quality.ms_border')}${x.ok?'':(P=>P.length?'<br>'+tr('quality.via',{cities:qlNames(P,6)}):'')(qlVia(x.a,x.b))}</div></div></div>`).join('')+`<p class="note">${tr('quality.lat_note')}</p>`;}
  else{t=tr('quality.year_title');lead=tr('quality.year_lead',{p:(QL_SRV*100).toFixed(1)+'%',g:fmtG(QL_G0),max:qlBad(),q:QL_Q});
    body=Q.y?qlItems(k).map(pRow).join(''):`${Q.last?`<p class="note">${tr('quality.last_try',{n:Q.last.n,b:Q.last.b})}</p>`:''}<div class="btns">${btn(tr('quality.start_year'),'qlYear',{},'pink',!qlBig())}${btn(tr('common.cancel'),'closeModal',{},'ghost')}</div>${qlBig()?'':`<p class="why">${tr('quality.too_small',{g:fmtG(QL_G0)})}</p>`}`;}
  openModal(`<div style="display:flex;align-items:center"><h2 style="font-size:26px;flex:1;min-width:0">${t}</h2><button class="x" data-act="closeModal" aria-label="${tr('common.close')}">×</button></div><p class="lead">${lead}</p>${body}`);}
