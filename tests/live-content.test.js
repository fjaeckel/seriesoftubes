// The iPhone/iPad app serves the page from its bundle (seriesoftubes://game/), and fetches what changes every week and
// Multimode's lists from seriesoftub.es, falling back to the copy it ships with offline. On the website nothing changes.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

// Every fetch the page makes, answered from a table: url -> status (a missing url is a network failure).
const fake = (ev, table) => ev(`window.__asked=[];window.fetch=(u,o)=>{__asked.push(String(u));const st=(${JSON.stringify(table)})[String(u)];
  return st===undefined?Promise.reject(new TypeError('offline')):Promise.resolve({ok:st===200,status:st,text:async()=>'{}',json:async()=>({})});}`);
const ask = async (ev, p) => { ev(`window.__got=null;liveFetch(${JSON.stringify(p)}).then(r=>{__got=r.status},e=>{__got='failed'})`); await new Promise((r) => setTimeout(r, 20)); return { got: ev('__got'), asked: JSON.parse(ev('JSON.stringify(__asked)')) }; };

test('on the website, content comes from the page\'s own origin as before', async () => {
  const { ev, errors } = load();
  assert.equal(ev('LIVE'), '');
  fake(ev, { 'puzzles/weekly/2026-W40.json': 200 });
  assert.deepEqual(await ask(ev, 'puzzles/weekly/2026-W40.json'), { got: 200, asked: ['puzzles/weekly/2026-W40.json'] });
  assert.deepEqual(errors, []);
});

test('in the app, content comes from seriesoftub.es, and the bundled copy is the fallback', async () => {
  const { ev, errors } = load({ url: 'seriesoftubes://game/' });
  assert.equal(ev('LIVE'), 'https://seriesoftub.es/');
  const p = 'puzzles/weekly/2026-W40.json', web = 'https://seriesoftub.es/' + p;
  fake(ev, { [web]: 200, [p]: 200 });
  assert.deepEqual(await ask(ev, p), { got: 200, asked: [web] }, 'the website first');
  fake(ev, { [p]: 200 });
  assert.deepEqual(await ask(ev, p), { got: 200, asked: [web, p] }, 'offline: the copy in the app');
  fake(ev, { [web]: 404, [p]: 200 });
  assert.deepEqual(await ask(ev, p), { got: 200, asked: [web, p] }, 'not on the website: the copy in the app');
  fake(ev, {});
  assert.deepEqual(await ask(ev, p), { got: 'failed', asked: [web, p] }, 'nowhere: it fails as before');
  // Multimode's lists (the server registry, seriesoftub.es's bans) go the same way.
  fake(ev, { 'https://seriesoftub.es/federation/authority.json': 200 });
  ev("window.__got=null;FED.fetch(FED.authUrl).then(r=>{__got=r.status})");
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(ev('__got'), 200);
  assert.deepEqual(errors, []);
});

// The visit counter: on the website as before; in the app on, as a site of its own, from the copy the app ships.
const counter = (ev) => JSON.parse(ev(`JSON.stringify({host:ANALYTICS.host,site:ANALYTICS.site,src:([...document.querySelectorAll('script[src]')].map(s=>s.getAttribute('src')).find(s=>/ridiculytics/.test(s)))||null})`));

test('the visit counter counts the app as app.seriesoftub.es, from the copy in the app', () => {
  const { ev, errors } = load({ url: 'seriesoftubes://game/' });
  assert.deepEqual(counter(ev), { host: 'https://stats.seriesoftub.es', site: 'app.seriesoftub.es', src: 'ridiculytics-1.0.1.min.js' });
  assert.deepEqual(errors, []);
});

test('the visit counter on the website is unchanged, and silent anywhere else', () => {
  const web = load({ url: 'https://seriesoftub.es/' });
  assert.deepEqual(counter(web.ev), { host: 'https://stats.seriesoftub.es', site: 'seriesoftub.es', src: 'https://cdn.jsdelivr.net/npm/ridiculytics@1.0.1/web/counter.min.js' });
  const other = load({ url: 'https://tests.invalid/' });
  assert.deepEqual(counter(other.ev), { host: '', site: 'seriesoftub.es', src: null });
  assert.deepEqual([...web.errors, ...other.errors], []);
});

// The NOC dashboard in a window of its own: the app has no second window to give it, and opening the link would show
// the website, which doesn't have this network. So the menu leaves the tile out and the action does nothing.
for (const [url, inApp] of [['seriesoftubes://game/', true], [undefined, false]]) {
  test(`the NOC pop-out ${inApp ? 'is not offered in the app' : 'is still offered on the website'}`, () => {
    const { ev, errors } = load(url ? { url } : {});
    ev("UI.pitched=true;ACT.pickStart({city:'fra'});ACT.start({});closeModal();UI.speed=0;");
    ev('ACT.menu()');
    assert.equal(ev(`!!document.querySelector('#modalCard [data-act="nocWindow"]')`), !inApp);
    ev("closeModal();window.__open=[];window.open=(...a)=>{__open.push(a);return null;};NOC.peer=false;ACT.nocWindow()");
    assert.equal(ev('__open.length'), inApp ? 0 : 1);
    assert.deepEqual(errors, []);
  });
}
