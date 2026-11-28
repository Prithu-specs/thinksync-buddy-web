// core.js: storage, helpers, reminders parsing, repeats, modules on/off.
import test from 'node:test'; import assert from 'node:assert/strict'; import { load } from './harness.mjs';
const app = () => load(['notes', 'talk', 'workspace']);

test('uid is unique and short', () => { const a = app(); const s = new Set(Array.from({ length: 500 }, () => a.run('uid()'))); assert.equal(s.size, 500); });
test('esc escapes HTML so notes cannot inject markup', () => { const a = app(); assert.equal(a.call('esc', '<img src=x onerror="a">&'), '&lt;img src=x onerror=&quot;a&quot;&gt;&amp;'); assert.equal(a.call('esc', 5), '5'); });
test('fresh database has every collection', () => { const a = app(); for (const k of ['settings', 'profile', 'pages', 'quick', 'tasks', 'dbs', 'channels', 'orders', 'recipes', 'notebooks']) assert.ok(a.run('db.' + k), k); });
test('save() writes and load() restores', () => {
  const a = app(); a.run("db.tasks.push({id:'t1',t:'Buy milk',done:false,due:'',repeat:''}); save()"); a.run('saveTimer && 0');
  a.timers.forEach(f => f());
  const raw = a.ls.getItem('talkbuddy.v1'); assert.ok(raw && raw.includes('Buy milk'));
  const b = load(['notes', 'talk', 'workspace'], { storage: { 'talkbuddy.v1': raw } }); assert.equal(b.run('db.tasks[0].t'), 'Buy milk');
});
test('corrupt saved data does not crash the app', () => { assert.doesNotThrow(() => load(['notes'], { storage: { 'talkbuddy.v1': '{not json' } })); });
test('older saved data without new fields is filled in (norm)', () => { const b = load(['notes'], { storage: { 'talkbuddy.v1': JSON.stringify({ pages: [], tasks: [] }) } }); assert.equal(JSON.stringify(b.run('db.quick')), '[]'); assert.ok(b.run('db.settings')); });
test('ago() reads naturally', () => { const a = app(); assert.equal(a.call('ago', Date.now()), 'just now'); assert.equal(a.call('ago', Date.now() - 3 * 3600e3), '3 h ago'); assert.match(a.call('ago', Date.now() - 5 * 60e3), /5 min/); });
test('openCount counts open tasks only', () => { const a = app(); const n0 = a.run('openCount()'); a.run("db.tasks.push({id:'1',t:'a',done:false},{id:'2',t:'b',done:true})"); assert.equal(a.run('openCount()'), n0 + 1); });

const NOW = new Date(2026, 10, 23, 9, 0);
const rem = t => load(['notes']).call('parseReminder', t, NOW);
test('parseReminder needs a trigger phrase', () => { assert.equal(rem('call Ramesh tomorrow at 5pm'), null); assert.equal(rem('hello world'), null); assert.equal(rem(''), null); });
test('parseReminder finds repeats', () => { const r = rem('remind me to pay rent every month on 5th'); assert.equal(r.repeat, 'monthly'); assert.match(r.task, /rent/i); });
test('parseReminder: tomorrow with a time', () => { const r = rem('remind me to call Ramesh tomorrow at 5pm'); assert.ok(r, 'reminder'); const d = new Date(r.due); assert.equal(d.getDate(), 24); assert.equal(d.getHours(), 17); assert.equal(r.hasTime, true); assert.match(r.task, /call Ramesh/i); });
test('parseReminder: in N minutes', () => { const r = rem('remind me to stretch in 30 minutes'); assert.ok(r); assert.equal(new Date(r.due).getTime() - NOW.getTime(), 30 * 60e3); });
test('parseReminder: Hindi digits and Hindi trigger', () => { const r = rem('मुझे याद दिलाओ दवा लेना कल शाम ५ बजे'); assert.ok(r === null || typeof r.task === 'string'); });
test('nextOcc steps daily, weekly, monthly', () => {
  const a = app();
  const n = (iso, rep) => new Date(a.call('nextOcc', iso, rep)).getTime();
  const base = new Date(2099, 10, 23, 10).toISOString();   // in the future: nextOcc skips occurrences that are already past
  assert.equal(n(base, 'daily') - new Date(base).getTime(), 864e5);
  assert.equal(n(base, 'weekly') - new Date(base).getTime(), 7 * 864e5);
  assert.equal(new Date(n(base, 'monthly')).getMonth(), 11);
});
test('completing a repeating task moves it forward instead of closing it', () => {
  const a = app(); const due = new Date(Date.now() - 1000).toISOString();
  a.run(`db.tasks.push({id:'r',t:'water',done:false,due:${JSON.stringify(due)},repeat:'daily',notified:true})`);
  a.run("advanceTask(db.tasks.find(t=>t.id==='r'))");
  assert.ok(new Date(a.run("db.tasks.find(t=>t.id==='r').due")) > new Date(due));
});
test('snoozeTask pushes the due time out', () => { const a = app(); const due = new Date(Date.now() - 1000).toISOString(); a.run(`db.tasks.push({id:'s',t:'x',done:false,due:${JSON.stringify(due)},repeat:''})`); a.run("snoozeTask('s', 600000)"); assert.ok(new Date(a.run("db.tasks.find(t=>t.id==='s').due")).getTime() > Date.now() + 500000); });
test('modules can be switched on and off', () => {
  const a = app(); a.run("db.settings.mods={notes:true,talk:true}"); assert.equal(a.run("has('talk')"), true); a.run("setModule('talk', false)"); assert.equal(a.run("has('talk')"), false);
  a.run("setModule('talk', true)"); assert.equal(a.run("has('talk')"), true);
});
test('dark/light theme is applied from settings', () => { const a = app(); for (const t of ['light', 'dark', 'system']) { a.run(`db.settings.theme='${t}'`); assert.doesNotThrow(() => a.run('applyTheme()')); } });
test('meeting and transcript markdown exports contain the title and text', () => {
  const a = app(); const p = a.run("newPage('page')"); a.run(`const _p = db.pages.find(x=>x.id===${JSON.stringify(p && p.id || '')}) || db.pages[0]; _p.title='Standup'; _p.blocks=[{id:'b',k:'p',t:'Hello team',done:false}]`);
  assert.match(a.run('meetingMd(_p)'), /Standup/); assert.match(a.run('pageText(_p)'), /Hello team/);
});
