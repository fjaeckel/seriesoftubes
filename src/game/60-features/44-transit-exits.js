/* ---------- Wholesale: the port a transit customer is reached on (compute() and the traceroute) ----------
   Each live transit customer (42-transit-market.js) whose POP is up is an exit of kind p at that POP, like a PNI: it reaches
   the network and its cone (CONE, fixed at load, which is how the route cache keys a p exit), and it stands like a
   Prefer-marked PNI, since a customer's routes beat a peer's (local-pref). It is no session and no PNI bill: C.pni and
   R.sessions read S.pni only. Only txOn() games have any (txCusts() is empty elsewhere). */
const txExId=b=>'tx:'+b.id;
// The port is twice the Gbps bought: headroom over the commit, as a player customer's port has (fedDealExits).
const txExCap=b=>Math.max(1,b.bw*2);
function txExits(E){for(const b of txCusts()){const n=NET[b.net];if(!n||!popUp(b.city))continue;
  E.push(mkEx('p',txExId(b),b.city,txExCap(b),2,'high',labOf(N_('fedplay.ex_customer'),'net',n.name),x=>CONE_S[b.net].has(x),CONE[b.net],b.net));}}
// The same exits for the traceroute (trExits). tc: the standing is the customer's, not a Prefer the player set.
function txTrExits(net,out){for(const b of txCusts()){const n=NET[b.net];if(!n||!popUp(b.city)||!CONE_S[b.net].has(net))continue;
  out.push({k:'p',rank:b.net===net?2:CONE_RANK,via:b.net===net?null:b.net,city:b.city,pref:'high',tc:true,lab:tr('fedplay.ex_customer',{net:n.name}),used:R.usePni[txExId(b)]||0,cap:txExCap(b)});}}
