Object.assign(ACT,{
 // A circuit emulation shelf at a POP (80-simulation/61-gov.js): legacy circuits ride the packet core through it.
 govCem:({city})=>{const p=S.pops[city];if(!p||!govOn())return;if(!S.gov)S.gov=govBlank();if(S.gov.cem[city]!==undefined)return;if(!spend(GOV_CEM))return;
   S.gov.cem[city]=S.day;floater(CITY[city].x,CITY[city].y-30,tr('gov.cem_shelf'),'#FF8A3D');after();},
 // How a government network connects (85-incidents/72-route-bomb.js): A costs ports, C pays more and spreads its mistakes.
 govIc:({id,ic})=>{const b=S.biz.find(x=>x.id===id);if(!b||!S.gov||!govIcOn(b)||!['a','b','c'].includes(ic))return;const c=S.gov.c[b.id]||(S.gov.c[b.id]={}),was=c.ic||'b';if(was===ic||was==='a')return;
   if(ic==='a'&&!spend(GOV_ICA*b.sites.length))return;if(ic==='c')b.rate=Math.round(b.rate*(1+GOV_ICC));if(was==='c')b.rate=Math.round(b.rate/(1+GOV_ICC));c.ic=ic;toast(ic==='a'?tr('gov.ic_a_done',{name:esc(b.name)}):tr('gov.ic_c_done',{name:esc(b.name)}),'good');after();},
 // A defence against bad routes from customers, bought once.
 govDef:({k})=>{if(!own(GOV_DEF,k)||!coreOn())return;if(!S.gov)S.gov=govBlank();if(S.gov.def[k])return;if(!spend(GOV_DEF[k].cost))return;S.gov.def[k]=1;toast(tr('gov.def_done',{what:tr(GOV_DEF[k].n)}),'good');after();},
 // A country's copper switch-off: migrate its legacy circuits to Ethernet, or keep emulating them.
 govSun:({cc,a})=>{if(!S.gov||!['mig','keep'].includes(a))return;govSunSet(cc,a);after();},
});
