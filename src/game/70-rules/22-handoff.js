/* Real economics (realEco(); compute() leaves it out otherwise): where your carrier hands your traffic to a content
   network. Carriers meet the big content networks at the big interconnection hubs, not in every town: a content network
   that is right here, where you could peer with it, is still reached through transit at the nearest hub where your
   carrier meets it, and that round trip counts like backhaul. (Content that is not here is far whichever way you go, so
   only this detour counts.) Peering with it or hosting its cache meets it here. At peak hours transit to the big content
   networks is also a little congested (a carrier's ports to them fill every evening), the cheapest carriers most
   (NET[].eve). */
const HO_HUB=500,HO_MS=1.3/200,HO_BIG=0.02,TX_EVE=0.02;
let HO_HUBS=null;const HO_CACHE=new Map();
const hoHub=c=>((CITY_PDB[c]||[])[1]||0)>=HO_HUB;
const hoHubs=()=>HO_HUBS||(HO_HUBS=CITIES.filter(c=>hoHub(c.id)).map(c=>c.id));
// Content network n reached through carrier t's port at city x: the hub it is handed over in and one-way ms, or null.
function handoff(x,t,n){const N=NET[n],T=NET[t];if(!N||N.type!=='cdn'||!N.pops||!N.pops.includes(x)||hoHub(x)||!CITY[x])return null;
  let b=null,bk=Infinity;const near=both=>{for(const h of hoHubs()){if(!N.pops.includes(h)||both&&T&&T.pops&&!T.pops.includes(h))continue;const km=kmBetween(x,h);if(km<bk||km===bk&&h<b){bk=km;b=h;}}};
  near(true);if(!b)near(false);return b?{to:b,ms:bk*HO_MS}:null;}
// For routing: one array per exit city and carrier over NET_IDS (ms, and the city index it is handed over in), cached.
function hoArrays(x,t){const k=x+'|'+t+'|'+NET_IDS.length;let A=HO_CACHE.get(k);if(A)return A;
  const ms=new Float32Array(NET_IDS.length),to=new Int16Array(NET_IDS.length).fill(-1);
  for(let j=0;j<NET_IDS.length;j++){const h=handoff(x,t,NET_IDS[j]);if(h){ms[j]=h.ms;to[j]=CIDX[h.to];}}
  A={ms,to};HO_CACHE.set(k,A);return A;}
// Which networks are big content (by NET_IDS index): the ones whose transit ports fill up in the evening.
let HO_BIGN=null;const hoBig=()=>HO_BIGN&&HO_BIGN.length===NET_IDS.length?HO_BIGN:(HO_BIGN=Uint8Array.from(NET_IDS,n=>NET[n]&&NET[n].type==='cdn'&&(NET[n].share||0)>=HO_BIG?1:0));
const txEve=n=>NET[n]&&NET[n].eve!==undefined?NET[n].eve:TX_EVE;
