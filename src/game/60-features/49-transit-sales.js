/* ---------- Wholesale: selling transit on your terms ----------
   Three rules that keep transit sales in step with the network that sells them. Everything asks txOn() first.
   - The switch (S.tx.pp.sell, the policy card's row Transit sales): off, no network opens a request; the ones that
     buy stay and renew. Turning it off withdraws the requests that wait, with no cool-down and no hard feelings.
   - The pace: one request every TX_PACE days at most (S.tx.po, the day the last one opened; -1: none yet), and more
     often the more traffic you carry past TX_PACE_G (txPace()): a customer is a small thing to a big network.
   - The port: a transit customer plugs into your router as you plug into your upstream's. Its port takes router
     ports (portsAt()), and it pays the port's monthly fee on top of its price per Gbps and the setup once on signing:
     PORT's own tmo and setup, what you pay yourself. On the customer: pt [tier, ports]. One signed before this rule
     has none and pays none; a port is fitted again at each renewal.
   How big a request may be is TX_BUY (43-transit-prospects.js): a network bigger than that buys a part. */
const TX_SELL=['on','off'],TX_PACE=14,TX_PACE_G=10e3,TX_PACE_MIN=2;
const TX_SELL_L={on:[N_('transit_sales.on'),N_('transit_sales.on_d')],off:[N_('transit_sales.off'),N_('transit_sales.off_d')]};
const txSells=()=>txOn()&&S.tx.pp.sell!=='off';
// The days between two requests at your size, and may one open on day d: sales are on, and the last is that long ago.
const txPace=()=>Math.max(TX_PACE_MIN,Math.round(TX_PACE/Math.max(1,((R&&R.demand)||0)/TX_PACE_G)));
const txPaceOk=d=>txSells()&&!(S.tx.po>=0&&d-S.tx.po<txPace());
// Off: the requests that wait are withdrawn, and those networks may ask again once it is on.
function txSellFx(){if(S.tx.pp.sell!=='off')return;for(const o of S.offers)if(o.type==='tcust')delete S.tx.no[o.net];S.offers=S.offers.filter(o=>o.type!=='tcust');}
TX_POL.sell={o:45,t:N_('transit_sales.row'),vals:TX_SELL,nm:v=>tr(TX_SELL_L[v][0]),
  row:ta=>{if(!txOn())return null;const v=S.tx.pp.sell;return {s:tr(TX_SELL_L[v][0]),h:txSeg('sell',TX_SELL,x=>tr(TX_SELL_L[x][0]),ta)+`<p class="meta">${tr(TX_SELL_L[v][1],{n:txPace()})}</p>`};},fx:()=>txSellFx()};

/* ---------- the buyer's port ---------- */
/* The port for bw Gbps at city c: the cheapest port, or LAG of up to LAG_MAX, of a size that POP's router takes.
   [tier, ports], or null where the router takes none that carries it. */
function txPort(c,bw){let b=null;for(let t=0;t<PORT.length&&portOk(c,t);t++){const k=Math.max(1,Math.ceil(bw/PORT[t].g-1e-9));if(k>LAG_MAX)continue;const v=k*PORT[t].tmo;if(!b||v<b[2])b=[t,k,v];}
  return b?[b[0],b[1]]:null;}
// The smallest port size that carries bw in one LAG, whatever the router: the one to name when the router is too small.
const txPortWant=bw=>PORT[Math.max(0,PORT.findIndex(P=>Math.ceil(bw/P.g-1e-9)<=LAG_MAX))].n;
const txPortMo=b=>b.pt?b.pt[1]*PORT[b.pt[0]].tmo:0,txPortSetup=p=>p[1]*PORT[p[0]].setup,txPortSlots=p=>PORT_SLOT(p[0])*p[1];
// A save's port: a size and a count that exist, else none.
const txPortFix=p=>Array.isArray(p)&&Number.isInteger(p[0])&&p[0]>=0&&p[0]<PORT.length&&Number.isInteger(p[1])&&p[1]>=1&&p[1]<=LAG_MAX?[p[0],p[1]]:null;
// Has the router at c room for port p (was: the port the same customer holds there now)?
const txPortRoom=(c,p,was)=>portsUsed(c)-(was?txPortSlots(was):0)+txPortSlots(p)<=portsMax(c)+1e-9;
/* Signing (ACT.accept): the customer's port goes on your router and it pays the setup. False where the router takes
   no such port or has no room for it, saying so unless quiet (the sales desk signing for you): the request waits. */
function txPortTake(o,b,quiet){if(o.type!=='tcust'||!txOn())return true;const c=o.city,p=txPort(c,o.bw);
  if(!p||!txPortRoom(c,p)){if(!quiet){toast(p?tr('transit_sales.port_none',{port:txIxPortN(p),city:esc(CITY[c].name)}):tr('actions.your_router_can_t_take_a',{port:txPortWant(o.bw),city:esc(CITY[c].name)}),'bad');sfx('err');}return false;}
  b.pt=p;S.cash+=txPortSetup(p);return true;}
// A renewal fits the port again (a new size, a bigger router), where the router has room for it.
function txPortRefit(b){if(!b.pt)return;const p=txPort(b.city,b.bw);if(p&&txPortRoom(b.city,p,b.pt))b.pt=p;}
// Growing to bw: its port grows with it, or it does not grow (no such port, no room).
function txPortGrow(b,bw){if(!b.pt)return true;const p=txPort(b.city,bw);if(!p||!txPortRoom(b.city,p,b.pt))return false;b.pt=p;return true;}
// On a request's card: the port it takes and what it pays for it, or that your router has none for it.
function txPortLine(o){if(!o||o.type!=='tcust'||!S.pops[o.city])return '';const p=txPort(o.city,o.bw),city=esc(CITY[o.city].name);
  if(!p)return `<div class="meta">⚠️ ${tr('transit_sales.port_small',{port:txPortWant(o.bw),city})}</div>`;
  if(!txPortRoom(o.city,p))return `<div class="meta">⚠️ ${tr('transit_sales.port_none',{port:txIxPortN(p),city})}</div>`;
  return `<div class="meta">🔌 ${tr('transit_sales.port_line',{port:txIxPortN(p),mo:fmt$(p[1]*PORT[p[0]].tmo),setup:fmt$(txPortSetup(p))})}</div>`;}
