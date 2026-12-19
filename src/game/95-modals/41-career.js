/* The career title (option C): Build a network asks what you are building (the charter, signed at the start) and then
   who holds the pager, a ladder of four jobs that are the levels (LEVEL_DEF, 40-progress/30-rules.js). Customise opens
   the presets and the single challenges, pre-filled from the job; anything changed there makes the game Custom.
   Everything toggles in place, so a half-typed server address stays as it is. */
const CO_ORDER=['global','boutique','broker','hyper'];
const LADDER_TAG={relaxed:tr('career.relaxed'),calm:tr('career.calm'),realistic:tr('career.realistic'),extreme:tr('career.extreme')};
const LADDER_JOKE={relaxed:tr('career.intern_desc'),calm:tr('career.network_engineer_desc'),realistic:tr('career.noc_lead_desc'),extreme:tr('career.on_call_at_3_a_m_desc')};
// A first game (nothing saved on this device) starts one rung up from the bottom; everyone else on the real internet.
const ladDefault=()=>slotIdx(true).length?'realistic':'calm';
function companyHtml(){const k=own(CHARTERS,UI.charter)?UI.charter:'global';
  return `${stepHead('home',tr('career.step_n_of_2',{n:1}))}<h2 class="th2">${tr('specialist.what_are_you_building')}</h2>
  <div class="chopts cos" role="radiogroup" aria-label="${tr('specialist.what_are_you_building')}">${CO_ORDER.map(c=>{const C=CHARTERS[c];
    return `<button class="chopt${c===k?' on':''}" role="radio" aria-checked="${c===k}" data-co="${c}" data-act="coPick" data-args='{"k":"${c}"}'><span class="chi" aria-hidden="true">${C.i}</span><span class="cht"><b>${tr(C.n)}</b><span>${charterDesc(C)}</span></span></button>`;}).join('')}</div>
  ${nameRow()}${homeRow()}
  <div class="btns cta tgo">${btn(tr('career.next_who_s_holding_the_pager'),'titleGo',{v:'ladder'},'big')}</div>`;}
// What a job turns on, in the game's own names.
const ladMeta=id=>[PRESETS[LEVEL_DEF[id].p].i+' '+PRESETS[LEVEL_DEF[id].p].n,...levelMods(id,UI.charter).map(m=>GAME_MOD_ICON[m]+' '+GAME_MOD_NAME[m])].join(' · ');
function ladderHtml(){const lv=UI.level,pr=NORMAL_PRESETS.includes(UI.preset)?UI.preset:'oncall';
  return `${stepHead('company',tr('career.step_n_of_2',{n:2}))}<h2 class="th2">${tr('career.who_s_holding_the_pager')}</h2><p class="tagline tsub">${tr('career.the_higher_the_job')}</p>
  <div class="ladder" role="radiogroup" aria-label="${tr('career.who_s_holding_the_pager')}">${LEVEL_IDS.slice().reverse().map(id=>`<button class="rung lv-${id}${id===lv?' on':''}" role="radio" aria-checked="${id===lv}" data-level="${id}" data-act="levelPick" data-args='{"id":"${id}"}' style="--i:${LEVEL_IDS.indexOf(id)}"><span class="rtop"><b>${LEVEL_JOB[id]}</b><em class="rtag">${LADDER_TAG[id]}</em></span><span class="rdesc">${LADDER_JOKE[id]}</span><span class="rmeta" id="rmeta-${id}">${ladMeta(id)}</span></button>`).join('')}</div>
  <p class="note" id="ladNote">${ladNote()}</p><p class="note" id="ladHome">${homeNote()}</p>
  <details class="add-options" id="custBox"${UI.custOpen?' open':''}><summary class="f">${tr('career.customise')}</summary>
  <label class="f">${tr('title.how_much_trouble')}</label><div class="presets">${NORMAL_PRESETS.map(k=>{const P=PRESETS[k];return `<button class="preset${k===pr?' on':''}" data-preset="${k}" data-act="presetSet" data-args='{"p":"${k}"}' aria-pressed="${k===pr}"><i aria-hidden="true">${P.i}</i><b>${P.n}</b></button>`;}).join('')}</div><p class="note" id="presetWhat">${presetWhat(pr)}</p>
  ${modeOptionsHtml()}</details>
  <div id="fsBox">${fsHtml()}</div><p class="note lockn">🔒 ${tr('title.rules_are_picked_once_and_locked')}</p>
  <div class="btns cta tgo">${btn(tr('career.take_the_job'),'start',{},'big')}</div>`;}
const ladNote=()=>UI.level==='custom'?tr('career.custom_rules'):tr('career.first_game_we_suggest');
function sandboxHtml(){const ch=own(CHAOS,UI.sbChaos)?UI.sbChaos:'none';
  return `${stepHead('home','🏖️ '+tr('common.sandbox'))}<h2 class="th2">${tr('title.a_billion_dollars_and_every_toy')}</h2>
  <label class="f">${tr('title.chaos_in_your_sandbox')}</label><div class="chaos">${Object.entries(CHAOS).map(([k,C])=>`<button class="chs${k===ch?' on':''}" data-chaos="${k}" data-act="chaosSet" data-args='{"c":"${k}"}'><i aria-hidden="true">${C.i}</i><b>${C.n}</b><span>${C.d}</span></button>`).join('')}</div>
  ${nameRow()}${homeRow()}
  <div class="btns cta tgo">${btn(tr('common.start_building'),'start',{},'big')}</div>`;}
// A job picked: its preset and challenges. Customise changed: the job it now adds up to, or Custom.
function ladApply(id){UI.level=id;UI.preset=LEVEL_DEF[id].p;UI.mods=levelMods(id,UI.charter);}
function ladSync(){UI.level=levelOf(NORMAL_PRESETS.includes(UI.preset)?UI.preset:'oncall',UI.mods,UI.charter)||'custom';
  document.querySelectorAll('.rung').forEach(b=>{const on=b.dataset.level===UI.level;b.classList.toggle('on',on);b.setAttribute('aria-checked',on);});
  const pr=NORMAL_PRESETS.includes(UI.preset)?UI.preset:'oncall';
  document.querySelectorAll('.preset').forEach(b=>{const on=b.dataset.preset===pr;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);});
  const w=$('presetWhat');if(w)w.innerHTML=presetWhat(pr);const n=$('ladNote');if(n)n.textContent=ladNote();
  for(const b of document.querySelectorAll('[data-mode-id]')){const on=UI.mods.includes(b.dataset.modeId);b.setAttribute('aria-checked',on);b.closest('.add-opt').classList.toggle('on',on);}
  fsPaint();homeRefresh();}
