/* ================= WORLD ================= */
// Simplified real geography: lon/lat outlines, equirectangular, with gentle "magnifying lenses" over the busy regions.
// Fitted to the cities by scripts/fit-lenses.mjs (crowded places get room, oceans and empty land give it up, the map
// never folds and every city stays on its landmass): rerun it after adding cities, paste its LENSES here, bump MAP_V.
// Current fit: --jmin 0.45; then, for the denser US and Mexico (the rest kept as it was), from that
// node scripts/fit-lenses.mjs --jmin 0.45 --only --weight US=12 --lenses 22, then from that --jmin 0.45 --only --weight MX=3 --lenses 24.
const LENSES=[
 {lon:-121.1,lat:42.2,r:97,m:0.8},
 {lon:-99.4,lat:19.8,r:21,m:0.85},
 {lon:-92.1,lat:16.8,r:45,m:1.2},
 {lon:-87,lat:34.5,r:195,m:0.33},
 {lon:-85.8,lat:15.4,r:212,m:0.37},
 {lon:-82.2,lat:40.9,r:113,m:0.25},
 {lon:-74.5,lat:40.5,r:37,m:1.46},
 {lon:-61,lat:14.3,r:12,m:1.16},
 {lon:-44.5,lat:-23.5,r:30,m:0.8},
 {lon:-34.9,lat:-8.6,r:33,m:0.2},
 {lon:2.5,lat:52.5,r:51,m:0.66},
 {lon:2.7,lat:45,r:41,m:0.15},
 {lon:5.9,lat:47,r:87,m:0.35},
 {lon:8.5,lat:47.2,r:15,m:1.55},
 {lon:10,lat:48.3,r:170,m:0.24},
 {lon:12.3,lat:46.9,r:68,m:0.45},
 {lon:15.4,lat:45.1,r:59,m:0.15},
 {lon:34.8,lat:32.1,r:23,m:1.15},
 {lon:39.5,lat:31.3,r:95,m:0.3},
 {lon:53.5,lat:25.3,r:35,m:0.9},
 {lon:101.5,lat:4.1,r:22,m:0.4},
 {lon:131,lat:38,r:112,m:0.65},
];
// Bump when proj() changes: saved cameras are in map px, so older saves drop theirs and start on the HQ (sanitize()).
const MAP_V=3;
function proj0(lon,lat){return [(lon+180)/360*W,(84-lat)*6.4];}
for(const L of LENSES){const q=proj0(L.lon,L.lat);L.x=q[0];L.y=q[1];}
function proj(lon,lat){const q=proj0(lon,lat);let dx=0,dy=0;for(const L of LENSES){let ex=q[0]-L.x;ex-=W*Math.round(ex/W);const ey=q[1]-L.y,f=L.m*Math.exp(-(ex*ex+ey*ey)/(L.r*L.r));dx+=ex*f;dy+=ey*f;}return [q[0]+dx,q[1]+dy];}
function hav(lo1,la1,lo2,la2){const r=Math.PI/180,dLa=(la2-la1)*r,dLo=(lo2-lo1)*r,a=Math.sin(dLa/2)**2+Math.cos(la1*r)*Math.cos(la2*r)*Math.sin(dLo/2)**2;return 2*6371*Math.asin(Math.min(1,Math.sqrt(a)));}
