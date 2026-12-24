/* ---------- Transit Authority: Tier 1 held and its tenders (60-features/49-transit-policy.js) ----------
   One block on the overview once Tier 1 is the goal or behind you: held, on grace or not yet, why, and the tenders that
   sign only with a Tier 1 (signed, the open one, and the day they re-tender while the cure runs). */
function taTier1(){const cur=GOALS.find(g=>S.done[g.id]===undefined),t=S.tx.t1,held=isTier1(),bs=S.biz.filter(t1bIs),o=S.offers.find(t1bIs);
  if(!(held||S.won||t.r||bs.length||cur&&cur.id==='t1'))return '';const why=t1Why();
  let h=`<div class="panel2 ta-t1"><h3>🏆 ${tr('tier1.ta_title')}: ${held?(t.m?tr('tier1.ta_grace'):tr('tier1.ta_held')):tr('tier1.ta_not')}</h3>`;
  h+=`<p class="meta" style="margin-top:0">${held?tr('tier1.ta_held_d',{tx:t1Pc(T1_TX),sf:pct(T1_SF),g:T1_GRACE}):tr('tier1.ta_not_d',{tx:t1Pc(T1_TX),sf:pct(T1_SF),h:T1_HOLD})}</p>`;
  if(why)h+=`<p class="why">${why}</p>`;
  h+=`<h3>${tr('tier1.tenders_h')}</h3><p class="meta" style="margin-top:0">${tr('tier1.tenders_d',{max:T1B_MAX})}</p>`;
  const cure=t1Cure()?tr('tier1.cure_until',{date:dateStr(t.l+T1B_CURE)}):'';
  h+=bs.map(b=>`<div class="row ta-c"><div class="grow"><div class="nm">${esc(b.name)}</div><div class="meta">${esc(CITY[b.city].name)} · ${fmtG(b.bw)} · <b>${tr('common.price_mo',{price:fmt$(bizMo(b))})}</b></div>${cure?`<div class="meta" style="color:var(--warn)">${cure}</div>`:''}</div></div>`).join('');
  if(o)h+=`<div class="row ta-c"><div class="grow"><div class="nm">${esc(o.name)}</div><div class="meta">${tr('tier1.open_offer',{city:esc(CITY[o.city].name),g:fmtG(o.bw),date:dateStr(o.exp)})}</div></div></div>`;
  return h+'</div>';}
