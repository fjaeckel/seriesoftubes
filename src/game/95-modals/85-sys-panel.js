/* A cable system of yours, whole (UI.sel {type:'sys', id: its S.cabsys key, seg, n: the stretch picked, sysPicked()}), on the
   side panel or a phone's bottom sheet: the cable drawn as a line (84-sys-line.js), then its routes from POP to POP, the fullest
   first, each with the one step that gives it more room, and the buttons that grow the cable. Opened from a route's link
   panel (Show the system) or a tap on the map; renderPanel drops the selection once the system is gone. Prices and refusals
   come from 82-own-systems.js and the actions behind the buttons. */
// Why a route is out right now: 'build', 'cut', 'down' (its gear, a closed border) or ''. One with no optics, or with all it lights sold, is not.
const sysOut=l=>l.ready>S.day?'build':l.cut>S.day?'cut':l.eqDown>S.day||borderShut(l)?'down':'';
// None of your traffic on it: a load that shows as 0.0 Gbps, or no optics. Not a share: 0% of a big route is terabits.
const sysQuiet=l=>!sysOut(l)&&(!(l.ch||[]).length||!(((R.load&&R.load[l.id])||0)>=0.05));
/* The routes to list, all of them or those over the stretch picked: {top: ids, the ones that are cut or being built and then by load,
   rest: ids, those with none of your traffic, folded}. Set when the panel opens (ACT.sysOpen drops UI.sysL), when a stretch is
   picked or left, and when the system gains or loses a route, never by a redraw: no row moves away under a finger. */
function sysList(s,R0,at){const k=[s.id,at?at.segs[0]:'',...R0.map(l=>l.id)].join('|');if(UI.sysL&&UI.sysL.k===k)return UI.sysL;
  const rank=l=>sysOut(l)?Infinity:sysUse(l),on=(at?R0.filter(l=>l.cg.includes(at.segs[0])):R0).slice().sort((a,b)=>rank(b)===rank(a)?0:rank(b)-rank(a));
  return UI.sysL={k,top:on.filter(l=>!sysQuiet(l)).map(l=>l.id),rest:on.filter(sysQuiet).map(l=>l.id)};}
// Not used by anyone: not by a customer or an express wave either. rent: how many customers rent on it (sysRenters).
const sysIdle=(l,rent)=>sysQuiet(l)&&!rent&&!lpsOn(l).length;
// How many customers rent on each of these routes (spectrum, waves, fiber pairs, express waves through it): Map of link id -> n.
// A wave sold to another player is no contract in S.biz: only mwG() knows it.
function sysRenters(R0){const m=new Map(R0.map(l=>[l.id,lpsOn(l).filter(k=>k.x.sold).length]));for(const b of S.biz)if(m.has(b.link))m.set(b.link,m.get(b.link)+1);for(const l of R0)if(!m.get(l.id)&&mwG(l)>0)m.set(l.id,1);return m;}
/* The one step that gives route l more room: another optic while one fits, then its next fiber pair, or else what is in the
   way. used: the router ports in use at the landings (portsAt). */
function sysStep(l,used){const cls=sysUse(l)>=0.8?'pink sm':'sm',o=quickOpt(l),why=w=>`<div class="why">${w}</div>`;
  if(o){const c=[l.a,l.b].find(c=>!portRoom(c,chPorts(o,c,undefined,l),used.get(c)));return c?why(portFullTxt(c)):optBtn(l,o,cls);}
  if(dfFull(l))return pairBtn(l,cls);
  const lit=(l.ch||[]).at(-1)||Object.keys(OPT).find(k=>optG(k,l)>0)||Object.keys(OPT)[0];return why(esc(chWhy(l,lit)));}
function sysRouteRow(s,l,rent,used){const out=sysOut(l),step=out?'':sysStep(l,used),open=btn(tr('common.open'),'selLink',{id:l.id},'ghost sm');
  const state=out==='cut'?tr('common.cut'):out==='down'?tr('common.down'):out?tr('common.building'):sysIdle(l,rent)?tr('own_sys.unused'):'',tag=state?`<span class="tag ${out==='cut'||out==='down'?'restrictive':'st'}">${state}</span>`:'';
  return `<div class="row" data-route="${esc(l.id)}"><div class="grow"><div class="nm">${esc(sysAB(l.a,l.b,s.lands))} ${tag}</div>${out?'':sibUse(l)}
    <div class="meta">${sysPairsLit(l)} · ${tr('common.ms_ms_one_way',{ms:linkLat(l).toFixed(1)})}${out==='build'?' · '+tr('common.n_days_left',{n:l.ready-S.day}):''}${rent?' · '+trn('own_sys.n_customers_rent_on_it',rent):''}</div>
    ${step.startsWith('<button')?`<div class="btns">${open}${step}</div>`:`${step}<div class="btns">${open}</div>`}</div></div>`;}
function sysRoutesHtml(s,R0){const at=sysPicked(s),L=sysList(s,R0,at),rent=sysRenters(R0),used=portsAt(s.lands),by=new Map(R0.map(l=>[l.id,l])),rows=ids=>ids.map(i=>sysRouteRow(s,by.get(i),rent.get(i),used)).join('');
  const n=L.rest.length,sold=L.rest.filter(i=>rent.get(i)).length;
  return `<section class="syr"><h3>${esc(at?sysStretchName(s,at):tr('own_sys.routes_pop_to_pop'))}${at?btn(tr('own_sys.all_routes'),'sysOpen',{id:s.id},'ghost sm'):''}</h3>`
    +(L.top.length?rows(L.top):`<p class="note">${tr('own_sys.none_of_your_traffic_here')}</p>`)
    +(n?pnFold('sysrest',trn('own_sys.n_routes_without_your_traffic',n)+(sold?' · '+tr('own_sys.n_rented_out',{n:sold}):''),()=>rows(L.rest)):'')+'</section>';}
// The build under way, whole: its routes share one ready day and one lay, so a rush here hurries them all (setCableReady).
function sysBuildHtml(s){const b=sysBuilding(s)[0];if(!b)return '';const done=clamp((S.day-b.day)/Math.max(1,b.ready-b.day),0,1);
  return `<section><h3>${tr('common.under_construction')}</h3><div class="kv"><span>${tr('link_panels.permits_trenching_splicing')}</span><b>${tr('common.n_days_left',{n:b.ready-S.day})}</b></div><div class="bar me"><i style="width:${done*100}%"></i></div>${layPanel(b)}</section>`;}
// A branch under way can be called off: its routes go, its glass with them, part of its price comes back (sysBrOff).
function sysCallOffHtml(s){const id=s.id,B=sysBrRoutes(s),o=B.length&&sysBrOff(new Set(B.map(l=>l.id)),s)[0];if(!o)return '';const k='brc:'+id,c=CITY[o.c].name;
  return `<section>${btn(UI.confirm===k?tr('own_sys.really_cancel_the_branch_to_city',{city:c}):tr('own_sys.cancel_the_branch_to_city',{city:c}),'sysBranchCancel',{id},UI.confirm===k?'red sm':'ghost sm')}<p class="note">${tr('link_panels.giving_it_up_now_returns_price',{price:fmt$(o.back)})}</p></section>`;}
function sysSelPanel(id){const s=sysGet(id);if(!s)return '';const R0=S.links.filter(l=>l.cs===id&&Array.isArray(l.cg)),km=s.segs.reduce((k,g)=>k+g.km,0);
  const lit=new Set(R0.map(l=>[l.a,l.b].sort().join('|'))),more=s.lands.length*(s.lands.length-1)/2>lit.size,live=R0.filter(l=>!sysOut(l)),sum=f=>fmtG(live.reduce((n,l)=>n+f(l),0));
  return `<div class="ph lph"><div><div class="eyebrow">${tr('own_sys.your_cable_system_km',{km:km.toLocaleString()})}</div><h2>${esc(s.name||tr('common.your_cable'))}</h2></div><button class="x" data-act="closePanel" aria-label="${tr('common.close')}">×</button></div><div class="scroll" data-sys="${esc(id)}">`
    +`<section><div class="kv"><span>${tr('common.capacity')}</span><b>${tr('dashboard.used_of',{used:sum(l=>(R.load&&R.load[l.id])||0),cap:sum(capOf)})}</b></div>${s.segs.length>1?'':`<div class="kv"><span>${tr('common.fiber_pairs')}</span><b>${sysPairUseTxt(sysPairUse(s)[0])}</b></div>`}</section>`
    +(s.segs.length>1?sysLineHtml(s):'')+sysBuildHtml(s)+sysRoutesHtml(s,R0)+sysCallOffHtml(s)
    +`<div class="btns">${more?btn(tr('own_sys.light_another_route'),'sysLightOpen',{id},'sm'):''}${btn(tr('own_sys.add_a_branch'),'sysBranchOpen',{id},'sm',s.lands.length>=OWNSYS_MAX)}</div></div>`;}
