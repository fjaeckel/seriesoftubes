/* Planning and growing your own cable systems (82-own-systems.js): the planner (UI.sp) on the side panel or a phone's
   bottom sheet (UI.sel {type:'plan'}), the system's part of a route's link panel, and the windows to light another route
   (sysLightModal, UI.sl) or add a branch (sysBranchModal, UI.sb). The plan on the map is 96-map/53-planned-system.js.
   Each route is given its fiber pairs from POP to POP when it is planned or lit, so each of these picks a pair count
   too. Every price and refusal comes from sysQuote / sysLightQuote / sysBranchQuote, so the windows only show and pick.
   The whole system's panel is 85-sys-panel.js. */
// A city a cable system of yours could land in: on the coast or an inland hub near it (spLand, 82-own-systems.js).
const spOk=c=>landing(c)&&spLand(c)&&!cnCity(c)&&cityOn(c);
// A route's name, in landing order when the system's landings are given (routes are two-way, see sysOrd).
const sysAB=(a,b,lands)=>{if(lands)[a,b]=sysOrd(lands,a,b);return tr('own_sys.a_b',{a:CITY[a].name,b:CITY[b].name});};
const sysListFmt=parts=>{try{return new Intl.ListFormat(LANG,{type:'conjunction'}).format(parts);}catch(e){return parts.join(', ');}};
// A small button showing a sign (↑ ↓ ×), named for screen readers.
const spIco=(t,act,args,dis,name)=>btn(t,act,args,'ghost sm',dis,name,` aria-label="${esc(name)}"`);
// A count of fiber pairs with − and + either side, each named for screen readers (less, more).
const spStep=(act,args,n,lo,hi,less,more)=>`<div class="btns" style="align-items:center;margin-top:4px">${spIco('−',act,{...args,d:-1},n<=lo,less)}<span class="meta">${trn('capacity_deals.n_fiber_pairs',n)}</span>${spIco('+',act,{...args,d:1},n>=hi,more)}</div>`;
// A node of a system or a quote: its landing's name, or "BU n".
const sysNode=x=>typeof x==='string'?esc(CITY[x].name):tr('own_sys.bu_n',{n:x+1});
const sysHead=t=>`<div style="display:flex;align-items:center"><h2 style="font-size:24px">${t}</h2><button class="x" data-act="closeModal" aria-label="${tr('common.close')}">×</button></div>`;
// A plan of this game to go on with: it outlives its panel, until it is built or another pair is planned.
const spDraft=()=>!!(S&&UI.sp&&UI.spS===S);
// Opens the planner. From then on its plan is on the map (spOn()), and the planner is back whenever the panel or phone sheet
// in front of it closes (renderPanel()), until its own × or the build ends that (spEnd()).
function spShow(){closeModal();UI.sel={type:'plan'};UI.confirm=null;UI.spAt='';if(isTablet()||isPhone())UI.leftOpen=false;$('panel').classList.remove('full');renderPanel();renderLeft();spFrame();
  if(byKeys)$('panelBody').querySelector('.x').focus({preventScroll:true});}
function spEnd(){cpShut();spSet(null);UI.hover=null;}
// The planner: landings in trunk order, how each middle one lands, the routes to light, spare BUs, the design, and the
// quote as it stands, which the map shows too.
function sysPlanPanel(){const P=UI.sp,L=P.lands,n=L.length,q=sysQuote(P),nm=c=>esc(CITY[c].name);spSet(spModel(q));
  let h=`<div class="ph lph"><div><h2>${tr('own_sys.plan_a_cable_system')}</h2></div><button class="x" data-act="closePanel" aria-label="${tr('common.close')}">×</button></div><div class="scroll" data-plan="1"><p class="lead">${tr('own_sys.plan_lead_pairs',{n:OWNSYS_MAX})}</p><p class="note">${tr('own_sys.pick_cities_on_the_map')}</p>`;
  h+=`<section><h3>${tr('own_sys.landings_in_trunk_order')}</h3>`+L.map((c,i)=>{const mid=i>0&&i<n-1,br=mid&&P.br.includes(c);
    return `<div class="row${c===UI.spAt?' sp-at':''}"><div class="grow"><div class="nm">${i+1}. ${nm(c)}${S.pops[c]?'':` <span class="tag">${tr('common.new_pop')}</span>`}</div><div class="btns">${mid?segB(tr('own_sys.in_line'),'spKind',{i,k:'in'},!br)+segB(tr('own_sys.on_a_branch'),'spKind',{i,k:'br'},br):`<span class="meta">${tr('own_sys.trunk_end')}</span>`}
      ${spIco('↑','spMove',{i,d:-1},i===0,tr('own_sys.move_up'))}${spIco('↓','spMove',{i,d:1},i===n-1,tr('own_sys.move_down'))}${spIco('×','spDel',{i},false,tr('common.remove'))}</div></div></div>`;}).join('');
  if(n<OWNSYS_MAX)h+=spCitySel('spAdd',CITIES.map(c=>c.id).filter(c=>spOk(c)&&!L.includes(c)),tr('own_sys.add_a_landing'),L);
  h+='</section>';
  if(n>1){const R=new Map(q.routes.map(r=>[[r.a,r.b].sort().join('|'),r]));h+=`<section><h3>${tr('own_sys.routes_to_light')}</h3>`;
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const a=L[i],b=L[j],on=P.routes.some(r=>r[0]===a&&r[1]===b||r[0]===b&&r[1]===a),r=R.get([a,b].sort().join('|'));
      const x=on&&P.routes.find(r=>r[0]===a&&r[1]===b||r[0]===b&&r[1]===a),k=x?Math.max(1,x[2]|0):0,ab=sysAB(a,b);
      h+=`<div class="row"><div class="grow"><div class="nm">${esc(ab)}</div>${r?`<div class="meta">${tr('own_cable.km_km_of_seabed',{km:r.km.toLocaleString()})} · ${tr('common.ms_ms_one_way',{ms:r.ms.toFixed(1)})}</div>`:''}${x?spStep('spN',{a,b},k,1,OWNSYS_PAIRS,tr('own_sys.fewer_pairs_for_route',{route:ab}),tr('own_sys.more_pairs_for_route',{route:ab})):''}</div>${segB(tr('own_sys.light'),'spRoute',{a,b},on)}</div>`;}
    h+='</section>';}
  h+=`<section><h3>${tr('own_sys.spare_branching_units')}</h3><p class="note">${tr('own_sys.spare_note',{price:fmt$(Math.round(OWNSYS_STUB*hwMul('build')))})}</p>`;
  h+=P.stubs.map((c,i)=>`<div class="row"><div class="grow"><div class="nm">${tr('own_sys.near_city',{city:nm(c)})}</div></div>${spIco('×','spStubDel',{i},false,tr('common.remove'))}</div>`).join('');
  if(P.stubs.length<OWNSYS_MAX-n&&n>1)h+=spCitySel('spStub',CITIES.map(c=>c.id).filter(c=>!L.includes(c)&&!P.stubs.includes(c)&&landing(c)&&spCoast(c)),tr('own_sys.add_a_spare_near'),L);
  h+='</section>';
  h+=`<section><h3>${tr('common.cable_design')}</h3><div class="btns">${Object.entries(SEA_DESIGNS).map(([v,D])=>segB(tr(D.n),'spDesign',{v},P.design===v)).join('')}</div></section>`;
  // each segment's pairs as the routes over it are given them (sysQuote's used), shown even when too many are asked for
  if(q.segs&&q.segs.length)h+=`<section><h3>${tr('own_sys.segments_and_fiber_pairs')}</h3>`+q.segs.map(g=>`<div class="kv"><span>${sysNode(g.a)} – ${sysNode(g.b)}</span><b${g.used>g.cap?' style="color:var(--bad)"':''}>${g.km.toLocaleString()} km · ${tr('own_sys.n_of_cap_pairs',{n:g.used|0,cap:g.cap})}</b></div>`).join('')+'</section>';
  if(q.why)h+=`<p class="why">${esc(q.why)}</p>`;
  else{const ups=Object.keys(SUB_UPGRADES).filter(k=>q.up[k]).map(k=>tr(SUB_UPGRADES[k].n));
    h+=`<div class="kv"><span>${tr('common.route')}</span><b>${tr('own_cable.km_km_of_seabed',{km:q.km.toLocaleString()})}</b></div>${ups.length?`<div class="kv"><span>${tr('common.submarine_transmission')}</span><b>${ups.join(', ')}</b></div>`:''}
    <div class="kv"><span>${tr('common.build_time')}</span><b>${tr('own_cable.about_n_days',{n:q.days})}</b></div><div class="kv"><span>${tr('common.due_now')}</span><b>${fmt$(q.cost+q.pop)}</b></div><div class="kv"><span>${tr('common.monthly')}</span><b>${tr('common.price_mo',{price:fmt$(q.mo)})}</b></div>`;}
  return h+`</div><div class="btns spfoot">${btn(tr('own_sys.lay_the_system_price',{price:fmt$(q.cost+q.pop)}),'spBuild',{},'pink big',!!q.why||S.cash<q.cost+q.pop)}${P.from?btn(tr('common.back'),'spBack',{},'ghost'):''}</div>`;}
// Where a new landing goes: at the end, or between the two it lengthens the trunk least.
function spInsertAt(L,c){if(L.length<2)return L.length;let bi=L.length,bd=kmBetween(L[L.length-1],c);if(kmBetween(c,L[0])<bd){bi=0;bd=kmBetween(c,L[0]);}
  for(let i=1;i<L.length;i++){const d=kmBetween(L[i-1],c)+kmBetween(c,L[i])-kmBetween(L[i-1],L[i]);if(d<bd){bd=d;bi=i;}}return bi;}

/* ---------- a route's link panel: its system ---------- */
function sysPanel(l){const s=sysOf(l);if(!s||!l.own||!l.sub||pzOn())return '';const id=s.id,q=sysPairsQuote(l.id,1);
  const list=s.lands.map((c,i)=>s.kinds[i]==='br'?tr('own_sys.city_on_a_branch',{city:CITY[c].name}):CITY[c].name),stubs=s.bus.filter(b=>!b.c).length;
  const lit=new Set(S.links.filter(x=>x.cs===id).map(x=>[x.a,x.b].sort().join('|'))),more=s.lands.length*(s.lands.length-1)/2>lit.size;
  return `<section><h3>${esc(s.name||tr('common.your_cable'))}</h3><div class="kv"><span>${tr('common.landing_stations')}</span><b>${esc(sysListFmt(list))}</b></div>${sysViaNote(l)}
    <div class="kv"><span>${tr('common.fiber_pairs')}</span><b>${sysPairsLit(l)}</b></div><div class="kv"><span>${tr('own_sys.spare_pairs_along_this_route')}</span><b>${q.spare}</b></div>${stubs?`<div class="kv"><span>${tr('own_sys.spare_branching_units')}</span><b>${stubs}</b></div>`:''}
    <div class="btns">${btn(tr('own_sys.show_the_system'),'sysOpen',{id},'sm')}${q.why?'':btn(tr('own_sys.one_more_pair_price',{price:q.cost?fmt$(q.cost):tr('common.free')}),'sysPairs',{id:l.id,n:1},'sm',S.cash<q.cost)}${more?btn(tr('own_sys.light_another_route'),'sysLightOpen',{id},'sm'):''}${btn(tr('own_sys.add_a_branch'),'sysBranchOpen',{id},'sm',s.lands.length>=OWNSYS_MAX)}</div></section>`;}
// "x pairs, n lit": what a route was given and how many it lights.
const sysPairsLit=l=>trn('own_sys.n_pairs_m_lit',Math.max(1,l.fp|0),{m:sysLit(l)});
// Every landing pair not lit yet, each with its price, or why it cannot be lit.
function sysLightModal(id){const s=sysGet(id);if(!s){closeModal();return;}const L=s.lands,rows=[];if(!UI.sl||UI.sl.id!==id)UI.sl={id,n:1};const n=UI.sl.n;
  for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=L[i],b=L[j];if(sysRoute(id,a,b))continue;
    const q=sysLightQuote(id,a,b,n),c=q.cost+q.pop,ms=q.why?0:linkLat({a,b,kind:'df',own:true,sub:true,km:q.km,seaDesign:s.design||'standard'});
    rows.push(`<div class="row"><div class="grow"><div class="nm">${esc(sysAB(a,b))}</div>${q.why?`<div class="why">${esc(q.why)}</div>`:`<div class="meta">${tr('own_cable.km_km_of_seabed',{km:q.km.toLocaleString()})} · ${tr('common.ms_ms_one_way',{ms:ms.toFixed(1)})} · ${q.days?tr('own_sys.ready_with_the_build',{n:q.days}):tr('own_sys.lit_at_once')}</div>`}</div>${btn(tr('own_sys.light_price',{price:fmt$(c)}),'sysLight',{id,a,b,n},'pink sm',!!q.why||S.cash<c)}</div>`);}
  openModal(sysHead(tr('own_sys.light_a_route_on_name',{name:esc(s.name||tr('common.your_cable'))}))+`<p class="lead" style="margin-top:8px">${tr('own_sys.light_lead_pairs')}</p>`
    +(rows.length?`<h4 class="sub4">${tr('own_sys.fiber_pairs_for_the_new_route')}</h4>${spStep('slN',{},n,1,OWNSYS_PAIRS,tr('own_sys.fewer_fiber_pairs'),tr('own_sys.more_fiber_pairs'))}`+rows.join(''):`<p class="note">${tr('own_sys.every_pair_is_lit')}</p>`));}
// A branch: the city, an extension from an end, a spare BU or a splice, the landings to light routes to, and what it costs and takes down.
function sysBranchModal(){const o=UI.sb,s=o&&sysGet(o.id);if(!s){closeModal();return;}const id=s.id,name=esc(s.name||tr('common.your_cable'));
  let h=sysHead(tr('own_sys.add_a_branch_to_name',{name}))+`<p class="lead" style="margin-top:8px">${tr('own_sys.branch_lead')}</p>`;
  const cs=CITIES.map(c=>c.id).filter(c=>spOk(c)&&!s.lands.includes(c)&&c!==o.c);
  h+=`<h4 class="sub4">${tr('own_sys.branch_to')}</h4>${o.c?`<div class="kv"><span>${esc(CITY[o.c].name)}</span><b>${S.pops[o.c]?'':tr('common.new_pop')}</b></div>`:''}${spCitySel('sbCity',cs,o.c?tr('own_sys.another_city'):tr('own_sys.pick_a_city'),s.lands)}`;
  if(o.c){const C=CITY[o.c],stubs=s.bus.map((b,i)=>[b,i]).filter(([b])=>!b.c),ext=sysExtFrom(s,o.c);
    h+=`<h4 class="sub4">${ext?tr('own_sys.how_it_joins'):tr('own_sys.branching_unit')}</h4><div class="btns">${ext?segB(esc(tr('own_sys.extend_from_city',{city:CITY[ext].name})),'sbBu',{bu:'ext'},o.bu==='ext'):''}${stubs.map(([b,i],k)=>segB(tr('own_sys.spare_unit_n_km_away',{n:k+1,km:Math.round(hav(b.p[0],b.p[1],C.lon,C.lat)).toLocaleString()}),'sbBu',{bu:i},o.bu===i)).join('')}${segB(tr('own_sys.splice_one_into_the_trunk'),'sbBu',{bu:-1},o.bu===-1)}</div>`;
    h+=`<h4 class="sub4">${tr('own_sys.light_routes_to')}</h4><div class="btns">${s.lands.map(c=>segB(esc(CITY[c].name),'sbTo',{c},o.to.includes(c))).join('')}</div>`;
    const n=Math.max(1,o.n|0);h+=`<h4 class="sub4">${tr('own_sys.fiber_pairs_for_each_new_route')}</h4>${spStep('sbN',{},n,1,OWNSYS_PAIRS,tr('own_sys.fewer_fiber_pairs'),tr('own_sys.more_fiber_pairs'))}`;
    const q=sysBranchQuote(id,o.c,o.bu,o.to,n);
    if(q.why)h+=`<p class="why" style="margin-top:10px">${esc(q.why)}</p>`;
    else{const where=q.splice?sysWhere(sysKey(id,q.j),false):'',down=q.down.map(x=>S.links.find(l=>l.id===x)).filter(Boolean).map(l=>sysAB(l.a,l.b,s.lands));
      const nb=q.near,L=esc(tr('own_sys.after_the_branch_list',{list:sysListFmt(q.lands.map(x=>CITY[x].name))}));
      if(q.ext)h+=`<p class="note">${esc(tr('own_sys.the_cable_continues_from_a_to_b',{a:CITY[q.ext].name,b:CITY[o.c].name,km:q.km.toLocaleString()}))} ${L}</p><p class="note">${esc(tr('own_sys.its_routes_run_along_the_trunk_to',{city:CITY[o.c].name}))}</p>`;
      else{if(nb.length)h+=`<p class="note">${esc(nb.length>1?tr('own_sys.bu_sits_between_a_and_b',{a:CITY[nb[1].c].name,b:CITY[nb[0].c].name,km:nb[0].km.toLocaleString()}):tr('own_sys.bu_sits_off_city',{city:CITY[nb[0].c].name,km:nb[0].km.toLocaleString()}))} ${L}</p>`;
      h+=`<p class="note">${esc(tr('own_sys.one_leg_then_along_the_trunk',{city:CITY[o.c].name,km:q.km.toLocaleString()}))}</p>`;}
      h+=q.routes.map(r=>`<div class="kv"><span>${esc(tr('own_sys.to_city',{city:CITY[r.a===o.c?r.b:r.a].name}))}</span><b>${tr('own_cable.km_km_of_seabed',{km:r.km.toLocaleString()})} · ${tr('common.ms_ms_one_way',{ms:r.ms.toFixed(1)})}</b></div>`).join('');
      for(const x of q.take){const l=S.links.find(y=>y.id===x.lid);if(l)h+=`<p class="note">${esc(trn('own_sys.takes_n_unlit_pairs_from_route',x.n,{route:sysAB(l.a,l.b,s.lands),k:sysFp(l)-x.n}))}</p>`;}
      h+=`<div class="kv" style="margin-top:10px"><span>${q.ext?tr('own_sys.the_new_trunk'):tr('own_sys.the_new_leg')}</span><b>${tr('own_cable.km_km_of_seabed',{km:q.km.toLocaleString()})}</b></div><div class="kv"><span>${tr('common.build_time')}</span><b>${tr('own_cable.about_n_days',{n:q.days})}</b></div><div class="kv"><span>${tr('common.due_now')}</span><b>${fmt$(q.cost+q.pop)}</b></div>`;
      h+=q.ext?`<p class="note">${esc(tr('own_sys.extended_from_city_nothing_goes_down',{city:CITY[q.ext].name}))}</p>`:!q.splice?`<p class="note">${tr('own_sys.from_a_spare_nothing_goes_down')}</p>`:down.length?`<p class="why">${tr('own_sys.splice_cuts_where_down',{where:esc(where),n:q.out,list:esc(sysListFmt(down))})}</p>`:`<p class="note">${tr('own_sys.splice_cuts_where_nothing_down',{where:esc(where)})}</p>`;
      h+=`<div class="btns cta" style="margin-top:10px">${btn(q.ext?tr('own_sys.extend_the_cable_price',{price:fmt$(q.cost+q.pop)}):tr('own_sys.lay_the_branch_price',{price:fmt$(q.cost+q.pop)}),'sysBranch',{id,c:o.c,bu:o.bu,to:o.to,n},'pink big',S.cash<q.cost+q.pop)}</div>`;}}
  openModal(h);}
