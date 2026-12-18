// Renting spectrum on a carrier's line system (Real optics, 60-features/37-spectrum-rent.js). The optics on it go in and
// out with addCh and rmCh, and it is handed back with rmLink, which charges the rest of the term.
Object.assign(ACT,{
 rsPick:({n,t})=>{if(SPX_BLOCKS.includes(n))UI.rsN=n;if(SPX_TERMS.includes(t))UI.rsT=t;if(UI.pending)openLinkModal(UI.pending.a,UI.pending.b);},
 orderSpec:({a,b,blocks,term})=>{if(!isCity(a)||!isCity(b)||a===b||!SPX_BLOCKS.includes(blocks)||!SPX_TERMS.includes(term))return;
   const why=rsWhy(a,b)||rsNoWhy(a,b,blocks);if(why){toast(esc(why),'bad');sfx('err');return;}if(!linkFromOk(a)||!linkToOk(b))return;
   const pop=S.pops[b]?0:popCost(b);if(pop&&!spend(pop))return;
   if(!S.pops[b]){S.pops[b]={day:S.day,bb:null,boost:0,down:0,routers:1,gen:false,rgen:0};popStdApply(b);}
   const h=rsHost(a,b),k=rsKm(a,b),id=uid(),ready=S.day+leadDays(SPX_DAYS);
   S.links.push({id,a,b,kind:'spec',host:h,sys:rsSys(h,k.km),blocks,term,ch:[],km:k.km,sub:!!k.sc,cable:k.sc?k.sc.cid:null,own:false,mo:rsBlockMo(a,b,term)*blocks,trench:rsTrench(a,b,h),cut:0,day:S.day,ready,end:ready+365*term});
   if(UI.pending)closeModal();UI.sel={type:'link',id};UI.dfSrc='lease';
   toast(tr('spectrum.ordered',{host:esc(WAVECO[h]),a:CITY[a].name,b:CITY[b].name,n:leadDays(SPX_DAYS)}),'goal');sfx('build');after();},
});
// Optics on rented spectrum: the host's rules instead of a line system of your own.
{const f=ACT.addCh;ACT.addCh=a=>{const l=a&&S.links.find(x=>x.id===a.id);if(!l||l.kind!=='spec')return f(a);const o=a.o,O=OPT[o];if(!O)return;
  const why=rsChWhy(l,o);if(why){toast(tr('fiber_and_hardware.can_t_add_optic_why',{optic:O.n,why:esc(why)}),'bad');sfx('err');return;}
  if(!portGate(l.a,chPorts(o,l.a,undefined,l))||!portGate(l.b,chPorts(o,l.b,undefined,l)))return;const sp=spareN(o)>0;if(!spend(chCost(l,o)))return;if(sp)S.spares[o]--;(l.ch=l.ch||[]).push(o);after();};}
{const f=ACT.rmCh;ACT.rmCh=a=>{const l=a&&S.links.find(x=>x.id===a.id);if(!l||l.kind!=='spec')return f(a);const i=(l.ch||[]).lastIndexOf(a.o);if(i<0)return;
  l.ch.splice(i,1);S.spares=S.spares||{};S.spares[a.o]=(S.spares[a.o]||0)+1;after();};}
// Handed back before its term ends: the rest of the term is due, on the confirming click.
{const f=ACT.rmLink;ACT.rmLink=a=>{const l=a&&S.links.find(x=>x.id===a.id);if(l&&l.kind==='spec'&&UI.confirm===l.id){const c=rsBreak(l);if(c>0&&!spend(c))return;}return f(a);};}
FREEZE_ACTS.push('orderSpec');
