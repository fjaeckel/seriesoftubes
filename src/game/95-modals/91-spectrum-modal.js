// Renting spectrum in the fiber window (Real optics, 60-features/37-spectrum-rent.js): a third way to the glass, beside
// leasing a pair and digging your own, offered only where dark fiber itself is for sale.
const rsSegBtn=(a,b,src)=>rsWhy(a,b)?'':btn(tr('spectrum.rent_spectrum_price',{price:fmt$(rsBlockMo(a,b,1))}),'dfSrc',{v:'spec'},src==='spec'?'pink':'ghost');
function rsModalBody(a,b,pop){const n=SPX_BLOCKS.includes(UI.rsN)?UI.rsN:4,t=SPX_TERMS.includes(UI.rsT)?UI.rsT:1,h=rsHost(a,b),H=SPX_HOSTS[h],k=rsKm(a,b),mo=rsBlockMo(a,b,t)*n;
  const L=rsL(a,b,n),no=rsNoWhy(a,b,n),lv=!no&&optLv(L,Math.min(H.w,rsGhz(L))),fits=Object.keys(OPT).filter(o=>optOk(o)&&OPT[o].lvl<=glassLvl()).map(o=>{const m=optMode(o,L),f=rsFit(L,o);
    return m&&f?`<div class="kv"><span>${esc(OPT[o].n)}${alien(o,L)?' 👽':''}</span><b>${f} × ${fmtCap(m.g)}</b></div>`:'';}).join('');
  return `<p class="lead" style="margin-top:8px">${tr('spectrum.modal_lead',{host:esc(WAVECO[h]),v:DF_SYS[L.sys].n,w:H.w})}</p>
  <h4 class="sub4">${tr('spectrum.blocks_of_75')}</h4><div class="seg">${SPX_BLOCKS.map(x=>btn(`${x} <small>${x*WW_GHZ} GHz</small>`,'rsPick',{n:x},x===n?'pink':'ghost')).join('')}</div>
  <h4 class="sub4">${tr('spectrum.term')}</h4><div class="seg">${SPX_TERMS.map(y=>btn(`${trn('spectrum.n_years',y)} <small>${tr('spectrum.price_block',{price:fmt$(rsBlockMo(a,b,y))})}</small>`,'rsPick',{t:y},y===t?'pink':'ghost')).join('')}</div>
  <h4 class="sub4">${tr('spectrum.what_fits')}</h4>${no?`<p class="why">${esc(no)}</p>`:fits||`<p class="why">${tr('spectrum.fits_from_level',{n:lv})}</p>`}
  <p class="note">${tr('spectrum.tenant_note')}${optxOn()?' '+tr('spectrum.team_note'):''}</p>
  <div class="kv" style="margin-top:10px"><span>${tr('common.due_now')}</span><b>${fmt$(pop)}</b></div><div class="kv"><span>${tr('common.monthly')}</span><b>${tr('common.price_mo',{price:fmt$(mo)})}</b></div>
  <div class="btns" style="margin-top:10px">${btn(`${tr('spectrum.rent_it')} <small>${tr('common.price_mo',{price:fmt$(mo)})}</small>`,'orderSpec',{a,b,blocks:n,term:t},'pink big',S.cash<pop||!!no)}</div>`;}
