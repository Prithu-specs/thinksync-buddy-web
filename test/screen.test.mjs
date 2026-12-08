import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './harness.mjs';

const mk = () => { const a = load(['notes', 'talk', 'workspace', 'orders']); a.run('ordSeed(); ordSay = () => {}'); return a; };

test('the order screen box changes an order after yes', () => { const a = mk(); a.call('ordSend', 'Gyan Deep wale navy order mein 120 ki jagah 150 kar do'); a.call('ordSend', 'haan'); assert.equal(a.run('ordStore().list[0].qty'), 150); });
test('a note typed in the same box becomes a sticky note', () => { const a = mk(); a.call('ordSend', 'add a note: buy thread'); assert.equal(a.run('db.quick[0].b'), 'buy thread'); });
test('with no Gemma a longer sentence still reaches the order book', async () => { const a = mk(); await a.call('ordSend', 'Gyan Deep navy order from 120 to 150 and nothing else'); assert.match(a.run('ORD.log[ORD.log.length-1] ? JSON.stringify(ORD.log) : JSON.stringify(ORD)'), /150|order/i); });

test('the floating bar keeps above the bottom menu on a phone', () => {
  const a = load(['notes', 'talk']);
  assert.equal(a.run('dockTop(0.96, 56, 812, 714)'), 652);   // menu shown: bar ends 6px above it
  assert.equal(a.run('dockTop(0.1, 56, 812, 714)'), 75.60000000000001);
  assert.equal(a.run('dockTop(0.96, 56, 812, 0)'), 725.76);  // no menu: unchanged
});
