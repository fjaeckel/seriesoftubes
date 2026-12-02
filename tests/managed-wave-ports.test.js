// Managed waves sold through the Lambda Bazaar hand off to the buyer at the transponder, not to your routers (#519):
// a channel whose whole capacity is sold frees its router ports at both ends; a channel only partly sold keeps them.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const setup = (ev, ch = 'tp16', n = 8) => {
  ev("ACT.start({});if(UI.pendGame)ACT.pitchSkip();closeModal();S.cash=1e9;S.lvl=6;S.offers=[];S.biz=[];S.inc=[]");
  ev(`for(const c of ['fra','ams'])if(!S.pops[c])ACT.buildPop({city:c});closeModal();
    S.links.push({id:'f',a:'fra',b:'ams',kind:'df',own:true,sys:'cl',ch:Array(${n}).fill('${ch}'),km:Math.round(kmBetween('fra','ams')*1.05),ready:0,day:0,cut:0,mo:100,trench:'own:f',pairs:1});compute();`);
};
const ports = (ev) => [ev("portsUsed('fra')"), ev("portsUsed('ams')")];

test('#519 a fully sold 1.6T channel takes no router ports; a partly sold one still does', () => {
  const { ev, errors } = load();
  setup(ev);
  const [fa, am] = ports(ev);
  const per = ev("chPorts('tp16','fra')");
  assert.ok(per >= 1);
  ev("cmSell(S.links.find(l=>l.id==='f'),'w1600',3,1000,0);compute()");
  assert.deepEqual(ports(ev), [fa - 3 * per, am - 3 * ev("chPorts('tp16','ams')")], 'three channels sold, their ports freed at both ends');
  assert.equal(ev("dfCap(S.links.find(l=>l.id==='f'))"), 5 * 1600, 'the capacity is still carved out');
  // Two 400G waves fill half a channel: it still hands the rest to your router.
  ev("cmSell(S.links.find(l=>l.id==='f'),'w400',2,1000,0);compute()");
  assert.deepEqual(ports(ev), [fa - 3 * per, am - 3 * ev("chPorts('tp16','ams')")]);
  // Two more fill it: now four channels are the buyers'.
  ev("cmSell(S.links.find(l=>l.id==='f'),'w400',2,1000,0);compute()");
  assert.deepEqual(ports(ev), [fa - 4 * per, am - 4 * ev("chPorts('tp16','ams')")]);
  // The contracts end: the ports come back.
  ev("S.biz=S.biz.filter(b=>b.type!=='mwave');CM_V++;compute()");
  assert.deepEqual(ports(ev), [fa, am]);
  assert.deepEqual(errors, []);
});

test('#519 mixed optics: sold waves free the channels they fill, largest first', () => {
  const { ev, errors } = load();
  setup(ev, 'zr4', 4);
  ev("S.links.find(l=>l.id==='f').ch.push('zr8','zr8');compute()");
  const [fa] = ports(ev);
  ev("cmSell(S.links.find(l=>l.id==='f'),'w800',1,1000,0);cmSell(S.links.find(l=>l.id==='f'),'w400',1,1000,0);compute()");
  // 1.2T sold: one 800G channel and one 400G channel are the buyers'.
  assert.equal(ports(ev)[0], fa - ev("chPorts('zr8','fra')") - ev("chPorts('zr4','fra')"));
  assert.deepEqual(errors, []);
});
