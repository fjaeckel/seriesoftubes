/* ---------- Wholesale: the transit policy, Tier 1 held, Tier 1 tenders ----------
   Everything here asks txOn() first: a classic game keeps "no transit at all" as its Tier 1 and never steps transit.
   The NOC intern carries the transit setting (S.tx.pp.tr) out inside its transit order (tpDay(), 95-standing-orders.js):
   backup first, then under Go transit-free cancelled, two cities a week, each watched and put back where service falls.
   Tier 1 is a state held for a month with a fortnight's grace (S.tx.t1, t1Day()); while it is held, ministries, banks
   and exchanges offer tenders only a Tier 1 may sign (t1bDay()). Nothing here draws from the random stream. */
// The intern's pace: at most TP_N cities a week, served at TP_SF with no incident near; a watch of TP_WATCH days in
// which TP_BAD days in a row under TP_SF put the step back; waits of TP_WAIT days doubling to a year; transit back
// where a city without working transit stays under TP_CUST for TP_LOW_D days (under TP_LOW while an incident is near:
// the repair ends that). TP_CUST and TP_REACH are where customers start to lose patience (dayPost()): the service and
// the share of the internet reached. Backup transit is bought TP_PREP days before a network goes dark, for TP_ROOM
// times what only transit will then reach.
const TP_N=2,TP_SF=0.97,TP_WATCH=14,TP_BAD=2,TP_WAIT=60,TP_CUST=0.95,TP_LOW=0.9,TP_LOW_D=3,TP_REACH=0.99,TP_PREP=7,TP_ROOM=1.2;
// Tier 1 held: at most T1_TX of the traffic leaving the network over transit, T1_SF of it served; a city is
// transit-free at T1_CITY of what leaves there, or under 1 Gbps.
const T1_TX=0.02,T1_SF=0.97,T1_CITY=0.05;
/* Tier 1 tenders: $T1B_RATE a Gbps, the first T1B_FIRST
   days after Tier 1 is first held, then every T1B_EVERY, one open at a time (T1B_DAYS to answer), at most T1B_MAX signed;
   a T1B_CURE-day cure once Tier 1 is lost. The first T1B_GOV names are ministries and a fund (any city); the rest are
   banks and exchanges, which pick a trading city (T1B_FIN). One more requirement from T1B_REQ, by hash. */
const T1B_RATE=350,T1B_MAX=6,T1B_CURE=90,T1B_DAYS=30,T1B_FIRST=[7,30],T1B_EVERY=[45,90],T1B_GOV=4,
  T1B_FIN=['nyc','chi','lon','fra','tok','sin','hkg','ams','ash'],T1B_REQ=['gen','routers','scrubbed'];
// The kind: IP transit for the buyer's own network, only from a held Tier 1; never in the offer bag, the sales desk or a
// specialist's spots, and only in a Wholesale game (bizKindOn()). Ministries and a fund first, then banks and exchanges.
Object.assign(BIZ_T,{tender:{l:tr('businesses.tier_1_tender'),opts:[10,40,100,200],rate:T1B_RATE,t1:true,names:['Ministry of Silly Packets','Department of Redundancy Department','Federal Bureau of Bandwidth','Sovereign Wealth Fund of Bitstan','Central Bank of Packetland','Reserve Bank of Routing','Too Big to Fail Savings & Loan','Bourse de Bits','The Ticker Tape Ex-Change','Bull & Bear Market Data']}});

// ---------- The transit policy ----------
// Neighbours by any link, a cut one too: a cut is the incident next door.
function tpAdj(){const m={};for(const l of S.links){if(l.a===l.b)continue;(m[l.a]||(m[l.a]=new Set())).add(l.b);(m[l.b]||(m[l.b]=new Set())).add(l.a);}return m;}
// The cities an open incident touches: its city, or both ends of its link.
function tpIncs(){const s=new Set(),d=S.day;for(const i of S.inc){if(!(i.until>d))continue;const o=incOpen(i);if(!o)continue;
  if(o.a==='city')s.add(o.v);else if(o.a==='link'){const l=S.links.find(x=>x.id===o.v);if(l){s.add(l.a);s.add(l.b);}}}return s;}
const tpNear=(c,adj,inc)=>inc.has(c)||[...(adj[c]||[])].some(x=>inc.has(x));
// Two working links to two other POPs that share no trench (srlgsOf(), the redundancy panel's rule): with one, the first cut ends it.
function tpTwo(c){const ls=[];for(const l of S.links)if((l.a===c||l.b===c)&&l.a!==l.b&&!linkDown(l)){const o=l.a===c?l.b:l.a;if(S.pops[o])ls.push([o,srlgsOf(l)]);}
  for(let i=0;i<ls.length;i++)for(let j=i+1;j<ls.length;j++)if(ls[i][0]!==ls[j][0]&&!ls[j][1].some(r=>ls[i][1].includes(r)))return true;return false;}
// What could carry a city's transit traffic instead: the spare on its PNIs, exchange ports and the links leaving it.
function tpRoom(c){const d=S.day,sp=(cap,u)=>Math.max(0,cap-(u||0));let x=0;
  for(const p of S.pni)if(p.city===c&&pniOn(p)&&!txDark(p.net))x+=sp(liveCap(pniG(p),c,p.site,p.n),R.usePni[p.id]);
  for(const k in S.ixp)if(ixCity(k)===c&&!(S.ev.ixdown&&S.ev.ixdown[k]>d))x+=sp(ixCap(k),R.useIx[k]);
  for(const l of S.links)if((l.a===c||l.b===c)&&!linkDown(l))x+=sp(capOf(l),R.load[l.id]);
  return x;}
// A city's transit peak (each port's highest day of the last n, t.hist), and what it carries today.
const tpPeak=(ts,n=30)=>ts.reduce((a,t)=>a+Math.max(0,...(t.hist||[]).slice(-n)),0);
const tpUse=ts=>ts.reduce((a,t)=>a+(R.useT[t.id]||0),0);
const tpCarry=ts=>ts.some(t=>t.pref!=='low'&&!(t.down>S.day));
/* Why a city may not step now ('' when it may): watched or waiting, it or a city next door served under TP_SF (the
   watch counts them all, so a neighbour already under would put the step back at once), an incident near, a PNI here
   with a network that has given notice (it goes dark soon), one link or two in one trench, or too little room for the
   order's headroom times its transit peak (for the cancel step, the last week's: its backup ports have carried next to
   nothing since the watch passed). */
function tpWhy(c,ts,adj,inc,cancel,xh){const x=S.tx.tw[c],d=S.day;
  if(x&&x.w>d)return 'watch';if(x&&x.b>d)return 'wait';if(cancel&&ts.some(termLeft))return 'term';// Fine Print: the policy never pays a termination fee
  if(sfBiz(R,c)<TP_SF)return 'sf';
  for(const y of adj[c]||[])if(S.pops[y]&&sfBiz(R,y)<TP_SF)return 'nb';
  if(tpNear(c,adj,inc))return 'inc';if(S.pni.some(p=>p.city===c&&txNotice(p.net)))return 'notice';if(!tpTwo(c))return 'two';
  if(tpRoom(c)<xh*(cancel?tpPeak(ts,7):tpPeak(ts)))return 'room';return '';}
// The cities that may step now, the least transit traffic first: [city, its ports, a backup step (else a cancel)].
function tpCands(v,cs,adj,inc){const xh=opsP('transit','x'),L=[];
  for(const c of cs){const ts=S.transit.filter(t=>t.city===c);if(!ts.length)continue;const up=ts.some(t=>t.pref!=='low');
    // Under Go transit-free the last transit goes only while everyone is reached without it.
    if(!up&&(v!=='free'||!(R.reachNT>0.999)))continue;if(!tpWhy(c,ts,adj,inc,!up,xh))L.push([c,ts,up,tpUse(ts)]);}
  return L.sort((a,b)=>a[3]-b[3]||(a[0]<b[0]?-1:1));}
// The smallest port the city's router takes that carries g Gbps, else its biggest.
const tpTier=(c,g)=>{const ok=PORT.map((P,i)=>i).filter(i=>portShown(i)&&portOk(c,i));return ok.find(i=>PORT[i].g>=g)??ok.at(-1);};
/* Buys a port in city c for g Gbps, from the order's provider. "Two upstreams" holds with no transit at all and with two,
   never with one, so from none the order would refuse every seller while customers wait: the policy then buys a second,
   small port from somebody else with the first, or nothing while the money or the router's ports are not enough for both. */
const tpLone=()=>new Set(S.transit.map(t=>t.net)).size<2&&S.biz.some(b=>(b.reqs||[]).includes('twoup'));
function tpProv(c){if(!tpLone())return opsProv(c);const has=S.transit.length?S.transit[0].net:null,per=n=>transitPerG(n,c,premOnlyAt(n,c)),pv=opsP('transit','prov'),
  L=NETS.filter(n=>n.id!==has&&sellsAt(n,c)&&opsTransitOk(n,c,['nocog'])).sort((a,b)=>(b.id===pv)-(a.id===pv)||per(a)-per(b));return L.length>(has?0:1)?L[0]:null;}
function tpBuy(X,c,g){const j=tpLone()&&!S.transit.length?tpTier(c,0):undefined;
  const buy=(n,g,j)=>{const i=n?tpTier(c,g):undefined;if(i===undefined||j!==undefined&&!portRoom(c,PORT_SLOT(i)+PORT_SLOT(j)))return false;
    if(!X.can('transit',PORT[i].setup+(j===undefined?0:PORT[j].setup))){X.did('tpcash',c);return false;}return X.pay('transit',()=>ACT.buyTransit({city:c,net:n.id,tier:i}));};
  if(!buy(tpProv(c),g,j))return false;if(tpLone())buy(tpProv(c),0);return true;}
// Put a step back (the watch caught it, or service fell): backup ports to normal, or a port bought again at the provider
// setting, sized to the peak it carried, within the order's budget and over the cash floor. Then the city waits.
function tpBack(X,c,ts){const W=S.tx.tw,x=W[c]||(W[c]={w:0,b:0,f:0}),d=S.day,tp=ts.filter(t=>t.tp);
  if(tp.length)for(const t of tp){t.pref='normal';delete t.tp;}
  else if(!tpCarry(ts)){if(!tpBuy(X,c,Math.max(x.g||0,(R.cityDem[c]||0)-(R.citySrv[c]||0))))return false;delete x.g;}
  x.f=Math.min(8,(x.f||0)+1);x.b=d+Math.min(365,TP_WAIT*2**(x.f-1));x.w=0;x.u=0;X.did('tpput',c);return true;}
/* A big network that goes dark (48-peering-disputes.js) takes its customers' networks with it, and without transit nobody
   reaches them: every internet customer minds, in every city. So while a notice is about to run out, or a network is
   dark, the policy keeps enough transit for what nothing else reaches: backup ports (tp), first where the lost PNIs are,
   which the weekly steps cancel again once all is reached without them. True while that is so. */
function tpCover(X,cs,d){const M=S.tx.m,soon=[];let dark=false;
  for(const id in M){const e=M[id];if(!NET[id]||!txDisW(e.gw))continue;if(txDark(id))dark=true;else if(e.ga>d&&e.ga-d<=TP_PREP)soon.push(id);}
  if(!dark&&!soon.length)return false;
  const lost=new Set(NETS.filter(n=>!n.fed&&!R.nt[n.id]).map(n=>n.id)),sum=()=>[...lost].reduce((a,id)=>a+(R.demTo[id]||0),0),now=sum();
  if(soon.length){const ga=soon.map(id=>M[id].ga);for(const id of txPrev(()=>{for(const id of soon)M[id].ga=d;},()=>{soon.forEach((id,i)=>{M[id].ga=ga[i];});}).ids)lost.add(id);}
  if([...lost].reduce((a,id)=>a+(NSH[id]||0),0)<1-TP_REACH)return false;
  // What the ports there are can take of it: their room, less what they carry for networks reached another way too.
  const cap=t=>t.down>d?0:liveCap(PORT[t.tier].g,t.city,t.site,t.n);
  let need=sum()*TP_ROOM+Math.max(0,tpUse(S.transit)-now)-S.transit.reduce((a,t)=>a+cap(t),0);if(!(need>0))return true;
  const w={};for(const p of S.pni)if(lost.has(p.net))w[p.city]=(w[p.city]||0)+pniG(p)*(p.n||1);
  const L=cs.filter(c=>!S.transit.some(t=>t.city===c)).sort((a,b)=>(w[b]||0)-(w[a]||0)||(R.citySrv[b]||0)-(R.citySrv[a]||0));
  for(const c of L){if(!(need>0)||X.broke.has('transit'))break;if(!tpBuy(X,c,need))continue;
    for(const t of S.transit)if(t.city===c){t.pref='low';t.tp=1;need-=cap(t);}X.did('tpput',c);}
  return true;}
/* The intern's part of the transit order, every day it runs: watches and falls, then once a week the steps. Without a
   hired intern (or with the transit order off) this never runs: nothing moves. Keep puts back what the policy moved. */
function tpDay(X){if(!txOn())return;const v=S.tx.pp.tr,d=S.day,W=S.tx.tw;
  if(v==='keep'){if(S.transit.some(t=>t.tp))tpKeep();return;}
  if(!R||!R.useT)return;const adj=tpAdj(),inc=tpIncs(),cs=opsPops('transit'),cov=tpCover(X,cs,d);
  for(const c of cs){const x=W[c],ts=S.transit.filter(t=>t.city===c);
    if(x&&!(x.w>d)&&!(x.b>d)&&!x.f&&!x.u&&!x.g){delete W[c];continue;}// a watch passed, nothing to remember
    // The watch: the city or a neighbour under TP_SF two days in a row puts the step back.
    if(x&&x.w>d){x.u=[c,...(adj[c]||[])].some(y=>S.pops[y]&&sfBiz(R,y)<TP_SF)?(x.u||0)+1:0;if(x.u>=TP_BAD)tpBack(X,c,ts);continue;}
    // A city the policy took transit from, with none that carries, that customers start to leave: transit back.
    const near=tpNear(c,adj,inc);if(tpCarry(ts)||!(ts.some(t=>t.tp)||x&&x.g)||sfBiz(R,c)>=(near?TP_LOW:TP_CUST)){if(x&&x.u)x.u=0;continue;}
    const y=x||(W[c]={w:0,b:0,f:0});y.u=Math.min(9,(y.u||0)+1);if(y.u<TP_LOW_D)continue;
    // A held Tier 1 rides out an incident while its grace lasts: the repair ends it, not transit.
    if(isTier1()&&near)continue;
    tpBack(X,c,ts);}
  if(d%7)return;
  // No port is cancelled while the policy keeps some for a network that is dark, or soon will be.
  for(const [c,ts,up] of tpCands(v,cs,adj,inc).filter(x=>x[2]||!cov).slice(0,TP_N)){const x=W[c]||(W[c]={w:0,b:0,f:0});x.w=d+TP_WATCH;x.u=0;
    if(up){for(const t of ts)if(t.pref!=='low'){t.pref='low';t.tp=1;}X.did('tpb',c);}
    else{x.g=Math.round(tpPeak(ts));for(const t of ts)ACT.cancelTransit({id:t.id,ok:1});X.did('tpc',c);}}}
// Back to Keep: every port the policy moved is normal again (a preference set by hand has no tp and stays); the
// watches end, the waits and failures stay with their cities.
function tpKeep(){for(const t of S.transit)if(t.tp){t.pref='normal';delete t.tp;}const W=S.tx.tw;
  for(const c in W){const x=W[c];x.w=0;delete x.u;delete x.g;if(!(x.b>S.day)&&!x.f)delete W[c];}}
/* The card's transit row, one entry in the policy card's registry (TX_POL, 49-paid-peering.js): the three
   choices with one line each, who carries it out, and the preview: the cities that could step now and the transit bill
   they carry, or the ports Keep puts back. The setting changes only S.tx.pp.tr; Keep then restores the ports (fx). */
const TP_L={keep:[N_('transit_policy.keep'),N_('transit_policy.keep_d')],backup:[N_('transit_policy.backup'),N_('transit_policy.backup_d')],free:[N_('transit_policy.free'),N_('transit_policy.free_d')]};
function tpNote(){const v=S.tx.pp.tr;
  if(!opsHired())return `<p class="why">${tr('transit_policy.no_intern')}</p><div class="btns">${btn(tr('ops.ops'),'opsOpen',{},'ghost sm')}</div>`;
  let h=`<p class="meta">${S.ops.on.transit?tr('transit_policy.by_intern',{name:esc(opsName()),n:TP_N}):tr('transit_policy.order_off')}</p>`;
  if(v==='free'&&opsP('ports','x')<2)h+=`<p class="meta">${tr('transit_policy.headroom_tip')}</p>`;return h;}
function tpPrev(V){const v=S.tx.pp.tr;if(!R||!R.useT)return;
  if(v==='keep'){const n=S.transit.filter(t=>t.tp).length;if(n)V.note.push(trn('transit_policy.prev_keep',n));return;}
  const L=tpCands(v,Object.keys(S.pops),tpAdj(),tpIncs());
  if(!L.length)V.note.push(v==='free'&&!(R.reachNT>0.999)&&S.transit.length&&S.transit.every(t=>t.pref==='low')?tr('transit_policy.prev_reach'):tr('transit_policy.prev_none',{p:pct(TP_SF)}));
  else{const pk=t=>Math.max(0,...(t.hist||[])),mo=realEco()?txSaved(L.flatMap(([,ts])=>ts.map(t=>[t,pk(t),pk(t)]))):L.reduce((a,[,ts])=>a+ts.reduce((s,t)=>s+transitMo(t,pk(t)),0),0);
    V.note.push(trn('transit_policy.prev_step',L.length,{mo:fmt$(mo),list:esc(L.slice(0,3).map(x=>CITY[x[0]].name).join(', '))}));}
  if(!opsHired())V.note.push(tr('transit_policy.no_intern'));}
TX_POL.tr={o:50,t:N_('transit_policy.row'),vals:TX_TR,nm:v=>tr(TP_L[v][0]),
  row:ta=>{if(!txOn())return null;const v=S.tx.pp.tr;return {s:tr(TP_L[v][0]),h:txSeg('tr',TX_TR,x=>tr(TP_L[x][0]),ta)+`<p class="meta">${tr(TP_L[v][1])}</p>`+tpNote()};},
  prev:V=>tpPrev(V),fx:()=>{if(S.tx.pp.tr==='keep')tpKeep();}};
// The city panel's line: what the policy does with this city's transit, and what it waits for.
function tpCityLine(c){if(!txOn()||S.tx.pp.tr==='keep'||!S.pops[c]||!R||!R.useT)return '';const x=S.tx.tw[c],d=S.day,ts=S.transit.filter(t=>t.city===c);let t;
  if(x&&x.w>d)t=tr('transit_policy.city_watch',{date:dateStr(x.w)});else if(x&&x.b>d)t=tr('transit_policy.city_wait',{date:dateStr(x.b)});
  else if(!ts.length)t=x&&x.g?tr('transit_policy.city_free',{p:pct(TP_CUST),n:TP_LOW_D}):'';
  else{const up=ts.some(t=>t.pref!=='low');
    if(!up&&S.tx.pp.tr!=='free')t=ts.some(t=>t.tp)?tr('transit_policy.city_backup'):'';
    else if(!up&&!(R.reachNT>0.999))t=tr('transit_policy.city_reach');
    else{const xh=opsP('transit','x'),w=tpWhy(c,ts,tpAdj(),tpIncs(),!up,xh);
      t=w==='term'?tr('transit_policy.city_term',{date:dateStr(Math.max(...ts.map(t=>t.tEnd||0)))}):w==='two'?tr('transit_policy.city_two'):w==='room'?tr('transit_policy.city_room',{x:xh+'×',g:fmtG(tpPeak(ts))}):w==='sf'?tr('transit_policy.city_sf',{p:pct(TP_SF)}):w==='nb'?tr('transit_policy.city_nb',{p:pct(TP_SF)}):w==='notice'?tr('transit_policy.city_notice'):w==='inc'?tr('transit_policy.city_inc'):tr('transit_policy.city_next');}}
  return t?`<p class="why">${t}</p>`:'';}

// ---------- Tier 1 held ----------
// Transit's share of what leaves the network: caches, PNIs, exchanges and transit (layer-2 circuits are not IP).
function txTShare(){const e=(R&&R.egT)||{},a=(e.c||0)+(e.p||0)+(e.ix||0)+(e.t||0);return a>0?Math.max(0,e.t||0)/a:0;}
const t1PniOk=n=>!txDark(n.id)&&S.pni.some(p=>p.net===n.id&&pniOn(p));
const t1Sf=()=>R&&R.demand>0?R.served/R.demand:1;
// Today's check: every Tier 1 over a lit PNI that is not dark, everyone reached without transit, little transit, good service.
function t1Today(){return !!R&&t1Need().every(t1PniOk)&&R.reachNT>0.999&&txTShare()<=T1_TX&&t1Sf()>=T1_SF;}
// Held: a month of days that held, and no more than the grace missed in a row since.
const t1Held=()=>{const t=S&&S.tx&&S.tx.t1;return !!t&&t.r>=T1_HOLD&&t.m<=T1_GRACE;};
/* Once at the day's end, in dayTick(): a day that holds counts towards the month and clears the misses; one that
   does not adds a miss, and past the grace both start again. The win is the goal t1 reading isTier1() (checkGoals()). */
function t1Day(d){if(!txOn()||!R)return;const t=S.tx.t1,was=t1Held();
  if(t1Today()){t.r=Math.min(T1_HOLD,t.r+1);t.m=0;}else if(++t.m>T1_GRACE){t.r=0;t.m=0;}
  const now=t1Held();if(was&&!now)t1Lost(d);else if(now&&!was&&t.l)t1Back();}
// The cities that still send traffic over transit, the most first: over T1_CITY of what leaves there and 1 Gbps or more.
// Worked out only when a panel or the agent asks.
function t1Cities(){if(!R||!R.useT)return [];const m={},add=(c,k,v)=>{if(v>0&&m[c])m[c][k]+=v;};
  for(const t of S.transit){const u=R.useT[t.id]||0;if(u>0)(m[t.city]||(m[t.city]={c:t.city,g:0,all:0})).g+=u;}
  for(const p of S.pni)add(p.city,'all',R.usePni[p.id]||0);for(const k in S.ixp)add(ixCity(k),'all',R.useIx[k]||0);for(const y of S.caches)add(y.city,'all',R.useCache[y.id]||0);
  return Object.values(m).filter(x=>x.g>=1&&x.g>T1_CITY*(x.g+x.all)).sort((a,b)=>b.g-a.g||(a.c<b.c?-1:1));}
const t1Pc=v=>new Intl.NumberFormat(LANG,{style:'percent',maximumFractionDigits:1}).format(v);
const t1List=(l,n=3)=>l.slice(0,n).join(', ')+(l.length>n?' '+tr('hot_ports_and_rank.and_n_more',{n:l.length-n}):'');
// Why not Tier 1 (or the grace left while it is), every part still missing with its numbers: clauses for "Because …".
function t1WhyTx(){const t=S.tx.t1,out=[],miss=t1Need().filter(n=>!t1PniOk(n));
  if(miss.length)out.push(tr('hot_ports_and_rank.no_pni_with_list',{list:miss.map(n=>esc(n.name)).join(', ')}));
  if(!(R.reachNT>0.999))out.push(tr('tier1.only_transit_reaches',{list:t1List(ntLost().map(n=>esc(n.name)))}));
  const sh=txTShare();if(sh>T1_TX){const cs=t1Cities(),v={p:t1Pc(sh),g:fmtG(R.egT.t||0),max:t1Pc(T1_TX)};
    out.push(cs.length?trn('tier1.cities_left',cs.length,{...v,list:t1List(cs.map(x=>esc(CITY[x.c].name)))}):tr('tier1.share_left',v));}
  const sf=t1Sf();if(sf<T1_SF)out.push(tr('tier1.serves',{p:t1Pc(sf),need:pct(T1_SF)}));
  if(t1Held()){if(t.m)out.push(trn('tier1.grace_left',T1_GRACE-t.m));}
  else if(!out.length)out.push(trn('tier1.in_n_days',T1_HOLD-t.r,{r:t.r,h:T1_HOLD}));
  else if(t.r)out.push(tr('tier1.paused',{r:t.r,h:T1_HOLD,m:t.m,g:T1_GRACE}));
  return out.join('; ');}

// ---------- Tier 1 tenders ----------
const t1bIs=x=>!!x&&!!BIZ_T[x.type]&&!!BIZ_T[x.type].t1;
// The requirement "only signs with a Tier 1 carrier": met while Tier 1 is held, and through the cure after it is lost
// (the customers leave at the end of its last day, t1bDay(), so the day's mood check never counts it against them).
const t1Holds=()=>txOn()&&(t1Held()||S.tx.t1.l>0&&S.day<=S.tx.t1.l+T1B_CURE);
const t1Cure=()=>txOn()&&!t1Held()&&S.tx.t1.l>0&&S.day<=S.tx.t1.l+T1B_CURE;
// The day the label goes: an open tender is withdrawn, and the tender customers are told once when they re-tender.
function t1Lost(d){S.tx.t1.l=d;S.offers=S.offers.filter(o=>!t1bIs(o));const bs=S.biz.filter(t1bIs);if(!bs.length)return;
  ntc('cust',tr('tier1.lost_tenders',{list:bs.map(b=>esc(b.name)).join(', '),date:dateStr(d+T1B_CURE)}),'bad',[{l:tr('common.open'),act:'taOpen',args:{}}]);}
// Won back within the cure: it is over, and they stay.
function t1Back(){S.tx.t1.l=0;const n=S.biz.filter(t1bIs).length;if(n)ntc('cust',trn('tier1.back_tenders',n),'good');}
const t1bH=(d,k)=>hstr(txSalt()+'|t1b|'+d+'|'+k);
const t1bSpan=(r,h)=>r[0]+h%(r[1]-r[0]+1);
/* The day's tenders, at the day's end (txDay()): past the cure each tender customer leaves; while Tier 1 is held, the
   next tender comes on S.tx.tb (the first T1B_FIRST days after it is first held), one open at a time. */
function t1bDay(d){if(!txOn())return;const t=S.tx.t1;
  if(t.l&&!t1Held()&&d>=t.l+T1B_CURE)for(const b of S.biz.filter(t1bIs)){S.biz=S.biz.filter(x=>x!==b);logNote(tr('tier1.tender_left',{name:esc(b.name),city:esc(CITY[b.city].name)}),'bad');}
  if(!t1Held())return;
  if(!S.tx.tb){S.tx.tb=d+t1bSpan(T1B_FIRST,t1bH(d,'first'));return;}
  if(d<S.tx.tb||S.offers.some(t1bIs))return;
  S.tx.tb=d+t1bSpan(T1B_EVERY,t1bH(d,'next'));
  if(S.biz.filter(t1bIs).length<T1B_MAX)t1bOffer(d);}
/* One tender: a name not in use, a city with a working POP (a bank or an exchange in a trading city) where the network
   has room for at least the smallest size, the largest size that fits there (txFits()), and one more requirement.
   None fits: no tender this time. */
function t1bOffer(d){const T=BIZ_T.tender,h=t1bH(d,'offer'),used=new Set([...S.biz,...S.offers].map(x=>x.name)),
  room=c=>T.opts.filter(g=>txFits(c,g)).pop(),pl=fin=>Object.keys(S.pops).filter(c=>popUp(c)&&bizCity(c)&&(!fin||T1B_FIN.includes(c))).sort().map(c=>[c,room(c)]).filter(x=>x[1]);
  const any=pl(false),fin=pl(true);if(!any.length)return false;
  const names=T.names.map((n,i)=>[n,i]).filter(([n,i])=>!used.has(n)&&(i<T1B_GOV||fin.length));if(!names.length)return false;
  const [name,i]=names[h%names.length],P=i<T1B_GOV?any:fin,[city,bw]=P[(h>>>8)%P.length],k=T1B_REQ[(h>>>16)%T1B_REQ.length];
  S.offers.push({id:uid(),city,city2:null,name,type:'tender',bw,rate:Math.round(T.rate*(1+REQS[k].bonus)),mk:mkt(),reqs:['tier1',k],exp:d+T1B_DAYS});
  ntc('deals',tr('tier1.tender_new',{name:esc(name),g:fmtG(bw),city:esc(CITY[city].name)}),'goal',[{l:tr('common.open'),act:'leftTab',args:{t:'deals'}}]);return true;}
// A tender customer's line while the cure runs: the day it re-tenders.
const t1bWhy=b=>t1bIs(b)&&t1Cure()?[tr('tier1.cure_until',{date:dateStr(S.tx.t1.l+T1B_CURE)})]:[];
