Object.assign(ACT,{
 randomName:()=>{const input=$('nmIn');if(input)input.value=UI.nm=randomNetworkName(input.value);},
 start:()=>{if(UI.asnTxt&&!asnOk(+UI.asnTxt)){toast(tr('title.asn_not_usable'),'bad');if(UI.tstep!=='home')showTitle();const i=$('asnIn');if(i){i.classList.add('bad');i.focus();}return;}const nm=(($('nmIn')&&$('nmIn').value)||UI.nm||randomNetworkName()).slice(0,24),home=homeOk(UI.startCity)?UI.startCity:'fra';
   const fed=fsChoice();// "Play with others": a node URL, false or undefined; it never stops the start
   if(UI.mode==='sandbox'){beginGame(nm,home,{mode:'sandbox',rules:{chaos:own(CHAOS,UI.sbChaos)?UI.sbChaos:'none'}});return;}
   // Picked on the title (UI.tco): the company is signed at start and the level stored. Without it, the classic start.
   const pr=NORMAL_PRESETS.includes(UI.preset)?UI.preset:'oncall',ch=own(CHARTERS,UI.tco)?UI.tco:undefined,mods=UI.mods.filter(m=>ch!=='hyper'||m!=='rivals'),level=ch?diffOf(pr,mods,ch):undefined;
   if(ch)tMem({c:ch,l:level,h:home,p:pr,m:mods});
   beginGame(nm,home,{mode:'normal',preset:pr,rules:{mods,level},charter:ch,fed});},
 // The title's steps and their choices; choices toggle in place, so nothing typed or picked is lost.
 titleStep:({s})=>{if(['home','co','lvl','sb'].includes(s))titleStep(s);},
 titleCo:({k})=>{if(!own(CHARTERS,k))return;UI.tco=k;document.querySelectorAll('.tco').forEach(b=>{const on=b.dataset.co===k;b.classList.toggle('on',on);b.setAttribute('aria-checked',on);});},
 titleLv:({l})=>{if(l==='custom')tCustom();else if(own(DIFF,l))tLvl(l);else return;tPaint();},
 modeSet:({m})=>{if(m!=='sandbox'&&m!=='normal')return;UI.mode=m;homeRefresh();},
 modeToggle:({id})=>{if(S)return;modeToggle(id);},
 presetSet:({p})=>{if(!NORMAL_PRESETS.includes(p))return;UI.preset=p;UI.mode='normal';},
 chaosSet:({c})=>{if(!own(CHAOS,c))return;UI.sbChaos=c;UI.mode='sandbox';document.querySelectorAll('.chs').forEach(b=>b.classList.toggle('on',b.dataset.chaos===c));},
 // Puzzles live in their own module; until it ships, the door says so.
 puzzleDoor:()=>{UI.nm=(($('nmIn')&&$('nmIn').value)||UI.nm||randomNetworkName()).slice(0,24);if(typeof ACT.puzzleMenu==='function')ACT.puzzleMenu();else toast(tr('title.puzzles_are_coming_soon'),'goal');},
 scenarios:()=>{UI.nm=(($('nmIn')&&$('nmIn').value)||UI.nm||(S&&S.name)||randomNetworkName()).slice(0,24);scenarioModal();},
 startScn:({id})=>{const sc=SCN.find(x=>x.id===id);if(!sc)return;beginGame(UI.nm||(S&&S.name)||randomNetworkName(),sc.city,{scn:sc});},
 // The published weekly scenario when it came, else the in-browser one.
 wsShare:()=>{if(!S||!S.scn||!S.scn.wk||!S.scn.done)return;const t=wsShareText(),copied=()=>toast(tr('puzzles.copied_paste_it_anywhere',{t:esc(t)}),'good');
   if(navigator.share&&isPhone()){navigator.share({text:t}).catch(()=>{});return;}try{navigator.clipboard.writeText(t).then(copied,()=>toast(esc(t),''));}catch(e){toast(esc(t),'');}track('wkscn_share');},
 startWeekly:()=>{const nm=UI.nm||(S&&S.name)||randomNetworkName();if(wsBegin(wsDef(),nm))return;const o=wsLoad();o.go[pzWeekKey(new Date())]=1;wsStore(o);const wk=weekly();beginGame(UI.nm||(S&&S.name)||randomNetworkName(),wk.city,{scn:wk,seed:wk.seed});},
 pickStart:({city})=>{if(!homeOk(city))return;UI.startCity=city;const s=$('homeSel');if(s)s.value=city;const w=$('homeWhat');if(w)w.innerHTML=homeWhat();},
 pickHome:({v})=>{if(v)ACT.pickStart({city:v});else ACT.pickStart({city:'fra'});},
 // Delete this window's network and go back to the title (the other networks stay).
 newgame:()=>{if(pzOn())pzLeave();const id=UI.slot;if(id){slotDrop(id);slotFree(id);}gameClear();showTitle();},
 keepPlaying:()=>{closeModal();},
 exportSave:()=>exportSave(),
 importPick:()=>{let f=$('importIn');if(!f){f=document.createElement('input');f.type='file';f.accept='.json,.txt,application/json,text/plain';f.id='importIn';f.hidden=true;document.body.appendChild(f);f.addEventListener('change',()=>{importFile(f.files[0]);f.value='';});}f.click();},
 importGo:()=>{const s0=UI.importing;if(!s0)return;UI.importing=null;const prev=S;let nx;try{nx=migrate(JSON.parse(JSON.stringify(s0)));}catch(e){nx=null;}if(nx&&pzOn())pzLeave();const was=S;
   // An import is a new network next to the others: the one playing here is saved and kept.
   try{if(!nx)throw 0;S=nx;compute();checkGoals();}catch(e){S=was;if(S)compute();renderAll();toast(tr('game_and_settings.import_failed_that_save_is_damaged'),'bad');sfx('err');return;}UI.confirm=null;$('bankBox').hidden=true;$('dash').hidden=true;UI.started=true;UI.sel=null;setSpeed(S.uiSpeed===undefined?1:S.uiSpeed);if(S.cam&&isFinite(S.cam.x))Object.assign(cam,S.cam);else{const h=CITY[S.home];if(h){cam.x=h.x;cam.y=h.y;}}closeModal();$('modal').hidden=true;{const im=S;S=was;slotLeave();S=im;}slotNew();delete S.sv;compute();renderAll();save(true);toast(tr('game_and_settings.welcome_back_name_imported_and_saved',{name:esc(S.name)}),'good');sfx('coin');track('game_import');},
 // Sound lives in the menu (one tap, phones too): the tile shows what it is now, and flips in place.
 // (soundTile is a function declaration below, so ACT.mute in an earlier file can call it.)
 menu:()=>{if(!S||!UI.started){showTitle();return;}if(pzOn()){pzMenu();return;}openModal(`<div style="display:flex;align-items:center"><div><div class="eyebrow">AS${S.asn} · ${esc(dateStr(S.day))} · ${tierLabel()}</div><h2 style="font-size:28px">${esc(S.name)} <button class="thb rn" data-act="rename" aria-label="${tr('slots.rename_your_network')}">✏️</button></h2></div><button class="x" data-act="closeModal" aria-label="${tr('common.close')}">×</button></div>
  ${saveFailing()?`<p class="why">${saveFailMsg()}</p>`:`<p class="tagline">${tr('game_and_settings.your_game_saves_itself_every_few')}</p>`}
  <div class="menu-list">
   ${btn(tr('common.back_to_the_map'),'closeModal',{},'pink big')}${saveFailing()?btn(tr('common.export_save'),'exportSave',{},'pink'):''}${saveFailing()&&UI.saveFail.full&&slotOthers().length?btn(tr('slots.free_up_space'),'slotSpace',{},'pink'):''}
  </div>
  <div class="menu-tiles">${[['🗂️',tr('slots.your_networks'),'toTitle'],['🧩',tr('puzzles.puzzles'),'puzzleMenu'],['🏆',tr('common.scenarios'),'scenarios'],['🧑‍💻',tr('ops.standing_orders'),'opsOpen'],['🧰',tr('utilities.title'),'utilities'],['📸',tr('common.share'),'share'],['⚙️',tr('common.settings'),'settings'],...fuMenuTile(),['❓',tr('common.how_to_play'),'help'],...(saveFailing()?[]:[['💾',tr('common.export_save'),'exportSave']])].map(([i,l,a])=>`<button class="mtile" data-act="${a}"><i aria-hidden="true">${i}</i><span>${l}</span></button>`).join('')}${soundTile()}${LIVE?'':`<button class="mtile hide-sm" data-act="nocWindow" title="${tr('noc.open_in_its_own_window')}"><i aria-hidden="true">🖥️</i><span>${tr('menu.noc_in_its_own_window')}</span></button>`}</div>
  <p class="menu-links">${[[tr('common.import_a_save'),'importPick'],[tr('transfer.send_to_another_device'),'xfer'],RELEASE_NOTES.length?[tr('common.what_s_new_in_v',{v:esc(APP_VERSION)}),'whatsNewShow']:null,[tr('common.start_a_new_network'),'resetAsk']].filter(Boolean).map(([l,a])=>`<button class="lnk" data-act="${a}">${l}</button>`).join(' · ')}</p>
  </div><div class="menu-plugs${LIVE?'':' three'}">${LIVE?`<a class="mplug" href="${SIGNAL}" target="_blank" rel="noopener">💬 ${tr('modal_and_names.join_the_noc_chat')} →</a><a class="mplug" href="${ISSUES}" target="_blank" rel="noopener">🐛 ${tr('modal_and_names.found_a_bug_or_have_an')} →</a>`:`<a class="mplug" href="${SIGNAL}" target="_blank" rel="noopener"><i aria-hidden="true">💬</i>${tr('modal_and_names.join_the_noc_chat')}</a><a class="mplug" href="${ISSUES}" target="_blank" rel="noopener"><i aria-hidden="true">🐛</i>${tr('modal_and_names.found_a_bug_or_have_an')}</a><a class="mplug asplug" href="${APP_STORE}" target="_blank" rel="noopener"><img src="icon-192.png" alt="" width="26" height="26">${tr('title.iphone_and_ipad_app')}</a>`}</div>`);},
 settings:()=>{UI.setOpen=true;openModal(settingsHtml());},
 settingsClose:()=>{UI.setOpen=false;if(!S||!UI.started)showTitle();else closeModal();},
 prefSet:({v})=>{const [k,b]=String(v).split(':');if(!own(PREF_DEF,k))return;setPref(k,b==='1');UI.drawnAt=0;sfx('click');refreshSettings();},
 // Notifications: f folds the topics open, p:preset, c:topic:level, z:topic (pause on trouble), m:topic (only log these,
 // from the toast itself: its toasts go, and an Undo puts the topic back as it was).
 ncSet:({v})=>{const [t,c,l]=String(v).split(':');
   if(t==='f')UI.ncOpen=!UI.ncOpen;
   else if(t==='p'&&own(NC_PRE,c)){PREFS.np=c;delete PREFS.nc;prefSave();}
   else if(t==='c'&&NCATS.includes(c))ncSetLevel(c,+l);
   else if(t==='z'&&NCATS.includes(c)){const z=!ncPause(c);PREFS.npz=PREFS.npz&&typeof PREFS.npz==='object'?PREFS.npz:{};PREFS.npz[c]=z;prefSave();}
   else if(t==='m'&&NCATS.includes(c)){const was=ncLevel(c);ncSetLevel(c,0);for(const e of document.querySelectorAll('#toasts .toast'))if(e.dataset.cat===c)toastDrop(e);
     toastShow(tr('toasts.nc_muted',{topic:esc(ncName(c))}),'',[{l:'↶ '+tr('puzzles.undo'),act:'ncSet',args:{v:'c:'+c+':'+was}}],null,6000);}
   else return;
   sfx('click');refreshSettings();},
 vpSet:({v})=>{diagOn(v==='on');refreshSettings();},
 resetAsk:()=>openModal(`<h2 style="font-size:26px">${tr('game_and_settings.start_a_new_network')}</h2><p class="tagline">${tr('game_and_settings.name_and_everything_it_owns_will',{name:esc(S?S.name:tr('common.your_network'))})}</p><div class="btns">${btn(tr('game_and_settings.delete_and_start_over'),'newgame',{},'red big')}${btn(tr('common.keep_playing'),'closeModal',{},'ghost big')}</div>`),
 whatsNewShow:()=>whatsNew(true,true),
 updateNow:()=>{save(true);location.reload();},
 updateLater:()=>{$('update').hidden=true;UI.updLater=Date.now();},
 // The app's update is in the App Store: its page opens there (the app hands links that leave the game to iOS).
 appStoreOpen:()=>{if(UI.asUrl){save(true);window.open(UI.asUrl,'_blank','noopener');}$('update').hidden=true;},
 helpClose:()=>{if(UI.started)closeModal();else showTitle();},
});
function soundTile(){return `<button class="mtile snd${UI.muted?' off':''}" data-act="mute" aria-pressed="${!UI.muted}"><i aria-hidden="true">${UI.muted?'🔇':'🔊'}</i><span>${tr('common.sound')} <b class="mst">${UI.muted?tr('common.off'):tr('common.on')}</b></span></button>`;}
