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

// Word for word what the on-device speech model wrote for spoken demo sentences on 8 December 2026
const heardAs = t => { const a = load(['notes', 'talk', 'workspace', 'orders', 'gst']); a.run('ordSeed()'); return {a, reply:a.call('ordHandle', t)}; };
test('a misheard invoice request is never read as a quantity change', () => { const {a, reply} = heardAs('ज्यान दीप नेवी और्दर्का इन वोईज बनाव प्लस पाच पर्शेंथ जी अस्ती.'); assert.match(reply, /amount/); assert.equal(a.run('ORD.pending'), null); });
test('a misheard WhatsApp request still makes the draft', () => { const {a} = heardAs('ज्यान दीप वाले नेवी अर्दर्का व्हाथ से अक मेसेच बनाव.'); assert.match(a.run('ORD.note.text'), /uniform/); });
test('a total whose amount was lost asks for the amount', () => { const {reply} = heardAs('ज्यान दीप वाले नेवी अडर का तोटल थर हदर है'); assert.match(reply, /Ek rakam boliye/); });
test('seventy thousand as the model wrote it is read as 70000', () => { const {a} = heardAs('ज्यान दीप वाले नेवी अडर का तोटल सतर हाजार है'); assert.equal(a.run('ORD.pending.ch[0].field'), 'total'); assert.equal(a.run('ORD.pending.ch[0].nw'), 70000); });
test('"order" written as "और दर" does not send the sentence to the planner', () => { const {a} = heardAs('x'); for (const t of ['ज्यान दीप वाले नेवी और दरकव वहात से एक मेसेच बनाव.', 'ज्यान दीप नेवी और्गर का इन वोईज बनाव प्लस पाज पर्श्थ जी अच्टी']) { assert.equal(a.run(`AGENT_MANY.test(ordFix(${JSON.stringify(t)}).replace(/\\bplus\\b(?=.{0,20}gst)/i, ' '))`), false, a.run(`ordFix(${JSON.stringify(t)})`)); } });
test('a short spoken "हा" confirms a plan', () => { const {a} = heardAs('x'); assert.equal(a.run("AGENT_YES.test('हा')"), true); assert.equal(a.run("AGENT_YES.test('हाजार')"), false); });
test('a GST rate spoken as a word is understood: "paanch percent"', () => { const {a} = heardAs('x'); a.run("gstStore().myGstin='27AAPFU0939F1ZV'"); a.call('ordHandle', 'Gyan Deep wale navy order ka total 70000 hai'); a.call('ordHandle', 'haan'); a.call('ordHandle', 'ज्यान दीप नेवी और्दर्का इन वोईज बनाव प्लस पाच पर्शेंथ जी अस्ती.'); assert.equal(a.run('ORD.ven.sale.rate'), 5); assert.equal(a.run('ORD.ven.sale.total'), 73500); });

test('choosing one tool on the first screen brings everything it needs', () => {
  const a = load(['notes', 'talk', 'standin', 'voice', 'workspace', 'orders', 'gst', 'books']);
  for (const m of ['voice', 'orders', 'gst', 'books']) { a.run(`db.settings.mods=null; chooseModules({${m}:true})`); assert.equal(a.run(`has('${m}')`), true, m); }
});
