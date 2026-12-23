/* ================= AGENT API: the War Room (Scrub Shift, docs/scrub-shift.md) =================
   A fight runs on war-room seconds while the day clock holds. With a running clock they pass in real time, one a second
   at the War Room's speed (the frame's wrClock in the player's tab, apiWrClock in the MCP server's page), and no tool
   pauses them; with the agent's clock, headless or in the tab, nothing moves until war_room_run asks for seconds,
   as advance asks for days. Reads go through the War Room's own pure helpers (wrStatus, wrTop, wrDump, wrPoints,
   wrBudgets, wrRuleStats): looking never changes the game. */
const API_WR_MAX_S=120;
// The last log entry each fight's lines were read up to, by fight id: war_room_run returns only what is new.
const API_WR_SEEN=new Map();
const apiR3=v=>typeof v==='number'&&isFinite(v)?Math.round(v*1000)/1000:v;
const apiWrNum=o=>Array.isArray(o)?o.map(apiWrNum):o&&typeof o==='object'?Object.fromEntries(Object.entries(o).map(([k,v])=>[k,apiWrNum(v)])):apiR3(o);
function apiWrFight(id){if(!wrOn())apiFail('This game has no War Room: it is the Scrub Shift option of a Normal game.');
  if(!wrActive())apiFail('No fight is open in the War Room.');
  if(id===undefined||id===null||id==='')return wrFight(UI.wrTab)||wrFight();
  return wrFight(String(id))||apiFail(`No open fight "${id}". Open: ${S.wr.f.map(f=>f.id).join(', ')}.`);}
const apiWrTarget=f=>({id:f.tgt,name:wrTgtNm(f.tgt),city:apiCityName(f.tc),kind:f.tk,servicePort:f.sv||undefined});
const apiWrLine=l=>({t:l.t,who:l.k==='atk'?'attacker':l.k,text:apiText(tr(l.l,l.v||{}),300)});
// The fight's log lines after the last ones read (all of them with all), and marks them read.
function apiWrLog(f,all){const L=f.log,m=API_WR_SEEN.get(f.id);let from=0;
  if(!all&&m){const i=L.indexOf(m.ref);from=i>=0?i+1:L.findIndex(l=>l.t>m.t);if(from<0)from=L.length;}
  if(L.length)API_WR_SEEN.set(f.id,{ref:L[L.length-1],t:L[L.length-1].t});
  return L.slice(from).map(apiWrLine);}
function apiWrStatus(f){const s=wrStatus(f);
  return apiWrNum({target:apiWrTarget(f),vector:f.vec,now:wrNowNm(f),elapsed:s.t,length:s.T,secondsLeft:s.left,served:s.tf,collateral:s.col,floodGbps:s.g,
    soFar:{availability:s.avail,collateral:s.colAvg,grade:s.grade},attacker:{mood:s.mood,patience:s.p},rtbh:!!s.rt,diverted:s.d,knobs:s.kn});}
const apiWrRule=x=>apiWrNum({id:x.id,rule:x.txt,place:x.w,live:x.live,liveIn:x.live?undefined:x.in,attackDroppedGbps:x.hit,targetUsersDroppedGbps:x.fp,othersDroppedGbps:x.fpo});
const apiWrRules=f=>wrRuleStats(f).map(apiWrRule);
// A point of the fight by the names the console takes: net, scrub, target, an exit (fra-t1) or a city.
function apiWrPoint(f,at){const s=String(at==null||at===''?'target':at),l=s.toLowerCase();
  const p=['net','scrub','target'].includes(l)?l:(wrExitOf(f,s)||{}).k||wrCityOf(s);
  return p||apiFail(`at: "${s}" is not a point of this fight: net, scrub, target, an exit (${f.x.ex.map(e=>e.nm).join(', ')}) or a city.`);}
const API_WR_FIELDS=['proto','sport','len'];
function apiWarRoom({fight,at,field,unit,dump}={}){
  if(!wrOn())apiFail('This game has no War Room: it is the Scrub Shift option of a Normal game.');
  const clk=apiClockNow(),open=wrActive(),past=(UI.wrDone||[]).map(d=>apiWrNum({id:d.f.id,target:wrTgtNm(d.f.tgt),vector:d.f.vec,grade:d.sc.grade,availability:d.sc.avail,collateral:d.sc.col,bonus:d.bonus,credits:d.cred}));
  const rules=S.wrRules&&S.wrRules.length?apiWrRules(open?apiWrFight(fight):null):[];
  if(!open)return {open:false,note:'No fight is open: the day clock runs as usual. Your rules stay and keep matching real traffic until deleted (act wrDelRule, wrDelAll).',rules,recent:past};
  const f=apiWrFight(fight),pt=apiWrPoint(f,at),u=unit==='pps'?'pps':'bps';
  const fl=field===undefined||field===null||field===''?API_WR_FIELDS:String(field).split(/[,\s]+/).filter(Boolean);
  for(const x of fl)if(!WR_FIELDS.includes(x))apiFail(`field: "${x}" is not one of ${WR_FIELDS.join(', ')}.`);
  const n=dump===undefined||dump===null?8:Math.max(0,Math.min(30,Math.floor(+dump)||0));
  return {open:true,
    clock:{warRoomSeconds:S.wr.clk,...(clk.mode==='agent'?{note:'The War Room clock moves only with war_room_run.'}:{note:'The War Room clock runs on its own here, one war-room second per second of real time (times its speed), and cannot be paused.',speed:S.wr.spd})},
    fights:S.wr.f.map(x=>({id:x.id,target:wrTgtNm(x.tgt),vector:x.vec,now:wrNowNm(x),secondsLeft:Math.max(0,x.T-x.t),shown:x===f})),
    fight:{id:f.id,...apiWrStatus(f),
      top:{at:pt,unit:u,fields:Object.fromEntries(fl.map(x=>[x,wrTop(f,x,pt,u).map(r=>apiWrNum({value:r.v,share:r.share,amount:r.amount,match:r.insert||undefined,usual:r.usual===null?undefined:r.usual}))]))},
      clue:wrClue(f)||undefined,
      dump:n?wrDump(f,n).map(p=>p.line):[],
      points:wrPoints(f).map(p=>apiWrNum({...p,...(p.k==='exit'&&p.x==='t'&&NET[p.n]?{network:NET[p.n].name}:{})})),
      budgets:wrBudgets(f),rules,falsePositives:rules.filter(r=>(r.targetUsersDroppedGbps||0)+(r.othersDroppedGbps||0)>1e-6).map(r=>r.id),
      log:apiWrLog(f,true)},
    recent:past,
    how:'top amount is in Gbps (or packets a second with unit pps); vector is what the fight opened with, now what attacks at the moment; match is the condition to add for that value, usual what that match catches on an ordinary day. Add rules with act wrAddRule or wrCmd, then war_room_run to let them work.'};}
/* war_room_run: the agent's clock for the War Room. Runs every open fight by `seconds` war-room seconds (1 to 120) with the
   game's own seeded dice, stopping early when a fight ends; returns where the fight stands after. */
function apiWarRoomRun({seconds,fight}={}){
  if(!S)apiFail('No game is running.');
  if(!wrOn())apiFail('This game has no War Room: it is the Scrub Shift option of a Normal game.');
  const c=apiClockNow();
  if(c.mode!=='agent')apiFail('The War Room clock runs on its own here, like the day clock: read it with war_room and act while it runs.');
  if(!wrActive())apiFail('No fight is open in the War Room. advance runs days; a fight opens when an attack starts.');
  if(apiDecision())apiFail('A window is waiting for an answer: answer it first (screen, click, or act closeModal).');
  const n=seconds===undefined||seconds===null?1:typeof seconds==='number'||typeof seconds==='string'&&seconds.trim()!==''?Math.floor(+seconds):NaN;
  if(!(n>=1))apiFail(`seconds: give a whole number of war-room seconds, 1 to ${API_WR_MAX_S}.`);
  const f0=apiWrFight(fight),id=f0.id,s=Math.min(API_WR_MAX_S,n),ids=S.wr.f.map(f=>f.id),done0=UI.wrDone&&UI.wrDone[0];
  apiTake();const cash=S.cash;let ran=0,ended=0;
  while(ran<s&&wrActive()){ended+=wrTick(1);ran++;if(ended)break;}
  if(ended)after();else renderAll();
  // A postmortem the game opened over the map is read, and closed so days can run.
  const pm=apiWrPmClose();
  const D=UI.wrDone||[],k=done0?D.indexOf(done0):D.length,fin=D.slice(0,k<0?D.length:k).filter(d=>ids.includes(d.f.id));
  const f=wrActive()?wrFight(id):null,out={secondsRun:ran,...(n>API_WR_MAX_S?{capped:`At most ${API_WR_MAX_S} war-room seconds a call: ran ${API_WR_MAX_S} of the ${n} asked.`}:{}),warRoomSeconds:S.wr?S.wr.clk:null};
  if(f)Object.assign(out,{fight:{id:f.id,...apiWrStatus(f)},newLog:apiWrLog(f,false),rules:apiWrRules(f)});
  else{const d=fin.find(x=>x.f.id===id);out.fight=d?apiWrNum({id,over:true,grade:d.sc.grade,availability:d.sc.avail,collateral:d.sc.col,bonus:d.bonus,credits:d.cred,attackerGaveUp:!!d.f.at.gone}):{id,over:true};
    if(d)out.newLog=apiWrLog(d.f,false);}
  if(fin.length)out.ended=fin.map(d=>apiWrNum({id:d.f.id,target:wrTgtNm(d.f.tgt),grade:d.sc.grade,availability:d.sc.avail,collateral:d.sc.col,bonus:d.bonus,credits:d.cred}));
  if(pm)out.postmortem=pm;
  out.others=wrActive()?S.wr.f.filter(x=>x.id!==id).map(x=>({id:x.id,target:wrTgtNm(x.tgt),secondsLeft:Math.max(0,x.T-x.t)})):[];
  out.cashChange=Math.round(S.cash-cash);out.toasts=apiToastLines(apiTake());
  out.next=wrActive()?'The fight goes on: war_room to look closer, act wrAddRule or wrCmd to change rules, war_room_run for more seconds.':'No fight is open: the day clock runs again (advance).';
  return out;}
// The postmortem the game opens over the map when a fight ends: its text, and closed so days can run (wrPost reopens it).
function apiWrPmClose(){if(!apiModalOpen()||apiPlayerWin()||$('modal').className!=='wrpm')return undefined;const t=apiText($('modal'),2000);closeModal();return t;}
// What reads say while a fight is open: the day clock holds, and advance would hand it to the night shift.
function apiWrOpen(){if(!wrOn()||!wrActive())return null;
  return {fights:S.wr.f.map(f=>({id:f.id,target:wrTgtNm(f.tgt),vector:f.vec,now:wrNowNm(f),secondsLeft:Math.max(0,f.T-f.t)})),
    note:'A DDoS fight is open in the War Room and the day clock holds. Read it with war_room, fight with act wrAddRule / wrCmd / wrRtbh / wrDivert / wrKnob, and run its clock with war_room_run. advance (days) hands every open fight to the night shift: the rest is played out at once with the rules you left.'};}
