// A dialog needs a name for screen readers and agents: the window's own title. Text, not an id, so re-renders keep it.
const nameModal=()=>{const m=$('modalCard'),h=m.querySelector('h1,h2,h3,.eyebrow,.mhead'),t=h&&h.textContent.replace(/\s+/g,' ').trim();if(t)m.setAttribute('aria-label',t);else m.removeAttribute('aria-label');};
// Keyboard focus moves into the modal, so Enter or Space can't keep pressing a hidden button behind it.
// The link check on phones sits above the tab bar and is not modal, so the tabs stay usable.
function openModal(html,cls=''){HOOKS.modal?.(true);$('modal').className=cls;$('modalCard').setAttribute('aria-modal',cls==='link-check'&&isPhone()?'false':'true');if($('modal').hidden){markLayer();const f=document.activeElement;UI.modalFrom=f&&f!==document.body&&!f.closest('#modal')?f:null;}$('modalCard').innerHTML=html;nameModal();$('modal').hidden=false;const a=document.activeElement;if(a&&a!==document.body&&!a.closest('#modal')){a.blur();const m=$('modalCard');m.tabIndex=-1;m.focus({preventScroll:true});}}
// Pie Control is a management panel, like the NOC dashboard: the clock keeps running under it (and it follows the days,
// pieModal(true)). Every other window stops the clock until it is closed (#376).
const CLOCK_MODALS={pie:1},modalStops=()=>!$('modal').hidden&&!CLOCK_MODALS[$('modal').className];
// Chrome (unlike Safari) focuses a button when it is clicked. Handing focus back to what opened a window is for keyboards:
// after a click it would leave Space pressing that button again (the bank opening again) instead of pausing (#381).
let byKeys=false;addEventListener('pointerdown',()=>{byKeys=false;},true);addEventListener('keydown',e=>{if(!['Shift','Control','Alt','Meta'].includes(e.key))byKeys=true;},true);
// Focus left in a window that just closed sits on a hidden button, which Space would press.
const focusOut=box=>{const a=document.activeElement;if(box&&a&&a!==document.body&&box.contains(a))a.blur();};
// Keyboard focus goes back to what opened the modal (screen readers and keyboards keep their place).
function closeModal(){const was=!$('modal').hidden;if(was)markLayer();pieGlobeClose();if($('modal').className==='pie')UI.piePlan=UI.piePlanAsk=UI.piePlanAll=null;$('modal').hidden=true;UI.pending=null;HOOKS.modal?.(false);if(UI.nyWait)setTimeout(nyGreet,300);
  const f=UI.modalFrom;UI.modalFrom=null;if(!was)return;if(byKeys&&f&&f.isConnected&&!f.closest('#modal'))try{f.focus({preventScroll:true});}catch(e){}focusOut($('modal'));}
// The NOC dashboard and the bank are windows of their own, not modals: a keyboard that opened one lands in it, and goes
// back to what opened it when it closes (a click only takes focus out of the window, see byKeys).
function winIn(card){const f=document.activeElement;if(!card||!f||f===document.body||card.contains(f))return;if(!f.closest('#dash,#bankBox,#modal'))UI.winFrom=f;f.blur();card.tabIndex=-1;try{card.focus({preventScroll:true});}catch(e){}}
function winBack(){const f=UI.winFrom;UI.winFrom=null;if(byKeys&&f&&f.isConnected&&!f.closest('#dash:not([hidden]),#bankBox:not([hidden])'))try{f.focus({preventScroll:true});}catch(e){}
  for(const id of ['dash','bankBox']){const b=$(id);if(b&&b.hidden)focusOut(b);}}
const NETWORK_NAMES=[
  'Packet Pals','Shinternet','Post, Telegraph & Tubes','Peering Pressure','Best Effort Telecom',
  'Mostly Online','Buffering & Sons','Lord of the Pings','The Ping Dynasty',
  'LAN Before Time','Bits Please','Hopless Networks','Route of All Evil',
  'TTL You Later','Fiber McFiberface','RFC 1149 Avian Carriers','Spanning Tree Huggers',
  'Dial-Up & Cry','404 Telecom','Loss Leaders','Last Mile Standing',
  'Have You Tried Off & On','Bogon Voyage','Default Route 66','Anycast Away',
  'Hot Potato Routing','Null Route Rangers','Looking Glass Half Full','Jumbo Frame Shop',
  'Route Flap Jacks','Split Horizon & Co.','Path of Least Resistance',
];
function randomNetworkName(current){
  // Naming must not advance a running scenario's seeded simulation.
  const names=NETWORK_NAMES.filter(n=>n!==current);
  return names[Math.floor(_rand()*names.length)];
}
const HTIW='https://tkjaer.github.io/how-the-internet-works/';
// The real thing: an interactive, zoomable guide to how packets actually travel. Go read it.
// Where players hang out: the community Signal group.
const SIGNAL='https://signal.group/#CjQKIJwvEt5fYt1pvw7J2pV664CyUyGJXmAJLV8ia3nUdAD7EhA_FzdxflEzkNmcvDHdVgLQ';
const chatHtml=()=>`<a class="plug chat" href="${SIGNAL}" target="_blank" rel="noopener"><span class="pi" aria-hidden="true">💬</span><span><b>${tr('modal_and_names.join_the_noc_chat')}</b><span class="meta">${tr('modal_and_names.our_signal_group_screenshots_chat')}</span></span><span class="go">${tr('common.join')}</span></a>`;
// Bugs and ideas go to GitHub, where they get tracked; the chat is for chatting. Its forms sort them by kind.
const ISSUES='https://github.com/fjaeckel/seriesoftubes/issues/new/choose';
const issueHtml=()=>`<a class="plug" href="${ISSUES}" target="_blank" rel="noopener"><span class="pi" aria-hidden="true">🐛</span><span><b>${tr('modal_and_names.found_a_bug_or_have_an')}</b><span class="meta">${tr('modal_and_names.tell_us_on_github_a_short')}</span></span><span class="go">${tr('modal_and_names.open')}</span></a>`;
const plugHtml=(big)=>`<a class="plug" href="${HTIW}" target="_blank" rel="noopener"><span class="pi" aria-hidden="true">🌍</span><span><b>${tr('modal_and_names.how_the_internet_works')}</b><span class="meta">${big?tr('modal_and_names.the_real_thing_by_thomas_kj'):tr('modal_and_names.the_real_thing_follow_a_packet')}</span></span><span class="go">${tr('common.explore')}</span></a>`;
