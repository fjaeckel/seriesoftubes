/* ---------- Scrub Shift: the War Room's actions (85-incidents/15-17-scrub-shift*.js) ----------
   A fight is picked by id, or the one the War Room shows (UI.wrTab). The console's lines live in UI.wrCon, never in S. */
const wrCur=id=>(id!==undefined&&id!==null&&wrFight(id))||wrFight(UI.wrTab)||wrFight();
const wrBool=v=>v===true||v===1||v==='1'||v==='on'||v==='true';
function wrConPush(lines){const L=UI.wrCon||(UI.wrCon=[]);L.push(...lines);if(L.length>80)L.splice(0,L.length-80);}
Object.assign(ACT,{
 wrOpen:({id}={})=>{if(!wrOn())return;UI.wrOpen=true;const f=wrFight(id);if(f)UI.wrTab=f.id;sfx('click');renderAll();},
 // Without handover the War Room only closes (the clock still holds); with it the night shift plays out the rest.
 wrClose:({id,handover}={})=>{if(!wrOn())return;if(wrBool(handover)){const L=id!==undefined&&id!==null?[wrFight(id)].filter(Boolean):(S.wr?S.wr.f.slice():[]);for(const f of L)wrResolve(f,true);if(!wrActive())UI.wrOpen=false;after();return;}
   UI.wrOpen=false;renderAll();},
 wrPause:()=>{if(!S.wr)return;S.wr.pz=!S.wr.pz;sfx('click');after();},
 wrSpeed:({v}={})=>{if(!S.wr||![1,2,4].includes(+v))return;S.wr.spd=+v;sfx('click');after();},
 wrAddRule:({id,where,act,val,conds}={})=>{const f=wrCur(id),r=wrRuleAdd(f,{where,act,val,conds});
   if(r.err){wrConPush([{k:'err',t:r.err}]);sfx('err');}else{wrConPush([{k:'out',t:tr('wr.con_added',{id:r.id,s:r.s})}]);sfx('click');}after();return r;},
 wrDelRule:({id}={})=>{if(!wrRuleDel(id))return;sfx('click');after();},
 wrRtbh:({id,on}={})=>{const f=wrCur(id);if(!f||!wrSet(f,'rtbh',wrBool(on)))return;sfx(wrBool(on)?'alert':'click');after();},
 wrDivert:({id,on}={})=>{const f=wrCur(id);if(!f||!wrSet(f,'divert',wrBool(on))){if(f)wrConPush([{k:'err',t:tr('wr.con_no_scrub')}]);renderAll();return;}sfx('click');after();},
 wrKnob:({id,k,on}={})=>{const f=wrCur(id);if(!f||!wrSet(f,k,wrBool(on))){if(f)wrConPush([{k:'err',t:tr('wr.con_knob_no',{k:esc(String(k||''))})}]);renderAll();return;}sfx('click');after();},
 wrCmd:({id,line}={})=>{if(!wrOn())return;const out=wrCmd(wrCur(id),line);wrConPush(out);after();return out;},
});
