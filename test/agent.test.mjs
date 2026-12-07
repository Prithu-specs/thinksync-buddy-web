import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './harness.mjs';

const mk = () => { const a = load(['notes', 'talk', 'workspace', 'orders']); a.run('ordSeed(); ordSay = () => {}'); return a; };
const plan = (a, steps, raw = 'x') => a.call('agentApply', steps, raw);
const say = (a, t) => a.call('holdCommand', t);
const qty = a => a.run('ordStore().list[0].qty');
const two = [{do:'order', say:'Gyan Deep School navy order from 120 to 150'}, {do:'task', say:'buy cloth tomorrow'}];

test('two steps are saved only after yes', async () => { const a = mk(); const n = a.run('db.tasks.length'); assert.match(plan(a, two), /150.*Then also task: buy cloth/); assert.equal(a.run('db.tasks.length'), n); assert.equal(qty(a), 120); await say(a, 'yes'); assert.equal(qty(a), 150); assert.equal(a.run('db.tasks.length'), n+1); });
test('no drops both steps', async () => { const a = mk(); const n = a.run('db.tasks.length'); plan(a, two); await say(a, 'no'); assert.equal(qty(a), 120); assert.equal(a.run('db.tasks.length'), n); });
test('a plan with no order also waits for yes', async () => { const a = mk(); const n = a.run('db.tasks.length'); assert.match(plan(a, [{do:'task', say:'call Ramesh'}, {do:'note', say:'thread is over'}]), /Say yes/); assert.equal(a.run('db.tasks.length'), n); await say(a, 'haan'); assert.equal(a.run('db.tasks.length'), n+1); });
test('a lone note keeps the words as spoken', () => { const a = mk(); plan(a, [{do:'note', say:'tidied by the model'}], 'my own words'); assert.equal(a.run('db.quick[0].b'), 'my own words'); });
test('unknown or empty steps from the model are thrown out', () => { const a = mk(); assert.equal(a.run(`JSON.stringify(agentSteps('{"steps":[{"do":"send_money","say":"all"},{"do":"task","say":""}]}'))`), '[]'); assert.equal(a.run("agentSteps('not json').length"), 0); });
test('with no Gemma the fixed rules still work', async () => { const a = mk(); assert.match(await say(a, 'the blue thread and the black one look alike'), /Sticky notes/); });
