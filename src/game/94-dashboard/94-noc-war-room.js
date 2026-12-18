/* ---------- The NOC window's War Room (Scrub Shift, docs/scrub-shift.md) ----------
   In a Scrub Shift game the wallboard has one more window: the War Room itself while a fight is open, drawn by the game's own
   wrHtml() from the copy of S (the per-second evaluation is worked out again here, read-only, once per copy), and between
   fights the shift's standing rules and latest grades. Looking around (panes, the traffic view, the rule being built) stays in
   this window; everything that changes a fight goes to the game (NOC_GO) and comes back with the next copy.
   The console and the latest grades live in the game's UI, not in S: the copy carries them (nocWr), only in a Scrub Shift
   game, the console only while a fight is open. Nothing here runs in the game window but nocWr. */
const nocWr=()=>{if(!wrOn())return null;const D=(UI.wrDone||[]).map(d=>({f:{id:d.f.id,vec:d.f.vec,tgt:d.f.tgt},sc:{grade:d.sc.grade}}));
  return wrActive()?{con:UI.wrCon||[],done:D}:D.length?{done:D}:null;};
// What came in is only drawn, escaped, and its postmortem buttons go back to the game by index.
function nocWrState(w){const ok=a=>Array.isArray(a)?a.slice(0,80):[];
  UI.wrCon=ok(w&&w.con).filter(l=>l&&typeof l.t==='string'&&WR_CON_K.includes(l.k));
  UI.wrDone=ok(w&&w.done).filter(d=>d&&d.f&&d.sc&&WR_GRADES.includes(d.sc.grade)).slice(0,5);}
function nwWarHtml(){
  if(!wrActive())return `<div class="nw-h"><h3>🧽 ${esc(tr('title.scrubshift_mode'))}</h3></div><div class="nw-wr nw-calm">${wrDashHtml(true)}</div>`;
  const f=wrShown();UI.wrTab=f.id;if(!WR_LAST.has(f))WR_LAST.set(f,wrEval(f));
  return `<div class="nw-h"><h3>🚨 ${esc(tr('wr.war_room'))}</h3></div><div class="nw-wr">${wrHtml(f,false,true)}</div>`;}
// After a copy arrives, and after a tap that only changes this window's view (wrRender() lands here in the NOC window).
function nwWarDraw(){const e=NOCW.built&&NOCW.view==='wall'&&S&&wrOn()?$('nwWar'):null;if(!e)return;
  const h=nwWarHtml();if(e._h!==h){e._h=h;morph(e,h);if(wrActive())wrAfterDraw(e,wrShown());}}
// The War Room's buttons as this window runs them (after the game's actions were turned into messages, 90-noc-window.js).
function nocWrActs(){Object.assign(ACT,{
  wrFocus:({id}={})=>{if(!wrFight(id))return;UI.wrTab=id;UI.wrArm=false;nwWarDraw();},
  wrArm:({on}={})=>{UI.wrArm=wrBool(on);nwWarDraw();},
  // Only the hand-over reaches the game: there is no War Room to hide here.
  wrClose:(a={})=>{UI.wrArm=false;if(a&&wrBool(a.handover))nocFwd('wrClose',a);nwWarDraw();},
  // The rule built here, sent whole: the game has a builder of its own.
  wrDeploy:()=>{const f=wrCur(),B=wrB();if(!f||!B.w.length||!B.m.length)return;
    nocFwd('wrDeploy',{id:f.id,where:B.w.join(','),act:B.a,val:B.v,conds:B.m.join(' ')});B.w=[];UI.wrMsg=null;nwWarDraw();},
  // The console line goes to the fight on show here, not to the one the game tab shows.
  wrSend:()=>{const el=$('wrIn'),v=el?el.value.trim():'',f=wrCur();if(!v||!f)return;el.value='';UI.wrHi=-1;nocFwd('wrCmd',{id:f.id,line:v});},
});}
