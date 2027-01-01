/* ================= LANGUAGE =================
   Text is looked up by label: tr('pnis.delivery_2_to_6_weeks',vars) returns the player's language, or the
   English from src/i18n/en.js (inlined above the game) when a translation is missing, and fills {placeholders}.
   trn(label,n,vars) picks the "one" or "other" form of a plural. N_() marks a label kept in a table or a
   save, translated where it is shown. A label that is not in any dictionary comes back as it is. */
// English when the dictionary did not load (offline, or a copy without the i18n folder).
const LANGS=window.SOT_LANGS,LANG=window.I18N?.[window.SOT_LANG]?window.SOT_LANG:'en';
document.documentElement.lang=LANG;
const EN=window.I18N.en,DICT=Object.assign(Object.create(null),EN,LANG!=='en'&&window.I18N[LANG]);
// Saves from before labels (1.34 and older) hold English text where newer ones hold a label: map it on first use.
let EN_TEXT=null;
function trKey(k){const o=DICT[k];if(o!==undefined)return o;
  if(!EN_TEXT){EN_TEXT=new Map();for(const l in EN){const e=EN[l],t=DICT[l];if(typeof e==='string')EN_TEXT.set(e,t);else{EN_TEXT.set(e.one,t.one||e.one);EN_TEXT.set(e.other,t.other||e.other);}}}
  return EN_TEXT.get(k)??k;}
// Chinese puts a space between Chinese and Latin text or digits. Around a {placeholder} that depends on what fills it:
// "第 5 个", "在 Frankfurt (法兰克福) 的", "3 年", but "欧洲的". Only the edges are looked at (past inline tags); inside a
// value only a list's joins (hanList). Dates stay tight (1年1月1日, 2027年).
const HAN_IN=/(?:(\p{Script=Han})((?:<[^>]*>)*))?\{(\w+)\}(?=((?:<\/[^>]*>)*\p{Script=Han}\{?)?)/gu,
  LAT_L=/^(?:<[^>]*>)*[\p{Script=Latin}\d$#(+−±≥~≈-]/u,LAT_R=/[\p{Script=Latin}\d%)+×°.](?:<\/[^>]*>)*$/u,
  HAN_L=/^(?:<[^>]*>)*\p{Script=Han}/u,HAN_R=/\p{Script=Han}(?:<\/[^>]*>)*$/u;
// A list the code joined: "升级, 点亮" gets a Chinese comma, and the browser's "A和B" its spaces.
const hanList=x=>x.includes(', ')||x.includes('和')?x.replace(/([\p{Script=Han}）]), /gu,'$1、').replace(/([\p{Script=Latin}\d).])和/gu,'$1 和').replace(/和(?=[\p{Script=Latin}\d])/gu,'和 '):x;
const hanTight=(x,post)=>/\d$/.test(x)&&(/^(?:[月日]|年\{)/.test(post)||/^\d{4}$/.test(x)&&post[0]==='年');
// Two placeholders side by side ("{name}{list}"): the space depends on what filled the first one.
const hanMeet=(p,x)=>LAT_L.test(x)?LAT_R.test(p)||HAN_R.test(p)&&!/月$/.test(p):LAT_R.test(p)&&HAN_L.test(x);
const fillHan=(o,v)=>{let last='',end=-1;return o.replace(HAN_IN,(m,h,t,k,post,i)=>{if(!(k in v))return m;const x=hanList(String(v[k])),by=i===end&&hanMeet(last,x);
  last=x;end=i+m.length;
  return (h?h+(LAT_L.test(x)&&!(h==='年'&&/月$/.test(x))?' ':'')+t:by?' ':'')+x+(post&&LAT_R.test(x)&&!hanTight(x,post)?' ':'');});};
const fillIn=(o,v)=>!v?o:LANG==='zh'?fillHan(o,v):o.replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m);
function tr(k,v){const o=trKey(k);return fillIn(typeof o==='string'?o:o.other,v);}
function trn(k,n,v){const o=trKey(k);return fillIn(typeof o==='string'?o:n===1?o.one:o.other,{n,...v});}
function N_(s){return s;}
