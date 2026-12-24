/* ---------- The ruleset: one game, many doors ----------
   Every network carries its own rules (S.rules), picked when it starts and locked from then on. Modes are presets of
   these rules, not separate code: Normal comes as Change Freeze, On-call (the classic game) and BGP at 3 a.m.;
   Sandbox and Puzzles are presets too. Saves without rules load as On-call, so nothing changes for them.
   Scenarios and the weekly challenge run on On-call plus their own S.scn.rules (scnRule()). */
// sea: cable ships sail out to subsea cuts, or (timer) a cut mends on its own clock. confs: conference season.
// broke: deep in the red ends the game, or (rescue) a state loan keeps it going. moods: patient customers sour half as fast.
// pnis: PNIs and their augments wait for the other network's team, or (instant) are up the moment they are ordered.
const RULE_DEF={clock:true,chaos:'normal',lead:'real',market:true,money:'normal',gates:'ladder',sea:'ships',confs:true,broke:'lose',moods:'normal',pnis:'wait',mods:[]};
// Additional options a Normal game can start with (S.rules.mods), each on its own.
const GAME_MODS=['autarky','contracts','economics','geopolitics','gov','lifeline','optics','outcast','perseverance','rivals','scrubshift','wholesale'];
const GAME_MOD_ICON={autarky:'🪨',contracts:'📜',economics:'💸',geopolitics:'🗺️',gov:'🏛️',lifeline:'🛟',optics:'🌈',outcast:'🚫',perseverance:'💪',rivals:'⚔️',scrubshift:'🧽',wholesale:'📦'};
const GAME_MOD_NAME={autarky:tr('title.autarky_mode'),contracts:tr('title.contracts_mode'),economics:tr('title.economics_mode'),geopolitics:tr('title.geopolitics_mode'),gov:tr('title.gov_mode'),lifeline:tr('title.lifeline_mode'),optics:tr('title.optics_mode'),outcast:tr('title.outcast_mode'),perseverance:tr('title.perseverance_mode'),rivals:tr('title.rivals_mode'),scrubshift:tr('title.scrubshift_mode'),wholesale:tr('title.wholesale_mode')};
// Not for a Hyperscaler: it has rival clouds instead of rival ISPs, and a cloud buys little transit, at the bottom of the
// market, and sells no broadband, so its balance is set around the classic prices. No ministry buys from it either.
const HYPER_NO=['economics','gov','rivals','wholesale'],modOk=(id,ch)=>ch!=='hyper'||!HYPER_NO.includes(id);
const challengeModsOn=s=>!!(s&&s.rules&&Array.isArray(s.rules.mods)&&s.rules.mods.some(m=>GAME_MODS.includes(m)));
const RULE_LATE=['sea','confs','broke','moods','pnis'];
const RULE_OK={clock:[true,false],chaos:['none','calm','normal','spicy'],lead:['real','quick'],market:[true,false],money:['normal','infinite'],gates:['ladder','open'],sea:['ships','timer'],confs:[true,false],broke:['lose','rescue'],moods:['normal','patient'],pnis:['wait','instant']};
// i: icon, n: name, d: the one-line joke, x: what is different, in small print.
const PRESETS={
 soft:{i:'☕',n:tr('rules.best_effort'),d:tr('rules.no_sla_no_pager_no_promises'),x:tr('rules.rare_outages_no_ddos_pnis_at_once'),clock:true,chaos:'calm',lead:'quick',market:false,money:'normal',gates:'ladder',sea:'timer',confs:false,broke:'rescue',moods:'patient',pnis:'instant'},
 freeze:{i:'🧊',n:tr('rules.change_freeze'),d:tr('rules.nobody_touches_prod_even_the_backhoes'),x:tr('rules.a_third_of_the_outages_no_ddos_pnis'),clock:true,chaos:'calm',lead:'quick',market:false,money:'normal',gates:'ladder'},
 oncall:{i:'📟',n:tr('rules.on_call'),d:tr('rules.the_real_thing_your_pager_has'),x:tr('rules.real_lead_times_real_outages_a_real'),clock:true,chaos:'normal',lead:'real',market:true,money:'normal',gates:'ladder'},
 bgp:{i:'🔥',n:tr('rules.bgp_at_3_a_m'),d:tr('rules.everything_is_on_fire_and_it'),x:tr('rules.more_and_longer_outages_more_ddos'),clock:true,chaos:'spicy',lead:'real',market:true,money:'normal',gates:'ladder'},
 sandbox:{i:'🏖️',n:tr('common.sandbox'),d:tr('rules.a_billion_dollars_every_unlock_your'),x:tr('rules.infinite_money_everything_unlocked_quick'),clock:true,chaos:'none',lead:'quick',market:true,money:'infinite',gates:'open'},
 puzzle:{i:'🧩',n:tr('rules.puzzle'),d:tr('rules.one_small_network_one_tricky_goal'),x:tr('rules.no_clock_no_bills_nothing_breaks'),clock:false,chaos:'none',lead:'quick',market:false,money:'normal',gates:'open'},
};
const NORMAL_PRESETS=['soft','freeze','oncall','bgp'];
/* Levels: named bundles of a preset and challenges, picked on the title (S.rules.level). Nothing new underneath: a level
   is exactly its preset and mods, a Hyperscaler goes without the ones not for it (modOk), and anything else is 'custom'. Old saves have none. */
const DIFF={relaxed:{p:'soft',m:[],i:'🛋️',b:1,t:tr('title.lvtag_easy'),c:'#9BDA6C',n:tr('title.level_relaxed'),d:tr('title.level_relaxed_d')},
 normal:{p:'oncall',m:[],i:'🕘',b:2,t:tr('title.lvtag_normal'),c:'#57C4E5',n:tr('title.level_normal'),d:tr('title.level_normal_d')},
 realistic:{p:'oncall',m:['optics','geopolitics','rivals'],i:'🚨',b:3,t:tr('title.lvtag_hard'),c:'#FFD23F',n:tr('title.level_realistic'),d:tr('title.level_realistic_line')},
 extreme:{p:'bgp',m:['optics','geopolitics','rivals','perseverance','lifeline','scrubshift'],was:[['optics','geopolitics','rivals','perseverance','lifeline']],i:'🧯',b:4,t:tr('title.lvtag_brutal'),c:'#FF7A9C',n:tr('title.level_extreme'),d:tr('title.level_extreme_d')}};
const diffMods=(l,ch)=>DIFF[l].m.filter(m=>modOk(m,ch));
const sameSet=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
// The level a preset and mods add up to; with no charter known (a save) either form of the bundle counts.
// A level that gained a challenge (Scrub Shift joined Dumpster Fire) still names the games started before, with their locked rules.
const diffWas=(l,p,mods)=>own(DIFF,l)&&DIFF[l].p===p&&(DIFF[l].was||[]).some(w=>sameSet(mods,w)||sameSet(mods,w.filter(m=>modOk(m,'hyper'))));
function diffOf(p,mods,ch){for(const l of Object.keys(DIFF))if(DIFF[l].p===p&&(ch===undefined?sameSet(mods,DIFF[l].m)||sameSet(mods,diffMods(l,'hyper')):sameSet(mods,diffMods(l,ch))))return l;return 'custom';}
// How often things break, against the classic game. Spicy outages also last half as long again.
const CHAOS={none:{i:'😴',n:tr('rules.chaos_none'),d:tr('rules.nothing_ever_breaks'),m:0},calm:{i:'🧊',n:tr('rules.chaos_calm'),d:tr('rules.a_cut_now_and_then'),m:0.35},normal:{i:'📟',n:tr('rules.chaos_normal'),d:tr('rules.like_the_real_game'),m:1},spicy:{i:'🔥',n:tr('rules.chaos_spicy'),d:tr('rules.your_pager_never_sleeps'),m:1.8}};
const SPICY_LONG=1.5,LEAD_QUICK=10;
function rule(k){const r=S&&S.rules;return r&&r[k]!==undefined?r[k]:RULE_DEF[k];}
const modeOn=id=>!!(S&&S.mode==='normal'&&S.rules&&Array.isArray(S.rules.mods)&&S.rules.mods.includes(id));
/* Real optics mode (the optical rework, docs/optical-rework.md): fibers count spectrum in GHz and subsea power, optics reach what
   ships today. Opt-in while it is tried out; a scenario can turn it on with rules.optics. Every rework rule asks optRw(). */
const optRw=()=>modeOn('optics')||scnRule('optics');
/* Real economics (a challenge): transit, the last mile and the evening rush cost what they cost a real ISP (#499, #564).
   Every rule of it asks realEco(); without it, and for a Hyperscaler, the game is the classic one. */
const realEco=()=>modeOn('economics')&&!hyper();
// Lifeline mode: the home POP can never be decommissioned.
const homeKept=c=>c===S.home&&modeOn('lifeline');
function rulePreset(){const p=S&&S.rules&&S.rules.preset;return p&&Object.prototype.hasOwnProperty.call(PRESETS,p)?p:'oncall';}
const shipsOn=()=>rule('sea')!=='timer',confsOn=()=>rule('confs')!==false;
function gatesOpen(){return rule('gates')==='open';}
function chaosMul(){const c=CHAOS[rule('chaos')];return c?c.m:1;}
// Days until something ordered arrives: as quoted, or a tenth of it (at least a day) with quick lead times.
// A scenario with rules.quick (Pair Pressure) gets quick lead times on top of On-call: its puzzle is the glass, not the wait.
function leadDays(n){return rule('lead')==='quick'||scnRule('quick')?Math.max(1,Math.round(n/LEAD_QUICK)):n;}
// A fresh, valid rules object: the preset's values, with any valid overrides on top.
function makeRules(preset,o){const p=Object.prototype.hasOwnProperty.call(PRESETS,preset)?preset:'oncall',P=PRESETS[p],r={preset:p};o=o&&typeof o==='object'?o:{};
  // The later rules are written only where they differ from the classic game, so older networks' rules stay as they were.
  for(const k of Object.keys(RULE_OK)){const d=P[k]!==undefined?P[k]:RULE_DEF[k],v=RULE_OK[k].includes(o[k])?o[k]:d;if(!RULE_LATE.includes(k)||v!==RULE_DEF[k])r[k]=v;}
  r.mods=Array.isArray(o.mods)?[...new Set(o.mods.filter(m=>GAME_MODS.includes(m)))]:[];
  if(o.level==='custom'||own(DIFF,o.level))r.level=NORMAL_PRESETS.includes(p)?diffOf(p,r.mods)===o.level||diffWas(o.level,p,r.mods)?o.level:'custom':undefined;if(r.level===undefined)delete r.level;
  return r;}
// What the HUD and the share card say about the rules. On-call says nothing: it is the game.
// ruleTags(): the same as separate tags, so the share card can wrap between them and never inside one.
function ruleTags(){const p=rulePreset();if(S&&S.mode==='sandbox'){const c=CHAOS[rule('chaos')];return [tr('common.sandbox')+(c&&rule('chaos')!=='none'?' '+c.i:'')];}
  const lv=S&&S.mode==='normal'&&S.rules&&S.rules.level;if(own(DIFF,lv))return [DIFF[lv].i+' '+DIFF[lv].n];
  const preset=p==='oncall'||p==='sandbox'?'':PRESETS[p].i+' '+PRESETS[p].n,mods=GAME_MODS.filter(id=>modeOn(id)&&modOk(id,charter())).map(id=>GAME_MOD_ICON[id]+' '+GAME_MOD_NAME[id]);return [preset,...mods].filter(Boolean);}
const ruleTag=()=>ruleTags().join(' ');
/* Spicy outages last longer: stretch a fresh incident by half, and exactly what it holds down (found by its ref, as
   clearInc() finds it), never something else that happens to end the same day. */
function stretchInc(i){if(rule('chaos')!=='spicy'||!i||!(i.until>S.day)||i.start!==S.day)return;const U=i.until,V=S.day+Math.ceil((U-S.day)*SPICY_LONG);if(V===U)return;i.until=V;
  const f=(o,k)=>{if(o&&o[k]===U)o[k]=V;},E=S.ev,T=i.type,r=i.ref,L=()=>S.links.find(l=>l.id===r);
  if(T==='cut'||T==='redsea'||T==='bufault'||T==='bupow'||T==='buwss'){for(const l of S.links)if(cutHits(l,r))f(l,'cut');}
  else if(T==='fatwave'||T==='label')f(L(),'cut');
  else if(T==='ctrlplane'){for(const id of Array.isArray(i.links)?i.links:[])f(S.links.find(l=>l.id===id),'cut');}
  else if(T==='amp'||T==='roadmff')f(L(),'eqDown');else if(T==='mtu')f(L(),'deg');else if(T==='loss')f(L()?.loss,'until');else if(T==='optic')f(L()?.chFail,'until');
  else if(T==='raman')f(L()?.pDown,'until');else if(T==='rdeg')f(S.roadm&&S.roadm[r],'f');
  else if(T==='alienfw'){for(const id of Array.isArray(i.links)?i.links:[])f(S.links.find(l=>l.id===id)?.chFail,'until');}
  else if(['crash','power','oops','cleaner','maint','shutdown'].includes(T))f(S.pops[r],'down');
  else if(T==='ring')f(S.pops[r],'ringcut');else if(T==='ac')f(S.pops[r],'hot');
  else if(T==='transit'||T==='prepend')f(S.transit.find(t=>t.id===r),'down');
  else if(T==='ixloop'&&E.ixdown)f(E.ixdown,r);else if(T==='fabric'&&E.fab)f(E.fab,r);
  else if(T==='lacp'){const [k,...x]=String(r).split(':'),id=x.join(':');f(k==='ix'?E.ixlacp&&E.ixlacp[id]:(k==='t'?S.transit:S.pni).find(o=>o.id===id)?.lacp,'until');}
  else if(T==='rpki'||T==='hijack')f(E.rpki,'until');else if(T==='leak'||T==='pmtud')f(E[T],'until');else if(T==='krroute'||T==='depeer')f(E,T);
  else if(T==='ddos')f(ddosAll(S,false).find(a=>a.id===i.atk),'until');}
