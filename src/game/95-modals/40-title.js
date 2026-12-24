// Five suggested homes, or any city with someone selling transit there. Hidden cities and China (which needs
// a license first) can't be a home, and neither can a city where nobody sells transit: you'd start cut off.
// With Lifeline every POP must reach home, so a home nothing could ever link to (isleOf(), #553) would stay alone for good.
const homeOk=c=>own(CITY,c)&&!CITY[c].off&&!CITY[c].cn&&!homeIsle(c)&&NETS.some(n=>sellsAt(n,c));
const homeIsle=c=>UI.mode!=='sandbox'&&UI.mods.includes('lifeline')&&!!isleOf(c,UI.mods);
// The drawer follows the challenges: a home they rule out goes back to Frankfurt, and the line under the drawer says why.
function homeRefresh(){const c=UI.startCity,moved=own(CITY,c)&&homeIsle(c);if(moved)UI.startCity='fra';const s=$('homeSel');if(s)s.outerHTML=homePick();
  const why=moved?`<b>${esc(tr('title.home_isle',{city:CITY[c].name}))}</b> `:'',w=$('homeWhat'),t=$('tSum');if(w)w.innerHTML=why+homeWhat();if(t&&moved)t.innerHTML=why+tSum();}
const START5=['fra','nyc','sin','sao','syd'];
// One drawer for the home city: the five suggested homes first, then every city with transit by continent.
const START_D=()=>({fra:tr('title.crossroads_of_europe_de_kicks_ix'),nyc:tr('title.huge_eyeball_market_pricey'),sin:tr('title.asia_hub_great_peering_far_from'),sao:tr('title.big_hungry_market_few_providers'),syd:tr('title.hard_mode_pricey_everything')});
function homePick(){const cs=Object.keys(CITY).filter(c=>homeOk(c)&&!START5.includes(c)),cur=UI.startCity,opt=c=>`<option value="${c}"${c===cur?' selected':''}>${esc(CITY[c].name)}</option>`;
  return `<select class="pick homepick" id="homeSel" data-chg="pickHome" aria-labelledby="homeLbl"><optgroup label="${esc(tr('title.suggested'))}">${START5.map(opt).join('')}</optgroup>${Object.keys(REG).map(r=>{const g=cs.filter(c=>CITY[c].reg===r).sort((a,b)=>CITY[a].name.localeCompare(CITY[b].name));
    return g.length?`<optgroup label="${esc(REG[r])}">${g.map(opt).join('')}</optgroup>`:'';}).join('')}</select>`;}
// The line under the drawer: what the suggested home is like, or which continent another city is on.
const homeWhat=()=>START5.includes(UI.startCity)?esc(START_D()[UI.startCity]):`${esc(CITY[UI.startCity].name)} · ${esc(REG[CITY[UI.startCity].reg])}`;
/* Your own AS number (#135): any public 16- or 32-bit ASN, but not AS 0, AS_TRANS, the documentation and private ranges, or
   one a network on the map already uses. Left empty, the game picks one from the private-looking 200000s as before. */
const asnOk=a=>Number.isInteger(a)&&a>=1&&a<=4294967294&&a!==23456&&!(a>=64496&&a<=131071)&&!(a>=4200000000)&&!NETS.some(n=>n.asn===a);
const asnSuggest=()=>{for(;;){const a=200000+Math.floor(Math.random()*15000);if(asnOk(a))return a;}};
/* The title in three short steps: Home (continue, the name, Build a network, Puzzles, Scenarios, small links), then
   "What are you building?" (the company and the home city), then "How real?" (a level, or Customise). Choices toggle in
   place; a step is drawn only when it is entered. The last new game's company, home and level come back as defaults. */
function showTitle(){
  const list=slotIdx(true),top=slotTop(list),many=list.length>1||(list.length===1&&list[0]!==top);
  if(UI.nm==null)UI.nm=randomNetworkName();if(UI.asnSug==null)UI.asnSug=asnSuggest();UI.tstep='home';const back=!$('modal').hidden&&!!$('modalCard').querySelector('.tstep');
  openModal(`<div class="tlang"><label class="sr-only" for="langTitle">${tr('common.language')}</label>${langPick('langTitle')}</div><div class="title-art"><svg width="74" height="74" viewBox="0 0 74 74" aria-hidden="true"><path d="M10 60V40c0-14 10-24 24-24h18" fill="none" stroke="#1E2640" stroke-width="16" stroke-linecap="round"/><path d="M10 60V40c0-14 10-24 24-24h18" fill="none" stroke="#FFD23F" stroke-width="9" stroke-linecap="round"/><circle cx="58" cy="16" r="11" fill="#FF4F9A" stroke="#1E2640" stroke-width="4"/><circle cx="21" cy="44" r="3" fill="#fff"/><circle cx="30" cy="27" r="3" fill="#fff"/></svg>
  <h1>Series <br>of <span>Tubes</span></h1></div>
  <p class="tagline">${tr('title.build_an_internet_lay_fiber_between')}</p>${fuInviteNote()}${isPhone()?installRow(true):''}
  ${top?`<div class="btns tcont" style="margin-bottom:6px">${btn(tr('title.continue_name_date',{name:esc(top.name||tr('common.unnamed_network')),date:dateStr(top.day)}),'cont',{id:top.id},'pink big')}</div>`:''}
  ${many?slotsHtml():''}
  <label class="f" for="nmIn">${tr('title.name_your_network')}</label><div class="network-name"><div class="nmwrap"><input class="t" id="nmIn" maxlength="24" value="${esc(UI.nm)}" autocomplete="off"><button class="reroll" data-act="randomName" aria-label="${tr('common.another_one')}" title="${tr('common.another_one')}">↻</button></div><div class="asnwrap"><span aria-hidden="true">AS</span><input class="t" id="asnIn" inputmode="numeric" maxlength="10" value="${esc(UI.asnTxt==null?'':UI.asnTxt)}" placeholder="${UI.asnSug}" aria-label="${tr('title.as_number')}" autocomplete="off"></div></div>
  <div class="thome"><button class="door tbuild" data-door="normal" data-act="titleStep" data-args='{"s":"co"}'><i aria-hidden="true">🌍</i><b>${tr('title.build_a_network')}</b><span>${tr('title.build_a_network_d')}</span></button>
  <div class="doors">${DOORS.map(([k,i,n,d])=>`<button class="door" data-door="${k}" data-act="${k==='puzzle'?'puzzleDoor':'scenarios'}" data-args='{}'><i aria-hidden="true">${i}</i><b>${n}</b><span>${d}</span>${k==='puzzle'&&pzWkNew()||k==='scn'&&wsNew()?`<em class="pznew">${tr('puzzles.new_this_sunday')}</em>`:''}</button>`).join('')}</div></div>
  <button class="tsb" data-door="sandbox" data-act="titleStep" data-args='{"s":"sb"}'><span><b>🏖️ ${tr('common.sandbox')}</b> · ${tr('title.sandbox_no_rules')}</span><span aria-hidden="true">›</span></button>
  <div class="tlinks">${[[tr('common.how_to_play'),'help'],[tr('common.import_a_save'),'importPick'],[tr('transfer.from_another_device'),'xferRecv'],[tr('common.settings'),'settings']].map(([l,a])=>`<button class="lnk" data-act="${a}">${l}</button>`).join('')}</div>
  <p class="ver">v${APP_VERSION} · <a href="https://github.com/fjaeckel/seriesoftubes" target="_blank" rel="noopener">${tr('title.source_on_github')}</a> · <a href="${SIGNAL}" target="_blank" rel="noopener">${tr('title.chat_on_signal')}</a>${LIVE?'':` · <a href="${APP_STORE}" target="_blank" rel="noopener">${tr('title.iphone_and_ipad_app')}</a>`} · ${tr('title.cookieless_stats_no_tracking')}</p>`);
  if(back)$('modalCard').scrollTop=0;$('nmIn').addEventListener('input',e=>{UI.nm=e.target.value;});
  $('asnIn').addEventListener('input',e=>{UI.asnTxt=e.target.value.replace(/\D/g,'').slice(0,10);if(e.target.value!==UI.asnTxt)e.target.value=UI.asnTxt;e.target.classList.toggle('bad',!!UI.asnTxt&&!asnOk(+UI.asnTxt));});
}
// "What's new": shown once to returning players after an update, or on demand.
function whatsNew(returning,force){
  if(IS_DEV||(!RELEASE_NOTES.length&&!RELEASE_STORY.length))return false;let seen=null;
  try{seen=localStorage.getItem('sot-seen-version');localStorage.setItem('sot-seen-version',APP_VERSION);}catch(e){}
  if(!force&&(!returning||seen===APP_VERSION))return false;
  openModal(`<div style="display:flex;align-items:center"><div><div class="eyebrow">${tr('common.release_notes')}</div><h2 style="font-size:28px">${tr('title.new_in_series_of_tubes_v',{v:esc(APP_VERSION)})}</h2></div><button class="x" data-act="${UI.started?'closeModal':'helpClose'}" aria-label="${tr('common.close')}">×</button></div>
  ${notesHtml(RELEASE_NOTES,APP_VERSION)}
  ${returning&&S?`<p class="note">${tr('title.your_network_name_was_saved_and',{name:esc(S.name)})}</p>`:''}
  <div class="btns" style="margin-top:12px">${btn(UI.started?tr('title.back_to_my_network'):tr('common.got_it'),UI.started?'closeModal':'helpClose',{},'pink big')}${notesLong(RELEASE_NOTES)||RELEASE_STORY.length?'':`<a class="b ghost" href="https://github.com/fjaeckel/seriesoftubes/blob/main/CHANGELOG.md" target="_blank" rel="noopener">${tr('common.full_changelog')}</a>`}</div>`);
  return true;}
// Puzzles and Scenarios open their own lists; Build a network and Sandbox are steps of the title.
const DOORS=[['puzzle','🧩',tr('title.puzzles'),tr('title.one_network_one_knot_no_clock')],['scn','🏆',tr('title.scenarios_amp_weekly'),tr('title.hand_built_crises_and_one_world')]];
const MODE_OPTIONS={autarky:[GAME_MOD_ICON.autarky,GAME_MOD_NAME.autarky,tr('title.autarky_mode_desc')],contracts:[GAME_MOD_ICON.contracts,GAME_MOD_NAME.contracts,tr('title.ch_contracts_short')],economics:[GAME_MOD_ICON.economics,GAME_MOD_NAME.economics,tr('title.economics_mode_desc')],geopolitics:[GAME_MOD_ICON.geopolitics,GAME_MOD_NAME.geopolitics,tr('title.ch_geopolitics_short')],gov:[GAME_MOD_ICON.gov,GAME_MOD_NAME.gov,tr('title.ch_gov_short')],lifeline:[GAME_MOD_ICON.lifeline,GAME_MOD_NAME.lifeline,tr('title.ch_lifeline_short')],optics:[GAME_MOD_ICON.optics,GAME_MOD_NAME.optics,tr('title.ch_optics_short')],outcast:[GAME_MOD_ICON.outcast,GAME_MOD_NAME.outcast,tr('title.outcast_mode_desc')],perseverance:[GAME_MOD_ICON.perseverance,GAME_MOD_NAME.perseverance,tr('title.ch_perseverance_short')],rivals:[GAME_MOD_ICON.rivals,GAME_MOD_NAME.rivals,tr('title.ch_rivals_short')],scrubshift:[GAME_MOD_ICON.scrubshift,GAME_MOD_NAME.scrubshift,tr('title.scrubshift_mode_desc')],wholesale:[GAME_MOD_ICON.wholesale,GAME_MOD_NAME.wholesale,tr('title.wholesale_mode_desc')]};
// The challenge switches; a Hyperscaler does without some (HYPER_NO).
const tModsOk=()=>GAME_MODS.filter(id=>modOk(id,UI.tco));
function modeOptionsHtml(){return tModsOk().map(id=>{const [icon,name,desc]=MODE_OPTIONS[id],on=UI.mods.includes(id);
  return `<div class="add-opt${on?' on':''}"><i aria-hidden="true">${icon}</i><div class="add-opt-text"><b id="modeName-${id}">${name}</b><span id="modeDesc-${id}">${desc}</span></div><button class="fs-tog" data-act="modeToggle" data-args='{"id":"${id}"}' data-mode-id="${id}" role="switch" aria-checked="${on}" aria-labelledby="modeName-${id}" aria-describedby="modeDesc-${id}"><span aria-hidden="true"></span></button></div>`;}).join('');}
// A switch turned on the title makes the game Custom (it keeps the pace of the level it came from).
function modeToggle(id){if(!GAME_MODS.includes(id))return;UI.mods=UI.mods.includes(id)?UI.mods.filter(m=>m!==id):UI.mods.concat(id);if(UI.tstep==='lvl')tCustom();tPaint();}
/* The last new game's choices on this device (a convenience, never trusted): company, home, level and, for a custom
   game, its pace and mods. Normal (the classic game) when nothing is remembered. */
function tMem(v){if(v){try{localStorage.setItem('sot-new-game',JSON.stringify(v));}catch(e){}return v;}
  let o=null;try{o=JSON.parse(localStorage.getItem('sot-new-game')||'null');}catch(e){}return o&&typeof o==='object'&&!Array.isArray(o)?o:null;}
function tDefaults(){const m=tMem();UI.mode='normal';if(UI.tco!=null)return;
  UI.tco=m&&own(CHARTERS,m.c)?m.c:'global';if(m&&typeof m.h==='string'&&homeOk(m.h))UI.startCity=m.h;
  if(m&&m.l==='custom'&&Array.isArray(m.m)){tLvl(TPACE_LV[m.p]||'normal');UI.mods=m.m.filter(x=>GAME_MODS.includes(x));UI.tlv='custom';}
  else tLvl(m&&own(DIFF,m.l)?m.l:'normal');}
// Custom keeps the pace (preset) of the level picked before it; the level that pace stands for, for a remembered game.
const TPACE_LV={soft:'relaxed',oncall:'normal',bgp:'extreme'};
const tLvl=l=>{UI.tlv=l;UI.tbase=l;UI.preset=DIFF[l].p;UI.mods=diffMods(l,UI.tco);};
const tCustom=()=>{UI.tlv='custom';if(!own(DIFF,UI.tbase))UI.tbase=TPACE_LV[UI.preset]||'normal';UI.preset=DIFF[UI.tbase].p;UI.mods=UI.mods.filter(m=>modOk(m,UI.tco));};
const tBack=s=>`<div class="thead"><button class="tback" data-act="titleStep" data-args='{"s":"${s}"}' aria-label="${tr('common.back')}">‹</button><span class="meta">${s==='home'&&UI.tstep==='sb'?'':tr('title.step_n_of_3',{n:UI.tstep==='co'?2:3})}</span></div>`;
// Step 2: the company and the home city.
const CO_ORDER=['global','boutique','broker','hyper'],CO_D={global:N_('title.company_global_d'),boutique:N_('title.company_boutique_d'),broker:N_('title.company_broker_d'),hyper:N_('title.company_hyper_d')};
function tCoHtml(){return `<div class="tstep">${tBack('home')}<h2>${tr('specialist.what_are_you_building')}</h2><div class="tcos" role="radiogroup">${CO_ORDER.map(k=>{const C=CHARTERS[k],on=k===UI.tco;
  return `<button class="chopt tco${on?' on':''}" role="radio" aria-checked="${on}" data-co="${k}" data-act="titleCo" data-args='{"k":"${k}"}'><span class="chi" aria-hidden="true">${C.i}</span><span class="cht"><b>${tr(C.n)}</b><span>${tr(CO_D[k])}</span></span></button>`;}).join('')}</div>
  <label class="f" id="homeLbl" for="homeSel">${tr('title.pick_your_home_city')}</label>${homePick()}<p class="note" id="homeWhat">${homeWhat()}</p>
  <div class="btns cta tgo">${btn(tr('title.next_how_real'),'titleStep',{s:'lvl'},'pink big')}</div></div>`;}
const tSum=()=>`${CHARTERS[UI.tco].i} ${tr(CHARTERS[UI.tco].n)} · ${esc(CITY[UI.startCity].name)}`;
/* Step 3: one list, Relaxed to Extreme and Custom. A level's card says one line and, picked, what it is made of as chips
   (its pace, then its challenges). Custom shows the challenge switches, filled in from the level picked before it. */
const tChip=t=>`<em>${esc(t)}</em>`,tPace=l=>PRESETS[DIFF[l].p].i+' '+PRESETS[DIFF[l].p].n;
const tChips=l=>tChip(tPace(l))+diffMods(l,UI.tco).map(m=>tChip(GAME_MOD_ICON[m]+' '+GAME_MOD_NAME[m])).join('');
const tCustIntro=()=>tr('title.custom_keeps_pace',{level:DIFF[UI.tbase].n,pace:tPace(UI.tbase)});
// A level card: its icon on a tile, the cheeky name, a plain difficulty word and signal bars (custom: none), one line, chips.
const tBars=k=>`<i class="tbars" aria-hidden="true">${[1,2,3,4].map(j=>`<i${j<=k?' class="f"':''}></i>`).join('')}</i>`;
function tLvlHtml(){const card=(l,D,d,chips)=>`<button class="tlv${l===UI.tlv?' on':''}" role="radio" aria-checked="${l===UI.tlv}" data-lv="${l}" data-act="titleLv" data-args='{"l":"${l}"}'><i class="tlvi" aria-hidden="true" style="background:${D.c}">${D.i}</i><span class="tlvb"><span class="tlvh"><b>${D.n}</b><em class="tlvt">${D.t}</em>${D.b?tBars(D.b):''}</span><span class="tlvd">${d}</span>${chips?`<span class="tchips">${chips}</span>`:''}</span></button>`;
  return `<div class="tstep">${tBack('co')}<h2>${tr('title.how_real')}</h2><p class="note" id="tSum">${tSum()}</p>
  <div class="tlvls" role="radiogroup">${Object.keys(DIFF).map(l=>card(l,DIFF[l],DIFF[l].d,tChips(l))).join('')}${card('custom',{i:'🧪',c:'#B79CFF',n:tr('title.level_custom'),t:tr('title.lvtag_custom'),b:0},tr('title.level_custom_d'),'')}</div>
  <div class="tcust" id="tCust"${UI.tlv==='custom'?'':' hidden'}><p class="note" id="tCustIntro">${tCustIntro()}</p>${modeOptionsHtml()}</div>
  <div id="fsBox">${fsHtml()}</div><p class="note lockn">🔒 ${tr('title.rules_are_picked_once_and_locked')}</p>
  <div class="btns cta tgo">${btn(tr('common.start_building'),'start',{},'pink big')}</div></div>`;}
// Sandbox: its chaos and the home city, then start.
function tSbHtml(){const ch=own(CHAOS,UI.sbChaos)?UI.sbChaos:'none';
  return `<div class="tstep">${tBack('home')}<h2>🏖️ ${tr('common.sandbox')}</h2><p class="tagline">${tr('title.a_billion_dollars_and_every_toy')}</p>
  <label class="f">${tr('title.chaos_in_your_sandbox')}</label><div class="chaos">${Object.entries(CHAOS).map(([k,C])=>`<button class="chs${k===ch?' on':''}" data-chaos="${k}" data-act="chaosSet" data-args='{"c":"${k}"}'><i aria-hidden="true">${C.i}</i><b>${C.n}</b><span>${C.d}</span></button>`).join('')}</div>
  <label class="f" id="homeLbl" for="homeSel">${tr('title.pick_your_home_city')}</label>${homePick()}<p class="note" id="homeWhat">${homeWhat()}</p>
  <div class="btns cta tgo">${btn(tr('common.start_building'),'start',{},'pink big')}</div></div>`;}
function titleStep(s){if(s==='home'){showTitle();return;}if(s==='co'||s==='lvl')tDefaults();else UI.mode='sandbox';
  if(s==='lvl'){if(own(DIFF,UI.tlv))tLvl(UI.tlv);else tCustom();homeRefresh();}
  UI.tstep=s;openModal(s==='co'?tCoHtml():s==='lvl'?tLvlHtml():tSbHtml());$('modalCard').scrollTop=0;
  if(s==='lvl')fsBind();}
// Step 3 follows UI: the cards, the Custom panel and its switches, and the multiplayer switch.
function tPaint(){document.querySelectorAll('.tlv').forEach(b=>{const on=b.dataset.lv===UI.tlv;b.classList.toggle('on',on);b.setAttribute('aria-checked',on);});
  const c=$('tCust');if(c)c.hidden=UI.tlv!=='custom';const i=$('tCustIntro');if(i&&own(DIFF,UI.tbase))i.textContent=tCustIntro();
  document.querySelectorAll('[data-mode-id]').forEach(b=>{const on=UI.mods.includes(b.dataset.modeId);b.setAttribute('aria-checked',on);b.closest('.add-opt').classList.toggle('on',on);});
  fsPaint();homeRefresh();}
