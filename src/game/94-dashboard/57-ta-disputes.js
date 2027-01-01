/* ---------- Transit Authority: notices, disputes, grudges and your exceptions (60-features/48-peering-disputes.js) ----------
   One block on the overview, only when there is something in it: each line with its date, your exceptions with an undo. */
function taDisputes(){const M=S.tx.m,O=S.tx.ovr,d=S.day,L=[[],[],[],[],[]];
  const row=(n,t,m,b='')=>`<div class="row ta-c"><div class="grow"><div class="nm">${esc(n.name)}</div><div class="meta">${t}</div>${m?`<div class="meta">${m}</div>`:''}</div>${b}</div>`;
  for(const id of Object.keys(M).sort()){const e=M[id],n=NET[id];if(n&&txSettled(id))L[4].push(row(n,txSettleL(id),'',txSettleB(n)));if(!n||!(e.gu>d))continue;
    if(e.ga>d)L[0].push(row(n,`<b>${tr('peering_disputes.ta_notice',{date:dateStr(e.ga)})}</b>`,tr('peering_disputes.ta_unless',{want:txWant(n,e.gw)}),txSettleB(n)));
    else L[txDisW(e.gw)?1:2].push(row(n,tr('net_ledger.grudge_until',{date:dateStr(e.gu),why:tr(TX_GWL[e.gw])}),'',txDisW(e.gw)?txSettleB(n):''));}
  for(const id of Object.keys(O).sort()){const o=O[id],n=NET[id];if(!n)continue;
    L[3].push(row(n,txOvrL(o),'',btn(tr('peering_disputes.undo'),'txExcept',{net:id,clear:1},'ghost sm')));}
  const h=L.flat().join('');return h?`<div class="panel2"><h3>⚖️ ${tr('peering_disputes.ta_title')}</h3>${h}</div>`:'';}
