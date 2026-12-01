/* ---------- live content in the iPhone/iPad app ----------
   The app (ios/) serves this same page from its bundle, at seriesoftubes://game/. What changes every week (puzzles,
   scenarios, the architect's challenge) and what keeps Multimode safe (the server list, seriesoftub.es's bans) comes
   from seriesoftub.es there, so the app is never a release behind on them; offline it falls back to the copy it ships
   with. Each file is checked as strictly as before, so a week made for a newer version is skipped, not misread.
   On the website the page's origin is seriesoftub.es already: LIVE is empty and every request is as it was. */
const LIVE=typeof location==='object'&&location.protocol==='seriesoftubes:'?'https://seriesoftub.es/':'';
function liveFetch(p,o){if(!LIVE)return fetch(p,o);const local=()=>fetch(p,o);return fetch(LIVE+p,o).then(r=>r.ok?r:local(),local);}
