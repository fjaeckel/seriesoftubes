/* ---------- Scrub Shift: the War Room's Rules, Console and Chat panes (92-war-room.js) ---------- */
// The places a rule can go in this fight, each with its budget and how long until it is live, or why it can't.
function wrPlaces(f){const B=wrBudgets(f),o=[],seen=new Set(),full=b=>b&&b.used>=b.cap?tr('wr.why_full'):'';
  for(const e of f.x.ex){if(seen.has(e.c))continue;seen.add(e.c);const b=B.edge[e.c];o.push({w:'edge:'+e.c,l:tr('wr.pl_edge',{city:esc(wrCityNm(e.c))}),b,s:WR_LIVE.edge,dis:full(b)});}
  for(const e of f.x.ex){if(e.x!=='t')continue;
    if(e.fs){const b=B.fs[e.k];o.push({w:'fs:'+e.k,l:'Flowspec '+esc(e.nm),b,s:WR_LIVE.fs,cost:WR_FS_COST,dis:full(b)});}
    else if(e.t1){const b=B.tk[e.k];o.push({w:'tk:'+e.k,l:tr('wr.pl_ticket',{x:esc(e.nm)}),b,s:WR_LIVE.tk,dis:full(b)});}
    else o.push({w:'fs:'+e.k,l:'Flowspec '+esc(e.nm),dis:tr('wr.why_no_fs')});}
  o.push(f.x.sc?{w:'scrub',l:tr('wr.pl_scrub',{city:esc(ddCities(f.x.sc.map(q=>q.c)))}),b:B.scrub,s:WR_LIVE.scrub,dis:full(B.scrub),note:f.dv<0?tr('wr.needs_divert'):''}:{w:'scrub',l:tr('wr.pl_scrub_none'),dis:tr('wr.why_no_scrub')});
  o.push({w:'host',l:tr('wr.pl_host'),b:B.host,s:WR_LIVE.host,dis:full(B.host)});
  return o;}
// A share for the preview: a sliver of real users still reads as one.
const wrPc=v=>v>0&&v<0.001?'<0.1%':(v*100).toFixed(v>0&&v<0.1?1:0)+'%';
function wrRulesPane(f){const B=wrB(),pv=wrPreview(f,B),P=wrPlaces(f),clk=S.wr.clk;
  let h=`<div class="wrsec wrbuild"><h4>🛠️ ${tr('wr.builder')}</h4><div class="wrlbl">${tr('wr.where')}</div><div class="wrchips">`
    +P.map(p=>{const on=B.w.includes(p.w);return `<button class="wrchip${on?' on':''}${p.dis?' dis':''}" data-act="wrPlace" data-args="${esc(JSON.stringify({w:p.w}))}" aria-pressed="${on}"${p.dis&&!on?' disabled':''}>${p.l}<small>${p.dis?esc(p.dis):`${p.b.used}/${p.b.cap} · ${tr('wr.live_s',{s:p.s})}${p.cost?' · '+fmt$(p.cost):''}${p.note?' · '+p.note:''}`}</small></button>`;}).join('')
    +`</div><div class="wrlbl">${tr('wr.action')}</div><div class="wrchips">${segB(tr('wr.act_drop'),'wrActSet',{a:'drop'},B.a==='drop')}${segB(tr('wr.act_limit'),'wrActSet',{a:'limit'},B.a==='limit')}`
    +(B.a==='limit'?[10,100,1000].map(v=>segB(v+' Mbps','wrActSet',{a:'limit',v},B.v===v)).join(''):'')+`</div>`
    +`<div class="wrlbl">${tr('wr.matches')}</div><div class="wrchips mono">${B.m.length?B.m.map(m=>`<button class="wrchip wrm on" data-act="wrMatchDel" data-args="${esc(JSON.stringify({m}))}" aria-label="${esc(tr('wr.remove_x',{x:m}))}">${esc(m)} <span aria-hidden="true">×</span></button>`).join(''):`<span class="wrnote">${tr('wr.no_matches')}</span>`}</div>`
    +`<div class="wrtype"><input id="wrMatchIn" class="t mono" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sport=53 len&gt;1000" aria-label="${esc(tr('wr.type_match'))}">${btn('+','wrMatchAdd',{},'ghost sm',false,tr('wr.type_match'),` aria-label="${esc(tr('wr.type_match'))}"`)}</div>`
    +(pv?`<p class="wrpv${pv.a<0.01||pv.u>0.1||pv.o>0.02?' warn':''}">${esc(tr('wr.preview',{a:wrPc(pv.a),u:wrPc(pv.u),o:wrPc(pv.o)}))}</p>`:'')
    +`<div class="btns">${btn('🚀 '+(B.w.length>1?tr('wr.deploy_n',{n:B.w.length}):tr('wr.deploy')),'wrDeploy',{},'pink',!B.w.length||!B.m.length)}${B.m.length||B.w.length?btn(tr('wr.clear'),'wrClear',{},'ghost sm'):''}</div>`
    +(UI.wrMsg?`<p class="wrmsg ${UI.wrMsg.k==='ok'?'ok':'err'}">${esc(UI.wrMsg.t)}</p>`:'')+`</div>`;
  // The big switches: a blackhole, the scrubber, the knobs.
  const st=t=>t<0?'off':clk>=t?'on':'arm',sw=(k,l,state,act,args,dis,why)=>`<div class="wrsw ${state}"><div class="grow"><b>${l}</b><small>${why}</small></div>${dis?`<span class="wrno">${esc(dis)}</span>`:btn(state==='off'?tr('wr.turn_on'):tr('wr.turn_off'),act,args,state==='off'?'sm':'ghost sm')}</div>`;
  const kn=k=>f.kn[k]>=0?st(f.kn[k]):'off',knb=k=>({id:f.id,k,on:kn(k)==='off'}),stTxt=s=>s==='arm'?' · '+tr('wr.arming'):'';
  h+=`<div class="wrsec"><h4>🎚️ ${tr('wr.switches')}</h4>`
    +sw('rtbh','RTBH'+stTxt(st(f.rt>=0?f.rt+WR_RTBH_S:-1)),st(f.rt>=0?f.rt+WR_RTBH_S:-1),'wrRtbh',{id:f.id,on:f.rt<0},'',tr('wr.sw_rtbh'))
    +sw('divert',tr('wr.sw_divert_n')+stTxt(st(f.dv>=0?f.dv+WR_DIV_S:-1)),st(f.dv>=0?f.dv+WR_DIV_S:-1),'wrDivert',{id:f.id,on:f.dv<0},f.x.sc?'':tr('wr.why_no_scrub'),!f.x.sc?'':f.x.sc.length>1?tr('wr.sw_divert_all',{cities:esc(ddCities(f.x.sc.map(q=>q.c))),g:fmtG(f.x.sc.reduce((n,q)=>n+q.g,0))}):tr('wr.sw_divert',{city:esc(wrCityNm(f.x.sc[0].c))}))
    +sw('syncookies','syncookies'+stTxt(kn('syncookies')),kn('syncookies'),'wrKnob',knb('syncookies'),'',tr('wr.sw_syncookies'))
    +sw('synauth','synauth'+stTxt(kn('synauth')),kn('synauth'),'wrKnob',knb('synauth'),f.x.sc?'':tr('wr.why_no_scrub'),tr('wr.sw_synauth'))
    +sw('challenge','challenge'+stTxt(kn('challenge')),kn('challenge'),'wrKnob',knb('challenge'),f.x.sc?'':tr('wr.why_no_scrub'),tr('wr.sw_challenge'))
    +(f.tk==='bb'||f.tk==='isp'?sw('dnsonly','dnsonly'+stTxt(kn('dnsonly')),kn('dnsonly'),'wrKnob',knb('dnsonly'),'',tr('wr.sw_dnsonly')):'')+`</div>`;
  // Every rule, with what it does right now. What it does to real users is the point: in red.
  const L=wrRuleStats(f).sort((a,b)=>b.id-a.id);
  h+=`<div class="wrsec"><h4>📜 ${tr('wr.your_rules',{n:L.length})}</h4>`;
  if(!L.length)h+=`<p class="empty">${tr('wr.no_rules')}</p>`;
  for(const r of L){const fp=r.fp+r.fpo>1e-6,idle=r.live&&r.hit<1e-6&&!fp;
    h+=`<div class="wrrule${fp?' fp':''}${idle?' idle':''}${r.live?'':' wait'}"><div class="wrr1"><span class="tag st">${r.k==='edge'?'ACL':r.k==='fs'?'Flowspec':r.k==='tk'?tr('wr.ticket'):r.k==='scrub'?'Scrub':'Host'}</span> <b>#${r.id}</b> <code>${esc(r.txt)}</code>${btn('🗑','wrDelRule',{id:r.id},'ghost sm wrdel',false,tr('wr.delete_rule'),` aria-label="${esc(tr('wr.delete_rule'))}"`)}</div>`
      +`<div class="wrr2">${!r.live?`⏳ ${tr('wr.live_in',{s:r.in})}`:`<span class="hit">✓ ${tr('wr.drops_g',{g:wrG(r.hit)})}</span>`}${idle?` · <span class="meta">${tr('wr.idle')}</span>`:''}</div>`
      +(fp?`<div class="wrr3">⚠️ ${tr('wr.fp_line',{t:wrG(r.fp),o:wrG(r.fpo)})}</div>`:'')+`</div>`;}
  return h+`</div>`;}
// The console: the same commands as text, for people who like typing; chips for thumbs.
// A console line's kind is its class: only these three (the NOC window's copy is not trusted).
const WR_CON_K=['in','out','err'];
const WR_QUICK=['status','top sport','top dport at net','top len','dump 6','rules','points','help'];
function wrConPane(f){const L=UI.wrCon||[];
  let h=`<div class="wrcon mono" role="log" aria-live="polite">${L.length?L.map(l=>`<div class="${WR_CON_K.includes(l.k)?l.k:'out'}">${l.k==='in'?'<span aria-hidden="true">noc&gt; </span>':''}${esc(l.t)}</div>`).join(''):`<div class="out">${tr('wr.con_hello')}</div>`}</div>`;
  h+=`<div class="wrtype wrcin"><span class="mono" aria-hidden="true">&gt;</span><input id="wrIn" class="t mono" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="send" placeholder="top sport at net" aria-label="${esc(tr('wr.console_in'))}">${btn(tr('wr.send'),'wrSend',{},'pink sm')}</div>`;
  h+=`<div class="wrchips mono wrquick">${WR_QUICK.map(q=>btn(esc(q),'wrCmd',{id:f.id,line:q},'ghost sm')).join('')}</div>`;
  return h;}
// The chat: the ransom note, then the attacker, your boss, sales and the intern; a packet sample under it.
function wrChatPane(f){(UI.wrLogSeen||(UI.wrLogSeen={}))[f.id]=f.log.length;const hd=wrHandle(f);
  let h=`<div class="wrchat">`;
  if(!f.tut)h+=`<div class="wrransom"><div class="eyebrow">📜 ${tr('wr.ransom_t')}</div><p>${tr('wr.ransom',{h:esc(hd),n:(17000+wrHash('k'+f.id)%40000).toLocaleString()})}</p><p class="mono wrwallet">bc1q-k3ttl3-${(wrHash('w'+f.id)%1e6).toString(36)}-c0ne</p>`
    +`<div class="wrreview"><span class="stars" aria-hidden="true">★★★★★</span> <b>4.9</b> <i>${tr('wr.review')}</i></div></div>`;
  for(const l of f.log){const atk=l.k==='atk';h+=`<div class="wrmsgb ${l.k}"><span class="wrav" aria-hidden="true">${WR_WHO[l.k]||'🦹'}</span><div class="wrbub"><div class="wrwho">${atk?esc(hd):tr(WR_WHO_L[l.k])} <span class="meta">${wrMS(l.t)}</span></div>${esc(tr(l.l))}</div></div>`;}
  h+=`</div><div class="wrsec"><h4>🔬 ${tr('wr.dump_t')}</h4><div class="wrdump mono">${wrDump(f,6).map(p=>`<div>${esc(p.line)}</div>`).join('')||tr('wr.nothing_here')}</div><p class="wrnote">${tr('wr.dump_hint')}</p></div>`;
  return h;}
/* ---------- the postmortem: when a fight ends, what it was worth and what to learn ---------- */
const WR_PM_JOKE={S:N_('wr.pm_joke_s'),A:N_('wr.pm_joke_a'),B:N_('wr.pm_joke_b'),C:N_('wr.pm_joke_c'),F:N_('wr.pm_joke_f')};
// A finished fight shows its postmortem once, when no other window is open.
function wrPmCheck(){const D=UI.wrDone;if(!D||!D.length||D[0]===UI._wrPm)return;if(!$('modal').hidden)return;UI._wrPm=D[0];wrPmOpen(0);}
function wrPmOpen(i){const d=(UI.wrDone||[])[i];if(!d)return;const {f,sc,bonus,cred}=d,A=WR_ACC.get(f)||{n:1,r:{},c:{}},n=Math.max(1,A.n),a=ddosAll(S,false).find(x=>x.id===f.id);
  const rs=Object.entries(A.r).map(([id,v])=>({id:+id,hit:v.hit/n,bad:(v.fp+v.fpo)/n,txt:v.txt}));
  const best=rs.filter(r=>r.hit>0).sort((x,y)=>y.hit-x.hit)[0],worst=rs.filter(r=>r.bad>1e-6).sort((x,y)=>y.bad-x.bad)[0];
  const how=f.at.gone===1?tr('wr.pm_gaveup'):f.at.gone===2?tr('wr.pm_broke'):tr('wr.pm_still');
  let h=`<div class="mhead"><div style="display:flex;align-items:flex-start;gap:8px"><div style="flex:1;min-width:0"><div class="eyebrow">🧽 ${tr('wr.postmortem')} · ${esc(DDOS_VEC[f.vec]?DDOS_VEC[f.vec].n:f.vec)}</div><h2>${esc(a?ddosWho(a):f.tgt)}</h2></div><button class="x" data-act="closeModal" aria-label="${esc(tr('common.close'))}">×</button></div></div>`;
  h+=`<div class="wrpm"><div class="wrstamp g${sc.grade}" aria-label="${esc(tr('wr.grade_x',{g:sc.grade}))}"><small>${tr('wr.grade')}</small>${sc.grade}</div><p class="wrjoke">${tr(WR_PM_JOKE[sc.grade])}</p></div>`;
  h+=`<div class="kv"><span>${tr('wr.pm_avail')}</span><b>${pct(sc.avail)}</b></div><div class="kv"><span>${tr('wr.pm_collateral')}</span><b${sc.col>0.003?' class="wrbad"':''}>${(sc.col*100).toFixed(2)}%</b></div>`
    +`<div class="kv"><span>${tr('wr.pm_points')}</span><b>${Math.round(sc.pts)}</b></div>`+(bonus?`<div class="kv"><span>${tr('wr.pm_bonus')}</span><b style="color:var(--ok)">+${fmt$(bonus)}</b></div>`:'')
    +(cred?`<div class="kv"><span>${tr('wr.pm_credits')}</span><b class="wrbad">−${fmt$(cred)}</b></div>`:'')+`<div class="kv"><span>${tr('wr.st_attacker')}</span><b>${esc(wrHandle(f))}: ${how}</b></div>`;
  h+=`<h4>${tr('wr.pm_rules')}</h4><div class="kv"><span>🏅 ${tr('wr.pm_best')}</span><b class="mono">${best?`#${best.id} ${esc(best.txt)} · ${wrG(best.hit)}`:'—'}</b></div>`
    +`<div class="kv"><span>🤦 ${tr('wr.pm_worst')}</span><b class="mono${worst?' wrbad':''}">${worst?`#${worst.id} ${esc(worst.txt)} · ${wrG(worst.bad)}`:tr('wr.pm_no_fp')}</b></div>`;
  const cs=Object.entries(A.c).filter(([,v])=>v.up>0).sort((x,y)=>y[1].up-x[1].up);
  if(cs.length)h+=`<h4>${tr('wr.pm_where')}</h4>`+cs.map(([c,v])=>{const th=v.up>0?Math.min(1,v.out/v.up):0;return `<div class="kv"><span>${esc(wrCityNm(c))}</span><b>${tr('wr.pm_through',{a:wrG(v.up/n),p:pct(th)})}</b></div><div class="bar ${barCls(th)}"><i style="width:${(th*100).toFixed(1)}%"></i></div>`;}).join('');
  h+=`<div class="btns" style="margin-top:12px">${btn(tr('common.close'),'closeModal',{},'')}${wrActive()?btn('🚨 '+tr('wr.btn_open'),'wrOpen',{},'pink'):''}</div>`;
  openModal(h,'wrpm');}
// The DDoS tab's Scrub Shift section: how your shifts went, and the latest postmortems.
// bare: just the content, for the NOC window's own War Room window (94-dashboard/94-noc-war-room.js), which has its title bar.
function wrDashHtml(bare){if(!wrOn())return '';const st=S.stats,G=['S','A','B','C','F'],best=st.wrBest?WR_GRADES[st.wrBest-1]:'—',tile=(l,v,sub)=>`<div class="tile"><div class="lbl">${l}</div><div class="val">${v}</div>${sub?`<div class="sub">${sub}</div>`:''}</div>`;
  let h=bare?'<div>':`<div class="panel2" style="margin-top:12px"><h3>🧽 ${tr('title.scrubshift_mode')}</h3>`;
  if(wrActive())h+=`<div class="btns">${btn('🚨 '+tr('wr.btn_open'),'wrOpen',{},'pink sm')}</div>`;
  h+=`<div class="dgrid ddtiles">${tile(tr('wr.dash_fights'),st.wrN||0,G.map(g=>`${g} ${st['wr'+g]||0}`).join(' · '))}${tile(tr('wr.dash_best'),best,'')}${tile(tr('wr.dash_gaveup'),st.wrWon||0,'')}</div>`;
  const D=UI.wrDone||[];if(D.length)h+=`<div class="btns">${D.map((d,i)=>btn(`${d.sc.grade} · ${esc(DDOS_VEC[d.f.vec]?DDOS_VEC[d.f.vec].n:d.f.vec)}`,'wrPost',{i},'ghost sm')).join('')}</div>`;
  // Standing rules, between fights too: the ones that drop real traffic every day first.
  const L=wrRules();if(L.length){const mix=wrDayMix(),rs=L.map(r=>({r,d:wrRuleDay(r,mix)})).sort((a,b)=>(b.d?b.d[1]:0)-(a.d?a.d[1]:0)||b.r.id-a.r.id);
    h+=`<h4>${tr('wr.dash_rules',{n:L.length})}</h4><p class="meta">${tr('wr.dash_rules_help')}</p>`;
    for(const {r,d} of rs.slice(0,40))h+=`<div class="wrrule${d?' fp':''}"><div class="wrr1"><b>#${r.id}</b> <code>${esc(wrRuleTxt(r,null))}</code>${btn('🗑','wrDelRule',{id:r.id},'ghost sm wrdel',false,tr('wr.delete_rule'),` aria-label="${esc(tr('wr.delete_rule'))}"`)}</div>${d?`<div class="wrr3">⚠️ ${tr('wr.dash_rule_loss',{p:pct(d[1]),city:esc(wrCityNm(d[0]))})}</div>`:''}</div>`;
    h+=`<div class="btns">${btn(tr('wr.dash_del_all'),'wrDelAll',{},'ghost sm')}</div>`;}
  return h+`</div>`;}
