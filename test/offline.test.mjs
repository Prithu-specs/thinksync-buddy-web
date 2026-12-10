import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const sw = fs.readFileSync(new URL('../src/sw.js', import.meta.url), 'utf8');
function load(fetchImpl, store = new Map()) {
  const on = {}, cache = { match: async r => store.get(r.url || r), put: async (r, v) => { store.set(r.url, v); }, add: async () => {} };
  new Function('self', 'caches', 'fetch', 'setTimeout', sw)(
    { addEventListener: (k, f) => { on[k] = f; }, location: { origin: 'https://app.test' }, skipWaiting() {}, clients: { claim() {} } },
    { open: async () => cache, keys: async () => [] }, fetchImpl, f => setTimeout(f, 5));
  return (url, mode = 'cors') => { let out; on.fetch({ request: { url, mode, method: 'GET' }, respondWith: p => { out = p; }, waitUntil() {} }); return out; };
}
const ok = body => ({ ok: true, body, clone() { return this; } });

test('offline: the page and speech library come from the kept copy', async () => {
  const kept = new Map([['./', ok('page')], ['https://cdn.jsdelivr.net/npm/x', ok('lib')]]);
  const get = load(async () => { throw new TypeError('offline'); }, kept);
  assert.equal((await get('https://app.test/', 'navigate')).body, 'page');
  assert.equal((await get('https://cdn.jsdelivr.net/npm/x')).body, 'lib');
});
test('offline: online gets the newest page, a stalled network falls back', async () => {
  const kept = new Map([['./', ok('old')]]);
  assert.equal((await load(async () => ok('new'), new Map(kept))('https://app.test/', 'navigate')).body, 'new');
  assert.equal((await load(() => new Promise(() => {}), new Map(kept))('https://app.test/', 'navigate')).body, 'old');
});
test('offline: other services are left alone', () => {
  const get = load(async () => ok('x'));
  assert.equal(get('http://localhost:11434/api/tags'), undefined);
  assert.equal(get('https://huggingface.co/model'), undefined);
});

test('install keeps the page and the two invoice PDF libraries, and still installs when they cannot be fetched', async () => {
  const put = [], on = {}, cache = { match: async () => undefined, put: async (r, v) => { put.push(r); }, add: async () => {} };
  new Function('self', 'caches', 'fetch', 'setTimeout', sw)({ addEventListener: (k, f) => { on[k] = f; }, location: { origin: 'https://app.test' }, skipWaiting() {}, clients: { claim() {} } },
    { open: async () => cache, keys: async () => [] }, async u => ({ ok: false, type: 'opaque', url: u }), f => setTimeout(f, 5));
  let wait; on.install({ waitUntil: p => { wait = p; } }); await wait;
  assert.ok(put.some(u => /html2canvas@1\.4\.1/.test(u)) && put.some(u => /jspdf@2\.5\.2/.test(u)));
  put.length = 0; new Function('self', 'caches', 'fetch', 'setTimeout', sw)({ addEventListener: (k, f) => { on[k] = f; }, location: { origin: 'https://app.test' }, skipWaiting() {}, clients: { claim() {} } },
    { open: async () => cache, keys: async () => [] }, async () => { throw new TypeError('offline'); }, f => setTimeout(f, 5));
  on.install({ waitUntil: p => { wait = p; } }); await wait;
});
