/* ---------- Rival ISPs, part three: who got there first, and the race to the next city ----------
   Whoever opens a POP in a city first is its incumbent. Home broadband there is a slow market: the incumbent keeps its
   subscribers through inertia, a challenger starts small and wins them over only with good service and price, month by
   month. The incumbent also has the edge on business customers there (bids, who fits better, renewals). Rivals expand at
   a human's pace: a new city is announced when they start on it and opens after the wait a player has for leased glass
   into a new city (an IRU), they pay what a player pays to open it, they build only a few at once, and never hold more
   cities than a strong player could have by then (RV_CEIL, measured with the playtest player). You can race them: open
   your POP first and the rival arrives second, or gives up. Orbitrary still sells everywhere by satellite (its bids),
   but its ground stations follow the same pace, and its broadband stays small (latency).
   State, in S.rv (defaults in rvMake/rvNew, repaired in rvFixRace):
   - r[w].ad {city: the day its POP there opened}, for every city of r[w].cities (a starting city: the day the game began).
   - r[w].bd [{c (city), s (the day it started), d (the day it opens), q 'n' an answer to your new POP | 'c' the far end of
     a copy of your route}]: its builds under way, announced, at most its par at once.
   - r[w].sl [the days of its latest starts] (at most mon in any 30 days).
   - bs {city: your share of the home broadband market there, 0–1}: only your broadband cities where a rival is or was.
   - ya {city: the day your POP there was first connected (a lit link or a transit port; your home city from the start)}:
     you arrive in a city when your POP there serves, not when it is bought (an empty POP wins no race).
   Old saves (5.15.0): footprints stay as they were (nothing is taken away; they just stop growing until the ceiling
   catches up). A rival's first city counts as there since day 0, its others since the day the save was loaded with this
   version: where you already had a POP you are the incumbent, elsewhere the rival is. Your POPs count as connected since
   the day you opened them. Your broadband share starts where the old fixed cut left it. With the modifier off none of this runs (S.rv is null).
   Read helpers: rvInc(c) the incumbent (-1 you, w a rival, null nobody), rvEdge(w,c), rvBds(c) [{w, d}] the builds
   heading there, rvBbShare(c) / rvBbAim(c) your broadband share there and where it is heading, rvCeil(d). */
// Each rival's habits under the ceiling: par builds at once, mon new cities in any 30 days, cf its share of the ceiling,
// slow how many times a player's lead time it needs (permits in triplicate, a members' vote), quit the chance it walks
// away from a city you reached first.
const RV_EXP={br:{par:3,mon:3,cf:1,slow:1,quit:0.5},cs:{par:2,mon:2,cf:0.8,slow:1,quit:0.3},ob:{par:2,mon:2,cf:0.7,slow:1.3,quit:0.6},
 hb:{par:2,mon:1,cf:0.6,slow:1,quit:0.6},bs:{par:1,mon:1,cf:0.6,slow:1.5,quit:0.4},nn:{par:1,mon:1,cf:0.5,slow:1.5,quit:0.5},
 tk:{par:1,mon:1,cf:0.4,slow:3,quit:0.2},gr:{par:1,mon:1,cf:0.35,slow:2,quit:0.7}};
// The ceiling: the cities (open and being built) a strong player has by that day. Measured with the playtest player
// racing for cities as fast as its money allows (a POP, a wave and the exchanges, one city a week at most, broadband
// once it can afford it), five games each from Frankfurt, New York and São Paulo: São Paulo, the poorest start, had
// 13–17 cities after a year, 27–35 after two, 32–41 after three (Frankfurt and New York 29–39, then 61–81 and up).
// The ceiling follows the slowest of them, so no rival outgrows a strong player anywhere; past three years it keeps its last slope.
const RV_CEIL=[[0,3],[365,12],[730,24],[1095,32]];
function rvCeil(d){const L=RV_CEIL;for(let i=1;i<L.length;i++)if(d<=L[i][0]){const [a,p]=L[i-1],[b,q]=L[i];return p+(q-p)*(d-a)/(b-a);}
  const [a,p]=L[L.length-2],[b,q]=L[L.length-1];return q+(q-p)*(d-b)/(b-a);}
const rvExp=x=>RV_EXP[x.k]||RV_EXP.tk;
// The days it needs to open a city: a player's wait for leased glass into it, times its own slowness.
const rvOpenDays=x=>Math.max(1,Math.round(leadDays(IRU_DAYS)*rvExp(x).slow));
// What opening a city costs it: a POP, and broadband if it sells it, at your prices. Only the rivals with a balance (those
// that can go bust) pay it; the others have deep pockets and are limited by the caps alone.
const rvCost=(x,c)=>popCost(c)+(RV_ROSTER[x.k].bb?bbCost(c):0);
// Room for n more cities today: parallel builds, the month's starts, its share of the ceiling; and its cash for cities cs.
function rvCanN(x,d,n){const E=rvExp(x);return !x.out&&(!n||x.bd.length+n<=E.par&&x.sl.filter(t=>t>d-30).length+n<=E.mon&&x.cities.length+x.bd.length+n<=Math.max(1,Math.floor(rvCeil(d)*E.cf)));}
const rvCan=(x,d,cs)=>rvCanN(x,d,cs.length)&&(!RV_ROSTER[x.k].bust||x.cash>=cs.reduce((a,c)=>a+rvCost(x,c),0));
// Headlines: a rival starts building where you have no POP yet (a race), and gives up on one you reached first.
const RV_RACE=[N_('rivals.race_clipboard'),N_('rivals.race_manholes'),N_('rivals.race_billboard'),N_('rivals.race_cage')];
const RV_QUIT=[N_('rivals.quit_truck'),N_('rivals.quit_priority'),N_('rivals.quit_balloons'),N_('rivals.quit_soonish')];
// It starts on c (q: why, see above), paying now. A race is announced when it is on a continent where you have a POP.
function rvStart(d,w,c,q){const x=S.rv.r[w];if(!isCity(c)||x.cities.includes(c)||x.bd.some(b=>b.c===c)||!rvCan(x,d,[c]))return null;
  if(RV_ROSTER[x.k].bust)x.cash-=rvCost(x,c);const b={c,s:d,d:d+rvOpenDays(x)};if(q)b.q=q;x.bd.push(b);x.sl=x.sl.filter(t=>t>d-30).concat(d);
  if(!q&&rvYa(c)===undefined&&Object.keys(S.pops).some(p=>CITY[p].reg===CITY[c].reg))
    toast(`${rvIcon(w)} ${rvHead(RV_RACE,'race|'+x.k+'|'+c,{rival:esc(rvName(w)),city:CITY[c].name,date:dateStr(b.d)})}`,'warn',[{l:tr('common.show_me'),act:'popGo',args:{city:c}},{l:tr('rivals_ui.board'),act:'rvOpen',args:{w}}]);
  return b;}
// Builds that are done open, second where you arrived first. One that lost the race (you arrived after it started) may be
// given up; one it started knowing you were there (or aimed at you: an answer to your new POP, a copied route) is not.
function rvOpenDay(d,w){const V=S.rv,x=V.r[w];if(!x.bd.some(b=>b.d<=d))return;const v={rival:esc(rvName(w))};
  for(const b of x.bd.filter(b=>b.d<=d)){x.bd=x.bd.filter(y=>y!==b);if(x.cities.includes(b.c))continue;const ya=rvYa(b.c),mine=ya!==undefined,city=CITY[b.c].name;
    if(mine&&!b.q&&ya>=b.s&&rvU('quit|'+x.k+'|'+b.c+'|'+b.s)<rvExp(x).quit){toast(`${rvIcon(w)} ${rvHead(RV_QUIT,'qt|'+x.k+'|'+b.c,{...v,city})}`,'good');continue;}
    x.cities.push(b.c);x.ad[b.c]=d;rvBbDirty();
    if(b.q==='n'||mine){const n=x.cities.filter(c=>c!==b.c).sort((p,r)=>kmBetween(b.c,p)-kmBetween(b.c,r)||(p<r?-1:1))[0];
      if(n&&!rvNet0(x).sat)rvLinkAdd(x,b.c,n,rvKindAt(x,b.c,n),d+rvLinkDays(x,b.c,n,rvKindAt(x,b.c,n)));}
    if(mine){V.ctc[b.c]=d+60;toast(`${rvIcon(w)} ${rvHead(RV_NEXT,'nx|'+b.c+'|'+d,{...v,city})}`,'warn');}
    if(x.k==='br'&&x.cities.length%8===0)toast(`🔥 ${rvHead(BR_GROW,'bg|'+d,{n:x.cities.length})}`,'');}}
// How long a link of its takes: a player's lead time, its own glass dug like yours, leased glass like an IRU, subsea half again.
function rvLinkDays(x,a,b,k){const km=kmBetween(a,b);return Math.max(1,Math.round((k==='lit'?leadDays(IRU_DAYS):leadDays(Math.round(120+km*0.25)))*(k==='sub'?1.5:1)));}

// The day you arrived in c (your POP there connected), or undefined: none yet, or not connected.
const rvYa=c=>S.pops[c]&&S.rv?S.rv.ya[c]:undefined;
// Your POPs connect: your home city, or one with a lit link or a transit port. Checked daily for those not connected yet.
function rvYaDay(d){const Y=S.rv.ya;for(const c of Object.keys(Y))if(!S.pops[c])delete Y[c];let m=null;
  for(const c in S.pops){if(Y[c]!==undefined)continue;if(!m){m=new Set(S.transit.map(t=>t.city));for(const l of S.links)if(!(l.ready>d)){m.add(l.a);m.add(l.b);}}
    if(c===S.home||m.has(c))Y[c]=d;}}
/* Who was there first. rvEdge(w,c): 1 the rival w (you have no POP in c, or opened it later), -1 you, 0 it is not in c or
   you both opened there the same day (your home city and a rival based there: a shared market, as it always was).
   rvInc(c): the incumbent of c, -1 you, w a rival, null nobody (or a tie between you and the earliest rival). */
function rvEdge(w,c){const x=S.rv&&S.rv.r[w];if(!x||x.out||!x.cities.includes(c))return 0;const y=rvYa(c);if(y===undefined)return 1;const a=x.ad[c];return !Number.isFinite(a)||a>y?-1:a<y?1:0;}
const rvEdgeO=(w,o)=>{for(const c of bCities(o)){const e=rvEdge(w,c);if(e)return e;}return 0;};
function rvInc(c){if(!rvOn())return null;const y=rvYa(c);let w0=null,a0=Infinity;for(const w of rvAt(c)){const a=S.rv.r[w].ad[c];if(a<a0){a0=a;w0=w;}}
  if(y===undefined)return w0;return w0===null||a0>y?-1:a0<y?w0:null;}
const rvBds=c=>S.rv?S.rv.r.flatMap((x,w)=>x.out?[]:x.bd.filter(b=>b.c===c).map(b=>({w,d:b.d}))):[];
// Business customers: the incumbent's edge in a bid's fit, its keenness to bid, and its pull at renewal.
const RV_INC_FIT=0.1,RV_INC_BID=[0.6,1.5],RV_INC_PULL=0.2;
const rvIncBid=(w,o)=>{const e=rvEdgeO(w,o);return e>0?RV_INC_BID[1]:e<0?RV_INC_BID[0]:1;};

/* Home broadband, a slow market (rvBbMap in 38-rival-isps.js caps your subscribers at your share). A rival alone in a city
   holds RV_BB_K times its pull of the market (at most RV_BB_TOP; the rest is the long tail of local ISPs): Telekomedy
   most of it, Orbitrary a quarter (latency). Where you broadcast too, your share and theirs add up to 1, split between
   the rivals by pull (rvBbSplit). Your share heads for what your service earns against each rival's pull (its bb, more
   with cheap plans), the incumbent counting half again (RV_INC). It moves a little every day: up by RV_WIN of the gap a
   month (times your service), down by RV_KEEP (inertia: nobody likes calling to cancel). You start at 1 where you came
   first, at what the rivals there leave (1 − what they hold alone) where one did, and at the fair split where you both
   opened the same day (your home city and a rival based there). Once no rival is left, their subscribers need a new
   provider: your share climbs RV_BACK of the gap a day. */
const RV_WIN=0.04,RV_KEEP=0.015,RV_INC=1.5,RV_BB_MIN=0.05,RV_BB_K=4.5,RV_BB_TOP=0.85,RV_BACK=0.1;
const rvPullBb=w=>{const D=rvD(w);return (D.bb||0.05)*(1+5*(D.bp||0));};
// What the rivals in c hold where you sell no broadband: the strongest one's reach, split between them by pull.
const rvBbAlone=ws=>ws.length?Math.min(RV_BB_TOP,Math.max(...ws.map(w=>RV_BB_K*(rvD(w).bb||0.05)))):0;
// The market in c: {you (your share, 0 where you sell no broadband; homes that do not trust you are theirs), r [{w, p}] each rival's}. Adds up to at most 1.
function rvBbSplit(c){const ws=rvAt(c),you=S.pops[c]&&S.pops[c].bb?rvBbShare(c)*repCap(c):0,left=S.pops[c]&&S.pops[c].bb?1-you:rvBbAlone(ws),t=ws.reduce((a,w)=>a+rvPullBb(w),0);
  return {you,r:ws.map(w=>({w,p:t>0?left*rvPullBb(w)/t:0}))};}
// Your service in c, 0 to about 1.25: what is served (twice), latency, a price war you match or ignore. With reputation
// (38-reputation.js) service and latency count there instead, never twice.
function rvBbQ(c){const rp=repOn(),sf=!rp&&R&&R.cityDem?clamp(sfOf(R,c)*((R.bbF&&R.bbF[c])??1),0,1):1,W=rvWar(CITY[c].reg);return sf*sf*(!rp&&latSlow(c)?0.8:1)*(W?W.m?1.25:0.8:1);}
function rvBbAim(c){const ws=rvAt(c);if(!ws.length)return 1;const inc=rvInc(c);let them=0;
  for(const w of ws)them+=rvPullBb(w)*(w===inc?RV_INC:1);const you=Math.max(0.01,rvBbQ(c))*(inc===-1?RV_INC:1);return you/(you+them);}
const rvBbShare=c=>{const s=S.rv&&S.rv.bs[c];return s===undefined?1:s;};
// Where you start: all of it where you came first, the fair split on a tie, what the rivals there leave where they did.
function rvBbStart(c){const i=rvInc(c);if(i===-1)return 1;if(i===null)return rvBbAim(c);const ws=rvAt(c).filter(w=>rvEdge(w,c)>0);return 1-rvBbAlone(ws);}
function rvBbDay(){const V=S.rv;for(const c of Object.keys(V.bs))if(!S.pops[c]||!S.pops[c].bb)delete V.bs[c];
  for(const c in S.pops){if(!S.pops[c].bb)continue;const ws=rvAt(c);let s=V.bs[c];if(s===undefined){if(!ws.length)continue;s=rvBbStart(c);}
    if(!ws.length){s+=(1-s)*RV_BACK;if(s>0.999){delete V.bs[c];continue;}}
    else{const T=rvBbAim(c);s+=(T-s)*(s<T?RV_WIN*Math.min(1,rvBbQ(c)):RV_KEEP)/30;}
    V.bs[c]=Math.round(clamp(s,RV_BB_MIN,1)*1e6)/1e6;}
  rvBbDirty();}

/* The day, from rvDay: builds open. */
function rvRaceDay(d){const V=S.rv;rvYaDay(d);V.r.forEach((x,w)=>{if(!x.out)rvOpenDay(d,w);});rvBbDay();}
// Saves: arrivals, builds and starts per rival (o the repaired rival, x0 what came in), your broadband shares.
function rvFixRace(x0,o,day){const ad=x0&&typeof x0.ad==='object'&&x0.ad?x0.ad:null;o.ad={};
  o.cities.forEach((c,i)=>{const a=ad?+ad[c]:NaN;o.ad[c]=Number.isFinite(a)?clamp(Math.round(a),0,day):i===0?0:day;});
  o.bd=[];for(const b of Array.isArray(x0.bd)?x0.bd.slice(0,6):[]){if(!b||typeof b!=='object'||!OFFC.includes(b.c)||o.cities.includes(b.c)||o.bd.some(y=>y.c===b.c))continue;
    const y={c:b.c,s:clamp(Math.round(num(b.s,day)),0,day),d:clamp(Math.round(num(b.d,day)),0,day+365)};if(b.q==='n'||b.q==='c')y.q=b.q;o.bd.push(y);}
  o.sl=(Array.isArray(x0.sl)?x0.sl:[]).filter(t=>Number.isFinite(+t)).map(t=>clamp(Math.round(+t),0,day)).slice(-8);if(o.out){o.bd=[];o.ad={};}}
function rvFixBs(V,R,s,old){R.bs={};R.ya={};const Y=V.ya&&typeof V.ya==='object'?V.ya:null,day=Math.max(0,Math.floor(+s.day||0));
  // Your arrivals: kept (a known city with a POP, a sane day); a save from before counts every POP as connected since it opened.
  for(const c of Object.keys(s.pops)){const v=Y?+Y[c]:NaN;if(Number.isFinite(v))R.ya[c]=clamp(Math.round(v),0,day);else if(!Y)R.ya[c]=clamp(Math.round(+s.pops[c].day||0),0,day);}
const B=V.bs&&typeof V.bs==='object'?V.bs:null;
  if(B){for(const c of Object.keys(B).slice(0,1000)){const v=+B[c];if(isCity(c)&&s.pops[c]&&s.pops[c].bb&&Number.isFinite(v))R.bs[c]=clamp(v,RV_BB_MIN,1);}return;}
  // A save from before: the share the old fixed cut left you (each rival there took its bb, never below 40%).
  if(!old)return;for(const c of Object.keys(s.pops)){if(!s.pops[c].bb)continue;let take=0;for(const x of R.r)if(!x.out&&x.cities.includes(c))take+=RV_ROSTER[x.k].bb||0;if(take)R.bs[c]=Math.max(0.4,1-take);}}
