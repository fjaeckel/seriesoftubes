/* ---------- Scrub Shift: fight the flood yourself (docs/scrub-shift.md) ----------
   A game modifier for Normal games. When a DDoS starts, a fight opens in the War Room and the day clock holds while it
   runs on its own clock (war-room seconds). A fight is arithmetic on a snapshot of the last compute(), never compute()
   itself: the exits the flood enters on, the legit traffic on each, the backbone from each ingress city to the target,
   the target's port. Traffic is a list of components ({id, g Gbps, s signature}); a rule matches a fraction of each
   (distributions and port ranges give fractions), and drops it where it sits: upstream (Flowspec, a ticket, RTBH), on
   the port, at the edge of one POP, at the scrubbing center (only what is diverted), at the target's own box.
   S.wr: {f:[fights], spd 1|2|4, pz paused, clk war-room clock}; S.wrRules: the rules, kept after the fight.
   A fight: id (the attack's), tgt, tc (its city), tk (legit profile), sv (service port), vec, g0, T (length) and t
   (elapsed, s), tut (the first, gentle one), x (snapshot: ex exits, bb {city:[cap, legit, link id]} of the tightest
   link on the way, tb, srv, sc the scrubbing centers [{c, g}], nearest first, or null), cs (attack components), q (next component number), rt/dv (clock time RTBH / diversion went on, -1 off), kn (knobs, the
   same), at (the attacker: b budget, p patience, nx next check, mu mutations used, sh region, pu pulsing, es escalations,
   gone), sc (integrals: tf, col, n, sp spend), ck (since the last check), h (history [t, tf, col, g]), log. */
const wrOn=()=>modeOn('scrubshift');
// Port ranges: 'rand' any high port, 'eph' a client's ephemeral port, or 'lo-hi'.
const WR_RNG={rand:[1024,65535],eph:[32768,60999]};
const WR_NUM=new Set(['sport','dport','len','rate']);
// What a number may be: ports and lengths fit 16 bits, a rate is requests a second; a limit is Mbps (10 Tbps at most),
// and a rule has a few matches. Anything else is refused when typed and dropped from a save, never read as another value.
const WR_MAX={sport:65535,dport:65535,len:65535,rate:1e6},WR_LIM_MAX=1e7,WR_CONDS_MAX=8;
const WR_FIELDS=['proto','sport','dport','len','flags','frag','dst','src','geo','fp','path','ua','rate'];
const WR_OPS=['=','!=','>','<','~'];
// What each place can read: routers and upstreams see headers; the scrubber also knows sources and payload patterns;
// only the customer's own box sees the application (TLS ends there).
const WR_L34=['proto','sport','dport','len','flags','frag','dst'];
const WR_SEE={edge:WR_L34,fs:WR_L34,tk:WR_L34,scrub:WR_L34.concat(['src','geo','fp']),host:WR_FIELDS};
// Seconds until a change is live, by place; a ticket waits for a human in someone else's NOC.
const WR_LIVE={edge:3,fs:8,tk:75,scrub:2,host:2},WR_RTBH_S=10,WR_DIV_S=15,WR_KNOB_S=2;
const WR_FS_N=16,WR_TK_N=2,WR_SCRUB_N=64,WR_HOST_N=32,WR_EDGE_MIN=8,WR_FS_COST=500,WR_RULES_MAX=400;
const WR_KNOBS=['syncookies','synauth','challenge','dnsonly'];
const WR_HIST=120,WR_LOG=40;
// Regions botnets live in, and the cities they enter at.
const WR_GEO=['eu','am','ap'],WR_REG={EU:'eu',AF:'eu',AM:'am',SA:'am',AS:'ap',OC:'ap'};
const wrReg=c=>WR_REG[(CITY[c]||{}).reg]||'eu';
const wrCl=v=>v<0?0:v>1?1:v;
/* ---------- matching: what fraction of a component a condition catches ---------- */
const wrRng=v=>{if(typeof v==='number')return null;if(WR_RNG[v])return WR_RNG[v];const m=/^(\d+)-(\d+)$/.exec(v);return m?[+m[1],+m[2]]:null;};
function wrVf(val,op,x,num){if(val==null||val==='-')return op==='!='?1:0;
  if(num){const r=wrRng(val);x=+x;
    if(r){const [lo,hi]=r,w=hi-lo+1,in_=x>=lo&&x<=hi;return op==='='?(in_?1/w:0):op==='!='?(in_?1-1/w:1):op==='>'?wrCl((hi-x)/w):op==='<'?wrCl((x-lo)/w):0;}
    const v=+val;return (op==='='?v===x:op==='!='?v!==x:op==='>'?v>x:op==='<'?v<x:false)?1:0;}
  const a=String(val).toLowerCase(),b=String(x).toLowerCase();return (op==='='?a===b:op==='!='?a!==b:op==='~'?a.includes(b):false)?1:0;}
// dst=pfx covers the whole /24, the target's own address too.
function wrFrac(s,c){const val=s[c.f],num=WR_NUM.has(c.f),pf=c.f==='dst'&&String(c.v).toLowerCase()==='pfx',vf=v=>wrVf(pf&&v==='ip'?'pfx':v,c.op,c.v,num);
  if(val&&typeof val==='object'){let t=0;for(const k in val)t+=val[k]*vf(num&&/^\d+$/.test(k)?+k:k);return t;}return vf(val);}
function wrMatch(s,r){let m=1;for(const c of r.c){m*=wrFrac(s,c);if(m<=0)return 0;}return m;}
// Matches are the same until a rule or a component changes: cached per fight (components get new ids when they change).
// By the rule itself, not its number: another rule may get the number of one that was deleted.
const WR_MC=new WeakMap();
// A rule scoped to a victim's addresses (dst=ip or dst=pfx, r.t) names that customer's prefix: in another customer's fight
// it matches nothing.
const wrScoped=r=>r.c.some(c=>c.f==='dst'&&c.op==='='&&(c.v==='ip'||c.v==='pfx'));
function wrM(f,r,c){let F=WR_MC.get(f);if(!F)WR_MC.set(f,F=new WeakMap());let M=F.get(r);if(!M||M.size>500)F.set(r,M=new Map());let v=M.get(c.id);if(v===undefined)M.set(c.id,v=r.t&&r.t!==f.tgt&&wrScoped(r)?0:wrMatch(c.s,r));return v;}
/* ---------- traffic: signatures of the floods and of the real users they hide among ---------- */
const WR_GEO_REFL={eu:.35,am:.35,ap:.3},WR_GEO_HOME={ap:.5,am:.25,eu:.25},WR_GEO_HOST={eu:.45,am:.4,ap:.15},WR_GEO_EVEN={eu:.34,am:.33,ap:.33};
// Reflectors: [source port, length, share that arrives as IP fragments (no ports, only the scrubber reassembles them)].
const WR_REFL={dns:[53,{1400:.7,512:.3},.35],ntp:[123,468,0],memcached:[11211,1400,.4],cldap:[389,1450,.15],ssdp:[1900,320,0],chargen:[19,1020,0],snmp:[161,900,0],wsd:[3702,1250,0]};
const WR_GAME_PORTS=[27015,7777,3074,25565];
const wrHash=s=>{let h=0;s=String(s);for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return Math.abs(h);};
// The components of a vector, as [share, signature, flags]; dst is filled in by the caller.
function wrVecParts(v,f){const R2=WR_REFL[v],sv=f.sv||443;
  if(R2){const [p,len,fr]=R2,o=[[1-fr,{proto:'udp',sport:p,dport:'rand',len,src:'refl',geo:WR_GEO_REFL,fp:v}]];
    if(fr>0)o.push([fr,{proto:'udp',sport:'-',dport:'-',len:1480,frag:'yes',src:'refl',geo:WR_GEO_REFL,fp:v}]);return o;}
  if(v==='syn')return [[1,{proto:'tcp',flags:'S',sport:'rand',dport:sv,len:60,src:'spoof',geo:WR_GEO_EVEN,fp:'syn'},{st:1}]];
  if(v==='ack')return [[1,{proto:'tcp',flags:'A',sport:'rand',dport:'rand',len:60,src:'spoof',geo:WR_GEO_EVEN,fp:'ack'}]];
  if(v==='gre')return [[1,{proto:'gre',len:1400,src:'home',geo:WR_GEO_HOME,fp:'gre'}]];
  if(v==='http')return [[1,{proto:'tcp',flags:'A',sport:'eph',dport:443,len:{600:.6,1200:.4},src:'host',geo:WR_GEO_HOST,fp:'tls',path:{'/':.2,'/login':.3,'/search?q=rand':.5},ua:{kettlebot:.35,oldbrowser:.45,browser:.2},rate:'40-200'},{l7:1}]];
  // Gaming floods look like players: UDP to the game port at game-like lengths. Only where they come from (the scrubber)
  // or their payload pattern gives them away.
  if(v==='racknet')return [[1,{proto:'udp',sport:'eph',dport:f.sv||27015,len:'64-220',src:'home',geo:WR_GEO_HOME,fp:'rackn'}]];
  if(v==='teamspooked')return [[1,{proto:'udp',sport:'rand',dport:f.sv||27015,len:{72:.6,120:.4},src:'spoof',geo:WR_GEO_EVEN,fp:'tsp'}]];
  // Water torture: random names asked of your own resolvers by your subscribers' infected kettles. It never crosses your edge.
  if(v==='inside')return [[1,{proto:'udp',sport:'eph',dport:53,len:80,src:'subs',fp:'qname'},{in:1,dn:1}]];
  return wrVecParts('dns',f);}
const WR_TLS={proto:'tcp',flags:'A',sport:'eph',dport:443,len:{60:.5,600:.2,1500:.3},src:'subs',fp:'tls',path:{'/':.5,'/login':.05,'/search?q=rand':.1,'/static':.35},ua:{browser:.92,curl:.08},rate:'1-6'};
const WR_DNSA={proto:'udp',sport:53,dport:'eph',len:{120:.85,512:.1,1400:.05},src:'resolv',fp:'dns'};
// What real users send to each kind of target: [share, signature, flags].
const WR_LEG={
 web:[[.45,WR_TLS,{l7:1}],[.02,{proto:'tcp',flags:'S',sport:'eph',dport:443,len:60,src:'subs',fp:'syn'}],[.30,{proto:'udp',sport:'eph',dport:443,len:{1250:.8,'60-200':.2},src:'subs',fp:'quic'}],
  [.08,{...WR_TLS,dport:80,fp:'http'},{l7:1}],[.03,WR_DNSA],[.01,{proto:'udp',sport:123,dport:123,len:76,src:'ntp',fp:'ntp'}],[.11,{proto:'tcp',flags:'A',sport:443,dport:'eph',len:{60:.3,1500:.7},src:'cdn',fp:'tls'}]],
 game:[[.70,{proto:'udp',sport:'eph',dport:'svc',len:{80:.45,200:.45,1200:.1},src:'subs',fp:'game'}],[.12,WR_TLS,{l7:1}],[.08,{proto:'udp',sport:'eph',dport:443,len:1250,src:'subs',fp:'quic'}],
  [.05,{proto:'udp',sport:3478,dport:'eph',len:{120:.7,1200:.3},src:'subs',fp:'voice'}],[.05,WR_DNSA]],
 bb:[[.40,{proto:'tcp',flags:'A',sport:443,dport:'eph',len:{1500:.8,60:.2},src:'cdn',fp:'tls'}],[.30,{proto:'udp',sport:443,dport:'eph',len:{1250:.7,1350:.3},src:'cdn',fp:'quic'}],
  [.06,WR_DNSA],[.01,{proto:'udp',sport:123,dport:'eph',len:76,src:'ntp',fp:'ntp'}],[.06,{proto:'udp',sport:'27000-27100',dport:'eph',len:{80:.5,200:.5},src:'gamers',fp:'game'}],
  [.04,{proto:'udp',sport:4500,dport:4500,len:{1400:.8,'100-300':.2},src:'subs',fp:'vpn'}],[.12,{proto:'tcp',flags:'A',sport:80,dport:'eph',len:1500,src:'cdn',fp:'http'}],
  [.01,{proto:'udp',sport:'-',dport:'-',len:1480,frag:'yes',src:'cdn',fp:'frag'}]],
};
WR_LEG.isp=WR_LEG.bb;
const WR_GAME_T=new Set(['game','cgame','esport']),WR_ISP_T=new Set(['isp','provedor','fabip','tcust']);
function wrKind(a){if(ddosBb(a))return 'bb';const b=ddosBiz(a),t=b?b.type:'';return WR_GAME_T.has(t)?'game':WR_ISP_T.has(t)?'isp':'web';}
// Every signature has every header field: a UDP packet has no flags, a whole packet is no fragment.
function wrSig(s,dst){const o={...s};if(o.frag===undefined)o.frag='no';if(o.flags===undefined)o.flags='-';if(o.dst===undefined)o.dst=dst;return o;}
function wrComp(f,share,s,fl,g){const c={id:'a'+(f.q++),g:+(g*share).toFixed(4),s:wrSig(s,f.cp?{ip:0.004,pfx:0.996}:'ip')};if(fl)Object.assign(c,fl);return c;}
function wrVecComps(f,v,g){return wrVecParts(v,f).map(([sh,s,fl])=>wrComp(f,sh,s,fl,g));}
// Legit traffic to the target and the mix everyone else on a port sends: computed, never saved.
const WR_LC=new WeakMap();
function wrLegit(f){let L=WR_LC.get(f);if(L&&L.tk===f.tk&&L.tb===f.x.tb)return L;const tb=f.x.tb*0.8,dst=f.tk==='bb'||f.tk==='isp'?'pfx':'ip',home=wrReg(f.tc),geo={};
  for(const r of WR_GEO)geo[r]=r===home?.6:.2;
  L={tk:f.tk,tb:f.x.tb,t:[],o:[]};let i=0;
  for(const [sh,s0,fl] of WR_LEG[f.tk]||WR_LEG.web){const s=wrSig(s0,dst);if(s.dport==='svc')s.dport=f.sv||27015;s.geo=geo;L.t.push({id:'L'+(i++),g:tb*sh,s,lg:1,...(fl||{})});}
  i=0;for(const [sh,s0] of WR_LEG.bb)L.o.push({id:'O'+(i++),sh,s:wrSig(s0,'other'),oth:1});
  WR_LC.set(f,L);return L;}
/* ---------- places, budgets ---------- */
// Does this transit network sell Flowspec to its customers? About a third do, the same ones in every game; content
// networks, exchanges and private peers never.
const wrFsNet=n=>!!NET[n]&&NET[n].type!=='cdn'&&wrHash('fs'+n)%3===0;
const wrT1=n=>!!NET[n]&&NET[n].type==='t1';
const wrEdgeCap=c=>Math.max(WR_EDGE_MIN,fsCap(c));
const wrScrubCap=()=>WR_SCRUB_N*(1+Math.max(-1,...(S.scrubs||[]).map(x=>x.tier||0)));
const wrRules=()=>S.wrRules||(S.wrRules=[]);
const wrUsed=w=>wrRules().reduce((n,r)=>n+(r.w===w),0);
// A place's kind and what it names: edge:CITY, fs:EXIT, tk:EXIT, scrub, host:TARGET.
const wrKindOf=w=>String(w).split(':')[0];
function wrCapOf(w){const k=wrKindOf(w);return k==='edge'?wrEdgeCap(w.slice(5)):k==='fs'?WR_FS_N:k==='tk'?WR_TK_N:k==='scrub'?wrScrubCap():k==='host'?WR_HOST_N:0;}
const wrFight=id=>S&&S.wr&&S.wr.f?S.wr.f.find(f=>id===undefined||f.id===id)||null:null;
const wrActive=()=>!!(S&&S.wr&&S.wr.f&&S.wr.f.length);
/* The war-room clock as one fight sees it. All fights share S.wr.clk (real time: a rule or a switch goes live at the same
   moment for every fight); the night shift playing out one fight's rest moves only that fight's view of it (f.ho, never
   saved: the fight ends right after), so a hand-over never makes another fight's pending changes live early. */
const wrNow=f=>S.wr?S.wr.clk+(f&&f.ho||0):0;
const wrLive=(f,t)=>t>=0&&!!S.wr&&wrNow(f)>=t;
function wrRulesBy(f){if(f.calm)return {};const by={},clk=S.wr?wrNow(f):Infinity;for(const r of wrRules()){if(r.on>clk)continue;(by[r.w]||(by[r.w]=[])).push(r);}return by;}
/* ---------- one war-room second of traffic, start to finish ----------
   L is a list of {c, x}: a component and how much of it is here. Rules apply in order; a limit lets through its Mbps of
   what it matches. st[rule id]: what it dropped of the attack (hit), of the target's real users (fp) and of everyone
   else (fpo), and what it saw. */
function wrApply(f,L,rs,st){if(!rs)return;for(const r of rs){let M=0;const ms=[];for(let i=0;i<L.length;i++){const m=wrM(f,r,L[i].c);ms.push(m);M+=L[i].x*m;}
  const s=st[r.id]||(st[r.id]={hit:0,fp:0,fpo:0,seen:0});s.seen+=M;if(M<=1e-12)continue;const k=1-(r.a==='limit'?Math.min(1,(r.v/1000)/M):0);if(k<=0)continue;
  for(let i=0;i<L.length;i++){const d=L[i].x*ms[i]*k;if(d<=0)continue;L[i].x-=d;const c=L[i].c;if(c.oth)s.fpo+=d;else if(c.lg)s.fp+=d;else s.hit+=d;}}}
const wrSum=(L,p)=>{let t=0;for(const o of L)if(!p||p(o.c))t+=o.x;return t;};
const wrAtk=c=>!c.lg&&!c.oth;
// The share of a component a blackhole on the target takes: its /32, or the whole prefix for a city's subscribers.
function wrBhShare(f,c){return f.tk==='bb'||f.tk==='isp'?1-wrFrac(c.s,{f:'dst',op:'=',v:'other'}):wrFrac(c.s,{f:'dst',op:'=',v:'ip'});}
// Where each component enters: the spread (w) moved toward the regions its sources live in.
function wrGeoW(f){const B={};for(const e of f.x.ex){const r=wrReg(e.c);B[r]=(B[r]||0)+e.w;}return B;}
function wrGw(c,B,sh){const g=c.s.geo;if(!g||typeof g!=='object')return null;const o={};let d=0;
  for(const r of WR_GEO){if(!(B[r]>0))continue;const v=(g[r]||0)*(sh?0.2:1)+(sh===r?0.8:0);o[r]=v;d+=v;}
  if(d<=0)return null;for(const r in o)o[r]=o[r]/d/B[r];return o;}
// What share of a fight's traffic is diverted now, and its flood's pulse.
const wrDiv=f=>f.x.sc&&wrLive(f,f.dv)?wrCl((wrNow(f)-f.dv)/WR_DIV_S):0,wrPul=f=>f.at.pu?(Math.floor(f.t/10)%2?0:2):1;
/* How a fight's diverted traffic fills the scrubbing centers: the nearest first, the rest spills to the next (#643).
   Fights share them, the one opened first served first: busy is what those before it take. */
function wrScFill(f,tin){const use={},fill=(g,v)=>g.x.sc.map(q=>{const busy=Math.min(q.g,use[q.c]||0),x=Math.min(v,q.g-busy);v-=x;use[q.c]=busy+x;return {c:q.c,g:x,cap:q.g,busy};});
  for(const g of S.wr?S.wr.f:[]){if(g.id===f.id)break;const d=wrDiv(g);if(d>0)fill(g,d*(g.cs.reduce((n,c)=>n+(c.g>0&&!c.in?c.g:0),0)*wrPul(g)+wrLegit(g).t.reduce((n,c)=>n+c.g,0)));}
  return fill(f,tin);}
// pt: a point to record what is there (net, an exit key, a city, scrub, target): the traffic breakdown reads it.
function wrEval(f,pt){const x=f.x,by=wrRulesBy(f),st={},clk=wrNow(f),tb=x.tb,L=wrLegit(f),B=wrGeoW(f);
  const pul=wrPul(f),d=wrDiv(f),rtOn=f.rt>=0&&clk-f.rt>=WR_RTBH_S,kn=k=>wrLive(f,f.kn[k]);
  const A=f.cs.filter(c=>c.g>0&&!c.in),T=L.t,AG=A.map(c=>wrGw(c,B,f.at.sh)),TG=T.map(c=>wrGw(c,B,null)),rec=pt?[]:null,put=(L2)=>{for(const o of L2)rec.push({c:o.c,x:o.x});};
  const res={tf:1,col:0,colS:0,atkO:0,atkD:0,lgO:0,ex:{},city:{},sc:null,tg:null,rules:st,d,rt:rtOn,pts:rec};
  let col=0;const cityB={},netL=pt==='net'?[]:null;
  for(const e of x.ex){const r=wrReg(e.c),items=[];
    for(let i=0;i<A.length;i++){const c=A[i],w=AG[i]?e.w*(AG[i][r]||0):e.w,v=c.g*pul*w*(1-d);if(v>0)items.push({c,x:v});}
    for(let i=0;i<T.length;i++){const c=T[i],w=TG[i]?e.w*(TG[i][r]||0):e.w,v=c.g*w*(1-d);if(v>0)items.push({c,x:v});}
    if(e.lg>0)for(const c of L.o)items.push({c,x:e.lg*c.sh});
    if(netL)for(const o of items)if(!o.c.oth)netL.push({c:o.c,x:o.x});
    const off=wrSum(items,wrAtk);res.atkO+=off;
    // Upstream: the blackhole, then Flowspec and tickets at this exit.
    if(rtOn&&e.rl<1)for(const o of items)if(!o.c.oth)o.x-=o.x*wrBhShare(f,o.c)*(1-e.rl);
    wrApply(f,items,by['fs:'+e.k],st);wrApply(f,items,by['tk:'+e.k],st);
    if(pt===e.k)put(items);
    // The port: what fits, and everyone on it loses the same share.
    const up=wrSum(items),fac=up>e.cap?e.cap/up:1,upA=wrSum(items,wrAtk);
    if(fac<1){for(const o of items){if(o.c.oth)col+=o.x*(1-fac);o.x*=fac;}}
    res.ex[e.k]={off,up:upA,cap:e.cap,fac,lg:e.lg};
    const cb=cityB[e.c]||(cityB[e.c]={L:[],up:0,port:0});cb.up+=upA;cb.port+=upA*fac;for(const o of items)cb.L.push(o);}
  if(netL)put(netL);
  // The scrubbing centers: what is diverted skips your ports (a magnet) and is cleaned up to their tiers (a sponge). They
  // drop only what your scrub rules and knobs match; over the capacity of all of them they drop blindly. The mix
  // is the same at each (wrScFill()), so they filter as one.
  if(d>0){const sL=[];for(const c of A)sL.push({c,x:c.g*pul*d});for(const c of T)sL.push({c,x:c.g*d});
    const tin=wrSum(sL),cap=x.sc.reduce((n,q)=>n+q.g,0),l=wrScFill(f,tin),got=l.reduce((n,q)=>n+q.g,0),fac=tin>got?got/tin:1;if(fac<1)for(const o of sL)o.x*=fac;
    if(pt==='scrub')put(sL);
    wrApply(f,sL,by.scrub,st);
    // TCP authentication: a spoofed SYN never answers the cookie, a spoofed ACK belongs to no connection.
    if(kn('synauth'))for(const o of sL){const sp=o.c.s.proto==='tcp'?wrFrac(o.c.s,{f:'flags',op:'=',v:'S'})+wrFrac(o.c.s,{f:'flags',op:'=',v:'A'}):0;if(sp<=0)continue;const k=o.c.lg?0.01:wrFrac(o.c.s,{f:'src',op:'=',v:'spoof'})*0.99;o.x-=o.x*sp*k;}
    if(kn('challenge'))for(const o of sL)if(o.c.l7)o.x*=o.c.lg?0.97:0.08;
    res.sc={in:tin,cap,fac,out:wrSum(sL),atk:wrSum(sL,wrAtk),l};
    for(const q of l){if(!(q.g>0))continue;const k=q.g/got,cb=cityB[q.c]||(cityB[q.c]={L:[],up:0,port:0});cb.scL=sL.map(o=>({c:o.c,x:o.x*k}));}}
  // Each POP: its edge ACL (after the port: a full port is already lost), then the backbone to the target.
  // Centers whose way back shares its tightest link share that link's room too, and its loss counts once.
  const back={},bbL={};for(const c in cityB){const b=x.bb[c];if(cityB[c].scL&&c!==f.tc&&b&&b[2])back[b[2]]=(back[b[2]]||0)+(cityB[c].scS=wrSum(cityB[c].scL));}
  const tgL=[];
  for(const c in cityB){const cb=cityB[c],L2=cb.L;if(pt===c)put(L2);wrApply(f,L2,by['edge:'+c],st);
    const tL=[];for(const o of L2)if(!o.c.oth&&o.x>0)tL.push(o);if(cb.scL)for(const o of cb.scL)if(o.x>0)tL.push(o);
    const scA=cb.scL?wrSum(cb.scL,wrAtk):0,out=wrSum(tL,wrAtk)-scA;let fac=1;
    if(c!==f.tc){const bb=x.bb[c];if(bb){const all=wrSum(tL)+bb[1]+(cb.scS!==undefined?back[bb[2]]-cb.scS:0);fac=all>bb[0]?bb[0]/all:1;const y=bb[1]*(1-fac);if(cb.scS===undefined)col+=y;else{const y0=bbL[bb[2]]||0;if(y>y0){col+=y-y0;bbL[bb[2]]=y;}}}else fac=0;}
    for(const o of tL){o.x*=fac;tgL.push(o);}
    res.city[c]={up:cb.up,port:cb.port,out,fac};}
  // Floods from inside (your own subscribers) arrive at the target without crossing any edge.
  const ins=f.cs.filter(c=>c.g>0&&c.in);
  // The target's port: the customer's own bandwidth with some headroom; its box filters after that.
  if(pt==='target')put(tgL);
  const P=tb*1.5,tin=wrSum(tgL),pf=tin>P?P/tin:1;for(const o of tgL)o.x*=pf;
  wrApply(f,tgL,by['host:'+f.tgt],st);
  let Ld=0,Lr=0,H=0,Y=0;for(const o of tgL){if(o.c.lg){Ld+=o.x;if(o.c.l7)Lr+=o.x;}else{res.atkD+=o.x;if(o.c.l7)H+=o.x;if(o.c.st)Y+=o.x;}}
  let Lo=0,Lr0=0;for(const c of T){Lo+=c.g;if(c.l7)Lr0+=c.g;}
  // The application: bots asking for random searches cost three times what a real visitor does.
  const fl7=H>0?Math.min(1,1.6*Math.max(Lr0,0.05*tb)/(Lr+3*H)):1;
  // Half-open connections: a SYN flood fills the table unless SYN cookies answer for it.
  const fst=Y>0&&!kn('syncookies')?Math.min(1,0.05*tb/Y):1;
  let W=0;for(const c of ins)W+=c.g*pul;const fdn=W>0?Math.min(1,0.05*tb/(W*(kn('dnsonly')?0.03:1))):1;
  res.lgO=Lo;res.tf=Lo>0?wrCl(Ld/Lo*fl7*fst*(0.2+0.8*fdn)):1;res.tg={in:tin,cap:P,fac:pf,fl7,fst,fdn};
  for(const id in st)col+=st[id].fpo;
  res.col=col;res.colS=x.srv>0?Math.min(1,col/x.srv):0;
  return res;}
/* ---------- the snapshot (called from ddosLoad()/ddosAfter() in compute(), only in this mode) ---------- */
// Spread of a live attack: remembered per exit; while its fight is open it does nothing to the day's routing, and after
// it what the fight left reaches the ports (u, per city) and the backbone (e, per city).
function wrSpread(a,m,sp,X){const W=a.wrF;
  if(!W||W.gone){const ex=[],paths={};for(const [e,g] of sp){ex.push([e,g/Math.max(a.gbps,1e-9)]);if(X.path&&!(e.city in paths))paths[e.city]=X.path(e.city,a.city);}
    for(const x of S.scrubs||[])if(X.path&&!(x.city in paths))paths[x.city]=X.path(x.city,a.city);
    m.wx={ex,paths};sp.clear();return;}
  for(const [e,g] of sp)sp.set(e,g*Math.min(5,W.u&&W.u[e.city]!==undefined?W.u[e.city]:1));}
// After routing: each exit's legit traffic, and the backbone's room from each city to the target.
function wrSnapAfter(m){const w=m.wx;if(!w||w.done)return;w.done=1;const ex=[];
  const byK={};for(const [e,sh] of w.ex){const k=e.k+':'+e.id,o=byK[k];if(o){o.cap+=e.cap;o.lg+=e.used;o.w+=sh;continue;}ex.push(byK[k]={k,c:e.city,x:e.k,n:e.net||'',cap:e.cap,lg:e.used,w:sh});}
  const bb={};for(const c in w.paths){const p=w.paths[c];if(!p){bb[c]=[0,0];continue;}let cap=Infinity,lg=0,hr=Infinity,id='';
    for(const l of p){const L=Math.max(0,(l.ld||0)-(l.jk||0)),h=l.cap-L;if(h<hr){hr=h;cap=l.cap;lg=L;id=String(l.id);}}bb[c]=p.length?[cap,lg,id]:[1e9,0];}
  m.wsnap={ex,bb};delete m.wx;}
