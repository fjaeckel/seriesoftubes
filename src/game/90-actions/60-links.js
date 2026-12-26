Object.assign(ACT,{
 upLink:({id,tier})=>{if(modeOn('autarky'))return;tier=+tier;const l=S.links.find(x=>x.id===id);if(!l||l.kind!=='wave'||!LT[tier]||tier<=l.tier)return;{const w=subWaveWhy(tier,l.km,l.sub);if(w){toast(tr('links.no_wave_waves_on_this_cable',{wave:LT[tier].n,why:esc(w)}),'bad');sfx('err');return;}}{const so=soldOut(l.a,l.b,tier,l.cable);if(so){toast(tr('links.no_wave_capacity_on_this_route',{wave:LT[tier].n,why:tr(so.why),n:Math.max(1,so.until-S.day)}),'bad');sfx('err');return;}}if(!waveOk(l.a,l.b,tier)){toast(tr('links.a_wave_wave_needs_need_at',{wave:LT[tier].n,need:esc(waveNeed(tier))}),'bad');sfx('err');return;}const nm=Math.round(waveMo(l.km,l.sub,tier)*(l.mult||1));if(!spend(nm))return;l.mo=nm;l.tier=tier;after();},
 decomOpen:({city})=>{UI.decom=new Set(city&&S.pops[city]&&!homeKept(city)?[city]:[]);decomModal();},
 decomToggle:({city})=>{if(!S.pops[city]||homeKept(city))return;UI.decom=UI.decom||new Set();if(UI.decom.has(city))UI.decom.delete(city);else UI.decom.add(city);decomModal();},
 decomGo:()=>{const sel=[...(UI.decom||[])].filter(c=>S.pops[c]&&!homeKept(c));if(!sel.length||sel.length>=Object.keys(S.pops).length)return;closeModal();UI.decom=null;UI.sel=null;decommission(sel);sfx('alert');after();},
 rmLink:({id})=>{if(S.links.some(x=>x.id===id&&x.fwv))return;// a player's wave ends with its deal (fpEnd)
   if(UI.confirm!==id){UI.confirm=id;renderPanel();return;}{const l=S.links.find(x=>x.id===id);if(l&&l.kind!=='spec'&&!etfPay(etfL(l)))return;}const off=sysBrOff(new Set([id]));{const l=S.links.find(x=>x.id===id),back=cabBack(l);if(back>0){S.cash+=back;toast(off.length?tr('own_sys.branch_to_city_is_called_off',{city:CITY[off[0].c].name,price:fmt$(back)}):tr('links.name_is_called_off_the_cable',{name:esc(l.cname||tr('common.your_cable')),price:fmt$(back)}),'good');}
   const n=chBack(l?[l]:[]);if(n)toast(trn('links.n_optic_back_on_the_spares_shelf',n),'good');}const l0=S.links.find(x=>x.id===id),sib=l0?pairLinks(l0.a,l0.b).filter(x=>x!==l0&&x.kind!=='vxc'):[];S.links=S.links.filter(l=>l.id!==id);trHand([l0]);prunePairMet();for(const o of off)sysBrDrop(o.s);{const s=sysOf(l0);if(s)sysRecost(s);sysPrune();}
   // One of several parallel links (#119): the panel moves on to the next one between the same cities, so a row of them
   // can be handed back without opening the panel again each time.
   UI.sel=sib.length?{type:'link',id:sib[0].id}:null;UI.confirm=null;after();},
 // The chaos monkey takes a banana and goes home early (no bonus).
 mkBanana:()=>{if(!mkOn()||modeOn('perseverance'))return;if(!spend(mkBananaCost()))return;S.stats.bananas=(S.stats.bananas||0)+1;mkLeave('banana');track('monkey_banana');after();},
 fixInc:({id})=>{const i=S.inc.find(x=>x.id===id);if(!i||!(i.cost>0)||modeOn('perseverance'))return;
   // At sea, paying means a private charter: another ship sails, it does not appear (50-cable-ships.js).
   if(shipSea(i)){if(shipRush(i)){const s=SHIP[i.ship];toast(tr('cable_ships.ship_chartered',{ship:esc(s.n),home:esc(CITY[s.home].name),n:Math.max(1,i.until-S.day)}),'good');sfx('coin');after();}return;}if(i.slow&&i.rushed)return;if(!spend(i.cost))return;
   if(i.slow&&i.until>S.day+1){i.rushed=true;i.cost=0;i.until=S.day+1;const p=S.pops[i.ref];if(p)p.down=Math.min(p.down,S.day+1);toast(tr('links.power_cycled_the_router_in_city',{city:esc(CITY[i.ref].name),chip:esc(RG[(p&&p.rgen)||0].chip)}),'good');after();return;}clearInc(i);toast(tr('links.fixed_what_resolved_early',{what:incTitle(i.type)}),'good');after();},
 myIxUp:({city})=>{const m=S.myIx[city];if(!m)return;const f=(m.fab|0)+1,N=MYIX_FAB[f];if(!N)return;if(N.lvl>lvl()){toast(tr('links.a_fab_fabric_unlocks_at_customer',{fab:N.n,lv:N.lvl}),'bad');sfx('err');return;}if(!spend(N.cost))return;m.fab=f;toast(tr('links.ix_now_runs_a_fab_fabric',{ix:esc(m.name),fab:N.n,max:N.max}),'good');m.next=Math.min(m.next,S.day+3);after();},
 ixRename:({city})=>{const m=S&&S.myIx[city];if(!m)return;openModal(`<h2 style="font-size:26px">${tr('links.rename_your_ix')}</h2><label class="f" for="ixRnIn">${tr('links.name_of_your_ix')}</label><div class="network-name"><input class="t" id="ixRnIn" maxlength="40" value="${esc(m.name)}" autocomplete="off"></div><div class="btns" style="margin-top:12px">${btn(tr('slots.rename'),'ixRenameGo',{city},'pink big')}${btn(tr('common.cancel'),'closeModal',{},'ghost big')}</div>`);},
 ixRenameGo:({city})=>{const m=S&&S.myIx[city],el=$('ixRnIn');if(!m||!el)return;const v=el.value.replace(/\s+/g,' ').trim().slice(0,40);if(!v)return;m.name=v;closeModal();after();toast(tr('links.ix_renamed_to_name',{name:esc(v)}),'good');},
 // In a city that has an exchange, the one you found is a rival with its own id (22-rival-ix.js).
 foundIx:({city})=>{if(!isCity(city))return;const why=foundIxWhy(city);if(why){toast(why,'bad');sfx('err');return;}const riv=ixStatic(city).length>0;if(!spend(foundIxCost(city)))return;const nm=riv?rivIxName(city):(S.name.split(' ')[0]||'My').replace(/[^A-Za-z0-9]/g,'').slice(0,10)+'-IX '+CITY[city].name,x=riv?city+RIVIX:city;
   S.myIx[x]={name:nm,members:[],next:S.day+(riv?10:4)};S.ixp[x]=2;toast(riv?tr('links.you_founded_rival_ix',{ix:esc(nm),inc:esc(ixName(city))}):tr('links.you_founded_ix_networks_will_join',{ix:esc(nm)}),'goal');after();},
 buildLink:({tier})=>{if(modeOn('autarky'))return;tier=+tier;const p=UI.pending;if(!p||noTalk(p.a,p.b))return;const {a,b}=p;const km=linkKm(a,b),sub=isSub(a,b),sib=pairLinks(a,b).filter(l=>l.kind!=='vxc'),jn=sib.length?routeJoin(a,b):null,same=!!jn,border=cnCity(a)!==cnCity(b),mult=(sib.length&&!(jn&&jn.k===(landTrenches(a,b)[0]||{}).k)?DIVERSE:1)*(border?3*(UI.cnPrem&&(a==='hkg'||b==='hkg')?1.6:1):1);
   if(!linkFromOk(a)||!linkToOk(b)||((cnCity(a)||cnCity(b))&&!cnOk()))return;
   if(!cnGateOk(a,b)){toast(tr('link_modal.china_gates_only',{city:CITY[cnCity(a)?a:b].name}),'bad');sfx('err');return;}
   if(!waveOk(a,b,tier)){toast(tr('links.a_wave_wave_needs_need_at',{wave:LT[tier].n,need:esc(waveNeed(tier))}),'bad');sfx('err');return;}
   const wr=waveRoute(a,b,mult,border);if(!wr){toast(tr('links.no_cable_available_for_that_route'),'bad');sfx('err');return;}
   {const so=soldOut(a,b,tier,wr.cab);if(so){toast(tr('links.no_wave_capacity_on_this_route',{wave:LT[tier].n,why:tr(so.why),n:Math.max(1,so.until-S.day)}),'bad');sfx('err');return;}}{const w=subWaveWhy(tier,wr.km,wr.sub);if(w){toast(tr('links.no_wave_waves_on_this_cable',{wave:LT[tier].n,why:esc(w)}),'bad');sfx('err');return;}}const base=Math.round(waveMo(wr.km,wr.sub,tier)*wr.wm),cost=base+(S.pops[b]?0:popCost(b));
   if(!portGate(a,1)||!portGate(b,1))return;if(!spend(cost))return;if(!S.pops[b]){S.pops[b]={day:S.day,bb:null,boost:0,down:0,routers:1,gen:false};popStdApply(b);}
   const id=uid();const l={id,a,b,kind:'wave',border,premium:border&&!!UI.cnPrem&&(a==='hkg'||b==='hkg'),tier,km:wr.km,sub:wr.sub,cable:wr.cab,mo:base,mult:wr.wm,trench:wr.cab?'cab:'+wr.cab:(jn?jn.k:id),cut:0,day:S.day,...termOf('wave')};S.links.push(l);closeModal();
   if(sib.length){UI.sel={type:'link',id};}else{UI.sel={type:'city',id:b};UI.tab='cust';}
   floater((CITY[a].x+CITY[a].x+wrapDx(CITY[a].x,CITY[b].x))/2,(CITY[a].y+CITY[b].y)/2-20,tr('links.wave_lit',{wave:LT[tier].n}),'#FF4F9A');after();},
 // A new fabric port, or every member of one upgraded to a faster speed (#140): as fast as the router takes.
 buyNni:({city,prov,tier})=>{tier=+tier;if(!NNI[tier]||!isCity(city)||!own(FAB,prov)||!FAB[prov].cities.includes(city)||!S.pops[city])return;const ex=nniPort(city,prov),n=ex?(ex.n||1):1;if(ex&&tier<=ex.tier)return;
   if(!portOk(city,tier)){toast(tr('actions.your_router_can_t_take_a',{port:NNI[tier].n}),'bad');sfx('err');return;}
   if(!portGate(city,(PORT_SLOT(tier)-(ex?PORT_SLOT(ex.tier):0))*n)||!spend(NNI[tier].mo*n))return;if(ex)ex.tier=tier;else S.nni.push({id:uid(),city,prov,tier,...termOf('nni')});{const v={fab:esc(FAB[prov].name),city:CITY[city].name};toast(modeOn('autarky')?tr('links.fab_port_is_up_autarky',v):tr('links.fab_port_is_up_in_city',v),'good');};after();},
 // A fabric port bundles into a LAG like transit and PNIs (#140): a member at the same speed, on a router port of its own.
 lagNni:({city,prov,d})=>{d=+d;if(d!==1&&d!==-1)return;const pt=nniPort(city,prov);if(!pt||!NNI[pt.tier])return;const n=(pt.n||1)+d;if(n<1||n>LAG_MAX)return;
   if(d>0){if(!portOk(city,pt.tier)){toast(tr('actions.your_router_can_t_take_a',{port:NNI[pt.tier].n}),'bad');sfx('err');return;}if(!portGate(city,PORT_SLOT(pt.tier))||!spend(NNI[pt.tier].mo))return;}
   else if(nniUsed(city,prov)>lagCap(NNI[pt.tier].g,n)+1e-9){toast(tr('links.too_many_circuits_for_a_smaller'),'bad');sfx('err');return;}
   else if(!etfPay(etfDiff(etfN,pt,{n})))return;
   if(n>1)pt.n=n;else delete pt.n;sfx('build');after();},
 rmNni:({city,prov})=>{if(nniUsed(city,prov)>0){toast(tr('links.cancel_the_circuits_on_this_port'),'bad');sfx('err');return;}if(!etfPay(etfN(nniPort(city,prov)||{})))return;S.nni=S.nni.filter(x=>!(x.city===city&&x.prov===prov));after();},
 openVxc:(a)=>{if(modeOn('autarky'))return;openVxcModal(a);},
 buyVxc:({a,b,prov,t})=>{if(modeOn('autarky'))return;t=+t;if(!CITY[a]||!CITY[b]||noTalk(a,b))return;const g=VXC[t].g,pa=nniPort(a,prov);if(!pa||nniUsed(a,prov)+g>nniCap(pa)+1e-9){toast(tr('links.not_enough_room_on_your_fabric'),'bad');sfx('err');return;}
   if(S.pops[b]){const pb=nniPort(b,prov);if(!pb||nniUsed(b,prov)+g>nniCap(pb)+1e-9){toast(tr('links.not_enough_room_on_your_fab',{fab:esc(FAB[prov].name),city:CITY[b].name}),'bad');sfx('err');return;}}
   const km=linkKm(a,b),sub=isSub(a,b),mo=vxcMo(km,sub,t);if(!spend(mo))return;S.links.push({id:uid(),a,b,kind:'vxc',prov,vt:t,km,sub,mo,cut:0,day:S.day,...termOf('vxc')});closeModal();
   toast(tr('links.circuit_up_in_59_seconds_vxc',{vxc:VXC[t].n,fab:esc(FAB[prov].name),a:CITY[a].name,b:CITY[b].name})+(S.pops[b]||modeOn('outcast')?'':' '+tr('links.now_grab_an_ix_port_there')),'good');if(!S.pops[b])selectCity(b);after();},
 upVxc:({id,t})=>{t=+t;const l=S.links.find(x=>x.id===id);if(!l||l.kind!=='vxc'||!VXC[t]||t<=l.vt)return;const extra=VXC[t].g-VXC[l.vt].g;for(const c of [l.a,l.b]){const pt=nniPort(c,l.prov);if(pt&&nniUsed(c,l.prov)+extra>nniCap(pt)+1e-9){toast(tr('links.fabric_port_in_city_is_full',{city:CITY[c].name}),'bad');sfx('err');return;}}const mo=vxcMo(l.km,l.sub,t);if(!spend(mo))return;l.vt=t;l.mo=mo;after();},
 cancelVxc:({id})=>{if(UI.confirm!==id){UI.confirm=id;renderPanel();return;}if(!etfPay(etfL(S.links.find(l=>l.id===id))))return;S.links=S.links.filter(l=>l.id!==id);prunePairMet();const rem=remoteCities();for(const c in S.ixp){if(!S.pops[ixCity(c)]&&!rem.includes(ixCity(c))){delete S.ixp[c];delete S.rs[c];for(const k in S.peers)if(k.endsWith('@'+c))delete S.peers[k];}}UI.sel=null;UI.confirm=null;after();},
 setPref:({kind,id,v})=>{if(!own(PREF,v))return;if(kind!=='t'&&kind!=='p'&&!(isIx(id)&&S.ixp[id]!==undefined))return;if(kind==='t'){const t=S.transit.find(x=>x.id===id);if(t){t.pref=v;delete t.tp;}}else if(kind==='p'){const x=S.pni.find(y=>y.id===id);if(x)x.pref=v;}else{S.ixPref=S.ixPref||{};S.ixPref[id]=v;}sfx('click');after();},
 setMetric:({id,v})=>{if(v!=='custom'&&!own(MET,v))return;const l=S.links.find(x=>x.id===id);if(!l)return;const m=linkMet(l);
   // Switching to custom starts from the current preset's factor, so nothing moves until the player edits it.
   if(v!=='custom')putMet(l,v);else if(typeof m!=='object')putMet(l,{k:'f',v:MET[m].f});metBlur();sfx('click');after();},
 metricMode:({id,k})=>{if(k!=='f'&&k!=='w')return;const l=S.links.find(x=>x.id===id);if(!l)return;const c=linkMet(l);if(typeof c!=='object'||c.k===k)return;
   // The same metric written the other way, so that the pair costs what it did. Next to links on the same multiplier an
   // exact cost starts from the shortest one's, and back it is their multiplier again.
   const F=new Map();for(const x of pairHops(l.a,l.b)){const f=metF(linkMet(x));if(x!==l&&!!x.standby===!!l.standby&&capOf(x)>0&&f!==null)F.set(f,Math.min(F.get(f)??Infinity,linkW(x)));}
   const t=[...F].find(x=>Math.round(x[1])===c.v),v=k==='w'?Math.min(linkW(l),F.get(c.v)??Infinity):t?t[0]:c.v/(l.km+60);
   putMet(l,{k,v:clampM(k,v)});metBlur();sfx('click');after();},
 metricSet:({id})=>{const l=S.links.find(x=>x.id===id),t=$('metIn');if(!l||!t)return;const c=linkMet(l);if(typeof c!=='object')return;const v=parseFloat(String(t.value).replace(',','.'));if(!Number.isFinite(v)){sfx('err');return;}
   t.blur();putMet(l,{k:c.k,v:clampM(c.k,v)});sfx('click');after();},
 metricAll:({id})=>{const l=S.links.find(x=>x.id===id);if(!l)return;const m=linkMet(l);for(const x of pairLinks(l.a,l.b))delete x.met;putPairMet(edgeKey(l),m);metBlur();sfx('click');after();},
 setCarry:({id,on})=>{const t=S.transit.find(x=>x.id===id);if(!t)return;if(on)t.carry=true;else delete t.carry;sfx('click');after();},
 setStandby:({id,on})=>{const l=S.links.find(x=>x.id===id);if(!l)return;if(on)l.standby=true;else delete l.standby;sfx('click');after();},
 goEgress:({city,k})=>{ACT.focusCity({city});UI.tab=k==='t'?'up':k==='l2'?'cust':k==='nni'?'links':'peer';renderPanel();},
});
