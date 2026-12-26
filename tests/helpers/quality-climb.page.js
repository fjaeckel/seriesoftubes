/* Page code for tests/quality-climb.slow.test.js: a careful player at level 13, and what they do for each test of levels
   17 to 32 (60-features/99-quality-trials.js), through the game's own actions. Time jumps (S.day+=qxWait) stand for
   orders being delivered and earn nothing; while a run, the season or the last year is counted, the player waits for
   real days. */
window.qxWait=100;
// The reference network for levels 17 to 32: what a careful player has after years at level 13, built through ACT.
window.qxRef=function(n=80,opt={}){const quiet=window.toast;window.toast=()=>{};try{
  beginGame('Ref','fra',{mode:'normal',preset:'oncall'});if(UI.pendGame)ACT.pitchSkip();closeModal();S.rules.chaos='none';S.cash=1e13;S.lvl=13;
  const open=CITIES.filter(c=>cityOn(c.id)&&!qlShut(c)&&!cnCity(c.id)).sort((a,b)=>b.P-a.P||(a.id<b.id?-1:1)),pick=[];
  for(const r of QL_REG){const c=open.find(x=>x.reg===r);if(c&&!pick.includes(c.id))pick.push(c.id);}
  open.forEach((c,i)=>{if(pick.length<n&&!pick.includes(c.id)&&!(i<60&&i%3===2))pick.push(c.id);});
  for(const c of pick){if(!S.pops[c])ACT.buildPop({city:c});ACT.launchBB({city:c});if(S.pops[c]&&S.pops[c].bb)S.pops[c].bb.d=eyeP(c);ACT.upRouter({city:c,g:12});ACT.addRouter({city:c});}
  window.qxRefCities=pick;
  // A backbone: each POP to its two nearest, over land where it can.
  for(const a of pick){const near=pick.filter(b=>b!==a&&!noTalk(a,b)).sort((x,y)=>kmBetween(a,x)-kmBetween(a,y)).slice(0,2);
    for(const b of near){if(S.links.some(l=>l.a===a&&l.b===b||l.a===b&&l.b===a))continue;UI.via=null;UI.route=null;openLinkModal(a,b);ACT.buildLink({tier:4});closeModal();}}
  // At every POP its own ways out: transit, and every exchange with every session. Caches come at level 25.
  for(const c of pick){const nt=NETS.filter(x=>x.price&&sellsAt(x,c)).sort((x,y)=>x.price*netMult(x,c)-y.price*netMult(y,c)||(x.id<y.id?-1:1))[0];
    if(nt)ACT.buyTransit({city:c,net:nt.id,tier:3});
    for(const x of ixIdsIn(c)){if(!ixName(x))continue;ACT.buyIx({city:x,tier:3,signed:true});ACT.peerAll({city:x});}
  }
  S.day+=200;S.lvl=13;compute();if(opt.cash!==undefined)S.cash=opt.cash(R);if(opt.chaos)S.rules.chaos=opt.chaos;}finally{window.toast=quiet;}
  return {pops:Object.keys(S.pops).length,links:S.links.length,dem:Math.round(R.demand),srv:Math.round(R.served),under:Object.keys(S.pops).filter(c=>R.cityDem[c]>1&&qlShare(c)<0.95).length,hot:hotPorts().reduce((a,h)=>(a[h.k]=(a[h.k]||0)+1,a),{}),regions:regionsCount(),cash:S.cash};};
// Room where it runs hot, as the intern's orders would: LAG members on transit and exchange ports, routers.
window.qxRoomRef=function(hi=0.85,rounds=8,wait=window.qxWait){const quiet=window.toast;window.toast=()=>{};try{for(let i=0;i<rounds;i++){compute();let n=0;
  for(const t of S.transit){if(t.down>S.day)continue;const u=(R.useT[t.id]||0)/lagCap(PORT[t.tier].g,t.n||1);if(u>hi){n++;if((t.n||1)<LAG_MAX)ACT.lagT({id:t.id,d:1});else if(PORT[t.tier+1]){if(RG[S.pops[t.city].rgen||0].maxP<=t.tier+1)ACT.upRouter({city:t.city,g:12});ACT.buyTransit({city:t.city,net:t.net,tier:t.tier+1});}}}
  for(const c in S.ixp){const cap=ixCap(c);if(cap&&(R.useIx[c]||0)/cap>hi){n++;if((S.ixn&&S.ixn[c]||1)<LAG_MAX)ACT.lagIx({city:c,d:1});else if(PORT[S.ixp[c]+1])ACT.buyIx({city:c,tier:S.ixp[c]+1,signed:true});}}
  for(const c in S.pops)if((R.nodeLoad[c]||0)>(R.nodeCap[c]||1)*hi){ACT.addRouter({city:c});n++;}
  S.day+=wait;if(!n)break;}compute();}finally{window.toast=quiet;}
  return {srv:Math.round(R.served),dem:Math.round(R.demand),under:Object.keys(S.pops).filter(c=>R.cityDem[c]>1&&qlShare(c)<0.95).map(c=>c+':'+qlShare(c).toFixed(2)),hot:hotPorts().map(h=>h.k+':'+h.city+':'+h.u.toFixed(2)).slice(0,8)};};
const qxQuiet=f=>{const q=window.toast;window.toast=()=>{};try{return f();}finally{window.toast=q;}};
// Level 23: each POP on the model and number of routers that draws least for its load, at most 80% full.
window.qxRightSize=()=>qxQuiet(()=>{compute();if(qxWatts()<=QX_W*0.9)return qxWatts();for(const c in S.pops){const p=S.pops[c],L=R.nodeLoad[c]||0,f=(R.nodeCap[c]||1)/(RG[p.rgen||0].cap*(p.routers||1));let best=null;
  for(let g=0;g<RG.length;g++){const m=RG[g];if(m.lvl>lvl()||modelFits(c,g))continue;const n=Math.max(1,Math.ceil(L/(m.cap*f*0.8))),u=L/(m.cap*f*n),w=qxKw(m)*n*(QX_IDLE_P+(1-QX_IDLE_P)*u);if(n<=rMax(c)&&(!best||w<best.w))best={g,n,w};}
  if(!best)continue;if(best.g!==(p.rgen||0))ACT.upRouter({city:c,g:best.g});for(let i=0;i<20&&(p.routers||1)<best.n;i++)ACT.addRouter({city:c});for(let i=0;i<20&&(p.routers||1)>best.n;i++){const r=p.routers;ACT.rmRouter({city:c});if(p.routers===r)break;}}
  S.day+=window.qxWait;compute();return qxWatts();});
// Level 22: hot links get the next size up; of the links nearly idle, only as many go as the test asks (the rest stay as
// backups), quietest first, and never one still being built or down today.
window.qxTidyUp=(rounds=4,wait=window.qxWait)=>qxQuiet(()=>{for(let i=0;i<rounds;i++){compute();const live=S.links.filter(l=>!l.standby&&capOf(l)>0);
  for(const l of live){const u=(R.load[l.id]||0)/capOf(l);if(u>QX_HOT&&LT[l.tier+1])ACT.upLink({id:l.id,tier:l.tier+1});}
  const idle=live.filter(l=>(R.load[l.id]||0)/capOf(l)<QX_IDLE&&!linkDown(l)&&!(l.ready>S.day)&&!(l.day>S.day-30)).sort((a,b)=>(R.load[a.id]||0)/capOf(a)-(R.load[b.id]||0)/capOf(b));
  const extra=idle.length-Math.floor(live.length*QX_IDLE_N*0.5);for(const l of idle.slice(0,Math.max(0,extra))){UI.confirm=l.id;ACT.rmLink({id:l.id});}
  S.day+=wait;}compute();return qxTidy();});
// Level 24: peering fills before transit does, so first every exchange port and PNI that runs full gets a size up (or a
// LAG member) until none does; then transit, which carries what is left, is sized to carry that at about 70%.
window.qxPortsFit=(rounds=14,wait=window.qxWait)=>qxQuiet(()=>{const big=c=>{if(S.pops[c]&&(S.pops[c].rgen||0)!==12)ACT.upRouter({city:c,g:12});};
  const size=g=>{const want=g/0.7;for(let t=0;t<PORT.length;t++)for(let m=1;m<=LAG_MAX;m++)if(PORT[t].g*m*0.95>=want)return {t,m};return {t:PORT.length-1,m:LAG_MAX};};
  for(let i=0;i<rounds;i++){compute();let n=0;
    for(const c of Object.keys(S.ixp)){const cap=ixCap(c);if(!cap||(R.useIx[c]||0)<=cap*0.85)continue;n++;big(ixCity(c));const m=S.ixn&&S.ixn[c]||1;
      if(PORT[S.ixp[c]+1]&&PORT[S.ixp[c]+1].g>=cap*1.5)ACT.buyIx({city:c,tier:S.ixp[c]+1,signed:true});else if(m<LAG_MAX)ACT.lagIx({city:c,d:1});else if(PORT[S.ixp[c]+1])ACT.buyIx({city:c,tier:S.ixp[c]+1,signed:true});}
    for(const p of S.pni)if(pniOn(p)&&(R.usePni[p.id]||0)>lagCap(pniG(p),p.n||1)*0.85){n++;big(p.city);ACT.lagP({id:p.id,d:1});}
    S.day+=wait;if(!n)break;}
  compute();for(const t of S.transit.slice()){const g=R.useT[t.id]||0,f=size(Math.max(g,PORT[0].g*0.5));
    if(f.t>t.tier){big(t.city);ACT.buyTransit({city:t.city,net:t.net,tier:f.t});}for(let k=0;k<6&&t.tier>f.t;k++)ACT.downT({id:t.id});
    for(let k=0;k<8&&(t.n||1)<f.m;k++)ACT.lagT({id:t.id,d:1});for(let k=0;k<8&&(t.n||1)>f.m;k++)ACT.lagT({id:t.id,d:-1});}
  // Then, while the ports are under the mark, the emptiest exchange ports and PNIs give back a size or a member, as long as
  // what they carry still fits under 85%; one that runs full again gets it back and is left alone.
  const kept=new Set();for(let i=0;i<20;i++){compute();if(qxPortUse(qxPorts())>=QX_PORT_LO+0.03)break;let n=0;
    for(const c of Object.keys(S.ixp).filter(c=>!kept.has(c)&&ixCap(c)&&(R.useIx[c]||0)<ixCap(c)*0.35).sort((a,b)=>(R.useIx[a]||0)/ixCap(a)-(R.useIx[b]||0)/ixCap(b)).slice(0,10)){
      const g=R.useIx[c]||0,m=S.ixn&&S.ixn[c]||1,t=S.ixp[c];if(m>1&&g<PORT[t].g*(m-1)*0.8){ACT.lagIx({city:c,d:-1});n++;}else if(t>0&&g<PORT[t-1].g*m*0.8){ACT.downIx({city:c});n++;}else kept.add(c);}
    for(const p of S.pni.filter(p=>pniOn(p)&&!kept.has(p.id)&&(p.n||1)>1&&(R.usePni[p.id]||0)<lagCap(pniG(p),p.n-1)*0.8)){ACT.lagP({id:p.id,d:-1});n++;}
    compute();for(const c of Object.keys(S.ixp))if(ixCap(c)&&(R.useIx[c]||0)>ixCap(c)*QX_PORT_HI){kept.add(c);const m=S.ixn&&S.ixn[c]||1;if(m<LAG_MAX)ACT.lagIx({city:c,d:1});else ACT.buyIx({city:c,tier:S.ixp[c]+1,signed:true});}
    for(const p of S.pni)if(pniOn(p)&&(R.usePni[p.id]||0)>lagCap(pniG(p),p.n||1)*QX_PORT_HI){kept.add(p.id);ACT.lagP({id:p.id,d:1});}
    S.day+=wait;if(!n)break;}
  S.day+=wait;compute();const Q=qxPorts(true);return {n:Q.length,use:+qxPortUse(Q).toFixed(3),full:Q.filter(qxPortOut).map(x=>x.nm+'@'+x.c+':'+x.u.toFixed(2)).slice(0,10)};});
// Level 25: caches with room everywhere.
window.qxCacheUp=()=>qxQuiet(()=>{for(let i=0;i<2;i++){compute();for(const c in S.pops)for(const N of NETS)if(N.cache){ACT.cache({city:c,net:N.id});const xs=S.caches.filter(x=>x.city===c&&x.net===N.id);if(xs.some(x=>(R.useCache[x.id]||0)>=cacheG(x)*0.9))ACT.cacheUp({city:c,net:N.id});}S.day+=window.qxWait;}compute();return qxCache();});
// Level 27: for each hop of the ring still short of two separate paths, two routes that share nothing are planned on
// the map of everything one could build (diversityPossible()'s graph), and every hop of them is built: a POP where
// there is none, a 100G wave over land or on a cable that differs from the other route's.
window.qxPaths=(a,b)=>{diversityPossible(a,b);const M=diversityMap,N=M.adj.length,s=M.ix.get(a),t=M.ix.get(b),CP=new Set(CABLE_PAIRS.flatMap(c=>[CIDX[c.a]*N+CIDX[c.b],CIDX[c.b]*N+CIDX[c.a]])),hit=(skip,r)=>{const m=M.mu&&M.mu[r];return m?m.some(x=>skip.has(x)):skip.has(r);};
  const bfs=skip=>{const prev=new Int32Array(N).fill(-1),pr=new Float64Array(N),q=[s];prev[s]=s;for(let h=0;h<q.length;h++){const u=q[h];if(u===t)break;const L=divRow(M,u,prev);
      for(let k=0;k<L.length;k+=2){const v=L[k];if(L[k+1]>=0&&!CP.has(u*N+v))continue;if(prev[v]<0&&!(skip&&hit(skip,L[k+1]))){prev[v]=u;pr[v]=L[k+1];q.push(v);}}}
    if(prev[t]<0)return null;const hops=[],used=new Set();for(let v=t;v!==s;v=prev[v]){const r=pr[v],m=M.mu&&M.mu[r];if(m)m.forEach(x=>used.add(x));else used.add(r);hops.unshift({a:CITIES[prev[v]].id,b:CITIES[v].id,land:r<0});}return {hops,used};};
  const p1=bfs(null);if(!p1)return null;const p2=bfs(p1.used);return p2?[p1.hops,p2.hops]:null;};
window.qxBuildPaths=pairs=>qxQuiet(()=>{const pop=c=>{if(S.pops[c])return true;ACT.buildPop({city:c});if(!S.pops[c])return false;ACT.upRouter({city:c,g:4});
    const nt=NETS.filter(x=>x.price&&sellsAt(x,c)).sort((x,y)=>x.price*netMult(x,c)-y.price*netMult(y,c)||(x.id<y.id?-1:1))[0];if(nt)ACT.buyTransit({city:c,net:nt.id,tier:1});return true;};
  const up=x=>{if(!S.pops[x])return;if(RG[S.pops[x].rgen||0].ports<40&&RG[12].lvl<=lvl())ACT.upRouter({city:x,g:12});for(let k=0;k<3&&portsUsed(x)>=portsMax(x)-2;k++)ACT.addRouter({city:x});};// room for one more port
  for(let r=0;r<3;r++){compute();qlHubs();const bad=pairs().filter(x=>!x.ok);if(!bad.length)break;
    for(const x of bad){const P=qxPaths(x.a,x.b);if(!P)continue;const used=new Set(),mine=new Set();
      // The first route as planned; the second on cables and links that share no risk with what the first one rides.
      const pick=(h,avoid)=>{const on=l=>l.a===h.a&&l.b===h.b||l.a===h.b&&l.b===h.a;
        if(h.land){const l=S.links.find(l=>on(l)&&!l.cable&&!l.sub&&!mine.has(l.id));if(l)return l;UI.via='land';}
        else{const c=CABLE_PAIRS.filter(c=>(c.a===h.a&&c.b===h.b||c.a===h.b&&c.b===h.a)&&!(c.units||[c.cid]).some(u=>avoid.has(u))).sort((p,q)=>p.km-q.km)[0];if(!c)return null;
          const l=S.links.find(l=>on(l)&&l.cable===c.cid);if(l)return l;UI.via=c.cid;}
        const n0=S.links.length;UI.route=null;openLinkModal(h.a,h.b);ACT.buildLink({tier:1});closeModal();return S.links.length>n0?S.links[S.links.length-1]:null;};
      P.forEach((hops,i)=>{for(const h of hops){if(!pop(h.a)||!pop(h.b))continue;up(h.a);up(h.b);const l=pick(h,i?used:new Set());if(!l)continue;
        if(!i){mine.add(l.id);for(const u of srlgsOf(l))used.add(u);}}});}
    UI.via=null;S.day+=window.qxWait;}
  compute();qlHubs();return pairs().filter(x=>!x.ok).map(x=>x.a+'-'+x.b);});
window.qxMeshUp=()=>qxBuildPaths(qxMesh);
// Level 31: a POP with broadband and its own transit in the biggest city of zones still missing, one more than asked.
window.qxZonesUp=()=>qxQuiet(()=>{const Z=qxZones();for(const c of qxOpen().filter(c=>CITY_LL[c.id]&&!cnCity(c.id)).sort((a,b)=>b.P-a.P)){const z=qxZone(c.id);if(Z.size>QX_TZ)break;if(Z.has(z)||S.pops[c.id])continue;Z.add(z);
  ACT.buildPop({city:c.id});if(!S.pops[c.id])continue;ACT.launchBB({city:c.id});S.pops[c.id].bb.d=eyeP(c.id);ACT.upRouter({city:c.id,g:4});
  const nt=NETS.filter(x=>x.price&&sellsAt(x,c.id)).sort((x,y)=>x.price*netMult(x,c.id)-y.price*netMult(y,c.id)||(x.id<y.id?-1:1))[0];if(nt)ACT.buyTransit({city:c.id,net:nt.id,tier:1});}
  S.day+=window.qxWait;compute();return {n:qxZones().size,miss:[...new Set(qxOpen().filter(c=>CITY_LL[c.id]).map(c=>qxZone(c.id)))].filter(z=>!qxZones().has(z))};});

// Level 28: the biggest cities still without a POP get one, with broadband and transit.
window.qxBigUp=()=>qxQuiet(()=>{compute();for(const c of qxBig()){if(qxGood(c))continue;if(!S.pops[c])ACT.buildPop({city:c});if(!S.pops[c])continue;if(!S.pops[c].bb)ACT.launchBB({city:c});S.pops[c].bb.d=eyeP(c);if((S.pops[c].rgen||0)!==12)ACT.upRouter({city:c,g:12});if(S.transit.some(t=>t.city===c))continue;
  const nt=NETS.filter(x=>x.price&&sellsAt(x,c)).sort((x,y)=>x.price*netMult(x,c)-y.price*netMult(y,c)||(x.id<y.id?-1:1))[0];if(nt)ACT.buyTransit({city:c,net:nt.id,tier:3});
  const near=Object.keys(S.pops).filter(b=>b!==c&&!noTalk(c,b)).sort((x,y)=>kmBetween(c,x)-kmBetween(c,y)).slice(0,2);for(const b of near){UI.via=null;UI.route=null;openLinkModal(c,b);ACT.buildLink({tier:4});closeModal();}}
  S.day+=window.qxWait;compute();return qxBig().filter(c=>!qxGood(c));});
// The days themselves, until the level moves or max days pass.
// The days themselves, until the level moves or max days pass; keep() is what the player looks after once a week.
window.qxDays=(max,keep)=>{const l0=S.lvl;let d=0;for(;d<max&&S.lvl===l0;d++){if(keep)keep();dayTick();closeModal();}return d;};
// The moves a careful player makes for each test, and how many days the test may then take.
// After the last year: a city that a paper test says would suffer gets a link to the nearest POP that is neither the
// dark metro nor behind the cut cable, so the test passes when it comes round again.
window.qxBackup=()=>qxQuiet(()=>{for(const k of qxKeys('last')){const t=qxRes(k);if(!t||!t.b.length||!qxFresh(k))continue;const {c:dark,u}=qxSplit(k.includes(':')?k:k);
    for(const h of t.b){const near=Object.keys(S.pops).filter(x=>x!==h&&x!==dark&&!t.b.includes(x)&&!noTalk(h,x)).sort((a,b)=>kmBetween(h,a)-kmBetween(h,b));
      for(const x of near.slice(0,6)){const n0=S.links.length;for(const y of [h,x])if((S.pops[y].rgen||0)!==12)ACT.upRouter({city:y,g:12});UI.via=null;UI.route=null;openLinkModal(h,x);ACT.buildLink({tier:4});closeModal();
        const l=S.links[S.links.length-1];if(S.links.length===n0)continue;if(u&&linkUnits(l).includes(u)){UI.confirm=l.id;ACT.rmLink({id:l.id});continue;}break;}}
    delete S.qx.m[k];if(!k.includes(':'))delete S.ql.m[k];}compute();});
// Before the last year: a generator, a second router and a second transit network at every POP.
window.qxHarden=()=>qxQuiet(()=>{for(const c of Object.keys(S.pops)){const p=S.pops[c];if(!p.gen)ACT.addGen({city:c});if((p.routers||1)<2)ACT.addRouter({city:c});
  const have=S.transit.filter(t=>t.city===c);if(have.length<2){const nt=NETS.filter(x=>x.price&&sellsAt(x,c)&&!have.some(t=>t.net===x.id)).sort((x,y)=>x.price*netMult(x,c)-y.price*netMult(y,c)||(x.id<y.id?-1:1))[0];
    if(nt){const t0=have[0];ACT.buyTransit({city:c,net:nt.id,tier:t0?t0.tier:1});const t=S.transit.find(t=>t.city===c&&t.net===nt.id);if(t&&t0)for(let k=1;k<(t0.n||1);k++)ACT.lagT({id:t.id,d:1});}}}
  S.day+=window.qxWait;compute();});
window.QX_MOVES={
  flood:[null,80],sea:[null,40],land:[null,40],two:[null,40],
  drill:[()=>{for(const c of qlTop())ACT.addGen({city:c});for(const c of qlTop().slice(0,QX_DRILL)){ACT.mkDrill({city:c,cost:mkDrillCost()});closeModal();for(let i=0;i<12&&S.monkey.dr;i++){dayTick();closeModal();}}return Object.keys(S.qx.dr).length;},10],
  tidy:[()=>qxTidyUp(),40],watts:[()=>qxRightSize(),10],port:[()=>qxPortsFit(),40],cache:[()=>qxCacheUp(),10],
  lean:[()=>{for(let i=0;i<4&&!qxLeanNow();i++){qxCacheUp();qxRightSize();qxTidyUp();qxPortsFit();}return qxLeanNow();},150,()=>{if(!qxLeanNow()){qxPortsFit(1,0);qxTidyUp(1,0);}}],
  mesh:[()=>qxMeshUp(),10],reach:[()=>{const r=qxBigUp();qxRoomRef();return qxBig().filter(c=>!qxGood(c));},10],
  // Level 29: a cable of your own from Lisbon to New York (two years at sea), then two channels lit on it.
  cable:[()=>{const has=S.links.find(l=>l.cs&&(l.a==='lis'&&l.b==='nyc'||l.a==='nyc'&&l.b==='lis'));if(!has){for(const c of ['lis','nyc'])if(!S.pops[c])ACT.buildPop({city:c});UI.pending={a:'lis',b:'nyc'};UI.seaDesign='standard';ACT.orderCable();closeModal();S.day+=window.qxWait*8;}
    const l=S.links.find(l=>l.cs&&(l.a==='lis'&&l.b==='nyc'||l.a==='nyc'&&l.b==='lis'));if(l&&!(l.ready>S.day))for(const o of ['tp16','tp32'])if(!(l.ch||[]).includes(o))ACT.addCh({id:l.id,o});compute();return Math.round(qxCable());},760],
  // Level 30: POPs at the three antenna sites (broadband, transit, room), then two separate paths between each two.
  dsn:[()=>{for(const c of QX_DSN){if(!S.pops[c])ACT.buildPop({city:c});if(!S.pops[c])continue;if((S.pops[c].rgen||0)!==12)ACT.upRouter({city:c,g:12});if(!S.pops[c].bb)ACT.launchBB({city:c});S.pops[c].bb.d=Math.max(S.pops[c].bb.d,eyeP(c));
      if(!S.transit.some(t=>t.city===c)){const nt=NETS.filter(x=>x.price&&sellsAt(x,c)).sort((x,y)=>x.price*netMult(x,c)-y.price*netMult(y,c)||(x.id<y.id?-1:1))[0];if(nt)ACT.buyTransit({city:c,net:nt.id,tier:3});}}
    S.day+=window.qxWait;qxRoomRef(0.85,2,window.qxWait);return qxBuildPaths(qxDsn);},10],
  tz:[()=>{const r=qxZonesUp();qxRoomRef();return qxZones().size;},10],
  // Level 32: room until nearly everything is served, then the year; a year lost is started again once the room is back.
  last:[()=>{qxHarden();qxRoomRef(0.8,4,window.qxWait);ACT.qxYear();return !!S.qx.y;},900,()=>{if(S.day%7)return;qxRoomRef(0.8,1,0);if(S.qx.yd)qxBackup();else if(!S.qx.y&&R.served>=R.demand*QX_SRV)ACT.qxYear();}],
};
// With real money (qxReal): every move is tried again each week while the level waits, orders take their days, the
// own cable is paid for at its price and waits its two years at sea.
window.QX_REAL={
  cable:()=>QX_MOVES.cable[0](),
};
window.qxClimb=function(top=32,real=false){const log=[];S.lvl=16;qxMorning(S.day);
  while(S.lvl<top){const L=S.lvl,k=qlKind(),[mv0,max,keep0]=QX_MOVES[k],at=qlOk(L),mv=real&&QX_REAL[k]||mv0;let m=null;
    // With real money a move is tried again each week only while its test fails today; the season keeps to its upkeep.
    const keep=real?()=>{if(keep0)keep0();if(mv&&k!=='lean'&&S.day%7===0&&(QX_RUNS[k]?!qxNow(k):!!QX_REAL[k]))qxQuiet(mv);}:keep0;
    try{m=mv?mv():null;}catch(e){log.push(`ERR ${k} ${e.message}`);break;}const d=qxDays(real?Math.max(max*8,240):max,keep);log.push(`${L}->${S.lvl} ${k} arrivalOk=${at} move=${JSON.stringify(m)} days=${d}`+(real?` cash=${Math.round(S.cash/1e6)}M`:''));if(S.lvl===L)break;}
  return log;};
