// standin.js (attends meetings for you) and voice.js (spoken replies).
import test from 'node:test'; import assert from 'node:assert/strict'; import { load } from './harness.mjs';
const mk = () => load(['notes', 'talk', 'standin', 'voice']);
test('with nothing learned yet the knowledge text says so', () => assert.equal(mk().run('knowledge()'), '(nothing yet)'));
test('the stand-in uses the profile name when there is one', () => { const a = mk(); assert.equal(a.run('meName()'), 'the person I assist'); a.run("db.profile.name='Asha'"); assert.equal(a.run('meName()'), 'Asha'); });
test('knowledge includes the soul text once it exists', () => { const a = mk(); a.run("db.profile.soul='Direct and warm'"); assert.match(a.run('knowledge()'), /Direct and warm/); });
test('pickModel keeps the chosen model if installed, else prefers a Gemma', () => { const a = mk(); a.run("db.settings.model='mine'"); assert.equal(a.call('pickModel', ['mine', 'x']), 'mine'); a.run("db.settings.model=''"); assert.equal(a.call('pickModel', ['llama3', 'gemma4:e4b']), 'gemma4:e4b'); assert.equal(a.call('pickModel', ['llama3']), 'llama3'); });
test('silence wait is kept between 2 and 30 seconds', () => { const a = mk(); for (const [v, w] of [[undefined, 10], [0, 10], [1, 2], [5, 5], [99, 30]]) { a.run(`db.settings.wait=${v === undefined ? 'undefined' : v}`); assert.equal(a.run('waitSecs()'), w, String(v)); } });
test('the log records what the stand-in heard and said, and adds spoken lines to the transcript', () => { const a = mk(); a.run("var _p={log:[],blocks:[],id:'p1'}"); a.run("silog(_p,'answer','q','a')"); a.run("silog(_p,'note','q2','n')"); assert.equal(a.run('_p.log.length'), 2); assert.match(a.run('_p.transcript'), /\[Stand-in\] a/); assert.ok(!/\bn\b/.test(a.run('_p.transcript').replace('[Stand-in] a', ''))); });
test('a log entry is rendered with escaped text', () => { const a = mk(); const h = a.run("logHtml({log:[{t:1,kind:'answer',heard:'<b>x</b>',said:'ok'}]})"); assert.ok(!h.includes('<b>x</b>')); });
test('without the voice module nothing is spoken, with it say() exists', () => { const a = load(['notes', 'talk', 'standin']); a.run('db.settings.mods.voice=false'); assert.equal(a.run('typeof say'), 'undefined'); assert.ok(a.run('typeof speak')); assert.equal(mk().run('typeof say'), 'function'); });
test('voice settings render', () => assert.doesNotThrow(() => mk().run('voiceSettings()')));
test('quiet() is safe to call when nothing is playing', () => assert.doesNotThrow(() => mk().run('quiet()')));
