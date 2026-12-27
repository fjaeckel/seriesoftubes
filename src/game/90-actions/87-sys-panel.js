// Your own cable systems: the system panel (95-modals/85-sys-panel.js) and the pair counts the planner and the windows
// that grow a system pick (83-sys-planner.js). View and draft state only; sysLight, sysPairs, sysBranch and buildSys act.
Object.assign(ACT,{
  /* seg: any segment of a stretch, to pick it (sysPicked()): the panel lists its routes only and shows the first, with their heading.
     Picked in the panel itself, a sheet pulled up stays up. UI.panelAt: when a tap last put something else under the finger (tapOk()). */
  sysOpen:({id,seg})=>{const s=sysGet(id);if(pzOn()||!s)return;const x=s.segs.length>1&&Number.isInteger(seg)?sysStretch(s,seg):null,was=UI.sel&&UI.sel.type==='sys'&&UI.sel.id===id;
    const P=$('panelBody'),top=()=>P.querySelector('.scroll').scrollTop,y=was?top():-1;
    UI.sel=x?{type:'sys',id,seg:x.segs[0],n:s.segs.length}:{type:'sys',id};UI.sysL=null;UI.confirm=null;if(isTablet()||isPhone())UI.leftOpen=false;if(!was)$('panel').classList.remove('full');renderPanel();renderLeft();
    if(x)for(const q of ['.syr .row','.syr h3']){const e=P.querySelector(q);if(e&&e.scrollIntoView)e.scrollIntoView({block:'nearest'});}
    if(top()!==y)UI.panelAt=performance.now();},
  // A stretch tapped in the panel: picked, or left when it was.
  sysPick:({id,seg})=>{const s=sysGet(id),at=s&&sysPicked(s);ACT.sysOpen(at&&at.segs.includes(seg)?{id}:{id,seg});},
  spN:({a,b,d})=>{const P=UI.sp,r=P&&P.routes.find(r=>r[0]===a&&r[1]===b||r[0]===b&&r[1]===a);if(!r||(d!==1&&d!==-1))return;r[2]=clamp(Math.max(1,r[2]|0)+d,1,OWNSYS_PAIRS);renderPanel();},
  slN:({d})=>{const o=UI.sl;if(!o||(d!==1&&d!==-1))return;o.n=clamp(o.n+d,1,OWNSYS_PAIRS);sysLightModal(o.id);},
  sbN:({d})=>{const o=UI.sb;if(!o||(d!==1&&d!==-1))return;o.n=clamp(Math.max(1,o.n|0)+d,1,OWNSYS_PAIRS);sysBranchModal();},
});
