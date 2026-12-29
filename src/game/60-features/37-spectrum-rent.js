/* ---------- renting spectrum (Real optics, docs/optical-rework.md Proposal 9) ----------
   A computer-run carrier rents you 75 GHz blocks (WW_GHZ) on its line system for 1 to 3 years, and you light them with
   your own optics: a link of kind 'spec' that routes like your own fiber (your optics, your reach on the route's length,
   your router ports). Each route has one host (SPX_HOSTS, by WAVECO index, picked from the route alone), whose line system (a DF_SYS id in l.sys)
   decides the vendor (an alien wave where your transponder's differs) and the widest channel it lets on. You are its
   tenant: its maintenance windows (a week's notice, a night down), its cuts (no rush repair) and its noisy neighbours
   (your optics a mode down for days) are your outages. On the link: host, blocks, term (years), ch, mo, ready, end (the
   term's last day; it renews at the market price), and only while on, mw (the day of a booked window) and noisy (until). */
// Each host's line systems (DF_SYS ids, so vendor and reach come from the same tables as yours), the first whose span
// limit the route meets, and the widest channel it lets on.
const SPX_HOSTS=[
 {sys:['cl'],w:300},
 {sys:['metro','open'],w:225},
 {sys:['roadm'],w:150},
 {sys:['metro','open'],w:300},
 {sys:['raman'],w:225},
 {sys:['metro','open'],w:150},
];
const SPX_BLOCKS=[1,2,3,4,8,16],SPX_TERMS=[1,2,3],SPX_TERM_X={1:1,2:0.9,3:0.8},SPX_DAYS=7,SPX_NOTICE=7,SPX_MW_P=1/90,SPX_CUT_P=1/500,SPX_NOISE_P=1/250;
// The route's host, the same in every game, and the glass it rents out: a pair on the cable where dark fiber is sold at sea.
const rsHost=(a,b)=>hstr(edgeKey({a,b})+'|spec')%SPX_HOSTS.length,rsH=l=>SPX_HOSTS[l.host]||SPX_HOSTS[0],
  rsSys=(h,km)=>{const ys=(SPX_HOSTS[h]||SPX_HOSTS[0]).sys;return ys.find(y=>km<=(DF_SYS[y].maxSpan||Infinity))||ys.at(-1);};
const rsKm=(a,b)=>{const sc=isSub(a,b)?subDfCable(a,b):null;return {km:sc?sc.km:landKm(a,b),sc};};
const rsTrench=(a,b,h)=>'spec:'+h+':'+edgeKey({a,b});
// Why nothing is for rent here: only in Real optics games, and only where dark fiber is for sale (5.11 geopolitics included).
const rsWhy=(a,b)=>!optRw()?tr('spectrum.only_in_real_optics'):osOnly(a)?tr('optical_grid.no_router_at_site',{city:CITY[a].name}):modeOn('autarky')?tr('spectrum.autarky_no_renting'):!dfAllowed(a,b)?dfNoWhy(a,b):glassLvl()<2?tr('fiber_modals.dark_fiber_unlocks_at_customer_level'):'';
// Whether any optic in the game could ever light n blocks rented here (#585): '' if one could, else why not. No regen
// sites on rented spectrum, and nothing wider than the host allows or the blocks hold. Checked when you sign.
const rsL=(a,b,n)=>{const h=rsHost(a,b),k=rsKm(a,b);return {kind:'spec',a,b,km:k.km,sub:!!k.sc,host:h,sys:rsSys(h,k.km),blocks:n,ch:[]};};
function rsNoWhy(a,b,n){const L=rsL(a,b,n),w=rsH(L).w,v={host:WAVECO[L.host],km:L.km.toLocaleString(),w};if(!optLv(L,w))return tr('spectrum.no_optic_ever',v);
  if(!optLv(L,Math.min(w,rsGhz(L)))){let g=Infinity;for(const o in OPT)if(optOk(o)&&optGhz(o,L)<=w&&optG(o,L)>0)g=Math.min(g,optGhz(o,L));return tr('spectrum.too_few_blocks',{...v,g,n:SPX_BLOCKS.find(x=>x*WW_GHZ>=g)});}
  return '';}
// A lease nothing can ever light (signed before #585): handing it back costs nothing.
const rsNever=l=>!optLv(l,Math.min(rsH(l).w,rsGhz(l)));
// A block a month: the route market's list price for spectrum (what carriers pay you for an alien wave), its heat today and
// the market, a little off for a longer term.
function rsBlockMo(a,b,t){const k=rsKm(a,b),r=cmRoute(a,b);r.km=k.km;r.sub=!!k.sc;
  return Math.max(1,Math.round(cmList(r,'spec')*clamp(Math.pow(cmHeat(r,'spec',S.day),0.6),0.7,1.35)*mkt()*(SPX_TERM_X[t]||1)));}
// The least a block ever costs on this route: the coolest heat and the market at its floor. A save never rents for less.
const rsMoMin=(a,b,t)=>{const k=rsKm(a,b);return Math.max(1,Math.round(cmList({km:k.km,sub:!!k.sc},'spec')*0.7*MK_FLOOR*(SPX_TERM_X[t]||1)));};
const rsGhz=l=>(l.blocks|0)*WW_GHZ,rsUsed=l=>{let w=0;for(const c of l.ch||[])if(OPT[c])w+=optGhz(c,l);return w;};
const rsFit=(l,o)=>optGhz(o,l)>rsH(l).w?0:Math.max(0,Math.floor((rsGhz(l)-rsUsed(l))/optGhz(o,l)));
// A noisy neighbour pushes an optic one mode down (none below: it loses lock).
const rsOptG=(o,l)=>{const g=optG(o,l);if(!g||!(l.noisy>S.day))return g;let m=0;for(const [x] of optModes(o,l))if(x<g&&x>m)m=x;return m;};
// What a rented link carries: its optics, never more of them than its blocks hold, nor one wider than the host allows.
const rsLit=l=>{if(!(l.ready<=S.day))return 0;const cap=rsGhz(l),w=rsH(l).w;let u=0,g=0,o=null,x=0,ow=0;
  for(const c of l.ch||[]){if(c!==o){o=c;x=OPT[c]?rsOptG(c,l):0;ow=OPT[c]?optGhz(c,l):Infinity;}if(ow>w||u+ow>cap)continue;u+=ow;g+=x;}return g;};
const rsOn=l=>rsLit(l)>0;
// Handing it back before the term ends: the rest of the term.
const rsBreak=l=>rsNever(l)?0:Math.max(0,Math.ceil((l.end-S.day)/30.42))*(l.mo||0);
function rsChWhy(l,o){const O=OPT[o],H=rsH(l);if(!O)return '';if(!techOk('opt',o,O.lvl))return tr('action_helpers.unlocks_at_customer_level_n',{n:O.lvl});
  if(optGhz(o,l)>H.w)return tr('spectrum.host_refuses_wider',{host:WAVECO[l.host],w:H.w,g:optGhz(o,l)});
  if(!optMode(o,l))return tr('spectrum.too_far_no_regen',{span:spanKm(l).toLocaleString(),max:optModes(o,l).at(-1)[1].toLocaleString()});
  if(rsFit(l,o)<1)return tr('spectrum.no_room',{free:Math.max(0,rsGhz(l)-rsUsed(l)).toLocaleString(),w:optGhz(o,l)});
  for(const c of [l.a,l.b]){const p=S.pops[c];if(p&&RG[p.rgen||0].cls<O.rg)return tr('action_helpers.needs_routers_with_pn_ports_or',{pn:RG[mainRG(O.rg)].pn,city:CITY[c].name});}return '';}
// The tenant's troubles, each also callable on its own (tests, a scenario).
function rsMaint(l){l.cut=Math.max(l.cut||0,S.day+1);delete l.mw;
  const i={type:'specmw',ref:l.id,until:S.day+1,msg:tr('spectrum.maintenance_tonight',{host:WAVECO[l.host],a:CITY[l.a].name,b:CITY[l.b].name}),cost:0};addInc(i);
  ntc('inc',`<b>${incTitle(i.type)}</b><br>${esc(i.msg)}`,'bad',[],incOpen(i));return i;}
function rsCut(l,dur=3+Math.floor(Math.random()*6)){const ref=l.trench||rsTrench(l.a,l.b,l.host);for(const x of S.links)if(cutHits(x,ref))x.cut=Math.max(x.cut||0,S.day+dur);
  const i={type:'speccut',ref,until:S.day+dur,msg:tr('spectrum.host_cut',{host:WAVECO[l.host],a:CITY[l.a].name,b:CITY[l.b].name,n:dur}),cost:0};addInc(i);
  ntc('inc',`<b>${incTitle(i.type)}</b><br>${esc(i.msg)}`,'bad',[],incOpen(i));return i;}
function rsNoise(l,days=3+Math.floor(Math.random()*8)){l.noisy=S.day+days;
  ntc('inc',tr('spectrum.noisy_neighbour',{host:WAVECO[l.host],a:CITY[l.a].name,b:CITY[l.b].name,n:days}),'bad',[{l:tr('common.open'),act:'selLink',args:{id:l.id}}]);}
// A day of renting: handovers, renewals, windows announced and held, neighbours, cuts. No dice without a rented link.
function rsDay(d){const ls=S.links.filter(l=>l.kind==='spec');if(!ls.length)return;const cm=chaosMul();
  for(const l of ls){const v={host:WAVECO[l.host],a:CITY[l.a].name,b:CITY[l.b].name},go=[{l:tr('common.open'),act:'selLink',args:{id:l.id}}];
    if(l.ready===d)ntc('build',trn('spectrum.handed_over',l.blocks,v),'good',go);
    if(l.ready<=d&&l.end<=d){l.mo=rsBlockMo(l.a,l.b,l.term)*l.blocks;l.end=d+365*l.term;ntc('money',trn('spectrum.renewed',l.term,{...v,price:fmt$(l.mo)}),'',go);}
    if(l.mw===d)rsMaint(l);
    else if(l.ready<=d&&!(l.mw>d)&&Math.random()<SPX_MW_P){l.mw=d+SPX_NOTICE;ntc('inc',tr('spectrum.maintenance_announced',{...v,date:dateStr(l.mw)}),'',go);}
    if(l.noisy<=d){delete l.noisy;ntc('inc',tr('spectrum.neighbour_quiet',v),'good',go);}
    if(!cm||l.ready>d)continue;
    if(!(l.cut>d)&&Math.random()<SPX_CUT_P*cm)rsCut(l);
    if(!(l.noisy>d)&&(l.ch||[]).length&&Math.random()<SPX_NOISE_P*cm)rsNoise(l);}}
/* A save's rented links: only in a Real optics game (rw), each whole or dropped, so a save never makes capacity. The host
   and its line system follow from the route; what the optics carry is capped by rsLit() however many are listed. The rent
   is never below rsMoMin(), and the term ends at most one term from its start or its last renewal (today at the latest). */
function rsSanitize(s,rw){s.links=s.links.filter(l=>{if(l.kind!=='spec')return true;
  if(!rw||!Number.isInteger(l.host)||l.host!==rsHost(l.a,l.b)||!SPX_BLOCKS.includes(l.blocks)||!SPX_TERMS.includes(l.term)||!(num(l.mo,0)>0)||!Number.isFinite(l.ready)||!Number.isFinite(l.end))return false;
  const k=rsKm(l.a,l.b);l.sys=rsSys(l.host,k.km);l.km=k.km;l.sub=!!k.sc;l.cable=k.sc?k.sc.cid:null;l.trench=rsTrench(l.a,l.b,l.host);l.own=false;
  l.ch=Array.isArray(l.ch)?l.ch.filter(o=>own(OPT,o)).slice(0,SPX_BLOCKS.at(-1)):[];l.mo=Math.max(Math.round(num(l.mo,0)),rsMoMin(l.a,l.b,l.term)*l.blocks);l.ready=Math.round(l.ready);l.end=clamp(Math.round(l.end),l.ready,Math.max(l.ready,s.day)+365*l.term);
  l.day=Math.min(s.day,Math.max(0,num(l.day,s.day)));if(!(Number.isInteger(l.mw)&&l.mw>s.day&&l.mw<=s.day+SPX_NOTICE))delete l.mw;if(!(Number.isInteger(l.noisy)&&l.noisy>s.day&&l.noisy<=s.day+30))delete l.noisy;
  for(const f of ['regen','pairs','sysP','pDown','list','seat','cs','cg','fp','seaPath','straight','hc','lay','ship2','chFail','eqDown','spares'])delete l[f];return true;});}
