/* ---------- Levels 17 to 32: under fire, lean and green, planet scale ----------
   As 14 to 16 (99-quality-levels.js), each level asks one test (LV_REQ[i].ql) on the marks of level 13, judged on a day
   carrying QL_G0, and none brings more traffic. Each band gets harder, and the last asks for most of what came before.
   Under fire
   flood  QX_FLOODS DDoS floods held in a row since the level was reached: no RTBH, nobody else hurt (S.ddosLog).
   sea    a paper test per cut: each of your QX_CUTS busiest ocean cables (cut units) cut alone, every other city keeps
   land   QL_KEEP of its traffic, as the metro test (qlMetroTrial() takes the cut in its key). land: the busiest trenches.
   drill  a chaos-monkey drill nobody noticed at each of your QX_DRILL busiest metros, the last within QX_DRILL_OLD days.
   two    a busy metro dark and, at the same time, the busiest ocean cable that does not land there: QX_TWO_KEEP each.
   Lean and green
   tidy   QX_TIDY days in a row with no link over QX_HOT and at most QX_IDLE_N of them under QX_IDLE.
   watts  routers draw what their class does at full speed (QX_WPG, W per Gbps of capacity), most of it idle: at most
          QX_W watts per Gbps carried. Old and oversized gear burns the budget.
   port   QX_PORT_D days in a row with your transit, exchange and PNI ports together at least QX_PORT_LO full and none
          over QX_PORT_HI. Judged together: a backup port sits nearly idle by design, and routing fills one port at a
          time. A Tier 1 buys no transit, so it is the ports, not the bill, that are judged.
   cache  caches serve QX_CACHE of what the networks that offer caches send your users (R.netEg); at most 85% of it can
          be cached at all (30-compute.js), so it asks for a cache of every such network at nearly every POP.
   lean   a season of QX_LEAN days in which tidy, watts, port and cache hold together, QX_SLIPS days excepted.
   Planet scale
   mesh   two fully separate paths (no shared risk) between the hubs of the continents next to each other on a ring
          round the world (QX_RING; S.ql.h, as level 15): each continent to two others. All fifteen pairs cost more
          than a big network earns.
   reach  a POP served at QX_OK in each of the QX_BIG biggest cities you may open one in.
   cable  QL_G carried between two continents on an ocean cable of your own (S.cabsys: a route with cs, lit). Orbit was
          the first idea, but a constellation costs billions before its first customer; a cable costs tens of millions
          and two years at sea. Level 28 still opens the rocket company to anyone, Tier 1 or not (pieCanBuild()).
   dsn    the Deep Space Network: well-served POPs where Mars missions reach Earth (QX_DSN: near Goldstone, Madrid and
          Canberra, a third of the world apart), and two separate paths between every two of them. Mars customers were
          the first idea, but their offers are rare and their latency budgets rarely buildable: it was luck.
   tz     POPs served at QX_OK in QX_TZ of the 24 hour-wide time zones (the date line counts once).
   last   a year (QL_YEAR) at QX_SRV with QX_BAD bad days (level 16 allows QL_BAD), four blackouts and four real cable
          cuts (a careful network on normal chaos loses about six days a year below 99.5%), and then the metro,
          sea and land paper tests and the mesh, all at once.
   Every test counts only what happened after its level was reached: floods, drills and paper answers from before do
   not, runs start the morning after, and a test of how the network is holds for QX_HOLD days (QX_RUNS).
   No test passes by itself: where floods are off the level sends its own (QX_FLOOD_GAP), as level 16 brings its
   blackouts. Scenarios end at level 16 (their failures are set, and they never fly): qxOn().
   S.qx: lv, at (the level and the day it was reached), m {key: {d, b}} paper tests of cuts, dr {city: day of a clean
   drill}, st {kind: the first day of a run}, ln {s, b} the lean season and lnd the day it was passed, y {s, b, q, k, c, cd}
   the last year and yd the day it was passed. Routing never reads it. */
const QX_FLOODS=5,QX_CUTS=10,QX_DRILL=5,QX_DRILL_OLD=180,QX_TWO=5,QX_TWO_KEEP=0.9,QX_HOT=0.9,QX_IDLE=0.05,QX_IDLE_N=0.1,QX_TIDY=30,
  QX_W=7,QX_WPG=[3,1,0.5,0.3,0.15],QX_IDLE_P=0.7,QX_PORT_LO=0.4,QX_PORT_HI=0.9,QX_PORT_D=30,QX_CACHE=0.8,QX_FLOOD_GAP=12,QX_LEAN=120,QX_SLIPS=6,QX_BIG=25,QX_OK=0.95,
  QX_TZ=20,QX_SRV=0.995,QX_BAD=8,QX_LAST_N=3,QX_BAD_HARD=4,QX_Q=4;
const QX_KINDS=['flood','sea','land','drill','two','tidy','watts','port','cache','lean','mesh','reach','cable','dsn','tz','last'];
// Runs: a test that must hold on QX_RUNS[k] mornings in a row, every one after the level was reached. A test of how the
// network is (watts, caches, paths, cities, orbit, zones) holds for QX_HOLD days, so none is met the day its level opens.
const QX_HOLD=7,QX_RUNS={tidy:QX_TIDY,port:QX_PORT_D,dsn:QX_HOLD,watts:QX_HOLD,cache:QX_HOLD,mesh:QX_HOLD,reach:QX_HOLD,cable:QX_HOLD,tz:QX_HOLD};
const qxNew=()=>({lv:0,at:0,m:{},dr:{},st:{},ln:null,lnd:0,y:null,yd:0,last:null});
const qxOn=()=>qlOn()&&!!S.qx&&!S.scn;
// --- paper tests of cuts. A key: a city (a metro, as level 14), 'sea:'+unit, 'land:'+unit, 'two:'+city+'|'+unit.
function qxSplit(k){const i=k.indexOf(':');if(i<0)return {c:k,u:null,keep:QL_KEEP};const t=k.slice(0,i),r=k.slice(i+1);
  if(t!=='two')return {c:null,u:r,keep:QL_KEEP};const j=r.indexOf('|');return {c:r.slice(0,j),u:r.slice(j+1)||null,keep:QX_TWO_KEEP};}
// What each cut unit carries today, at sea and on land, busiest first. Remembered while the routing is the same.
const QX_U={R:null,sea:[],land:[]};
function qxUnits(sea){if(QX_U.R!==R){const S2={},L2={};
    for(const l of S.links){const g=R.load[l.id]||0;if(g<=0||l.kind==='vxc')continue;// fabric cross-connects are never cut (20-failures.js)
      const M=l.sub||l.cable?S2:L2;for(const u of linkUnits(l))M[u]=(M[u]||0)+g;}
    const top=M=>Object.keys(M).sort((a,b)=>M[b]-M[a]||(a<b?-1:1));QX_U.R=R;QX_U.sea=top(S2);QX_U.land=top(L2);}
  return sea?QX_U.sea:QX_U.land;}
const qxLanding=(u,c)=>S.links.some(l=>(l.a===c||l.b===c)&&cutHits(l,u));
function qxKeys(k){if(k==='sea'||k==='land')return qxUnits(k==='sea').slice(0,QX_CUTS).map(u=>k+':'+u);
  if(k==='two')return qlTop().slice(0,QX_TWO).map(c=>'two:'+c+'|'+(qxUnits(true).find(u=>!qxLanding(u,c))||''));
  if(k==='last')return [...qlTop(),...qxKeys('sea'),...qxKeys('land')];return [];}
const qxRes=k=>k.includes(':')?S.qx.m[k]:S.ql.m[k];
const qxFresh=k=>{const t=qxRes(k);return !!t&&S.day-t.d<=QL_OLD;};
const qxHeld=k=>qxFresh(k)&&!qxRes(k).b.length&&qxRes(k).d>=S.qx.at;
const qxPaper=k=>{const K=qxKeys(k);return K.length>0&&K.every(qxHeld);};
function qxPut(k,b){if(!k.includes(':')){if(S.pops[k])qlPut(k,b);return;}const M=S.qx.m;M[k]={d:S.day,b:b.slice(0,12)};
  // Answers that can no longer count go: the busiest cables change as the network does.
  for(const x in M)if(S.day-M[x].d>QL_OLD)delete M[x];}
// Today's test: never tested first, then the oldest; a pass keeps for QL_AGAIN days. Every other day once all have one.
function qxDue(d,k){const K=qxKeys(k).filter(x=>{const {c}=qxSplit(x);return !c||popUp(c);});if(!K.length)return null;
  if(d%2&&K.every(qxRes))return null;
  return K.filter(x=>!(qxRes(x)&&(qxRes(x).d===d||qxHeld(x)&&d-qxRes(x).d<QL_AGAIN))).sort((a,b)=>(qxRes(a)?qxRes(a).d:-1)-(qxRes(b)?qxRes(b).d:-1))[0]||null;}
// A cut in words: the cable's name, or the two cities of a link in the trench.
function qxUnitName(u){if(!u)return '';const w=cutWhere(u);if(w)return w;const l=S.links.find(x=>cutHits(x,u));return l?`${CITY[l.a].name} ⇄ ${CITY[l.b].name}`:u;}
function qxKeyName(k){const {c,u}=qxSplit(k);return c&&u?`${CITY[c].name} + ${qxUnitName(u)}`:c?CITY[c].name:qxUnitName(u);}
// --- under fire
// Floods since the level was reached, newest first: how many were held before the last one that was not.
function qxFloods(){let n=0;for(const x of S.ddosLog||[]){if(x.d<S.qx.at)break;if(x.o!=='h')break;n++;}return n;}
const qxDrillOk=c=>S.qx.dr[c]!==undefined&&S.qx.dr[c]>=S.qx.at&&S.day-S.qx.dr[c]<=QX_DRILL_OLD;
const qxDrills=()=>qlTop().slice(0,QX_DRILL).filter(qxDrillOk);
// A drill nobody noticed (41-chaos-report.js): remembered for its city.
function qxDrill(c,d){if(S.qx&&isCity(c))S.qx.dr[c]=d;}
// --- lean and green
function qxTidy(){let hot=0,idle=0,n=0;for(const l of S.links){if(l.standby)continue;const c=capOf(l);if(!(c>0))continue;n++;const u=(R.load[l.id]||0)/c;if(u>QX_HOT)hot++;else if(u<QX_IDLE)idle++;}
  return {hot,idle,n,ok:n>0&&!hot&&idle<=n*QX_IDLE_N};}
// A router's draw at full speed, kW: its capacity at its class's watts per Gbps. Most of it is drawn idle (QX_IDLE_P).
const qxKw=m=>m.cap*QX_WPG[Math.min(m.cls,QX_WPG.length-1)]/1000;
function qxWatts(){let kw=0;for(const c in S.pops){const p=S.pops[c],m=RG[p.rgen||0],u=clamp((R.nodeLoad[c]||0)/(R.nodeCap[c]||1),0,1);kw+=qxKw(m)*(p.routers||1)*(QX_IDLE_P+(1-QX_IDLE_P)*u);}
  return R.served>0?kw*1000/R.served:Infinity;}
// Every port you pay for at the edge, and how full it is today.
// A port in an outage (a transit port down, an exchange with a loop in it) is not judged that day. Names only for the window.
function qxPorts(named){const L=[],ixd=S.ev&&S.ev.ixdown||{},add=(nm,c,cap,g)=>{if(cap>0)L.push({nm:named?nm():'',c,cap,g,u:g/cap});};
  for(const t of S.transit)if(!(t.down>S.day))add(()=>tr('hot_ports_and_rank.net_transit_lag',{net:NET[t.net].name,lag:lagName(t.tier,t.n)}),t.city,lagCap(PORT[t.tier].g,t.n),R.useT[t.id]||0);
  for(const c in S.ixp)if(!(ixd[c]>S.day))add(()=>tr('common.port_port',{port:ixName(c)}),ixCity(c),ixCap(c),R.useIx[c]||0);
  for(const p of S.pni)if(pniOn(p))add(()=>tr('common.pni_with_net',{net:NET[p.net].name}),p.city,lagCap(pniG(p),p.n),R.usePni[p.id]||0);
  return L;}
const qxPortOut=x=>x.u>QX_PORT_HI;
const qxPortUse=L=>{let g=0,c=0;for(const x of L){g+=x.g;c+=x.cap;}return c>0?g/c:0;};
const qxPortOk=()=>{const L=qxPorts();return L.length>0&&!L.some(qxPortOut)&&qxPortUse(L)>=QX_PORT_LO;};
// Of what the networks that offer caches send your users, the share your caches serve.
function qxCache(){let c=0,t=0;for(const n of NETS){if(!n.cache)continue;const e=R.netEg&&R.netEg[n.id];if(!e)continue;c+=e.c;t+=e.c+e.p+e.ix+e.t;}return t>0?c/t:0;}
function qxLeanNow(){return qlBig()&&qxTidy().ok&&qxWatts()<=QX_W&&qxPortOk()&&qxCache()>=QX_CACHE;}
// --- planet scale
// The ring: Europe, North America, Oceania, Asia, Africa, South America and back, each hop one real ocean crossing.
const QX_RING=[['EU','AM'],['AM','OC'],['OC','AS'],['AS','AF'],['AF','SA'],['SA','EU']];
const QX_M={R:null,L:[]};
function qxMesh(){const hk=S.ql.h.join();if(QX_M.R===R&&QX_M.d===S.day&&QX_M.h===hk)return QX_M.L;const at=r=>S.ql.h.find(c=>S.pops[c]&&CITY[c].reg===r),g=divGraph(),L=[];
  for(const [x,y] of QX_RING){const a=at(x),b=at(y);if(a&&b)L.push({a,b,ok:divOn(g,a,b)});}QX_M.R=R;QX_M.d=S.day;QX_M.h=hk;QX_M.L=L;return L;}
const qxMeshOk=()=>{const L=qxMesh();return L.length===QX_RING.length&&L.every(x=>x.ok);};
// Cities you may open a POP in, the biggest first.
const qxOpen=()=>CITIES.filter(c=>cityOn(c.id)&&!qlShut(c));
const qxGood=c=>!!S.pops[c]&&popUp(c)&&(R.cityDem[c]||0)>1&&qlShare(c)>=QX_OK;
const QX_BG={k:'',L:[]};
const qxBig=()=>{const k=S.asn+'|'+geoOn()+'|'+modeOn('autarky')+'|'+S.day;if(QX_BG.k!==k){QX_BG.k=k;QX_BG.L=qxOpen().sort((a,b)=>b.P-a.P||(a.id<b.id?-1:1)).slice(0,QX_BIG).map(c=>c.id);}return QX_BG.L;};
// Served well: what was ordered arrives, and every promise holds (a Mars link over its latency budget does not count).
const qxBizOk=b=>bizSf(b)>=QX_OK&&reqOk(b);
// What your own ocean cables carry between two continents today.
const qxCable=()=>S.links.reduce((a,l)=>a+(l.cs&&(l.sub||isSub(l.a,l.b))&&CITY[l.a].reg!==CITY[l.b].reg&&!linkDown(l)?R.load[l.id]||0:0),0);
// The three deep-space antenna sites, by the nearest city you may open a POP in (Goldstone is in the desert near Los
// Angeles), and their three pairs: each served well, two paths that share nothing.
const QX_DSN=['lax','mad','cbr'];
function qxDsn(){const g=divGraph(),L=[];for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){const a=QX_DSN[i],b=QX_DSN[j];L.push({a,b,ok:qxGood(a)&&qxGood(b)&&divOn(g,a,b)});}return L;}
// An hour-wide zone by longitude; the date line's two sides are one.
const qxZone=c=>{const z=Math.round(CITY_LL[c][0]/15);return z<-11?12:z;};
const qxZones=()=>new Set(Object.keys(S.pops).filter(c=>CITY_LL[c]&&qxGood(c)).map(qxZone));
// --- the last year: as level 16's, stricter, and the cables really break too
const qxBad=()=>QX_BAD+(rule('chaos')==='spicy'?QX_BAD_HARD:0)+(modeOn('perseverance')?QX_BAD_HARD:0);
const qxYearCan=()=>qlKind()==='last'&&!S.qx.y&&!S.qx.yd&&!S.lost;
const qxDay=(y,k,t)=>y.s+Math.floor(QL_YEAR/QX_Q)*k+15+hstr(S.asn+'|qx'+t+'|'+y.s+'|'+k)%60;
function qxBadDay(y,d){const x=y.cd===d-1?y.c:null,o=x&&R.cityDem[x]||0,s=R.served+(R.gfwLost||0)-(x&&R.citySrv[x]||0),n=R.demand-o;
  return !(n>0)||s/n<QX_SRV||s+LV_EPS+o<QL_G0;}
// --- each day: a paper test, the runs, the season and the year
function* qxDayRun(d){if(!qxOn())return;const Q=S.qx,k=qlKind();
  // A game without floods gets the level's own, one at a time (85-incidents/10-incidents-and-ddos.js works out how it went).
  if(k==='flood'&&ddosOff()&&!ddosAll().length&&(d-Q.at)%QX_FLOOD_GAP===QX_FLOOD_GAP-1){ddosAttack(false);yield;}
  // The last level checks three tests at once (metros, sea and land: QX_LAST_N a day), the others one.
  if(k&&(k==='sea'||k==='land'||k==='two'||k==='last'&&Q.yd>0))for(let i=0;i<(k==='last'?QX_LAST_N:1);i++){const x=qxDue(d,k);if(!x)break;const b=yield qlAsk(x);if(!Array.isArray(b))break;if(qxSplit(x).c?S.pops[qxSplit(x).c]:1)qxPut(x,b);}
  const y=Q.y;if(!y)return;
  if(y.q<QX_Q&&d>=qxDay(y,y.q,'b')){const L=qlTop().filter(popUp);if(L.length){const m=L[hstr(S.asn+'|qxc|'+y.s+'|'+y.q)%L.length],msg=tr('quality.blackout_msg',{city:CITY[m].name});
    y.q++;y.c=m;y.cd=d;const was=S.pops[m].down;S.pops[m].down=Math.max(was||0,d+1);addInc({type:'power',ref:m,until:d+1,msg,cost:0});
    S.inc[S.inc.length-1].until=d+1;S.pops[m].down=Math.max(was||0,d+1);
    toast(`<b>${tr('quality.blackout')}</b><br>${esc(msg)}`,'bad',[],{a:'city',v:m});sfx('alert');yield;}}
  // A real cut, wherever the sea and the backhoes would have put it (20-failures.js).
  if(y.k<QX_Q&&d>=qxDay(y,y.k,'k')){y.k++;yield* failureRun('cut');}}
function qxMorning(d){const Q=S&&S.qx;if(!Q||!qxOn())return;
  if(Q.lv!==S.lvl){Q.lv=S.lvl;Q.at=d;Q.st={};Q.ln=null;}
  // Level 28 opens orbit to a save from before it (99-pie-in-the-sky.js), so level 29 can be reached.
  if(S.lvl>=28&&!S.pie&&S.mode==='normal'){S.pieV=1;pieInit();track('pie_unlock');toast(`<b>🥧 ${tr('pie.unlocked_title')}</b><br>${tr('trials.pie_unlocked')}`,'goal',[{l:tr('pie.open_pie_control'),act:'pieOpen',args:{}}]);}
  const k=qlKind();if(!k||!QX_KINDS.includes(k))return;
  // A run: the first day of an unbroken stretch of good days, judged on yesterday's routing.
  if(QX_RUNS[k]){if(!(qlBig()&&qxNow(k)))delete Q.st[k];else if(Q.st[k]===undefined)Q.st[k]=d;}
  if(k==='lean'){const L=Q.ln||(Q.ln={s:d,b:0});if(!qxLeanNow()&&++L.b>QX_SLIPS)Q.ln={s:d,b:0};else if(d-L.s>=QX_LEAN&&!Q.lnd)Q.lnd=d;}
  const y=Q.y;if(!y||d<=y.s)return;
  if(qxBadDay(y,d)&&++y.b>qxBad()){Q.last={d,b:y.b,n:d-y.s};Q.y=null;ntc('goal',tr('quality.year_lost',{n:Q.last.n,max:qxBad()}),'bad',[{l:tr('quality.see_test'),act:'qlOpen',args:{}}]);return;}
  if(d-y.s>=QL_YEAR){Q.last={d,b:y.b,n:QL_YEAR};Q.y=null;Q.yd=d;}}
const qxRun=k=>S.qx.st[k]===undefined?0:Math.max(0,S.day-S.qx.st[k]);
// What a run asks of today.
function qxNow(k){switch(k){case 'tidy':return qxTidy().ok;case 'port':return qxPortOk();case 'dsn':return qxDsn().every(x=>x.ok);case 'watts':return qxWatts()<=QX_W;
  case 'cache':return qxCache()>=QX_CACHE;case 'mesh':return qxMeshOk();case 'reach':return qxBig().every(qxGood);case 'cable':return qxCable()>=QL_G;case 'tz':return qxZones().size>=QX_TZ;}return false;}
// Does the network pass this test now?
function qxOk(k){const Q=S.qx;if(!Q||!qxOn())return false;
  switch(k){
  case 'flood':return qlBig()&&qxFloods()>=QX_FLOODS;
  case 'sea':case 'land':case 'two':return qlBig()&&qxPaper(k);
  case 'drill':return qlBig()&&qlTop().length>=QX_DRILL&&qxDrills().length>=QX_DRILL;
  case 'lean':return Q.lnd>0;
  case 'last':return Q.yd>0&&qlBig()&&qlMetros()&&qxPaper('sea')&&qxPaper('land')&&qxMeshOk();}
  return QX_RUNS[k]?qxRun(k)>=QX_RUNS[k]:false;}
// Saves: all of it checked here (50-sanitize.js).
function qxSane(s){const q=s.qx&&typeof s.qx==='object'&&!Array.isArray(s.qx)?s.qx:{},o=qxNew(),D=s.day;
  o.lv=int(q.lv,0,LEVELS.length,0);o.at=int(q.at,0,D,0);
  if(q.m&&typeof q.m==='object')for(const k of Object.keys(q.m).filter(k=>q.m[k]&&q.m[k].d>=D-QL_OLD).slice(-200)){const t=q.m[k];if(/^(sea|land|two):/.test(k)&&k.length<200&&t&&Array.isArray(t.b))o.m[k]={d:int(t.d,0,D,0),b:t.b.filter(x=>typeof x==='string'&&isCity(x)).slice(0,12)};}
  if(q.dr&&typeof q.dr==='object')for(const c of Object.keys(q.dr))if(isCity(c))o.dr[c]=int(q.dr[c],0,D,0);
  if(q.st&&typeof q.st==='object')for(const k of Object.keys(QX_RUNS))if(q.st[k]!==undefined)o.st[k]=int(q.st[k],0,D,D);
  if(q.ln&&typeof q.ln==='object')o.ln={s:int(q.ln.s,0,D,D),b:int(q.ln.b,0,QX_SLIPS+1,0)};o.lnd=int(q.lnd,0,D,0);
  const y=q.y;if(y&&typeof y==='object'){o.y={s:int(y.s,0,D,D),b:int(y.b,0,QX_BAD+2*QX_BAD_HARD+1,0),q:int(y.q,0,QX_Q,0),k:int(y.k,0,QX_Q,0)};if(isCity(y.c)){o.y.c=y.c;o.y.cd=int(y.cd,0,D,0);}}
  const l=q.last;if(l&&typeof l==='object')o.last={d:int(l.d,0,D,0),b:int(l.b,0,QL_YEAR,0),n:int(l.n,0,QL_YEAR,0)};
  o.yd=int(q.yd,0,D,0);s.qx=o;}
// --- the level card and the window
const qxPct=v=>pct(Math.max(0,v));
function qxItems(k){const Q=S.qx,R2=(l,v,max)=>qlRow(l,v,max),T=(l,txt)=>({l,v:0,max:0,txt});
  switch(k){
  case 'flood':return [R2(tr('trials.floods_held'),Math.min(QX_FLOODS,qxFloods()),QX_FLOODS)];
  case 'sea':case 'land':case 'two':{const K=qxKeys(k);return [R2(k==='two'?tr('trials.metros_survive'):tr('trials.cuts_survived'),K.filter(qxHeld).length,K.length)];}
  case 'drill':return [R2(tr('trials.metros_drilled'),qxDrills().length,QX_DRILL)];
  case 'tidy':{const t=qxTidy();return [R2(tr('quality.days'),Math.min(QX_TIDY,qxRun(k)),QX_TIDY),T(tr('trials.links_hot_idle'),`${t.hot} · ${t.idle} / ${t.n}`)];}
  case 'watts':return [R2(tr('quality.days'),Math.min(QX_HOLD,qxRun(k)),QX_HOLD),T(tr('trials.watts_per_gbps'),`${qxWatts().toFixed(2)} / ${QX_W}`)];
  case 'port':{const L=qxPorts();return [R2(tr('quality.days'),Math.min(QX_PORT_D,qxRun(k)),QX_PORT_D),T(tr('trials.ports_used'),`${qxPct(qxPortUse(L))} / ${qxPct(QX_PORT_LO)}`),T(tr('trials.ports_full'),`${L.filter(qxPortOut).length}`)];}
  case 'cache':return [R2(tr('quality.days'),Math.min(QX_HOLD,qxRun(k)),QX_HOLD),T(tr('trials.from_caches'),`${qxPct(qxCache())} / ${qxPct(QX_CACHE)}`)];
  case 'lean':{const L=Q.ln||{s:S.day,b:0};return [R2(tr('quality.days'),Math.min(QX_LEAN,S.day-L.s),QX_LEAN),T(tr('trials.slips'),`${L.b} / ${QX_SLIPS}`)];}
  case 'mesh':return [R2(tr('quality.days'),Math.min(QX_HOLD,qxRun(k)),QX_HOLD),R2(tr('trials.pairs_two_paths'),qxMesh().filter(x=>x.ok).length,QX_RING.length)];
  case 'reach':return [R2(tr('quality.days'),Math.min(QX_HOLD,qxRun(k)),QX_HOLD),R2(tr('trials.big_cities'),qxBig().filter(qxGood).length,QX_BIG)];
  case 'cable':return [R2(tr('quality.days'),Math.min(QX_HOLD,qxRun(k)),QX_HOLD),T(tr('trials.own_cable'),`${fmtG(qxCable())} / ${fmtG(QL_G)}`)];
  case 'dsn':return [R2(tr('quality.days'),Math.min(QX_HOLD,qxRun(k)),QX_HOLD),R2(tr('trials.dsn_pairs'),qxDsn().filter(x=>x.ok).length,3)];
  case 'tz':return [R2(tr('quality.days'),Math.min(QX_HOLD,qxRun(k)),QX_HOLD),R2(tr('trials.time_zones'),qxZones().size,QX_TZ)];
  case 'last':{const y=Q.y;if(y)return [R2(tr('quality.days'),Math.min(QL_YEAR,S.day-y.s),QL_YEAR),T(tr('quality.bad_days'),`${y.b} / ${qxBad()}`),T(tr('quality.blackouts'),`${y.q} / ${QX_Q}`),T(tr('trials.cuts'),`${y.k} / ${QX_Q}`)];
    if(!Q.yd)return [];const t=[qlMetros(),qxPaper('sea'),qxPaper('land'),qxMeshOk()];return [R2(tr('trials.tests_passed'),t.filter(Boolean).length,t.length)];}}
  return [];}
// One row of the window: a mark, a name, a line under it, and a button.
const qxLine=(ok,nm,meta,b='')=>`<div class="row"><div class="grow"><div class="nm">${ok===null?'⏳':ok?'✅':'❌'} ${esc(nm)}</div><div class="meta">${meta}</div></div>${b}</div>`;
function qxPaperRows(K){return K.map(x=>{const t=qxFresh(x)?qxRes(x):null,{c}=qxSplit(x);
  return qxLine(t?!t.b.length:null,qxKeyName(x),(!t?tr('quality.not_tested'):t.b.length?tr('quality.would_hurt',{cities:qlNames(t.b,4)}):tr('quality.nobody_hurt'))+(t?' · '+dateStr(t.d):''),!c||popUp(c)?btn(tr('quality.test'),'qxTest',{key:x},'ghost sm'):'');}).join('');}
const QX_LEAD={cable:N_('trials.lead_cable'),cache:N_('trials.lead_cache'),drill:N_('trials.lead_drill'),dsn:N_('trials.lead_dsn'),flood:N_('trials.lead_flood'),land:N_('trials.lead_land'),last:N_('trials.lead_last'),lean:N_('trials.lead_lean'),
  mesh:N_('trials.lead_mesh'),port:N_('trials.lead_port'),reach:N_('trials.lead_reach'),sea:N_('trials.lead_sea'),tidy:N_('trials.lead_tidy'),two:N_('trials.lead_two'),tz:N_('trials.lead_tz'),watts:N_('trials.lead_watts')};
function qxModal(k){const Q=S.qx,i=LV_REQ.findIndex(q=>q&&q.ql===k),t=esc(lvInfo(i).n);let body='';const lead=tr(QX_LEAD[k],{n:QX_FLOODS,c:QX_CUTS,m:QX_TWO,p:pct(QL_KEEP),p2:pct(QX_TWO_KEEP),d:QX_DRILL,dd:QX_DRILL_OLD,
    hot:pct(QX_HOT),idle:pct(QX_IDLE),idn:pct(QX_IDLE_N),days:QX_RUNS[k]||QX_LEAN,w:QX_W,lo:pct(QX_PORT_LO),hi:pct(QX_PORT_HI),cp:pct(QX_CACHE),s:QX_SLIPS,big:QX_BIG,ok:pct(QX_OK),g:fmtG(QL_G),z:QX_TZ,srv:(QX_SRV*100).toFixed(1)+'%',bad:qxBad(),q:QX_Q});
  switch(k){
  case 'flood':body=(S.ddosLog||[]).filter(x=>x.d>=Q.at).slice(0,8).map(x=>qxLine(x.o==='h',`${fmtG(x.g)} · ${CITY[x.c]?CITY[x.c].name:''}`,dateStr(x.d))).join('');break;
  case 'sea':case 'land':case 'two':body=qxPaperRows(qxKeys(k));break;
  case 'drill':body=qlTop().slice(0,QX_DRILL).map(c=>{const d=Q.dr[c],ok=qxDrillOk(c);return qxLine(ok,CITY[c].name,d!==undefined?dateStr(d):tr('quality.not_tested'));}).join('');break;
  case 'port':body=qxItems(k).map(pRow).join('')+qxPorts(true).sort((a,b)=>(qxPortOut(b)-qxPortOut(a))||a.u-b.u).slice(0,12).map(x=>qxLine(!qxPortOut(x),x.nm,`${esc(CITY[x.c]?CITY[x.c].name:'')} · ${qxPct(x.u)}`)).join('');break;
  case 'dsn':body=qxDsn().map(x=>qxLine(x.ok,`${CITY[x.a].name} ⇄ ${CITY[x.b].name}`,[x.a,x.b].filter(c=>!qxGood(c)).map(c=>esc(CITY[c].name)+': '+(S.pops[c]?qxPct((R.cityDem[c]||0)>1?qlShare(c):0):tr('trials.no_pop'))).join(' · '))).join('');break;
  case 'mesh':body=qxMesh().slice().sort((a,b)=>a.ok-b.ok).map(x=>qxLine(x.ok,`${CITY[x.a].name} ⇄ ${CITY[x.b].name}`,'')).join('');break;
  case 'reach':body=qxBig().map(c=>({c,ok:qxGood(c)})).sort((a,b)=>a.ok-b.ok).map(x=>qxLine(x.ok,CITY[x.c].name,S.pops[x.c]?qxPct((R.cityDem[x.c]||0)>1?qlShare(x.c):0):tr('trials.no_pop'))).join('');break;
  case 'tz':{const Z=qxZones(),all=[...new Set(qxOpen().filter(c=>CITY_LL[c.id]).map(c=>qxZone(c.id)))].sort((a,b)=>a-b);
    body=all.filter(z=>!Z.has(z)).map(z=>qxLine(false,`UTC${z<0?'−':'+'}${Math.abs(z)}`,qxOpen().filter(c=>CITY_LL[c.id]&&qxZone(c.id)===z).sort((a,b)=>b.P-a.P).slice(0,4).map(c=>esc(c.name)).join(', '))).join('');break;}
  case 'last':{const y=Q.y;if(y)body=qxItems(k).map(pRow).join('');else if(Q.yd)body=qxLine(qlMetros(),tr('quality.lv14'),'')+qxLine(qxPaper('sea'),tr('trials.sea'),'')+qxLine(qxPaper('land'),tr('trials.land'),'')+qxLine(qxMeshOk(),tr('trials.mesh'),'')+qxPaperRows(qxKeys('last').filter(x=>!qxHeld(x)).slice(0,8));
    else body=`${Q.last?`<p class="note">${tr('quality.last_try',{n:Q.last.n,b:Q.last.b})}</p>`:''}<div class="btns">${btn(tr('quality.start_year'),'qxYear',{},'pink',!qlBig())}${btn(tr('common.cancel'),'closeModal',{},'ghost')}</div>${qlBig()?'':`<p class="why">${tr('quality.too_small',{g:fmtG(QL_G0)})}</p>`}`;break;}
  default:body=qxItems(k).map(pRow).join('');}
  const hold=QX_RUNS[k]===QX_HOLD?`<p class="note">${tr('trials.hold_days',{n:QX_HOLD})}</p>`:'';
  openModal(`<div style="display:flex;align-items:center"><h2 style="font-size:26px;flex:1;min-width:0">${t}</h2><button class="x" data-act="closeModal" aria-label="${tr('common.close')}">×</button></div><p class="lead">${lead}</p>${body}${hold}`);}
