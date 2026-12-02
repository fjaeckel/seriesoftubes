// Diversity on branched subsea cables: two legs of one cable share a risk only where they share a segment (the trunk),
// a flat cable is still one risk as a whole, and "two paths that share no trench" names the shared segment.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// A link for disjointRoutes()/divGraph(): on a cable (its pair's cut units) or in a trench of its own.
const L = (id, a, b, cable) => ({ id, a, b, kind: 'wave', cable: cable || null, trench: cable ? 'cab:' + cable : 't:' + id });
const div = (ev, a, b, links) => ev(`disjointRoutes('${a}','${b}',${JSON.stringify(links)})`);

test('Grace Hopscotch: New York to London and New York to Bilbao share the trunk, so they are not diverse', (t) => {
  const h = load(); t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  // New York to Bilbao direct on Grace, or round through London (Grace to London, then a trench on to Bilbao).
  assert.equal(div(ev, 'nyc', 'bio', [L('g1', 'nyc', 'lon', 'grace'), L('g2', 'nyc', 'bio', 'grace'), L('t', 'lon', 'bio')]), false, 'both legs cross the trunk');
  // The same detour on another cable shares nothing with Grace.
  assert.equal(div(ev, 'nyc', 'bio', [L('a1', 'nyc', 'lon', 'amitie'), L('g2', 'nyc', 'bio', 'grace'), L('t', 'lon', 'bio')]), true);
  assert.deepEqual(errors, []);
});

test('Hibernia Express-o and Grace: links that share no segment are diverse, links that share one are not', (t) => {
  const h = load(); t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  // hibx: nyc-b1 (0), b1-hfx (1), b1-lon (2). Halifax to London on hibx [1,2]; the other way round is Grace to New
  // York and a trench up to Halifax.
  assert.equal(div(ev, 'hfx', 'lon', [L('h', 'hfx', 'lon', 'hibx'), L('g', 'nyc', 'lon', 'grace'), L('t', 'nyc', 'hfx')]), true);
  // Round through New York on hibx itself: New York to Halifax [0,1] shares the Halifax branch.
  assert.equal(div(ev, 'hfx', 'lon', [L('h', 'hfx', 'lon', 'hibx'), L('g', 'nyc', 'lon', 'grace'), L('h2', 'nyc', 'hfx', 'hibx')]), false);
  // New York to London on hibx [0,2] shares the London leg with Halifax to London [1,2].
  assert.equal(div(ev, 'hfx', 'lon', [L('h', 'hfx', 'lon', 'hibx'), L('h3', 'nyc', 'lon', 'hibx'), L('t', 'nyc', 'hfx')]), false);
  assert.deepEqual(errors, []);
});

// Every two pairs of one cable with four different ends, each joined to A at one end and to B at the other by trenches
// of their own: two diverse paths exactly when the pairs share no cut unit. On a flat cable that is never; on a
// branched one, when the legs share no segment. This holds for every cable the catalog converts.
test('two pairs of one cable are diverse exactly when they share no segment; a flat cable is one risk', (t) => {
  const h = load(); t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  const bad = JSON.parse(ev(`(()=>{const bad=[];let flat=0,br=0;const by={};for(const p of CABLE_PAIRS)(by[p.cid]||(by[p.cid]=[])).push(p);
    const L=(id,a,b,cable)=>({id,a,b,kind:'wave',cable:cable||null,trench:cable?'cab:'+cable:'t:'+id});
    for(const cid in by){const ps=by[cid];for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++){const p=ps[i],q=ps[j];if(p.a===q.a||p.a===q.b||p.b===q.a||p.b===q.b)continue;
      const ls=[L('p',p.a,p.b,cid),L('q',q.a,q.b,cid),L('t1','A',p.a),L('t2','A',q.a),L('t3',p.b,'B'),L('t4',q.b,'B')];
      const want=!p.units.some(u=>q.units.includes(u));if(CAB[cid].segs)br++;else{flat++;if(want)bad.push(cid+' flat but '+p.units);}
      if(disjointRoutes('A','B',ls)!==want)bad.push(cid+' '+p.a+'-'+p.b+' / '+q.a+'-'+q.b);}}
    return JSON.stringify({bad,flat,br});})()`));
  assert.deepEqual(bad.bad, []);
  assert.ok(bad.flat > 100, 'flat cables were checked');
  assert.deepEqual(errors, []);
});

// No cable in the catalog has two legs that share nothing yet (the conversions bring them), so a made-up one shows
// what that means: a trunk from New York to a branching unit with legs to London and Bilbao, and a festoon of its own
// between London and Bilbao. London to Bilbao on that festoon and round through New York share nothing, though every
// link is on the one cable; New York to London does not, as both ways cross the trunk.
test('legs of one cable that share no segment are diverse in the catalog graph too', (t) => {
  const h = load(); t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  ev("CAB_PK.set('tst|nyc|lon',['cab:tst:0','cab:tst:1']);CAB_PK.set('tst|nyc|bio',['cab:tst:0','cab:tst:2']);CAB_PK.set('tst|lon|bio',['cab:tst:3'])");
  const ls = [L('x', 'nyc', 'lon', 'tst'), L('y', 'nyc', 'bio', 'tst'), L('z', 'lon', 'bio', 'tst')];
  assert.equal(div(ev, 'lon', 'bio', ls), true, 'the festoon and the two legs share no segment');
  assert.equal(div(ev, 'nyc', 'lon', ls), false, 'both ways cross the trunk');
  // The same three links on a flat cable are one risk.
  const flat = ls.map((l) => ({ ...l, cable: 'amitie', trench: 'cab:amitie' }));
  assert.equal(div(ev, 'lon', 'bio', flat), false);
  // The catalog graph (offers ask diversityPossible()) builds its risks the same way: with only these three cities and
  // every real cable between them banned, it is the made-up cable alone.
  const r = JSON.parse(ev(`(()=>{const keep=['nyc','lon','bio'],orig=CABLE_PAIRS.slice();
    CABLE_PAIRS.length=0;for(const [a,b] of [['nyc','lon'],['nyc','bio'],['lon','bio']])CABLE_PAIRS.push({cid:'tst',a,b,units:CAB_PK.get('tst|'+a+'|'+b)});
    try{const rules={banCities:CITIES.map(c=>c.id).filter(c=>!keep.includes(c))},g=diversityBuild('t',rules,false);let s;while(!(s=g.next()).done);const M=s.value,q=(a,b)=>disjointOn(M.adj,M.ix.get(a),M.ix.get(b),M.mu);
      return JSON.stringify({lb:q('lon','bio'),nl:q('nyc','lon'),fab:FABS.filter(f=>keep.filter(c=>f.cities.includes(c)).length>1).map(f=>f.id)});}
    finally{CABLE_PAIRS.length=0;CABLE_PAIRS.push(...orig);}})()`));
  assert.equal(r.lb, true);
  // New York and London share fabrics, which are a way round of their own; without them the trunk decides.
  assert.equal(r.nl, r.fab.length > 0);
  assert.deepEqual(errors, []);
});

test('the reason under the red cross names the shared trunk, not the whole cable', (t) => {
  const h = load({ seed: 4242 }); t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  const pop = (c) => `S.pops.${c}={day:0,bb:null,boost:0,down:0,routers:2,gen:false,rgen:3};`;
  const wave = (id, a, b, cable) => `S.links.push({id:'${id}',a:'${a}',b:'${b}',kind:'wave',tier:0,km:500,sub:${!!cable},cable:${cable ? `'${cable}'` : 'null'},mo:1,trench:'${cable ? 'cab:' + cable : 't' + id}',cut:0,day:0});`;
  ev("ACT.start({});S.cash=1e9;S.lvl=13;S.nextFail=S.nextEvent=1e9;UI.speed=0;for(const g of GOALS)S.done[g.id]=0;S.links=[];"
    + ['nyc', 'lon', 'bio'].map(pop).join('') + wave('g2', 'nyc', 'bio', 'grace') + wave('a1', 'nyc', 'lon', 'amitie') + wave('t', 'lon', 'bio')
    + "S.biz.push({id:'k',type:'l2vpn',name:'Twin Brains',city:'nyc',city2:'bio',bw:1,rate:10,reqs:['diverse'],mood:80,since:0,day:0,route:'normal'});compute()");
  const reqs = () => ev("(()=>{DIVWHY=null;const d=document.createElement('div');d.innerHTML=reqList(S.biz.find(b=>b.id==='k'));return d.textContent})()");
  assert.match(reqs(), /✓ Two paths that share no trench/, 'Grace to Bilbao and Amitie round through London share nothing');
  // Move the London wave onto Grace: both ways now cross Grace's trunk, and only the trunk.
  ev("Object.assign(S.links.find(l=>l.id==='a1'),{cable:'grace',trench:'cab:grace'});compute()");
  const txt = reqs();
  assert.match(txt, /✗ Two paths/);
  assert.match(txt, /Every path between New York and Bilbao runs through Grace Hopscotch \(New York\):/);
  assert.doesNotMatch(txt, /Bilbao\)/, 'the Bilbao branch has a way round');
  assert.deepEqual(errors, []);
});

test('a puzzle cut takes out one segment: a branched cable is not one failure, a flat cable is', (t) => {
  const h = load(); t.after(() => h.dom.window.close());
  const { ev, errors } = h;
  const J = (s) => JSON.parse(ev(`JSON.stringify(${s})`));
  ev("ACT.start({});S.links=[" + [['nyc', 'lon', 'grace'], ['nyc', 'bio', 'grace'], ['nyc', 'lon', 'amitie']].map(([a, b, c], i) => `{id:'p${i}',a:'${a}',b:'${b}',kind:'wave',cable:'${c}',trench:'cab:${c}'}`).join(',') + "]");
  assert.deepEqual(J('pzUnits()'), ['cab:grace:0', 'cab:grace:1', 'cab:grace:2', 'cab:amitie']);
  const hit = (u) => J(`S.links.filter(l=>pzHit(l,'${u}')).map(l=>l.id)`);
  assert.deepEqual(hit('cab:grace:0'), ['p0', 'p1'], 'the trunk');
  assert.deepEqual(hit('cab:grace:2'), ['p1'], 'the Bilbao branch');
  assert.deepEqual(hit('cab:grace'), ['p0', 'p1'], 'a whole-cable cut (what the weekly generators count) still takes both');
  assert.deepEqual(hit('cab:amitie'), ['p2']);
  // pzUnit() still names the cable a link is on, as the weekly generators expect.
  assert.equal(ev("pzUnit({cable:'x',a:'a',b:'b'})"), 'cab:x');
  assert.equal(ev("pzUnit(S.links[1])"), 'cab:grace');
  assert.deepEqual(errors, []);
});
