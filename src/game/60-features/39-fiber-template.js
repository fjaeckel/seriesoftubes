/* A template for new fibers (#383): the line system, optics and spares kit every fiber you order starts with, taken from
   one of yours. S.fibTpl: null, or {sys, o (an optic id or ''), n, spares}. Every game: it only saves clicks. */
// The template as one short line: "ROADMaster 9000 · 4× Sienna WaveMagic 1.6T · spares kit".
const tplWhat=t=>[DF_SYS[t.sys].n,t.o&&t.n?t.n+'× '+OPT[t.o].n:'',t.spares?tr('fiber_template.spares_kit'):''].filter(Boolean).join(' · ');
// A fiber's own template: its first pair's line system, the optic it runs most of and how many, its spares kit.
function tplOf(l){const c={};let o='',n=0;for(const k of l.ch||[]){c[k]=(c[k]||0)+1;if(c[k]>n){n=c[k];o=k;}}return {sys:l.sys,o,n:Math.min(n,TPL_MAX),spares:!!l.spares};}
const TPL_MAX=64,tplSame=(a,b)=>!!a&&!!b&&a.sys===b.sys&&a.o===b.o&&a.n===b.n&&a.spares===b.spares;
// The line system a new order starts on: the template's where it can be had.
const tplSys=()=>{const t=S.fibTpl;return t&&techOk('sys',t.sys,DF_SYS[t.sys].lvl)?t.sys:'lite';};
// A fiber just ordered: its spares kit, and as many of the template's optics as fit and you can pay for (as if clicked).
function tplApply(l){const t=S.fibTpl;if(!t)return;l.spares=!!t.spares;if(!t.o||!t.n||chWhy(l,t.o))return;
  const n=Math.min(t.n,optRw()?ghzFit(l,t.o):chMax(l));if(n>0)ACT.setChCount({id:l.id,o:t.o,n});}
// The order screen's line about it, with a way to drop it.
const tplNote=()=>S.fibTpl?`<div class="btns" style="align-items:center"><span class="meta">${tr('fiber_template.new_fibers_start_as',{what:esc(tplWhat(S.fibTpl))})}</span>${btn(tr('fiber_template.clear'),'fibTplClear',{},'ghost sm')}</div>`:'';
// The fiber panel's button: make this fiber the template, or say it is one.
const tplBtn=l=>{if(l.sub)return '';const t=tplOf(l),on=tplSame(t,S.fibTpl);return btn(on?tr('fiber_template.the_template_for_new_fibers'):tr('fiber_template.use_as_template'),'fibTpl',{id:l.id},on?'green sm':'ghost sm',on);};
