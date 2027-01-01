/* ---------- Scrub Shift: rules, the console and what the War Room reads (docs/scrub-shift.md) ----------
   Command words, field names and values stay as typed (acl, drop, sport=53); only the replies are translated. Replies
   and errors are plain text (agents read them too): whoever draws them escapes them. */
// A city by id or by the start of its name.
function wrCityOf(s){s=String(s||'').toLowerCase();if(own(CITY,s))return s;if(!s)return null;const c=CITIES.find(c=>S.pops[c.id]&&c.name.toLowerCase().startsWith(s));return c?c.id:null;}
// An exit of the fight by its short name (fra-t1), its key (t:id) or the transit's id.
function wrExitOf(f,s){s=String(s||'').toLowerCase();return f.x.ex.find(e=>e.nm.toLowerCase()===s||e.k.toLowerCase()===s||e.k.toLowerCase()==='t:'+s)||null;}
const WR_CRE=/^([a-z0-9]+)(!=|>=|<=|=|>|<|~)(.+)$/;
// Conditions from text ("proto=udp sport=53 len>1000") or a list; `all` matches everything (the intern's favourite).
function wrConds(x){if(Array.isArray(x))return {c:x.map(wrCondOk).filter(Boolean),all:false,bad:x.filter(c=>!wrCondOk(c)).length?'?':null};
  const c=[];let all=false;for(const t of String(x||'').trim().split(/\s+/).filter(Boolean)){if(t.toLowerCase()==='all'){all=true;continue;}
    const m=WR_CRE.exec(t.toLowerCase());if(!m||!WR_FIELDS.includes(m[1]))return {c,bad:t};let [,fld,op,v]=m;
    if(WR_NUM.has(fld)){if(!/^\d{1,9}$/.test(v)||+v>WR_MAX[fld])return {c,bad:t};let n=+v;if(op==='>='){op='>';n--;}else if(op==='<='){op='<';n++;}else if(op==='~')return {c,bad:t};c.push({f:fld,op,v:n});}
    else{if(op==='>='||op==='<=')return {c,bad:t};c.push({f:fld,op,v});}}
  return {c,all,bad:null};}
const wrCondTxt=c=>c.f+c.op+c.v;
function wrWhereTxt(w,f){const k=wrKindOf(w),r=w.slice(k.length+1);if(k==='edge')return 'acl '+r;if(k==='scrub')return 'scrub';if(k==='host')return 'host';
  const e=f&&f.x.ex.find(x=>x.k===r);return (k==='tk'?'ticket ':'fs ')+(e?e.nm:r);}
// A rule scoped to another customer's addresses says whose.
const wrTgtNm=t=>{if(String(t).startsWith('bb:'))return CITY[t.slice(3)]?CITY[t.slice(3)].name:t;const b=S.biz.find(x=>x.id===t);return b?b.name:t;};
const wrRuleTxt=(r,f)=>`${wrWhereTxt(r.w,f)} ${r.a}${r.a==='limit'?' '+r.v:''} ${r.c.length?r.c.map(wrCondTxt).join(' '):'all'}${r.t&&(!f||r.t!==f.tgt)?' ('+wrTgtNm(r.t)+')':''}`;
/* Adds a rule to the fight's network: o = {where: 'edge:CITY' | 'fs:EXIT' | 'tk:EXIT' | 'scrub' | 'host', act: 'drop' |
   'limit', val: Mbps for a limit, conds: text or [{f, op, v}]}. Returns {ok, id} or {err} (text for the player). */
function wrRuleAdd(f,o){if(!f)return {err:tr('wr.con_no_fight')};o=o||{};let w=String(o.where||''),k=wrKindOf(w),ref=w.slice(k.length+1);
  if(k==='ticket')k='tk';
  if(k==='edge'){const c=wrCityOf(ref);if(!c||!S.pops[c])return {err:tr('wr.con_bad_where',{w:ref})};w='edge:'+c;}
  else if(k==='fs'||k==='tk'){const e=wrExitOf(f,ref);if(!e)return {err:tr('wr.con_bad_where',{w:ref})};
    if(k==='fs'&&!e.fs)return {err:tr('wr.con_no_fs',{w:e.nm})};if(k==='tk'&&!e.t1)return {err:tr('wr.con_no_ticket',{w:e.nm})};
    if(!S.transit.some(t=>'t:'+t.id===e.k))return {err:tr('wr.con_bad_where',{w:e.nm})};w=k+':'+e.k;}
  else if(k==='scrub'){if(!hasScrub())return {err:tr('wr.con_no_scrub')};w='scrub';}
  else if(k==='host')w='host:'+f.tgt;
  else return {err:tr('wr.con_bad_where',{w:w})};
  const a=o.act==='limit'?'limit':o.act==='drop'?'drop':null;if(!a)return {err:tr('wr.con_bad_act')};
  const v=a==='limit'?Math.round(+o.val):0;if(a==='limit'&&!(v>=1&&v<=WR_LIM_MAX))return {err:tr('wr.con_bad_act')};
  const P=wrConds(o.conds);if(!P.bad&&P.c.length>WR_CONDS_MAX)P.bad=wrCondTxt(P.c[WR_CONDS_MAX]);if(P.bad)return {err:tr('wr.con_bad_cond',{c:P.bad})};if(!P.c.length&&!P.all&&!(Array.isArray(o.conds)&&o.all))return {err:tr('wr.con_need_match')};
  const see=WR_SEE[k];for(const c of P.c)if(!see.includes(c.f))return {err:tr('wr.con_field_hidden',{f:c.f,w:wrWhereTxt(w,f)})};
  const used=wrUsed(w),cap=wrCapOf(w);if(used>=cap)return {err:tr('wr.con_full',{used,cap,w:wrWhereTxt(w,f)})};
  if(wrRules().length>=WR_RULES_MAX)return {err:tr('wr.con_full',{used:WR_RULES_MAX,cap:WR_RULES_MAX,w:'*'})};
  const cost=k==='fs'?WR_FS_COST:0;if(cost){if(S.cash<cost)return {err:tr('wr.con_cash')};S.cash-=cost;f.sc.sp+=cost;}
  // A deleted rule's number is not used again in the same War Room (S.wr.rid): the postmortem counts by number.
  const id=wrRules().reduce((n,r)=>Math.max(n,r.id),S.wr&&S.wr.rid||0)+1;if(S.wr)S.wr.rid=id;const r={id,w,a,v,c:P.c,on:(S.wr?S.wr.clk:0)+WR_LIVE[k]};if(wrScoped(r))r.t=f.tgt;wrRules().push(r);return {ok:1,id,s:WR_LIVE[k]};}
function wrRuleDel(id){const L=wrRules(),i=L.findIndex(r=>r.id===+id);if(i<0)return false;if(S.wr)S.wr.rid=Math.max(S.wr.rid||0,+id);L.splice(i,1);return true;}
// Upstream blackhole, diversion to the scrubbing centers, and the knobs: on is the war-room time they were asked for.
function wrSet(f,k,on){const clk=S.wr?S.wr.clk:0;if(k==='rtbh'){f.rt=on?clk:-1;return true;}if(k==='divert'){if(on&&!f.x.sc)return false;f.dv=on?(f.dv>=0?f.dv:clk):-1;return true;}
  if(!WR_KNOBS.includes(k))return false;if((k==='synauth'||k==='challenge')&&!f.x.sc)return false;if(k==='dnsonly'&&f.tk!=='bb'&&f.tk!=='isp')return false;
  if(on){if(!(f.kn[k]>=0))f.kn[k]=clk+WR_KNOB_S;}else delete f.kn[k];return true;}
/* ---------- what the War Room shows ---------- */
const wrLastOf=f=>WR_LAST.get(f)||wrEval(f);
// The places to look at and put rules: the whole network, each exit, each POP's edge, the scrubber, the target.
function wrPoints(f){const r=wrLastOf(f),o=[{id:'net',k:'net',g:r.atkO}];
  for(const e of f.x.ex){const q=r.ex[e.k]||{};o.push({id:e.k,k:'exit',x:e.x,c:e.c,nm:e.nm,n:e.n,fs:e.fs,t1:e.t1,cap:e.cap,lg:e.lg,g:q.off||0,fac:q.fac??1});}
  for(const c of [...new Set(f.x.ex.map(e=>e.c))]){const q=r.city[c]||{};o.push({id:c,k:'edge',c,g:q.port||0,out:q.out||0,bb:f.x.bb[c]||null});}
  o.push({id:'scrub',k:'scrub',c:f.x.sc?f.x.sc[0].c:null,g:r.sc?r.sc.in:0,cap:(f.x.sc||[]).reduce((n,q)=>n+q.g,0),on:r.d,fac:r.sc?r.sc.fac:1,l:r.sc?r.sc.l:(f.x.sc||[]).map(q=>({c:q.c,g:0,cap:q.g,busy:0}))});
  o.push({id:'target',k:'target',c:f.tc,g:r.tg?r.tg.in:0,cap:r.tg?r.tg.cap:0,tf:r.tf});return o;}
const wrLenMean=v=>{if(typeof v==='number')return v;const r=wrRng(v);if(r)return (r[0]+r[1])/2;if(v&&typeof v==='object'){let t=0,n=0;for(const k in v){const m=wrLenMean(/^\d+$/.test(k)?+k:k);if(m){t+=m*v[k];n+=v[k];}}return n?t/n:500;}return 500;};
// What to add as a match when the player taps a value.
function wrInsert(fld,v){if(v==='-')return fld==='sport'||fld==='dport'?'frag=yes':null;const r=WR_NUM.has(fld)?wrRng(v):null;
  if(r)return r[1]>=65535?`${fld}>${r[0]-1}`:`${fld}>${r[0]-1} ${fld}<${r[1]+1}`;return `${fld}=${v}`;}
// Top values of a field at a point, in Gbps (bps) or packets a second (pps): [{v, share, amount, insert, usual}];
// usual is what that match catches on an ordinary day.
function wrTop(f,fld,point='target',unit='bps'){if(!WR_FIELDS.includes(fld))return [];const r=wrEval(f,point||'target'),m=new Map(),port=fld==='sport'||fld==='dport',amt=(c,x)=>unit==='pps'?x*1e9/8/Math.max(40,wrLenMean(c.s.len)):x;let tot=0,np=0;
  for(const {c,x} of r.pts||[]){if(!(x>0))continue;const u=amt(c,x),val=fld==='geo'&&!c.s.geo?'-':c.s[fld];if(port&&(val==null||val==='-'))np+=c.s.frag==='yes'?u:-u;
    const add=(k,a)=>{k=k==null?'-':String(k);m.set(k,(m.get(k)||0)+a);tot+=a;};
    if(val&&typeof val==='object')for(const k in val)add(k,u*val[k]);else add(val,u);}
  return [...m].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([v,a])=>{const insert=v==='-'&&np<=0?null:wrInsert(fld,v);// no ports: fragments, or a protocol without any (GRE), which frag=yes never catches
    return {v,share:tot>0?a/tot:0,amount:a,insert,usual:insert?wrUsual(f,insert,point||'target',amt):null};});}
// A packet sample, as tcpdump would print it. Its own random numbers: looking never changes the game.
function wrDump(f,n=8){const r=wrEval(f,'net'),L=(r.pts||[]).filter(o=>o.x>0);let seed=(f.t*7919+f.q*104729+n)%2147483647||1;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const tot=L.reduce((a,o)=>a+o.x,0),pk=v=>{if(v&&typeof v==='object'){let t=rnd(),last=null;for(const k in v){last=k;t-=v[k];if(t<=0)break;}return /^\d+$/.test(last)?+last:last;}const R2=wrRng(v);return R2?R2[0]+Math.floor(rnd()*(R2[1]-R2[0]+1)):v;};
  const ip=s=>s==='refl'||s==='resolv'||s==='ntp'?`203.0.113.${1+Math.floor(rnd()*254)}`:s==='spoof'?`${1+Math.floor(rnd()*223)}.${Math.floor(rnd()*256)}.${Math.floor(rnd()*256)}.${1+Math.floor(rnd()*254)}`:s==='cdn'?`198.51.100.${1+Math.floor(rnd()*254)}`:`192.0.2.${1+Math.floor(rnd()*254)}`;
  const o=[];if(tot<=0)return o;
  for(let i=0;i<n;i++){let t=rnd()*tot,q=L[0];for(const x of L){t-=x.x;if(t<=0){q=x;break;}}const s=q.c.s,p={};for(const k of WR_FIELDS)p[k]=pk(s[k]);
    const dst=p.dst==='ip'?'198.18.7.10':p.dst==='pfx'?`198.18.7.${1+Math.floor(rnd()*254)}`:`198.18.${Math.floor(rnd()*256)}.${1+Math.floor(rnd()*254)}`,src=ip(p.src),us=Math.floor(rnd()*1e6);
    const ts=`00:${String(Math.floor(f.t/60)%60).padStart(2,'0')}:${String(f.t%60).padStart(2,'0')}.${String(us).padStart(6,'0')}`;
    const line=p.frag==='yes'?`${ts} IP ${src} > ${dst}: ip-proto-${p.proto==='tcp'?6:17}, frag, length ${p.len}`:p.proto==='gre'?`${ts} IP ${src} > ${dst}: GREv0, length ${p.len}`:
      p.proto==='tcp'?`${ts} IP ${src}.${p.sport} > ${dst}.${p.dport}: Flags [${String(p.flags).replace('A','.').replace('PA','P.')}], length ${Math.max(0,p.len-40)}${p.path&&p.path!=='-'?` GET ${p.path} (${p.ua})`:''}`:`${ts} IP ${src}.${p.sport} > ${dst}.${p.dport}: UDP, length ${Math.max(0,p.len-28)}`;
    o.push({...p,src,dst,line,atk:wrAtk(q.c)});}
  return o;}
// Every rule with what it did in the last second: hit (attack dropped, Gbps), fp (the target's users), fpo (everyone else).
function wrRuleStats(f){const r=f?wrLastOf(f).rules:{},clk=wrNow(f);
  return wrRules().map(x=>{const s=r[x.id]||{hit:0,fp:0,fpo:0,seen:0};return {id:x.id,w:x.w,k:wrKindOf(x.w),a:x.a,v:x.v,c:x.c,txt:wrRuleTxt(x,f),live:x.on<=clk,in:Math.max(0,x.on-clk),hit:s.hit,fp:s.fp,fpo:s.fpo,seen:s.seen};});}
// Rule slots in use at every place the fight can use.
function wrBudgets(f){const o={edge:{},fs:{},tk:{},scrub:{used:wrUsed('scrub'),cap:hasScrub()?wrScrubCap():0},host:{used:f?wrUsed('host:'+f.tgt):0,cap:WR_HOST_N}};
  for(const c of Object.keys(S.pops))o.edge[c]={used:wrUsed('edge:'+c),cap:wrEdgeCap(c)};
  if(f)for(const e of f.x.ex){if(e.fs)o.fs[e.k]={nm:e.nm,used:wrUsed('fs:'+e.k),cap:WR_FS_N};if(e.t1)o.tk[e.k]={nm:e.nm,used:wrUsed('tk:'+e.k),cap:WR_TK_N};}
  return o;}
// How the fight is going, for the header: what reaches the target, what it costs everyone else, the attacker's mood.
function wrStatus(f){const r=wrLastOf(f),sc=wrScore(f);return {tf:r.tf,col:r.colS,g:r.atkO,left:Math.max(0,f.T-f.t),t:f.t,T:f.T,avail:sc.avail,colAvg:sc.col,grade:sc.grade,
  mood:f.at.gone?'gone':f.at.e<0.35?'angry':f.at.e>0.75?'smug':'busy',p:f.at.p,rt:r.rt,d:r.d,kn:Object.keys(f.kn)};}
/* The console: one line in, lines out ({k: 'in' | 'out' | 'err', t}). */
const WR_HELP=[['acl','acl CITY drop|limit MBPS MATCH…',N_('wr.help_acl')],['fs','fs EXIT drop|limit MBPS MATCH…',N_('wr.help_fs')],['ticket','ticket EXIT drop MATCH…',N_('wr.help_ticket')],
  ['scrub','scrub drop|limit MBPS MATCH…',N_('wr.help_scrub')],['host','host drop|limit MBPS MATCH…',N_('wr.help_host')],['rtbh','rtbh on|off',N_('wr.help_rtbh')],['divert','divert on|off',N_('wr.help_divert_all')],
  ['set','set syncookies|synauth|challenge|dnsonly on|off',N_('wr.help_set')],['top','top FIELD [at net|EXIT|CITY|scrub|target] [bps|pps]',N_('wr.help_top')],['dump','dump [N]',N_('wr.help_dump')],
  ['rules','rules · del ID',N_('wr.help_rules')],['points','points',N_('wr.help_points')],['status','status',N_('wr.help_status')],['fields','proto sport dport len flags frag dst · src geo fp · path ua rate',N_('wr.help_fields')]];
function wrCmd(f,line){const out=[{k:'in',t:String(line||'').slice(0,200)}],say=(t,k='out')=>out.push({k,t}),T=String(line||'').trim().split(/\s+/).filter(Boolean),cmd=(T[0]||'').toLowerCase();
  const need=()=>{if(!f){say(tr('wr.con_no_fight'),'err');return false;}return true;};
  const added=r=>r.err?say(r.err,'err'):say(tr('wr.con_added',{id:r.id,s:r.s}));
  const rule=(where,i)=>{const act=(T[i]||'').toLowerCase(),lim=act==='limit',val=lim?T[i+1]:0;added(wrRuleAdd(f,{where,act,val,conds:T.slice(lim?i+2:i+1).join(' ')}));};
  const onOff=v=>v==='on'?true:v==='off'?false:null;
  if(!cmd)return out;
  if(cmd==='help'){const h=WR_HELP.filter(x=>!T[1]||x[0]===T[1].toLowerCase());for(const [,syn,l] of h.length?h:WR_HELP)say(`${syn} — ${tr(l)}`);}
  else if(cmd==='acl'){if(need())rule('edge:'+(T[1]||''),2);}
  else if(cmd==='fs'||cmd==='ticket'){if(need())rule((cmd==='fs'?'fs:':'tk:')+(T[1]||''),2);}
  else if(cmd==='scrub'||cmd==='host'){if(need())rule(cmd,1);}
  else if(cmd==='rtbh'||cmd==='divert'){const v=onOff((T[1]||'').toLowerCase());if(need()){if(v===null)say(tr('wr.con_unknown'),'err');else if(!wrSet(f,cmd,v))say(tr('wr.con_no_scrub'),'err');else say(`${cmd} ${v?'on':'off'}`);}}
  else if(cmd==='set'){const k=(T[1]||'').toLowerCase(),v=onOff((T[2]||'').toLowerCase());if(need()){if(v===null||!WR_KNOBS.includes(k))say(tr('wr.con_unknown'),'err');else if(!wrSet(f,k,v))say(tr('wr.con_knob_no',{k}),'err');else say(`${k} ${v?'on':'off'}`);}}
  else if(cmd==='top'){if(need()){const fld=(T[1]||'sport').toLowerCase(),i=T.findIndex(x=>x.toLowerCase()==='at'),pt0=i>0?T[i+1]||'target':'target',unit=T.some(x=>x.toLowerCase()==='pps')?'pps':'bps';
    const pt=['net','scrub','target'].includes(pt0.toLowerCase())?pt0.toLowerCase():(wrExitOf(f,pt0)||{}).k||wrCityOf(pt0);
    if(!WR_FIELDS.includes(fld)||!pt)say(tr('wr.con_bad_where',{w:!WR_FIELDS.includes(fld)?fld:pt0}),'err');
    else{const rows=wrTop(f,fld,pt,unit);if(!rows.length)say(tr('wr.con_nothing'));for(const x of rows)say(`${String(x.v).padEnd(16)} ${(x.share*100).toFixed(1).padStart(5)}%  ${wrAmt(x.amount,unit)}${x.usual===null?'':'  · '+tr('wr.usual',{g:wrAmt(x.usual,unit)})}`);}}}
  else if(cmd==='dump'){if(need())for(const p of wrDump(f,clamp(Math.round(+T[1]||8),1,30)))say(p.line);}
  else if(cmd==='rules'){const L=wrRuleStats(f);if(!L.length)say(tr('wr.con_no_rules'));for(const x of L)say(`#${x.id} ${x.txt} · ${x.live?fmtG(x.hit)+(x.fp+x.fpo>1e-6?' / '+fmtG(x.fp+x.fpo)+' ⚠':''):tr('wr.con_live_in',{s:x.in})}`);}
  else if(cmd==='del'){const id=+String(T[1]||'').replace('#','');if(wrRuleDel(id))say(tr('wr.con_deleted',{id}));else say(tr('wr.con_no_rule',{id:T[1]||''}),'err');}
  else if(cmd==='points'||cmd==='where'){if(need())for(const p of wrPoints(f))if(p.k==='exit')say(`${p.nm.padEnd(10)} ${p.x==='t'?(NET[p.n]||{}).name||p.n:p.x} ${fmtG(p.g)} / ${fmtG(p.cap)}${p.fs?' · fs':''}${p.t1?' · ticket':''}`);}
  else if(cmd==='status'){if(need()){const s=wrStatus(f);say(tr('wr.con_status',{p:pct(s.tf),c:pct(s.col),g:fmtG(s.g),s:s.left}));}}
  else say(tr('wr.con_unknown'),'err');
  return out;}
