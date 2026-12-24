Object.assign(ACT,{
 // The tests of levels 14 to 16 (60-features/99-quality-levels.js).
 qlOpen:({k}={})=>{if(k==='metro'?qlCanTest():qlKind())qlModal(k==='metro'?k:undefined);},
 // One metro's paper test, right now: what a player who just fixed something wants to know.
 qlTest:({city})=>{if(!isCity(city)||!qlCanTest()||!popUp(city))return;after();qlPut(city,qlMetroTrial(qlAsk(city)));renderAll();qlModal('metro');save();},
 qlYear:()=>{if(!qlYearCan()||!qlBig())return;S.ql.y={s:S.day,b:0,q:0};closeModal();toast(tr('quality.year_started',{max:qlBad()}),'good');track('quality_year');after();},
});
