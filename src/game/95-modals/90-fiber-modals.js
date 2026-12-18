// The glass's "lay your own subsea cable": greyed out while the sea survey runs, so it is marked to be redrawn when it is back.
const ownCabSeg=(a,b)=>{const why=ownCabWhy(a,b);return btn(cabOpen()?tr('modals.lay_your_own_subsea_cable'):tr('modals.your_own_subsea_cable_level_n',{n:CAB_LV}),'ownCab',{},'ghost',!!why,'',why?' '+seaSurveyAttr(a,b):'');};
function dfModalBody(a,b,km,pop){
  if(seaCab(a,b)&&UI.dfSrc==='cable')return ownCabBody(a,b,pop);
  {const w=isleWhyAB(a,b);if(w)return `<p class="lead" style="margin-top:10px">${esc(w)}</p>`;}
  const no=landNoWhy(a,b),noP=no?`<p class="note" style="margin-top:10px">${no}</p>`:'';
  if(isSub(a,b)&&inlandNo(a,b))return `<p class="lead" style="margin-top:10px">${no}</p>`;
  if(modeOn('autarky')&&isSub(a,b))return noP+ownCabTeaser(a,b);
  const sea=!isSub(a,b)&&seaCab(a,b)?ownCabTeaser(a,b):'';
  if(cnCity(a)&&cnCity(b))return `<p class="lead" style="margin-top:10px">${modeOn('autarky')?tr('fiber_modals.autarky_no_way_into_china'):tr('fiber_modals.in_mainland_china_only_the_state')}</p>`;
  if(isSub(a,b)&&!subDfCable(a,b))return noP+`<p class="lead" style="margin-top:10px">${tr('fiber_modals.nobody_sells_dark_fiber_on_a')}</p>`+ownCabTeaser(a,b);
  const sc=isSub(a,b)?subDfCable(a,b):null;if(sc)km=sc.km;
  if(uaePair(a,b))return `<p class="lead" style="margin-top:10px">${tr('fiber_modals.no_dark_fiber_inside_the_uae')}</p>`+sea;
  if(landX(a,b)&&cnCity(a)===cnCity(b))return `<p class="lead" style="margin-top:10px">${modeOn('autarky')?tr('fiber_modals.autarky_no_pair_across_borders'):tr('fiber_modals.nobody_sells_one_fiber_pair_across')}</p>`+sea;
  if(!dfAllowed(a,b))return `<p class="lead" style="margin-top:10px">${esc(dfNoWhy(a,b))}</p>`+sea;
  if(glassLvl()<2)return `<p class="lead" style="margin-top:10px">${tr('fiber_modals.dark_fiber_unlocks_at_customer_level')}</p>`+sea;
  const src=modeOn('autarky')?'build':UI.dfSrc==='build'&&!sc?'build':UI.dfSrc==='spec'&&!rsWhy(a,b)?'spec':'lease',sys=DF_SYS[UI.dfSys]&&techOk('sys',UI.dfSys,DF_SYS[UI.dfSys].lvl)?UI.dfSys:tplSys(),amps=ampCount(km);
  // Real optics: a fiber of your own can be built straight, in hollow-core glass, or both; each shows its latency.
  const rw=optRw(),lo=rw&&src==='build'&&!sc,st=lo&&!!UI.dfStr,hc=lo&&!!UI.dfHc&&hcOk(km),lat=o=>{const v=linkLat({kind:'df',km,...o});return (v<10?v.toFixed(2):v.toFixed(1))+' ms';};
  const up=(src==='build'?Math.round(digCost(km)*dfDigX(st,hc)):0)+sysCost(sys)+amps*ampUp(src==='build'&&!sc)*sysHx(sys)+pop,hut=(src==='build'&&!sc&&rw?HUT_MO:AMP_MO)*sysHx(sys),mo=(src==='build'?Math.round(km*0.15):dfLeaseAB(a,b,km))+amps*hut;
  const w=Math.round(waveMo(km,false,4)),dark=src==='spec'?'':glassNoWhy(km,!!sc,src==='build');
  return `${S.ev.gulf>S.day&&gulfPair(a,b)?`<p class="why" style="margin-top:8px">${tr('link_modal.the_borders_around_qatar_are_closed')} ${tr('link_panels.back_in_n_days',{n:S.ev.gulf-S.day})}</p>`:''}<p class="lead" style="margin-top:8px">${tr('fiber_modals.a_fiber_pair_of_your_own',{km:AMP_EVERY})}</p>${[landNote(a,b),stitched(a,b)?tr('land_routes.stitched_from_several_carriers'):''].filter(Boolean).map(t=>`<p class="note">${t}</p>`).join('')}
  <h4 class="sub4">${tr('common.the_glass')}</h4><div class="seg">${modeOn('autarky')?'':btn(tr('fiber_modals.lease_an_iru_price_mo_ready_n',{price:fmt$(dfLeaseAB(a,b,km)),n:leadDays(IRU_DAYS)})+(rw?` <small>· ${lat({})}</small>`:''),'dfSrc',{v:'lease'},src==='lease'?'pink':'ghost')}${sc?ownCabSeg(a,b):btn((glassLvl()>=3?tr('fiber_modals.build_your_own_price_n_days',{price:fmt$(dfBuildCost(km)),n:dfBuildDays(km)}):tr('specialist.dig_your_own_as_a_pioneer',{price:fmt$(digCost(km)),n:dfBuildDays(km),p:Math.round((PIONEER-1)*100)}))+(rw?` <small>· ${lat({own:true})}</small>`:''),'dfSrc',{v:'build'},src==='build'?'pink':'ghost')}${sea?ownCabSeg(a,b):''}${rsSegBtn(a,b,src)}</div>${sc?`<p class="note">${tr('fiber_modals.a_fiber_pair_on_cable_km',{cable:esc(CAB[sc.cid].name),km:sc.km.toLocaleString()})}</p>`:''}
  ${src==='build'?`<p class="note">${tr('fiber_modals.your_own_trench_almost_no_rent')}</p>`:''}${lo?dfLowLat(km,st,hc,lat):''}${src==='spec'?rsModalBody(a,b,pop):`
  <h4 class="sub4">${tr('common.line_system')}</h4><div class="seg${rw?' sysm':''}">${Object.keys(DF_SYS).filter(sysOk).map(k=>{const sp=!sysSpanOk(k,km);return btn(`${DF_SYS[k].n} <small>${!techOk('sys',k,DF_SYS[k].lvl)?tr('fiber_modals.level_n',{n:DF_SYS[k].lvl}):sp?tr('fiber_modals.up_to_km',{km:DF_SYS[k].maxSpan.toLocaleString()}):fmt$(sysCost(k))}${rw&&!sp?` · ${DF_SYS[k].ghz.toLocaleString()} GHz${DF_SYS[k].reachX&&DF_SYS[k].reachX!==1?' · '+tr('line_systems.reach_x',{p:(DF_SYS[k].reachX>1?'+':'−')+pct(Math.abs(DF_SYS[k].reachX-1))}):''}`:''}</small>`,'dfSys',{v:k},sys===k?'pink':'ghost',!techOk('sys',k,DF_SYS[k].lvl)||sp);}).join('')}</div>${Object.keys(DF_SYS).filter(sysOk).filter(k=>!techOk('sys',k,DF_SYS[k].lvl)&&demoCan(DF_SYS[k].lvl)).map(k=>`<div class="btns">${demoBtn('sys',k,DF_SYS[k].lvl,'','ghost sm')} <small class="meta">${DF_SYS[k].n}</small></div>`).join('')}
  <p class="note">${esc(DF_SYS[sys].blurb)} ${trn('fiber_modals.plus_n_in_line_amplifier_price',amps,{price:fmt$(ampUp(src==='build'&&!sc)),mo:fmt$(hut)})}${src==='build'&&!sc&&rw?` ${tr('fiber_modals.your_trench_holds_n_pairs_huts',{n:PAIRS_RW})}`:''}</p>${km>reachOn(rchModes('tp16',optRw())[0][1],!!sc)?`<p class="note">${tr('fiber_modals.km_km_is_longer_than_any',{km:km.toLocaleString()})}</p>`:''}
  ${dark?`<p class="why">${esc(dark)}</p>`:''}${tplNote()}<div class="kv" style="margin-top:10px"><span>${tr('common.due_now')}</span><b>${fmt$(up)}</b></div><div class="kv"><span>${tr('common.monthly')}</span><b>${tr('common.price_mo',{price:fmt$(mo)})}</b></div>
  ${modeOn('autarky')?'':`<p class="note">${tr('fiber_modals.for_comparison_a_leased_1_6t',{price:fmt$(w)})}</p>`}
  <div class="btns" style="margin-top:10px">${btn(`${src==='build'?tr('common.start_construction'):tr('fiber_modals.sign_the_iru')} <small>${fmt$(up)}</small>`,'orderDf',{},'pink big',S.cash<up||!sysSpanOk(sys,km)||!!dark)}</div>`}`;
}
// The route and the glass of a fiber of your own (Real optics): each option with the latency it gives and what it adds.
function dfLowLat(km,st,hc,lat){const dig=digCost(km),add=x=>`+${fmt$(Math.round(dig*x))}`,hcCan=hcOk(km);
  const sx=dfDigX(true,hc)-dfDigX(false,hc),hx=dfDigX(st,true)-dfDigX(st,false),dd=dfBuildDays(km,true)-dfBuildDays(km);
  return `<h4 class="sub4">${tr('fiber_modals.route_and_glass')}</h4><div class="seg">${btn(`${tr('fiber_modals.usual_route')} <small>${lat({own:true,hc})}</small>`,'dfStraight',{v:false},st?'ghost':'pink')}${btn(`${tr('fiber_modals.straight_route')} <small>${lat({own:true,straight:true,hc})} · ${add(sx)} · ${tr('own_cable.n_days',{n:dd})}</small>`,'dfStraight',{v:true},st?'pink':'ghost')}</div>
  <div class="seg" style="margin-top:6px">${btn(`${tr('fiber_modals.standard_glass')} <small>${lat({own:true,straight:st})}</small>`,'dfHollow',{v:false},hc?'ghost':'pink')}${btn(`${tr('fiber_modals.hollow_core')} <small>${hcCan?`${lat({own:true,straight:st,hc:true})} · ${add(hx)}`:glassLvl()<HC.lvl?tr('fiber_modals.level_n',{n:HC.lvl}):tr('fiber_modals.up_to_km',{km:HC.km.toLocaleString()})}</small>`,'dfHollow',{v:true},hc?'pink':'ghost',!hcCan)}</div>
  ${st||hc||!hcCan?`<p class="note">${[st?tr('fiber_modals.straight_route_note'):'',hc||!hcCan?tr('fiber_modals.hollow_core_note',{km:HC.km.toLocaleString(),n:HC.lvl}):''].filter(Boolean).join(' ')}</p>`:''}`;}
function openVxcModal({from,to,prov}){
  let rows='';const row=(f,a,b)=>{const km=linkKm(a,b),sub=isSub(a,b),pb=S.pops[b]?nniPort(b,f.id):null,remote=!S.pops[b];
    const label=remote?tr('fiber_modals.remote_peering_at_ix_discouraged',{ix:esc(CITY[b].ix)}):pb?tr('common.your_pop'):tr('fiber_modals.your_pop_needs_a_fabric_port');
    const freeA=nniCap(nniPort(a,f.id))-nniUsed(a,f.id),freeB=remote?1e9:pb?nniCap(pb)-nniUsed(b,f.id):0;
    return `<div class="row"><span class="logo" style="--c:${f.col}">${initials(f)}</span><div class="grow"><div class="nm">${CITY[a].name} → ${CITY[b].name}</div><div class="meta">${label} · ${km.toLocaleString()} km${sub?' '+tr('common.subsea'):''}</div>
    <div class="btns">${VXC.map((V,t)=>btn(`${V.n} <small>${tr('common.price_mo',{price:fmt$(vxcMo(km,sub,t))})}</small>`,'buyVxc',{a,b,prov:f.id,t},'sm',(!remote&&!pb)||V.g>freeA||V.g>freeB||S.cash<vxcMo(km,sub,t))).join('')}</div></div></div>`;};
  for(const f of FABS){if(prov&&f.id!==prov)continue;
    if(from){if(!nniPort(from,f.id))continue;for(const b of f.cities){if(b===from)continue;if(!S.pops[b]&&!CITY[b].ix)continue;rows+=row(f,from,b);}}
    else if(to&&f.cities.includes(to)){for(const a of Object.keys(S.pops))if(a!==to&&nniPort(a,f.id))rows+=row(f,a,to);}}
  if(!rows){const fs=FABS.filter(f=>!to||f.cities.includes(to));rows=`<p class="empty">${tr('fiber_modals.you_need_a_fabric_port_at',{list:fs.map(f=>`<b>${esc(f.name)}</b> (${f.cities.filter(c=>S.pops[c]).map(c=>CITY[c].name).join(', ')||tr('fiber_modals.no_pop_of_yours_on_it')})`).join(', ')})}</p>`;}
  openModal(`<div style="display:flex;align-items:center"><div><div class="eyebrow">${tr('fiber_modals.virtual_circuit_over_an_nni_fabric')}</div><h2 style="font-size:26px">${from?tr('fiber_modals.from_city',{city:CITY[from].name}):tr('fiber_modals.to_city',{city:CITY[to].name})}</h2></div><button class="x" data-act="closeModal" aria-label="${tr('common.close')}">×</button></div>
  <p class="lead" style="margin-top:8px">${tr('fiber_modals.no_install_fee_live_in_minutes')}</p>${rows}`);
}

