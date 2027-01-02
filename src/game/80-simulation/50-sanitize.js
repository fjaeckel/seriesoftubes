const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const isCity=c=>typeof c==='string'&&own(CITY,c),isIx=x=>typeof x==='string'&&(own(CITY,x)||own(XIXM,x)||ixRiv(x)&&(m=>!!m&&own(m,x))((IXSV||S||{}).myIx)),isNet=n=>typeof n==='string'&&own(NET,n);
/* While sanitize() repairs a save: IXSV the save (a rival exchange of yours is an id only where that save runs it, and
   Wholesale's own repairs ask isIx() too), IXWS whether it is a Wholesale one. Null otherwise: the game's own. */
let IXWS=null,IXSV=null;
const num=(v,d=0)=>{v=+v;return Number.isFinite(v)?v:d;},int=(v,lo,hi,d)=>{v=Math.round(num(v,d));return Math.min(hi,Math.max(lo,v));};
/* Saves come from localStorage or from imported files, so treat them as untrusted: fill in anything
   missing, drop references to cities, networks or types that do not exist, and force numbers to be numbers. */
function sanitize(s){
  // A puzzle is never saved; a save that says otherwise is played as a normal game.
  if(s.mode==='puzzle')s.mode='normal';delete s.pz;IXWS=txSaveOn(s);IXSV=s;
  const arr=k=>{if(!Array.isArray(s[k]))s[k]=[];},obj=k=>{if(!s[k]||typeof s[k]!=='object'||Array.isArray(s[k]))s[k]={};};
  ['links','nni','transit','pni','caches','biz','offers','inc','usedNames','loans','loanOffers','hist','log'].forEach(arr);
  ['pops','ixp','rs','peers','myIx','done','ev','stats','ixn','ixPref','ixSite','confReg','ach','pairMet'].forEach(obj);
  s.v=1;s.name=String(s.name==null?'Packet Pals':s.name).slice(0,24);s.day=int(s.day,0,1e7,0);s.cash=num(s.cash,0);s.asn=int(s.asn,1,4294967294,200000);
  // Exchanges you run: a city's id, or a rival 'city~you' where the city has an exchange (#422), one per city.
  for(const c of Object.keys(s.myIx)){const m=s.myIx[c];if(!(isCity(c)||rivIxOk(c)&&!own(s.myIx,ixCity(c)))||!m||typeof m!=='object'){delete s.myIx[c];continue;}m.members=[...new Set(Array.isArray(m.members)?m.members.filter(isNet):[])];m.name=String(m.name||tr('common.your_ix')).slice(0,40);m.next=num(m.next,s.day);m.fab=int(m.fab,0,MYIX_FAB.length-1,0);}
  // Ids an exchange can have in this save: the world's, and a rival of yours that survived the check above.
  const ixOk=x=>isIx(x)||ixRiv(x)&&own(s.myIx,x);
  s.priceMul=num(s.priceMul,1);s.nextFail=num(s.nextFail,s.day+45);s.nextEvent=num(s.nextEvent,s.day+40);s.lvl=int(s.lvl,1,LEVELS.length,1);s.neg=int(s.neg,0,1e7,0);s.loanStrikes=int(s.loanStrikes,0,1e3,0);
  for(const k of Object.keys(s.stats)){const v=s.stats[k];if(k==='by'||k==='f'||k==='ddT'){if(!v||typeof v!=='object')s.stats[k]={};else for(const j of Object.keys(v))v[j]=num(v[j],0);}else if(typeof v!=='boolean')s.stats[k]=num(v,0);}
  for(const k of ['survived','incidents','peak'])s.stats[k]=num(s.stats[k],0);
  // The chaos monkey (2.0): saves without one get their first visit scheduled on the next day tick.
  {const m=s.monkey&&typeof s.monkey==='object'&&!Array.isArray(s.monkey)?s.monkey:{},on=m.on?1:0,o={next:m.next==null?null:int(m.next,0,1e7,s.day+90),on};
   if(on){o.start=int(m.start,0,s.day,s.day);o.until=int(m.until,o.start,o.start+400,s.day+30);o.snip=int(m.snip,0,1e7,s.day+3);o.n=int(m.n,0,1e4,0);o.hurt=int(m.hurt,0,o.n,0);o.c=isCity(m.c)?m.c:isCity(s.home)?s.home:null;}
   mkSane(m,o,s);s.monkey=o;}
  qlSane(s);// levels 14 to 16 (60-features/99-quality-levels.js)
  qxSane(s);// levels 17 to 32 (60-features/99-quality-trials.js)
  for(const c of Object.keys(s.pops)){const p=s.pops[c];if(!isCity(c)||!p||typeof p!=='object'){delete s.pops[c];continue;}if(p.sites!==undefined){p.sites=p.site2?int(p.sites,2,SITE_MAX,2):0;if(p.sites<3)delete p.sites;}p.routers=int(p.routers,1,RMAX*siteN(p),1);if(p.rupDay!==undefined)p.rupDay=num(p.rupDay,-1);if(p.rgen!==undefined)p.rgen=int(p.rgen,0,RG.length-1,0);p.down=num(p.down,0);if(p.bb&&typeof p.bb==='object')p.bb.d=num(p.bb.d,0);else p.bb=null;}
  if(!isCity(s.home))s.home=Object.keys(s.pops)[0]||'fra';
  opsSanitize(s);
  const tier=v=>int(v,0,PORT.length-1,0),lag=v=>int(v,1,LAG_MAX,1),plag=(v,c)=>int(v,1,pniLagTop(s.pops[c]),1),sid=v=>String(v==null?uid():v).slice(0,40);
  // Real optics (read as the rules below will keep it): 24 pairs in your own trench.
  // A scenario is an object or none, so the rules below and this line read the same mode.
  if(s.scn!==undefined&&!(s.scn&&typeof s.scn==='object'&&!Array.isArray(s.scn)))delete s.scn;
  const rw0=s.mode==='normal'&&!s.scn&&!!s.rules&&typeof s.rules==='object'&&!Array.isArray(s.rules)&&Array.isArray(s.rules.mods)&&s.rules.mods.includes('optics')||!!(s.scn&&s.scn.rules&&s.scn.rules.optics);
  s.links=s.links.filter(l=>l&&isCity(l.a)&&isCity(l.b)&&l.a!==l.b).map(l=>{l.id=sid(l.id);if(l.list!==undefined){const L=l.kind==='df'?cmClean(l.list):null;if(L)l.list=L;else delete l.list;}l.km=num(l.km,kmBetween(l.a,l.b));l.mo=num(l.mo,0);l.cut=num(l.cut,0);if(l.cname!=null)l.cname=String(l.cname).slice(0,60);if(l.pairs!==undefined)l.pairs=Math.min(l.sub?(l.cs?OWNSYS_PAIRS:SUB_PAIRS_MAX):rw0?PAIRS_RW:s.lvl>=PAIRS_LV?PAIRS_BIG:PAIRS_MAX,Math.max(1,Math.floor(+l.pairs)||1));if(l.kind!=='df'&&l.kind!=='vxc'&&l.kind!=='spec')l.kind='wave';if(l.kind==='wave')l.tier=int(l.tier,0,LT.length-1,0);if(l.cable&&(!own(CAB,l.cable)||!cablePair(l.cable,l.a,l.b)))l.cable=null;if(l.kind==='vxc'&&!own(VXC,l.vt))l.vt=0;if(l.kind==='df'){if(!own(DF_SYS,l.sys))l.sys='lite';l.ch=Array.isArray(l.ch)?l.ch.filter(o=>own(OPT,o)):[];l.ready=num(l.ready,0);if(l.day!==undefined)l.day=Math.min(s.day,Math.max(0,num(l.day,s.day)));for(const k of Object.keys(SUB_UPGRADES)){const f='sub'+k;if(l[f]!==undefined){if(l.own&&l.sub&&subUps(l).includes(k)&&Number.isFinite(l[f])&&l[f]>=0)l[f]=Math.round(l[f]);else delete l[f];}}if(l.seaPath!==undefined){if(l.own&&l.sub&&Array.isArray(l.seaPath)&&l.seaPath.length>=2&&l.seaPath.length<=2048&&l.seaPath.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90))l.seaPath=l.seaPath.map(p=>p.slice());else delete l.seaPath;}if(l.paid!==undefined){if(l.own&&l.sub&&Number.isFinite(l.paid)&&l.paid>=0)l.paid=Math.round(l.paid);else delete l.paid;}if(l.own&&l.sub&&!own(SEA_DESIGNS,l.seaDesign))l.seaDesign='standard';l.regen=int(l.regen,0,REGEN_MAX,0);}const deg=v=>v&&typeof v==='object'?{until:num(v.until,0),f:Math.min(1,Math.max(0,num(v.f,1)))}:null;if(l.loss)l.loss=deg(l.loss);return l;});
  for(const l of s.links)repairSubUpgradeDates(l,s.day);
  rsSanitize(s,rw0);
  jnSanitize(s,rw0);// joined fibers (20-world/67-fiber-joins.js), before anything reads their ids
  // Your own cable systems and their routes (95-modals/82-own-systems.js); every older cable of your own becomes one.
  sysSanitize(s);
  /* Metrics moved from each link to its city pair (#122). Older saves routed a pair at the lowest metric of its
     links, with all of them carrying traffic, so the pair keeps that metric and nothing goes on standby. */
  {const pm=s.pairMet,lo={};for(const l of s.links){if(l.metric!==undefined){const k=edgeKey(l),m=own(MET,l.metric)?l.metric:'normal';if(!lo[k]||MET[m].f<MET[lo[k]].f)lo[k]=m;}if(l.standby!==true)delete l.standby;}
   for(const l of s.links){const k=edgeKey(l);if(lo[k]&&l.metric===undefined)lo[k]='normal';delete l.metric;}
   for(const k in lo)pm[k]=lo[k];const ks=new Set(s.links.map(edgeKey));for(const k of Object.keys(pm)){const v=pm[k];
     if(v&&typeof v==='object'&&ks.has(k)){const mk=v.k==='w'?'w':'f';pm[k]={k:mk,v:clampM(mk,num(v.v,mk==='w'?60:1))};continue;}
     if(!ks.has(k)||typeof v!=='string'||!own(MET,v)||v==='normal')delete pm[k];}
   // A link's own metric (#437): a preset, or a custom one like the pair's.
   for(const l of s.links){const v=l.met;if(v===undefined||typeof v==='string'&&own(MET,v))continue;
     if(v&&typeof v==='object'){const mk=v.k==='w'?'w':'f';l.met={k:mk,v:clampM(mk,num(v.v,mk==='w'?60:1))};}else delete l.met;}}
  const degO=v=>v&&typeof v==='object'?{until:num(v.until,0),f:Math.min(1,Math.max(0,num(v.f,1)))}:null;
  s.transit=s.transit.filter(t=>t&&isCity(t.city)&&isNet(t.net)).map(t=>(t.lacp=degO(t.lacp),t.site=siteIn(t.site,s.pops[t.city]).slice(0,lag(t.n)),t.id=sid(t.id),t.hist=Array.isArray(t.hist)?t.hist.slice(-30).map(v=>Math.max(0,num(v,0))):[],t.tier=tier(t.tier),t.n=lag(t.n),t.down=num(t.down,0),t.clean=!!t.clean,t.carry===true||delete t.carry,t.premium=premOnlyAt(NET[t.net],t.city)||!!t.premium&&premCity(NET[t.net],t.city),t));
  s.pni=s.pni.filter(x=>x&&isCity(x.city)&&isNet(x.net)).map(x=>(x.lacp=degO(x.lacp),x.site=siteIn(x.site,s.pops[x.city]).slice(0,plag(x.n,x.city)),x.id=sid(x.id),x.tier=tier(x.tier),x.n=plag(x.n,x.city),x.sacrif=!!x.sacrif,x));
  // PNIs on order (#…): delivery day, a pending augment, and 1G for the one network that sells it
  for(const x of s.pni){if(x.ready!==undefined)x.ready=num(x.ready,0);if('sh' in x){const v=+x.sh;if(v>0)x.sh=Math.min(1,v);else delete x.sh;}if(x.g1)x.g1=x.tier===0&&x.net==='dtk'?true:undefined;else delete x.g1;if(x.up){const u=x.up;x.up=u&&typeof u==='object'?{tier:tier(u.tier),n:plag(u.n,x.city),ready:num(u.ready,0),g1:!!u.g1&&x.net==='dtk'&&tier(u.tier)===0,...(siteIn(u.site,s.pops[x.city]).length>1?{site:siteIn(u.site,s.pops[x.city]).slice(0,plag(u.n,x.city))}:{})}:undefined;if(!x.up)delete x.up;}if(Math.max(x.n,(x.up&&x.up.n)||1)>PNI_LAG_MAX)x.site=siteTwo(x.site,s.pops[x.city]);}
  // Supply chain: a shortage and a price lock, both optional.
  {const H=s.hw&&typeof s.hw==='object'&&!Array.isArray(s.hw)?s.hw:{},o={};const sh=H.shock,lk=H.lock;
   if(sh&&typeof sh==='object'&&own(HW_SHOCK,sh.k))o.shock={k:sh.k,until:num(sh.until,0),mul:clamp(num(sh.mul,1),1,2)};
   if(lk&&typeof lk==='object')o.lock={until:num(lk.until,0),mul:clamp(num(lk.mul,1),1,HW_CAP)};s.hw=o;}
  // 2.0 replaced the peering inbox with the peering desk: keep the policy, drop the mail, max-prefix state and the AI.
  {const I=s.inbox&&typeof s.inbox==='object'&&!Array.isArray(s.inbox)?s.inbox:{},pol=s.ppol!==undefined?s.ppol:I.pol;s.ppol=PPOL.includes(pol)?pol:pol==='mine'?(IXWS?'mine':'selective'):'open';delete s.inbox;
    const wk=(x,rep)=>{if(!x||typeof x!=='object'||Array.isArray(x))return null;const o={w:int(x.w,0,1e7,0),a:int(x.a,0,1e5,0),d:int(x.d,0,1e5,0),ix:[...new Set((Array.isArray(x.ix)?x.ix:[]).filter(ixOk))].slice(0,PDESK_IX)};
     // n: the networks' own asks the policy declined (Wholesale); the report's policy may be Only on my exchange there.
     if(IXWS&&x.n>0)o.n=int(x.n,0,1e5,0);if(rep)o.p=PPOL.includes(x.p)||IXWS&&x.p==='mine'?x.p:'open';return o;};
   s.pdesk=wk(s.pdesk);s.pdeskRep=wk(s.pdeskRep,1);}
  {const sp={};if(s.spares&&typeof s.spares==='object')for(const k in s.spares)if(own(OPT,k)){const v=Math.floor(+s.spares[k]);if(v>0)sp[k]=Math.min(999,v);}s.spares=sp;}
  /* Subsea glass has no regen sites, consortium seats included (older saves could buy some on a seat). Clear them, and send
     any optic that cannot reach end to end without them back to the spares shelf, so nothing paid for is lost. */
  for(const l of s.links)if(l.sub&&l.regen){l.regen=0;if(Array.isArray(l.ch))l.ch=l.ch.filter(o=>{if(!own(OPT,o)||optMode(o,{km:l.km,sub:true,regen:0}))return true;s.spares[o]=Math.min(999,(s.spares[o]||0)+1);return false;});}
  s.caches=s.caches.filter(x=>x&&isCity(x.city)&&isNet(x.net)&&NET[x.net].cache).map(x=>(x.id=sid(x.id),x.site=siteIn(x.site,s.pops[x.city])[0],x.g===CACHE_BIG?x.g=CACHE_BIG:delete x.g,x));
  for(const c of Object.keys(s.ixp)){if(!ixOk(c))delete s.ixp[c];else s.ixp[c]=tier(s.ixp[c]);}
  // DE-Kicks personal prices: only numbers, and none above the ceiling (older saves compounded them without one).
  if(s.dk&&typeof s.dk==='object'){const dk=s.dk;for(const k of ['m','lastQ'])if(dk[k]&&typeof dk[k]==='object'){for(const c of Object.keys(dk[k])){const v=k==='m'?dk[k][c]:dk[k][c]&&dk[k][c].m;
    if(!(typeof v==='number'&&v>0&&isFinite(v)))delete dk[k][c];else if(k==='m')dk.m[c]=Math.min(v,DK_MAX);else dk.lastQ[c].m=Math.min(v,DK_MAX);}}else if(k==='m')dk.m={};}
  for(const k of ['rs','ixn','ixPref','ixSite'])for(const c of Object.keys(s[k]))if(!ixOk(c))delete s[k][c];if(s.ixCut&&typeof s.ixCut==='object'){for(const c of Object.keys(s.ixCut))if(!ixOk(c))delete s.ixCut[c];else s.ixCut[c]=Math.min(1,Math.max(0.6,num(s.ixCut[c],1)));}else delete s.ixCut;
  for(const c of Object.keys(s.ixn))s.ixn[c]=lag(s.ixn[c]);for(const c of Object.keys(s.ixSite))s.ixSite[c]=siteIn(s.ixSite[c],s.pops[ixCity(c)]).slice(0,s.myIx[c]?4:s.ixn[c]||1);
  for(const k of Object.keys(s.peers)){const [n,c]=k.split('@');if(!isNet(n)||!ixOk(c))delete s.peers[k];}
  const okBiz=b=>b&&own(BIZ_T,b.type)&&(!BIZ_T[b.type].nni||own(FAB,b.prov))&&isCity(b.city)&&(!b.city2||isCity(b.city2))&&(!b.sites||Array.isArray(b.sites)&&b.sites.every(isCity));
  const fixBiz=b=>{b.id=sid(b.id);b.name=String(b.name||tr('common.customer')).slice(0,80);b.bw=num(b.bw,1);b.rate=num(b.rate,0);if(b.fee!==undefined)b.fee=num(b.fee,0);if(b.start!==undefined)b.start=num(b.start,0);if(b.dur!==undefined)b.dur=num(b.dur,1);if(b.slots!==undefined)b.slots=num(b.slots,0);if(b.what!==undefined)b.what=String(b.what).slice(0,200);if(b.broker!==undefined)b.broker=!!b.broker;if(!Array.isArray(b.reqs))b.reqs=[];b.reqs=b.reqs.filter(r=>own(REQS,r));if(b.mood!==undefined)b.mood=num(b.mood,100);if(b.pm!==undefined)b.pm=num(b.pm,b.mood||100);if(b.exp!==undefined)b.exp=num(b.exp,0);if(b.latMax!=null)b.latMax=num(b.latMax,10);if(b.route&&!own(RT,b.route))b.route='normal';if(b.p!==undefined)b.p=Array.isArray(b.p)?[...new Set(b.p.filter(x=>typeof x==='string'&&own(CLOUD_PRODUCTS,x)))]:[];if(b.ck!==undefined&&!own(CLOUD_TENANTS,b.ck))b.ck='startup';if(b.rg!==undefined&&!isCity(b.rg))delete b.rg;if(b.due!==undefined)b.due=num(b.due,0);if(b.win!==undefined)b.win=num(b.win,180);if(b.live!==undefined)b.live=!!b.live;if(b.link!==undefined&&typeof b.link!=='string')delete b.link;if(b.pin!==undefined){const p=b.pin;if(!Array.isArray(p)||p.length<2||p.length>64||!p.every(isCity)||new Set(p).size!==p.length||!BIZ_T[b.type].l2||b.sites||p[0]!==b.city||p[p.length-1]!==b.city2)delete b.pin;}return b;};
  {const ids=new Map(s.links.map(l=>[l.id,l]));s.biz=s.biz.filter(okBiz).map(b=>clFix(s,unpackBiz(fixBiz(b),ids)));}s.offers=s.offers.filter(okBiz).map(fixBiz);txBizFix(s);
  // Contracts (#178): the bandwidth market an offer was priced in, who referred it, and the month-by-month tally.
  for(const o of s.offers){if(!(typeof o.mk==='number'&&o.mk>0&&o.mk<=5))delete o.mk;if(typeof o.ref!=='string')delete o.ref;if(o.boom)o.boom=1;else delete o.boom;if(o.refN!==undefined)o.refN=String(o.refN).slice(0,80);}clFixState(s);salesFix(s);
  // Sponsorships and capacity conferences (#168): registrations are true or 'sp', the glow and the pending deals are checked.
  for(const k of Object.keys(s.confReg))s.confReg[k]=s.confReg[k]==='sp'?'sp':!!s.confReg[k];
  if(s.conf){const c=s.conf;if(typeof c!=='object'||!own(REG,c.reg))s.conf=null;else s.conf={until:num(c.until,0),reg:c.reg,name:String(c.name||'').slice(0,40),sp:!!c.sp};}
  // The backbone's technology: a save from before it with Auto-TE bought keeps the old rules on RSVP-TE (legacy).
  // The standard POP build (#240): a router model and how many.
  {const d=s.popStd;s.popStd=d&&typeof d==='object'&&Number.isInteger(d.g)&&RG[d.g]?{g:d.g,rt:int(d.rt,1,RMAX,1)}:null;}
  // Router lifecycle and procurement (96-router-life.js). A save from before it: its routers are new today (t0, rday).
  {const L=s.rlc,day=num(s.day,0),ok=g=>Number.isInteger(+g)&&!!RG[+g];if(L&&typeof L==='object'&&!Array.isArray(L)){const on={},w={};
    for(const g in L.on||{})if(ok(g))on[+g]=num(L.on[g],0);for(const g in L.w||{})if(ok(g))w[+g]=int(L.w[g],0,4,0);s.rlc={t0:num(L.t0,0),on,w};
    for(const c in s.pops){const p=s.pops[c];if(p.rday!==undefined)p.rday=Math.min(day,num(p.rday,day));}}
   else{s.rlc={t0:day,on:{},w:{}};for(const c in s.pops)s.pops[c].rday=day;}
   for(const c in s.pops){const p=s.pops[c];if(p.ru!==undefined){p.ru=int(p.ru,0,p.routers||1,0);if(!p.ru)delete p.ru;}}
   const sp={};if(s.rsp&&typeof s.rsp==='object')for(const g in s.rsp){const x=s.rsp[g];if(ok(g)&&x&&typeof x==='object'){const n=int(x.n,0,999,0);if(n)sp[+g]={n,d:Math.min(day,num(x.d,day)),u:int(x.u,0,n,0)};}}s.rsp=sp;
   s.rgFav=Array.isArray(s.rgFav)?[...new Set(s.rgFav.filter(g=>Number.isInteger(g)&&!!RG[g]))].sort((a,b)=>a-b):[];s.rkeep=s.rkeep===true;}
  // POP standards by kind (#315): micro, medium, regional hub, and which POP is which.
  ptSanitize(s);
  {const c=s.core&&typeof s.core==='object'?s.core:null,lv=c?int(c.lv,0,4,0):(s.te?2:0);s.core={lv,run:c?int(c.run,0,lv,lv):lv};if(c?c.legacy===true:!!s.te)s.core.legacy=true;if(c&&c.lab===true)s.core.lab=true;if(c&&c.since!==undefined)s.core.since=num(c.since,0);}
  s.capDeal=s.capDeal&&typeof s.capDeal==='object'&&own(CAP_ROUTES,s.capDeal.c)?{at:num(s.capDeal.at,0),c:s.capDeal.c}:null;
  s.inc=s.inc.filter(i=>i&&typeof i.type==='string').map(i=>(i.type==='maxpfx'&&(i.type='ixloop'),i.id=sid(i.id),i.until=num(i.until,s.day),i.cost=num(i.cost,0),i.msg=String(i.msg||'').slice(0,400),i.fix=i.fix==null?undefined:String(i.fix).slice(0,60),i));
  // A cut on one segment of a branched cable (65-cut-units.js) names a segment the catalog still has, else the whole cable.
  // A fault of a branch leg (25-branch-faults.js) on a leg the catalog no longer has is dropped: on the whole cable it
  // would take down the trunk too.
  s.inc=s.inc.filter(i=>{const m=typeof i.ref==='string'&&/^cab:([^:]+):[^:]*$/.exec(i.ref);if(!m||CSEG.has(i.ref))return true;if(BU_TYPES.includes(i.type))return false;i.ref='cab:'+m[1];return true;});
  // Cable ships (85-incidents/50-cable-ships.js): voyages of known ships, and what a subsea cut knows about its ship.
  {const F=s.fleet&&typeof s.fleet==='object'&&!Array.isArray(s.fleet)?s.fleet:{},o={};
   for(const id of Object.keys(F)){const f=F[id];if(!own(SHIP,id)||!f||typeof f!=='object')continue;const n=k=>num(f[k],s.day);
     const v={inc:typeof f.inc==='string'?f.inc.slice(0,40):null,link:typeof f.link==='string'?f.link.slice(0,40):'',t:clamp(num(f.t,0.5),0,1),e:f.e==='b'?'b':'a',dep:n('dep'),arr:n('arr'),done:n('done'),back:n('back'),fx:num(f.fx,0),fy:num(f.fy,0)};
     if(f.rs!=null){v.rs=n('rs');v.rt=clamp(num(f.rt,0),0,1);}v.arr=Math.max(v.arr,v.dep);v.done=Math.max(v.done,v.arr);v.back=Math.max(v.back,v.done);if(v.back>s.day)o[id]=v;}
   s.fleet=o;
   for(const i of s.inc){if(i.type==='shunt'&&i.fail!=null){const f=Math.round(+i.fail);if(Number.isFinite(f)&&f>=s.day&&f<i.until)i.fail=f;else delete i.fail;}if(!(i.type==='cut'||i.type==='bufault')||i.st==null){for(const k of ['ship','seaq','st','sw','sp','sl'])delete i[k];continue;}
     i.st=clamp(num(i.st,0.5),0.03,0.97);i.sw=int(i.sw,1,30,4);i.sp=int(i.sp,0,60,0);i.sl=typeof i.sl==='string'?i.sl.slice(0,40):'';i.rushed=!!i.rushed||undefined;
     if(i.ship!=null&&!(own(SHIP,i.ship)&&o[i.ship]&&o[i.ship].inc===i.id))i.ship=null;if(i.ship==null){i.ship=null;i.seaq=1;}else delete i.seaq;}
   for(const l of s.links)if(l.ship2&&l.kind==='df'&&l.own&&l.sub)l.ship2=1;else delete l.ship2;
   // A lay ship held by a delay (#322): only on your own subsea cable still being laid.
   for(const l of s.links){const v=l.lay;if(v===undefined)continue;if(!(v&&typeof v==='object'&&!Array.isArray(v)&&l.kind==='df'&&l.own&&l.sub&&l.ready>s.day)){delete l.lay;continue;}
     const t=Math.round(clamp(num(v.t,s.day),0,l.ready));l.lay={s:Math.round(clamp(num(v.s,s.day),0,Math.min(s.day,t))),q:clamp(num(v.q,0),0,1),t};}}
  s.loans=s.loans.filter(l=>l&&own(BANKS,l.bank));for(const l of s.loans){if(l.model!==undefined&&!['balloon','storm','transit','astro'].includes(l.model))delete l.model;for(const k of ['apr0','cut','share'])if(l[k]!==undefined&&!isFinite(+l[k]))delete l[k];
    // Every number a loan's bill reads, as a number in range: a string or 1e308 here would turn cash into NaN.
    for(const k of ['amount','got','bal','pay'])l[k]=Math.min(1e13,Math.max(0,num(l[k],0)));if(l.model==='balloon'||l.model==='transit')l.pay=0;// a penalty once set one (#531)for(const k of ['apr','apr0'])if(l[k]!==undefined)l[k]=Math.min(10,Math.max(0,num(l[k],0)));
    if(l.share!==undefined)l.share=Math.min(1,Math.max(0,num(l.share,0)));l.left=int(l.left,0,6000,0);l.term=int(l.term,0,6000,0);l.start=int(l.start,0,1e7,s.day||0);if(!Array.isArray(l.covs))l.covs=[];l.covs=l.covs.filter(c=>own(COVS,c));}s.loanOffers=s.loanOffers.filter(l=>l&&own(BANKS,l.bank));
  s.usedNames=[...new Set(s.usedNames.filter(x=>typeof x==='string'))];s.log=s.log.filter(e=>e&&typeof e.t==='string').slice(0,LOG_KEEP).map(e=>{const o=e.o&&typeof e.o==='object'&&e.o.a==='inbox'?{a:'tab',v:'nets'}:e&&e.o&&typeof e.o==='object'&&LOG_OPEN.includes(e.o.a)?(e.o.a==='bank'||e.o.a==='ops'||e.o.a==='optx'||e.o.a==='badges'?{a:e.o.a}:typeof e.o.v==='string'&&e.o.v.length<=64&&(e.o.a!=='city'||isCity(e.o.v))&&(e.o.a!=='tab'||LOG_TABS.includes(e.o.v))?{a:e.o.a,v:e.o.v}:null):null;
    return {id:typeof e.id==='string'&&e.id.length<=40?e.id:uid(),d:num(e.d,0),t:e.t.slice(0,600),h:typeof e.h==='string'?e.h.slice(0,200):'',k:LOG_KINDS.includes(e.k)?e.k:'',at:Number.isFinite(+e.at)?+e.at:0,o,n:int(e.n,1,9999,1)};});
  // One scrubbing center became a list (#117): older saves carry theirs over.
  if(!Array.isArray(s.scrubs))s.scrubs=s.scrubAt&&isCity(s.scrubAt)?[{city:s.scrubAt,tier:s.scrubTier}]:[];delete s.scrubAt;delete s.scrubTier;
  {const seen=new Set();s.scrubs=s.scrubs.filter(x=>x&&typeof x==='object'&&isCity(x.city)&&s.pops[x.city]&&!seen.has(x.city)&&seen.add(x.city)).map(x=>({city:x.city,tier:int(x.tier,0,SCRUB_TIERS.length-1,0)}));}
  s.scrubMode=s.scrubMode==='ondemand'?'ondemand':'always';
  {const A=s.ddosAuto&&typeof s.ddosAuto==='object'?s.ddosAuto:{};s.ddosAuto={rtbh:A.rtbh===true,scrub:A.scrub!==false};}
  if(s.stats&&s.stats.ddT&&typeof s.stats.ddT==='object')s.stats.ddT={port:s.stats.ddT.port?1:0,fs:s.stats.ddT.fs?1:0,rtbh:s.stats.ddT.rtbh?1:0};else if(s.stats)delete s.stats.ddT;
  // Keep the legacy primary attack so old saves and imports remain compatible; additional floods overlap it.
  const repairAttack=a=>{if(!a||typeof a!=='object'||!isCity(a.city)||!s.pops[a.city]||!own(DDOS_VEC,a.vec))return null;
    a.id=sid(a.id);a.gbps=Math.max(0,num(a.gbps,2));a.until=num(a.until,s.day);a.bh=!!a.bh;a.start=Math.max(0,Math.min(s.day,num(a.start,s.day)));a.until=Math.min(a.until,a.start+Math.ceil(7*SPICY_LONG));
    // Attacks before 2.2 hit a city and came in on one port: they now hit someone in it, and spread (#242).
    delete a.entries;delete a.entry;delete a.ixbh;delete a.fresh;
    if(typeof a.tgt!=='string'||(a.tgt.startsWith('bb:')?a.tgt!=='bb:'+a.city:!s.biz.some(b=>b.id===a.tgt&&b.city===a.city))){
      const bs=s.biz.filter(b=>b.city===a.city&&BIZ_T[b.type]&&!BIZ_T[b.type].l2&&!BIZ_T[b.type].fiber).sort((x,y)=>(DD_W[y.type]||1)-(DD_W[x.type]||1)||y.bw-x.bw);a.tgt=bs.length?bs[0].id:'bb:'+a.city;}
    a.carpet=!!a.carpet;a.sac=a.sac?1:0;a.colMax=clamp(num(a.colMax,0),0,1);if(a.worst!==undefined)a.worst=clamp(num(a.worst,1),0,1);
    if(a.eng!==undefined){a.eng=num(a.eng,a.start);a.eng=Math.max(a.start,Math.min(s.day,a.eng));}
    if(a.who!==undefined&&!FLOOD_WHO.includes(a.who))delete a.who; // a label from the list, never text from the file
    a.sla=Array.isArray(a.sla)?a.sla.filter(x=>typeof x==='string').slice(0,s.biz.length):[];return a;};
  const attacks=[s.ev.ddos,...(Array.isArray(s.ev.ddosMore)?s.ev.ddosMore:[])].map(repairAttack).filter(Boolean).slice(0,14);
  if(attacks.length)s.ev.ddos=attacks[0];else delete s.ev.ddos;s.ev.ddosMore=attacks.slice(1);
  for(const a of attacks){for(const k of ['au','scr','hk'])if(a[k]!==undefined)a[k]=a[k]?1:0;}
  // The DDoS tab's history: plain fields only, known vectors, cities and customer types, numbers in range, newest first.
  s.ddosLog=(Array.isArray(s.ddosLog)?s.ddosLog:[]).filter(e=>e&&typeof e==='object'&&own(DDOS_VEC,e.v)&&isCity(e.c)&&DDOS_O.includes(e.o)).slice(0,DDOS_LOG).map(e=>{const d=int(e.d,0,Math.max(0,num(s.day,0)),0);
    return {d,s:int(e.s,0,d,d),g:clamp(num(e.g,0),0,1e6),v:e.v,c:e.c,t:typeof e.t==='string'&&own(BIZ_T,e.t)?e.t:'',n:typeof e.n==='string'&&own(BIZ_T,e.t)?e.n.slice(0,60):'',o:e.o,w:clamp(num(e.w,1),0,1),x:clamp(num(e.x,0),0,1),bh:int(e.bh,0,2,0),sc:e.sc?1:0,hk:e.hk?1:0};});
  s.ddosStarts=(Array.isArray(s.ddosStarts)?s.ddosStarts:attacks.map(a=>a.start)).filter(d=>typeof d==='number'||typeof d==='string').map(Number).filter(d=>Number.isFinite(d)&&d>s.day-7&&d<=s.day).sort((a,b)=>a-b).slice(-14);
  s.auV=s.auV===1?1:0;if(s.auNews!==true)delete s.auNews;
  // Badges: S.ach[id] is the day it was earned (any save); S.achP[id] the variant (2.0). A missing variant is the standard one.
  for(const k of Object.keys(s.ach))s.ach[k]=num(s.ach[k],0);
  {const p=s.achP&&typeof s.achP==='object'&&!Array.isArray(s.achP)?s.achP:{};s.achP={};for(const k of Object.keys(s.ach))s.achP[k]=typeof p[k]==='string'&&own(BVAR,p[k])?p[k]:'oncall';}
  if(s.merged){const o={};if(typeof s.merged==='object')for(const m of MERGERS)if(isFinite(s.merged[m.id]))o[m.id]=+s.merged[m.id];s.merged=Object.keys(o).length?o:undefined;}
  /* The rules (2.0) follow from the mode, as the doors set them, and nothing else: a save without them is the classic
     game, On-call. Scenarios and the weekly run on On-call; a sandbox keeps only its chaos; a Normal game one of the
     three Normal presets, unchanged (its validated mods kept). So an edited or imported save cannot stop the clock or print money. */
  {const r=s.rules&&typeof s.rules==='object'&&!Array.isArray(s.rules)?s.rules:{};
  const m={mods:s.mode==='normal'&&!s.scn?r.mods:[]};s.rules=s.scn&&typeof s.scn==='object'?makeRules('oncall',m):s.mode==='sandbox'?makeRules('sandbox',{...m,chaos:r.chaos}):makeRules(NORMAL_PRESETS.includes(r.preset)?r.preset:'oncall',{...m,level:s.mode==='normal'?r.level:undefined});}
  // Real optics: straight builds and hollow core only on your own land fiber, hollow core up to HC.km (50-dark-fiber.js).
  {const rw=s.mode==='normal'&&s.rules.mods.includes('optics')||!!(s.scn&&typeof s.scn==='object'&&s.scn.rules&&s.scn.rules.optics);
   // Reach (60-reach-and-subsea.js): the first load with the new table gives the fibers already bought 90 days; none without the mode.
   if(!rw)delete s.reachGrace;else s.reachGrace=Number.isFinite(s.reachGrace)&&s.reachGrace>=0?int(s.reachGrace,0,s.day+REACH_GRACE,0):s.day+REACH_GRACE;
   for(const l of s.links){const ok=rw&&l.kind==='df'&&l.own&&!l.sub;if(l.straight!==undefined&&!(ok&&l.straight===true))delete l.straight;if(l.hc!==undefined&&!(ok&&l.hc===true&&l.km<=HC.km))delete l.hc;}
   // A line system per pair (39-line-systems.js): every pair of a land fiber gets one from l.sys, an unknown one becomes
   // the ROADMaster; pair 0 is l.sys. Without the mode, one line system per fiber as ever.
   // One line system per fiber: a swap booked for its customers (#537) is the next one up, at most MNT_NOTICE days away.
   for(const l of s.links){if(l.mntDn!==undefined){if(l.kind==='df'&&Number.isFinite(l.mntDn)&&l.mntDn>s.day)l.mntDn=s.day+1;else delete l.mntDn;}
    if(l.kind!=='df'||!rw||l.sub){if(l.kind==='df'&&DF_SYS[l.sys].rw)l.sys='roadm';delete l.sysP;delete l.pDown;const m=l.mnt;
     if(m&&typeof m==='object'&&l.kind==='df'&&own(DF_SYS,m.y)&&m.y===({lite:'roadm',roadm:'cl'})[l.sys]&&Number.isFinite(m.day))l.mnt={p:0,y:m.y,day:Math.max(s.day,Math.min(Math.round(m.day),s.day+MNT_NOTICE))};else delete l.mnt;continue;}
    const n=l.own?Math.max(1,l.pairs|0):1,P=Array.isArray(l.sysP)?l.sysP:[];l.sysP=Array.from({length:n},(_,i)=>P[i]===undefined?l.sys:own(DF_SYS,P[i])?P[i]:'roadm');l.sys=l.sysP[0];
    const d=l.pDown,m=l.mnt,ix=p=>Number.isInteger(p)&&p>=0&&p<n;
    if(d!==undefined){if(d&&typeof d==='object'&&ix(d.p)&&Number.isFinite(d.until)&&d.until>s.day){l.pDown={p:d.p,until:Math.min(Math.round(d.until),s.day+3)};if(d.mnt)l.pDown.mnt=1;}else delete l.pDown;}
    if(m!==undefined){if(m&&typeof m==='object'&&ix(m.p)&&own(DF_SYS,m.y)&&Number.isFinite(m.day))l.mnt={p:m.p,y:m.y,day:Math.max(s.day,Math.min(Math.round(m.day),s.day+MNT_NOTICE))};else delete l.mnt;}}
   // The optical grid (39-optical-grid.js): ROADM cards, optical sites and express waves; none without the mode.
   lpSanitize(s,rw);}
  // The template for new fibers (#383): a line system and optic of this game, or none.
  {const t=s.fibTpl;s.fibTpl=t&&typeof t==='object'&&own(DF_SYS,t.sys)&&(!DF_SYS[t.sys].rw||rw0)?{sys:t.sys,o:own(OPT,t.o)?t.o:'',n:own(OPT,t.o)?int(t.n,0,TPL_MAX,0):0,spares:t.spares===true}:null;}
  specSanitize(s);lcSanitize(s);
  repSanitize(s);// after the rules and the charter
  termSanitize(s);// supplier terms (#561): an old save's services are past their term
  cmFix(s);
  optxFix(s);
  caiFix1(s);
  pieSanitize(s);pieIncFix(s);volFix(s);pstFix(s);
  txFix(s);// Wholesale's rule, bar and cool-downs (60-features/42-transit-market.js)
  govFix(s);// public sector: null until the first government business (80-simulation/61-gov.js)
  fedSanitize(s);// multiplayer: null unless this save joined (60-features/86-fed-state.js)
  fedpSanitize(s);// other players' networks and this one's published terms (60-features/89-fedplay-*.js)
  soloMet(s);// after everything above that can drop a link or an express wave
  rvFix(s);// Rival ISPs: null unless the modifier is on (60-features/38-rival-isps.js)
  wrSanitize(s);// Scrub Shift (16-scrub-shift-fight.js)
  if(s.te){if(typeof s.te!=='object')s.te=null;else{s.te.on=!!s.te.on;s.te.l2=s.te.l2===true;s.te.script=typeof s.te.script==='string'?s.te.script.slice(0,4000):'';
    // Which city each name in the script stands for; older saves get what it meant when it was deployed.
    const a=s.te.at;s.te.at=a&&typeof a==='object'&&!Array.isArray(a)?Object.fromEntries(Object.entries(a).filter(([,c])=>isCity(c)).slice(0,120)):teParse(s.te.script,TE_WAS).at;}}
  IXWS=IXSV=null;return s;}
function migrate(s){sanitize(s);
  // Older saves have one contract per broker sale: fold a carrier's alien waves on one fiber into one contract.
  {const one=new Map();s.biz=s.biz.filter(b=>{if(b.type!=='wwave')return true;const k=b.link+'|'+b.name,a=one.get(k);if(!a){one.set(k,b);return true;}
    a.slots=(a.slots||0)+(b.slots||0);a.rate=(a.rate||0)+(b.rate||0);a.since=Math.min(a.since??0,b.since??0);a.mood=Math.min(a.mood??100,b.mood??100);a.folded=true;return false;});
   for(const a of one.values())if(a.folded){delete a.folded;const l=s.links.find(x=>x.id===a.link);if(l)a.what=wwWhat(l,a.slots);}}if(s.scn&&s.scn.id==='stg'&&s.scn.rules&&typeof s.scn.rules==='object')s.scn.rules.local=true;if(s.scn&&s.scn.id==='gangnam'&&s.scn.rules&&typeof s.scn.rules==='object')s.scn.rules.sender=true;
  // A published weekly scenario keeps its file in the save: checked again here; a bad one plays on as the in-browser weekly.
  if(s.scn&&typeof s.scn==='object'&&s.scn.wk!==undefined){const d=wsValid(s.scn.wk,s.scn.key);if(d){s.scn.wk=d;s.scn.home=d.city;s.scn.run=Number.isInteger(s.scn.run)&&s.scn.run>=0?s.scn.run:0;}else{delete s.scn.wk;delete s.scn.home;delete s.scn.run;}}
  for(const b of [...s.biz,...s.offers])if(Array.isArray(b.reqs))b.reqs=b.reqs.filter(k=>!REQS[k]||!REQS[k].can||(isCity(b.city)&&(!b.city2||isCity(b.city2))&&REQS[k].can(b,s)));if(s.ltv!==2){for(const l of s.links)if(l.kind==='wave'&&l.tier>=3)l.tier=Math.min(LT.length-1,l.tier+1);s.ltv=2;}if(s.dk){s.dk.m=s.dk.m||{};s.dk.add=s.dk.add||{};s.dk.ret=s.dk.ret||{};s.dk.retUsed=s.dk.retUsed||{};}s.hist=s.hist||[];s.loans=s.loans||[];s.loanOffers=s.loanOffers||[];s.loanStrikes=s.loanStrikes||0;for(const l of s.links||[])if(!l.kind)l.kind='wave';
  for(const c in s.pops){const p=s.pops[c];if(p.rgen===undefined){let g=0;const need=(i,key)=>{const k=RG.findIndex(r=>r[key]>=i);if(k>g)g=k;};
    for(const l of s.links||[])if((l.a===c||l.b===c)&&l.kind==='wave')need(l.tier,'maxLT');
    for(const t of s.transit||[])if(t.city===c)need(t.tier,'maxP');for(const x of s.pni||[])if(x.city===c)need(x.tier,'maxP');if(s.ixp&&s.ixp[c]!==undefined)need(s.ixp[c],'maxP');p.rgen=g;}}for(const b of s.biz||[])if(!b.reqs)b.reqs=BIZ_T[b.type]&&BIZ_T[b.type].div?['diverse']:[];for(const o of s.offers||[])if(!o.reqs)o.reqs=[];if(!s.lvl)s.lvl=1;s.nni=(Array.isArray(s.nni)?s.nni:[]).filter(x=>x&&own(FAB,x.prov)&&isCity(x.city)&&Number.isInteger(x.tier)&&!!NNI[x.tier]);for(const x of s.nni){const n=Math.floor(+x.n||1);if(n>1)x.n=Math.min(LAG_MAX,n);else delete x.n;}s.cnLic=s.cnLic||{state:'none'};s.ev=s.ev||{};for(const l of s.links){if(!l.kind)l.kind='wave';if(l.mo===undefined)l.mo=Math.round(waveMo(l.km,l.sub,l.tier)*(l.mult||1));}for(const c in s.pops){if(!s.pops[c].routers)s.pops[c].routers=1;}
  {const all=NETS.filter(n=>!n.fed).map(n=>n.id),seen=Array.isArray(s.seen)?s.seen.filter(x=>typeof x==='string'):null,fresh=seen?all.filter(id=>!seen.includes(id)):all;
    if(fresh.length&&(s.day||0)>0){const g=s.grace&&s.grace.until>s.day&&Array.isArray(s.grace.nets)?s.grace:{nets:[]};s.grace={until:s.day+GRACE_DAYS,nets:[...new Set(g.nets.filter(x=>typeof x==='string').concat(fresh))],fresh:seen?fresh.length:0};}
    s.seen=all;}
  // Australian pricing and peering changed in place (#148): a save that was already there gets told once.
  if(s.auV!==1){if((s.day||0)>0&&Object.keys(s.pops).some(c=>CITY[c].au))s.auNews=true;s.auV=1;}
  // Months were 30 days before #257: the intern's budget month counts calendar months now, so it does not reset early.
  if(s.calV!==1){if(s.ops&&s.ops.mon===Math.floor((s.day||0)/30))s.ops.mon=monthIdx(s.day||0);s.calV=1;}
  if(s.grace&&(typeof s.grace!=='object'||!isFinite(s.grace.until)||!Array.isArray(s.grace.nets)))s.grace=null;if(s.grace)s.grace.nets=s.grace.nets.filter(isNet);
  // The guided first game is a step number or nothing. A network with fiber and a customer is past it: no coach on load.
  if(s.tut!=null&&(!(Number.isInteger(s.tut)&&s.tut>=0&&s.tut<TUT.length)||s.links.length&&s.biz.length))s.tut=null;
  return s;}
