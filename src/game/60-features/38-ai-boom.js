/* ---------- The AI boom: giant AI circuits grow with the calendar ----------
   Real AI data center capex roughly doubled in 2024 and kept climbing through 2027, so demand for giant AI circuits is a
   multiplier of the in-game year: about today's level in year 1, steeply more through years 2 to 5, then flat. It is a
   pure function of the day (no state, nothing saved): old saves simply land in their year's boom. Scenarios and the
   weekly challenge keep year-1 demand, so their scores stay comparable (M4). */
const AI_BOOM=[1,2,3.5,5,6];
const aiBoom=()=>S&&!S.scn?AI_BOOM[Math.min(AI_BOOM.length,cal(S.day).y)-1]:1;
/* Per AI customer type: w its weight in the offer pool before the boom, n0 how many of its sizes (smallest first) call in
   year 1. The boom adds bigger sizes and more offers; the smallest sizes never go away. */
const AI_T={gpu:{w:2,n0:2},ai:{w:2,n0:2},hyper:{w:2,n0:3},aiwan:{w:2,n0:2},mtrain:{w:1,n0:3},ingest:{w:1,n0:3}};
const aiOpts=t=>{const T=BIZ_T[t],A=AI_T[t];return A?T.opts.slice(0,Math.min(T.opts.length,A.n0+Math.round((aiBoom()-1)/1.5))):T.opts;};
// Bigger circuits pay less per Gbps (as waves do, F8): anything up to 1.6T pays as ever, 25.6T a bit over half.
const aiVol=bw=>Math.min(1,Math.pow(1600/Math.max(1,bw),0.2));
// Campuses open over the calendar (MEGA[].on, a year; none means from the start). Only open ones call.
const megaOn=()=>{const y=cal(S.day).y;return MEGA.filter(m=>(m.on||1)<=y);};
const megaAt=(c,on=megaOn())=>on.some(m=>m.c===c);
// New Year's Day: the boom's new level, and the campuses opening this year (classic games from level 3, where AI calls).
function aiBoomDay(d){const c=cal(d);if(c.m!==0||c.d!==1||c.y<2||hyper()||S.scn||lvl()<3)return;
  if(c.y<=AI_BOOM.length)ntc('world',tr('ai_boom.year_grows',{x:AI_BOOM[c.y-1]}),'');
  const op=MEGA.filter(m=>m.on===c.y);if(op.length)ntc('world',tr('ai_boom.campuses_open',{list:op.map(m=>`<b>${esc(m.n)}</b> (${CITY[m.c].name})`).join(', ')}),'');}
