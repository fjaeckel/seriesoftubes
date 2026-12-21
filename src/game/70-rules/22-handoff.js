/* Real economics (realEco(); compute() leaves it out otherwise): where your carrier hands your traffic to a content
   network. Carriers meet the content networks at the big interconnection hubs, not in every town: through transit bought
   elsewhere, content comes from the nearest hub where your carrier meets it, whether or not it also sits in your city.
   Peering with it or hosting its cache is what avoids the trip. The detour is felt apart from your own backhaul (which
   keeps latLoss()): next to nothing from a hub close by, half of HO_MAX at HO_HALF ms round trip (hoLoss()). What a whole
   city feels of it levels off below HO_CITY (hoFelt()), because a page from the other side of the world is slow but still
   loads: with the evening on top, a city that buys enough transit stays above the 90% under which homes leave, even where
   four fifths of the traffic is content (Russia; a third elsewhere).
   At peak hours transit to the big content networks is also a little congested (a carrier's ports to them fill every
   evening), the cheapest carriers most (NET[].eve). */
const HO_HUB=500,HO_MS=1.3/200,HO_MAX=0.25,HO_HALF=40,HO_CITY=0.08,HO_BIG=0.02,TX_EVE=0.02;
const hoLoss=rtt=>HO_MAX*rtt*rtt/(rtt*rtt+HO_HALF*HO_HALF),hoFelt=x=>HO_CITY*(1-Math.exp(-x/HO_CITY));
const hoHub=c=>((CITY_PDB[c]||[])[1]||0)>=HO_HUB;
// The hubs from city x, nearest first: [id, km]. Cities are fixed, so each list is made once.
let HO_HUBS=null;const HO_NEAR=new Map();
function hoNear(x){let L=HO_NEAR.get(x);if(L)return L;if(!HO_HUBS)HO_HUBS=CITIES.filter(c=>hoHub(c.id)).map(c=>c.id);
  L=HO_HUBS.map(h=>[h,kmBetween(x,h)]).sort((a,b)=>a[1]-b[1]||(a[0]<b[0]?-1:1));HO_NEAR.set(x,L);return L;}
// Content network n reached through carrier t's port at city x: the hub it is handed over in and one-way ms, or null (x is
// a hub itself, or n is at none). A carrier that is at none of n's hubs gets it through another one, at n's nearest.
function handoff(x,t,n){const N=NET[n],T=NET[t];if(!N||N.type!=='cdn'||!N.pops||!CITY[x]||hoHub(x))return null;
  const L=hoNear(x),h=T&&T.pops&&L.find(h=>N.pops.includes(h[0])&&T.pops.includes(h[0]))||L.find(h=>N.pops.includes(h[0]));
  return h?{to:h[0],ms:h[1]*HO_MS}:null;}
// For routing: per exit city and carrier, arrays over NET_IDS (one-way ms, the loss, the city index it is handed over in).
// They hold one entry per network, so hoReset() drops them when the networks change (89-fedplay-nets.js).
const HO_CACHE=new Map();let HO_BIGN=null;
function hoReset(){HO_CACHE.clear();HO_BIGN=null;}
function hoArrays(x,t){const k=x+'|'+t;let A=HO_CACHE.get(k);if(A)return A;
  const n=NET_IDS.length,ms=new Float64Array(n),loss=new Float64Array(n),to=new Int16Array(n).fill(-1);
  for(let j=0;j<n;j++){const h=handoff(x,t,NET_IDS[j]);if(h){ms[j]=h.ms;loss[j]=hoLoss(2*h.ms);to[j]=CIDX[h.to];}}
  A={ms,loss,to};HO_CACHE.set(k,A);return A;}
// Which networks are big content (by NET_IDS index): the ones whose transit ports fill up in the evening.
const hoBig=()=>HO_BIGN||(HO_BIGN=Uint8Array.from(NET_IDS,n=>NET[n]&&NET[n].type==='cdn'&&(NET[n].share||0)>=HO_BIG?1:0));
const txEve=n=>NET[n]&&NET[n].eve!==undefined?NET[n].eve:TX_EVE;
