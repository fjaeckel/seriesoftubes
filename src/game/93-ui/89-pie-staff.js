// The pie staff's sheet (60-features/99-pie-staff.js), a bottom sheet on phones like the intern's: who to hire, then the
// specialist, their log and the two orders they run. Its card sits under the optical team's in the NOC tab.
function pstCard(){if(!S||!pstOn()&&!pstCanHire())return '';const T=S.pst,P=pstOn()?PST[T.who]:null,last=P&&T.log[0];
  return `<div class="ops-card"><div class="nm">${P?`${P.i} ${esc(tr(P.n))}`:`🥧 ${tr('pst.title')}`}</div>
    <div class="meta">${P?esc(last?pstLine(last):tr('ops.l_quiet',{name:pstName()})):tr('pst.pitch_short')}</div>
    <div class="btns">${btn(P?tr('pst.title'):tr('pst.hire'),'pstOpen',{},P?'sm':'pink sm')}</div></div>`;}
// One specialist to pick: what they are like and what they are best at.
const pstPickHtml=(id,cur)=>{const P=PST[id];return `<div class="ops-o${id===cur?' on':''}"><div class="ops-h"><span class="ops-i" aria-hidden="true">${P.i}</span><div class="grow"><div class="nm">${esc(tr(P.n))}</div><div class="meta">${tr(P.d)}</div><div class="ops-good">${tr(P.g)}</div></div>
  ${id===cur?'':cur?btn(tr('pst.swap'),'pstSwap',{who:id},'sm'):btn(tr('ops.hire_mo',{price:fmt$(PST_MO)}),'pstHire',{who:id},'pink sm',S.cash<PST_MO)}</div></div>`;};
function pstModal(){if(!S)return;const T=S.pst||pstNew();let h=`<div style="display:flex;align-items:center"><div><div class="eyebrow">🥧 ${esc(pieOn()&&S.pie&&S.pie.co?pieCoName():tr('ops.ops'))}</div><h2 style="font-size:26px">${tr('pst.title')}</h2></div><button class="x" data-act="closeModal" aria-label="${tr('common.close')}">×</button></div>`;
  if(!pstOn()){h+=`<p class="tagline">${tr('pst.pitch')}</p>`;
    if(!rule('clock'))h+=`<p class="why">${tr('ops.no_clock')}</p>`;else if(!pstCanHire())h+=`<p class="why">${tr('pst.locked')}</p>`;else h+=Object.keys(PST).map(id=>pstPickHtml(id,null)).join('');
    openModal(h,'pst');return;}
  const P=PST[T.who];
  h+=`<div class="ops-o on"><div class="ops-h"><span class="ops-i" aria-hidden="true">${P.i}</span><div class="grow"><div class="nm">${esc(tr(P.n))}</div><div class="meta">${tr('ops.salary',{price:fmt$(PST_MO),d:dateStr(T.hired)})}</div><div class="ops-good">${tr(P.g)}</div></div>
    ${btn(UI.confirm==='pstFire'?tr('ops.really_fire'):tr('ops.fire'),'pstFire',{},'ghost sm')}</div>
    ${T.log.length?`<pre class="term ops-log">${T.log.slice(0,6).map(e=>esc(tr('ops.day_d',{d:e.d})+': '+pstLine(e))).join('\n')}</pre>`:''}
    <div class="ops-p">${opsSel(tr('ops.floor'),'opsFloor',{},OPS_FLOORS,S.ops.floor,v=>v?fmt$(v):tr('ops.no_cap'))}</div></div>`;
  h+=`<section><h3>${tr('pst.orders')}</h3><p class="meta">${tr('pst.orders_note',{name:pstName()})}</p>${OPS.filter(d=>d.pst&&opsShow(d)).map(opsOrderHtml).join('')}</section>`;
  h+=`<section><h3>${tr('pst.others')}</h3>${Object.keys(PST).filter(id=>id!==T.who).map(id=>pstPickHtml(id,T.who)).join('')}</section>`;
  openModal(h,'pst');}
