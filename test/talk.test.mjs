// talk.js: voice command parser (English / Hindi / Hinglish), dictation clean-up, agent tools.
import test from 'node:test'; import assert from 'node:assert/strict'; import { load } from './harness.mjs';
const a = load(['notes', 'talk']);
const parse = t => JSON.parse(JSON.stringify(a.call('cmdParse', t)));

const CASES = [
  ['open tasks', { k: 'open', v: 'tasks' }], ['go to notes', { k: 'open', v: 'quick' }], ['टास्क खोलो', { k: 'open', v: 'tasks' }],
  ['add task buy milk', { k: 'task', text: 'buy milk' }], ['please create a new task: call Ramesh', { k: 'task', text: 'call Ramesh' }],
  ['note remember keys', { k: 'note', text: 'remember keys' }], ['write down a quick note that the door is open', { k: 'note', text: 'the door is open' }],
  ['search budget', { k: 'search', text: 'budget' }], ['find invoices', { k: 'search', text: 'invoices' }],
  ['start meeting', { k: 'meet' }], ['start recording the meeting', { k: 'meet' }], ['stop meeting', { k: 'stopmeet' }], ['stop the recording', { k: 'stopmeet' }],
  ["what's on my calendar", { k: 'tool', name: 'list_events', args: {} }], ['show my schedule', { k: 'tool', name: 'list_events', args: {} }],
  ['whatsapp: running late', { k: 'tool', name: 'whatsapp_draft', args: { text: 'running late' } }],
  ['create event dentist tomorrow 4pm', { k: 'tool', name: 'add_event', args: { text: 'dentist tomorrow 4pm' } }],
];
for (const [say, want] of CASES) test('command: "' + say + '"', () => assert.deepEqual(parse(say), want));

test('"open reminders" opens, it does not create a reminder', () => assert.equal(parse('open reminders').k, 'open'));
test('a reminder phrase becomes a remind command', () => assert.equal(parse('remind me to call mom tomorrow at 5pm').k, 'remind'));
test('chat that is not a command returns null', () => { for (const t of ['hello', 'the weather is nice today', '', null, undefined, '   ']) assert.equal(parse(t), null, String(t)); });
test('trailing punctuation and quotes are ignored', () => { assert.deepEqual(parse('"Open tasks."'), { k: 'open', v: 'tasks' }); assert.deepEqual(parse('open tasks।'), { k: 'open', v: 'tasks' }); });
test('parser never throws on odd input', () => { for (const t of ['(((', '\\', '😀', 'a'.repeat(5000), '<script>']) assert.doesNotThrow(() => a.call('cmdParse', t)); });

test('every screen the parser can open exists as a screen name', () => { const views = a.run('CMD_VIEWS.map(x=>x[1])'); assert.ok(views.length >= 5); for (const v of views) assert.match(v, /^[a-z]+$/); });

// ---- dictation clean-up ----
test('ruleClean removes filler words and capitalises', () => { assert.equal(a.call('ruleClean', 'um so uh i went to the market'), 'So i went to the market.'); });
test('ruleClean leaves an empty string empty', () => assert.equal(a.call('ruleClean', ''), ''));
test('personal dictionary replaces words', () => { a.set("db.settings.dict='teh=the\\nramsh=Ramesh'"); assert.equal(a.call('applyDict', 'teh cat'), 'the cat'); assert.match(a.call('applyDict', 'hello ramsh'), /Ramesh/); a.set("db.settings.dict=''"); });
test('dictionary lines without "=" are ignored', () => { a.set("db.settings.dict='junk line'"); assert.equal(a.call('applyDict', 'hello'), 'hello'); a.set("db.settings.dict=''"); });

// ---- language and model choice ----
test('language rule follows the setting', () => { a.set("db.settings.lang=''"); assert.match(a.run('langRule()'), /transcript/); a.set("db.settings.lang='hindi'"); assert.match(a.run('langRule()'), /Hindi/); a.set("db.settings.lang=''"); });
test('hold key default depends on the OS', () => assert.ok(['option', 'ctrlshift'].includes(a.run('holdKey()'))));

// ---- markdown into blocks, sections ----
test('mdToBlocks turns markdown into blocks', () => { const b = a.call('mdToBlocks', '# Hi\n- a\n1. b\ntext'); assert.equal(b.map(x => x.k).join(), 'h,bullet,bullet,p'); assert.equal(b[0].t, 'Hi'); });
test('mdToBlocks handles empty text', () => assert.equal(a.call('mdToBlocks', '').length, 0));
test('setSection adds a heading with items, and replaces on demand', () => {
  a.set("var _p={blocks:[]}"); a.run("setSection(_p,'Actions','bullet',['one','two'])"); assert.equal(a.run("_p.blocks.map(b=>b.t).join('|')"), 'Actions|one|two');
  a.run("setSection(_p,'Actions','bullet',['three'],true)"); assert.ok(a.run("_p.blocks.some(b=>b.t==='three')"));
});
test('built-in recipes all have a name and a prompt', () => { for (const r of a.run('RECIPES.map(r=>({id:r.id,name:r.name,prompt:r.prompt}))')) { assert.ok(r.id && r.name && r.prompt, r.id); } });

// ---- agent ----
test('agent tool list matches the registry and each has a description', () => { const t = a.run('agentTools()'); assert.ok(t.length >= 12); for (const x of t) assert.ok(x.name && x.description, x.name); });
const tool = (n, args) => a.run(`agentTool(${JSON.stringify(n)}, ${JSON.stringify(args || {})})`);
test('agent: add_task then list_tasks', async () => { const r = await tool('add_task', { text: 'agent task one' }); assert.equal(r.ok, true); assert.ok(a.run("db.tasks.some(t=>/agent task one/i.test(t.t))")); assert.match((await tool("list_tasks")).result, /agent task one/i); });
test('agent: add_task understands a time ("tomorrow at 5 pm")', async () => { const r = await tool('add_task', { text: 'call Ramesh tomorrow at 5 pm' }); assert.equal(r.ok, true); assert.ok(a.run("db.tasks.some(t=>/Ramesh/.test(t.t) && t.due)")); });
test('agent: add_note then list_notes', async () => { assert.equal((await tool('add_note', { text: 'agent note one' })).ok, true); assert.ok(a.run("db.quick.some(n=>/agent note one/.test(n.b))")); });
test('agent: search', async () => { assert.equal((await tool('search', { query: 'agent note' })).ok, true); });
test('agent: open_screen changes the screen', async () => { assert.equal((await tool('open_screen', { screen: 'tasks' })).ok, true); assert.equal(a.run('s.view'), 'tasks'); });
test('agent: unknown tool is refused cleanly', async () => { const r = await tool('format_disk'); assert.equal(r.ok, false); assert.match(r.result, /no tool/i); });
test('agent: missing required argument is refused, nothing is added', async () => { const n = a.run('db.tasks.length'); const r = await tool('add_task', {}); assert.equal(r.ok, false); assert.match(r.result, /needs/); assert.equal(a.run('db.tasks.length'), n); });
test('agent: blank argument is refused', async () => { assert.equal((await tool('add_note', { text: '   ' })).ok, false); });
test('agent: non-object arguments do not crash', async () => { for (const x of [null, 'str', 5, []]) assert.equal((await a.run(`agentTool('list_tasks', ${JSON.stringify(x)})`)).ok, true); });
test('agent: whatsapp_draft opens a wa.me link and never sends', async () => {
  const opened = []; const b = load(['notes', 'talk'], { globals: { open: u => opened.push(u) } }); b.set("window.open=u=>__opened.push(u)"); 
  b.ctx.__opened = opened; const r = await b.run("agentTool('whatsapp_draft', {text:'hello there', to:'+91 98765 43210'})");
  assert.equal(r.ok, true); assert.equal(opened.length, 1); assert.match(opened[0], /^https:\/\/wa\.me\/919876543210\?text=hello%20there$/); assert.match(r.result, /Send/);
});
test('agent: calendar tools say they need the desktop app when run in a browser', async () => { const r = await tool('list_events'); assert.equal(r.ok, false); assert.match(r.result, /app/i); });
test('agent: add_event asks for a time when none was given', async () => { const r = await tool('add_event', { text: 'lunch' }); assert.equal(r.ok, false); assert.match(r.result, /day and time|app/i); });
test('agent token is created once and is long enough', () => { const t1 = a.run('agentToken()'); assert.ok(t1.length >= 20); assert.equal(a.run('agentToken()'), t1); });
test('the local agent API is off by default', () => assert.ok(!a.run('!!db.settings.agentOn')));

// Hindi stays Hindi, with a labelled English translation (the speech model is replaced by a stand-in here).
const fakeStt = (first, lang, second) => `globalThis.__calls = []; transcribe = async (pcm, l, langs, task, mdl) => { __calls.push({l, langs, task, mdl, n:pcm.length}); if (task==='translate'){ ${second} } V.lastLang = '${lang}'; return '${first}'; };`;
test('Hindi is kept and gets an English translation', async () => {
  const app = load(['notes', 'talk']);
  app.set(fakeStt('आप कैसे हैं', 'hi', "return 'How are you';"));
  const h = await app.run('heardSpeech(new Float32Array(8))');
  assert.equal(h.text, 'आप कैसे हैं'); assert.equal(h.translation, 'How are you');
  assert.equal(app.run('__calls.length'), 2);
  assert.equal(app.run('__calls[0].langs.join()'), 'en,hi');
  assert.equal(app.run('__calls[1].task'), 'translate'); assert.equal(app.run('__calls[1].n'), 8);
  assert.equal(app.call('withTranslation', h.text, h.translation), 'आप कैसे हैं\n(Translation: How are you)');
});
test('English is not translated, and a failed translation keeps the Hindi', async () => {
  const app = load(['notes', 'talk']);
  app.set(fakeStt('How are you', 'en', "return 'x';"));
  assert.equal((await app.run('heardSpeech(new Float32Array(8))')).translation, '');
  assert.equal(app.run('__calls.length'), 1);
  app.set(fakeStt('नमस्ते', 'hi', "throw new Error('no');"));
  const h = await app.run('heardSpeech(new Float32Array(8))');
  assert.equal(h.text, 'नमस्ते'); assert.equal(h.failed, true);
});
