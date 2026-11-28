// team.js: private channels on this device.
import test from 'node:test'; import assert from 'node:assert/strict'; import { load } from './harness.mjs';
const mk = () => load(['notes', 'team']);
test('a default channel exists after tEnsure', () => { const a = mk(); a.run('tEnsure()'); assert.ok(a.run('tcs().length') >= 1); assert.equal(a.run("tcs()[0].name"), 'notes-to-self'); });
test('channel names are lower-cased and have a fallback', () => { const a = mk(); assert.equal(a.run("tNew('My Team','t').name").toLowerCase(), a.run("tNew('My Team','t').name")); assert.ok(a.run("tNew('','').name")); });
test('messages are added with all fields', () => { const a = mk(); a.run("var _c=tNew('x'); tAdd(_c,'hello')"); assert.equal(a.run('_c.msgs.length'), 1); for (const k of ['id', 't', 'text', 'react', 'thread', 'pin', 'saved', 'at', 'media']) assert.ok(a.run(`'${k}' in _c.msgs[0]`), k); });
test('formatting: bold, italic, code', () => { const a = mk(); assert.equal(a.call('tFmt', '`code` _i_ *b*'), '<code>code</code> <i>i</i> <b>b</b>'); });
test('formatting escapes HTML', () => { const a = mk(); assert.ok(!a.call('tFmt', '<script>alert(1)</script>').includes('<script>')); });
test('scheduled messages are delivered only when due', () => {
  const a = mk(); a.run("var _c=tNew('s'); tcs().push(_c); tAdd(_c,'later',{at:new Date(Date.now()+3600e3).toISOString()}); tAdd(_c,'due',{at:new Date(Date.now()-1000).toISOString()})"); a.run('tDeliver()');
  assert.equal(a.run("_c.msgs.find(m=>m.text==='due').at"), ''); assert.notEqual(a.run("_c.msgs.find(m=>m.text==='later').at"), '');
});
test('teamView renders', () => { const a = mk(); a.run('tEnsure()'); assert.doesNotThrow(() => a.run('teamView()')); });
test('tMe falls back to "You"', () => assert.equal(mk().run('tMe()'), 'You'));
