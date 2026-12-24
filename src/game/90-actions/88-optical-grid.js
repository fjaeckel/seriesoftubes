// The optical grid (Real optics, 60-features/39-optical-grid.js): ROADM cards, optical sites, express waves.
Object.assign(ACT,{
 rdmCard:({city})=>{if(!lpGridOn()||!isCity(city)||!rdmNode(city)||rdmDeg(city)>=RDM_DEG_MAX||!spend(RDM_CARD))return;const r=S.roadm[city]||(S.roadm[city]={});r.d=(r.d|0)+1;
   toast(tr('optical_grid.card_in',{city:CITY[city].name,n:rdmDeg(city)}),'good');after();},
 osBuild:({city})=>{if(!lpGridOn()||!isCity(city)||S.pops[city]||osOn(city)||!cityOn(city)||cnCity(city))return;if(!spend(osCost(city)))return;(S.roadm[city]=S.roadm[city]||{}).s=1;
   toast(tr('optical_grid.site_up',{city:CITY[city].name}),'good');after();},
 osRm:({city})=>{if(!osOn(city))return;if(S.links.some(l=>l.a===city||l.b===city)){toast(tr('optical_grid.site_has_fiber',{city:CITY[city].name}),'bad');sfx('err');return;}
   if(UI.confirm!=='os'+city){UI.confirm='os'+city;renderPanel();return;}UI.confirm=null;delete S.roadm[city].s;if(!S.pops[city])delete S.roadm[city];lpPrune();after();},
 lpPlan:({a})=>{if(!lpGridOn()||!S.pops[a])return;const os=lpOpts();UI.lp={a,b:null,o:os.includes((UI.lp||{}).o)?UI.lp.o:os.find(o=>OPT[o].sys==='roadm')||os[0]||null,av:[]};lpModal();},
 lpTo:({v})=>{if(!UI.lp)return;UI.lp.b=S.pops[v]&&v!==UI.lp.a?v:null;UI.lp.av=[];lpModal();},
 lpOpt:({v})=>{if(!UI.lp||!lpOpts().includes(v))return;UI.lp.o=v;lpModal();},
 lpAvoid:({c})=>{const P=UI.lp;if(!P||!isCity(c)||c===P.a||c===P.b)return;P.av=P.av.includes(c)?P.av.filter(x=>x!==c):P.av.concat(c);lpModal();},
 lpBuild:({a,b,o,i})=>{if(a&&b&&o)UI.lp={a,b,o,av:[]};const P=UI.lp;if(!P||!P.b||!P.o)return;const q=lpOffer(P.a,P.b,P.o,P.av)[i|0];if(!q)return;if(q.why){toast(esc(q.why),'bad');sfx('err');return;}
   const x=lpAdd(q,P.a,P.b);if(!x)return;closeModal();UI.lp=null;UI.sel={type:'lp',id:x.id};
   toast(tr('optical_grid.wave_up',{path:esc(q.cs.map(c=>CITY[c].name).join(' → ')),g:fmtCap(q.g)}),'good');after();},
 lpRm:({id})=>{const x=(S.lps||[]).find(x=>x.id===id);if(!x)return;if(x.sold){toast(tr('optical_grid.sold_keeps'),'bad');sfx('err');return;}
   if(UI.confirm!=='lp'+id){UI.confirm='lp'+id;renderPanel();return;}UI.confirm=null;S.lps=S.lps.filter(y=>y!==x);LPV++;soloMet(S);S.spares=S.spares||{};S.spares[x.o]=(S.spares[x.o]||0)+1+x.regen.length;
   UI.sel=null;toast(trn('links.n_optic_back_on_the_spares_shelf',1+x.regen.length),'good');after();},
 selLp:({id})=>{if(!lpOn()||!lpIx().by.get(id))return;UI.sel={type:'lp',id};UI.confirm=null;if(isTablet()||isPhone())UI.leftOpen=false;closeModal();renderPanel();renderLeft();},
 // Lambda Bazaar: a managed wave through a POP, sold whole on the cheapest optic that runs it.
 lpSell:({a,b,g})=>{if(!lpGridOn()||hyper()||!isCity(a)||!isCity(b)||!CM_W.some(p=>CM_G[p]===+g))return;g=+g;const q=lpSellQ(a,b,g);if(!q){toast(tr('optical_grid.no_path'),'bad');sfx('err');return;}
   const p=cmWP(g),r=cmRoute(a,b,[{kind:'lp',fs:q.fs,km:q.km,sub:q.fs.some(f=>f.sub)}]),rate=lpSellPrice(r,p),T=BIZ_T.mwave,id=uid();
   const list=T.names.filter(x=>!S.usedNames.includes(x)),name=list.length?pick(list):pick(T.names);
   const x=lpAdd(q,a,b,id);if(!x)return;useName(name);
   const B=clSign(offerCustomer({id,city:a,city2:b,slots:1,what:tr('optical_grid.wave_what',{g:fmtCap(g),a:CITY[a].name,b:CITY[b].name}),name,type:'mwave',bw:1,rate,reqs:[],exp:S.day+30}));B.g=g;B.lp=x.id;S.biz.push(B);CM_V++;
   S.stats.cmSold=(S.stats.cmSold||0)+1;toast(tr('broker.sold',{name:esc(name),what:esc(B.what),price:fmt$(rate)}),'good');after();bazRefresh();},
});
