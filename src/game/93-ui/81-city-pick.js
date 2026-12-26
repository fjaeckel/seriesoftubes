/* ---------- City picker: a search box inside a panel or a window ----------
   The cable-system planner and the branch window pick their cities here: type part of a city, a country or an exchange,
   or take one of the nearest. It shares the find box's index, rows and keys (80-find-city.js: #findIn, #findList), so
   only one is open at a time. act is the action a pick runs, with {v: city}. */
const CP={},CP_N=30,CP_STAY=['spAdd','spStub']; // CP: what each picker offers, as last drawn; CP_STAY: these take one city after another
// The open picker's input (of one action, or of any), or null.
const cpIn=act=>{const el=document.querySelector('.cpick.on #findIn');return el&&(!act||el.dataset.cp===act)?el:null;};
const cpBox=act=>document.querySelector(`[data-cpick="${act}"]`);
// cs: the cities it offers now; near: the landings a distance can be measured from, in their order (none: no distances).
function spCitySel(act,cs,lead,near){CP[act]={cs,lead,near:near||[]};const el=cpIn(act);return cpHtml(act,!!el,el?el.value:'');}
function cpHtml(act,open,q=''){const {lead}=CP[act];
  if(!open)return `<div class="cpick" data-cpick="${act}"><button class="cpopen" data-act="cpOpen" data-args="${esc(JSON.stringify({act}))}"><span aria-hidden="true">🔍</span> ${esc(lead)}</button></div>`;
  return `<div class="cpick on" data-cpick="${act}"><div class="cphead"><b>${esc(lead.replace(/…$/,''))}</b>${UI.cpGot?`<span class="meta">✓ ${esc(tr('own_sys.city_added',{city:CITY[UI.cpGot].name}))}</span>`:''}</div>
    <div class="cpbar"><input class="t" id="findIn" data-cp="${act}" type="search" enterkeyhint="go" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(tr('find.city_country_or_exchange'))}" aria-label="${esc(lead)}" aria-controls="findList" value="${esc(q)}">${btn(tr('common.done_8dd3'),'cpClose',{},'ghost sm')}</div>
    ${cpFromRow(act)}<div id="findList" class="findlist cplist" role="list">${cpRows(act,q)}</div></div>`;}
// Which landing the distances count from: the nearest of them all, or one the player names.
function cpFromRow(act){const {near}=CP[act];if(near.length<2)return '';const f=near.includes(UI.cpFrom)?UI.cpFrom:'';
  return `<div class="cpfrom"><span class="meta">${tr('own_sys.distance_from')}</span>${segB(tr('own_sys.nearest_landing'),'cpFrom',{c:''},!f)}${near.map(c=>segB(esc(CITY[c].name),'cpFrom',{c},f===c)).join('')}</div>`;}
// Typos between q and the closest start of t: a wrong, missing, extra or swapped letter each.
function typoDist(q,t,max){t=t.slice(0,q.length+max);let b=null,a=Array.from({length:t.length+1},(_,j)=>j);
  for(let i=1;i<=q.length;i++){const r=[i];for(let j=1;j<=t.length;j++){const c=q[i-1]===t[j-1]?0:1;r[j]=Math.min(a[j]+1,r[j-1]+1,a[j-1]+c);if(b&&j>1&&q[i-1]===t[j-2]&&q[i-2]===t[j-1])r[j]=Math.min(r[j],b[j-2]+1);}b=a;a=r;}
  return Math.min(...a);}
// As cityScore, for a word with one typo (two in a long one): 6 a city's name, 7 its country, 8 its exchange or DC, -1 none.
function cityTypo(e,q){q=findWords(q).join(' ');const max=q.length<4?0:q.length<8?1:2;if(!max)return -1;
  const W=e.typo||(e.typo=[e.name,e.ctry,e.xtra].map(s=>{const w=findWords(s);return w.map((_,i)=>w.slice(i).join(' '));}));
  for(let i=0;i<W.length;i++){const d=Math.min(...W[i].map(t=>typoDist(q,t,max)));if(d<=max)return 6+i+d/10;}return -1;}
// Why a city typed by name is not on offer, when that is plain; '' otherwise.
const cpWhyNot=(c,near,act)=>near.includes(c)?tr('own_sys.city_is_already_a_landing',{city:CITY[c].name}):!cityOn(c)?'':cnCity(c)?tr('own_cable.nobody_gives_a_foreign_network_a'):!landing(c)?tr('own_cable.city_has_no_cable_landing_station',{city:CITY[c].name}):!spLand(c)?sysFar(c):act==='spStub'&&!spCoast(c)?tr('own_sys.no_spot_at_sea_for_a',{city:CITY[c].name}):'';
// What matches, as {why, rows: [city, km, the landing it is measured from]}: best match first, then the closest (with
// nothing to measure from, your POPs and then the biggest cities). Typos only count when no name matches as typed.
function cpFind(act,q){q=fold(q);const {cs,near}=CP[act],ok=new Set(cs),from=near.includes(UI.cpFrom)?[UI.cpFrom]:near,H=new Map();let named=!q,why='';
  if(q){const ix=findIndex();for(const e of ix){if(!ok.has(e.id))continue;const s=e.name===q?-1:cityScore(e,q);if(s<0&&e.name!==q)continue;
      H.set(e.id,s===3&&!(' '+e.ctry).includes(' '+q)?3.5:s);if(s<3)named=true;}
    if(!named&&q.length>2)why=ix.filter(e=>!ok.has(e.id)&&e.name.startsWith(q)).sort((a,b)=>(CITY[b.id].P||0)-(CITY[a.id].P||0)).map(e=>cpWhyNot(e.id,near,act)).find(Boolean)||'';
    if(!named&&!why)for(const e of ix)if(ok.has(e.id)&&!H.has(e.id)){const s=cityTypo(e,q);if(s>=0)H.set(e.id,s);}
  }else for(const c of cs)H.set(c,0);
  const mine=c=>S.pops[c]?0:1;
  return {why,rows:[...H].map(([c,s])=>{let km=0,x='';for(const n of from){const d=kmBetween(n,c);if(!x||d<km){km=d;x=n;}}return [c,km,x,s];})
    .sort((a,b)=>a[3]-b[3]||a[1]-b[1]||mine(a[0])-mine(b[0])||(CITY[b[0]].P||0)-(CITY[a[0]].P||0))};}
function cpRows(act,q){const {why,rows}=cpFind(act,q),n=UI.cpMore?rows.length:CP_N,p=t=>`<p class="meta cpnote">${t}</p>`;
  if(!rows.length)return p(why?esc(why):tr('find.no_city_matches_q',{q:esc(q.trim())}));
  return (why?p(esc(why)):'')+rows.slice(0,n).map(([c,km,x],i)=>findRow({k:'city',id:c,act:'cpPick',args:{act,v:c}},i===UI.findAt,x?tr('own_sys.km_from_city',{km:km.toLocaleString(),city:CITY[x].name}):'')).join('')
    +(rows.length>n?`<button class="row findrow findmore" role="listitem" data-act="cpMore" data-args="{}"><span class="grow meta">${tr('dashboard.n_more',{n:rows.length-n})}</span></button>`:'');}
/* A panel is patched by position (morph()): a landing more before an open picker would swap out the box being typed in.
   Pad or trim the rows before it first, so it stays the same box: its text, the caret, a half-typed Japanese word and
   the phone's keyboard all survive. a: the panel's body; b: its new content. */
function cpHold(a,b){const el=cpIn(),x=el&&a.contains(el)?el.closest('.cpick'):null,y=x&&b.querySelector(`[data-cpick="${x.dataset.cpick}"]`);if(!y)return;
  const at=n=>[...n.parentNode.childNodes].indexOf(n);let d=at(y)-at(x);for(;d>0;d--)x.before(document.createElement('i'));for(;d<0;d++)x.previousSibling.remove();}
function cpShut(){const el=cpIn(),act=el&&el.dataset.cp;if(!act)return;cpBox(act).outerHTML=cpHtml(act,false);if(byKeys)cpBox(act).firstChild.focus({preventScroll:true});}
