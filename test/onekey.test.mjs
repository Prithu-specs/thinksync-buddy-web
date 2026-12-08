import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './harness.mjs';

const mk = () => { const a = load(['notes', 'talk', 'workspace', 'orders']); a.run('ordSeed(); ordSay = () => {}'); return a; };   // no speaker in tests
const say = (a, t) => a.call('holdCommand', t);
const qty = a => a.run('ordStore().list[0].qty');

test('an order change spoken to the key saves only after yes', async () => { const a = mk(); const before = qty(a); assert.match(await say(a, 'Gyan Deep wale navy order mein 120 ki jagah 150 kar do'), /150/); assert.equal(qty(a), before); await say(a, 'haan'); assert.equal(qty(a), 150); });
test('no leaves the order as it was', async () => { const a = mk(); const before = qty(a); await say(a, 'Gyan Deep wale navy order mein 120 ki jagah 150 kar do'); await say(a, 'nahi'); assert.equal(qty(a), before); });
test('a note said as a note is a note even while an order waits', async () => { const a = mk(); await say(a, 'Gyan Deep wale navy order mein 120 ki jagah 150 kar do'); assert.match(await say(a, 'add a note: buy thread'), /note saved/); assert.equal(a.run('db.quick[0].b'), 'buy thread'); });
test('a task stays a task', async () => { const a = mk(); assert.doesNotMatch(await say(a, 'add a task call the vendor'), /order/i); assert.equal(a.run('db.tasks.length') > 0, true); });
test('anything else is kept as a sticky note', async () => { const a = mk(); assert.match(await say(a, 'the blue thread looks better than the black one'), /Sticky notes/); assert.equal(a.run('db.quick[0].b'), 'the blue thread looks better than the black one'); });

test('"plus 5 percent GST" is a rate, not a second request for the planner', async () => {
  for (const said of ['Gyan Deep wale navy order ka invoice banao plus 5 percent GST', 'vendor Gupta Traders ka 20000 ka bill plus GST 15 din']) {
    const a = load(['notes', 'talk', 'workspace', 'orders', 'gst']);
    a.run("ordSeed(); ordSay = () => {}; agentPlan = async () => [{do:'task', say:'wrong'}]");
    assert.doesNotMatch(await say(a, said), /I will task/);
  }
});
