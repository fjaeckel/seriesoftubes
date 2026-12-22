#!/usr/bin/env node
// Scrub Shift difficulty check (docs/scrub-shift.md): plays fights headless with three scripted defenders and prints
// the grades. Not shipped; run it after changing the fight's numbers:  node scripts/scrub-shift-difficulty.js [runs]
// nothing: no rules at all. sloppy: "drop proto=udp" on every POP. competent: reads the flood (as top/dump would show it),
// writes precise rules scoped to the target's prefix at every ingress POP, upstream where a port is full, diverts to the
// scrubber what only it can see, and answers each change of tactics about 10 s later. excellent: the same in 2 s.
const { load } = require('../tests/harness');

const SETUP = `beginGame('Scrubbers','fra',{mode:'normal',preset:'oncall',rules:{mods:['scrubshift']}});if(UI.pendGame)ACT.pitchSkip();closeModal();UI.started=false;
  S.cash=1e9;S.lvl=4;S.nextFail=S.nextEvent=1e9;S.stats.wrQ=1;
  for(const c of ['ams','lon'])ACT.buildPop({city:c});for(const [a,b] of [['fra','ams'],['ams','lon'],['lon','fra']]){UI.pending={a,b};ACT.buildLink({tier:1});}closeModal();
  for(const c of ['fra','ams','lon'])ACT.launchBB({city:c});ACT.buyTransit({city:'fra',net:'cog',tier:1});ACT.buyTransit({city:'ams',net:'tng',tier:1});ACT.buyTransit({city:'lon',net:'tly',tier:1});
  S.biz.push({id:'g',type:'game',name:'Lag Lords',city:'fra',bw:10,rate:100,mood:80,since:0,reqs:[]},{id:'h',type:'host',name:'Hostess',city:'ams',bw:20,rate:60,mood:80,since:0,reqs:[]});
  S.day=60;compute();`;

// The defenders, in the page.
const DRIVER = `window.__plan=function(f,mem){const r=wrEval(f),cities=[...new Set(f.x.ex.map(e=>e.c))],add=(where,act,conds,val)=>{const k=where+'|'+conds;if(mem.has(k))return;mem.add(k);wrRuleAdd(f,{where,act,conds,val});};
  const sc=!!f.x.sc;
  for(const c of f.cs){if(!(c.g>0))continue;const s=c.s,dst=' dst=pfx';let m=null,scrubOnly=false;
    if(c.in){wrSet(f,'dnsonly',true);continue;}
    if(c.l7){if(sc){wrSet(f,'divert',true);wrSet(f,'challenge',true);}add('host','drop','rate>20');continue;}
    if(s.frag==='yes')m='frag=yes';
    else if(s.proto==='gre')m='proto=gre';
    else if(s.proto==='udp'&&typeof s.sport==='number')m='proto=udp sport='+s.sport;
    else if(s.proto==='tcp'&&s.flags==='S'){wrSet(f,'syncookies',true);if(sc){wrSet(f,'divert',true);wrSet(f,'synauth',true);}else for(const x of cities)add('edge:'+x,'limit','proto=tcp flags=s'+dst,Math.round(f.x.tb*100));continue;}
    else if(s.proto==='tcp'&&s.flags==='A'&&s.src==='spoof'&&sc){wrSet(f,'divert',true);wrSet(f,'synauth',true);continue;}
    else if(s.proto==='tcp'&&s.flags==='A'&&(f.tk==='bb'||f.tk==='isp'))m='proto=tcp flags=a sport!=443 sport!=80';
    else if(s.proto==='tcp'&&s.flags==='A'){for(const x of cities)add('edge:'+x,'drop','proto=tcp flags=a sport<32768'+dst);m=s.dport==='rand'?'proto=tcp flags=a dport>1023':null;if(!m)continue;}
    else scrubOnly=true;
    if(scrubOnly){if(sc){wrSet(f,'divert',true);add('scrub','drop','fp='+s.fp);}else for(const x of cities)add('edge:'+x,'limit','proto='+s.proto+' dport='+(s.dport)+dst,Math.round(f.x.tb*300));continue;}
    for(const x of cities)add('edge:'+x,'drop',m+dst);
    if(sc)add('scrub','drop',m+dst);
    for(const e of f.x.ex){const q=r.ex[e.k];if(!q||q.fac>0.95)continue;if(e.fs)add('fs:'+e.k,'drop',m+dst);else if(e.t1)add('tk:'+e.k,'drop',m+dst);}}};
window.__drive=function(strat,react){const mem=new Set();let seen='',due=-1;
  while(wrActive()){const f=wrFight();if(!f)break;const ids=f.cs.filter(c=>c.g>0).map(c=>c.id).join(',');
    if(strat==='sloppy'&&f.t===5)for(const c of new Set(f.x.ex.map(e=>e.c)))wrRuleAdd(f,{where:'edge:'+c,act:'drop',conds:'proto=udp'});
    if(strat==='competent'||strat==='excellent'){if(ids!==seen){if(due<0)due=f.t+react;if(f.t>=due){__plan(f,mem);seen=ids;due=-1;}}}
    wrTick(1);}
  const d=UI.wrDone[0];return {g:d.sc.grade,a:+d.sc.avail.toFixed(3),c:+d.sc.col.toFixed(4),mu:d.f.at.mu.join('+'),gone:d.f.at.gone};};`;

const STRATS = [['nothing', 0], ['sloppy', 0], ['competent', 10], ['excellent', 2]];
const VECS = ['dns', 'ntp', 'memcached', 'cldap', 'syn', 'ack', 'http', 'racknet', 'teamspooked'];
const TGTS = [['g', 'fra'], ['h', 'ams'], ['bb:lon', 'lon']];
const runs = +process.argv[2] || 1;
const tally = {};
// One page for every fight: a new game in it each time, the dice reseeded first. A page per fight kept about 13 MB each
// after its window closed (jsdom), so a few hundred fights ran out of memory.
const { ev } = load();
ev(DRIVER);
for (const [strat, react] of STRATS) tally[strat] = { S: 0, A: 0, B: 0, C: 0, F: 0, n: 0, avail: 0, col: 0 };
for (const scrub of [false, true]) for (const [tgt, city] of TGTS) for (const vec of VECS) {
  if ((vec === 'racknet' || vec === 'teamspooked') && tgt !== 'g') continue;
  for (let run = 0; run < runs; run++) for (const [strat, react] of STRATS) {
    ev(`__reseed(${1000 + run * 7919 + VECS.indexOf(vec) * 31});UI.wrDone=[];UI.wrCon=[];UI.wrTab=null;`);
    ev(SETUP);
    if (scrub) ev("S.scrubs=[{city:'fra',tier:0}];S.scrubMode='ondemand';compute()");
    ev(`(()=>{const a={id:'x1',city:'${city}',tgt:'${tgt}',vec:'${vec}',gbps:1,start:S.day,until:S.day+2,bh:false,carpet:false};wrNewAttack(a);S.ev.ddos=a;compute();runNow(ddosNewsRun());})()`);
    const o = ev(`__drive('${strat}',${react})`);
    const t = tally[strat]; t[o.g]++; t.n++; t.avail += o.a; t.col += o.c;
    if (process.env.V) console.log(scrub ? 'scrub' : '     ', tgt.padEnd(7), vec.padEnd(12), strat.padEnd(10), o.g, o.a, o.c, o.mu, o.gone ? 'gave up' : '');
  }
}
for (const [s, t] of Object.entries(tally)) console.log(s.padEnd(10), `S ${t.S}  A ${t.A}  B ${t.B}  C ${t.C}  F ${t.F}   avail ${(t.avail / t.n).toFixed(3)}  collateral ${(t.col / t.n).toFixed(4)}  (${t.n} fights)`);
process.exit(0);
