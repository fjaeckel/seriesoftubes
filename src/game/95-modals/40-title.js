// Five suggested homes, or any city with someone selling transit there. Hidden cities and China (which needs
// a license first) can't be a home, and neither can a city where nobody sells transit: you'd start cut off.
// With Lifeline every POP must reach home, so a home nothing could ever link to (isleOf(), #553) would stay alone for good.
const homeOk=c=>own(CITY,c)&&!CITY[c].off&&!CITY[c].cn&&!homeIsle(c)&&NETS.some(n=>sellsAt(n,c));
const homeIsle=c=>UI.mode!=='sandbox'&&UI.mods.includes('lifeline')&&!!isleOf(c,UI.mods);
// The drawer follows the challenges: a home they rule out goes back to Frankfurt, and the line under the drawer says why.
function homeRefresh(){const s=$('homeSel');if(!s)return;const c=UI.startCity,moved=own(CITY,c)&&homeIsle(c);if(moved)UI.startCity='fra';s.outerHTML=homePick();
  const w=$('homeWhat');if(w)w.innerHTML=(moved?`<b>${esc(tr('title.home_isle',{city:CITY[c].name}))}</b> `:'')+homeWhat();}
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
/* One screen, two dials: what you build (the company) and how hard (the level), then Start. Puzzles and Scenarios open
   their own lists; Sandbox, Play with others and Import are small links under Start. Seeded tests start the classic game
   (On-call, no challenges, the charter signed with ACT.charter) unless they ask for the title's picks (__TUBES_TITLE__). */
const titlePicks=()=>!(window.__TUBES_TEST__&&!window.__TUBES_TITLE__);
function showTitle(){
  const list=slotIdx(true),top=slotTop(list),many=list.length>1||(list.length===1&&list[0]!==top);
  if(UI.nm==null)UI.nm=randomNetworkName();if(UI.asnSug==null)UI.asnSug=asnSuggest();UI.mode='normal';
  // First game (or a multiplayer invite, which needs a game without challenges): Calm. Otherwise Realistic.
  if(UI.lvl===undefined&&titlePicks())lvlApply(!list.length&&!top||fuInv()||fsMem().on?'calm':'realistic');
  if(UI.charter===undefined&&titlePicks())UI.charter='global';
  if(UI.fsOpen===undefined)UI.fsOpen=!!fsUI().on;
  const lnk=(l,a,at='')=>`<button class="lnk" data-act="${a}"${at}>${l}</button>`;
  openModal(`<div class="tlang"><label class="sr-only" for="langTitle">${tr('common.language')}</label>${langPick('langTitle')}</div><div class="title-art"><svg width="74" height="74" viewBox="0 0 74 74" aria-hidden="true"><path d="M10 60V40c0-14 10-24 24-24h18" fill="none" stroke="#1E2640" stroke-width="16" stroke-linecap="round"/><path d="M10 60V40c0-14 10-24 24-24h18" fill="none" stroke="#FFD23F" stroke-width="9" stroke-linecap="round"/><circle cx="58" cy="16" r="11" fill="#FF4F9A" stroke="#1E2640" stroke-width="4"/><circle cx="21" cy="44" r="3" fill="#fff"/><circle cx="30" cy="27" r="3" fill="#fff"/></svg>
  <h1>Series <br>of <span>Tubes</span></h1></div>
  <p class="tagline">${tr('title.build_an_internet_lay_fiber_between')}</p>${fuInviteNote()}${isPhone()?installRow(true):''}
  ${top?`<div class="btns tcont" style="margin-bottom:6px">${btn(tr('title.continue_name_date',{name:esc(top.name||tr('common.unnamed_network')),date:dateStr(top.day)}),'cont',{id:top.id},'pink big')}</div>`:''}
  ${many?slotsHtml():''}
  ${tmodeHtml()}
  <div class="tcols"><div class="tcol">${coHtml()}${lvlHtml()}</div><div class="tcol">
  <label class="f" for="nmIn">${tr('title.name_your_network')}</label><div class="network-name"><div class="nmwrap"><input class="t" id="nmIn" maxlength="24" value="${esc(UI.nm)}" autocomplete="off"><button class="reroll" data-act="randomName" aria-label="${tr('common.another_one')}" title="${tr('common.another_one')}">↻</button></div><div class="asnwrap"><span aria-hidden="true">AS</span><input class="t" id="asnIn" inputmode="numeric" maxlength="10" value="${esc(UI.asnTxt==null?'':UI.asnTxt)}" placeholder="${UI.asnSug}" aria-label="${tr('title.as_number')}" autocomplete="off"></div></div>
  <label class="f" id="homeLbl" for="homeSel">${tr('title.pick_your_home_city')}</label>${homePick()}<p class="note" id="homeWhat">${homeWhat()}</p>
  <div id="fsWrap"${UI.fsOpen?'':' hidden'}><p class="note" id="fsMods"${UI.mods.length?'':' hidden'}>${fuIcon()} ${tr('title.mp_no_challenges')}</p><div id="fsBox">${fsHtml()}</div></div></div></div>
  <div class="btns cta tgo" style="margin-top:14px">${btn(list.length?tr('common.start_a_new_network'):tr('common.start_building'),'start',{},'pink big')}</div>
  <p class="tlinks">${lnk(tr('common.sandbox'),'sbOpen')}${lnk(tr('fedui.play_with_others'),'fsOpen',` id="fsLnk" aria-expanded="${!!UI.fsOpen}" aria-controls="fsWrap"${fsCan()?'':' hidden'}`)}${lnk(tr('common.import_a_save'),'importPick')}</p>
  <p class="tlinks sm">${lnk(tr('common.how_to_play'),'help')}${lnk(tr('transfer.from_another_device'),'xferRecv')}${lnk(tr('common.settings'),'settings')}</p>
  <p class="note lockn">🔒 ${tr('title.rules_are_picked_once_and_locked')}</p><p class="ver">v${APP_VERSION} · <a href="https://github.com/fjaeckel/seriesoftubes" target="_blank" rel="noopener">${tr('title.source_on_github')}</a> · <a href="${SIGNAL}" target="_blank" rel="noopener">${tr('title.chat_on_signal')}</a> · ${tr('title.cookieless_stats_no_tracking')}</p>`);
  $('nmIn').addEventListener('input',e=>{UI.nm=e.target.value;});
  $('asnIn').addEventListener('input',e=>{UI.asnTxt=e.target.value.replace(/\D/g,'').slice(0,10);if(e.target.value!==UI.asnTxt)e.target.value=UI.asnTxt;e.target.classList.toggle('bad',!!UI.asnTxt&&!asnOk(+UI.asnTxt));});
  for(const g of document.querySelectorAll('#modalCard [role=radiogroup].rkeys'))g.addEventListener('keydown',radKeys);
  fsBind();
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
/* Build, Puzzles, Scenarios: Build is this screen, the other two open their lists (with this Sunday's badges). */
function tmodeHtml(){const t=(k,l,a,nw)=>`<button class="tm${k==='build'?' on':''}" data-tm="${k}"${a?` data-act="${a}"`:' aria-current="page"'}>${l}${nw?`<em class="pznew">${tr('puzzles.new_this_sunday')}</em>`:''}</button>`;
  return `<nav class="tmode" aria-label="${tr('title.what_to_play')}">${t('build',tr('title.mode_build'),'',false)}${t('puzzle',tr('title.puzzles'),'puzzleDoor',pzWkNew())}${t('scn',tr('common.scenarios'),'scenarios',wsNew())}</nav>`;}
// The company: the charter, signed when the game starts.
const CO_D={global:N_('title.co_global'),boutique:N_('title.co_boutique'),broker:N_('title.co_broker'),hyper:N_('title.co_hyper')};
const CO_ORDER=['global','boutique','broker','hyper'];
const coName=k=>k==='boutique'?tr('title.co_boutique_n'):tr(CHARTERS[k].n);
function coHtml(){return `<label class="f" id="coLbl">${tr('title.your_company')}</label><div class="cos rkeys" role="radiogroup" aria-labelledby="coLbl">${CO_ORDER.map((k,i)=>{const on=UI.charter===k,tab=on||!own(CHARTERS,UI.charter)&&!i;
  return `<button class="co${on?' on':''}" role="radio" aria-checked="${on}" tabindex="${tab?0:-1}" data-co="${k}" data-act="coSet" data-args='{"k":"${k}"}'><b><i aria-hidden="true">${CHARTERS[k].i}</i> ${coName(k)}</b><span>${tr(CO_D[k])}</span></button>`;}).join('')}</div>`;}
// The level dial: a radio group drawn as a slider, then what the stop means, then Customise (presets and challenges).
const lvlNow=()=>own(DIFFS,UI.lvl)?UI.lvl:null;
const lvlMods=()=>UI.charter==='hyper'?UI.mods.filter(m=>m!=='rivals'):UI.mods;
function lvlHtml(){const cur=lvlNow(),at=DIFF_ORDER.indexOf(cur);
  return `<label class="f" id="lvlLbl">${tr('title.difficulty')}</label><div class="dial rkeys" id="lvlDial" role="radiogroup" aria-labelledby="lvlLbl" style="--at:${Math.max(0,at)}">${DIFF_ORDER.map((k,i)=>{const on=k===cur,tab=on||at<0&&!i;
    return `<button class="stop${on?' on':''}${i<=at?' past':''}" role="radio" aria-checked="${on}" tabindex="${tab?0:-1}" data-lvl="${k}" data-act="lvlSet" data-args='{"k":"${k}"}' aria-describedby="lvlBox"><span class="dot" aria-hidden="true"></span><b>${DIFFS[k].n}</b></button>`;}).join('')}</div>
  <div class="lvlbox" id="lvlBox" aria-live="polite">${lvlBox()}</div>
  <button class="lnk custl" data-act="lvlCustOpen" aria-expanded="${!!UI.cust}" aria-controls="lvlCust">${tr('title.customise_challenges')}</button>
  <div id="lvlCust"${UI.cust?'':' hidden'}>${custHtml()}</div>`;}
function lvlBox(){const cur=lvlNow(),pr=own(PRESETS,UI.preset)&&NORMAL_PRESETS.includes(UI.preset)?UI.preset:'oncall',P=PRESETS[pr],ms=GAME_MODS.filter(m=>lvlMods().includes(m));
  const chip=t=>`<span class="lchip">${t}</span>`;
  return `<p>${cur?`<b>${DIFFS[cur].n}.</b> ${esc(DIFFS[cur].d)}`:`<b>${tr('title.lvl_custom')}.</b> ${tr('title.lvl_custom_d')}`}</p><p class="chips">${chip(P.i+' '+esc(P.n))}${ms.length?ms.map(m=>chip(GAME_MOD_ICON[m]+' '+esc(GAME_MOD_NAME[m]))).join(''):chip(tr('title.no_challenges'))}</p>`;}
const presetWhat=k=>`${esc(PRESETS[k].d)} <span class="meta">${esc(PRESETS[k].x)}</span>`;
function custHtml(){const pr=own(PRESETS,UI.preset)&&NORMAL_PRESETS.includes(UI.preset)?UI.preset:'oncall';
  return `<label class="f">${tr('title.how_much_trouble')}</label><div class="presets">${NORMAL_PRESETS.map(k=>{const P=PRESETS[k];return `<button class="preset${k===pr?' on':''}" data-preset="${k}" data-act="presetSet" data-args='{"p":"${k}"}' aria-pressed="${k===pr}"><i aria-hidden="true">${P.i}</i><b>${P.n}</b></button>`;}).join('')}</div><p class="note" id="presetWhat">${presetWhat(pr)}</p>${modeOptionsHtml()}`;}
const MODE_OPTIONS={autarky:[GAME_MOD_ICON.autarky,GAME_MOD_NAME.autarky,tr('title.autarky_mode_desc')],geopolitics:[GAME_MOD_ICON.geopolitics,GAME_MOD_NAME.geopolitics,tr('title.geopolitics_mode_desc')],lifeline:[GAME_MOD_ICON.lifeline,GAME_MOD_NAME.lifeline,tr('title.lifeline_mode_desc')],optics:[GAME_MOD_ICON.optics,GAME_MOD_NAME.optics,tr('title.optics_mode_desc')],outcast:[GAME_MOD_ICON.outcast,GAME_MOD_NAME.outcast,tr('title.outcast_mode_desc')],perseverance:[GAME_MOD_ICON.perseverance,GAME_MOD_NAME.perseverance,tr('title.perseverance_mode_desc')],rivals:[GAME_MOD_ICON.rivals,GAME_MOD_NAME.rivals,tr('title.rivals_mode_desc')]};
function modeOptionsHtml(){return `<div class="add-options"><p class="f" id="challengeOptionsLabel">${tr('title.challenge_options')}</p>${GAME_MODS.map(id=>{const [icon,name,desc]=MODE_OPTIONS[id],on=UI.mods.includes(id);
  return `<div class="add-opt${on?' on':''}"><i aria-hidden="true">${icon}</i><div class="add-opt-text"><b id="modeName-${id}">${name}</b><span id="modeDesc-${id}">${desc}</span></div><button class="fs-tog" data-act="modeToggle" data-args='{"id":"${id}"}' data-mode-id="${id}" role="switch" aria-checked="${on}" aria-labelledby="modeName-${id}" aria-describedby="modeDesc-${id}"><span aria-hidden="true"></span></button></div>`;}).join('')}</div>`;}
// A level sets the preset and the challenges; Customise changes them, and the dial follows (Custom when no level fits).
function lvlApply(k){if(!own(DIFFS,k))return;UI.lvl=k;UI.preset=DIFFS[k].p;UI.mods=DIFFS[k].m.slice();}
const lvlRefit=()=>{UI.lvl=lvlFit(own(PRESETS,UI.preset)?UI.preset:'oncall',lvlMods(),UI.charter==='hyper')||'custom';};
// Everything the dial, the box and Customise show, changed in place: the name being typed, focus and scroll stay.
function lvlPaint(){const cur=lvlNow(),at=DIFF_ORDER.indexOf(cur),d=$('lvlDial');
  if(d){d.style.setProperty('--at',Math.max(0,at));d.querySelectorAll('.stop').forEach((b,i)=>{const on=b.dataset.lvl===cur;b.classList.toggle('on',on);b.classList.toggle('past',i<=at);b.setAttribute('aria-checked',on);b.tabIndex=on||at<0&&!i?0:-1;});}
  const x=$('lvlBox');if(x)x.innerHTML=lvlBox();
  const pr=own(PRESETS,UI.preset)&&NORMAL_PRESETS.includes(UI.preset)?UI.preset:'oncall';
  document.querySelectorAll('.preset').forEach(b=>{b.classList.toggle('on',b.dataset.preset===pr);b.setAttribute('aria-pressed',b.dataset.preset===pr);});const w=$('presetWhat');if(w)w.innerHTML=presetWhat(pr);
  document.querySelectorAll('[data-mode-id]').forEach(b=>{const on=UI.mods.includes(b.dataset.modeId);b.setAttribute('aria-checked',on);b.closest('.add-opt').classList.toggle('on',on);});
  const n=$('fsMods');if(n)n.hidden=!UI.mods.length;fsPaint();homeRefresh();}
function modeToggle(id){if(!GAME_MODS.includes(id))return;UI.mods=UI.mods.includes(id)?UI.mods.filter(m=>m!==id):UI.mods.concat(id);lvlRefit();lvlPaint();}
// Arrow keys, Home and End move through a radio group (the company tiles, the level dial), as in any radio group.
function radKeys(e){const g=e.currentTarget,rs=[...g.querySelectorAll('[role=radio]')],i=rs.indexOf(document.activeElement);if(i<0)return;
  const j={ArrowRight:i+1,ArrowDown:i+1,ArrowLeft:i-1,ArrowUp:i-1,Home:0,End:rs.length-1}[e.key];if(j===undefined)return;e.preventDefault();
  const r=rs[(j+rs.length)%rs.length];r.click();r.focus();}
// The Play with others box under the links: shown while its switch is on (an invite, the remembered choice), or asked for.
function fsWrapShow(){if(UI.fs&&UI.fs.on)UI.fsOpen=true;const w=$('fsWrap'),l=$('fsLnk');if(w)w.hidden=!UI.fsOpen;if(l){l.setAttribute('aria-expanded',!!UI.fsOpen);l.hidden=!fsCan();}}
// The sandbox: a small sheet with its chaos dial, from the link under Start.
function sbHtml(){const ch=own(CHAOS,UI.sbChaos)?UI.sbChaos:'none';
  return `<div class="eyebrow">${esc(UI.nm||'')}</div><h2 style="font-size:28px">🏖️ ${tr('common.sandbox')}</h2><p class="tagline">${tr('title.a_billion_dollars_and_every_toy')}</p>
  <label class="f">${tr('title.chaos_in_your_sandbox')}</label><div class="chaos">${Object.entries(CHAOS).map(([k,C])=>`<button class="chs${k===ch?' on':''}" data-chaos="${k}" data-act="chaosSet" data-args='{"c":"${k}"}' aria-pressed="${k===ch}"><i aria-hidden="true">${C.i}</i><b>${C.n}</b><span>${C.d}</span></button>`).join('')}</div>
  <div class="btns" style="margin-top:14px">${btn(tr('common.start_building'),'start',{},'pink big')}${btn(tr('common.back'),'sbBack',{},'ghost')}</div>`;}
