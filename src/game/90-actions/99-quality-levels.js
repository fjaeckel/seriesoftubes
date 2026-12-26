Object.assign(ACT,{
 // The tests of levels 14 to 16 (60-features/99-quality-levels.js).
 qlOpen:({k}={})=>{if(k==='metro'?qlCanTest():qlKind())qlModal(k==='metro'?k:undefined);},
 // One metro's paper test, right now: what a player who just fixed something wants to know.
 qlTest:({city})=>{if(!isCity(city)||!qlCanTest()||!popUp(city))return;after();qlPut(city,qlMetroTrial(qlAsk(city)));renderAll();qlModal('metro');save();},
 // Levels 17 to 32 (60-features/99-quality-trials.js): one cut's paper test now, and the last year.
 qxTest:({key})=>{if(typeof key!=='string'||!qxOn()||!qxKeys(qlKind()).includes(key))return;const {c}=qxSplit(key);if(c&&!popUp(c))return;after();qxPut(key,qlMetroTrial(qlAsk(key)));renderAll();qxModal(qlKind());save();},
 qxYear:()=>{if(!qxYearCan()||!qlBig())return;S.qx.y={s:S.day,b:0,q:0,k:0};closeModal();toast(tr('quality.year_started',{max:qxBad()}),'good');track('quality_last_year');after();},
 qlYear:()=>{if(!qlYearCan()||!qlBig())return;S.ql.y={s:S.day,b:0,q:0};closeModal();toast(tr('quality.year_started',{max:qlBad()}),'good');track('quality_year');after();},
});
