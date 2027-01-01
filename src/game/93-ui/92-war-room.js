/* ---------- Scrub Shift: the War Room (85-incidents/15-17-scrub-shift*.js, docs/scrub-shift.md) ----------
   A panel over the map on a wide screen (the map stays visible beside it, its ingress POPs glowing), a full-height sheet
   on a phone that drops to a peek of its header so the map shows. Rebuilt from state every war-room second (UI.panelsDue)
   and after every action, patched in place (morph). Only the pane on show is worked out: nothing at all without a fight.
   UI state, never saved: wrOpen, wrTab (the fight), wrPane, wrFld/wrPt/wrUnit (the traffic view), wrB (the rule being
   built: places w, action a, limit v, matches m), wrPeek (phone), wrArm (hand-over asked), wrTutOff, wrMsg. */
const WR_PANES=['traffic','rules','con','chat'];
const WR_PANE_L={traffic:N_('wr.pane_traffic'),rules:N_('wr.pane_rules'),con:N_('wr.pane_console'),chat:N_('wr.pane_chat')};
const WR_PANE_I={traffic:'📊',rules:'🛡️',con:'⌨️',chat:'💬'};
// The attacker's handle, the same for a fight every time it is shown. Puns, never anyone real.
const WR_HANDLES=['xX_PacketPuncher_Xx','SYNdicate','AmpliFriend','DDoSaurus_Rex','UDPeasy','l4g_l0rd','KettleKommander','FloodFather','Captain_Backscatter','RefleXXor','ping_of_meh','BotnetBarbara','TheFragmentalist','NTPete'];
const wrHandle=f=>WR_HANDLES[wrHash('h'+f.id)%WR_HANDLES.length];
const WR_MOOD={angry:['😤',N_('wr.mood_angry')],smug:['😏',N_('wr.mood_smug')],busy:['🤔',N_('wr.mood_busy')],gone:['💤',N_('wr.mood_gone')]};
const WR_WHO={atk:'🦹',boss:'👔',sales:'📈',intern:'🐣'};
const WR_WHO_L={boss:N_('wr.who_boss'),sales:N_('wr.who_sales'),intern:N_('wr.who_intern')};
// What some values of a field mean, under the value in the traffic breakdown.
const WR_PORT_L={'-':N_('wr.val_no_port'),eph:N_('wr.val_eph'),rand:N_('wr.val_rand')};
const WR_VAL_L={sport:WR_PORT_L,dport:WR_PORT_L,src:{refl:N_('wr.src_refl'),spoof:N_('wr.src_spoof'),home:N_('wr.src_home'),host:N_('wr.src_host'),subs:N_('wr.src_subs'),resolv:N_('wr.src_resolv'),ntp:N_('wr.src_ntp'),cdn:N_('wr.src_cdn'),gamers:N_('wr.src_gamers')},
  geo:{eu:N_('wr.geo_eu'),am:N_('wr.geo_am'),ap:N_('wr.geo_ap')}};
// Small amounts read in Mbps: a rule hitting 4 Mbps of real DNS answers matters, and "0.0 Gbps" would hide it.
const wrG=g=>!(g>1e-6)?'0':g>0&&g<0.995?(g*1000>=9.95?Math.round(g*1000):(g*1000).toFixed(g*1000>=0.995?1:2))+' Mbps':fmtG(Math.max(0,g));
const wrAmt=(x,unit)=>unit==='pps'?(x/1e6).toFixed(x>=1e7?0:2)+' Mpps':wrG(x);
const wrMS=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
const wrB=()=>UI.wrB||(UI.wrB={w:[],a:'drop',v:100,m:[]});
const wrCityNm=c=>CITY[c]?CITY[c].name:c;
// Whether the game's clock stands, and with it the fight: 'go' when a tap on play would start it again (the game is
// paused), true when something else holds it (a window open, the NOC window's game paused or gone), else false.
// noc: drawn in the NOC window, which knows only what the game sends (NOC.speed).
const wrFrozen=noc=>noc?(!NOC.speed||NOC.gone?true:false):S&&S.lost?true:!UI.speed?'go':modalStops()?true:false;
// The fight on show.
const wrShown=()=>wrActive()?(wrFight(UI.wrTab)||S.wr.f[0]):null;
function wrRender(){if(NOC.win){nwWarDraw();return;}const el=$('wrBox'),pl=$('wrPill');if(!el||!pl)return;
  const on=!!(S&&UI.started&&wrActive());
  wrPmCheck();
  if(!on){if(!el.hidden){el.hidden=true;UI._wrh=null;document.body.classList.remove('wr-open');}if(!pl.hidden)pl.hidden=true;return;}
  // A new fight opens the War Room on a wide screen; on a phone the pager toast does.
  const seen=UI.wrSeen||(UI.wrSeen=new Set());for(const f of S.wr.f)if(!seen.has(f.id)){seen.add(f.id);if(!isPhone()&&!UI.wrOpen){UI.wrOpen=true;UI.wrPanTo=f.id;}}
  const f=wrShown();UI.wrTab=f.id;
  if(!UI.wrOpen){el.hidden=true;document.body.classList.remove('wr-open');const s=wrStatus(f),h=`<span class="wrp-i" aria-hidden="true">🚨</span><b>${tr('wr.btn_open')}</b><span class="wrp-s">${pct(s.tf)} · ${wrMS(s.left)}</span>`;
    if(pl.hidden)pl.hidden=false;if(UI._wrph!==h){UI._wrph=h;pl.innerHTML=h;}return;}
  if(!pl.hidden)pl.hidden=true;
  const ph=isPhone();el.classList.toggle('peek',ph&&!!UI.wrPeek);document.body.classList.add('wr-open');
  const h=wrHtml(f,ph);if(el.hidden){el.hidden=false;UI._wrh=null;}
  if(h!==UI._wrh){UI._wrh=h;morph(el,h);wrAfterDraw(el,f);}
  if(UI.wrPanTo){const g=wrFight(UI.wrPanTo);UI.wrPanTo=null;if(g)wrPan(g,el);}}
// The console sticks to its newest line; the input keeps focus across a re-render (morph keeps the node).
function wrAfterDraw(el,f){const c=el.querySelector('.wrcon');if(c){const n=(UI.wrCon||[]).length;if(n!==UI._wrConN){UI._wrConN=n;c.scrollTop=c.scrollHeight;}}}
// Moves the map so the POPs the flood enters at sit in the part of the map the War Room leaves free: beside it on a wide
// screen or a phone on its side, above it when a phone's sheet is down to its peek.
function wrPan(f,el){const cs=[...new Set(f.x.ex.map(e=>e.c).concat([f.tc]))].filter(c=>CITY[c]);if(!cs.length)return;const T=CITY[f.tc]||CITY[cs[0]];
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;for(const c of cs){const C=CITY[c],x=T.x+wrapDx(T.x,C.x);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,C.y);y1=Math.max(y1,C.y);}
  const box=el.getBoundingClientRect(),side=box.left>innerWidth*0.3,lft=id=>{const L=$(id),r=L&&!L.hidden?L.getBoundingClientRect():null;return r&&r.width>0&&r.right<innerWidth/2?r.right:0;};
  const l=side?Math.max(lft('left'),lft('tabbar')):0,r=side?box.left:innerWidth,t=side?(isPhone()?20:80):70,b=side?innerHeight:box.top,vw=r-l-40,vh=b-t-40;if(vw<120||vh<100)return;
  cam.z=clamp(Math.min(vw/Math.max(60,x1-x0+120),vh/Math.max(60,y1-y0+120)),0.6,3);cam.x=(x0+x1)/2-((l+r)/2-innerWidth/2)/cam.z;cam.y=(y0+y1)/2-((t+b)/2-innerHeight/2)/cam.z;}
// noc: drawn in the NOC window (94-dashboard/94-noc-war-room.js), which has nothing to hide it to.
function wrHtml(f,ph,noc){const s=wrStatus(f),pane=WR_PANES.includes(UI.wrPane)?UI.wrPane:'traffic',W=S.wr,vec=wrNowNm(f),mood=WR_MOOD[f.at.e===0&&!f.at.gone&&f.t<f.at.nx?'busy':s.mood]||WR_MOOD.busy;
  const a=ddosAll().find(x=>x.id===f.id),who=a?ddosWho(a):f.tgt,bad=v=>v<0.6?'bad':v<0.9?'warn':'ok';
  let h=ph?`<button class="wrgrab" data-act="wrSheet" data-args="{}" aria-label="${esc(UI.wrPeek?tr('wr.sheet_up'):tr('wr.sheet_down'))}"><i aria-hidden="true"></i></button>`:'';
  // Several fights at once: one tab each. The strip is always there (empty with one fight), so a second fight starting or
  // ending does not shift what follows it and morph() keeps the console's input, its text and its focus.
  h+=`<div class="wrfights"${W.f.length>1?'':' hidden'}>${W.f.length<2?'':W.f.map(g=>{const t=wrStatus(g);const ag=ddosAll().find(x=>x.id===g.id),nm=ag?ddosWho(ag):g.tgt,vn=wrNowNm(g);
    // Named by whom it hits: two fights of one vector read the same by vector.
    return `<button class="wrfight${g===f?' on':''}" data-act="wrFocus" data-args="${esc(JSON.stringify({id:g.id}))}" aria-pressed="${g===f}" title="${esc(nm+' · '+vn)}"><b>${esc(nm)}</b> <span class="${bad(t.tf)}">${pct(t.tf)}</span></button>`;}).join('')}</div>`;
  // A phone gets one dense header: the speed is one button that cycles (paused, 1×, 2×, 4×), the hand-over a moon beside it.
  // When the game's own clock stands (paused, a window open, the NOC window's game paused) the fight stands too, and says
  // so instead of showing a clock that runs (a wide screen keeps the War Room's own clock beside it, dimmed, to set for
  // later; a phone has room for one); an agent's clock (UI.clockLocked) is not the player's to pause.
  const sl=W.pz?tr('wr.speed_paused'):tr('wr.speed_tap',{s:W.spd+'×'}),fz=wrFrozen(noc),gp=tr('wr.game_paused'),
    gpH=!fz?'':fz==='go'&&!UI.clockLocked?btn('▶ '+(ph?'':gp),'speed',{v:UI.lastSpeed||1},'pink sm wrgp',false,tr('wr.game_paused_tap'),` aria-label="${esc(tr('wr.game_paused_tap'))}"`)
      :`<span class="wrgp" title="${esc(gp)}" role="status"><span aria-hidden="true">❚❚</span> <span class="wrgpl">${gp}</span></span>`,
    clk=gpH+(fz&&ph?'':UI.clockLocked?''
    :ph?btn(W.pz?'❚❚':W.spd+'×',W.pz||W.spd<4?'wrSpeed':'wrPause',W.pz?{v:1}:W.spd<4?{v:W.spd*2}:{},(W.pz?'ghost':'pink')+' sm wrspd',false,sl,` aria-label="${esc(sl)}"`)
    :`<span class="wrclk${fz?' fz':''}">`+btn(W.pz?'▶':'❚❚','wrPause',{},'ghost sm wrpz',false,W.pz?tr('common.play'):tr('common.pause'),` aria-label="${esc(W.pz?tr('common.play'):tr('common.pause'))}"`)+[1,2,4].map(v=>segB(v+'×','wrSpeed',{v},W.spd===v)).join('')+'</span>');
  h+=`<div class="wrhead"><div class="wrtitle"><div class="grow"><div class="eyebrow">🧽 ${fz&&ph?`<span class="wrgpe">${gp}</span> · `:''}${ph?'':tr('wr.war_room')+' · '}${esc(vec)}${f.cp?' · '+tr('ddos.carpet'):''}</div><h3>${esc(who)}</h3></div>`
    +`<div class="wrctl">${clk}${ph?btn('🌙','wrArm',{on:!UI.wrArm},'ghost sm',false,tr('wr.handover'),` aria-label="${esc(tr('wr.handover'))}" aria-pressed="${!!UI.wrArm}"`):''}`
    +`${noc?'':btn('🙈','wrClose',{},'ghost sm',false,tr('wr.hide'),` aria-label="${esc(tr('wr.hide'))}"`)}</div></div>`;
  h+=`<div class="wrstats">`
    +`<div class="wrst"><span class="lbl">${tr('wr.st_flood')}</span><b class="num">${wrG(s.g)}</b></div>`
    +`<div class="wrst ${bad(s.tf)}"><span class="lbl">${tr('wr.st_target')}</span><b class="num">${pct(s.tf)}</b><small>${tr('wr.st_avg',{p:pct(s.avail)})}</small></div>`
    +`<div class="wrst ${s.col>0.004?'bad':s.col>0.001?'warn':'ok'}"><span class="lbl">${tr('wr.st_collateral')}</span><b class="num">${(s.col*100).toFixed(s.col<0.1?2:1)}%</b></div>`
    +`<div class="wrst"><span class="lbl">${tr('wr.st_time')}</span><b class="num">${wrMS(s.t)}</b><small>${tr('wr.st_left',{t:wrMS(s.left)})}</small></div>`
    +`<div class="wrst wratk" title="${esc(tr('wr.st_attacker')+': '+tr(mood[1]))}"><span class="lbl">${tr('wr.st_attacker')}</span><b>${mood[0]}<span class="wrmt"> ${tr(mood[1])}</span></b><small>${esc(wrHandle(f))}</small></div></div>`;
  // The newest line of the chat, so a change of tactics is seen from any pane.
  // A tap on it opens the chat.
  const last=f.log[f.log.length-1];if(last)h+=`<button class="wrtick ${last.k}" data-act="wrPane" data-args='{"p":"chat"}' title="${esc(tr('wr.pane_chat'))}"><span><span aria-hidden="true">${WR_WHO[last.k]||'🦹'}</span> ${esc(tr(last.l))}</span></button>`;
  h+=`</div>`;
  // On a phone the lesson sits in the tab's content, one line until tapped, so the tab keeps its height.
  const tut=f.tut&&!UI.wrTutOff;if(tut&&!ph)h+=wrTutStrip(f,false);
  const unread=Math.max(0,f.log.length-((UI.wrLogSeen||{})[f.id]||0));
  h+=`<div class="tabs wrtabs" role="tablist">${WR_PANES.map(p=>`<button class="${p===pane?'on':''}" data-act="wrPane" data-args='${JSON.stringify({p})}' role="tab" aria-selected="${p===pane}"><span aria-hidden="true">${WR_PANE_I[p]}</span>&nbsp;<span class="tl">${tr(WR_PANE_L[p])}</span>${p==='rules'&&wrRules().length?`<span class="cnt">${wrRules().length}</span>`:''}${p==='chat'&&unread&&pane!=='chat'?`<span class="cnt red">${unread}</span>`:''}</button>`).join('')}</div>`;
  h+=`<div class="wrbody scroll">${tut&&ph?wrTutStrip(f,true):''}${!tut&&(pane==='traffic'||pane==='rules')?wrClueHtml(f):''}${pane==='rules'?wrRulesPane(f):pane==='con'?wrConPane(f):pane==='chat'?wrChatPane(f):wrTrafficPane(f)}</div>`;
  // On a phone the hand-over is the moon in the header: the footer shows only to confirm it.
  if(!ph||UI.wrArm)h+=`<div class="wrfoot">${UI.wrArm?`<div class="wrarm"><p>${tr('wr.handover_warn')}</p><div class="btns">${btn(tr('wr.handover_go'),'wrClose',{id:f.id,handover:true},'pink sm')}${btn(tr('wr.keep_fighting'),'wrArm',{on:false},'ghost sm')}</div></div>`
    :btn('🌙 '+tr('wr.handover'),'wrArm',{on:true},'ghost sm')}</div>`;
  return h;}
/* ---------- the first fight's lesson: a strip of steps that follow what you do ---------- */
function wrTutStep(f){const B=wrB(),cs=[...new Set(f.x.ex.map(e=>e.c))],R2=wrRules();
  if(!B.m.length&&!R2.length)return 1;if(!B.w.length&&!R2.length)return 2;if(!R2.length)return 3;
  if(!cs.every(c=>R2.some(r=>r.w==='edge:'+c))&&wrStatus(f).tf<0.9)return 4;return 5;}
const WR_TUT=[N_('wr.tut_1'),N_('wr.tut_2'),N_('wr.tut_3'),N_('wr.tut_4'),N_('wr.tut_5')];
// On a phone its text is one line, whole while it has focus (a tap; a tap elsewhere folds it again).
function wrTutStrip(f,ph){const k=wrTutStep(f),cs=[...new Set(f.x.ex.map(e=>e.c))].map(wrCityNm).join(', '),t=tr(WR_TUT[k-1],{cities:esc(cs)});
  const go=k===1&&UI.wrPane!=='traffic'?btn(tr('wr.pane_traffic'),'wrPane',{p:'traffic'},'sm'):(k===2||k===3)&&UI.wrPane!=='rules'?btn(tr('wr.pane_rules'),'wrPane',{p:'rules'},'sm'):'';
  return `<div class="wrtut${ph?' ph':''}"><span class="wrtut-n">${k}/5</span><div class="grow${ph?' wrtut-t" tabindex="0':''}">${t}</div>${go}${btn('×','wrTutOff',{},'ghost sm',false,tr('common.close'),` aria-label="${esc(tr('common.close'))}"`)}</div>`;}
// After the lesson: what the flood is doing now, which field shows it and where a filter would help.
function wrClueHtml(f){const c=wrClue(f);if(!c)return '';
  return `<div class="wrclue${c.ok?' ok':''}"><p><span aria-hidden="true">${c.ok?'✅':'🔎'}</span> <span>${esc(c.what)}${c.fld?` ${btn(tr('wr.clue_look',{f:c.fld}),'wrField',{f:c.fld},'ghost sm')}`:''}</span></p>${c.where?`<p><span aria-hidden="true">📍</span> <span>${esc(c.where)}</span></p>`:''}</div>`;}
/* ---------- Traffic: what arrives where, by any field; tap a value to match on it ---------- */
function wrPtName(p){return p.k==='net'?tr('wr.pt_net'):p.k==='exit'?esc(p.nm):p.k==='edge'?tr('wr.pt_edge',{city:esc(wrCityNm(p.c))}):p.k==='scrub'?tr('wr.pt_scrub'):tr('wr.pt_target');}
function wrFields(f){const l7=f.cs.some(c=>c.l7&&c.g>0);return WR_FIELDS.filter(x=>l7||!['path','ua','rate'].includes(x));}
function wrTrafficPane(f){const P=wrPoints(f),pt=P.some(p=>p.id===UI.wrPt&&(p.k!=='scrub'||p.c))?UI.wrPt:'target',fs=wrFields(f),fld=fs.includes(UI.wrFld)?UI.wrFld:'sport',u=UI.wrUnit==='pps'?'pps':'bps',B=wrB();
  let h=`<div class="wrsec"><div class="wrlbl">${tr('wr.look_at')}</div><div class="wrchips wrscr">`+P.filter(p=>p.k!=='scrub'||p.c).map(p=>{const full=p.k==='exit'&&p.fac<0.97;
    return `<button class="wrchip${p.id===pt?' on':''}${full?' full':''}" data-act="wrPoint" data-args="${esc(JSON.stringify({p:p.id}))}" aria-pressed="${p.id===pt}">${wrPtName(p)}<small>${wrG(p.g)}${full?' · '+tr('wr.full'):''}</small></button>`;}).join('')+`</div></div>`;
  h+=`<div class="wrsec"><div class="wrlbl">${tr('wr.by_field')} <span class="wrunit">${segB('bps','wrUnit',{u:'bps'},u==='bps')}${segB('pps','wrUnit',{u:'pps'},u==='pps')}</span></div><div class="wrchips mono">`+fs.map(x=>`<button class="wrchip${x===fld?' on':''}" data-act="wrField" data-args='${JSON.stringify({f:x})}' aria-pressed="${x===fld}">${x}</button>`).join('')+`</div></div>`;
  const rows=wrTop(f,fld,pt,u),have=new Set(B.m),seeAt=wrKindOf(pt==='scrub'?'scrub':'edge');
  h+=`<div class="wrtop">`;
  if(!rows.length)h+=`<p class="empty">${tr('wr.nothing_here')}</p>`;
  for(const x of rows){const on=x.insert&&x.insert.split(' ').every(t=>have.has(t)),dl=WR_VAL_L[fld]&&WR_VAL_L[fld][x.v],odd=x.usual!==null&&x.share>=0.05&&x.amount>3*x.usual;
    h+=`<button class="wrrow${on?' on':''}${odd?' odd':''}" data-act="wrTap" data-args="${esc(JSON.stringify({ins:x.insert||''}))}"${x.insert?'':' disabled'}><span class="wrv"><b class="mono">${esc(x.v)}</b>${dl?`<small>${tr(dl)}</small>`:''}${x.usual===null?'':`<small class="wrus">${odd?'▲ ':''}${tr('wr.usual',{g:wrAmt(x.usual,u)})}</small>`}</span>`
      +`<span class="wrbar"><i style="width:${(x.share*100).toFixed(1)}%"></i></span><span class="wra num">${wrAmt(x.amount,u)}<small>${(x.share*100).toFixed(1)}%</small></span><span class="wradd" aria-hidden="true">${on?'✓':'+'}</span></button>`;}
  h+=`</div>`;
  if(!WR_SEE[seeAt].includes(fld))h+=`<p class="wrnote">${WR_SEE.scrub.includes(fld)?tr('wr.field_scrub_only',{f:fld}):tr('wr.field_host_only',{f:fld})}</p>`;
  h+=`<p class="wrnote">${tr('wr.tap_hint')}</p>`;
  if(B.m.length)h+=`<div class="wrmini"><div class="wrmatch mono">${B.m.map(m=>esc(m)).join(' ')}</div>${btn(tr('wr.build_rule')+' →','wrPane',{p:'rules'},'pink sm')}</div>`;
  h+=wrChart(f);
  // Where it comes in: the ports, how full, and who upstream sells filtering.
  const ex=P.filter(p=>p.k==='exit').sort((a,b)=>b.g-a.g);
  h+=`<div class="wrsec"><div class="wrlbl">${tr('wr.ports_in')}</div><div class="wrports">`+ex.map(p=>{const u2=p.cap>0?Math.min(1,(p.g+p.lg)/p.cap):0;
    return `<button class="wrport" data-act="wrPoint" data-args="${esc(JSON.stringify({p:p.id}))}"><span class="mono">${esc(p.nm)}</span><span class="wrpn">${esc(p.x==='t'?(NET[p.n]||{}).name||p.n:p.x==='ix'?'IX':'PNI')}${p.fs?' <span class="tag st">Flowspec</span>':''}${p.t1?` <span class="tag st">${tr('wr.ticket')}</span>`:''}</span>`
      +`<span class="bar ${barCls(u2)}"><i style="width:${(u2*100).toFixed(1)}%"></i></span><span class="num">${wrG(p.g)} / ${fmtG(p.cap)}${p.fac<0.97?` <b class="wrbad">${tr('wr.full')}</b>`:''}</span></button>`;}).join('');
  // Diverted, it comes in at the scrubbing centers instead: how full each one is. A full one is fine while the next has room.
  const sp=P.find(p=>p.k==='scrub');if(sp.on>0)h+=sp.l.map(q=>{const g=q.g+q.busy,u2=q.cap>0?Math.min(1,g/q.cap):0;
    return `<button class="wrport" data-act="wrPoint" data-args='{"p":"scrub"}'><span class="mono" aria-hidden="true">🧽</span><span class="wrpn">${tr('wr.pl_scrub',{city:esc(wrCityNm(q.c))})}</span><span class="bar ${barCls(u2)}"><i style="width:${(u2*100).toFixed(1)}%"></i></span><span class="num">${wrG(g)} / ${fmtG(q.cap)}${u2>0.999&&sp.fac<0.97?` <b class="wrbad">${tr('wr.full')}</b>`:''}</span></button>`;}).join('');
  h+=`</div></div>`;
  return h;}
// The fight so far, from f.h: what the target got (green), collateral (red, ×20 so 5% reaches the top), the flood (grey).
function wrChart(f){const H=f.h;if(H.length<2)return '';const T=Math.max(f.T,1),mg=Math.max(...H.map(p=>p[3]),1e-9),X=t=>(t/T*200).toFixed(1),Y=v=>(56-Math.min(1,Math.max(0,v))*52).toFixed(1);
  const ln=i=>H.map((p,j)=>(j?'L':'M')+X(p[0])+' '+Y(i===2?p[2]*20:i===3?p[3]/mg:p[1])).join('');
  return `<div class="wrsec"><svg class="wrchart" viewBox="0 0 200 60" preserveAspectRatio="none" role="img" aria-label="${esc(tr('wr.chart'))}"><path d="${ln(3)}L${X(H[H.length-1][0])} 56L${X(H[0][0])} 56Z" class="g"/><path d="${ln(1)}" class="tf"/><path d="${ln(2)}" class="col"/><line x1="${X(f.t)}" x2="${X(f.t)}" y1="0" y2="60" class="now"/></svg>`
    +`<div class="wrleg"><span class="tf">${tr('wr.leg_target')}</span><span class="col">${tr('wr.leg_collateral')}</span><span class="g">${tr('wr.leg_flood')}</span></div></div>`;}
// The console line: Enter sends, ↑/↓ walk through what you typed before. The match box: Enter adds.
function wrKey(e){const t=e.target;if(!t||!t.id)return;
  if(t.id==='wrMatchIn'&&e.key==='Enter'){e.preventDefault();tapRun(()=>ACT.wrMatchAdd());return;}
  if(t.id!=='wrIn')return;
  if(e.key==='Enter'){e.preventDefault();tapRun(()=>ACT.wrSend());return;}
  if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;const H=(UI.wrCon||[]).filter(l=>l.k==='in').map(l=>l.t);if(!H.length)return;e.preventDefault();
  let i=UI.wrHi>=0?UI.wrHi:H.length;i=clamp(i+(e.key==='ArrowUp'?-1:1),0,H.length);UI.wrHi=i;t.value=i<H.length?H[i]:'';}
document.addEventListener('keydown',wrKey);
