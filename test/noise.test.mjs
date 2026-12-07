import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './harness.mjs';

const a = load(['notes', 'talk']);
// one second of quiet "film", one second of loud voice, one second of film
const clip = (film) => `Float32Array.from({length:48000}, (_, i) => (i >= 16000 && i < 32000 ? 0.5 : ${film}) * Math.sin(i/5))`;
test('quieter sound before and after the close voice is trimmed', () => { const len = a.run(`nearVoice(${clip(0.08)}).length`); assert.ok(len > 16000 && len < 24000, String(len)); });
test('background as loud as the voice is left alone', () => assert.equal(a.run(`nearVoice(${clip(0.5)}).length`), 48000));
test('silence and very short clips come back whole', () => { assert.equal(a.run('nearVoice(new Float32Array(16000)).length'), 16000); assert.equal(a.run('nearVoice(new Float32Array(100)).length'), 100); });
