// The side panel of spectrum you rent on a carrier's line system (60-features/37-spectrum-rent.js): who hosts it, the
// blocks and what your optics fill of them, each optic with − and +, the term, and handing it back.
function rsPanel(l){
  const H=rsH(l),host=esc(WAVECO[l.host]),load=R.load[l.id]||0,cap=capOf(l),u=cap?load/cap:0,bld=l.ready>S.day,inc=S.inc.find(i=>(LINKCUT_TR.includes(i.type)&&cutHits(l,i.ref))||(LINKCUT_ID.includes(i.type)&&i.ref===l.id)),used=rsUsed(l),tot=rsGhz(l);
  let h=`<div class="ph lph"><div><div class="eyebrow">${tr('spectrum.eyebrow',{km:l.km.toLocaleString()})} · ${linkLat(l).toFixed(1)} ms</div><h2>${lkEnds(l)}</h2></div><button class="x" data-act="closePanel" aria-label="${tr('common.close')}">×</button></div><div class="scroll">`;
  if(bld)h+=`<section><h3>${tr('spectrum.being_turned_up')}</h3><div class="kv"><span>${host}</span><b>${tr('common.n_days_left',{n:l.ready-S.day})}</b></div><p class="note">${tr('link_panels.you_can_pre_install_optics_now')}</p></section>`;
  else if(l.cut>S.day)h+=`<section><h3 style="color:var(--bad)">${tr('common.dark_6bf5')}</h3><p class="lead">${inc?esc(inc.msg):''} ${tr('link_panels.back_in_n_days',{n:l.cut-S.day})}</p><p class="note">${tr('spectrum.tenant_no_rush')}</p></section>`;
  h+=borderSection(l);
  h+=`<section><h3>${tr('common.capacity')}</h3><div class="kv"><span>${tr('spectrum.ghz_of_blocks',{x:used.toLocaleString(),y:tot.toLocaleString()})}</span><b>${bld?'':`${fmtG(load)} / ${fmtG(cap)}`}</b></div>${bld?'':`<div class="bar ${barCls(u)}"><i style="width:${Math.min(100,u*100)}%"></i></div>`}
  ${l.noisy>S.day?`<p class="why">${tr('spectrum.noisy_now',{date:dateStr(l.noisy)})}</p>`:''}${l.mw>S.day?`<p class="why">${tr('spectrum.window_on',{date:dateStr(l.mw)})}</p>`:''}
  <div class="kv"><span>${tr('spectrum.host')}</span><b>${host}</b></div><div class="kv"><span>${tr('common.line_system')}</span><b>${tr('spectrum.vendor_line',{sys:esc(DF_SYS[l.sys].n),v:OPT_V[DF_SYS[l.sys].v]||''})}</b></div><div class="kv"><span>${tr('spectrum.widest_channel')}</span><b>${H.w} GHz</b></div>`;
  for(const o of Object.keys(OPT)){if(!optOk(o))continue;const O=OPT[o],n=(l.ch||[]).filter(x=>x===o).length,why=rsChWhy(l,o),c=chCost(l,o);if(!n&&(O.lvl>glassLvl()||optGhz(o,l)>H.w))continue;
    h+=`<div class="row orow"><div class="grow"><div class="nm">${esc(O.n)}${alien(o,l)?' 👽':''} ×${n}</div><div class="meta">${fmtCap(rsOptG(o,l))} · ${optGhz(o,l)} GHz${why?` · ${esc(why)}`:''}</div></div><div class="btns">${n?btn('−','rmCh',{id:l.id,o},'ghost sm',false,tr('dashboard.take_one_optic_out',{optic:O.n})):''}${btn(`+ <small>${fmt$(c)}</small>`,'addCh',{id:l.id,o},'sm',!!why||S.cash<c,why||tr('dashboard.add_one_optic_price',{optic:O.n,price:fmt$(c)}))}</div></div>`;}
  h+=`<p class="note">${tr('spectrum.panel_note')}</p></section>`;
  const br=rsBreak(l);
  h+=`<section><h3>${tr('spectrum.the_lease')}</h3><div class="kv"><span>${trn('spectrum.n_blocks',l.blocks)}</span><b>${tr('common.price_mo',{price:fmt$(l.mo)})}</b></div><div class="kv"><span>${trn('spectrum.term_n_years',l.term)}</span><b>${dateStr(l.end)}</b></div><p class="note">${tr('spectrum.renews_at_market')}</p></section>`;
  h+=`${trafficSection(l,true)}${metricSection(l)}<section>${btn(UI.confirm===l.id?tr('link_panels.really_give_it_up'):tr('spectrum.hand_back'),'rmLink',{id:l.id},UI.confirm===l.id?'ghost sm':'ghost sm quiet')}${br>0?`<p class="note">${tr('spectrum.hand_back_costs',{price:fmt$(br)})}</p>`:rsNever(l)?`<p class="note">${tr('spectrum.hand_back_free')}</p>`:''}</section></div>`;
  return h;}
