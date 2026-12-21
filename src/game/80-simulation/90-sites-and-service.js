const RT={normal:tr('common.follow_metrics'),fast:tr('common.lowest_latency'),scenic:tr('sites_and_service.scenic_quietest_links')};
function routeCtl(b){const lt=R.l2lat[b.id],n=R.l2split&&R.l2split[b.id];return `<div class="btns"><span class="meta" style="align-self:center">${tr('common.route_4a2e')}</span>${Object.keys(RT).map(m=>segB(RT[m],'setRoute',{id:b.id,m},(b.route||'normal')===m)).join('')}</div><div class="meta">${tr('sites_and_service.path_latency_lat',{lat:lt!==undefined&&isFinite(lt)?tr('common.ms_ms_one_way',{ms:lt.toFixed(1)}):tr('sites_and_service.no_path_right_now')})}${n?S.te&&S.te.on&&S.te.l2&&coreTE()?' · '+tr('routing.l2_split_paths',{n}):b.route==='scenic'?' · '+tr('sites_and_service.split_over_two_equally_quiet_paths'):'' :''}${b.latMax?' · '+tr('sites_and_service.budget_ms_ms',{ms:b.latMax}):''}</div>`;}
function nodeCap(c){const p=S.pops[c];if(!p)return Infinity;const eff=(p.routers||1)-(p.rdown>S.day?1:0);return RG[p.rgen||0].cap*coreCpu(c)*Math.max(1,eff)*(p.hot>S.day?(p.site2?0.75:0.5):1)*(p.site2&&(siteDown(c,'a')||siteDown(c,'b'))?0.5:1);}
// With a second site, one building can be dark (or cut off by a ring cut) while the other carries on.
function siteDown(c,s){const p=S.pops[c];if(!p||!p.site2)return false;if(S.inc.some(i=>i.type==='site'&&i.ref===c&&i.site===s&&i.until>S.day))return true;return s==='b'&&p.ringcut>S.day;}
// Ports can live in site A, site B, or be split across both ('ab'): a LAG with members in each
// building, so one dark building only takes out its half.
function liveN(c,site,n){n=n||1;const p=S.pops[c];if(!p||!p.site2)return n;if(site==='ab'){const a=Math.ceil(n/2),b=n-a;return (siteDown(c,'a')?0:a)+(siteDown(c,'b')?0:b);}return siteDown(c,site==='b'?'b':'a')?0:n;}
// Your own IX is a switch, not a port: it lives in building A or B, or in both with a second switch (#36).
const myIxLive=c=>{const ct=ixCity(c),st=(S.ixSite||{})[c]||'a';return st==='ab'?!(siteDown(ct,'a')&&siteDown(ct,'b')):!siteDown(ct,st);};
const liveCap=(g,c,site,n)=>{const k=liveN(c,site,n);return k?lagCap(g,k):0;};
const onSite=(site,s)=>(site||'a')===s||site==='ab';
function siteCtl(k,id,c,cur){const p=S.pops[c];if(!p||!p.site2)return '';cur=cur||'a';const n=k==='t'?(S.transit.find(x=>x.id===id)||{}).n:k==='p'?(S.pni.find(x=>x.id===id)||{}).n:(S.ixn||{})[id];return `<div class="seg site"><span class="meta">${tr('common.site')}</span>${['a','b'].map(x=>segB(`${x.toUpperCase()} <small>${esc(siteName(c,x))}</small>`,'siteSet',{k,id,s:x},cur===x)).join('')}${segB(k==='ix'&&S.myIx[id]?tr('sites_and_service.both_a_second_switch_price_mo',{price:fmt$(Math.round(myFab(id).mo/2))}):(n||1)<2?tr('sites_and_service.both_adds_a_lag_member'):tr('sites_and_service.both_split_the_lag'),'siteSet',{k,id,s:'ab'},cur==='ab')}</div>`;}
function portOk(c,i){const p=S.pops[c];return i<=RG[p?(p.rgen||0):0].maxP;}
function waveOk(a,b,i){return [a,b].every(c=>i<=RG[S.pops[c]?(S.pops[c].rgen||0):0].maxLT);}
function waveNeed(i){const g=RG.find(r=>r.maxLT>=i);return g?tr('sites_and_service.pn_routers',{pn:g.pn}):'?';}
// With favourites pinned (#404) only they show, until "Show all"; each row has its star, its lifecycle chip and, while the
// model is sold new, a second-hand swap beside the new one.
function routerModels(c){const p=S.pops[c],g=p.rgen||0,rt=p.routers||1,fo=rgFavOn()&&!UI.rgAll,hid=fo?RG.filter((M,i)=>i!==g&&!rgFav(i)).length:0;
  return `<div style="margin-top:6px">${rgFavOn()?`<div class="btns">${btn(UI.rgAll?tr('router_life.only_favourites'):tr('router_life.show_all_n',{n:hid}),'rgAll',{},'ghost sm')}</div>`:''}${RG.map((M,i)=>{if(i===g||fo&&!rgFav(i))return '';const why=modelFits(c,i),lk=!techOk('rg',i,M.lvl),su=!lk&&!why&&rgNew(i)&&M.cost>0&&shelfN(i)<rt?swapCost(c,i,1):-1;
    return `<div class="row"><span class="logo" style="--c:${M.badge?'#2C7A7B':'#FF4F9A'}">${M.badge||'R'+(M.cls+1)}</span><div class="grow"><div class="nm">${esc(M.n)}${rgTag(i)} <span class="meta">${M.pn} · ${tr('sites_and_service.n_ports',{n:M.ports})} · ${fmtG(M.cap)} · ${tr('sites_and_service.boots_in_n_min',{n:M.boot})}${M.flaky?' · '+tr('common.crashes_more'):''}</span></div><div class="meta">${esc(M.blurb)}</div><div class="meta">${coreMeta(i)}${coreOn()&&coreRun()>0&&!rgCore(i,coreRun())?' · <b style="color:var(--bad)">'+tr('core.can_t_run_your_lv',{lv:tr(CORE_LV[coreRun()])})+'</b>':''}</div>${why?`<div class="why">${esc(why)}</div>`:''}<div class="btns">${favB(i)}${su>=0?btn(tr('router_life.or_used',{cost:fmt$(su)}),'upRouter',{city:c,g:i,u:1},'ghost sm',S.cash<su||p.rupDay===S.day):''}</div></div>${lk?demoBtn('rg',i,M.lvl,tr('sites_and_service.level_n',{n:M.lvl}),'sm'):btn(tr('sites_and_service.swap_cost_mo_mo',{cost:fmt$(swapCost(c,i)),mo:fmt$(M.mo*rt)})+usedTag(c,i),'upRouter',{city:c,g:i},'sm',!!why||S.cash<swapCost(c,i)||p.rupDay===S.day)}</div>`;}).join('')}</div>`;}
function portNote(c){const p=S.pops[c];if(!p)return '';const g=p.rgen||0;return RG[g].maxP<PORT.length-1?`<p class="note" style="margin-top:0">${tr('sites_and_service.your_model_here_tops_out_at',{model:esc(RG[g].n),pn:RG[g].pn})}</p>`:'';}
// Service: what you deliver, times how it feels. Traffic backhauled far to transit is slow, and users notice.
const latSlow=c=>!!(R&&R.latF&&R.latF[c]<0.97&&R.latFar[c]);
function latNote(c){if(!latSlow(c))return '';const f=R.latFar[c];const v={p:pct(Math.min(1,f.share)),city:esc(CITY[c].name),to:esc(CITY[f.to].name),ms:Math.round(f.ms)};return `<div class="latwarn">🐢 ${CITY[c].kr&&scnRule('sender')?tr('sites_and_service.p_of_city_s_traffic_comes_from_kr',v):f.ho?tr('sites_and_service.p_of_city_s_content_comes_from',v):tr('sites_and_service.p_of_city_s_traffic_is',v)}</div>`;}
// Evening congestion on transit toward the big content networks (22-handoff.js), once it costs a percent and a half of service.
const eveNote=c=>R&&R.eve&&R.eve[c]>=0.015?`<div class="latwarn">🌆 ${tr('sites_and_service.at_peak_hours_your_carriers_ports',{p:pct(R.eve[c])})}</div>`:'';
const LAT_OK=20,LAT_BAD=50,latLoss=rtt=>rtt<=LAT_OK?0:rtt<=LAT_BAD?0.2*(rtt-LAT_OK)/(LAT_BAD-LAT_OK):0.5;
const krLatLoss=rtt=>rtt<=KR_LAT_OK?0:rtt<=KR_LAT_BAD?0.25*(rtt-KR_LAT_OK)/(KR_LAT_BAD-KR_LAT_OK):0.5;
// Lifeline: does customer b touch a POP cut off from home? (Its circuits and fiber pay nothing then.)
const cutOff=(r,b)=>!!(r&&r.untethered)&&bCities(b).some(c=>r.untethered[c]===1);
// Lifeline (#556): nobody sells at a POP cut off from home, and no advice spends money there, until a path is back.
// Both are false in every other game (R.untethered exists only with Lifeline on).
const homeCut=c=>!!(R&&R.untethered&&R.untethered[c]===1);
const offerCut=o=>cutOff(R,o);
// The offers that came in since `had` (the offers before) and touch a cut-off POP go again. Draws nothing.
// The way back for a cut-off POP (city panel): the nearest POP still on home's island, and links to it still being built.
function cutWayBack(c){let to=null,km=Infinity;for(const x in S.pops){if(x===c||R.untethered[x]||!popUp(x))continue;const k=kmBetween(c,x);if(k<km){km=k;to=x;}}
  let h=to?`<p class="meta">${tr('city_panel.lifeline_nearest_home',{city:esc(CITY[to].name),km:Math.round(km).toLocaleString()})}</p>`:'';
  for(const l of S.links){if((l.a!==c&&l.b!==c)||!(l.ready>S.day))continue;const o=l.a===c?l.b:l.a;h+=`<p class="meta">${tr('city_panel.lifeline_link_coming',{city:esc(CITY[o].name),date:dateStr(l.ready)})}</p>`;}
  return h;}
function cutOffersDrop(had){if(had&&R&&R.untethered)S.offers=S.offers.filter(o=>had.has(o)||!offerCut(o));}
/* The same for business customers. They buy bandwidth and hold you to it: what homes miss toward content, because the carrier
   hands it over far away or fills up in the evening (22-handoff.js), is no breach of theirs. The same as sfOf() elsewhere. */
function sfBiz(r,c){if(!r.hoL&&!r.eve||r.untethered&&r.untethered[c])return sfOf(r,c);const d=r.cityDem[c]||0;return d<=1e-6?1:clamp(r.citySrv[c]/d,0,1)*Math.min(1,((r.latF&&r.latF[c])??1)+((r.hoL&&r.hoL[c])||0));}
function sfOf(r,c){if(r.untethered&&r.untethered[c])return 0;const d=r.cityDem[c]||0;return d<=1e-6?1:clamp(r.citySrv[c]/d,0,1)*((r.latF&&r.latF[c])??1)*(1-((r.eve&&r.eve[c])||0));}

