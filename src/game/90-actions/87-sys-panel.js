// Your own cable systems: the system panel (95-modals/85-sys-panel.js) and the pair counts the planner and the windows
// that grow a system pick (83-sys-planner.js). View and draft state only; sysLight, sysPairs, sysBranch and buildSys act.
Object.assign(ACT,{
  sysOpen:({id})=>{if(pzOn()||!S.cabsys||!S.cabsys[id])return;UI.sel={type:'sys',id};UI.confirm=null;if(isTablet()||isPhone())UI.leftOpen=false;$('panel').classList.remove('full');renderPanel();renderLeft();},
  spN:({a,b,d})=>{const P=UI.sp,r=P&&P.routes.find(r=>r[0]===a&&r[1]===b||r[0]===b&&r[1]===a);if(!r||(d!==1&&d!==-1))return;r[2]=clamp(Math.max(1,r[2]|0)+d,1,SUB_PAIRS_MAX);sysPlanModal();},
  slN:({d})=>{const o=UI.sl;if(!o||(d!==1&&d!==-1))return;o.n=clamp(o.n+d,1,SUB_PAIRS_MAX);sysLightModal(o.id);},
  sbN:({d})=>{const o=UI.sb;if(!o||(d!==1&&d!==-1))return;o.n=clamp(Math.max(1,o.n|0)+d,1,SUB_PAIRS_MAX);sysBranchModal();},
});
