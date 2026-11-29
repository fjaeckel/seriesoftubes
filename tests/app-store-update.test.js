// The app's update notice: the App Store's version against this one, and only a link to apps.apple.com.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness');

const pick = (ev, r, cur = '5.7.0') => ev(`JSON.stringify(appStorePick(${JSON.stringify({ results: r ? [r] : [] })},${JSON.stringify(cur)}))`);
const URL_OK = 'https://apps.apple.com/de/app/series-of-tubes/id6839522258?uo=4';

test('a newer App Store version comes with its link and the first line of its notes', () => {
  const { ev, errors } = load();
  assert.deepEqual(JSON.parse(pick(ev, { version: '5.8.0', trackViewUrl: URL_OK, releaseNotes: '\n• Tablets tuck the left panel away.\n• More.' })),
    { v: '5.8.0', note: 'Tablets tuck the left panel away.', url: URL_OK });
  assert.equal(JSON.parse(pick(ev, { version: '5.8.0', trackViewUrl: URL_OK })).note, '');
  assert.deepEqual(errors, []);
});

test('no notice for the same or an older version, a strange version, no result, or a link elsewhere', () => {
  const { ev } = load();
  for (const r of [{ version: '5.7.0', trackViewUrl: URL_OK }, { version: '5.6.9', trackViewUrl: URL_OK }, { version: '<b>9</b>', trackViewUrl: URL_OK },
    { version: '5.8.0', trackViewUrl: 'https://example.com/x' }, { version: '5.8.0', trackViewUrl: 'http://apps.apple.com/x' }, { version: '5.8.0' }, null])
    assert.equal(pick(ev, r), 'null', JSON.stringify(r));
});
