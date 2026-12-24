/* ---------- the chaos monkey: a visitor that breaks things on purpose ----------
   Like the real one (Netflix, 2011): something switches off random bits of production so you find out whether the
   rest copes. Now and then, in On-call and BGP at 3 a.m. only, a monkey moves in for 120 to 240 days and breaks one
   thing every couple of weeks: a tube, a router, a building's power, an upstream or an exchange, going for whatever has
   no backup first. Its hits stand in for the usual random failures while it is here, so the visit is a test, not a
   pile-on. Every hit is judged on its own (mkScore): clean ones earn a share of the bonus, a visit without a felt one
   all of it. Each clean visit brings a smarter monkey next time (MK_LV), a bad one a dimmer one; a banana sends it home
   early. S.monkey: next (day of the next visit, null until the first tick), on, start, until, snip (day of the next
   hit), n (hits), hurt (hits customers felt), c (city it last hit), lv (its rank, 1 to 4), log (this visit's hits, for
   the report), last (the last report) and dr (a drill under way): both in 41-chaos-report.js. */
const MK_SNIPS=[N_('chaos_monkey.snip_unplugged'),N_('chaos_monkey.snip_sprayed'),N_('chaos_monkey.snip_to_see')];
// Its rank: how hard it goes for weak spots (w), days a repair takes on top (d), the chance a hit is a double (two), its bonus (pay).
const MK_LV=[null,{n:N_('chaos_monkey.rank_1'),w:5,d:0,two:0,pay:1},{n:N_('chaos_monkey.rank_2'),w:8,d:0,two:0,pay:1.25},{n:N_('chaos_monkey.rank_3'),w:12,d:1,two:0,pay:1.5},{n:N_('chaos_monkey.rank_4'),w:20,d:1,two:0.25,pay:2}];
const MK_LOG=60,MK_FELT=0.1; // hits a report keeps; the share of its traffic a city or circuit must lose to notice
const mkRank=()=>clamp((S.monkey&&S.monkey.lv)|0,1,MK_LV.length-1),mkLv=()=>MK_LV[mkRank()];
const mkSpicy=()=>rule('chaos')==='spicy';
// Only the real game with real chaos: not Change Freeze (calm), Sandbox, puzzles or scenarios.
function mkElig(){return !!S&&S.mode!=='sandbox'&&S.mode!=='puzzle'&&!S.scn&&!S.lost&&['normal','spicy'].includes(rule('chaos'));}
const mkOn=()=>!!(S&&S.monkey&&S.monkey.on&&mkElig());
const rint=(a,n)=>a+Math.floor(Math.random()*n);
// A quarter of a month's revenue to send it home; half a month's as the bonus for outlasting it.
const mkBananaCost=()=>Math.round(Math.min(1e6,Math.max(10000,(R.revMo||0)*0.25))/1000)*1000;
const mkBananaActs=()=>modeOn('perseverance')?[]:[{l:tr('chaos_monkey.banana',{cost:fmt$(mkBananaCost())}),act:'mkBanana',args:{}}];
const mkBonus=()=>Math.round(Math.min(2e6,Math.max(20000,(R.revMo||0)*0.5))/1000)*1000;
// What the visit has earned: the whole bonus if nobody noticed anything, else half of it shared over the clean hits.
const mkPay=M=>M.n>0?Math.round(mkBonus()*mkLv().pay*(M.hurt?0.5*(M.n-M.hurt)/M.n:1)/1000)*1000:0;
// Is there another way between this tube's ends once its trench is gone? If not, it is a weak spot. On a branched
// cable each segment it runs over is tried on its own: one whose cut leaves no way round is enough.
function mkWeak(l){return linkUnits(l).some(u=>mkCutOff(l,u));}
function mkCutOff(l,u){const adj={};
  for(const x of S.links){if(x===l||cutHits(x,u)||linkDown(x))continue;(adj[x.a]||(adj[x.a]=[])).push(x.b);(adj[x.b]||(adj[x.b]=[])).push(x.a);}
  const seen=new Set([l.a]),q=[l.a];while(q.length){const c=q.pop();if(c===l.b)return false;for(const n of adj[c]||[])if(!seen.has(n)){seen.add(n);q.push(n);}}return true;}
function mkTick(d){runNow(mkTickRun(d));}
// The monkey's day as a step of the day: a snip's yield is the routing that tells what it cost.
function* mkTickRun(d){const M=S.monkey;if(!M)return;
  if(M.dr){yield* mkDrillRun(d);return;}// a drill the player ordered: a visit waits until it is over
  if(!mkElig()){if(M.on)mkLeave('quiet');return;}
  // The first visit is spread by the ASN, not the dice, so a game's other luck stays exactly as it was.
  if(M.next==null)M.next=d+(mkSpicy()?180:270)+(S.asn||0)%120;
  if(!M.on){if(d<M.next)return;if(S.links.filter(l=>l.kind!=='vxc'&&!linkDown(l)).length<3||!hsDirAsk('monkey',2)){M.next=d+30;return;}mkArrive(d);return;}
  if(d>=M.until){mkLeave();return;}
  if(d>=M.snip){yield* mkSnipRun();M.snip=d+(mkSpicy()?rint(9,7):rint(14,11));}}
function mkArrive(d){const M=S.monkey,cs=Object.keys(S.pops),len=mkSpicy()?rint(180,61):rint(120,121);
  S.stats.mkMet=(S.stats.mkMet||0)+1;
  Object.assign(M,{on:1,start:d,until:d+len,snip:d+3,n:0,hurt:0,log:[],c:cs.length?pick(cs):S.home});
  toast(tr('chaos_monkey.moved_in',{n:len,rank:tr(mkLv().n)}),'bad',mkBananaActs(),{a:'tab',v:'noc'});sfx('alert');track('monkey_arrive');
  if(typeof mkStart==='function'&&CITY[M.c])mkStart(M.c);}
function mkSnip(){runNow(mkSnipRun());}
function* mkSnipRun(){if(!hsDirAsk('snip',0.5))return;// a Hyperscaler's director lets a hit through only between crises (38-hyper-director.js)
  if(hsKong()){yield* hsKongRun();return;}// a Hyperscaler's regions meet Chaos Kong (38-hyper-failover.js)
  const L=mkLv(),h=mkAim(L.w);if(!h)return;yield* mkHitRun(h,L.d);
  if(L.two&&mkOn()&&Math.random()<L.two){const g=mkAim(L.w,h.k);if(g)yield* mkHitRun(g,L.d);}}
/* What it goes for: a kind of thing (tubes most often), then one of those, w times likelier when nothing backs it up.
   With c only things in that city, with k0 never that kind again. A hit is {k: the incident's type, o: the thing}. */
const MK_KINDS=[['cut',4],['crash',2],['power',1.5],['transit',1.5],['ixloop',1.5]];
function mkAims(k,c){const up=x=>popUp(x)&&(!c||x===c);
  if(k==='cut')return S.links.filter(l=>l.kind!=='vxc'&&!linkDown(l)&&(!c||l.a===c||l.b===c));
  if(k==='crash')return Object.keys(S.pops).filter(x=>up(x)&&!(S.pops[x].rdown>S.day));
  if(k==='power')return Object.keys(S.pops).filter(up);
  if(k==='transit')return S.transit.filter(t=>!(t.down>S.day)&&up(t.city));
  return Object.keys(S.ixp).filter(x=>up(ixCity(x))&&!(S.ev.ixdown&&S.ev.ixdown[x]>S.day));}
function mkBare(k,o){const p=S.pops[o];
  return k==='cut'?mkWeak(o):k==='crash'?(p.routers||1)<2:k==='power'?!p.gen&&!p.site2:k==='transit'?!S.transit.some(t=>t!==o&&!(t.down>S.day)):false;}
function mkPick(k,w,c){const all=mkAims(k,c);if(!all.length)return null;
  // A sample keeps the weak-spot search cheap on big networks.
  const smp=all.length>40?Array.from({length:40},()=>pick(all)):all;return {k,o:pick(smp.flatMap(x=>mkBare(k,x)?Array(w).fill(x):[x]))};}
function mkAim(w,k0){const ks=MK_KINDS.filter(([k])=>k!==k0&&mkAims(k).length);if(!ks.length)return null;
  let r=Math.random()*ks.reduce((a,x)=>a+x[1],0);for(const [k,x] of ks)if((r-=x)<=0)return mkPick(k,w);return mkPick(ks[0][0],w);}
/* Breaks it, for dur days. Returns {a, b: the cities, msg, h: what would have helped (MK_FIX), i: the incident, none when
   a second router or a generator took it, dry: nothing changed, so there is nothing to route}. A drill's incidents
   (drill) can't be paid away, count in no statistic and never stretch: the player ordered them. */
function mkBreak({k,o},dur,drill){const d=S.day+dur,bare=mkBare(k,o),add=x=>{x.type=x.type||k;x.until=d;if(drill){x.cost=0;x.id=uid();x.start=S.day;S.inc.push(x);}else addInc(x,'');return S.inc[S.inc.length-1];};
  if(k==='cut'){const trc=cutUnit(o),hit=S.links.filter(x=>cutHits(x,trc)),msg=tr(pick(MK_SNIPS),{a:CITY[o.a].name,b:CITY[o.b].name});hit.forEach(x=>x.cut=Math.max(x.cut||0,d));
    return {a:o.a,b:o.b,msg,h:bare?'path':'room',i:add({ref:trc,msg,cost:Math.max(4000,Math.round(hit.reduce((a,x)=>a+x.mo,0)*0.5))})};}
  if(k==='transit'){const msg=tr('chaos_monkey.hit_transit',{net:NET[o.net].name,city:CITY[o.city].name});o.down=d;return {a:o.city,msg,h:bare?'transit':'room',i:add({ref:o.id,msg,cost:0})};}
  if(k==='ixloop'){const msg=tr('chaos_monkey.hit_ix',{ix:ixName(o)});(S.ev.ixdown=S.ev.ixdown||{})[o]=d;return {a:ixCity(o),msg,h:'ix',i:add({ref:o,msg,cost:0})};}
  const p=S.pops[o],city=CITY[o].name;
  if(k==='crash'){const msg=tr('chaos_monkey.hit_router',{city});if(!bare){p.rdown=d;return {a:o,msg,h:'room',i:null};}
    p.down=Math.max(p.down||0,d);return {a:o,msg,h:'router',i:add({ref:o,msg,cost:2500,fix:tr('failures.turn_it_off_and_on_again_0872')})};}
  const s=p.site2?'abcd'[Math.floor(Math.random()*siteN(p))]:'a',msg=tr('chaos_monkey.hit_power',{site:siteName(o,s),city});
  if(p.gen)return {a:o,msg,h:'gen',i:null,dry:true};
  if(p.site2)return {a:o,msg,h:'sites',i:add({type:'site',ref:o,site:s,msg,cost:5000,fix:tr('incidents.rent_a_generator')})};
  p.down=Math.max(p.down||0,d);return {a:o,msg,h:'gen',i:add({ref:o,msg,cost:7000,fix:tr('incidents.rent_a_generator')})};}
/* Did anyone notice? r0 and r1 are the routing before and after. Judged city by city and circuit by circuit, so a small
   city going dark counts however big the network is; the share of all traffic (3%) is only the backstop.
   Returns {f: felt, c: the city that lost most, p: the share it lost}. */
function mkFiber(){const ids=linkIds();return S.biz.filter(b=>BIZ_T[b.type].fiber&&fiberOk(b,ids));}
function mkScore(r0,r1,fib=[]){let c=null,p=0;const see=(x,v)=>{if(v>p){p=v;c=x;}};
  for(const x in r0.citySrv){const d0=r0.cityDem[x]||0,d1=r1.cityDem[x]||0;if(d0>0.01&&d1>0.01)see(x,r0.citySrv[x]/d0-(r1.citySrv[x]||0)/d1);}
  for(const b of S.biz)if(BIZ_T[b.type].l2&&b.bw>0&&r0.l2[b.id]>0)see(b.city,(Math.min(b.bw,r0.l2[b.id])-(r1.l2[b.id]||0))/b.bw);// its size may have changed since r0
  // Leased fiber and waves are in no traffic figure: they work or they don't (fib: the ones that did, mkFiber).
  const ids=fib.length?linkIds():null;for(const b of fib)if(S.biz.includes(b)&&!fiberOk(b,ids))see(b.city,1);
  return {f:p>=MK_FELT||r0.served>1&&r0.served-r1.served>=r0.served*0.03,c,p:Math.min(1,p)};}
// A hit of a visit (dur0: days on top of its kind's own), or one of a drill's (G: the drill, a day each).
const MK_DUR={cut:[3,4],crash:[2,2],power:[2,3],transit:[2,3],ixloop:[2,2]};
function* mkHitRun(h,dur0,G){const M=S.monkey,r0=R,fib=mkFiber(),x=mkBreak(h,G?1:rint(...MK_DUR[h.k])+dur0,!!G),i=x.i;
  if(i&&!G)hsSoloSoft(i);// a Hyperscaler's only region bends instead (38-hyper-director.js)
  // The hit's incident, kept before the routing: the player may repair it (or another) while the worker routes.
  if(!x.dry)yield;if(!G&&!M.on)return;// a banana while the worker routed: the visit is over and its report written
  const w=x.dry?{f:false,c:null,p:0}:mkScore(r0,R,fib);if(i)i.impact=Math.max(0,r0.served-R.served);
  mkNote(G||M,{k:h.k,a:x.a,b:x.b,f:w.f,c:w.c,p:w.p,h:x.h});M.c=x.a;
  if(!G){M.n++;if(w.f)M.hurt++;else S.stats.survived++;if(!i)S.stats.incidents++;}
  const lost=w.f&&w.c&&w.p>=0.01?' '+tr('chaos_monkey.lost',{city:CITY[w.c].name,p:pct(w.p)}):'';
  toast(w.f?`<b>🐒 ${incTitle(h.k)}</b><br>${esc(x.msg+lost)}`:h.k==='cut'?tr('chaos_monkey.rerouted',{a:CITY[x.a].name,b:CITY[x.b].name}):`<b>🐒 ${tr('chaos_monkey.nice_try')}</b><br>${esc(x.msg)} ${tr('chaos_monkey.nobody_noticed')}`,w.f?'bad':'good',[],i&&incOpen(i)||{a:'city',v:x.a});sfx(w.f?'err':'alert');
  if(typeof mkRun==='function'){if(!UI.mk&&CITY[M.c])mkStart(M.c);mkRun(h.k==='cut'?h.o:x.a,1400,w.f);}}
// why: 'banana' (bribed), 'quiet' (the rules or the game changed under it), or nothing (its time was up).
function mkLeave(why){const M=S.monkey,d=S.day,done=!why&&M.n>0,ok=done&&M.hurt===0,b=done?mkPay(M):0;M.on=0;M.next=d+(mkSpicy()?rint(220,181):rint(360,361));
  // The usual failures were paused for the visit; give the NOC a breather before they start again.
  S.nextFail=Math.max(S.nextFail,d+15);
  if(M.n)M.last={d,lv:mkRank(),n:M.n,hurt:M.hurt,pay:b,log:M.log||[]};delete M.log;
  const rep=M.last&&M.last.d===d?[{l:tr('chaos_monkey.see_report'),act:'mkReport',args:{}}]:[];S.cash+=b;
  // Next time: smarter after a clean visit, dimmer after one that hurt more often than not.
  if(done){if(ok)M.lv=Math.min(MK_LV.length-1,mkRank()+1);else if(M.hurt*2>M.n)M.lv=Math.max(1,mkRank()-1);}
  if(why==='banana')toast(tr('chaos_monkey.bribed'),'good',rep);
  else if(ok){S.stats.mkSurv=(S.stats.mkSurv||0)+1;toast(tr('chaos_monkey.outlasted',{n:M.n,cash:fmt$(b)}),'goal',rep);sfx('coin');track('monkey_survived');}
  else if(!why)toast(tr('chaos_monkey.left',{n:M.n,hurt:M.hurt,cash:fmt$(b)}),'',rep);
  if(typeof mkEnd==='function')mkEnd(ok,true);}
// The NOC tab's card while it is here; otherwise the drill under way, or its last report for a month.
function mkCard(){if(!mkOn())return mkQuietCard();const M=S.monkey,c=mkBananaCost();
  return `<div class="inc" style="background:#FFF1D6;border:1px solid #FFC56B"><div class="nm">🐒 ${tr('chaos_monkey.loose')} <span class="tag st">${tr(mkLv().n)}</span></div><div class="meta">${tr('chaos_monkey.status',{n:Math.max(1,M.until-S.day),s:M.n,hurt:M.hurt})}</div><div class="btns">${modeOn('perseverance')?'':btn(tr('chaos_monkey.banana',{cost:fmt$(c)}),'mkBanana',{},'sm',S.cash<c)}${M.log&&M.log.length?btn(tr('chaos_monkey.see_report'),'mkReport',{},'ghost sm'):''}</div></div>`;}
