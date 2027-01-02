/* ---------- The AI boom: more and bigger AI circuits each year ----------
   Real spending on AI data centers roughly doubled in 2024 and kept climbing, so demand for giant AI circuits follows the
   in-game year. The boom only adds: its offers are drawn beside the ordinary ones (dayPost(), 10-day-tick.js) and wait in
   room of their own, so a small network sees as many ordinary customers as ever. aiBoom() is how many AI circuits call,
   against year 1. It is a pure function of the day, so old saves land in their year. Scenarios and the weekly challenge
   have no boom and only the first campuses, so their scores stay comparable (M4); a Hyperscaler's runs are its own. */
const AI_BOOM=[1,1.5,2,2.5,3],AI_OPEN=4;
const boomOff=()=>!S||!!S.scn||hyper(),boomYear=()=>boomOff()?1:cal(S.day).y;
const aiBoom=()=>AI_BOOM[Math.min(AI_BOOM.length,boomYear())-1];
// The boom's kinds, and the sizes past their ordinary ones (BIZ_T[].opts) its offers reach, one more each year from year 2.
const AI_X={gpu:[1600,3200],ai:[3200,6400,12800],hyper:[12800,25600],aiwan:[25600],mtrain:[12800],ingest:[]};
const aiOpts=t=>BIZ_T[t].opts.concat(AI_X[t].slice(0,boomYear()-1));
// Past the ordinary sizes a circuit pays less per Gbps, as waves do (F8): four times the biggest pays about 2.6 times as much.
const aiVol=(t,bw)=>{const o=BIZ_T[t].opts;return Math.min(1,Math.pow(o[o.length-1]/bw,0.3));};
// An AI customer that grows past those sizes gets the same volume price, or growing would be the way round it; one that
// shrinks back pays the smaller size's again.
const aiResize=(b,was)=>{if(AI_X[b.type]&&aiBoom()>1)b.rate=Math.round(b.rate*aiVol(b.type,b.bw)/aiVol(b.type,was));};
// The boom's offers waiting: lists with a limit of their own leave them out.
const boomN=()=>S.offers.reduce((a,o)=>a+(o.boom?1:0),0);
// Campuses open over the calendar (MEGA[].on). Only open ones call.
const megaOn=()=>{const y=boomYear();return MEGA.filter(m=>(m.on||1)<=y);};
// The campuses a city's panel names: the open ones, and those to come with their year (a game without the boom has none to come).
const megaList=c=>MEGA.filter(m=>m.c===c&&(!boomOff()||!m.on)).map(m=>`<b>${esc(m.n)}</b>`+((m.on||1)>boomYear()?' '+tr('ai_boom.opens_in_year',{y:m.on}):'')).join(', ');
// New Year's Day, from level 3, where AI calls: the boom's new level, and the campuses opening (yours first, three by name).
function aiBoomDay(d){const c=cal(d);if(c.m!==0||c.d!==1||c.y<2||boomOff()||lvl()<3)return;
  if(c.y<=AI_BOOM.length)ntc('world',tr('ai_boom.year_grows',{x:AI_BOOM[c.y-1].toLocaleString(LANG)}),'');
  const op=MEGA.filter(m=>m.on===c.y).sort((a,b)=>!!S.pops[b.c]-!!S.pops[a.c]),n=op.length-3,list=op.slice(0,3).map(m=>`<b>${esc(m.n)}</b> (${CITY[m.c].name})`).join(', ');
  if(op.length)ntc('world',n>0?trn('ai_boom.campuses_open_more',n,{list}):tr('ai_boom.campuses_open',{list}),'');}
