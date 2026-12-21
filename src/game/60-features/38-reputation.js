/* ---------- Reputation: what homes in a city think of your broadband (Real economics, #564) ----------
   Why: without it a bad year is forgotten in weeks and only the speed of growth depends on peering, so the cheapest
   transit always wins. Really, people who leave sign with a competitor for years, and the ISP whose video stutters at
   night never gets the whole city. So each city with broadband has a reputation, S.pops[c].bb.rep (REP_MIN to 1): the
   share of its homes that would sign with you, a ceiling on your users, not a speed. Only realEco() games have it (repOn()).
   - Under 90% served it falls by REP_FALL of what is missing a day, a little faster than the users leave (0.04, the
     day tick): so in a bad quarter whoever left is off the ceiling at once and never just refills, and it more than halves.
     Homes forgive a few days: the first REP_SHORT bad days cost REP_KIND of that, rising to all of it by the REP_LONG-th
     (bb.bad counts them; a good day takes a quarter off, so a city that is down every other week gets no fresh start).
     bb.hit is the last bad spell: its first day d, what it cost l and why k (repCause()), for the panel to say what to fix. Users above the ceiling go too (REP_OVER of them a day), so in a city whose ports are
     too small they soon fit again, service recovers and it climbs: no spiral.
   - Otherwise it moves toward repAim(): what is served (latency and the evening rush count, sfOf()) times the road its
     content takes. With all of it on transit the aim is 1 - REP_ROAD; it is full once REP_PEER of it is peered or
     cached. Up by a quarter of the city a year (REP_UP), down by 1/REP_SAG of the gap a day.
   - A new city starts at REP_START, and its first REP_NEW days cost it nothing (F1). bb.t0 is the day it launched.
     Closing the POP does not clear your name: S.repWas keeps it (repKeep()), and a new launch starts from it, no grace again.
   - Patient customers (rule('moods')) sour, and leave, half as fast.
   With rival ISPs, service moves only this and their pull, prices and who came first move the split (rvBbQ(), rvBbSplit():
   38-rival-race.js); the two multiply, so no cause counts twice. */
const REP_MIN=0.1,REP_OVER=0.02,REP_START=0.7,REP_NEW=30,REP_FALL=0.05,REP_SHORT=7,REP_LONG=21,REP_KIND=0.4,REP_UP=0.25/365,REP_SAG=180,REP_ROAD=0.22,REP_PEER=0.5,REP_SLACK=0.02;
const repOn=()=>realEco()&&!hyper(),repR=v=>Math.round(clamp(v,REP_MIN,1)*1e6)/1e6;
const repNew=c=>{if(!repOn())return {};const w=S.repWas[c];if(w===undefined)return {rep:REP_START,t0:S.day};delete S.repWas[c];return {rep:Math.min(REP_START,w)};};
const repKeep=c=>{const p=S.pops[c];if(repOn()&&p&&p.bb)S.repWas[c]=repOf(c);};
const repOf=c=>{const b=S.pops[c]&&S.pops[c].bb;return b&&Number.isFinite(b.rep)?b.rep:REP_START;};
// What the ceiling is multiplied by, and how fast patient customers go: 1 without the challenge.
const repCap=c=>repOn()?repOf(c):1,repSour=()=>repOn()&&rule('moods')==='patient'?0.5:1,repOver=(d,P)=>repOn()&&d>P?(d-P)*REP_OVER*repSour():0;
const repFresh=c=>{const b=S.pops[c]&&S.pops[c].bb;return !!b&&Number.isFinite(b.t0)&&S.day-b.t0<REP_NEW;};
/* The share of each city's content traffic that arrives over peering or a cache. Routing already keeps what each flow
   got over transit and peering (R.flc, 30-compute.js): added up once per routing, and only when asked. What a cache
   served is not kept per flow, so where there is one (FCA) it is the rest of the content the city asked for. */
const REPC={R:null,m:null};
function repRoads(){if(REPC.R===R)return REPC.m;const f=R&&R.flc,m={};
  if(f&&f.FGT){const NN=NETS.length,NC=CITIES.length,cdn=Uint8Array.from(NETS,n=>n.type==='cdn'?1:0),T=new Float64Array(NC),X=new Float64Array(NC),U=new Float64Array(NC),K=new Uint8Array(NC),fr=new Map();
    for(let i=0;i<f.NF;i++){const j=f.FNJ[i],c=f.FCI[i];if(j<NN&&cdn[j]===1){T[c]+=f.FGT[i];X[c]+=f.FGI[i]+f.FGP[i]+f.FGH[i];U[c]+=f.FREM[i];if(f.FCA[i]===1)K[c]=1;}}
    const share=SH=>{let x=fr.get(SH);if(x===undefined){let a=0,b=0;for(const n of NETS){const v=SH[n.id]||0;b+=v;if(n.type==='cdn')a+=v;}fr.set(SH,x=b>0?a/b:0);}return x;};
    for(const c in S.pops){if(!S.pops[c].bb)continue;const i=CIDX[c],on=K[i]?Math.max(X[i],(R.cityDem[c]||0)*share(cityShTab(c))-U[i]-T[i]):X[i];
      if(T[i]+on>1e-6)m[c]=clamp(on/(T[i]+on),0,1);}}
  REPC.R=R;REPC.m=m;return m;}
const repPeered=c=>repRoads()[c]??0;
// The service homes get, as the day tick counts it: the floods and a rival that depeered you included.
const repSf=c=>R&&R.cityDem?clamp(sfOf(R,c)*((R.bbF&&R.bbF[c])??1)*rvBbSf(c),0,1):1;
const repRoad=c=>1-REP_ROAD*(1-Math.min(1,repPeered(c)/REP_PEER));
const repAim=(c,sf=repSf(c))=>clamp(Math.min(1,sf+REP_SLACK)*repRoad(c),REP_MIN,1);
/* Why a city is served badly today, the first that fits: the building or its router is down, a carrier is out, a flood, a
   full port or router, the way to content, or something else. */
const repR0=v=>Math.round(v*1e4)/1e4,REP_WHY=['power','router','carrier','flood','full','slow','other'];
function repCause(c){const p=S.pops[c],I=S.inc.filter(i=>i.ref===c).map(i=>i.type);
  if(p.down>=S.day)return I.includes('power')?'power':I.includes('crash')?'router':'other';
  if(S.transit.some(t=>t.city===c&&t.down>=S.day))return 'carrier';
  if(ddosAll().some(a=>a.city===c))return 'flood';
  if(hotPorts().some(h=>h.city===c)||txStarved(c).length)return 'full';
  return latSlow(c)?'slow':'other';}
// What the last bad spell cost, while it still weighs on the city: null once half a year or the loss is behind you.
const REP_HIT=180;
function repHit(c){const b=S.pops[c]&&S.pops[c].bb,h=b&&b.hit;if(!h||S.day-h.e>REP_HIT||h.l<0.02)return null;
  const p=S.pops[c],have=h.k==='power'?p.gen:h.k==='router'?(p.routers||1)>1:h.k==='carrier'?new Set(S.transit.filter(t=>t.city===c).map(t=>t.net)).size>1:false;
  return {...h,k:have?'other':h.k};}
function repHitTxt(h){const v={p:pct(h.l),date:dateStr(h.d)};
  return h.k==='power'?tr('reputation.hit_power',v):h.k==='router'?tr('reputation.hit_router',v):h.k==='carrier'?tr('reputation.hit_carrier',v):h.k==='flood'?tr('reputation.hit_flood',v):h.k==='full'?tr('reputation.hit_full',v):h.k==='slow'?tr('reputation.hit_slow',v):tr('reputation.hit_other',v);}
// One day of one city, from the day tick.
function repDay(c,sf){if(!repOn())return;const b=S.pops[c].bb,r=repOf(c),A=repAim(c,sf),k=repSour(),bad=sf<0.9;
  b.bad=bad?Math.min(REP_LONG,(b.bad||0)+1):Math.max(0,(b.bad||0)-0.25);
  const kind=REP_KIND+(1-REP_KIND)*clamp((b.bad-REP_SHORT)/(REP_LONG-REP_SHORT),0,1);
  const down=repFresh(c)?0:k*Math.max(bad?r*(0.9-sf)*REP_FALL*kind:0,(r-A)/REP_SAG);
  if(bad&&down>0){const h=b.hit,w0=repCause(c),w=w0==='other'&&h&&S.day-h.e<=1?h.k:w0;/* the outage ended this morning */if(h&&h.k===w&&S.day-h.e<=7){h.l=repR0(h.l+down);h.e=S.day;}else if(!h||down>=0.005||S.day-h.e>7)b.hit={k:w,d:S.day,e:S.day,l:repR0(down)};}
  b.rep=repR(down>0?r-down:sf>=0.9&&A>r?Math.min(A,r+REP_UP):r);}
/* For the panel and the agent: v now, to where it heads, k 'new' | 'out' (homes are leaving) | 'up' | 'down' | 'flat', mo
   the months to `to` on the way up, full whether `to` is (nearly) full trust, why what holds it back most: 'peer', 'slow' or null. */
function repInfo(c){const v=repOf(c),sf=repSf(c),to=repAim(c,sf),out=sf<0.9,d=to-v,full=to>=0.97;
  return {v,to,full,k:out?(repFresh(c)?'new':'out'):d>0.005?'up':d<-0.005?'down':'flat',mo:!out&&d>0?Math.max(1,Math.ceil(d/REP_UP/MO_DAYS)):0,
    peered:repPeered(c),why:full?null:1-repRoad(c)>1-Math.min(1,sf+REP_SLACK)?'peer':'slow'};}
const repIn=mo=>mo<18?trn('reputation.n_months',mo):trn('reputation.n_years',Math.round(mo/12));
// The city panel's row: the level, how many homes that is, where it is going and what drives it.
function repHtml(c){if(!repOn())return '';const i=repInfo(c),bad=i.k==='out'||i.k==='new',p=pct(i.to);
  const st=i.k==='new'?tr('reputation.new_here'):i.k==='out'?tr('reputation.falling'):i.k==='down'?tr('reputation.slipping_to',{p}):i.k==='flat'?(i.full?tr('reputation.full_trust'):tr('reputation.holding_at',{p})):
    i.full?tr('reputation.recovering_full',{t:repIn(i.mo)}):tr('reputation.rising_to',{p,t:repIn(i.mo)});
  const hit=repHit(c),why=hit?repHitTxt(hit):bad||!i.why?'':i.why==='peer'?tr('reputation.why_transit',{p:pct(i.peered),need:pct(REP_PEER)}):tr('reputation.why_slow');
  return `<div class="kv"><span>${tr('reputation.reputation')}</span><b${i.k==='out'?' style="color:var(--bad)"':''}>${tr('reputation.p_up_to_g',{p:pct(i.v),g:fmtG(eyeP(c)*rvBbCap(c)*i.v)})}</b></div><div class="bar ${i.k==='out'?'bad':i.v<0.6?'warn':'me'}"><i style="width:${i.v*100}%"></i></div><p class="note">${st}${why?' '+why:''}</p>`;}
// Saves: only a Real economics game keeps it. One missing or broken starts neutral, but never below the users already there.
function repSanitize(s){const on=s.mode==='normal'&&!s.scn&&s.rules.mods.includes('economics')&&s.charter!=='hyper',W=s.repWas;s.repWas={};
  if(on&&W&&typeof W==='object'&&!Array.isArray(W))for(const c of Object.keys(W))if(own(CITY,c)&&!(s.pops[c]&&s.pops[c].bb)&&typeof W[c]==='number'&&Number.isFinite(W[c]))s.repWas[c]=repR(W[c]);
  for(const c of Object.keys(s.pops)){const b=s.pops[c].bb;if(!b)continue;if(!on){delete b.rep;delete b.t0;delete b.bad;delete b.hit;continue;}
    b.rep=typeof b.rep==='number'&&Number.isFinite(b.rep)?repR(b.rep):repR(Math.max(REP_START,b.d/(CITY[c].P||1)));
    if(b.bad!==undefined)b.bad=num(b.bad,0)>0?Math.min(REP_LONG,num(b.bad,0)):0;
    if(b.hit!==undefined){const h=b.hit;if(h&&typeof h==='object'&&REP_WHY.includes(h.k)&&[h.d,h.e,h.l].every(Number.isFinite)&&h.l>0)b.hit={k:h.k,d:int(h.d,0,s.day,0),e:int(h.e,0,s.day,0),l:Math.min(1,repR0(h.l))};else delete b.hit;}
    if(b.t0!==undefined){if(Number.isFinite(b.t0))b.t0=int(b.t0,0,s.day,0);else delete b.t0;}}}
