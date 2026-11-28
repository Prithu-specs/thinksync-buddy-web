// notes.js: sticky notes, labels, checklists, trash, tasks.
import test from 'node:test'; import assert from 'node:assert/strict'; import { load } from './harness.mjs';
const mk = () => load(['notes']);
test('kNew creates a note with every field', () => { const a = mk(); const n = a.call('kNew', { b: 'x' }); for (const k of ['id', 'title', 'b', 'list', 'pin', 'arch', 'trash', 'labels', 'media', 'created', 'updated']) assert.ok(k in n, k); });
test('kText: plain note and checklist', () => { const a = mk(); assert.equal(a.call('kText', a.call('kNew', { title: 'T', b: 'body' })), 'T\n\nbody'); assert.match(a.call('kText', a.call('kNew', { list: [{ t: 'a', done: true }, { t: 'b', done: false }] })), /\[x\] a[\s\S]*\[ \] b|a[\s\S]*b/); });
test('kMd exports a checklist as markdown tasks', () => { const a = mk(); assert.equal(a.call('kMd', a.call('kNew', { title: 'T', list: [{ t: 'a', done: true }] })), '# T\n\n- [x] a\n'); });
test('kVisible hides trashed and archived notes', () => {
  const a = mk(); a.run("db.quick.length=0; db.quick.push(kNew({b:'keep'}), kNew({b:'gone',trash:Date.now()}), kNew({b:'old',arch:true}))");
  const v = a.run('kVisible().map(n=>n.b)'); assert.ok(v.includes('keep')); assert.ok(!v.includes('gone')); assert.ok(!v.includes('old'));
});
test('kLabels is a sorted unique list ignoring trashed notes', () => { const a = mk(); a.run("db.quick.length=0; db.quick.push(kNew({labels:['b','a']}), kNew({labels:['a']}), kNew({labels:['z'],trash:1}))"); assert.equal(a.run("kLabels().join()"), 'a,b'); });
test('kPurge deletes only notes trashed more than 7 days ago', () => {
  const a = mk(); a.run("db.quick.length=0; db.quick.push(kNew({b:'old',trash:Date.now()-8*864e5}), kNew({b:'recent',trash:Date.now()-864e5}))"); a.run('kPurge()');
  assert.equal(a.run("db.quick.map(n=>n.b).join()"), 'recent');
});
test('kLocal formats a date for the input box', () => { const a = mk(); assert.match(a.call('kLocal', new Date(2026, 10, 23, 9, 5).toISOString()), /^2026-11-23T09:05$/); });
test('kSetRemind attaches a reminder task to a note', () => {
  const a = mk(); a.run("db.quick.length=0; var _n=kNew({b:'call'}); db.quick.push(_n)"); a.run("kSetRemind(_n, new Date(Date.now()+3600e3).toISOString(), '')");
  assert.ok(a.run('!!_n.tid') && a.run('db.tasks.some(t=>t.id===_n.tid)'));
});
test('quickText (used for search) covers title, body, checklist and labels', () => { const a = mk(); const t = a.run("quickText(kNew({title:'Tt',b:'Bb',list:[{t:'Ll'}],labels:['Xx']}))"); for (const w of ['Tt', 'Bb', 'Ll', 'Xx']) assert.ok(t.includes(w), w); });
test('tasksView and quickView render without throwing', () => { const a = mk(); assert.doesNotThrow(() => a.run('quickView()')); assert.doesNotThrow(() => a.run('tasksView(new Date())')); assert.doesNotThrow(() => a.run('pagesView()')); });
test('taskHtml escapes task text', () => { const a = mk(); const h = a.run("taskHtml({id:'1',t:'<b>x</b>',done:false,due:'',repeat:''})"); assert.ok(!h.includes('<b>x</b>')); });
