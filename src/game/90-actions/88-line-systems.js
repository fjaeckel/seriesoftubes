// A line system per fiber pair (Real optics, 60-features/39-line-systems.js): light a pair on one, or move a lit pair.
function pairAdd(l,n,y){const why=pairSysWhy(l,n,y);if(why){toast(why,'bad');sfx('err');return;}
  if(!dfFull(l)){toast(tr('fiber_and_hardware.fill_this_pair_first_ghz',{free:ghzFree(l).toLocaleString()}),'bad');sfx('err');return;}
  if(!spend(pairCost(l,y)))return;sysPOf(l).push(y);l.pairs=n+1;LPV++;UI.pairSys=null;
  toast(tr('fiber_and_hardware.fiber_pair_n_is_lit_ghz',{n:n+1,a:CITY[l.a].name,b:CITY[l.b].name,g:DF_SYS[y].ghz.toLocaleString()}),'good');sfx('build');after();}
Object.assign(ACT,{
 // The menu of line systems under one pair of a fiber (p: the pairs lit, for the next pair); again to fold it.
 pairSysOpen:({id,p})=>{const o=UI.pairSys;UI.pairSys=o&&o.id===id&&o.p===p?null:{id,p};renderPanel();},
 pairSys:({id,p,y})=>{const l=S.links.find(x=>x.id===id);if(!l||l.kind!=='df'||!optRw()||!Number.isInteger(p)||p<0||p>=pN(l)||l.ready>S.day&&p)return;
  const why=pairSysWhy(l,p,y);if(why){toast(why,'bad');sfx('err');return;}if(!spend(pairSysCost(l,p,y)))return;
  const r=pairSysSet(l,p,y),v={n:p+1,sys:DF_SYS[y].n,a:CITY[l.a].name,b:CITY[l.b].name};UI.pairSys=null;
  toast(r==='book'?tr('line_systems.booked_for_date',{...v,date:dateStr(l.mnt.day)}):r==='night'?tr('line_systems.dark_until_tomorrow',v):r==='grow'?tr('line_systems.grew_in_place',v):tr('line_systems.moved_without_a_hit',v),r==='night'?'bad':'good');sfx('build');after();},
});
