// Pie staff (60-features/99-pie-staff.js): hiring, swapping and letting go. Their orders use the intern's controls (88-ops.js).
Object.assign(ACT,{
 pstOpen:()=>{if(S&&!pzOn())pstModal();},
 // The first month is paid up front, as the intern's. The launch order keeps the settings and budget it had.
 pstHire:({who})=>{if(!S||pstOn()||!own(PST,who)||!pstCanHire())return;if(!spend(PST_MO))return;const T=S.pst||(S.pst=pstNew());T.who=who;T.hired=S.day;
   toast(esc(tr('pst.hired',{name:pstName(true)})),'good',[{l:tr('pst.title'),act:'pstOpen',args:{}}]);after();pstModal();},
 pstSwap:({who})=>{if(!pstOn()||!own(PST,who)||who===S.pst.who)return;S.pst.who=who;S.pst.hired=S.day;toast(esc(tr('pst.hired',{name:pstName(true)})),'good');after();pstModal();},
 // Launches already booked still fly; the intern takes the launch order back, and landing rights are yours again.
 pstFire:()=>{if(!pstOn())return;if(UI.confirm!=='pstFire'){UI.confirm='pstFire';pstModal();return;}UI.confirm=null;const nm=pstName();S.pst.who=null;
   toast(esc(tr('pst.fired',{name:nm})),'');after();pstModal();},
});
