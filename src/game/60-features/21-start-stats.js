/* ================= WHICH GAMES PEOPLE START =================
   One event per game started, naming its mode, and for a classic game the whole combination it runs with: charter,
   preset, modifiers, multiplayer and hand-changed rules. Ridiculytics counts events by name only (it drops any
   properties), so the combination is the name. Names are built only from fixed lists, never from anything a player
   types, so their number stays bounded for the collector's event cap. */
const START_MOD={autarky:'a',contracts:'c',economics:'e',geopolitics:'g',gov:'s',lifeline:'l',optics:'o',outcast:'u',perseverance:'p',rivals:'r',wholesale:'w'};
// Rules changed by hand away from the preset's own values.
function startCustom(r){const P=PRESETS[r.preset]||{};
  return Object.keys(RULE_OK).some(k=>(r[k]!==undefined?r[k]:RULE_DEF[k])!==(P[k]!==undefined?P[k]:RULE_DEF[k]));}
// classic game: "<charter>.<preset>.<modifier letters or ->[.mp][.x]", e.g. broker.oncall.or.mp
function startCombo(k){const r=S.rules||{},m=GAME_MODS.filter(x=>(r.mods||[]).includes(x)).map(x=>START_MOD[x]).join('');
  return `${k}.${rulePreset()}.${m||'-'}${UI.startMp?'.mp':''}${startCustom(r)?'.x':''}`;}
// At beginGame: the mode. A classic game's combination waits for its charter (startCharter).
function startStats(){
  if(S.mode==='sandbox'){track('start_sandbox');track('combo_sandbox.'+(own(CHAOS,rule('chaos'))?rule('chaos'):'none'));return;}
  if(S.scn){if(S.scn.key)track('start_weekly_scenario');else{track('start_scenario');if(SCN.some(x=>x.id===S.scn.id))track('scn_'+S.scn.id);}return;}
  if(S.mode!=='normal')return;
  UI.startMp=!!UI.fedGo;track('start_classic');track('preset_'+rulePreset());for(const x of GAME_MODS)if(modeOn(x))track('mod_'+x);
  if(S.rules&&(S.rules.level==='custom'||own(DIFF,S.rules.level)))track('level_'+S.rules.level);}
// When a classic game's charter is signed: the full combination.
function startCharter(k){track('start_'+k);track('combo_'+startCombo(k));UI.startMp=false;}
// Puzzles, the weekly puzzle and the architect runs (which are puzzles underneath).
function startPuzzle(def){track(/^ar_/.test(def.id)?'start_architect':def.key?'start_weekly_puzzle':'start_puzzle');}
