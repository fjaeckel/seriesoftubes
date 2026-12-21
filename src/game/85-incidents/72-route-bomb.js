/* ---------- Public sector: a government's own routers, and the update that crashes your core ----------
   A state or federal government network (61-gov.js) runs its own routers and hands its routes to yours. How (G.c[id].ic):
   - Option A, back-to-back VRFs: a port per agency at every site (GOV_ICA each), and nothing of theirs reaches your
     control plane;
   - Option B, labelled VPN routes between the borders: free, and their routes land in your routers;
   - Option C, multihop between route reflectors: it scales, so they pay GOV_ICC more, and their mistakes travel further.
   With B or C, now and then their routers send something bad, as real ones have: a malformed attribute that resets every
   session it reaches (2009's 252-hop AS path, 2023's attribute 28), a flood of routes past what a router can hold (Rogers
   2022, Optus 2023) or a flowspec rule no router can install (2013). Each has a defence bought once in the backbone panel:
   RFC 7606 error handling (the bad route is withdrawn, the session stays up), max-prefix limits (the flood stops at
   their session: that customer goes dark for a day) and flowspec validation. Without it, core POPs crash for a day,
   starting at their sites. Now and then (GOV_BOMB_SLIP) a new kind of bad gets past a defence and takes one POP. Only with chaos on, from day GOV_BOMB_START, and on a backbone running MPLS (coreOn()). */
const GOV_ICA=25000,GOV_ICC=0.1,GOV_BOMB_START=180,GOV_BOMB=1/900,GOV_BOMB_MOOD=20,GOV_BOMB_SLIP=1/4,
  GOV_DEF={e:{n:N_('gov.def_errors'),d:N_('gov.def_errors_d'),cost:120000},m:{n:N_('gov.def_maxpfx'),d:N_('gov.def_maxpfx_d'),cost:60000},f:{n:N_('gov.def_flowspec'),d:N_('gov.def_flowspec_d'),cost:90000}},
  GOV_BOMBS={e:{msg:N_('gov.bomb_attr'),ok:N_('gov.bomb_attr_ok'),n:3},m:{msg:N_('gov.bomb_flood'),ok:N_('gov.bomb_flood_ok'),n:4},f:{msg:N_('gov.bomb_flowspec'),ok:N_('gov.bomb_flowspec_ok'),n:2}};
// Customers whose routes reach your routers: state and federal networks on Option B or C.
const govIcOn=b=>BIZ_T[b.type].gov==='fed'||b.type==='govst';
const govIcOf=b=>(S.gov&&S.gov.c[b.id]&&S.gov.c[b.id].ic)||'b';
// Once signed, the customer asks how to connect; Option B until you answer.
function govIcAsk(){const G=S.gov;for(const b of S.biz){if(!govIcOn(b))continue;const c=G.c[b.id]||(G.c[b.id]={});if(c.ic)continue;c.ic='b';
  toast(tr('gov.ic_ask',{name:esc(b.name),a:fmt$(GOV_ICA*b.sites.length),p:pct(GOV_ICC)}),'goal',[{l:tr('gov.ic_a'),act:'govIc',args:{id:b.id,ic:'a'}},{l:tr('gov.ic_c'),act:'govIc',args:{id:b.id,ic:'c'}}]);}}
// Today's odds of a bad update: each customer on B, twice for C.
function govBombRisk(){if(!coreOn()||S.core.run<1||!S.gov)return 0;let r=0;for(const b of S.biz)if(govIcOn(b)){const ic=govIcOf(b);r+=ic==='c'?2*GOV_BOMB:ic==='b'?GOV_BOMB:0;}return r*chaosMul();}
function govBombDay(d){if(d<GOV_BOMB_START||govR('bomb|'+d)>=govBombRisk())return;
  const bs=S.biz.filter(b=>govIcOn(b)&&govIcOf(b)!=='a'),b=govPick(bs,'bb|'+d),k=govPick(Object.keys(GOV_BOMBS),'bk|'+d),K=GOV_BOMBS[k],G=S.gov,name=esc(b.name),slip=!!G.def[k]&&govR('slip|'+d)<GOV_BOMB_SLIP;
  if(G.def[k]&&!slip){if(k==='m')b.mood=Math.max(0,(b.mood??100)-GOV_BOMB_MOOD);S.stats.survived++;toast(tr(K.ok,{name}),'good');sfx('alert');return;}
  // Their sites first, then the core POPs nearest them: a bad route spreads hop by hop.
  const n=(slip?1:K.n)*(govIcOf(b)==='c'?2:1),hit=[];for(const c of b.sites)if(inCore(c)&&popUp(c)&&hit.length<n)hit.push(c);
  const rest=Object.keys(S.pops).filter(c=>inCore(c)&&popUp(c)&&!hit.includes(c)).sort((x,y)=>kmBetween(b.city,x)-kmBetween(b.city,y)||(x<y?-1:1));
  while(hit.length<n&&rest.length)hit.push(rest.shift());if(!hit.length)return;
  const msg=tr(slip?N_('gov.bomb_slip'):K.msg,{name,list:hit.map(c=>CITY[c].name).join(', ')});
  for(const c of hit){S.pops[c].down=Math.max(S.pops[c].down||0,d+1);addInc({type:'crash',ref:c,until:d+1,msg,cost:2500,fix:tr('failures.turn_it_off_and_on_again')});}
  S.stats.govBombs=(S.stats.govBombs||0)+1;toast(msg,'bad',[{l:tr('gov.defences'),act:'routingOpen',args:{}}]);sfx('alert');}
// The backbone panel's section (93-ui/45-core-panel.js): shown once a customer's routes can reach your routers.
function govCorePanel(){return govRoutesPanel()+govClrPanel();}
function govRoutesPanel(){if(!coreOn()||!S.gov)return '';const bs=S.biz.filter(govIcOn);if(!bs.length&&!Object.keys(S.gov.def).length)return '';const G=S.gov;
  let h=`<h3 style="font-size:15px;margin:8px 0 4px">${tr('gov.defences')}</h3><p class="meta" style="margin:0 0 6px">${tr('gov.defences_d',{a:bs.filter(b=>govIcOf(b)==='a').length,n:bs.length})}</p>`;
  for(const k in GOV_DEF){const D=GOV_DEF[k];h+=G.def[k]?`<p class="meta" style="margin:0 0 6px">✓ ${tr(D.n)}</p>`:`<div class="btns">${btn(tr('gov.def_buy',{what:tr(D.n),cost:fmt$(D.cost)}),'govDef',{k},'ghost sm',S.cash<D.cost)}</div><p class="meta" style="margin:2px 0 6px">${tr(D.d)}</p>`;}
  return h;}
// Security clearances (62-gov-clearance.js): each country that could buy, what its review says, and the button to apply.
function govClrPanel(){if(!govOn())return '';const G=S.gov,cs=[...new Set(govClrCands().concat(G?Object.keys(G.clr):[]))].sort();if(!cs.length)return '';
  let h=`<h3 style="font-size:15px;margin:8px 0 4px">${tr('gov.clearances')}</h3><p class="meta" style="margin:0 0 6px">${tr('gov.clearances_d')}</p>`;
  for(const cc of cs){const x=G&&G.clr[cc],n=esc(ccName(cc)),B=GOV_BLOC[cc],bl=B?' · '+tr(GOV_BLOC_N[B]):'';
    if(x)h+=`<p class="meta" style="margin:0 0 6px">${x.st==='ok'?'✓ '+tr('gov.clr_st_ok',{country:n}):x.st==='rev'?'⏳ '+tr('gov.clr_st_rev',{country:n,d:dateStr(x.d)}):'⚠️ '+tr('gov.clr_st_warn',{country:n,d:dateStr(x.d)})}${bl}</p>`;
    else{const w=govClrWhy(cc),c=govClrCost(cc);h+=`<div class="btns">${btn(tr('gov.clr_apply_cost',{country:n,cost:fmt$(c)}),'govClr',{cc},'ghost sm',S.cash<c)}</div>`+(w?`<p class="why">${govClrWhyTxt(cc,w,true)}</p>`:B?`<p class="meta" style="margin:2px 0 6px">${tr(GOV_BLOC_N[B])}</p>`:'');}}
  return h;}
