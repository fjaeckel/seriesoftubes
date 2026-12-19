/* ---------- Router lifecycle and procurement (#594, #404, #339) ----------
   A vendor sells a model for some years after it reaches you (end of sale), then fixes it for some more (end of
   support). Nothing stops working on a date: an old chassis crashes more often, and out of support a hardware fault
   waits for a used part from eBuy instead of the vendor's RMA. A spare of the model on your shelf fixes one in a day.
   The lifecycle runs with the supply chain (rule 'market'): not in Best Effort, Change Freeze, puzzles or scenarios.
   A save from before it starts the clock on the day it loads (S.rlc.t0), so nothing is old at once.
   Procurement works in every game: favourite models (S.rgFav), second-hand units for POPs you have, and a spares shelf
   (S.rsp: per model a count and the average day its units were made) that removed routers can go to (S.rkeep). */
// Years a vendor sells a model after it reaches you, and supports it after that. Rusty was second-hand to begin with,
// and the Router at the End of the Universe outlasts any game: they have none.
const RG_LIFE={arrrhipster:[6,4],brocadabra:[3,2],disco:[5,4],edge:[5,3],extremely:[5,3],junipurr:[6,4],knockia:[7,5],mikrowtik:[4,2],whitebox:[4,3]};
// From RLC_OLD years a chassis crashes RLC_STEP likelier a year (at most RLC_MAX times); out of support RLC_UNSUP more.
// Warnings come RLC_WARN days ahead. A spare on the shelf pays SPARE_MO of its model's monthly fee (its support contract).
const RLC_OLD=3,RLC_STEP=0.25,RLC_MAX=3,RLC_UNSUP=0.5,RLC_WARN=180,SPARE_MO=0.25;
// Second-hand routers (p.ru of a POP's routers, u of a shelf's spares) come with no vendor support, in every game: a POP of
// them crashes USED_RISK more (by their share), a crashed one is a hardware fault that waits USED_DAYS more for an eBuy
// part unless a spare is on the shelf, and one sells for USED_RESALE of the new price.
const USED_RISK=1,USED_DAYS=2,USED_RESALE=0.1;
const rlcOn=()=>!!(S&&S.rlc&&rule('market')&&!pzOn()&&!S.scn&&!S.ar);
// The day model g reached you, and the days it is no longer sold new and no longer supported (Infinity: never).
const rgSince=g=>S.rlc&&S.rlc.on[g]!==undefined?S.rlc.on[g]:null;
const rgEnd=(g,k)=>{const L=RG[g]&&RG_LIFE[RG[g].v],o=rgSince(g);return L&&o!==null?o+Math.round((k?L[0]+L[1]:L[0])*365):Infinity;};
const rgNew=g=>!rlcOn()||S.day<rgEnd(g,0),rgSup=g=>!rlcOn()||S.day<rgEnd(g,1);
// What a purchase of model g is: second-hand when asked for, or when nobody sells it new any more.
const buyUsed=(g,u)=>u||!rgNew(g)?'used':0;
// The shelf: how many spares of g, put n made on day d, take n (the day they were made, or null).
const shelfN=g=>S&&S.rsp&&S.rsp[g]?S.rsp[g].n:0;
// u of the n are second-hand. Taking gives the new ones first (old: the used ones first, to sell them) and returns
// {d, u: how many of those taken were used}.
function shelfPut(g,n,d,u){if(n<1)return;S.rsp=S.rsp||{};const s=S.rsp[g]||(S.rsp[g]={n:0,d,u:0});s.d=Math.round((s.d*s.n+d*n)/(s.n+n));s.n=Math.min(999,s.n+n);s.u=Math.min(s.n,(s.u||0)+(u||0));}
function shelfTake(g,n,old){const s=S.rsp&&S.rsp[g];if(!s||s.n<n)return null;const su=s.u||0,u=old?Math.min(n,su):Math.max(0,n-(s.n-su));s.n-=n;s.u=su-u;if(!s.n)delete S.rsp[g];return {d:s.d,u};}
// Second-hand spares have no support contract to pay for.
const shelfMo=()=>{let m=0;for(const g in S.rsp||{}){const s=S.rsp[g];m+=(s.n-(s.u||0))*Math.round(RG[g].mo*SPARE_MO);}return m;};
// A POP's routers share one age, their average: rday is when they were made (a swap, a part, an old save's load), else
// the POP's own day. keep of them stay, n more were made on day d.
const rBorn=p=>p.rday!==undefined?p.rday:p.day||0;
function rMix(p,keep,n,d){p.rday=Math.round((rBorn(p)*keep+d*n)/Math.max(1,keep+n));}
// What a POP's routers sell for: used ones at USED_RESALE, the rest at ROUTER_RESALE; one router: a used one goes first.
const popResale=p=>{const g=p.rgen||0,rt=p.routers||1,u=Math.min(p.ru||0,rt);return Math.round(RG[g].cost*((rt-u)*ROUTER_RESALE+u*USED_RESALE));};
const oneResale=p=>Math.round(RG[p.rgen||0].cost*((p.ru||0)>0?USED_RESALE:ROUTER_RESALE));
const rAge=c=>{const p=S.pops[c];return p?Math.max(0,S.day-rBorn(p)):0;};
// How much likelier this POP's routers crash than new ones (1 with the lifecycle off, or while they are young).
// Second-hand routers count in every game, by their share of the POP's routers.
function rRisk(c){const p=S.pops[c],rt=p.routers||1;let r=1+USED_RISK*Math.min(p.ru||0,rt)/rt;
  if(rlcOn()){const y=rAge(c)/365;r+=RLC_STEP*Math.max(0,y-RLC_OLD)+(rgSup(p.rgen||0)?0:RLC_UNSUP);}return Math.min(RLC_MAX+USED_RISK,r);}
const rRiskAvg=()=>{const cs=Object.keys(S.pops);return cs.length?cs.reduce((a,c)=>a+rRisk(c),0)/cs.length:1;};
// A crash may be the hardware: always when it hit one of the POP's second-hand routers (the chance is their share), and
// at an old or unsupported POP now and then. The part comes from the shelf (a day), the vendor's RMA, or, for a used
// router or a model out of support, from eBuy (dearer, and days longer; USED_DAYS more for a used router). The new part
// joins the POP's routers. Draws no random number at a POP of young, supported, new routers, so those play as before.
function rHwFault(c){const p=S.pops[c],g=p.rgen||0,rt=p.routers||1,ru=Math.min(p.ru||0,rt),used=ru>0&&Math.random()<ru/rt;
  if(!used){if(!rlcOn())return null;const y=rAge(c)/365,sup=rgSup(g);if(y<RLC_OLD&&sup)return null;if(Math.random()>=Math.min(0.7,0.15*Math.max(0,y-RLC_OLD+1)+(sup?0:0.3)))return null;}
  const t=shelfTake(g,1);if(t){rMix(p,rt-1,1,t.d);p.ru=ru-(used?1:0)+t.u;return {k:'shelf',msg:tr('router_life.hw_shelf',{model:esc(RG[g].n)})};}
  if(!used&&rgSup(g)){rMix(p,rt-1,1,S.day);return {k:'rma',msg:tr('router_life.hw_rma')};}
  const cost=Math.round(RG[g].cost*USED_X*hwMul('rt')),n=3+Math.floor(Math.random()*3)+(used?USED_DAYS:0);S.cash-=cost;rMix(p,rt-1,1,S.day-USED_AGE);p.ru=ru+(used?0:1);
  return {k:'ebuy',n,msg:used?tr('router_life.hw_used_ebuy',{price:fmt$(cost),n}):tr('router_life.hw_ebuy',{model:esc(RG[g].n),price:fmt$(cost),n})};}
// Each day: note models that reach you, and warn about end of sale and support of the models you run or keep spares of.
function rlcDay(d){if(!rlcOn())return;const L=S.rlc,run=new Set(Object.values(S.pops).map(p=>p.rgen||0));for(const g in S.rsp)run.add(+g);
  for(let g=0;g<RG.length;g++){if(L.on[g]===undefined&&(rgOpen(g)||run.has(g)))L.on[g]=Math.max(d,L.t0);if(!run.has(g)||!RG_LIFE[RG[g].v])continue;
    const e0=rgEnd(g,0),e1=rgEnd(g,1),st=d>=e1?4:d>=e1-RLC_WARN?3:d>=e0?2:d>=e0-RLC_WARN?1:0;if(st<=(L.w[g]||0))continue;L.w[g]=st;
    const m=esc(RG[g].n);ntc('build',[tr('router_life.warn_eos',{model:m,date:dateStr(e0)}),tr('router_life.eos',{model:m}),tr('router_life.warn_eosup',{model:m,date:dateStr(e1)}),tr('router_life.eosup',{model:m})][st-1],st%2?'':'bad');}}
// The status of model g: '' while sold new and far from its end, else a short chip for panels and lists.
function rgState(g){if(!rlcOn()||!RG_LIFE[RG[g].v]||rgSince(g)===null)return '';const e0=rgEnd(g,0),e1=rgEnd(g,1),d=S.day;
  return d>=e1?tr('router_life.st_unsup'):d>=e0?tr('router_life.st_eos'):d>=e0-RLC_WARN?tr('router_life.st_eos_on',{date:dateStr(e0)}):'';}
const rgTag=g=>{const s=rgState(g);return s?` <span class="tag ${rgSup(g)?'paid':'restrictive'}">${s}</span>`:'';};
// Favourite models (#404): when there are any, model lists show them first and hide the rest behind "Show all".
const rgFav=g=>!!(S.rgFav&&S.rgFav.includes(g)),rgFavOn=()=>!!(S.rgFav&&S.rgFav.length);
const favB=g=>btn(rgFav(g)?'★':'☆','rgFav',{g},'ghost sm',false,rgFav(g)?tr('router_life.unpin'):tr('router_life.pin'));
// The model a POP steps up to: a favourite of the next class if there is one (the biggest), else the plain model.
function rgNext(g){const k=RG[g].cls+1,f=(S.rgFav||[]).filter(i=>RG[i].cls===k&&rgOpen(i)).sort((a,b)=>RG[b].cap-RG[a].cap);return f.length?f[0]:mainRG(k);}
// The add-a-router choice a POP gets by itself: a spare from the shelf, else new, else used.
const addSrc=(g,u)=>u==='used'?'used':shelfN(g)>0?'shelf':buyUsed(g,0);
const addCost=(c,u)=>{const p=S.pops[c];return routerCost(p.rgen||0,p.routers||1,addSrc(p.rgen||0,u));};
// The city panel's lines: how old the routers are and where their model is in its life.
function rlcKv(c){const p=S.pops[c],g=p.rgen||0,y=rAge(c)/365,s=rgState(g),e0=rgEnd(g,0),e1=rgEnd(g,1),on=rlcOn()&&RG_LIFE[RG[g].v];
  return `<div class="kv"><span>${tr('router_life.age')}</span><b>${tr('router_life.x_years',{x:y.toFixed(1)})}${rRisk(c)>1.001?` · <span style="color:var(--bad)">${tr('router_life.crashes_x',{x:rRisk(c).toFixed(1)})}</span>`:''}</b></div>`
   +(on&&rgSince(g)!==null?`<div class="kv"><span>${tr('router_life.vendor')}</span><b>${s||tr('router_life.sold_until',{date:dateStr(e0)})}</b></div>${S.day>=e0&&S.day<e1?`<p class="note">${tr('router_life.support_until',{date:dateStr(e1)})}</p>`:''}`:'')
   +(p.ru?`<div class="kv"><span>${tr('router_life.second_hand')}</span><b>${tr('router_life.n_of_rt',{n:Math.min(p.ru,p.routers||1),rt:p.routers||1})}</b></div>`:'')+(shelfN(g)?`<div class="kv"><span>${tr('router_life.on_the_shelf')}</span><b>${shelfN(g)}</b></div>`:'');}
// The Routers tab's fleet box: every model you run, keep spares of or pinned, with its age, life and shelf, and the
// buttons to stock or sell spares. Spares cost a share of the model's monthly fee.
function rlcBox(){const by={};for(const c in S.pops){const p=S.pops[c],g=p.rgen||0,o=by[g]=by[g]||{n:0,pops:0,age:0};o.n+=p.routers||1;o.pops++;o.age+=rAge(c)*(p.routers||1);}
  const gs=[...new Set([...Object.keys(by).map(Number),...Object.keys(S.rsp||{}).map(Number),...(S.rgFav||[])])].filter(g=>RG[g]).sort((a,b)=>RG[a].cls-RG[b].cls||RG[a].cap-RG[b].cap||a-b);
  const row=g=>{const o=by[g],sh=shelfN(g),nw=rgNew(g),cn=rChassis(g,0),cu=rChassis(g,'used'),can=rgOpen(g)&&RG[g].cost>0&&!pzOn();
    return `<div class="row"><div class="grow"><div class="nm">${esc(RG[g].n)}${rgTag(g)}</div><div class="meta">${[o?trn('router_life.n_at_pops',o.pops,{r:o.n})+' · '+tr('router_life.x_years',{x:(o.age/o.n/365).toFixed(1)}):'',sh?trn('router_life.n_spares',sh)+(S.rsp[g].u?' '+tr('router_life.n_used',{n:S.rsp[g].u}):'')+' · '+tr('common.price_mo',{price:fmt$((sh-(S.rsp[g].u||0))*Math.round(RG[g].mo*SPARE_MO))}):''].filter(Boolean).join(' · ')}</div>
     <div class="btns">${favB(g)}${can&&nw?btn(tr('router_life.spare_new',{price:fmt$(cn)}),'spareBuy',{g},'ghost sm',S.cash<cn):''}${can?btn(tr('router_life.spare_used',{price:fmt$(cu)}),'spareBuy',{g,u:1},'ghost sm',S.cash<cu):''}${sh?btn(tr('router_life.sell_one',{price:fmt$(Math.round(RG[g].cost*(S.rsp[g].u?USED_RESALE:ROUTER_RESALE)))}),'spareSell',{g},'ghost sm'):''}</div></div></div>`;};
  return `<div class="panel2" id="rlcSec" style="margin-top:12px"><h3>${tr('router_life.fleet')}</h3><p class="meta">${rlcOn()?tr('router_life.fleet_lead'):tr('router_life.fleet_lead_off')}</p>${gs.map(row).join('')}
   <div class="setline"><div class="setl"><span>${tr('router_life.keep_removed')}</span><small>${tr('router_life.keep_removed_note')}</small></div>${btn(S.rkeep?tr('common.on'):tr('common.off'),'rKeep',{v:!S.rkeep},S.rkeep?'pink sm':'ghost sm')}</div></div>`;}
// A spare chassis bought for the shelf: no install, the chassis alone.
const rChassis=(g,u)=>Math.round(RG[g].cost*usedK(u)*hwMul('rt')*techMul(RG[g].lvl));
// The add-a-router button's words for where the router comes from, and the city panel's buttons: that one, and a
// second-hand one next to it while the first is new.
function addLbl(c,cost){const p=S.pops[c],g=p.rgen||0,rt=p.routers||1,src=addSrc(g),v={cost:fmt$(cost),mo:fmt$(routerMo(g)+(rt>=RCAGE?CAGE_MO:0))};
  return src==='shelf'?tr('router_life.add_from_shelf',v):src?tr('router_life.add_used',v):tr('city_panel.add_router_cost_mo_mo',v);}
function addBtns(c,cls){const p=S.pops[c],g=p.rgen||0;if((p.routers||1)>=RMAX)return '';const cost=addCost(c);let h=btn(addLbl(c,cost),'addRouter',{city:c},cls,S.cash<cost);
  if(!addSrc(g)&&RG[g].cost>0){const cu=addCost(c,'used');h+=btn(tr('router_life.or_used',{cost:fmt$(cu)}),'addRouter',{city:c,u:1},'ghost sm',S.cash<cu);}return h;}
// A swap to model g at city c that must buy second-hand (no longer sold new, too few spares): its button says so.
const usedTag=(c,g)=>g>=0&&buyUsed(g,0)&&shelfN(g)<(S.pops[c].routers||1)?` <span class="tag">${tr('router_life.used_tag')}</span>`:'';
