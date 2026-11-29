// CapAIcity (96-capaicity.js): hire a model, switch models, unplug, open, and ship one forecast row's fix or look at it.
Object.assign(ACT,{
 caiOpen:()=>{if(S)caiModal();},
 caiHire:({m}={})=>{if(!S||caiOn()||!own(CAI_M,m)||!caiCanHire())return;if(!spend(caiPrice(m)))return;S.cai={m,hired:S.day};
   toast(esc(tr('cai.hired',{model:tr(CAI_M[m].n)})),'good',[{l:tr('cai.title'),act:'caiOpen',args:{}}]);after();caiModal();},
 // A switch bills the new model from the next month (as the optical team's size): no refund, no second first month.
 caiModel:({m})=>{if(!caiOn()||!own(CAI_M,m)||m===S.cai.m)return;S.cai.m=m;toast(esc(tr('cai.switched',{model:tr(CAI_M[m].n)})),'good');after();caiModal();},
 caiFire:()=>{if(!caiOn())return;if(UI.confirm!=='caiFire'){UI.confirm='caiFire';caiModal();return;}UI.confirm=null;S.cai={m:null,hired:-1};toast(tr('cai.fired'),'');after();caiModal();},
 // A row is named by kind and id, not by place in the list, so a list that moved since it was drawn ships nothing wrong.
 caiShip:({k,id})=>{const M=caiM();if(!M||!M.ship)return;const x=caiForecast().rows.find(r=>r.k===k&&r.id===id),f=x&&caiFix(x);if(!f)return;
   const c0=S.cash;ACT[f.act](f.args);if($('modal').className==='cai')caiModal(S.cash<c0?tr('cai.shipped',{w:f.w,what:x.lab}):'');},
 caiGo:({k,id})=>{if(!caiOn())return;const x=caiThings().find(r=>r.k===k&&r.id===id);if(!x)return;closeModal();
   if(k==='l')ACT.selLink({id});else{ACT.focusCity({city:x.city});UI.tab=k==='r'?'links':'peer';renderPanel();}},
});
