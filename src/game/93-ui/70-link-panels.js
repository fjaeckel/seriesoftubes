const portMo=v=>v?tr('common.price_mo',{price:fmt$(v)}):tr('common.free');
function ixSection(c){const ids=ixIdsIn(c);if(ids.length<2)return ixBlock(c,false);
  let h=`<section>${pnHead('ixs',tr('common.internet_exchanges'),`<p class="lead">${tr('link_panels.n_exchanges_compete_in_city_members',{n:ids.length,city:esc(CITY[c].name)})}</p>`)}</section>`;
  for(const x of ids)h+=ixBlock(x,true);return h;}
function ixBlock(c,multi){const city=ixCity(c),C=CITY[city],ix=ixName(c),X=XIXM[c];let h='';
    h+=`<section><h3>${multi?esc(ix)+' <span class="tag st">'+ixRole(c)+'</span>':tr('common.internet_exchange')}</h3>${ixwLine(c)}`;
    if(!ix&&C.cn){h+=`<p class="lead">${tr('link_panels.running_an_exchange_in_mainland')}</p>`;}
    else if(!ix){h+=`<p class="lead">${tr('link_panels.there_s_no_ix_in_city',{city:C.name})}</p>${S.pops[city]?btn(tr('link_panels.found_your_own_ix_cost_mo',{cost:fmt$(MYIX_COST),mo:fmt$(MYIX_MO)}),'foundIx',{city:c},'pink',S.cash<MYIX_COST):'<p class="note">'+tr('link_panels.build_a_pop_here_first')+'</p>'}`;}
    else if(S.ixp[c]===undefined){h+=`<p class="lead">${tr('link_panels.ix_is_a_shared_switch_one',{ix:esc(ix),list:(()=>{const m=ixMembers(c),big=m.filter(id=>!NET[id].tail),t=m.length-big.length;return (big.map(id=>esc(NET[id].name)).join(', ')||tr('common.nobody_yet'))+(t?trn('link_panels.plus_n_small_network',t):'');})()})}</p>${S.pops[city]?'':REMOTE_WARN}${X?`<p class="note">${esc(X.blurb)} ${X.freeTo!==undefined?tr('link_panels.ports_up_to_port_are_free',{port:PORT[X.freeTo].n}):tr('link_panels.ports_at_p_of_the_usual',{p:Math.round(ixMul(c)*100)})}</p>`:''}${CITY[city].ixCheap?`<p class="note">${tr('link_panels.run_by_a_nonprofit_public_prices')}</p>`:''}${isDk(c)?`<p class="note">${tr('link_panels.run_by_de_kicks_group_no')}</p>`:''}${modeOn('outcast')?`<p class="why">${tr('sold_out.outcast_blocks_public_ix_peering')} ${tr('link_panels.outcast_found_your_own')}</p>`:`<div class="btns">${PORT.map((P2,i)=>btn(isDk(c)?tr('link_panels.port_port_price_on_request',{port:P2.n}):tr('link_panels.port_port_price',{port:P2.n,price:portMo(ixPortMo(c,i))}),'buyIx',{city:c,tier:i},pnVet()?'sm':'',(!isDk(c)&&S.cash<ixPortMo(c,i))||(!!S.pops[city]&&!portOk(city,i))||(!S.pops[city]&&i>1))).join('')}</div>`}`;}
    else{const mine=!!S.myIx[c],u=R.useIx[c]||0,cap=ixCap(c),set=ixSessions(c),xdown=S.ev.ixdown&&S.ev.ixdown[c]>S.day;
      h+=`<div class="kv"><span>${mine?tr('link_panels.your_own_fabric_name',{name:myFab(c).n}):lagName(S.ixp[c],(S.ixn||{})[c])}${xdown?' · <b style="color:var(--bad)">FABRIC DOWN</b>':''}</span><b>${fmtG(u)}</b></div><div class="bar ${barCls(u/cap)}"><i style="width:${u/cap*100}%"></i></div>${prefCtl('ix',c,S.ixPref&&S.ixPref[c])}${S.pops[city]?siteCtl('ix',c,city):''}`;
      if(isDk(c)&&S.dk){const ad=S.dk.add[c]||[],rt=S.dk.ret[c];h+=`<p class="note">${rt&&rt>S.day?tr('link_panels.de_kicks_personalised_pricing_p_of',{p:Math.round(dkMult(c)*100),n:rt-S.day}):tr('link_panels.de_kicks_personalised_pricing_p_of_3d4f',{p:Math.round(dkMult(c)*100)})}</p>`;
        for(const x of ad)h+=`<div class="row"><div class="grow"><div class="nm">${esc(x.n)} <span class="tag paid">${tr('common.auto_enrolled')}</span></div><div class="meta">${esc(x.blurb)} · ${tr('common.price_mo',{price:fmt$(x.mo)})}</div></div>${btn(UI.confirm==='dk'+c+x.n?tr('link_panels.lose_exclusive_benefits'):tr('common.opt_out'),'dkOptOut',{city:c,n:x.n},'ghost sm')}</div>`;}
      if(isRemote(c))h+=`<p class="note">${trn('link_panels.remote_port_via_a_reseller_1',ixMembers(c).filter(noRemote).length)}</p>`;
      if(mine){const f=S.myIx[c].fab|0,N=MYIX_FAB[f+1];h+=`<div class="kv"><span>${tr('link_panels.members_paying_you')}</span><b>${tr('link_panels.n_of_up_to_max_price',{n:S.myIx[c].members.length,max:myFab(c).max,price:fmt$(txOn()?myIxBills(c).t:S.myIx[c].members.length*MYIX_FEE)})}</b></div>${txOn()?myIxPanel(c):''}${ixRiv(c)&&!txOn()?`<p class="note">${tr('rival_ix.growth_note',{n:RIVIX_BIG_AT,ix:esc(ixName(city))})}</p>`:''}${fedIxMineHtml(c)}<div class="btns">${btn(tr('links.rename_your_ix'),'ixRename',{city:c},'ghost sm')}</div>${N?`<div class="btns">${btn(N.lvl>lvl()?tr('link_panels.name_fabric_level_lv',{name:N.n,lv:N.lvl}):tr('link_panels.upgrade_fabric_to_name_cost_mo',{name:N.n,cost:fmt$(N.cost),mo:fmt$(N.mo)}),'myIxUp',{city:c},'pink sm',N.lvl>lvl()||S.cash<N.cost)}</div><p class="note">${tr('link_panels.a_bigger_fabric_carries_more_traffic')}</p>`:'<p class="note">'+tr('link_panels.biggest_fabric_money_can_buy')+'</p>'}`;}
      else h+=`<div class="btns">${modeOn('outcast')?'':PORT.map((P2,i)=>i>S.ixp[c]&&portShown(i)?btn(tr('common.upgrade_port_price',{port:P2.n,price:portMo(ixPortMo(c,i)*((S.ixn||{})[c]||1))}),'buyIx',{city:c,tier:i},'sm',(!!S.pops[city]&&!portOk(city,i))||(!S.pops[city]&&i>1)):'').join('')}${!modeOn('outcast')&&S.pops[city]&&((S.ixn||{})[c]||1)<LAG_MAX?btn(tr('common.lag_member_price',{price:portMo(ixPortMo(c,S.ixp[c]))}),'lagIx',{city:c,d:1},'sm',S.cash<ixPortMo(c,S.ixp[c])):''}${((S.ixn||{})[c]||1)>1?btn(tr('common.member'),'lagIx',{city:c,d:-1},'ghost sm'):''}${S.ixp[c]>0?btn(tr('link_panels.downgrade_port_price',{port:PORT[S.ixp[c]-1].n,price:portMo(ixPortMo(c,S.ixp[c]-1)*((S.ixn||{})[c]||1))}),'downIx',{city:c},'ghost sm'):''}${segB(S.rs[c]?tr('link_panels.leave_route_server'):tr('link_panels.join_route_server'),'rs',{city:c},!(S.rs[c]))}${S.rs[c]&&!rsPol()?`<span class="meta">${tr('link_panels.off_while_your_peering_policy_is',{pol:tr(PPOL_N[ppol()])})}</span>`:''}${btn(UI.confirm==='ix'+c?tr('common.really_leave'):tr('common.leave_ix'),'cancelIx',{city:c},'ghost sm')}</div>`;
      h+=`<div style="margin-top:8px">`;
      {const elig=mine?[]:ixMembers(c).filter(id=>!set.has(id)&&peerOk(id,'ix',c).ok);if(elig.length>1)h+=`<div class="btns">${btn(tr('link_panels.request_all_n_willing_peers',{n:elig.length}),'peerAll',{city:c},'pink sm')}</div>`;}
      {const ms=ixMembers(c),shown=ms.filter(id=>netKeep(NET[id],set.has(id)));if(ms.length&&!shown.length)h+=netNone();}
      // A short page at a time (an exchange can have hundreds): first the members you could ask now, biggest first,
      // then the ones that say no (and why), then the ones you already reach.
      const mk=id=>set.has(id)?2:peerOk(id,'ix',c).ok?0:1,ml0=ixMembers(c).filter(id=>netKeep(NET[id],set.has(id))).map(id=>[id,mine?1:mk(id)]).sort((a,b)=>a[1]-b[1]||NSH[b[0]]-NSH[a[0]]).map(x=>x[0]),ml=mine&&txOn()?myIxOrder(c,ml0):ml0;
      for(const id of ml.slice(0,pnN('ix:'+c,ml.length,4))){const n=NET[id],on=set.has(id),viaRs=on&&!S.peers[id+'@'+c]&&!mine,chk=peerOk(id,'ix',c);
        h+=`<div class="row">${logo(n)}<div class="grow"><div class="nm">${esc(n.name)}</div><div class="meta"><span class="tag ${n.type}">${TYPE_L[n.type]}</span> <span class="tag ${n.pol}">${npolL(n.pol)}</span> · ${(netShare(id)*100).toFixed(netShare(id)<0.01?1:0)}%${n.tail?' <span class="tag st">'+tr('common.tiny')+'</span>':''}</div>${!on&&!chk.ok?`<div class="why">${esc(chk.why)}</div>`:''}${mine?myIxRowMeta(c,id):''}</div>
        ${on?(viaRs||mine?`<span class="tag st on">${mine?tr('common.member_fef5'):tr('common.via_rs')}</span>`:btn(tr('common.peered_ce2f'),'unpeer',{city:c,net:id},'green sm',false,tr('link_panels.click_to_tear_down'))):btn(tr('common.request'),'peer',{city:c,net:id},'sm',!chk.ok)}</div>`;}
      h+=pnMore('ix:'+c,ml.length,n=>trn('hud_and_panels.n_more_networks',n),4)+`</div>`;}
  if(ix)h+=fedIxPlayers(c,city);
  h+=`</section>`;return h;
}
function borderSection(l){const w=borderShut(l);return w?`<section><h3 style="color:var(--bad)">${tr('link_panels.border_closed')}</h3><p class="lead">${w==='gulf'?tr('link_panels.a_diplomatic_spat_has_closed_the')+' '+tr('link_panels.back_in_n_days',{n:S.ev.gulf-S.day}):tr('link_panels.russia_has_unplugged_itself_from_the')}</p></section>`:'';}
// Both ends of a link in its panel header open that city (#196), say to upgrade the router there for a bigger wave.
// A dark fiber with managed waves sold: everything the optics light, the managed waves' share of it, what is yours (dfCap0),
// and of that what your traffic uses and what it has left. Without managed waves the capacity line above says all of it.
function litSplit(l,load,cap){const lit=dfLit(l);if(!lit||!mwG(l))return '';const kv=(k,v)=>`<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  // Top down, so it adds up: what the optics light, less the managed waves, is yours; of that, used and still free.
  return kv(tr('link_panels.lit_on_this_fiber'),fmtG(lit))+kv(tr('link_panels.sold_as_managed_waves'),'− '+fmtG(mwG(l)))+kv(tr('link_panels.yours_on_this_fiber'),fmtG(cap))
    +kv(tr('link_panels.used_by_your_traffic'),fmtG(load))+kv(tr('link_panels.left_for_your_traffic'),fmtG(Math.max(0,cap-load)));}
const optShort=k=>OPT[k].n.split(' ').pop();
const lkEnds=l=>[l.a,l.b].map(c=>cityOn(c)?btn(esc(CITY[c].name),'popGo',{city:c},'clink'):esc(CITY[c].name)).join(' ⇄ ');
function vxcPanel(l){
  const load=R.load[l.id]||0,cap=VXC[l.vt].g,u=load/cap,down=linkDown(l),f=FAB[l.prov];
  let h=`<div class="ph lph"><div><div class="eyebrow">${tr('link_panels.virtual_circuit_name_km_km',{name:esc(f.name),km:l.km.toLocaleString()})}</div><h2>${lkEnds(l)}</h2></div><button class="x" data-act="closePanel" aria-label="${tr('common.close')}">×</button></div><div class="scroll">`;
  h+=borderSection(l);if(down&&!borderShut(l))h+=`<section><h3 style="color:var(--bad)">${tr('common.fabric_outage')}</h3><p class="lead">${tr('link_panels.name_is_down_nothing_you_can',{name:esc(f.name)})}</p></section>`;
  h+=`<section><h3>${tr('common.capacity')}</h3><div class="kv"><span>${tr('link_panels.name_circuit',{name:VXC[l.vt].n})}</span><b>${fmtG(load)} / ${fmtG(cap)}</b></div><div class="bar ${barCls(u)}"><i style="width:${Math.min(100,u*100)}%"></i></div>
  <div class="kv"><span>${tr('common.monthly')}</span><b>${tr('common.price_mo',{price:fmt$(l.mo)})}</b></div>${!S.pops[l.b]?`<p class="note">${tr('link_panels.remote_peering_leg_into_ix',{ix:esc(CITY[l.b].ix)})}</p>`:''}
  <div class="btns">${VXC.map((V,t)=>t>l.vt?btn(`${V.n} <small>${tr('common.price_mo',{price:fmt$(vxcMo(l.km,l.sub,t))})}</small>`,'upVxc',{id:l.id,t},'sm'):'').join('')}</div></section>
  ${trafficSection(l)}${metricSection(l)}
  <section>${btn(UI.confirm===l.id?etfSure(etfL(l),tr('common.really_cancel')):tr('common.cancel_circuit'),'cancelVxc',{id:l.id},UI.confirm===l.id?'ghost sm':'ghost sm quiet')}${etfLine(etfL(l),l)}</section></div>`;
  return h;
}
function prefCtl(kind,id,cur){cur=cur||'normal';return `<div class="btns"><span class="meta" style="align-self:center">${tr('common.egress')}</span>${Object.keys(PREF).map(v=>segB(PREF[v],'setPref',{kind,id,v},cur===v)).join('')}</div>`;}
// Trial routing is isolated from the live save, counters and scenic-route memory. "Before" is the live routing, which
// after() keeps current, so a check costs one compute() on a big network, not two.
function linkTrial(id){const save=S,live=R,hot=UI.hotMap,cache=TE_CACHE;
  try{const l0=save.links.find(x=>x.id===id);if(!l0||linkDown(l0))return null;
    S=JSON.parse(JSON.stringify(save));const l=S.links.find(x=>x.id===id),before=live;l.cut=S.day+1;compute();
    const allowed=new Set(Object.keys(S.pops).filter(popUp).concat(remoteCities())),adj={};
    for(const x of S.links)if(!linkDown(x)&&allowed.has(x.a)&&allowed.has(x.b)){(adj[x.a]=adj[x.a]||[]).push(x.b);(adj[x.b]=adj[x.b]||[]).push(x.a);}
    const seen=new Set([l.a]),q=[l.a];for(let i=0;i<q.length;i++)for(const c of adj[q[i]]||[])if(!seen.has(c)){seen.add(c);q.push(c);}
    const losses=[];for(const c in S.pops){const g=Math.max(0,(before.citySrv[c]||0)-(R.citySrv[c]||0));if(g>.01)losses.push({name:CITY[c].name,g});}
    for(const b of S.biz)if(BIZ_T[b.type].l2){const g=Math.max(0,(before.l2[b.id]||0)-(R.l2[b.id]||0));if(g>.01)losses.push({name:b.name,g});}
    const busy=S.links.filter(x=>x.id!==id&&!linkDown(x)&&capOf(x)>0&&(R.load[x.id]||0)/capOf(x)>=.995).map(x=>({name:CITY[x.a].name+' ⇄ '+CITY[x.b].name,g:R.load[x.id]||0,cap:capOf(x)}));
    return {split:!seen.has(l.b),loss:losses.reduce((a,x)=>a+x.g,0),losses,busy,day:S.day};
  }finally{S=save;R=live;UI.hotMap=hot;TE_CACHE=cache;}}
function linkCheckModal(l){const t=linkTrial(l.id);if(!t)return;
  const title=t.split?tr('link_panels.this_backhoe_wins'):t.loss>.01?tr('link_panels.connected_but_tight'):tr('link_panels.one_backhoe_is_not_enough');
  openModal(`<div style="display:flex;align-items:center;justify-content:space-between;gap:10px"><h2>${tr('common.redundancy_check')}</h2><button class="x" data-act="closeModal" aria-label="${tr('common.close')}">×</button></div><p class="eyebrow">${esc(CITY[l.a].name)} ⇄ ${esc(CITY[l.b].name)} · ${dateStr(t.day)}</p><div class="inc" style="background:${t.split?'#FFE3E3':t.loss>.01?'#FFF6CF':'#EAF7EE'}"><div class="nm">${title}</div><p class="lead">${t.split?tr('link_panels.no_alternate_backbone_path_connects'):t.loss>.01?tr('link_panels.an_alternate_path_exists_but_current'):tr('link_panels.with_current_demand_and_routing_this')}</p><div class="kv"><span>${tr('link_panels.additional_traffic_lost')}</span><b>${fmtG(t.loss)}</b></div></div>${t.losses.length?`<h3>${tr('common.service_affected')}</h3>${t.losses.map(x=>`<div class="kv"><span>${esc(x.name)}</span><b>−${fmtG(x.g)}</b></div>`).join('')}`:''}${t.busy.length?`<h3>${tr('link_panels.full_links_during_the_test')}</h3>${t.busy.slice(0,6).map(x=>`<div class="kv"><span>${esc(x.name)}</span><b>${fmtG(x.g)} / ${fmtG(x.cap)}</b></div>`).join('')}`:''}<p class="note">${tr('link_panels.snapshot_only_one_selected_link')}</p><div class="btns">${btn(tr('common.close'),'closeModal',{},'ghost')}</div>`,'link-check');}
const linkCheckBtn=l=>btn(tr('common.check_redundancy'),'linkCheck',{id:l.id},'ghost sm',linkDown(l),tr('link_panels.what_happens_if_this_link_fails'));
// Early on (and in puzzles) the check is a section that says what it does; later it is one button.
function linkCheckControl(l){return pnVet()?`<section><div class="btns" style="margin-top:0">${linkCheckBtn(l)}</div></section>`:`<section><h3>${tr('common.redundancy_check')}</h3><p class="note">${tr('link_panels.what_happens_if_this_link_fails')}</p>${btn(tr('common.check_redundancy'),'linkCheck',{id:l.id},'ghost sm',linkDown(l))}</section>`;}
// At its own POP a carrier's port always takes that carrier's traffic (25-direct-egress.js). From POPs with no port of it, the
// traffic goes to the nearest transit port, or across your network to this one. Only worth asking when something else could take it.
function carryCtl(t){if(Object.keys(S.pops).length<2||!S.transit.some(x=>x.net!==t.net))return '';const n=esc(NET[t.net].name);
  return `<div class="btns"><span class="meta" style="align-self:center">${tr('link_panels.traffic_for_net',{net:n})}</span>${segB(tr('link_panels.nearest_port'),'setCarry',{id:t.id,on:0},!(t.carry))}${segB(tr('link_panels.carry_here'),'setCarry',{id:t.id,on:1},t.carry)}</div>${pnNote('up',`<div class="meta">${t.carry?tr('link_panels.every_pop_carries_net_s_traffic',{net:n}):tr('link_panels.at_this_pop_net_s_traffic_always',{net:n})}</div>`)}`;}
// One line (how much, the biggest source) that unfolds into the picture and the three biggest sources; the rest (more
// sources, where it enters, where it goes) unfolds again. A busy link opens it by itself with its biggest feeder.
function trafficSection(l,noCheck){
  const rec=R.ef[edgeKey(l)],n=pairLinks(l.a,l.b).length,more=pnOpen('tr'),T=tr('link_panels.what_s_on_this_link'),pre=noCheck?'':linkCheckControl(l);
  if(!rec)return pre+pnSec('traf',T,{sum:tr('link_panels.no_traffic_right_now'),body:()=>''});
  const tot=Object.values(rec.net).reduce((a,b)=>a+b,0)||1;
  const nets=Object.entries(rec.net).sort((a,b)=>b[1]-a[1]);
  const col=id=>id==='junk'?'#FF4D5E':id==='l2vpn'?'#7B61FF':id==='scrub'?'#22C47A':NET[id].col,nm=id=>id==='junk'?tr('common.ddos_junk'):id==='l2vpn'?tr('common.l2vpn_customers'):id==='scrub'?tr('common.scrubbed_traffic'):NET[id].name;
  const egs=Object.entries(rec.eg).sort((a,b)=>b[1]-a[1]),u=tot/pairLinks(l.a,l.b).filter(x=>!linkDown(x)).reduce((a,x)=>a+capOf(x),0);
  const hot=()=>{if(u<0.8||!egs.length)return '';const d=R.egDesc[egs[0][0]];return `<p class="why">${tr('link_panels.biggest_feeder_egress_in_city_set',{egress:esc(d.lab),city:CITY[d.city].name})}</p>`;};
  return pre+pnSec('traf',T,{sum:`${fmtG(tot)}${nets.length?` · ${esc(nm(nets[0][0]))} ${pct(nets[0][1]/tot)}`:''}`,flags:u>=0.8&&egs.length?[['restrictive',pct(u)]]:[],tot:nets.length,body:m=>{if(m===1)return hot();
  let h=`${n>1?`<p class="note" style="margin-top:0">${tr('link_panels.totals_for_all_n_links_between',{n})}</p>`:''}<div class="stack">${nets.map(([id,v])=>`<i style="width:${v/tot*100}%;background:${col(id)}" title="${esc(nm(id))}"></i>`).join('')}</div>`;
  h+=`<h4 class="sub4">${tr('common.content_from')}</h4>`+nets.slice(0,more?6:3).map(([id,v])=>`<div class="kv"><span><span class="dot" style="background:${col(id)}"></span>${esc(nm(id))}</span><b>${fmtG(v)} · ${pct(v/tot)}</b></div>`).join('');
  h+=pnFold('tr',tr('panel_folds.more_where_it_enters'),()=>'');
  if(more){h+=`<h4 class="sub4">${tr('link_panels.enters_your_network_at')}</h4>`+egs.slice(0,6).map(([k,v])=>{const d=R.egDesc[k];return `<div class="row"><div class="grow"><div class="nm">${esc(d.lab)}</div><div class="meta">${CITY[d.city].name} · ${fmtG(v)} · ${pct(v/tot)}</div></div>${btn(tr('common.open'),'goEgress',{city:d.city,k:d.k},'ghost sm')}</div>`;}).join('');
  const dst=Object.entries(rec.dst).sort((a,b)=>b[1]-a[1]);
  h+=`<h4 class="sub4">${tr('link_panels.going_to_customers_in')}</h4>`+dst.slice(0,6).map(([c,v])=>`<div class="kv"><span>${CITY[c].name}</span><b>${fmtG(v)} · ${pct(v/tot)}</b></div>`).join('');}
  return h+hot();}});
}
// Safari keeps the number field focused through a button tap, and renderPanel() skips a focused field: let go first (#131).
const metBlur=()=>{const t=$('metIn');if(t&&document.activeElement===t)t.blur();};
function metricSection(l){const m=linkMet(l),cm=typeof m==='object'?m:null,cur=cm?'custom':m,pl=pairLinks(l.a,l.b),ph=pairHops(l.a,l.b),sb=!!l.standby,base=l.km+60,sel=k=>cur===k?'pink sm':'ghost sm';
  // One line (the metric, standby) that unfolds.
  return pnSec('met',tr('common.routing_metric'),{sum:(MET[cur]?MET[cur].l:tr('common.custom'))+(sb?' · '+tr('common.standby'):''),lead:`<p class="lead">${tr('link_panels.your_routers_pick_the_lowest_cost')}</p>`,body:()=>{
  let h=`<div class="btns">${Object.keys(MET).map(k=>btn(MET[k].l,'setMetric',{id:l.id,v:k},sel(k))).join('')}${btn(tr('common.custom'),'setMetric',{id:l.id,v:'custom'},sel('custom'))}</div>`;
  if(cm){const k=cm.k,[lo,hi]=MET_LIM[k],md=m=>k===m?'pink sm':'ghost sm';
    const pre=Object.keys(MET).map(m=>`${MET[m].l} ×${MET[m].f} = ${Math.round(base*MET[m].f)}`).join(', ');
    h+=`<p class="meta">${tr('link_panels.a_link_s_cost_is_its')} ${tr('link_panels.presets_on_this_link_list',{list:pre})}</p>
    <div class="btns">${btn(tr('common.multiplier'),'metricMode',{id:l.id,k:'f'},md('f'))}${btn(tr('common.cost'),'metricMode',{id:l.id,k:'w'},md('w'))}</div>
    <div class="metric-in"><input class="t" id="metIn" type="number" inputmode="decimal" min="${lo}" max="${hi}" step="${k==='w'?1:0.1}" value="${cm.v}" data-id="${esc(l.id)}" aria-label="${esc(k==='w'?tr('common.cost'):tr('common.multiplier'))}">${btn(tr('common.set'),'metricSet',{id:l.id},'pink sm')}</div>
    <p class="meta">${k==='w'?tr('link_panels.cost_the_exact_number_whatever_the'):tr('link_panels.multiplier_scales_the_distance_cost')} ${tr('link_panels.cost_on_this_link_w_allowed',{w:Math.round(linkW(l)),lo:k==='w'?lo:'×'+lo,hi:k==='w'?hi:'×'+hi})}</p>`;}
  if(ph.length>1){const same=ph.every(x=>JSON.stringify(linkMet(x))===JSON.stringify(m));
    h+=`<p class="note">${tr('link_panels.this_metric_is_for_this_link')}</p>${same?'':`<div class="btns">${btn(tr('link_panels.use_it_for_every_link_between'),'metricAll',{id:l.id},'ghost sm')}</div>`}`;}
  // Standby only means something next to another link; a link left on standby alone can still be taken off it.
  if(pl.length>1||sb){const busy=(R.load[l.id]||0)>1e-3,alone=!pl.some(x=>x!==l&&!x.standby&&!linkDown(x));
    const st=!sb?tr('link_panels.a_link_on_standby_carries_traffic'):!busy?tr('link_panels.on_standby_idle_while_the_other'):alone?tr('link_panels.on_standby_but_carrying_the_traffic'):tr('link_panels.on_standby_taking_the_overflow');
    h+=`<h4 class="sub4">${tr('common.standby')}</h4><p class="note">${st}</p><div class="btns">${sb?btn(tr('link_panels.take_it_off_standby'),'setStandby',{id:l.id,on:0},'pink sm'):btn(tr('link_panels.put_this_link_on_standby'),'setStandby',{id:l.id,on:1},'ghost sm')}</div>`;}
  return h;}});}
function chinaSection(c){const st=S.cnLic?S.cnLic.state:'none',loss=gfwLoss(false,S.ev.gfw>S.day);
  let h=`<section><h3>${tr('link_panels.behind_the_great_firewall')}</h3><p class="lead">${tr('link_panels.mainland_china_plays_by_its_own',{list:CN_BLOCKED.slice(0,4).map(esc).join(', '),pct:pct(loss)})}</p>`;
  if(st==='none')h+=`<p class="lead">${modeOn('autarky')?tr('link_panels.autarky_china_pops'):tr('link_panels.foreign_networks_run_pops_here')}</p>${btn(tr('link_panels.apply_for_a_license_price_mo_n_days',{price:fmt$(CN_LIC),mo:fmt$(CN_JV_MO),n:leadDays(CN_LIC_DAYS)}),'applyCn',{},'pink',S.cash<CN_LIC)}`;
  else if(st==='pending')h+=`<p class="note">${tr('link_panels.license_paperwork_in_progress_n_days',{n:Math.max(0,S.cnLic.ready-S.day)})}</p>`;
  else h+=`<p class="note">${tr('link_panels.your_joint_venture_holds_an')}</p>`;
  if(R.gfwCross>0.5)h+=`<div class="kv"><span>${tr('link_panels.your_traffic_crossing_the_border')}</span><b>${fmtG(R.gfwCross)}</b></div><div class="kv"><span>${tr('link_panels.lost_on_the_way')}</span><b style="color:var(--bad)">${fmtG(R.gfwLost)}</b></div>`;
  return h+`</section>`;}
function subUpgradePanel(l){return `<h4 class="sub4">${tr('common.submarine_transmission')}</h4>${pnNote('opt',`<p class="note">${tr('common.better_terminals_and_optical_tuning')}</p>`)}`+subUps(l).map(k=>{const U=SUB_UPGRADES[k];
  const at=l['sub'+k],done=subUpgradeReady(l,k),cost=subUpgradeCost(l,k),preview={...l,['sub'+k]:S.day},use=at!==undefined||subHelps(l.km,k,l['sub'+subOther(k)]!==undefined);
  const status=done?tr('common.installed'):at!==undefined?tr('link_panels.ready_in_n_days',{n:Math.max(0,at-S.day)}):tr('link_panels.price_n_days',{price:fmt$(cost),n:leadDays(U.days)});
  return `<div class="row"><div class="grow"><div class="nm">${tr(U.n)}</div><div class="meta">${status}</div><div class="meta">${tr('common.up_to_g_per_channel',{g:fmtG(submarineRate(preview))})}</div>${use?'':`<div class="why">${tr('reach_and_subsea.makes_no_difference_on_this_cable')}</div>`}</div>${at===undefined?btn(tr('common.install'),'subUpgrade',{id:l.id,k},'sm',!use||lvl()<4||S.cash<cost):''}</div>`;}).join('');}
// Waves other carriers rent on a route of your own branched system ride its pairs over every segment it runs over,
// legs included: which parts, so a cut there is no surprise. '' on a cable of one segment or with nothing sold.
function sysWaveNote(l){const s=sysUnits(l)&&sysOf(l);if(!s||!(soldSlots(l)||mwG(l)))return '';const parts=[];
  for(const i of l.cg){const g=s.segs[i],x=g.l?tr('cut_where.the_city_branch',{city:CITY[sysEnds(s,i)[0]].name}):tr('cut_where.the_trunk');if(parts[parts.length-1]!==x)parts.push(x);}
  let list;try{list=new Intl.ListFormat(LANG,{type:'conjunction'}).format(parts);}catch(e){list=parts.join(', ');}
  return `<p class="note">${esc(tr('link_panels.waves_sold_ride_list',{list}))}</p>`;}
// The cable ship on a subsea cut (50-cable-ships.js), under the cut's story.
const shipNote=i=>{const t=i&&shipStatus(i);return t?`<p class="note">🚢 ${esc(t)}</p>`:'';};
// Building your own subsea cable: survey and factory first, then the lay ship at sea; a second one can be booked.
function layPanel(l){const d=S.day,st=layStart(l),q=layQuote(l),km=Math.round(layDone(l,d)*layKm(l)),two=l.ship2?tr('cable_ships.ship_and_ship',{a:layName(l),b:layName(l,1)}):layName(l);
  let h=d<st?`<div class="kv"><span>${tr('cable_ships.survey_permits_and_the_cable_factory')}</span><b>${trn('cable_ships.laying_starts_in_n_days',st-d)}</b></div>`
    :`<div class="kv"><span>${tr('cable_ships.ships_lay_the_cable',{ships:esc(two)})}</span><b>${tr('cable_ships.km_of_km',{km:km.toLocaleString(),of:Math.round(layKm(l)).toLocaleString()})}</b></div>`;
  const k=prepSteps(l),pc=prepCost(l),fast=Math.min(k*PREP_STEP,l.ready-prepFloor(l));
  if(k)h+=`<div class="btns">${btn(tr('cable_ships.hurry_the_permits_and_the',{n:Math.min(PREP_STEP,fast),price:fmt$(pc)}),'seaRush',{id:l.id},'sm',S.cash<pc)}${k>1?btn(tr('cable_ships.as_fast_as_money_goes',{n:fast,price:fmt$(k*pc)}),'seaRush',{id:l.id,all:1},'sm',S.cash<k*pc):''}</div>`;
  if(d<st){const g=prepGeo(l);h+=`<p class="note">${tr('cable_ships.money_only_goes_so_far',{n:prepMin(l)})}${g?' '+tr('cable_ships.n_of_those_days_are_the',{n:g}):''}</p>`;}
  if(q)h+=`<div class="btns">${btn(tr('cable_ships.book_a_second_lay_ship',{price:fmt$(q.cost),n:q.save}),'layShip',{id:l.id},'sm',S.cash<q.cost)}</div><p class="note">${tr('link_panels.only_a_few_dozen_cable_ships')}</p>`;
  else if(!l.ship2&&d<st)h+=`<p class="note">${tr('link_panels.only_a_few_dozen_cable_ships')}</p>`;
  return h;}
// Real optics: what a straight route and hollow-core glass save on this fiber, one way.
const dfLowLatRows=l=>{if(!l.straight&&!l.hc)return '';const ms=o=>linkLat({...l,...o}),f=v=>tr('link_panels.saves_ms_one_way',{ms:v<10?v.toFixed(2):v.toFixed(1)});
  return (l.straight?`<div class="kv"><span>${tr('link_panels.straight_build')}</span><b>${f(ms({straight:false})-ms({}))}</b></div>`:'')+(l.hc?`<div class="kv"><span>${tr('link_panels.hollow_core_fiber')}</span><b>${f(ms({hc:false})-ms({}))}</b></div>`:'');};
function dfPanel(l){
  const load=R.load[l.id]||0,cap=dfCap(l),u=cap?load/cap:0,bld=l.ready>S.day,A=CITY[l.a].name,B=CITY[l.b].name,inc=S.inc.find(i=>i.ref===l.id||cutHits(l,i.ref)),ah=linkAmps(l),amps=ah.n,sysD=DF_SYS[l.sys];
  // Past the early game the latency is in the header, next to the length, instead of a row of its own.
  const v=pnVet(),rw=optRw(),lat=tr('common.ms_ms_one_way',{ms:linkLat(l).toFixed(1)});
  let h=`<div class="ph lph"><div><div class="eyebrow">${tr('link_panels.dark_fiber_kind_km_km',{kind:l.own?tr('link_panels.your_own_build'):tr('common.leased_iru'),km:l.km.toLocaleString()})}${v?` · ${linkLat(l).toFixed(1)} ms`:''}</div><h2>${lkEnds(l)}</h2></div><button class="x" data-act="closePanel" aria-label="${tr('common.close')}">×</button></div><div class="scroll">`;
  if(bld){const tot=Math.max(1,l.ready-l.day),done=clamp((S.day-l.day)/tot,0,1);
    h+=`<section><h3>${l.own?tr('common.under_construction'):tr('common.being_spliced')}</h3><div class="kv"><span>${l.own?tr('link_panels.permits_trenching_splicing'):tr('common.iru_handover')}</span><b>${tr('common.n_days_left',{n:l.ready-S.day})}</b></div><div class="bar me"><i style="width:${done*100}%"></i></div>${l.own&&l.sub?layPanel(l):l.own&&(crewSteps(l)||!pnVet())?`<div class="btns">${btn(tr('link_panels.hire_extra_crews_price_30_days',{price:fmt$(crewCost(l))}),'crews',{id:l.id},'sm',!crewSteps(l)||S.cash<crewCost(l))}${btn(trn('link_panels.all_crews_done_in_n_days_price',Math.max(1,crewFloor(l)-S.day),{price:fmt$(crewSteps(l)*crewCost(l))}),'crews',{id:l.id,all:1},'sm',!crewSteps(l)||S.cash<crewSteps(l)*crewCost(l))}</div>${!crewSteps(l)&&l.ready>S.day+1?`<p class="note">${tr('link_panels.crews_can_halve_a_build_at_most')}</p>`:''}`:l.own&&!l.sub&&l.ready>S.day+1?`<p class="note">${tr('link_panels.crews_can_halve_a_build_at_most')}</p>`:''}${pnNote('opt',`<p class="note">${tr('link_panels.you_can_pre_install_optics_now')}</p>`)}</section>`;}
  else if(inc&&linkDown(l))h+=`<section><h3 style="color:var(--bad)">${tr('common.dark_6bf5')}</h3><p class="lead">${esc(inc.msg)}</p>${shipNote(inc)}${inc.cost?btn(`${esc(inc.fix||tr('common.rush_repair'))} ${fmt$(inc.cost)}`,'fixInc',{id:inc.id},'red',S.cash<inc.cost):''}</section>`;
  h+=borderSection(l);
  h+=`<section><h3>${tr('common.capacity')}</h3><div class="kv"><span>${rw?tr('link_panels.x_of_y_ghz_lit',{x:ghzUsed(l).toLocaleString(),y:ghzMax(l).toLocaleString()}):tr('link_panels.n_of_max_channels_lit',{n:(l.ch||[]).length,max:chMax(l)})}${soldSlots(l)?` · ${rw?tr('link_panels.g_ghz_sold_as_alien_waves',{g:soldGhz(l).toLocaleString()}):tr('link_panels.n_sold_as_alien_waves',{n:soldSlots(l)})}`:''}${mwG(l)?` · ${tr('market.g_sold_as_managed',{g:fmtCap(mwG(l))})}`:''}</span><b>${bld?'':`${fmtG(load)} / ${fmtG(cap)}`}</b></div>${sysWaveNote(l)}${bld?'':`<div class="bar ${barCls(u)}"><i style="width:${Math.min(100,u*100)}%"></i></div>`}${bld?'':routeTotal(l)}
  ${pwrOn(l)?`<div class="kv"><span>${tr('link_panels.repeater_power_up_to_t_a_pair',{t:fmtCap(subPairCap(l))})}</span><b>${fmtCap(Math.min(pwrSum(l),pwrMax(l)))} / ${fmtCap(pwrMax(l))}</b></div>`:''}${rw&&dfOver(l)?`<p class="why">${tr('action_helpers.over_budget_since_the_optical_rework')}</p>`:''}${litSplit(l,load,cap)}
  ${seatPanel(l)}${l.own&&l.sub?`<div class="kv"><span>${tr('common.cable_design')}</span><b>${tr((SEA_DESIGNS[l.seaDesign]||SEA_DESIGNS.standard).n)}</b></div>`:''}
  ${v?'':`<div class="kv"><span>${tr('common.latency')}</span><b>${lat}</b></div>`}${dfLowLatRows(l)}<div class="kv"><span>${l.own?tr('link_panels.right_of_way_upkeep'):tr('common.iru_lease')} + ${tr('link_panels.n_amp_huts',{n:amps})}</span><b title="${fmt$(l.mo)} + ${fmt$(ah.mo)}">${tr('common.price_mo',{price:fmt$(l.mo+ah.mo)})}</b></div>${!bld&&!(l.ch||[]).length?`<p class="why">${tr('link_panels.this_fiber_is_dark_add_optics')}</p>`:''}</section>`;
  // your own cable system: its landings, what this route runs over, and growing it (83-sys-planner.js)
  h+=sysPanel(l);
  let sell='';
  // A Hyperscaler resells only its own glass, at its resale desk (38-hyper-resale.js).
  if(!bld&&hyper())sell=hsrLink(l);
  else if(!bld){const sold=S.biz.filter(b=>b.link===l.id&&(b.type==='wwave'||b.type==='mwave'||b.type==='dfpair'||b.type==='pairs')),off=S.offers.find(o=>o.link===l.id),fc=freeCh(l);
    // One line (free channels, what the rentals bring in) that unfolds; an offer waiting opens it by itself.
    const offRow=()=>off?`<div class="row"><div class="grow"><div class="nm">${esc(off.name)}</div><div class="meta">${esc(off.what)} · ${tr('common.price_mo',{price:fmt$(off.rate)})} · ${tr('ui.n_d_left',{n:off.exp-S.day})}${off.broker?' · '+tr('link_panels.via_a_capacity_broker'):''}</div></div>${rvMust(off)?btn(tr('rivals.match',{price:fmt$(rvBill(off,rvOf(off).bid))}),'rvMatch',{id:off.id},'pink sm'):btn(tr('common.accept'),'accept',{id:off.id},'pink sm')}</div>`:'',inc=sold.reduce((a,b)=>a+(b.rate||0),0);
    sell=pnSec('sell',tr('link_panels.selling_spare_capacity'),{sum:`${rw?tr('link_panels.free_spectrum_x_of_y_ghz',{x:(fc*WW_GHZ).toLocaleString(),y:ghzMax(l).toLocaleString()}):`${tr('common.free_channels')} ${fc}/${chMax(l)}`}${inc?' · '+tr('common.price_mo',{price:fmt$(inc)}):''}`,flags:off?[['paid',tr('common.offers')]]:[],tot:sold.length+1,lead:`<p class="lead">${tr('link_panels.other_carriers_rent_what_you_do')}</p>`,body:m=>m===1?offRow():`
    <div class="kv">${rw?`<span>${tr('link_panels.free_spectrum_x_of_y_ghz',{x:(fc*WW_GHZ).toLocaleString(),y:ghzMax(l).toLocaleString()})}</span>`:`<span>${tr('common.free_channels')}</span><b>${fc} / ${chMax(l)}</b>`}</div>${sold.map(b=>`<div class="row"><div class="grow"><div class="nm">${esc(b.name)}</div><div class="meta">${esc(b.what||BIZ_T[b.type].l)} · ${tr('common.price_mo',{price:fmt$(b.rate)})}</div>${pathCtl(b)}</div></div>`).join('')}
    ${off?offRow():brListHtml(l,fc)}`});
    // Folded, the section still leaves the market one tap away: its window opens on this route.
    if(!osEnd(l)&&!sell.startsWith('<section class="psec on'))sell+=`<div class="btns" style="margin:-2px 0 8px">${btn(tr('market.open'),'marketOpen',{k:edgeKey(l)},'ghost sm')}</div>`;
  }
  // Still being built: the broker starts trading the day it is handed over, so it can be kept off the market now.
  // When live fiber already joins the two cities, the switch is that route's: it acts on the live fiber now, and says so.
  else if(!hyper()&&!osEnd(l)){const k=edgeKey(l),off=!!S.cm.off[k],live=cmRoutes().has(k);
    sell=`<section><h3>${tr('market.title')}</h3><p class="note">${live?(off?tr('link_panels.market_route_shared_off',{a:esc(A),b:esc(B)}):tr('link_panels.market_route_shared_on',{a:esc(A),b:esc(B)})):off?tr('link_panels.market_left_alone_at_handover'):tr('link_panels.market_trades_from_handover')}</p><div class="btns">${btn(off?tr('market.route_off'):tr('market.route_on'),'mktRoute',{k},off?'ghost sm':'pink sm')}</div></section>`;}
  // Optics first: adding capacity is what this panel is opened for. One line per model: what is lit, − count + (75-optic-counts.js).
  const ex=!pnVet()||pnOpen('h:opt'),lit=Object.keys(OPT).map(k=>[k,(l.ch||[]).filter(x=>x===k).length]).filter(x=>x[1]);
  h+=`<section>${pnHead('opt',tr('common.optics')+(optRw()&&rchOld(l)?` <span class="tag st">${trn('link_panels.old_reach_n_days',S.reachGrace-S.day)}</span>`:'')+(lit.length?` <span class="meta osum">${lit.map(([k,n])=>n+'× '+optShort(k)).join(', ')}</span>`:''),`<p class="lead">${tr('link_panels.each_channel_is_a_pair_of')}</p>`)}${optRw()&&rchOld(l)?`<p class="note">${tr('link_panels.old_reach_note',{day:dateStr(S.reachGrace)})}</p>`:''}`;
  // Models this fiber cannot take (too far, wrong line system, not invented yet) wait behind one button once you know the ropes.
  const orow=k=>{const O=OPT[k],n=(l.ch||[]).filter(x=>x===k).length,why=chWhy(l,k);
    const y=rw?sysFor(l,k):undefined,Y=DF_SYS[y||l.sys],md=optMode(k,l,y),cc=chCost(l,k),sp=spareN(k),slow=md&&!md.full,al=alien(k,l,y);
    return `<div class="row orow${ex?' ex':''}"><div class="grow"><div class="nm">${O.n}${n?` <span class="tag st on">${tr('link_panels.n_lit',{n})}</span>`:''}</div><div class="meta">${[ex||!md?optModes(k,l,y).map(([g,r])=>tr('link_panels.g_to_km_km',{g:fmtG(g),km:r.toLocaleString()})).join(' · '):slow?'':tr('common.up_to_g_per_channel',{g:fmtG(md.g)}),sp?trn('link_panels.n_spare_on_the_shelf',sp):'',rw&&!why?trn('link_panels.n_more_fit',ghzFit(l,k)):'',(np=>np>1?trn('link_panels.takes_n_router_ports_per_end',np):'')(Math.max(chPorts(k,l.a,undefined,l),chPorts(k,l.b,undefined,l)))].filter(Boolean).join(' · ')}</div>${ex?`<div class="meta">${esc(O.blurb)}</div>`:''}</div><div class="ofull">${al?`<div class="meta">👽 ${tr('link_panels.alien_wave_on_a_v_line',{v:OPT_V[Y.v]||Y.n,p:pct(1-ALIEN_X),a:reachOn(rchModes(k,rchNew(l))[0][1],l.sub).toLocaleString(),b:optModes(k,l,y)[0][1].toLocaleString()})}</div>`:''}${slow?`<div class="meta">⚠️ ${tr('link_panels.runs_at_g_per_channel_on',{g:fmtG(md.g)})} ${!l.sub&&regenNeed(k,l,y)>(l.regen|0)?trn('link_panels.n_regen_site_would_bring_it',regenNeed(k,l,y),{g:fmtG(O.g)}):''}</div>`:''}${why?`<div class="why">${esc(why)}</div>`:''}${!techOk('opt',k,O.lvl)&&demoCan(O.lvl)?`<div class="btns">${demoBtn('opt',k,O.lvl,'','ghost sm')}</div>`:''}</div><div class="ochg">${btn('−','rmCh',{id:l.id,o:k},'ghost sm om',!n)}${opticCountControl(l,k,n)}${btn(sp?`+ <small>${cc?tr('link_panels.spare_price',{price:fmt$(cc)}):tr('common.spare')}</small>`:`+ <small>${fmt$(cc)}</small>`,'addCh',{id:l.id,o:k},'sm op',!!why||S.cash<cc)}</div></div>`;};
  // Once something is lit, the models in use are the rows; the rest (another model to add, ones the fiber cannot take)
  // are one tap away. A dark fiber shows every model it can take.
  {const ks=Object.keys(OPT).filter(optOk),has=k=>(l.ch||[]).includes(k),no=pnVet()?ks.filter(k=>!has(k)&&(lit.length||chWhy(l,k))).sort((a,b)=>!!chWhy(l,a)-!!chWhy(l,b)):[];
   h+=ks.filter(k=>!no.includes(k)).map(orow).join('');
   // Subsea terminal upgrades show while one would help; otherwise they wait in the fold row below.
   const su=l.own&&l.sub,suIn=su&&(!pnVet()||subUps(l).some(k=>l['sub'+k]===undefined&&subHelps(l.km,k,l['sub'+subOther(k)]!==undefined)));
   if(suIn)h+=subUpgradePanel(l);
  // The shelf is rarely needed: one line once you run a real network.
  {const st=Object.keys(OPT).filter(k=>spareN(k)>0),used=[...new Set(l.ch||[])].filter(k=>OPT[k]&&OPT[k].lvl<=glassLvl()),tot=st.reduce((a,k)=>a+spareN(k),0);
   const shelf=()=>`<p class="note">${tr('link_panels.unplugged_optics_go_on_the_spares')}</p>`+(used.length?`<div class="btns">${used.map(k=>btn(tr('link_panels.stock_a_spare_optic_price',{optic:OPT[k].n,price:fmt$(optCost(k))}),'buySpare',{o:k},'ghost sm',S.cash<optCost(k)||spareN(k)>=64)).join('')}</div><p class="meta">${tr('link_panels.spares_bought_now_are_already_paid')}</p>`:'')+(st.length?(pnVet()?'':`<h4 class="sub4">${tr('common.spares_shelf')}</h4>`)+st.map(k=>`<div class="row"><div class="grow"><div class="nm">${spareN(k)} × ${OPT[k].n}</div></div><div class="btns">${btn(tr('link_panels.sell_one_price',{price:fmt$(spareValue(k))}),'sellSpare',{o:k},'ghost sm')}${spareN(k)>1?btn(tr('link_panels.sell_all_n_price',{n:spareN(k),price:fmt$(spareValue(k)*spareN(k))}),'sellSpares',{o:k},'ghost sm'):''}</div></div>`).join(''):'');
   // Both folds on one row: other models first (more capacity), then the shelf.
   const fb=(k,lab)=>foldB(lab,'panelFold',{k},pnOpen(k));
   h+=pnVet()?`<div class="btns pnfold">${no.length?fb('ox',`${tr('common.other_models')} (${no.length})`):''}${su&&!suIn?fb('su',tr('common.submarine_transmission')):''}${fb('sp',tr('common.spares_shelf')+(tot?` (${tot})`:''))}</div>${no.length&&pnOpen('ox')?no.map(orow).join(''):''}${su&&!suIn&&pnOpen('su')?subUpgradePanel(l):''}${pnOpen('sp')?shelf():''}`:shelf();}}
  const rg=l.regen|0,rgAdd=REGEN_COST+rgCards(l);
  // The line system is set up once and rarely touched: one line (system, amplifiers, regens) that unfolds.
  const rgBtns=l.sub?'':(rg<REGEN_MAX?btn(tr('link_panels.regen_site_price',{price:fmt$(rgAdd)}),'regen',{id:l.id,d:1},'sm',S.cash<rgAdd):'')+(rg?btn(tr('common.regen_site'),'regen',{id:l.id,d:-1},'ghost sm'):'');
  h+=`</section>`+pnSec('ls',tr('common.line_system'),{sum:[esc(sysNames(l)),tr('link_panels.n_amplifiers',{n:amps}),rg?tr('common.regen_sites')+' '+rg:''].filter(Boolean).join(' · '),
    lead:`<p class="note">${tr('link_panels.a_regen_site_turns_the_light',{price:fmt$(REGEN_MO)})}</p><p class="note">${esc(sysD.blurb)}</p><p class="note">${tr('link_panels.spare_optics_and_amplifier_cards_on')}</p>`,
    body:()=>`<div class="kv"><span>${esc(sysD.n)}</span><b>${tr('link_panels.n_amplifiers',{n:amps})}</b></div>
  <div class="kv"><span>${tr('common.regen_sites')}</span><b>${rg?tr('link_panels.n_optical_spans_of_km_km',{n:rg,km:spanKm(l).toLocaleString()}):tr('common.none')}</b></div>${l.sub?`<p class="note">${tr('link_panels.no_regen_sites_in_the_middle')}</p>`:''}${pairRows(l)}<div class="btns">${rgBtns}${(()=>{const t=sysNext(l);if(!t||rw&&!l.sub)return '';if(l.mnt)return `<span class="note">${tr('line_systems.a_migration_is_booked',{date:dateStr(l.mnt.day)})}</span>`;const T=DF_SYS[t],c=sysUpCost(l);return !techOk('sys',t,T.lvl)?demoBtn('sys',t,T.lvl,tr('link_panels.sys_level_n',{sys:T.n,n:T.lvl}),'sm'):btn(tr('link_panels.upgrade_to_sys_price',{sys:T.n,price:fmt$(c)}),'upSys',{id:l.id},'sm',S.cash<c);})()}${pairBtn(l)}${btn(l.spares?tr('link_panels.spares_kit_on'):tr('link_panels.keep_a_spares_kit_price_mo',{price:fmt$(Math.round(150+(l.ch||[]).length*80))}),'spares',{id:l.id},l.spares?'green sm':'sm')}${tplBtn(l)}</div>`})+sell;
  h+=jnSection(l);// Real optics: joins at a POP (71-fiber-joins.js)
  {const sib=pairLinks(l.a,l.b).filter(x=>x!==l&&x.kind!=='vxc');h+=`<section><h3>${tr('common.redundancy')}</h3><p class="lead">${sib.length?tr('link_panels.other_links_between_these_cities'):tr('link_panels.this_is_the_only_link_between')}</p>${sib.map(x=>`<div class="row"><div class="grow"><div class="nm">${esc(capName(x))}${x.premium?' <span class="tag paid">'+tr('common.premium')+'</span>':''} ${linkDown(x)?'<span class="tag restrictive">'+tr('common.cut')+'</span>':''}${x.standby?' <span class="tag st">'+tr('common.standby')+'</span>':''}</div><div class="meta">${(x.trench||x.id)===(l.trench||l.id)?tr('common.same_trench'):tr('common.diverse_route')}</div>${sibUse(x)}</div>${btn(tr('common.open'),'selLink',{id:x.id},'ghost sm')}</div>`).join('')}<div class="btns">${btn(tr('link_panels.add_parallel_link'),'addParallel',{id:l.id},'pink sm')}${linkCheckBtn(l)}</div></section>`;}
  h+=`${trafficSection(l,true)}${metricSection(l)}<section>${btn(UI.confirm===l.id?etfSure(etfL(l),tr('link_panels.really_give_it_up')):(l.own?tr('link_panels.abandon_the_fiber'):tr('link_panels.cancel_the_iru')),'rmLink',{id:l.id},UI.confirm===l.id?'ghost sm':'ghost sm quiet')}${etfLine(etfL(l),l)}${cabBack(l)>0?`<p class="note">${tr('link_panels.giving_it_up_now_returns_price',{price:fmt$(cabBack(l))})}</p>`:''}</section></div>`;
  return h;
}
// What stands between an offer and a happy customer beyond its requirements: a cloud tenant's bundle and wants, the full
// internet, a scrubbing center. The same lines wherever the offer shows (#513).
const offerWarn=o=>hsOfferNote(o)+(reachSolo()<0.99&&!BIZ_T[o.type].l2?`<div class="why">${tr('link_panels.they_need_the_full_internet_your',{pct:pct(reachSolo())})}</div>`:'')+(o.type==='scrub'&&!hasScrub()?`<div class="why">${tr('link_panels.needs_your_own_scrubbing_center')}</div>`:'');
function offersHere(c){
  const os=S.offers.filter(o=>bCities(o).includes(c));if(!os.length)return '';
  return `<section><h3>${tr('common.offers_here')}</h3>${os.map(o=>{const sky=pieOfferWhy(o);return `<div class="row${o.id===UI.offerAt?' on':''}"><div class="grow"><div class="nm">${esc(o.name)}</div><div class="meta">${esc(BIZ_T[o.type].l)}${o.city2?` ${CITY[o.city].name} ⇄ ${CITY[o.city2].name}`:''} · ${bTerms(o)} · ${tr('ui.n_d_left',{n:o.exp-S.day})}</div>${spotWhy(o)}${offerWarn(o)}${bRisk(o)}${reqList(o)}${reqFixHtml(o)}${bHas(o)?'':`<div class="why">${tr('link_panels.needs_a_pop_in_cities_too',{cities:bCities(o).filter(x=>!S.pops[x]).map(x=>CITY[x].name).join(', ')})}</div>`}${sky}</div>${bHas(o)&&!rvMust(o)?btn(tr('common.accept'),'accept',{id:o.id},sky?'ghost sm':'green sm'):''}${btn(tr('common.no'),'decline',{id:o.id},'ghost sm')}</div>`;}).join('')}</section>`;
}
function linkPanel(id){pnState();
  const l=S.links.find(x=>x.id===id);if(!l){UI.sel=null;return '';}
  if(l.kind==='vxc')return vxcPanel(l);
  if(l.kind==='df')return dfPanel(l);
  if(l.kind==='spec')return rsPanel(l);
  // A wave bought from a player: its deal says who sells it and what it costs; it ends with the deal, not here.
  const fw=fedWaveDeal(l),load=R.load[l.id]||0,cap=LT[l.tier].g,u=load/cap,cut=l.cut>S.day,trk=l.trench||l.id,inc=S.inc.find(i=>(LINKCUT_TR.includes(i.type)&&cutHits(l,i.ref))||((i.type==='fatwave'||i.type==='label'||i.type==='mtu')&&i.ref===l.id)),sib=pairLinks(l.a,l.b).filter(x=>x!==l&&x.kind!=='vxc'),mates=sib.filter(x=>(x.trench||x.id)===trk);
  let h=`<div class="ph lph"><div><div class="eyebrow">${l.cable?esc(CAB[l.cable].name):l.sub?tr('common.subsea_cable'):tr('common.terrestrial_fiber')} · ${l.km.toLocaleString()} km</div><h2>${lkEnds(l)}</h2></div><button class="x" data-act="closePanel" aria-label="${tr('common.close')}">×</button></div><div class="scroll">`;
  if(cut)h+=`<section><h3 style="color:var(--bad)">${tr('common.cut_2e50')}</h3><p class="lead">${inc?esc(inc.msg):''} ${inc&&shipSea(inc)?'':tr('link_panels.back_in_n_days',{n:l.cut-S.day})}</p>${shipNote(inc)}${inc&&inc.cost?btn(`${esc(inc.fix||tr('common.rush_repair'))} ${fmt$(inc.cost)}`,'fixInc',{id:inc.id},'red',S.cash<inc.cost):''}</section>`;
  h+=borderSection(l);
  h+=`<section><h3>${tr('common.capacity')}</h3><div class="kv"><span>${tr('link_panels.name_wave',{name:LT[l.tier].n})}</span><b>${fmtG(load)} / ${fmtG(cap)}</b></div><div class="bar ${barCls(u)}"><i style="width:${Math.min(100,u*100)}%"></i></div>${routeTotal(l)}
  <div class="kv"><span>${tr('common.latency')}</span><b>${tr('common.ms_ms_one_way',{ms:linkLat(l).toFixed(1)})}</b></div>${l.cable?`<div class="kv"><span>${tr('common.cable_system')}</span><b>${esc(CAB[l.cable].name)}</b></div>${cabViaNote(l.cable,l.a,l.b)}`:''}${l.border?`<div class="kv"><span>${tr('link_panels.china_border_crossing')}</span><b>${(x=>l.premium?tr('link_panels.premium_about_pct_loss',x):tr('link_panels.regular_about_pct_loss',x))({pct:Math.round(gfwLoss(l.premium,S.ev.gfw>S.day)*100)})}</b></div>`:''}
  ${fw?`<div class="kv"><span>${tr('fedplay.wave_from',{net:esc(fw.name)})}</span><b>${tr('common.price_mo',{price:fmt$(fw.terms.monthly)})}</b></div>`:`<div class="kv"><span>${tr('common.wave_lease')}</span><b>${tr('common.price_mo',{price:fmt$(l.mo)})}</b></div>`}${u>=0.9?cktFull(l)?`<p class="note">${tr('link_panels.full_with_circuits_route_has_room')}</p>`:`<p class="why">${tr('link_panels.congested_upgrade_it_or_add_a')}</p>`:''}
  <div class="btns">${fw||modeOn('autarky')?'':LT.map((T,i)=>{const d=Math.round(waveMo(l.km,l.sub,i)*(l.mult||1)),sw=subWaveWhy(i,l.km,l.sub),so=i>l.tier&&!sw&&soldOut(l.a,l.b,i,l.cable),ok=waveOk(l.a,l.b,i);return i>l.tier&&waveShown(i)?btn(`${T.n} <small>${sw?tr('common.too_far_for_this_cable'):so?tr('link_modal.sold_out_for_n_days',{n:Math.max(1,so.until-S.day)}):ok?tr('common.price_mo',{price:fmt$(d)}):tr('link_panels.needs_what',{what:esc(waveNeed(i))})}</small>`,'upLink',{id:l.id,tier:i},'sm',S.cash<d||!ok||!!sw||!!so):'';}).join('')}${l.sub&&(subMaxTier(l.km)<LT.length-1||waveCar(l.tier,l.km)<waveCar(l.tier))?`<p class="note">${tr('common.km_km_of_cable_carries_at',{km:Math.round(l.km).toLocaleString(),g:fmtCap(subCarrier(l.km))})}${l.tier>subMaxTier(l.km)?' '+tr('link_panels.your_wave_was_sold_before_the'):''}</p>`:''}</div></section>
  <section><h3>${tr('common.redundancy')}</h3><p class="lead">${mates.length?trn('link_panels.shares_a_trench_with_n_other',mates.length):sib.length?tr('link_panels.runs_on_its_own_route_a'):tr('link_panels.this_is_the_only_link_between')}</p>
  ${sib.map(x=>`<div class="row"><div class="grow"><div class="nm">${tr('link_panels.name_parallel_link',{name:capName(x)})}${x.premium?' <span class="tag paid">'+tr('common.premium')+'</span>':''} ${x.cut>S.day?'<span class="tag restrictive">'+tr('common.cut')+'</span>':''}</div><div class="meta">${(x.trench||x.id)===trk?tr('common.same_trench'):tr('common.diverse_route')}</div>${sibUse(x)}</div>${btn(tr('common.open'),'selLink',{id:x.id},'ghost sm')}</div>`).join('')}
  <div class="btns">${btn(tr('link_panels.add_parallel_link'),'addParallel',{id:l.id},'pink sm')}${linkCheckBtn(l)}</div></section>
  ${trafficSection(l,true)}${metricSection(l)}
  <section>${fw?btn(tr('fedplay.end'),'fpEnd',{id:fw.id},'ghost sm quiet'):btn(UI.confirm===l.id?etfSure(etfL(l),tr('common.really_decommission')):tr('common.decommission_link'),'rmLink',{id:l.id},UI.confirm===l.id?'ghost sm':'ghost sm quiet')+etfLine(etfL(l),l)}</section></div>`;
  return h;
}
const EGC={c:[tr('common.caches'),'#16A866'],p:[tr('common.pnis'),'#7B61FF'],ix:[tr('common.ix_peering_0631'),'#FFD23F'],t:[tr('common.transit'),'#FF8A3D'],l2:[tr('common.l2_circuits'),'#2F8CFF']};
const CHBOX={W:600,H:180,L:50,B:20,T:8,R:8};
function svgChart(rows,stackKeys,lines,fmtY,id){
  const {W,H,L,B,T,R:Rr}=CHBOX,off=(id&&UI.chartOff&&UI.chartOff[id])||{};stackKeys=stackKeys.filter(k=>!off[k]);lines=lines.filter(ln=>!off[ln.k]);if(rows.length<2)return `<p class="empty">${tr('link_panels.collecting_data_check_back_in_a')}</p>`;
  let ymax=1;for(const r of rows){let s=0;for(const k of stackKeys)s+=r[k]||0;ymax=Math.max(ymax,s);for(const ln of lines)ymax=Math.max(ymax,r[ln.k]||0);}ymax*=1.1;
  const x=i=>L+(W-L-Rr)*i/(rows.length-1),y=v=>T+(H-T-B)*(1-v/ymax);let g='';
  for(let j=0;j<=3;j++){const v=ymax*j/3,yy=y(v);g+=`<line x1="${L}" x2="${W-Rr}" y1="${yy}" y2="${yy}" stroke="#D5DEEC" stroke-width="1"/><text x="${L-6}" y="${yy+3}" text-anchor="end" font-size="10" fill="#55608A" font-weight="700">${fmtY(v)}</text>`;}
  const base=rows.map(()=>0);
  for(const k of stackKeys){const top=rows.map((r,i)=>base[i]+(r[k]||0));let d=`M${x(0)},${y(top[0])}`;for(let i=1;i<rows.length;i++)d+=`L${x(i)},${y(top[i])}`;for(let i=rows.length-1;i>=0;i--)d+=`L${x(i)},${y(base[i])}`;g+=`<path d="${d}Z" fill="${EGC[k][1]}" fill-opacity=".85" stroke="#1E2640" stroke-width=".8"/>`;top.forEach((v,i)=>base[i]=v);}
  for(const ln of lines){let d='';rows.forEach((r,i)=>{d+=(i?'L':'M')+x(i)+','+y(r[ln.k]||0);});g+=`<path d="${d}" fill="none" stroke="${ln.col}" stroke-width="2.5" ${ln.dash?'stroke-dasharray="5 4"':''} stroke-linejoin="round"/>`;const last=rows[rows.length-1][ln.k]||0;g+=`<circle cx="${x(rows.length-1)}" cy="${y(last)}" r="3.5" fill="${ln.col}" stroke="#1E2640" stroke-width="1.5"/>`;}
  g+=`<text x="${L}" y="${H-5}" font-size="10" fill="#55608A" font-weight="700">${dateStr(rows[0].d)}</text><text x="${W-Rr}" y="${H-5}" text-anchor="end" font-size="10" fill="#55608A" font-weight="700">${dateStr(rows[rows.length-1].d)}</text>`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img"${id?` data-ch="${id}"`:''}>${g}</svg>`;}
// For a network you currently reach over transit: the cheapest way to move it to peering.
// Exchange members as sets, rebuilt once per routing pass: hints are asked for many networks at a time.
let IXMR=null,IXMC={};const ixHas=(x,id)=>{if(IXMR!==R){IXMR=R;IXMC={};}return (IXMC[x]||(IXMC[x]=new Set(ixMembers(x)))).has(id);};
// Who brings a network along (#85): the nearest of its upstreams, then theirs; null if it sits in nobody's cone.
function coneVia(id){const a=ANC[id];if(!a||!a.length)return null;const t1=a.find(u=>NET[u].type==='t1');return NET[t1||a[0]];}
// Outcast (#555): only exchanges you founded count, and they have no route server, so open peers get the PNI and session hints.
function offTransitHint(id,city){const n=NET[id],out=modeOn('outcast'),has=x=>ixHas(x,id)&&(!out||!!S.myIx[x]);if(n.type==='t1'&&n.pol==='restrictive')return tr('link_panels.tier_1_only_a_pni_and');
  // Wholesale: a customer buys rather than peers; a network your policy refuses gets no session, so no route server either.
  const rf=txRefuses(id);if(rf&&txCust(id))return tr('sold_out.they_buy_transit_from_you');
  const ixc=Object.keys(S.pops).flatMap(ixIdsIn).filter(has),here=city&&ixIdsIn(city).find(has)||null,pick1=here||ixc.find(x=>S.ixp[x]!==undefined)||ixc[0];
  if(n.pol==='open'&&!out&&!rf){if(pick1)return here||ixNamesCity(pick1)?tr('link_panels.open_peer_join_the_route_server',{ix:ixName(pick1)}):tr('link_panels.open_peer_join_the_route_server_01a1',{ix:ixName(pick1),city:CITY[ixCity(pick1)].name});const x=nearestSpot(id);return x?tr('link_panels.open_peer_but_not_on_any',{city:CITY[x.c].name}):tr('link_panels.open_peer_but_not_on_any_bfbb');}
  if(n.pol==='paid')return paidFree(n)?tr('link_panels.peers_with_you_for_free_over'):n.freeLv?tr('link_panels.paid_peering_only_a_pni_costs',{price:fmt$(n.paidFee),n:n.freeLv}):tr('link_panels.paid_peering_only_a_pni_costs_921d',{price:fmt$(n.paidFee)});
  const pniC=Object.keys(S.pops).filter(c=>n.pops.includes(c));const ixOk=pick1?peerOk(id,'ix',pick1):null,pOk=pniC.length?peerOk(id,'pni',pniC.includes(city)?city:pniC[0]):null;
  if(pOk&&pOk.ok)return tr('link_panels.ready_for_a_pni_in_city',{city:CITY[pniC.includes(city)?city:pniC[0]].name});
  if(ixOk&&ixOk.ok)return tr('link_panels.will_peer_at_ix_request_a',{ix:ixName(pick1)});
  if(ixOk)return `${ixName(pick1)}: ${ixOk.why}`;
  if(pniC.length)return tr('link_panels.pni_in_city_why',{city:CITY[pniC[0]].name,why:pOk.why});{const x=out?meetSpots(id).find(s=>s.pni&&!S.pops[s.c]):nearestSpot(id);return x?tr('link_panels.not_in_your_cities_yet_nearest',{city:CITY[x.c].name}):tr('link_panels.not_present_in_any_of_your');}}
function transitTop(ids,k=5){const m={};for(const id of ids)for(const [n,v] of Object.entries(R.tNet[id]||{}))m[n]=(m[n]||0)+v;return Object.entries(m).filter(([,v])=>v>0.01).sort((a,b)=>b[1]-a[1]).slice(0,k);}
// The broker: what is listed and how the route's market looks, or the buttons to list some (#203).
function brListHtml(l,fc){if(osEnd(l))return `<p class="note">${osNoSale(l)}</p>`;const L=l.list,free=cmRoomSpec(l),pf=l.own&&pairFree(l)&&!(L&&L.p),cut=Math.round((1-cmCut())*100),go=`<div class="btns">${btn(tr('market.open'),'marketOpen',{k:edgeKey(l)},'ghost sm')}</div>`;
  const mk=`<div class="kv"><span>${tr('broker.market',{a:CITY[l.a].name,b:CITY[l.b].name})}</span><b>${trn('broker.n_waves',free)}</b></div>`;
  if(L)return mk+`<div class="row"><div class="grow"><div class="nm">${tr('broker.listed_title')}</div><div class="meta">${[L.w?trn('broker.n_waves_left',L.w):'',...CM_W.map(p=>L[CM_L[p]]?trn('market.n_g_left',L[CM_L[p]],{g:fmtCap(CM_G[p])}):''),L.p?trn('broker.n_pairs_left',L.p):''].filter(Boolean).join(' · ')} · ${tr('market.how',{n:cut})}</div></div>${btn(tr('broker.unlist'),'unlistFiber',{id:l.id},'ghost sm')}</div>`+
    (fc-L.w>=1?`<div class="btns">${btn(tr('broker.list_more',{n:Math.min(4,fc-L.w)}),'listFiber',{id:l.id,w:Math.min(4,fc-L.w)},'ghost sm')}${btn(tr('market.open'),'marketOpen',{k:edgeKey(l)},'ghost sm')}</div>`:go);
  if(fc<1&&!pf)return mk+`<p class="note">${tr('link_panels.nothing_spare_to_sell_on_this')}</p>`+go;
  const ns=[...new Set([1,4,Math.min(16,fc),fc])].filter(n=>n>=1&&n<=fc);
  return mk+`<p class="meta">${tr('market.lead_fiber',{n:cut})}</p><div class="btns">${ns.map(n=>btn(n===fc&&n>1?tr('broker.list_all',{n}):trn('broker.list_n',n),'listFiber',{id:l.id,w:n},'sm')).join('')}${pf?btn(tr('broker.list_pair'),'listFiber',{id:l.id,p:1},'sm'):''}</div>`+(free<1?`<p class="why">${tr('broker.no_market')}</p>`:'')+go;}
// Every link up between the same two cities as one route (#538): parallel waves, fibers and express waves, their load
// and capacity summed, under the one link's own bar.
// A parallel link's own load in the Redundancy list, so the full one shows without opening each (#538).
const sibUse=x=>{const c=capOf(x),ld=(R.load&&R.load[x.id])||0,d=linkDown(x),u=c?ld/c:0;return `<div class="meta">${tr('dashboard.used_of',{used:fmtG(ld),cap:fmtG(c)})}${d?'':' · '+pct(u)}</div><div class="bar ${d?'bad':barCls(u)}"><i style="width:${d?100:Math.min(100,u*100)}%"></i></div>`;};
function routeTotal(l){const k=edgeKey(l),ls=pairLinks(l.a,l.b).filter(x=>x.kind!=='vxc').concat(lpOn()?lpIx().rt.filter(x=>edgeKey(x)===k):[]).filter(x=>!linkDown(x));if(ls.length<2)return '';
  let ld=0,cp=0;for(const x of ls){ld+=(R.load&&R.load[x.id])||0;cp+=capOf(x);}const u=cp?ld/cp:0;
  return `<div class="kv" style="margin-top:6px"><span>${trn('link_panels.route_total',ls.length,{a:CITY[l.a].name,b:CITY[l.b].name})}</span><b>${fmtG(ld)} / ${fmtG(cp)}</b></div><div class="bar ${barCls(u)}"><i style="width:${Math.min(100,u*100)}%"></i></div>`;}
