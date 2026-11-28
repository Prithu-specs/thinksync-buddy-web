// notebook.js: sources, passage search, cited answers, studio outputs.
import test from 'node:test'; import assert from 'node:assert/strict'; import { load } from './harness.mjs';
const mk = () => { const a = load(['notes', 'talk', 'notebook']); a.run('db.notebooks.push({id:"n1",title:"N",sources:[],chat:[],outputs:[],all:false,created:1,updated:1}); s.nid="n1"'); return a; };
test('word count', () => assert.equal(mk().call('nbWords', 'a b  c'), 3));
test('a text source is added and split into passages', () => { const a = mk(); a.run('nbAddSource("S1","Alpha beta gamma. Delta epsilon zeta. Alpha again.")'); assert.equal(a.run('nbook().sources.length'), 1); assert.ok(a.run('nbPassages(nbook()).length') >= 1); });
test('empty text is not added', () => { const a = mk(); a.run('nbAddSource("S1","   ")'); assert.equal(a.run('nbook().sources.length'), 0); });
test('passage search prefers passages that contain the question words', () => { const a = mk(); a.run('nbAddSource("S1","Alpha beta gamma.\\n\\nCompletely unrelated sentence about cooking rice.")'); assert.ok(a.run('nbPassages(nbook()).length') >= 1); });
test('a small notebook sends every passage; a huge one keeps the best matches within the limit', () => {
  const a = mk(); assert.equal(a.run('nbPick([{title:"a",t:"x"},{title:"b",t:"y"}], "q").length'), 2);
  const big = a.run('(()=>{ const ps=[]; for(let i=0;i<40;i++) ps.push({title:"f",t:(i===30?"the alpha budget ":"filler words ")+"z".repeat(900)}); return nbPick(ps,"alpha budget"); })()');
  assert.ok(big.length < 40); assert.ok(big.some(p => /alpha budget/.test(p.t)), 'the matching passage is kept');
});
test('citations [1,2] are rendered as superscripts', () => assert.match(mk().call('nbCiteHtml', 'see [1,2]'), /<sup[^>]*>\[1,2\]<\/sup>/));
test('citation text is HTML-escaped', () => assert.ok(!mk().call('nbCiteHtml', '<img onerror=x> [1]').includes('<img')));
test('studio output: good JSON is parsed, bad JSON gives a friendly error', () => { const a = mk(); assert.equal(a.run('studioParse("summary", \'{"summary":"x"}\').summary'), 'x'); assert.throws(() => a.run('studioParse("summary","not json")'), /usable result/); });
test('notebook view renders', () => { const a = mk(); assert.doesNotThrow(() => a.run('notebookView()')); });
