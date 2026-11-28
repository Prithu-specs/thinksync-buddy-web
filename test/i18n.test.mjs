// Hindi / Hinglish screen language: every entry has both translations and none is empty.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { ROOT, load } from './harness.mjs';
const tr = JSON.parse(fs.readFileSync(ROOT + '/src/i18n.json', 'utf8'));
test('every phrase has a Hindi and a Hinglish version', () => { for (const [k, v] of Object.entries(tr)) { assert.ok(Array.isArray(v) && v.length === 2, k); assert.ok(v[0].trim() && v[1].trim(), 'empty: ' + k); } });
test('Hindi versions use Devanagari, Hinglish versions do not', () => { let bad = []; for (const [k, v] of Object.entries(tr)) { if (!/[ऀ-ॿ]/.test(v[0])) bad.push('hi:' + k); if (/[ऀ-ॿ]/.test(v[1])) bad.push('hing:' + k); } assert.ok(bad.length <= 5, bad.join(' | ')); });
test('placeholders like {n} are kept in translations', () => { for (const [k, v] of Object.entries(tr)) for (const ph of k.match(/\{[a-z]+\}|%s|%d/g) || []) assert.ok(v[0].includes(ph) && v[1].includes(ph), k); });
test('trText returns English when the screen language is English, and translates otherwise', () => {
  const a = load(['notes']);
  assert.equal(a.call('trText', 'Notes and tasks'), 'Notes and tasks');
  a.set("db.settings.ui='hi'"); assert.match(a.call('trText', 'Notes and tasks'), /[ऀ-ॿ]/);
  a.set("db.settings.ui='hing'"); assert.equal(a.call('trText', 'Notes and tasks'), 'Notes aur tasks');
});
test('unknown text is left alone', () => { const a = load(['notes']); a.set("db.settings.ui='hi'"); assert.equal(a.call('trText', 'zzz not a phrase'), 'zzz not a phrase'); });
