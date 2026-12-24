// A PNI over one building's bundle needs two: true, with a toast, when x is that big.
function pniTwoSites(x){const n=Math.max(x.n||1,(x.up&&x.up.n)||1);if(n<=PNI_LAG_MAX)return false;toast(tr('sites_peering_caches.pni_needs_two_sites',{net:esc(NET[x.net].name),n,max:PNI_LAG_MAX}),'bad');sfx('err');return true;}
// Where a port or a cache box (k 'c') is, null when it is gone; and putting it somewhere.
const siteAt=(k,id)=>{if(k==='ix')return S.ixp[id]===undefined?null:(S.ixSite||{})[id]||'a';const o=k==='c'?S.caches.find(x=>x.id===id):siteConn(k,id);return o?o.site||'a':null;};
const sitePut=(k,id,s)=>{if(k==='ix')(S.ixSite=S.ixSite||{})[id]=s;else (k==='c'?S.caches.find(x=>x.id===id):siteConn(k,id)).site=s;};
Object.assign(ACT,{
 addSite:({city})=>{const p=S.pops[city];if(!p)return;const n=siteN(p);if(n>=SITE_MAX||n>1&&pzOn())return;if(!spend(SITE_COST[n]))return;
   if(n>1){p.sites=n+1;
     // The third building closes the ring: a cut in it is no outage any more, and nothing to pay a splicer for.
     if(p.ringcut){p.ringcut=0;S.inc=S.inc.filter(i=>!(i.type==='ring'&&i.ref===city));}
     toast(tr('sites_peering_caches.next_site_live',{city:CITY[city].name,site:esc(siteName(city,'abcd'[n])),n:RMAX}),'good');sfx('build');after();return;}p.site2=true;p.site2Day=S.day;toast(tr('sites_peering_caches.second_site_live_in_city_b',{city:CITY[city].name,b:esc(siteName(city,'b')),a:esc(siteName(city,'a'))}),'good');sfx('build');after();},
 rmSite:({city})=>{const p=S.pops[city];if(!p||!p.site2)return;const n=siteN(p);if((p.routers||1)>RMAX*(n-1)){toast(tr('sites_peering_caches.routers_in_site_x',{site:'ABCD'[n-1],n:RMAX*(n-1)}),'bad');sfx('err');return;}
   // Closing a dark building would bring its share of the routers back mid-outage.
   if(n>2&&siteDown(city,'abcd'[n-1])){toast(tr('sites_peering_caches.site_x_is_dark',{site:'ABCD'[n-1]}),'bad');sfx('err');return;}
   if(n===2&&S.pni.some(x=>x.city===city&&pniTwoSites(x)))return;
   if(UI.confirm!=='site'+city){UI.confirm='site'+city;renderPanel();return;}UI.confirm=null;if(n>2){p.sites=n-1;if(n===3)delete p.sites;
     // What was plugged in there moves to the buildings left, a bundle too big for one to two of them.
     const w=(v,big)=>{const s=siteIn((v||'a').replace('abcd'[n-1],''),p);return big?siteTwo(s,p):s;};
     for(const t of S.transit)if(t.city===city)t.site=w(t.site);
     for(const x of S.pni)if(x.city===city){x.site=w(x.site,Math.max(x.n||1,(x.up&&x.up.n)||1)>PNI_LAG_MAX);if(x.up&&x.up.site){x.up.site=w(x.up.site);if(x.up.site.length<2)delete x.up.site;}}
     for(const x of S.caches)if(x.city===city)x.site=w(x.site);
     if(S.ixSite)for(const x of ixIdsIn(city))if(S.ixSite[x])S.ixSite[x]=w(S.ixSite[x]);
     after();return;}p.site2=0;p.sdown=null;p.ringcut=0;for(const t of S.transit)if(t.city===city)t.site='a';for(const x of S.pni)if(x.city===city)x.site='a';for(const x of S.caches)if(x.city===city)x.site='a';if(S.ixSite)for(const x of ixIdsIn(city))delete S.ixSite[x];after();},
 // s: the buildings it sits in, their letters in order. A LAG needs a member for each; asked for two, a single port buys its second.
 siteSet:({k,id,s})=>{const o=siteConn(k,id);if(k!=='ix'&&!o||k==='ix'&&(!isIx(id)||S.ixp[id]===undefined||!S.pops[ixCity(id)]))return;
   if(typeof s!=='string'||s!==siteIn(s,S.pops[k==='ix'?ixCity(id):o.city]))return;
   if(k==='ix'&&S.myIx[id]){S.ixSite=S.ixSite||{};S.ixSite[id]=s;after();return;}
   const L=s.length,n=()=>k==='ix'?((S.ixn||{})[id]||1):(o.n||1);
   if(k==='p'&&L<2&&pniTwoSites(o))return;
   if(L>n()&&!(k==='p'&&o.up&&o.up.n>=L)&&(L>2||n()>1)){toast(tr('site_plan.needs_members',{n:L,have:n()}),'bad');sfx('err');return;}
   if(k==='p'&&o.up)delete o.up.site;
   if(L>n()){const before=n();if(!(k==='p'&&o.up)){if(k==='t')ACT.lagT({id,d:1});else if(k==='p')ACT.lagP({id,d:1});else ACT.lagIx({city:id,d:1});}
     // A PNI's second member is an augment that lands months later (#219): it remembers to split the LAG when it does.
     if(k==='p'&&o.up&&o.up.n>=L&&n()<L){o.up.site=s;after();return;}
     if(n()<L||n()===before)return;toast(tr('sites_peering_caches.second_lag_member_added_one_member'),'good');}
   if(k==='ix'){S.ixSite=S.ixSite||{};S.ixSite[id]=s;}else o.site=s;after();},
 // Everything at the POP evened out over its buildings, for free (97-site-spread.js).
 siteSpread:({city})=>{const L=siteSpreadPlan(city);if(!L.length)return;
   UI.spread={S,city,L:L.map(x=>({...x,was:siteAt(x.k,x.id)}))};for(const x of L)sitePut(x.k,x.id,x.s);sfx('build');after();
   toast(tr('site_plan.spread_done',{city:esc(CITY[city].name),n:siteN(S.pops[city])}),'good',[{l:'↶ '+tr('puzzles.undo'),act:'siteSpreadUndo',args:{}}]);},
 // Back to how it was, but only what is still where the spread put it and still fits: the rest was changed since.
 siteSpreadUndo:()=>{const u=UI.spread;UI.spread=null;if(!u||u.S!==S||!S.pops[u.city])return;const p=S.pops[u.city];
   for(const x of u.L){const at=siteAt(x.k,x.id);if(at!==x.s||x.was!==siteIn(x.was,p)||x.k==='p'&&x.was.length<2&&pniTwoSites(siteConn('p',x.id)))continue;sitePut(x.k,x.id,x.was);}sfx('click');after();},
 peer:({city,net})=>{if(!isIx(city)||!isNet(net)||S.ixp[city]===undefined||!ixMembers(city).includes(net))return;const r=peerOk(net,'ix',city);if(!r.ok){toast(tr('sites_peering_caches.net_declined_why',{net:esc(NET[net].name),why:esc(r.why)}),'bad');sfx('err');return;}S.peers[net+'@'+city]=true;
   toast(`<b>${tr('sites_peering_caches.net_accepted',{net:esc(NET[net].name)})}</b><br>${NET[net].pol==='selective'?tr('sites_peering_caches.they_checked_your_pearingdb_page_and'):tr('sites_peering_caches.bgp_session_established')}`,'good');sfx('build');after();},
 unpeer:({city,net})=>{delete S.peers[net+'@'+city];after();},
 peerAll:({city})=>{if(!isIx(city)||S.ixp[city]===undefined)return;const set=ixSessions(city);let n=0;for(const id of ixMembers(city))if(!set.has(id)&&peerOk(id,'ix',city).ok){S.peers[id+'@'+city]=true;n++;}if(!n)return;toast(trn('sites_peering_caches.n_new_session_at_ix_small',n,{ix:esc(ixName(city))}),'good',[],{a:'city',v:ixCity(city)});sfx('build');after();},
 tailTog:()=>{UI.tailOpen=!UI.tailOpen;renderLeft();},
 pni:({city,net,tier})=>{const q=pniQuote(city,net,tier);if(!q)return;if(q.why){toast(q.why,'bad');sfx('err');after();return;}if(!spend(q.cost))return;const lead=pniPlace(q);
   toast(lead?tr('sites_peering_caches.pni_with_net_ordered_eta_a',{net:esc(NET[net].name),eta:pniWhen(lead),dc:esc(siteName(city,'a'))}):tr('sites_peering_caches.pni_with_net_is_up_already',{net:esc(NET[net].name),dc:esc(siteName(city,'a'))}),'good');after();},
 pniAllOpen:({net})=>{pniAllModal(net);},
 pniAllSize:({v})=>{if(!UI.pniAll)return;pniAllModal(UI.pniAll.net,+v);$('modalCard').querySelector('[data-chg="pniAllSize"]')?.focus();},
 pniAll:({net,tier})=>{const b=pniBatch(net,tier);if(!b||!b.orders.length)return;if(!spend(b.cost))return;
   for(const q of b.orders)pniPlace(q);UI.pniAll=null;closeModal();
   toast(trn('pni_all.n_orders_with_net',b.orders.length,{net:esc(net===null?tr('common.all_networks'):NET[net].name),kept:b.kept,blocked:b.blocked.length}),'good');after();},
 pniChase:({id})=>{const p=S.pni.find(x=>x.id===id);if(!p||(pniOn(p)&&!p.up))return;const r=Math.random();
   if(r<0.15){if(p.up)p.up.ready=Math.max(S.day+1,p.up.ready-30);else p.ready=Math.max(S.day+1,p.ready-30);toast(tr('sites_peering_caches.your_account_manager_found_the_order'),'good');}
   else toast(pick([tr('sites_peering_caches.it_is_with_the_provisioning_team'),tr('sites_peering_caches.we_are_waiting_on_the_colo'),tr('sites_peering_caches.your_ticket_was_merged_into_another'),tr('sites_peering_caches.could_you_resend_the_loa_you'),tr('sites_peering_caches.your_account_manager_is_on_paternity')]));after();},
 peerPol:({p,bar,ok,ta})=>{if(!(txOn()?PPOL_TX:PPOL).includes(p))return;
   // Wholesale: the policy comes with a bar (and Only on my exchange), and a change that ends sessions waits for a yes
   // (ok) after its preview (txPolGo(), 49-paid-peering.js). ta: asked in Transit Authority, which the preview goes back to.
   if(txOn()){const b=bar===undefined?S.tx.bar:bar;if(!Number.isInteger(b)||b<0||b>=TX_BAR.length||(p===ppol()&&b===S.tx.bar))return;
     txPolGo({p,bar:b},ok,ta);return;}
   S.ppol=p;after();},
 // One tap and Undo (74-undo.js), like a transit port; two taps and the fee in its first month (37-supplier-terms.js).
 cancelPni:({id,ok})=>{const go=()=>{S.pni=S.pni.filter(p=>p.id!==id);UI.confirm=null;after();},p=S.pni.find(x=>x.id===id),fee=p?etfP(p):0;
   if(fee>0){if(!ok&&UI.confirm!==id){UI.confirm=id;renderPanel();return;}if(!etfPay(fee))return;return go();}
   if(ok||!p)return go();undoDo(go,['pni','inc'],tr('undo.pni_removed',{net:esc(NET[p.net]?NET[p.net].name:p.net),city:esc(CITY[p.city]?CITY[p.city].name:p.city)}));},
 cache:({city,net})=>{const n=NET[net];if(!n||!n.cache||!S.pops[city]||hyper())return;if((R.demTo[net]||0)<n.cache.min){toast(tr('sites_peering_caches.net_says_not_yet_send_them',{net:esc(n.name),min:n.cache.min}),'bad');sfx('err');return;}const hv=S.caches.filter(x=>x.city===city&&x.net===net),ss=[...sitesOf(S.pops[city])],hn=ss.map(s=>hv.filter(x=>(x.site||'a')===s).length),site=ss[hn.indexOf(Math.min(...hn))];const box={site,...cacheBox(city)};if(!portGate(city,cachePortsAdd(city,[box])))return;
   S.caches.push({id:uid(),city,net,...box});toast(tr('sites_peering_caches.cache_installed_in_city_net_shipped',{cache:esc(n.cache.name),city:CITY[city].name,net:esc(n.name),mo:fmt$(cacheMo(box))}),'good');sfx('build');after();},
 rmCache:({id})=>{S.caches=S.caches.filter(c=>c.id!==id);after();},
 // A CDN's undersized boxes at one POP made the size a new box would be (#373), as many as the free router ports take.
 cacheUp:({city,net})=>{if(!S.pops[city]||hyper())return;const xs=cachesAt(city).filter(x=>x.net===net&&cacheSmall(x));if(!xs.length)return;
   const fit=cacheUpFit(city,xs);if(!fit.length){portGate(city,cacheUpPorts(city,xs));return;}
   const mo=cacheUpMo(fit);cacheUpSet(fit);toast(tr('cache_up.t_done',{n:fit.length,city:CITY[city].name,net:esc(NET[net].name),g:fmtG(CACHE_BIG),mo:fmt$(mo)}),'good');sfx('build');after();},
 // Every undersized box on the network, after the list was shown (the first tap shows it, ok upgrades it).
 cacheUpAll:({quote,ok,city})=>{if(!S||hyper())return;const q=cacheUpAll();if(!q.n)return;
   if(!ok){UI.confirm='cacheUpAll';sfx('click');utilitiesModal(city);return;}UI.confirm=null;
   if(quote!==undefined&&q.key!==quote){utilitiesModal(city,tr('utilities.quote_changed'));return;}
   {const ids=new Set(q.list.flatMap(x=>x.ids));cacheUpSet(S.caches.filter(b=>ids.has(b.id)));}sfx('build');after();utilitiesModal(city,trn('cache_up.t_all',q.n,{mo:fmt$(q.mo)}));},
 cacheUpKeep:({city})=>{UI.confirm=null;sfx('click');utilitiesModal(city);},
 // Move one of a CDN's boxes to another building (#69), from the one with most of them, so a dark building only takes out part of the cache.
 cacheSite:({city,net,s})=>{const p=S.pops[city];if(!p||!p.site2||typeof s!=='string'||s.length!==1||!sitesOf(p).includes(s))return;const xs=cachesAt(city).filter(c=>c.net===net&&(c.site||'a')!==s),at=x=>xs.reduce((a,y)=>a+(y.site===x.site?1:0),0),x=xs.reduce((m,y)=>m&&at(m)>=at(y)?m:y,null);if(!x)return;const k=cacheMovePorts(city,[{id:x.id,site:s}]);if(k>0&&!portGate(city,k))return;x.site=s;sfx('click');after();},
});
