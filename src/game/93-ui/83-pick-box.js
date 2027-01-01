/* ---------- Searchable drop-down (#658) ----------
   A drop-down for lists too long to scroll: a button that shows the choice, and under it (over the whole window on a
   phone) a search box with the list. The choice lives in a hidden <select>, so whoever reads $(id).value needs nothing new.
   One is open at a time, always inside the window that drew it, so it goes away with that window. */
const PB={}; // find function of each drop-down, as last drawn: (value, search text, label) => score, lower is better, -1 no match
// groups: [heading or '', [[value, label], …]]; ph: the search box's placeholder.
function pickBox(id,label,groups,cur,ph,find){PB[id]=find;const all=groups.flatMap(g=>g[1]),on=all.find(r=>r[0]===cur)||all[0]||['',''];
  const opts=rows=>rows.map(([v,l])=>`<option value="${esc(v)}"${v===on[0]?' selected':''}>${esc(l)}</option>`).join('');
  return `<div class="pb" data-pb="${id}" data-ph="${esc(ph)}"><span id="${id}L">${label}</span><select id="${id}" hidden>${groups.map(([h,rows])=>h?`<optgroup label="${esc(h)}">${opts(rows)}</optgroup>`:opts(rows)).join('')}</select>
    <button type="button" class="pbb" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="${id}L ${id}V"><span id="${id}V">${esc(on[1])}</span><i aria-hidden="true">▾</i></button></div>`;}
const pbOn=()=>document.querySelector('.pbd');
// Under its button and inside the screen; on a phone it covers the window down to the on-screen keyboard (--findh).
function pbFit(){const d=pbOn();if(!d)return;const ph=isPhone();d.classList.toggle('full',ph);if(ph){d.style.cssText='';findFit();return;}
  const r=d.parentNode.querySelector('.pbb').getBoundingClientRect(),w=Math.min(innerWidth-16,Math.max(r.width,320)),vh=window.visualViewport?visualViewport.height:innerHeight;
  d.style.cssText=`width:${w}px;left:${Math.max(8,Math.min(r.left,innerWidth-w-8))}px;top:${r.bottom+4}px;max-height:${Math.max(160,Math.min(440,vh-r.bottom-16))}px`;}
function pbOpen(box){pbShut();const b=box.querySelector('.pbb'),l=box.querySelector('span').textContent;b.setAttribute('aria-expanded','true');
  box.insertAdjacentHTML('beforeend',`<div class="pbd"><div class="pbq"><b aria-hidden="true">${esc(l)}</b><input class="t" id="pbIn" type="search" role="combobox" aria-expanded="true" aria-controls="pbList" aria-autocomplete="list" enterkeyhint="done" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(box.dataset.ph)}" aria-label="${esc(l)}"><button type="button" class="x" aria-label="${tr('common.close')}">×</button></div><div id="pbList" role="listbox" aria-label="${esc(l)}"></div></div>`);
  pbFit();pbDraw();$('pbIn').focus({preventScroll:true});}
function pbShut(focus){const d=pbOn();if(!d)return;const b=d.parentNode.querySelector('.pbb');d.remove();b.setAttribute('aria-expanded','false');if(focus)b.focus({preventScroll:true});}
// Nothing typed: the whole list in its order, on the current choice. Typed: the best matches first, in the list's order where they tie.
function pbDraw(){const box=pbOn().parentNode,sel=box.querySelector('select'),raw=$('pbIn').value.trim(),q=fold(raw),find=PB[sel.id];let n=0;
  const gs=[...sel.children].reduce((a,e)=>{if(e.tagName==='OPTGROUP')a.push([e.label,[...e.children]]);else if(a.length&&!a[a.length-1][0])a[a.length-1][1].push(e);else a.push(['',[e]]);return a;},[])
    .map(([h,os])=>[h,q?os.map(o=>[find(o.value,q,o.text),o]).filter(r=>r[0]>=0).sort((a,b)=>a[0]-b[0]):os.map(o=>[0,o])]).filter(g=>g[1].length);
  if(q)gs.sort((a,b)=>a[1][0][0]-b[1][0][0]);
  $('pbList').innerHTML=gs.map(([h,rows])=>`<div role="group"${h?` aria-label="${esc(h)}"`:''}>${h?`<div class="findh" aria-hidden="true">${esc(h)}</div>`:''}${rows.map(([,o])=>`<div class="pbo" role="option" id="pbo${n++}" data-v="${esc(o.value)}" aria-selected="${o.selected}">${esc(o.text)}</div>`).join('')}</div>`).join('')||`<p class="meta">${tr('find.nothing_matches_q',{q:esc(raw)})}</p>`;
  const rows=pbRows();pbAt(q?0:Math.max(0,rows.findIndex(r=>r.dataset.v===sel.value)));}
const pbRows=()=>[...$('pbList').querySelectorAll('.pbo')];
function pbAt(i){const rows=pbRows(),r=rows[Math.max(0,Math.min(rows.length-1,i))],was=$('pbList').querySelector('.on');if(was)was.classList.remove('on');
  if(!r){$('pbIn').removeAttribute('aria-activedescendant');return;}r.classList.add('on');$('pbIn').setAttribute('aria-activedescendant',r.id);if(r===rows[0])$('pbList').scrollTop=0;else if(r.scrollIntoView)r.scrollIntoView({block:'nearest'});}
function pbPick(r){const box=pbOn().parentNode,sel=box.querySelector('select');sel.value=r.dataset.v;box.querySelector('.pbb span').textContent=r.textContent;pbShut(byKeys);}
document.addEventListener('click',e=>{const c=s=>e.target.closest&&e.target.closest(s),b=c('.pbb'),d=pbOn();
  if(b){if(d&&d.parentNode===b.parentNode)pbShut();else pbOpen(b.parentNode);return;}
  if(!d)return;const o=c('.pbo');if(o)pbPick(o);else if(!d.contains(e.target)||c('.pbd .x'))pbShut();});
// A press on the list leaves the focus in the search box.
document.addEventListener('mousedown',e=>{if(e.target.closest&&e.target.closest('#pbList'))e.preventDefault();});
document.addEventListener('input',e=>{if(e.target.id==='pbIn')pbDraw();});
document.addEventListener('keydown',e=>{const up=e.key==='ArrowUp',ar=up||e.key==='ArrowDown';
  if(!pbOn()){const b=ar&&e.target.closest&&e.target.closest('.pbb');if(b){e.preventDefault();pbOpen(b.parentNode);}return;}
  // Keys of a half-typed Japanese, Chinese or Korean word are the keyboard's: Escape there must not reach the window either.
  if(e.isComposing){e.stopPropagation();return;}
  // Escape closes the list, not the window it is in.
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();pbShut(true);return;}
  if(e.target.id!=='pbIn')return;const rows=pbRows(),at=rows.findIndex(r=>r.classList.contains('on'));
  if(ar){e.preventDefault();pbAt(Math.max(0,at+(up?-1:1)));}
  else if(e.key==='Enter'){e.preventDefault();if(!e.repeat&&rows[at])pbPick(rows[at]);}
  else if(e.key==='Tab')pbShut(true);});
addEventListener('resize',pbFit);if(window.visualViewport)visualViewport.addEventListener('resize',pbFit);
document.addEventListener('scroll',e=>{if(e.target===$('modalCard'))pbFit();},true);
