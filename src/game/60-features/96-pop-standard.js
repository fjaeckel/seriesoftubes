/* ---------- The standard POP (#240) ----------
   Big networks run one design everywhere. A new POP gets the standard routers at once, while the box is still idle
   (no maintenance window): the model if it is unlocked and affordable, then the extra routers as cash allows. */
// What the standard adds to a fresh POP, priced the way popStdApply pays for it, so it can be on the button (#261).
function popStdQuote(){const d=S.popStd;if(!d||pzOn())return null;const g=techOk('rg',d.g,RG[d.g].lvl)&&(rgNew(d.g)||shelfN(d.g))?d.g:0;
  // Spares of the model on the shelf go in first, for the install only (popStdApply).
  let sh=shelfN(g),cost=0;if(g){cost=sh>0?0:Math.max(0,Math.round(RG[g].cost*hwMul('rt')*techMul(RG[g].lvl))-tradeIn(0,1));if(sh>0)sh--;}
  for(let n=1;n<d.rt;n++){cost+=routerCost(g,n,sh>0?'shelf':0);if(sh>0)sh--;}
  const mo=(d.rt-1)*ROUTER_MO+cageMo(d.rt)+d.rt*RG[g].mo-RG[0].mo;return cost||mo?{cost,mo,g,rt:d.rt}:null;}
// A new POP's setup with the standard's routers, for every way a POP gets built (links, cables, seats).
function newPopCost(c){const q=popStdQuote();return popCost(c)+(q?q.cost:0);}
function popStdApply(city){const d=S.popStd,p=S.pops[city];if(!d||!p||pzOn())return;let miss=false;const c0=S.cash;
  // A model no longer sold new comes only from the shelf: a new POP gets no second-hand routers (#404).
  if(d.g!==(p.rgen||0)){if(techOk('rg',d.g,RG[d.g].lvl)&&(rgNew(d.g)||shelfN(d.g))&&S.cash>=swapCost(city,d.g)){spend(swapCost(city,d.g));const t=shelfTake(d.g,1);p.rday=t?t.d:S.day;p.ru=t?t.u:0;p.rgen=d.g;}else miss=true;}
  // The rest from the shelf, else new; a model no longer sold new stops there (no second-hand routers in a new POP).
  while((p.routers||1)<d.rt){const g=p.rgen||0,rt=p.routers||1,src=addSrc(g);if(src==='used'){miss=true;break;}const k=routerCost(g,rt,src);if(S.cash<k){miss=true;break;}spend(k);
    const t=src==='shelf'?shelfTake(g,1):null;rMix(p,rt,1,t?t.d:S.day);p.ru=(p.ru||0)+(t?t.u:0);p.routers=rt+1;}
  toast(miss?tr('pop_std.not_all_of_the_standard',{city:CITY[city].name}):tr('pop_std.city_gets_the_standard_cost',{city:CITY[city].name,n:p.routers||1,model:esc(RG[p.rgen||0].n),cost:fmt$(c0-S.cash)}),miss?'bad':'good');}
// The line in a POP's router section: the standard, and a button to make this POP's routers the standard.
function popStdHtml(c){const p=S.pops[c];if(!p||pzOn())return '';const d=S.popStd,same=d&&d.g===(p.rgen||0)&&d.rt===(p.routers||1);
  return `<div class="kv"><span>${tr('pop_std.standard_for_new_pops')}</span><b>${d?`${d.rt} × ${esc(RG[d.g].n)}`:tr('pop_std.none')}</b></div><div class="btns">${same?'':btn(tr('pop_std.make_this_the_standard'),'popStdSet',{city:c},'ghost sm')}${d?btn(tr('pop_std.clear'),'popStdClear',{},'ghost sm'):''}</div>`;}
