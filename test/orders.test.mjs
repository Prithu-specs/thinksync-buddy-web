// orders.js: change a customer order by speaking (Hinglish), with read-back and confirmation.
import test from 'node:test'; import assert from 'node:assert/strict'; import { load } from './harness.mjs';
const mk = () => { const a = load(['notes', 'talk', 'workspace', 'orders']); a.run('ordSeed()'); return a; };
const say = (a, t) => a.call('ordHandle', t);
test('seed adds three sample orders', () => assert.equal(mk().run('ordStore().list.length'), 3));
test('numbers are read from digits and from spoken Hindi', () => { const a = mk(); assert.equal(a.run('ordNums(ordTok("150 pieces aur 20")).map(x=>x.v).join()'), '150,20'); assert.equal(a.run('ordNums(ordTok("ek sau pachaas")).map(x=>x.v).join()'), '150'); });
test('dates: kal, and "30 november"', () => { const a = mk(); assert.equal(a.run('ordDate(ordTok("kal")).iso'), '2026-11-24'.replace('2026-11-24', a.run('ordAdd(ordToday(),1)'))); assert.match(a.run('ordDate(ordTok("30 november")).iso'), /-11-30$/); });
test('date helpers: add days, format, weekday', () => { const a = mk(); assert.equal(a.call('ordAdd', '2026-11-30', 3), '2026-12-03'); assert.equal(a.call('ordFmt', '2026-11-23'), '23 November'); assert.equal(a.call('ordDow', '2026-11-23'), 1); });
test('a change is read back first and NOT saved until confirmed', () => { const a = mk(); const r = say(a, 'navy uniform ki quantity 150 kar do'); assert.match(r, /120 se 150/); assert.match(r, /Save kar doon/); assert.equal(a.run('ordStore().list[0].qty'), 120); });
test('"haan" saves the change and writes history', () => { const a = mk(); say(a, 'navy uniform ki quantity 150 kar do'); assert.match(say(a, 'haan'), /Save ho gaya/); assert.equal(a.run('ordStore().list[0].qty'), 150); assert.equal(a.run('ordStore().hist.length'), 1); });
test('"nahi" cancels and changes nothing', () => { const a = mk(), before = a.run('ordStore().list[2].due'); assert.match(say(a, 'ORD-103 ki date 10 din baad kar do'), /Save kar doon/); assert.match(say(a, 'nahi'), /Cancel/); assert.equal(a.run('ordStore().list[2].due'), before); assert.equal(a.run('ordStore().hist.length'), 0); });
test('an ambiguous buyer makes the app ask which order', () => { const a = mk(); const r = say(a, 'Sharma ke uniform ki quantity 150 kar do'); assert.match(r, /Kaun sa/); assert.equal(a.run('ordStore().list[0].qty'), 120); });
test('unknown buyer is not guessed', () => { assert.match(say(mk(), 'blah blah'), /nahi mila/); });
test('silence gets a polite prompt', () => assert.match(say(mk(), ''), /Kuch sunai nahi/));
test('"what is due tomorrow" answers from the order book', () => { const a = mk(); assert.match(a.run('ordDueAnswer(ordTok("kal kya due hai"))'), /Kal/); });
test('the order book is the "Customer orders" tracker', () => { const a = mk(); assert.ok(a.run("db.dbs.some(d=>d.title==='Customer orders')")); });
test('the order voice card renders', () => assert.doesNotThrow(() => mk().run('ordVoiceCard()')));

// ---- how quantities are really said in India ----
const nums = (a, t) => a.run(`ordNums(ordTok(${JSON.stringify(t)})).map(x=>x.v).join()`);
for (const [said, want] of [['dedh sau', '150'], ['dhai sau', '250'], ['adhai sau', '250'], ['sava sau', '125'], ['saade teen sau', '350'], ['sadhe paanch sau', '550'], ['paune do sau', '175'], ['paune sau', '75'], ['sava do sau', '225'], ['dedh hazaar', '1500'], ['dhai hazaar', '2500'], ['डेढ़ सौ', '150'], ['डेढ सौ', '150'], ['ढाई सौ', '250'], ['सवा सौ', '125'], ['साढ़े तीन सौ', '350'], ['पौने दो सौ', '175'], ['dedh sau ki jagah dhai sau', '150,250'], ['ek sau pachaas', '150'], ['120 ki jagah dedh sau', '120,150']]) test('number: "' + said + '" is ' + want, () => assert.equal(nums(mk(), said), want));
test('"dedh sau" saves 150, not 100', () => { const a = mk(); assert.match(say(a, 'navy uniform ki quantity dedh sau kar do'), /120 se 150/); say(a, 'haan'); assert.equal(a.run('ordStore().list[0].qty'), 150); });
test('the same order change works in Devanagari, with a spoken Hindi fraction', () => { const a = mk(); assert.match(say(a, 'शर्मा वाले नेवी यूनिफॉर्म ऑर्डर में एक सौ बीस की जगह डेढ़ सौ कर दो'), /120 se 150/); say(a, 'हाँ'); assert.equal(a.run('ordStore().list[0].qty'), 150); });
test('speaking early does not raise the listening threshold out of reach', () => { const a = mk(); assert.equal(a.run('ordThreshold([0.2,0.18,0.003,0.2])'), 0.012); assert.equal(a.run('ordThreshold([0.2,0.3])'), 0.05); });
test('a silent microphone is named in plain words', () => { const a = mk(); a.run("ORD.mic='Test mic'"); assert.match(a.run('ordMicNote(0, false, 4000)'), /No sound.*Test mic/); assert.match(a.run('ordMicNote(0.005, false, 6000)'), /very low/); assert.match(a.run('ordMicNote(0.2, true, 1000)'), /can hear you/); });
