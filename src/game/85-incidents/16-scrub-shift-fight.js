/* ---------- Scrub Shift: a fight's life, the attacker, the outcome (docs/scrub-shift.md) ---------- */
// What the attacker and your colleagues say, by situation (labels kept in the fight's log).
const WR_SAY={hello:N_('wr.taunt_hello'),tut:N_('wr.taunt_tutorial'),vector:N_('wr.taunt_vector'),lenr:N_('wr.taunt_lenr'),carpet:N_('wr.taunt_carpet'),blend:N_('wr.taunt_blend'),
  proto:N_('wr.taunt_proto'),frag:N_('wr.taunt_frag'),geo:N_('wr.taunt_geo'),pulse:N_('wr.taunt_pulse'),http:N_('wr.taunt_http'),inside:N_('wr.taunt_inside'),esc:N_('wr.taunt_esc'),
  giveup:N_('wr.taunt_giveup'),broke:N_('wr.taunt_broke'),boss:N_('wr.boss_dns'),sales:N_('wr.sales_eta'),intern:N_('wr.intern_drop_all'),
  smug:N_('wr.taunt_smug'),smug2:N_('wr.taunt_smug2'),boss2:N_('wr.boss_slides'),sales2:N_('wr.sales_upsell'),sales3:N_('wr.sales_sla'),intern2:N_('wr.intern_unplug')};
const WR_STAFF=new Set(['boss','boss2','sales','sales2','sales3','intern','intern2']);
const WR_MUTS=['vector','lenr','carpet','blend','proto','frag','geo','pulse','http','inside','esc'];
const WR_GRADES=['F','C','B','A','S'];
// Last evaluation of each fight, for the War Room's numbers (never saved).
const WR_LAST=new WeakMap();
// What each rule did and what got through where, summed over a fight, for its postmortem (never saved).
const WR_ACC=new WeakMap();
function wrAcc(f,r){let A=WR_ACC.get(f);if(!A)WR_ACC.set(f,A={n:0,r:{},c:{}});A.n++;
  for(const id in r.rules){const s=r.rules[id];if(!(s.hit>0||s.fp>0||s.fpo>0))continue;let o=A.r[id];if(!o){const x=wrRules().find(q=>String(q.id)===id);A.r[id]=o={hit:0,fp:0,fpo:0,txt:x?wrRuleTxt(x,f):''};}o.hit+=s.hit;o.fp+=s.fp;o.fpo+=s.fpo;}
  for(const c in r.city){const q=r.city[c],o=A.c[c]||(A.c[c]={up:0,out:0});o.up+=q.up;o.out+=q.out;}}
const wrR=(v,d=3)=>+(+v).toFixed(d);
function wrSay(f,k,v){const l=WR_SAY[k];if(!l)return;f.log.push({t:f.t,k:WR_STAFF.has(k)?k.replace(/\d$/,''):'atk',l,...(v?{v}:{})});if(f.log.length>WR_LOG)f.log.splice(0,f.log.length-WR_LOG);}
/* A new attack in this mode (ddosAttack()): it hurts the day after its fight, so it is one day longer, and it is sized to
   hurt its target. The first of a game is a gentle lesson: one reflector, no tricks. */
function wrNewAttack(a){const tut=!(S.stats.wrQ>0);S.stats.wrQ=(S.stats.wrQ||0)+1;
  // Several times what the target uses (a SYN or HTTP flood needs less: it goes for the server, not the pipe), and from
  // a third to all of your ports to the world: sometimes they hold, sometimes the fight starts upstream.
  const tb=ddosTb(a,R),r1=Math.random(),r2=Math.random();let g=tut?3*tb:(a.vec==='http'?0.4+0.4*r1:a.vec==='syn'?1.2+1.3*r1:3+3*r1)*tb;
  g=Math.min(g,wrPorts()*(tut?0.3:0.3+0.6*r2));
  if(tut){a.vec='ntp';a.carpet=false;a.wrT=1;}
  a.gbps=Math.max(0.1,Math.round(g*10)/10);a.until+=1;a.wrq=1;}
// After the day's routing (ddosNewsRun()): open a fight for each new attack, with the snapshot that routing left.
function wrNews(){for(const a of ddosAll()){if(!a.wrq||wrFight(a.id))continue;delete a.fresh;const f=wrStart(a);if(!f)continue;
  toast(tr('wr.pager',{g:fmtG(a.gbps),vec:esc(DDOS_VEC[a.vec].n),who:esc(ddosWho(a))}),'bad',[{l:tr('wr.btn_open'),act:'wrOpen',args:{id:a.id}}],{a:'city',v:a.city});sfx('alert');}}
// Everything your network takes from the world: transit, private peering and exchange ports.
function wrPorts(){let g=0;for(const t of S.transit)g+=PORT[t.tier].g*(t.n||1);for(const p of S.pni)g+=pniG(p)*(p.n||1);for(const x in S.ixp)g+=ixCap(x);return Math.max(10,g);}
// No report yet (the route worker has not answered the day's routing): wait for it rather than drop the fight.
function wrStart(a){const m=ddosReport(a),sn=m&&m.wsnap;if(!m||m.offline===undefined&&!sn)return null;delete a.wrq;
  if(!sn||!sn.ex.length||!popUp(a.city)){a.wrF={gone:1,tf:1,u:{},e:{}};return null;}
  const tk=wrKind(a),sv=tk==='game'?WR_GAME_PORTS[wrHash(a.tgt)%WR_GAME_PORTS.length]:tk==='web'?443:0,cnt={};
  const ex=sn.ex.filter(e=>e.w>0).map(e=>{const fs=e.x==='t'&&wrFsNet(e.n)?1:0,ck=e.c+'-'+e.x;cnt[ck]=(cnt[ck]||0)+1;
    return {k:e.k,c:e.c,x:e.x,n:e.n,cap:wrR(e.cap,2),lg:wrR(e.lg,2),w:wrR(e.w,5),fs,t1:e.x==='t'&&!fs&&wrT1(e.n)?1:0,rl:e.x==='p'?(pniHonours(e.n)?0:1):RTBH_LEFT[e.x]??1,nm:ck+cnt[ck]};});
  const bb={};for(const c in sn.bb)bb[c]=[wrR(Math.min(sn.bb[c][0],1e9),2),wrR(sn.bb[c][1],2),...(sn.bb[c][2]?[sn.bb[c][2]]:[])];
  // Every scrubbing center with a way back to the target, nearest first.
  const near=(S.scrubs||[]).filter(x=>popUp(x.city)).sort((p,q)=>kmBetween(a.city,p.city)-kmBetween(a.city,q.city)),back=near.filter(x=>x.city===a.city||bb[x.city]&&bb[x.city][0]>0),xs=back.length?back:near.slice(0,1);
  const sp=ddosSpicy(),T=a.wrT?90:Math.max(120,Math.min(300,120*Math.max(1,a.until-a.start-1)));
  const f={id:a.id,tgt:a.tgt,tc:a.city,tk,sv,vec:a.vec,g0:a.gbps,T,t:0,tut:a.wrT?1:0,cp:a.carpet&&!a.wrT?1:0,
    x:{ex,bb,tb:wrR(ddosTb(a,R),2),srv:wrR(Math.max(1,R.served||0),2),sc:xs.length?xs.map(x=>({c:x.city,g:SCRUB_TIERS[x.tier||0].g})):null},
    cs:[],q:1,rt:-1,dv:-1,kn:{},at:{b:Math.round(a.gbps*T*(1.8+0.6*Math.random())*(sp?1.5:1)),p:1,nx:sp?10+Math.round(Math.random()*10):15+Math.round(Math.random()*15),mu:[],sh:null,pu:0,es:0,gone:0,e:0},
    sc:{tf:0,col:0,n:0,sp:0},ck:{tf:0,n:0},h:[],log:[]};
  f.cs=wrVecComps(f,a.vec,a.gbps);
  if(!S.wr)S.wr={f:[],spd:1,pz:false,clk:0};S.wr.f.push(f);if(!UI.wrTab||!wrFight(UI.wrTab))UI.wrTab=f.id;
  wrSay(f,f.tut?'tut':'hello');return f;}
// One war-room second of one fight. True when it is over.
function wrTick1(f){f.t++;const A=f.at;let g=0;for(const c of f.cs)g+=c.g;A.b-=g;
  const r=wrEval(f);WR_LAST.set(f,r);wrAcc(f,r);f.sc.tf+=r.tf;f.sc.col+=r.colS;f.sc.n++;f.ck.tf+=r.tf;f.ck.n++;
  const hs=Math.max(1,Math.ceil(f.T/WR_HIST));if(f.t%hs===0){f.h.push([f.t,wrR(r.tf),wrR(r.colS,4),wrR(r.atkO,1)]);if(f.h.length>WR_HIST)f.h.shift();}
  // Your colleagues help in their own ways: the boss wants a cause and a deck, sales an ETA every minute, the intern ideas.
  if(!f.tut){if(f.t===15)wrSay(f,'boss');else if(f.t===75)wrSay(f,'boss2');else if(f.t===25&&r.tf<0.5)wrSay(f,'intern');else if(f.t===55&&r.colS>0.004)wrSay(f,'intern2');
    else if(f.t%60===45&&r.tf<0.9)wrSay(f,f.t===45?'sales':f.t%120===45?'sales3':'sales2');}
  if(A.b<=0&&!A.gone)wrGiveUp(f,'broke');else if(f.t>=A.nx&&!A.gone)wrAI(f,r);
  return f.t>=f.T||!!A.gone;}
/* Advance every open fight by dt war-room seconds; fights that end are resolved. Returns how many ended. Fights whose
   attack is gone (a hack back, its POP closed) end at once. */
function wrTick(dt=1){if(!wrActive())return 0;let n=0;
  for(let s=0;s<Math.max(1,Math.round(dt));s++){if(!wrActive())break;S.wr.clk++;
    for(const f of S.wr.f.slice()){const a=ddosAll().find(x=>x.id===f.id);if(!a){f.at.gone=f.at.gone||1;wrResolve(f,false);n++;continue;}if(wrTick1(f)){wrResolve(f,false);n++;}}}
  return n;}
// The War Room's own clock, from the frame (runClock): pausable, ×1/×2/×4, and the day clock holds meanwhile. A clock
// an agent keeps (UI.clockLocked) has no pause: a pause there (one left in a save) would hold the days for good.
function wrClock(ms){const W=S.wr;if(!W||W.pz&&!UI.clockLocked){UI.wrAcc=0;return;}UI.wrAcc=(UI.wrAcc||0)+ms*(W.spd||1)/1000;let n=0,done=0;
  while(UI.wrAcc>=1&&n<8&&wrActive()){UI.wrAcc-=1;done+=wrTick(1);n++;}if(UI.wrAcc>8)UI.wrAcc=0;
  if(done)after();else if(n)UI.panelsDue=true;}
// Holds the day clock while a fight is open. A save loaded with an attack whose fight never started gets it now.
function wrHold(){if(!wrOn())return false;if(R&&R.ddos)for(const a of ddosAll())if(a.wrq&&!wrFight(a.id))wrStart(a);return wrActive();}
// A day forced past the War Room (the agent's advance, tests): every open fight is handed over first.
function wrHandAll(){if(!wrActive())return;for(const f of S.wr.f.slice())wrResolve(f,true);}
/* ---------- the attacker: every 20 to 40 seconds it looks at how it is doing ----------
   Losing, it loses patience and changes what you are filtering on; at no patience left it goes home. Winning, it may
   rent more. BGP at 3 a.m.: it checks faster, pays for more and sometimes changes two things at once. */
function wrAI(f,r){const A=f.at,sp=ddosSpicy(),eff=1-f.ck.tf/Math.max(1,f.ck.n);f.ck={tf:0,n:0};A.e=wrR(eff);
  A.nx=f.t+Math.round(sp?12+Math.random()*13:20+Math.random()*20);if(f.tut)return;
  if(eff<0.35){A.p=wrR(A.p-(sp?0.17:0.25));if(A.p<=0.001){wrGiveUp(f,'giveup');return;}wrMutate(f,r);if(sp&&Math.random()<0.35)wrMutate(f,r);}
  else if(eff>0.75){if(A.es<(sp?2:1)&&Math.random()<0.3)wrMut(f,'esc');else wrSay(f,f.t%2?'smug':'smug2');}}
// What hurts the attacker most decides what it changes: a rule on source ports invites another reflector, on lengths
// random lengths, on the target's address a carpet over its /24, rules in one region a botnet somewhere else.
function wrMutate(f,r){const A=f.at,R2=wrRules(),hit=Object.entries(r.rules).filter(([,s])=>s.hit>0).sort((a,b)=>b[1].hit-a[1].hit).map(([id,s])=>[R2.find(x=>String(x.id)===id),s]).filter(x=>x[0]);
  const F=new Set();let dIp=false;for(const [x] of hit.slice(0,4))for(const c of x.c){F.add(c.f);if(c.f==='dst'&&String(c.v)==='ip')dIp=true;}
  const reg={};for(const [x,s] of hit)if(wrKindOf(x.w)==='edge'||wrKindOf(x.w)==='fs'||wrKindOf(x.w)==='tk'){const c=x.w.startsWith('edge:')?x.w.slice(5):(f.x.ex.find(e=>x.w.endsWith(':'+e.k))||{}).c;if(c){const g=wrReg(c);reg[g]=(reg[g]||0)+s.hit;}}
  const B=wrGeoW(f),regs=WR_GEO.filter(g=>B[g]>0),totH=Object.values(reg).reduce((a,b)=>a+b,0),topR=Object.keys(reg).sort((a,b)=>reg[b]-reg[a])[0];
  const used=k=>A.mu.filter(x=>x===k).length,c=[],add=(k,w)=>{if(w>0&&used(k)<(k==='vector'||k==='esc'?2:1))c.push([k,w]);};
  if(F.has('sport')||F.has('fp'))add('vector',3);if(F.has('len'))add('lenr',3);if((dIp||r.rt)&&!f.cp)add('carpet',3);
  if(F.has('dport')&&f.sv)add('blend',3);if(F.has('proto'))add('proto',2);if((F.has('sport')||F.has('dport'))&&!F.has('frag'))add('frag',2);
  if(regs.length>1&&totH>0&&reg[topR]/totH>0.6&&A.sh!==regs.find(g=>g!==topR))add('geo',3);
  if(r.d>0||hit.some(([x])=>x.w==='scrub'))add('pulse',2);
  if((f.tk==='web'||f.tk==='game')&&!f.cs.some(c=>c.l7))add('http',hit.length?1.5:1);if(f.tk==='bb'||f.tk==='isp')add('inside',1);
  add('esc',1);
  let t=c.reduce((n,x)=>n+x[1],0)*Math.random();for(const [k,w] of c){t-=w;if(t<=0){wrMut(f,k,{reg,regs});return;}}}
// A component changed is a new component (a new id: cached matches stay right).
const wrRe=(f,c,s)=>{c.id='a'+(f.q++);c.s={...c.s,...s};};
function wrStyle(f,c){if(f.at.mu.includes('lenr')&&c.s.frag!=='yes'&&typeof c.s.len!=='string')c.s.len='100-1400';
  if(f.at.mu.includes('blend')&&f.sv&&c.s.dport!=='-'&&c.s.proto!=='gre')c.s.dport=f.sv;return c;}
function wrMut(f,k,o={}){const A=f.at,atk=f.cs.filter(c=>!c.in&&!c.l7),tot=atk.reduce((n,c)=>n+c.g,0)||f.g0;A.mu.push(k);
  if(k==='vector'){const have=new Set(f.cs.map(c=>c.s.fp)),opts=Object.keys(WR_REFL).filter(v=>!have.has(v)),v=opts.length?pick(opts):'ssdp',refl=f.cs.filter(c=>c.s.src==='refl'),gr=refl.reduce((n,c)=>n+c.g,0);
    const drop=refl.length?refl:atk;f.cs=f.cs.filter(c=>!drop.includes(c)).concat(wrVecComps(f,v,refl.length?gr:tot).map(c=>wrStyle(f,c)));}
  else if(k==='lenr'){for(const c of atk)if(c.s.frag!=='yes'&&typeof c.s.len!=='string')wrRe(f,c,{len:'100-1400'});}
  else if(k==='carpet'){f.cp=1;for(const c of f.cs)if(!c.in)wrRe(f,c,{dst:{ip:0.004,pfx:0.996}});}
  else if(k==='blend'){for(const c of atk)if(c.s.dport!=='-'&&c.s.proto!=='gre')wrRe(f,c,{dport:f.sv});}
  else if(k==='proto'){const udp=atk.reduce((n,c)=>n+(c.s.proto==='udp'?c.g:0),0)>tot/2;f.cs=f.cs.filter(c=>!atk.includes(c)).concat(wrVecComps(f,udp&&Math.random()<0.6?'ack':'gre',tot).map(c=>wrStyle(f,c)));}
  else if(k==='frag'){const add=[];for(const c of atk)if(c.s.proto==='udp'&&c.s.frag!=='yes'){const g=c.g*0.4;c.g=wrR(c.g-g,4);wrRe(f,c,{});add.push({id:'a'+(f.q++),g:wrR(g,4),s:{...c.s,sport:'-',dport:'-',len:1480,frag:'yes'}});}f.cs=f.cs.concat(add);}
  else if(k==='geo'){const regs=o.regs||WR_GEO,reg=o.reg||{};A.sh=regs.slice().sort((a,b)=>(reg[a]||0)-(reg[b]||0)||(a<b?-1:1))[0]||null;}
  else if(k==='pulse')A.pu=1;
  else if(k==='http')f.cs=f.cs.concat(wrVecComps(f,'http',0.6*f.x.tb));
  else if(k==='inside')f.cs=f.cs.concat(wrVecComps(f,'inside',0.25*f.x.tb));
  else if(k==='esc'){for(const c of f.cs)c.g=wrR(c.g*1.5,4);A.es++;}
  if(f.cs.length>24)f.cs=f.cs.sort((a,b)=>b.g-a.g).slice(0,24);
  wrSay(f,k);}
function wrGiveUp(f,why){f.at.gone=why==='broke'?2:1;for(const c of f.cs)c.g=0;wrSay(f,why);}
/* ---------- the outcome ----------
   Availability of the target over the fight (after the attacker gives up, the rest counts as served), minus twice
   the share of everyone else's traffic lost on the way: full ports, a full backbone and your rules' false positives. */
function wrScore(f){const rest=f.at.gone?Math.max(0,f.T-f.t):0,n=Math.max(1,f.sc.n+rest),avail=(f.sc.tf+rest)/n,col=f.sc.col/n,pts=100*avail-200*col;
  const grade=pts>=95&&col<0.002&&avail>=0.95?'S':pts>=85?'A':pts>=70?'B':pts>=52?'C':'F';return {avail,col,pts,grade};}
// Ends a fight (ff: the night shift plays out the rest with the rules you left). What it left sets what the attack does
// to the routing for the rest of its days (a.wrF, read by ddosLoad()). The caller recomputes (after()).
function wrResolve(f,ff){if(ff&&!f.at.gone)while(f.t<f.T&&!f.at.gone){f.ho=(f.ho||0)+1;if(wrTick1(f))break;}
  const r=wrEval(f),sc=wrScore(f),a=ddosAll(S,false).find(x=>x.id===f.id);
  if(a){delete a.wrq;delete a.wrT;
    if(f.at.gone){a.wrF={gone:1,tf:1,u:{},e:{}};a.until=Math.min(a.until,S.day+1);}
    else{const u={},e={},W={};for(const x of f.x.ex)W[x.c]=(W[x.c]||0)+x.w;
      for(const c in r.city){const q=r.city[c],base=a.gbps*(W[c]||0);if(base>0)u[c]=wrR(q.up/base);if(q.port>0)e[c]=wrR(Math.min(1,q.out/q.port));}
      a.wrF={u,e,tf:wrR(sc.avail),g:sc.grade};if(r.rt){a.bh=true;a.sac=1;}}}
  const st=S.stats,b=a?ddosBiz(a):null,K=Math.round(4000*eraMul()),gi=WR_GRADES.indexOf(sc.grade)+1;
  st.wrN=(st.wrN||0)+1;st['wr'+sc.grade]=(st['wr'+sc.grade]||0)+1;st.wrBest=Math.max(st.wrBest||0,gi);if(f.at.gone===1)st.wrWon=(st.wrWon||0)+1;
  const bonus=sc.grade==='S'?4*K:sc.grade==='A'?2*K:sc.grade==='B'?K:0;if(bonus)S.cash+=bonus;
  if(b)b.mood=clamp(b.mood+({S:8,A:8,B:4,C:-5,F:-15})[sc.grade],0,100);
  const cred=sc.col>0.003&&R?Math.round(sc.col*(R.revMo||0)*0.5):0;if(cred>0)S.cash-=cred;
  const who=a?ddosWho(a):'';
  if(UI.started!==false)toast(`<b>${tr('wr.result',{grade:sc.grade,who:esc(who),p:pct(sc.avail),c:pct(sc.col)})}</b>`+(bonus?'<br>'+tr('wr.bonus',{cash:fmt$(bonus)}):'')+(cred?'<br>'+tr('wr.credits',{cash:fmt$(cred)}):'')+(sc.grade==='F'?'<br><i>'+tr('wr.lost')+'</i>':''),sc.grade==='F'||sc.grade==='C'?'bad':'goal');
  // The postmortem is the UI's: the fight as it ended, with its score (not saved).
  UI.wrDone=[{f,sc,bonus,cred},...(UI.wrDone||[])].slice(0,5);
  S.wr.f=S.wr.f.filter(x=>x!==f);if(UI.wrTab===f.id)UI.wrTab=S.wr.f.length?S.wr.f[0].id:null;
  if(!S.wr.f.length){S.wr=null;for(const x of wrRules())x.on=0;}
  return sc;}
/* Rules left behind keep matching real traffic on ordinary days: a rule at a POP (or at a transit's Flowspec there) that
   drops what the city's users receive costs that share of the city's traffic in compute(). A rule scoped to the victim's
   addresses (dst=ip or dst=pfx) never touches anyone else. Cached by the rules themselves. */
let WR_DL={k:null,v:null};
const wrDayMix=()=>WR_LEG.bb.map(([sh,s])=>[sh,wrSig(s,'other')]);
// What one standing rule does on an ordinary day: [city, share of its traffic it drops], or null.
function wrRuleDay(r,mix){const kd=wrKindOf(r.w);let c=null,wt=1;if(kd==='edge')c=r.w.slice(5);else if(kd==='fs'||kd==='tk'){const t=S.transit.find(x=>'t:'+x.id===r.w.slice(3));if(t){c=t.city;wt=0.5;}}
  if(!c||!S.pops[c])return null;let m=0;for(const [sh,s] of mix)m+=sh*wrMatch(s,r);return m>0?[c,Math.min(1,m*wt*(r.a==='limit'?0.8:1))]:null;}
function wrDayLoss(){const rs=S.wrRules,k=JSON.stringify(rs);if(WR_DL.k===k)return WR_DL.v;const v={},mix=wrDayMix();
  for(const r of rs){const d=wrRuleDay(r,mix);if(d)v[d[0]]=1-(1-(v[d[0]]||0))*(1-d[1]);}
  WR_DL={k,v:Object.keys(v).length?v:null};return WR_DL.v;}
/* ---------- saves: S.wr and S.wrRules exist only in this mode; anything odd is repaired or the fight ends ---------- */
const WR_SIG_K=new Set(WR_FIELDS),WR_TK=['web','game','bb','isp'];
function wrSigOk(s){if(!s||typeof s!=='object'||Array.isArray(s))return null;const o={};
  for(const k of Object.keys(s)){if(!WR_SIG_K.has(k))continue;const v=s[k];
    if(typeof v==='number'&&Number.isFinite(v))o[k]=v;else if(typeof v==='string')o[k]=v.slice(0,40);
    else if(v&&typeof v==='object'&&!Array.isArray(v)){const d={};let n=0;for(const j of Object.keys(v).slice(0,40)){const x=+v[j];if(Number.isFinite(x)&&x>=0){d[String(j).slice(0,40)]=x;n++;}}if(n)o[k]=d;}}
  return o;}
function wrCondOk(c){if(!c||typeof c!=='object'||!WR_FIELDS.includes(c.f)||!WR_OPS.includes(c.op))return null;const v=c.v;
  // A number may sit one past its range: the console writes len>=0 as len>-1 and sport<=65535 as sport<65536.
  if(WR_NUM.has(c.f)){const n=typeof v==='number'||typeof v==='string'&&/^-?\d{1,9}$/.test(v)?Math.round(+v):NaN;return Number.isFinite(n)&&n>=-1&&n<=WR_MAX[c.f]+1?{f:c.f,op:c.op,v:n}:null;}return typeof v==='string'||typeof v==='number'?{f:c.f,op:c.op,v:String(v).slice(0,40).toLowerCase()}:null;}
function wrWhereOk(w,s){if(typeof w!=='string')return false;const k=wrKindOf(w),rest=w.slice(k.length+1);
  if(k==='edge')return !!s.pops[rest];if(k==='fs'||k==='tk')return rest.startsWith('t:')&&s.transit.some(t=>t&&t.id===rest.slice(2));if(k==='scrub')return w==='scrub';if(k==='host')return rest.length>0&&rest.length<=60;return false;}
function wrSanitize(s){const on=s.mode==='normal'&&s.rules&&Array.isArray(s.rules.mods)&&s.rules.mods.includes('scrubshift');
  const atks=[s.ev.ddos,...(s.ev.ddosMore||[])].filter(Boolean);
  if(!on){s.wr=null;s.wrRules=[];for(const a of atks){delete a.wrq;delete a.wrF;delete a.wrT;}return;}
  // A rule with anything it cannot read (a match, its action, a limit out of range) goes: read as another rule, it would
  // filter something the player never asked for (an unreadable limit as 0 Mbps drops everything it matches).
  const ids=new Set(),limOk=v=>typeof v==='number'&&Number.isFinite(v)&&v>=1&&v<=WR_LIM_MAX;
  s.wrRules=(Array.isArray(s.wrRules)?s.wrRules:[]).filter(r=>r&&typeof r==='object'&&wrWhereOk(r.w,s)&&(r.a==='drop'||r.a==='limit'&&limOk(r.v))&&Array.isArray(r.c)&&r.c.length<=WR_CONDS_MAX&&r.c.every(wrCondOk)).map(r=>{const id=int(r.id,1,1e9,1);
    const o={id,w:r.w,a:r.a,v:r.a==='limit'?Math.round(r.v):0,c:r.c.map(wrCondOk),on:Math.max(0,num(r.on,0))};if(typeof r.t==='string'&&r.t&&r.t.length<=60&&wrScoped(o))o.t=r.t;return o;})
    .filter(r=>!ids.has(r.id)&&ids.add(r.id)).slice(0,WR_RULES_MAX);
  for(const a of atks){if(a.wrF!==undefined){const F=a.wrF&&typeof a.wrF==='object'?a.wrF:{},o={tf:clamp(num(F.tf,1),0,1),u:{},e:{}};if(F.gone)o.gone=1;if(WR_GRADES.includes(F.g))o.g=F.g;
      for(const k of ['u','e'])if(F[k]&&typeof F[k]==='object')for(const c of Object.keys(F[k]))if(isCity(c))o[k][c]=clamp(num(F[k][c],1),0,5);a.wrF=o;}
    a.wrq=a.wrq&&a.wrF===undefined?1:undefined;if(!a.wrq)delete a.wrq;a.wrT=a.wrT?1:undefined;if(!a.wrT)delete a.wrT;}
  const W=s.wr&&typeof s.wr==='object'&&Array.isArray(s.wr.f)?s.wr:{f:[]};
  const fights=[];for(const f of W.f){const a=atks.find(x=>f&&x.id===f.id);if(!a||a.wrF!==undefined||!f||typeof f!=='object')continue;const x=f.x&&typeof f.x==='object'?f.x:{};
    const ex=(Array.isArray(x.ex)?x.ex:[]).filter(e=>e&&typeof e==='object'&&isCity(e.c)&&['t','ix','p'].includes(e.x)).slice(0,200).map(e=>({k:String(e.k).slice(0,60),c:e.c,x:e.x,n:typeof e.n==='string'?e.n.slice(0,20):'',
      cap:clamp(num(e.cap,0),0,1e9),lg:clamp(num(e.lg,0),0,1e9),w:clamp(num(e.w,0),0,1),fs:e.fs?1:0,t1:e.t1?1:0,rl:clamp(num(e.rl,1),0,1),nm:String(e.nm||'').slice(0,30)}));
    if(!ex.length){a.wrq=1;continue;}// no snapshot: the fight starts again from the next routing
    const bb={};if(x.bb&&typeof x.bb==='object')for(const c of Object.keys(x.bb))if(isCity(c)&&Array.isArray(x.bb[c]))bb[c]=[clamp(num(x.bb[c][0],0),0,1e9),clamp(num(x.bb[c][1],0),0,1e9),...(typeof x.bb[c][2]==='string'&&x.bb[c][2]?[x.bb[c][2].slice(0,60)]:[])];
    // A fight saved before every center counted has its one scrubber as an object.
    const sq=new Set(),sl=(Array.isArray(x.sc)?x.sc:[x.sc]).filter(q=>q&&isCity(q.c)&&!sq.has(q.c)&&sq.add(q.c)).map(q=>({c:q.c,g:clamp(num(q.g,100),0,1e6)})),sc=sl.length?sl:null,T=int(f.T,30,600,120);
    const cs=(Array.isArray(f.cs)?f.cs:[]).slice(0,24).map(c=>{const s2=c&&wrSigOk(c.s);if(!s2)return null;const o={id:String(c.id).slice(0,12),g:clamp(num(c.g,0),0,1e7),s:s2};for(const k of ['l7','st','in','dn'])if(c[k])o[k]=1;return o;}).filter(Boolean);
    const A=f.at&&typeof f.at==='object'?f.at:{},kn={};if(f.kn&&typeof f.kn==='object')for(const k of WR_KNOBS)if(f.kn[k]!==undefined)kn[k]=num(f.kn[k],-1);
    const g=v=>Array.isArray(v)?v:[];
    fights.push({id:f.id,tgt:a.tgt,tc:a.city,tk:WR_TK.includes(f.tk)?f.tk:'web',sv:int(f.sv,0,65535,0),vec:a.vec,g0:clamp(num(f.g0,a.gbps),0,1e7),T,t:int(f.t,0,T,0),tut:f.tut?1:0,cp:f.cp?1:0,
      x:{ex,bb,tb:Math.max(0.1,num(x.tb,1)),srv:Math.max(1,num(x.srv,1)),sc},cs,q:int(f.q,1,1e6,cs.length+1),rt:num(f.rt,-1),dv:num(f.dv,-1),kn,
      at:{b:num(A.b,0),p:clamp(num(A.p,1),0,1),nx:num(A.nx,0),mu:g(A.mu).filter(m=>WR_MUTS.includes(m)).slice(0,20),sh:WR_GEO.includes(A.sh)?A.sh:null,pu:A.pu?1:0,es:int(A.es,0,10,0),gone:int(A.gone,0,2,0),e:clamp(num(A.e,0),0,1)},
      sc:{tf:Math.max(0,num(f.sc&&f.sc.tf,0)),col:Math.max(0,num(f.sc&&f.sc.col,0)),n:Math.max(0,num(f.sc&&f.sc.n,0)),sp:Math.max(0,num(f.sc&&f.sc.sp,0))},
      ck:{tf:Math.max(0,num(f.ck&&f.ck.tf,0)),n:Math.max(0,num(f.ck&&f.ck.n,0))},
      h:g(f.h).filter(p=>Array.isArray(p)&&p.length===4).slice(-WR_HIST).map(p=>p.map(v=>num(v,0))),
      log:g(f.log).filter(l=>l&&Object.values(WR_SAY).includes(l.l)).slice(-WR_LOG).map(l=>{const o={t:num(l.t,0),k:['atk','boss','sales','intern'].includes(l.k)?l.k:'atk',l:l.l};return o;})});}
  // Ids of components are unique within a fight: the counter starts past every id there, and a hand-edited duplicate
  // gets a fresh one.
  for(const f of fights){for(const c of f.cs){const m=/^a(\d{1,7})$/.exec(c.id);if(m&&+m[1]>=f.q)f.q=+m[1]+1;}
    const seen=new Set();for(const c of f.cs){if(seen.has(c.id))c.id='a'+(f.q++);seen.add(c.id);}}
  // An attack whose fight was lost in the file fights again from the next routing.
  for(const a of atks)if(a.wrF===undefined&&!a.wrq&&!fights.some(f=>f.id===a.id))a.wrq=1;
  s.wr=fights.length?{f:fights,spd:[1,2,4].includes(W.spd)?W.spd:1,pz:!!W.pz,clk:Math.max(0,num(W.clk,0))}:null;
  if(!s.wr)for(const r of s.wrRules)r.on=0;}
