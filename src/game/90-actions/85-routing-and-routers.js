Object.assign(ACT,{
 // Backbone technology: buy the next level (one step at a time), or run any level already paid for.
 coreUp:()=>{if(!S.core||S.mode==='puzzle'||S.pz||S.ar||S.scn)return;const n=S.core.lv+1;if(n>4)return;
   if(lvl()<CORE_REQ[n]){toast(tr('core.needs_customer_level_n',{n:CORE_REQ[n]}),'bad');sfx('err');return;}if(!spend(CORE_COST[n]))return;
   S.core.lv=n;S.core.run=n;delete S.core.legacy;const out=coreOut().length;
   toast(tr('core.your_backbone_now_runs_lv',{lv:tr(CORE_LV[n])})+(out?' '+trn('core.n_pops_stay_outside',out):''),'good');sfx('build');after();},
 coreLab:()=>{if(!coreOn()||S.core.lab||S.core.lv<1)return;if(!spend(CORE_LAB))return;
   S.core.lab=true;toast(tr('core.interop_lab_open_vendors_now'),'good');sfx('coin');after();},
 routingOpen:()=>{if(S&&!pzOn())routingModal();},
 coreSet:({v})=>{if(!S.core)return;v=+v;if(!(v>=0&&v<=S.core.lv)||(v===S.core.run&&!S.core.legacy))return;S.core.run=v;delete S.core.legacy;sfx('click');after();},
 via:({v})=>{UI.via=v;if(UI.pending)openLinkModal(UI.pending.a,UI.pending.b);},
 setRoute:({id,m})=>{if(!own(RT,m))return;const b=S.biz.find(x=>x.id===id);if(b){b.route=m;delete b.pin;sfx('click');after();}},
 route:({r})=>{UI.route=r;if(UI.pending)openLinkModal(UI.pending.a,UI.pending.b);},
 addParallel:({id})=>{const l=S.links.find(x=>x.id===id);if(l)openLinkModal(l.a,l.b);},
 popStdSet:({city})=>{const p=S.pops[city];if(!p||pzOn())return;S.popStd={g:p.rgen||0,rt:Math.min(RMAX,p.routers||1)};toast(tr('pop_std.new_pops_now_start_with',{n:S.popStd.rt,model:esc(RG[S.popStd.g].n)}),'good');sfx('click');after();},
 popStdClear:()=>{S.popStd=null;sfx('click');after();},
 // u: a second-hand router. Without it a spare from the shelf goes in first, else a new one, else (no longer sold new) used.
 addRouter:({city,u})=>{const p=S.pops[city];if(!p||(p.routers||1)>=rMax(city))return;const g=p.rgen||0,rt=p.routers||1,src=addSrc(g,u&&RG[g].cost>0?'used':0);if(!spend(routerCost(g,rt,src)))return;
   const t=src==='shelf'?shelfTake(g,1):null;rMix(p,rt,1,t?t.d:src?S.day-USED_AGE:S.day);p.ru=(p.ru||0)+(t?t.u:src?1:0);p.routers=rt+1;floater(CITY[city].x,CITY[city].y-30,tr('common.router_added'),'#FF4F9A');after();},
 models:()=>{UI.models=!UI.models;renderPanel();},
 rmRouter:({city})=>{const p=S.pops[city];if(!p||(p.routers||1)<=1)return;{const m=pniLagMax(city,p.routers-1),big=S.pni.find(x=>x.city===city&&Math.max(x.n||1,(x.up&&x.up.n)||1)>m);if(big){toast(tr('routing_and_routers.a_pni_here_bundles_n_ports',{net:esc(NET[big.net].name),n:Math.max(big.n||1,(big.up&&big.up.n)||1),m}),'bad');sfx('err');return;}}if(portsUsed(city)>portsMax(city,undefined,p.routers-1)){toast(tr('routing_and_routers.unplug_something_first_used_ports',{used:fmtPorts(portsUsed(city)),max:portsMax(city,undefined,p.routers-1)}),'bad');sfx('err');return;}const u=(p.ru||0)>0?1:0,back=oneResale(p);p.routers--;if(u)p.ru--;if(S.rkeep&&!pzOn()){shelfPut(p.rgen||0,1,rBorn(p),u);toast(tr('router_life.to_shelf',{model:esc(RG[p.rgen||0].n)}),'good');}else{if(back>0){S.cash+=back;toast(tr('routing_and_routers.sold_a_model_on_ebuy_price',{model:esc(RG[p.rgen||0].n),price:fmt$(back)}),'good');}}after();},
 // Swaps every router here to model g (the next one up when g is missing): spares of g from the shelf first, the rest
 // bought new, or second-hand (u, or once g is no longer sold new). The old ones are sold, or shelved with S.rkeep.
 upRouter:({city,g,u})=>{const p=S.pops[city];if(!p)return;g=g===undefined?rgNext(p.rgen||0):+g;if(!RG[g]||g===(p.rgen||0))return;{const why=modelFits(city,g);if(why){toast(tr('routing_and_routers.the_model_won_t_fit_why',{model:esc(RG[g].n),why:esc(why)}),'bad');sfx('err');return;}}if(!techOk('rg',g,RG[g].lvl)){toast(tr('routing_and_routers.model_unlocks_at_customer_level_lv',{model:esc(RG[g].n),lv:RG[g].lvl}),'bad');sfx('err');return;}
   const rt=p.routers||1,old=p.rgen||0;if(p.rupDay===S.day){toast(tr('routing_and_routers.the_new_routers_in_city_are',{city:CITY[city].name}),'bad');sfx('err');return;}const keep=S.rkeep&&!pzOn(),back=keep?0:popResale(p),sh=Math.min(shelfN(g),rt),used=buyUsed(g,u?1:0),net=swapNet(city,g,u?1:0);if(!spend(Math.max(0,net)))return;if(net<0)S.cash-=net;
   if(keep)shelfPut(old,rt,rBorn(p),Math.min(p.ru||0,rt));const t=sh?shelfTake(g,sh):{d:0,u:0};p.rday=Math.round((t.d*sh+(rt-sh)*(used?S.day-USED_AGE:S.day))/rt);p.ru=t.u+(used?rt-sh:0);p.rgen=g;p.rupDay=S.day;
   if(keep)toast(trn('router_life.n_to_shelf',rt,{model:esc(RG[old].n)}),'good');if(back>0)toast(tr('routing_and_routers.sold_the_old_model_on_ebuy',{model:esc(RG[old].n),price:fmt$(back)}),'good');
   if(rt===1&&popIdle(city))toast(tr('routing_and_routers.new_router_in_city_swapped_before',{city:CITY[city].name}),'good');
   else if(rt===1){const sl=slowBoot(city),dd=sl?3:1;p.down=Math.max(p.down||0,S.day+dd);addInc({type:'maint',ref:city,until:S.day+dd,msg:sl?tr('routing_and_routers.swapping_the_only_router_in_city',{city:CITY[city].name,model:RG[g].n,how:pick(SLOW_BOOT),n:dd}):tr('routing_and_routers.swapping_the_only_router_in_city_d5b5',{city:CITY[city].name,model:RG[g].n}),cost:0});toast(`<b>${tr('routing_and_routers.maintenance_window_in_city',{city:CITY[city].name})}</b><br>${sl?tr('routing_and_routers.one_router_and_this_one_takes',{n:dd}):tr('routing_and_routers.one_router_means_downtime_during_the')}`,'bad');}
   else toast(tr('routing_and_routers.rolling_upgrade_in_city_n_model',{city:CITY[city].name,n:rt,model:esc(RG[g].n)}),'good');
   floater(CITY[city].x,CITY[city].y-30,RG[g].n+'!','#FF4F9A');after();},
 // Favourite router models (#404), and showing every model in the lists again.
 rgFav:({g})=>{g=+g;if(!RG[g]||pzOn())return;const f=S.rgFav||(S.rgFav=[]),i=f.indexOf(g);if(i<0)f.push(g);else f.splice(i,1);f.sort((a,b)=>a-b);sfx('click');after();},
 rgAll:()=>{UI.rgAll=!UI.rgAll;renderAll();},
 // The spares shelf (#404, #339): buy a chassis for it (new while it is sold new, or used), sell one, keep removed routers.
 spareBuy:({g,u})=>{g=+g;if(!RG[g]||pzOn()||!rgOpen(g)||!RG[g].cost||(!u&&!rgNew(g)))return;const used=buyUsed(g,u?1:0),c=rChassis(g,used);if(!spend(c))return;
   shelfPut(g,1,used?S.day-USED_AGE:S.day,used?1:0);toast(tr('router_life.spare_bought',{model:esc(RG[g].n),price:fmt$(c)}),'good');sfx('coin');after();},
 spareSell:({g})=>{g=+g;const t=RG[g]&&shelfTake(g,1,true);if(!t)return;const v=Math.round(RG[g].cost*(t.u?USED_RESALE:ROUTER_RESALE));S.cash+=v;toast(tr('routing_and_routers.sold_a_model_on_ebuy_price',{model:esc(RG[g].n),price:fmt$(v)}),'good');sfx('coin');after();},
 rKeep:({v})=>{if(pzOn())return;S.rkeep=!!v;sfx('click');after();},
});
