Object.assign(ACT,{
 // The chaos monkey's report and drills (85-incidents/41-chaos-report.js).
 mkReport:()=>mkReportModal(),
 mkGo:({city})=>{if(!S||!S.pops[city])return;closeModal();ACT.focusCity({city});},
 mkDrillAsk:({city})=>{if(S&&isCity(city))mkDrillModal(city);},
 mkDrill:({city,cost})=>{if(!isCity(city)||!mkDrillOn()||!S.pops[city]||mkDrillWhy(city))return;
   const q=mkDrillKinds(city),c=mkDrillCost();if(!q.length)return;
   // The price follows revenue and can move while the window is open: show the new one before spending more.
   if(c!==+cost){mkDrillModal(city);return;}
   if(!spend(c))return;S.monkey.dr={c:city,q,n:q.length,log:[]};S.monkey.c=city;closeModal();if(typeof mkStart==='function')mkStart(city);
   toast(tr('chaos_monkey.drill_booked',{city:esc(CITY[city].name),n:q.length}),'good');track('monkey_drill');after();},
});
