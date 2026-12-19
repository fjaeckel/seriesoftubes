/* A rival exchange of your own (#422): founding one in a city that already has an IX.
   Data model: exchanges already have ids, the incumbent the city's id and challengers 'city~n' (XIX). Yours is one
   more challenger, 'city~you': S.myIx['fra~you'] holds it exactly like a founded exchange in an empty city, and
   S.ixp/S.rs/S.peers/R.useIx key it by that id, so a port on the incumbent ('fra') and your own rival ('fra~you') sit
   side by side. Saves without one load unchanged; sanitize() keeps the id only where the city still has an exchange.
   Growth is the founded exchange's, made slower and smaller: members already peer at the incumbent, so they come
   when it suits them. Networks with no port on an exchange there come first, then the small ones; the big content
   networks wait until RIVIX_BIG_AT others have joined. A greedy incumbent (DE-Kicks) sends members over faster.
   Members stay on the incumbent too (multi-homing), so the incumbent never loses anyone. */
const RIVIX='~you',RIVIX_COST=100000,RIVIX_CAP=0.6,RIVIX_SLOW=2.5,RIVIX_SLOW_DK=1.5,RIVIX_BIG=0.02,RIVIX_BIG_AT=6;
const ixRiv=x=>typeof x==='string'&&x.endsWith(RIVIX);
// A rival's id is well formed where its city has an exchange to compete with (the save check, before S exists).
const rivIxOk=x=>ixRiv(x)&&!!CITY[ixCity(x)]&&x===ixCity(x)+RIVIX&&ixStatic(ixCity(x)).length>0;
// The exchange you run in a city, founded or rival (at most one), or null.
const myIxAt=c=>!S||!S.myIx?null:S.myIx[c]?c:S.myIx[c+RIVIX]?c+RIVIX:null;
// A rival's fabric takes fewer members: the same switch, a smaller share of the city's networks.
const MYIX_FAB_RIV=MYIX_FAB.map(f=>Object.assign({},f,{max:Math.ceil(f.max*RIVIX_CAP)}));
const foundIxCost=c=>ixStatic(c).length?RIVIX_COST:MYIX_COST;
// Default names for a rival: puns, never a real exchange's name. The player renames it like any exchange of theirs.
const RIVIX_NAMES=['IX-Too','Plan-B-IX','Ex-Change','Splinter-IX','Also-Ran-IX','Upstart-IX'];
const rivIxName=c=>RIVIX_NAMES[hstr(c)%RIVIX_NAMES.length]+' '+CITY[c].name;
// Days between joins: the founded exchange's, stretched for a rival.
const rivIxSlow=x=>isDk(ixCity(x))?RIVIX_SLOW_DK:RIVIX_SLOW;
// Who joins a rival next: networks on no exchange in the city first, then open before the rest, then small before big.
function rivIxPick(x,cands){const c=ixCity(x),on=new Set();for(const y of ixStatic(c))for(const id of ixMembers(y))on.add(id);
  cands.sort((a,b)=>(on.has(a.id)?1:0)-(on.has(b.id)?1:0)||(a.pol==='open'?0:1)-(b.pol==='open'?0:1)||a.share-b.share);
  return Math.random()<.6?cands[0]:pick(cands);}
// The tag an exchange gets where a city has several: yours, a challenger, or the incumbent.
const ixRole=x=>S.myIx[x]&&ixRiv(x)?tr('common.your_exchange'):XIXM[x]?tr('common.challenger'):tr('common.incumbent');
// Under a city's exchanges in its Peering tab: found a rival of your own (not in Outcast, never in mainland China).
function rivIxOffer(c){const C=CITY[c];if(!C||!ixStatic(c).length||myIxAt(c)||C.cn||modeOn('outcast'))return '';
  return `<h3 class="sub4">${tr('rival_ix.found_a_rival')}</h3><p class="note">${tr('rival_ix.offer_lead',{ix:esc(ixName(c)),max:MYIX_FAB_RIV[0].max})}</p>${S.pops[c]?`<div class="btns">${btn(tr('rival_ix.found_btn',{cost:fmt$(RIVIX_COST),mo:fmt$(MYIX_MO)}),'foundIx',{city:c},'pink sm',S.cash<RIVIX_COST)}</div>`:`<p class="note">${tr('link_panels.build_a_pop_here_first')}</p>`}`;}
