/* A cable system of yours, whole (UI.sel {type:'sys', id: its S.cabsys key}), on the side panel or a phone's bottom
   sheet: its landings, each segment's fiber pairs (given to routes, and spare), one row per route from POP to POP with its
   pairs, and the buttons that grow it. Opened from a route's link panel (Show the system) or a tap on the map; renderPanel
   drops the selection once the system is gone. Prices and refusals come from 82-own-systems.js. */
function sysSelPanel(id){const s=sysGet(id);if(!s)return '';const R=S.links.filter(l=>l.cs===id),A=sysAlloc(s),km=s.segs.reduce((k,g)=>k+g.km,0);
  const list=s.lands.map((c,i)=>s.kinds[i]==='br'?tr('own_sys.city_on_a_branch',{city:CITY[c].name}):CITY[c].name),stubs=s.bus.filter(b=>!b.c).length;
  const lit=new Set(R.map(l=>[l.a,l.b].sort().join('|'))),more=s.lands.length*(s.lands.length-1)/2>lit.size;
  let h=`<div class="ph lph"><div><div class="eyebrow">${tr('own_sys.your_cable_system_km',{km:km.toLocaleString()})}</div><h2>${esc(s.name||tr('common.your_cable'))}</h2></div><button class="x" data-act="closePanel" aria-label="${tr('common.close')}">×</button></div><div class="scroll" data-sys="${esc(id)}">`;
  h+=`<section><div class="kv"><span>${tr('common.landing_stations')}</span><b>${esc(sysListFmt(list))}</b></div>${stubs?`<div class="kv"><span>${tr('own_sys.spare_branching_units')}</span><b>${stubs}</b></div>`:''}</section>`;
  h+=`<section><h3>${tr('own_sys.segments_and_fiber_pairs')}</h3>`+s.segs.map((g,i)=>`<div class="kv"><span>${sysNode(g.a)} – ${sysNode(g.b)}</span><b>${tr('own_sys.n_of_cap_pairs_n_spare',{n:A[i]|0,cap:g.cap,spare:Math.max(0,g.cap-(A[i]|0))})}</b></div>`).join('')+'</section>';
  // the build under way, whole: its routes share one ready day and one lay, so a rush here hurries them all (setCableReady)
  {const b=sysBuilding(s)[0];if(b){const done=clamp((S.day-b.day)/Math.max(1,b.ready-b.day),0,1);
    h+=`<section><h3>${tr('common.under_construction')}</h3><div class="kv"><span>${tr('link_panels.permits_trenching_splicing')}</span><b>${tr('common.n_days_left',{n:b.ready-S.day})}</b></div><div class="bar me"><i style="width:${done*100}%"></i></div>${layPanel(b)}</section>`;}}
  // a route: its pairs and how many are lit, then light one, or give it pairs that are spare all along its way
  h+=`<section><h3>${tr('own_sys.routes_pop_to_pop')}</h3>`+R.map(l=>{const q=sysPairsQuote(l.id,1),p=pairBtn(l),bld=l.ready>S.day;
    return `<div class="row" data-route="${esc(l.id)}"><div class="grow"><div class="nm">${esc(sysAB(l.a,l.b,s.lands))}</div><div class="meta">${sysPairsLit(l)} · ${l.km.toLocaleString()} km · ${tr('common.ms_ms_one_way',{ms:linkLat(l).toFixed(1)})}${bld?' · '+tr('common.n_days_left',{n:l.ready-S.day}):''}</div>
      <div class="meta">${q.why?esc(q.why):trn('own_sys.n_spare_pairs_on_its_way',q.spare|0)}</div>
      <div class="btns" style="margin-top:4px">${btn(tr('common.open'),'selLink',{id:l.id},'ghost sm')}${p.startsWith('<button')?p:''}${q.why?'':btn(tr('own_sys.one_more_pair_price',{price:q.cost?fmt$(q.cost):tr('common.free')}),'sysPairs',{id:l.id,n:1},'sm',S.cash<q.cost)}</div></div></div>`;}).join('')+'</section>';
  // a branch under way can be called off: its routes go, its glass with them, part of its price comes back (sysBrOff)
  {const B=sysBrRoutes(s),o=B.length&&sysBrOff(new Set(B.map(l=>l.id)),s)[0];if(o){const k='brc:'+id,c=CITY[o.c].name;
    h+=`<section>${btn(UI.confirm===k?tr('own_sys.really_cancel_the_branch_to_city',{city:c}):tr('own_sys.cancel_the_branch_to_city',{city:c}),'sysBranchCancel',{id},UI.confirm===k?'red sm':'ghost sm')}<p class="note">${tr('link_panels.giving_it_up_now_returns_price',{price:fmt$(o.back)})}</p></section>`;}}
  h+=`<div class="btns">${more?btn(tr('own_sys.light_another_route'),'sysLightOpen',{id},'sm'):''}${btn(tr('own_sys.add_a_branch'),'sysBranchOpen',{id},'sm',s.lands.length>=OWNSYS_MAX)}</div></div>`;
  return h;}
