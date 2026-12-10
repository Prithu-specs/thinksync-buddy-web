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
test('an ambiguous buyer makes the app ask which order', () => { const a = mk(); const r = say(a, 'Gyan Deep ke uniform ki quantity 150 kar do'); assert.match(r, /Kaun sa/); assert.equal(a.run('ordStore().list[0].qty'), 120); });
test('unknown buyer is not guessed', () => { assert.match(say(mk(), 'blah blah'), /nahi mila/); });
test('silence gets a polite prompt', () => assert.match(say(mk(), ''), /Kuch sunai nahi/));
test('"what is due tomorrow" answers from the order book', () => { const a = mk(); assert.match(a.run('ordDueAnswer(ordTok("kal kya due hai"))'), /Kal/); });
test('the order book is the "Customer orders" tracker', () => { const a = mk(); assert.ok(a.run("db.dbs.some(d=>d.title==='Customer orders')")); });
test('the order voice card renders', () => assert.doesNotThrow(() => mk().run('ordVoiceCard()')));

// ---- how quantities are really said in India ----
const nums = (a, t) => a.run(`ordNums(ordTok(${JSON.stringify(t)})).map(x=>x.v).join()`);
for (const [said, want] of [['dedh sau', '150'], ['dhai sau', '250'], ['adhai sau', '250'], ['sava sau', '125'], ['saade teen sau', '350'], ['sadhe paanch sau', '550'], ['paune do sau', '175'], ['paune sau', '75'], ['sava do sau', '225'], ['dedh hazaar', '1500'], ['dhai hazaar', '2500'], ['डेढ़ सौ', '150'], ['डेढ सौ', '150'], ['ढाई सौ', '250'], ['सवा सौ', '125'], ['साढ़े तीन सौ', '350'], ['पौने दो सौ', '175'], ['dedh sau ki jagah dhai sau', '150,250'], ['ek sau pachaas', '150'], ['120 ki jagah dedh sau', '120,150']]) test('number: "' + said + '" is ' + want, () => assert.equal(nums(mk(), said), want));
test('"dedh sau" saves 150, not 100', () => { const a = mk(); assert.match(say(a, 'navy uniform ki quantity dedh sau kar do'), /120 se 150/); say(a, 'haan'); assert.equal(a.run('ordStore().list[0].qty'), 150); });
test('the same order change works in Devanagari, with a spoken Hindi fraction', () => { const a = mk(); assert.match(say(a, 'ज्ञान दीप वाले नेवी यूनिफॉर्म ऑर्डर में एक सौ बीस की जगह डेढ़ सौ कर दो'), /120 se 150/); say(a, 'हाँ'); assert.equal(a.run('ordStore().list[0].qty'), 150); });
test('speaking early does not raise the listening threshold out of reach', () => { const a = mk(); assert.equal(a.run('ordThreshold([0.2,0.18,0.003,0.2])'), 0.012); assert.equal(a.run('ordThreshold([0.2,0.3])'), 0.05); });
test('a silent microphone is named in plain words', () => { const a = mk(); a.run("ORD.mic='Test mic'"); assert.match(a.run('ordMicNote(0, false, 4000)'), /No sound.*Test mic/); assert.match(a.run('ordMicNote(0.005, false, 6000)'), /very low/); assert.match(a.run('ordMicNote(0.2, true, 1000)'), /can hear you/); });

// ---- repeat, "what changed?" and undo, all by voice ----
const change = (a, t) => { say(a, t); say(a, 'haan'); };
const qty = a => a.run('ordStore().list[0].qty');
test('"वापस करो" reads back the old value and waits for yes', () => { const a = mk(); change(a, 'navy uniform ki quantity 150 kar do'); assert.match(say(a, 'पिछला बदलाव वापस करो'), /150 se 120.*Save kar doon/); assert.equal(qty(a), 150); say(a, 'हाँ'); assert.equal(qty(a), 120); });
test('"nahi" keeps the change when undo is cancelled', () => { const a = mk(); change(a, 'navy uniform ki quantity 150 kar do'); say(a, 'undo'); say(a, 'nahi'); assert.equal(qty(a), 150); });
test('a second undo goes one step further back, never redoes', () => { const a = mk(); change(a, 'navy uniform ki quantity 150 kar do'); change(a, 'navy uniform ki quantity 170 kar do'); change(a, 'wapas karo'); assert.equal(qty(a), 150); change(a, 'wapas karo'); assert.equal(qty(a), 120); assert.match(say(a, 'wapas karo'), /koi badlav nahi/); });
test('undo refuses when the order was edited afterwards', () => { const a = mk(); change(a, 'navy uniform ki quantity 150 kar do'); a.run("(()=>{const d=ordTrk(),p=d.props.find(x=>x.name==='Quantity').id; d.rows[0].vals[p]=999;})()"); assert.match(say(a, 'wapas karo'), /wapas nahi karunga/); assert.equal(qty(a), 999); });
test('"क्या बदला" answers from the saved history, not the dispatch list', () => { const a = mk(); assert.match(say(a, 'क्या बदला'), /koi badlav save nahi/); change(a, 'navy uniform ki quantity 150 kar do'); assert.match(say(a, 'इस ऑर्डर में क्या बदला'), /Pichhle badlav:.*120 se 150/); });
test('"फिर से बोलिए" repeats the last reply and keeps the waiting change', () => { const a = mk(); const r = say(a, 'navy uniform ki quantity 150 kar do'); a.run(`ORD.log.push({who:'app', t:${JSON.stringify(r)}})`); assert.equal(say(a, 'फिर से बोलिए'), r); say(a, 'haan'); assert.equal(qty(a), 150); });
test('the order screen hears Hindi unless replies are set to English', () => { const a = mk(); assert.equal(a.run('ordHearLang()'), 'hindi'); a.run("db.settings.ordLang='en'"); assert.equal(a.run('ordHearLang()'), 'english'); });
test('noise tags are not treated as a command', () => { const a = mk(); assert.equal(a.call('ordClean', '[BLANK_AUDIO]'), ''); assert.equal(a.call('ordClean', ' (music) हाँ '), 'हाँ'); });
test('replies use the Google Hindi voice when it exists, else any Hindi voice', () => { const a = mk(), pick = vs => a.run(`(ordHindiVoice(${JSON.stringify(vs)})||{}).name`); const lekha = {name:'Lekha', lang:'hi-IN'}; assert.equal(pick([lekha, {name:'Google हिन्दी', lang:'hi-IN'}]), 'Google हिन्दी'); assert.equal(pick([lekha]), 'Lekha'); });

// ---- a new order, status changes, and who ends the sentence ----
const count = a => a.run('ordStore().list.length');
test('a full new order is read back and added only after yes', () => { const a = mk(); const r = say(a, 'naya order gupta ji ka 200 white shirt kal bhejna hai'); assert.match(r, /Naya order: Gupta, white shirt, quantity 200.*Jod doon/); assert.equal(count(a), 3); assert.match(say(a, 'haan'), /Order jud gaya\. ORD-104/); assert.equal(count(a), 4); assert.equal(a.run('ordStore().list[3].status'), 'New'); });
test('whatever was not said is asked for, never guessed', () => { const a = mk(); assert.match(say(a, 'नया ऑर्डर'), /Buyer ka naam/); assert.match(say(a, 'Verma ji'), /saamaan/); assert.match(say(a, 'कुर्ता'), /colour/); assert.match(say(a, 'लाल'), /Kitne/); assert.match(say(a, '50'), /tarikh/); assert.match(say(a, 'kal'), /Verma, red kurta, quantity 50/); assert.equal(count(a), 3); });
test('two numbers are not guessed at: the quantity is asked for', () => { assert.match(say(mk(), 'naya order gupta ji ka 200 ya 250 white shirt kal'), /Kitne/); });
test('a new order can be corrected or dropped before it is added', () => { const a = mk(); say(a, 'naya order gupta ji ka 200 white shirt kal'); assert.match(say(a, 'nahi 250'), /quantity 250.*Jod doon/); assert.match(say(a, 'nahi'), /Koi order nahi juda/); assert.equal(count(a), 3); });
test('undo never removes or rewrites a newly added order', () => { const a = mk(); say(a, 'naya order gupta ji ka 200 white shirt kal'); say(a, 'haan'); assert.match(say(a, 'wapas karo'), /koi badlav nahi/); assert.match(say(a, 'kya badla'), /naya order juda/); });
test('"bhej diya" marks the order delivered after yes, and it leaves the due list', () => { const a = mk(); assert.match(say(a, 'मेट्रो का ऑर्डर भेज दिया'), /status New se Delivered/); assert.equal(a.run('ordStore().list[2].status'), 'New'); say(a, 'haan'); assert.equal(a.run('ordStore().list[2].status'), 'Delivered'); assert.doesNotMatch(say(a, 'kya due hai'), /Metro/); });
test('an order number in a status sentence is not taken as a quantity, and status can be undone', () => { const a = mk(); assert.match(say(a, 'order number 101 ready hai'), /status New se Ready/); say(a, 'haan'); assert.equal(a.run('ordStore().list[0].qty'), 120); say(a, 'wapas karo'); say(a, 'haan'); assert.equal(a.run('ordStore().list[0].status'), 'New'); });
test('a question about ready orders changes nothing', () => { const a = mk(); assert.equal(a.run('ordStatusOf("kaun se order ready hain")'), null); });
test('by default only the button ends a sentence; silence does only if chosen', () => { const a = mk(), over = (...x) => a.call('ordTurnOver', ...x); assert.equal(over(true, 30000, 40000), false); assert.equal(over(true, 0, 120000), true); assert.equal(over(false, 30000, 30000), true); a.run("db.settings.ordEnd='quiet'"); assert.equal(over(true, 1900, 5000), false); assert.equal(over(true, 2000, 5000), true); });

// ---- advance money, summaries and English changes ----
const adv = (a, i=0) => a.run(`ordStore().list[${i}].advance`);
test('money received is added to the advance, only after yes', () => { const a = mk(); assert.match(say(a, 'मेट्रो ने 5000 एडवांस दिया'), /advance ₹0 se ₹5000/); assert.equal(adv(a, 2), 0); say(a, 'haan'); assert.equal(adv(a, 2), 5000); say(a, 'Metro se 2000 advance mila'); say(a, 'haan'); assert.equal(adv(a, 2), 7000); assert.equal(a.run('ordStore().list[2].status'), 'New'); });
test('"total advance" replaces it, and undo brings the old amount back', () => { const a = mk(); say(a, 'Metro ne 5000 advance de diya'); say(a, 'haan'); assert.match(say(a, 'Metro ka total advance 4000 kar do'), /₹5000 se ₹4000/); say(a, 'haan'); say(a, 'wapas karo'); say(a, 'haan'); assert.equal(adv(a, 2), 5000); });
test('unclear money is asked about, never guessed', () => { const a = mk(); assert.match(say(a, 'Metro advance 5000'), /Ek hi rakam/); assert.match(say(a, 'Metro ne 5000 ya 6000 advance diya'), /Ek hi rakam/); assert.equal(adv(a, 2), 0); });
test('correcting a waiting payment changes the amount, not the quantity', () => { const a = mk(); say(a, 'Metro ne 5000 advance diya'); assert.match(say(a, 'nahi 3000'), /₹0 se ₹3000/); say(a, 'haan'); assert.equal(adv(a, 2), 3000); assert.equal(a.run('ordStore().list[2].qty'), 300); });
test('an advance question answers without changing anything', () => { const a = mk(); assert.match(say(a, 'Metro ka advance kitna hai'), /advance ₹0/); assert.match(say(a, 'kitna advance hai'), /koi advance darj nahi/i); });
test('"how much work is left" counts open orders and pieces', () => { const a = mk(); say(a, 'Metro ka order bhej diya'); say(a, 'haan'); assert.match(say(a, 'कितना काम बाकी है'), /2 order baaki hain, kul 200 piece/); });
test('"what is late" lists only overdue orders that are not delivered', () => { const a = mk(); assert.match(say(a, 'kaun se order late hain'), /Koi order late nahi/); a.run("(()=>{const d=ordTrk(),p=d.props.find(x=>x.name==='Due date').id; d.rows[0].vals[p]=ordAdd(ordToday(),-2);})()"); assert.match(say(a, 'कौन से ऑर्डर लेट हैं'), /1 order late hain: Gyan Deep School Navy uniform/); });
test('English changes are understood: "from 120 to 150" and "change it to 150"', () => { for (const t of ['change navy uniform from 120 to 150', 'change navy uniform quantity to 150']){ const a = mk(); a.run("db.settings.ordLang='en'"); assert.match(say(a, t), /quantity 120 to 150\. Save it\?/); say(a, 'yes'); assert.equal(a.run('ordStore().list[0].qty'), 150); } });

// ---- help, today's report, WhatsApp draft and reminders ----
const tasks = a => a.run('db.tasks.length');
test('"what can I say" lists commands and keeps a waiting change', () => { const a = mk(); say(a, 'navy uniform ki quantity 150 kar do'); assert.match(say(a, 'मैं क्या क्या बोल सकता हूँ'), /Aap bol sakte hain/); say(a, 'haan'); assert.equal(a.run('ordStore().list[0].qty'), 150); });
test('"aaj ka hisaab" reports today, late, ready and advance', () => { const a = mk(); say(a, 'Metro ne 5000 advance diya'); say(a, 'haan'); say(a, 'Metro ka order ready hai'); say(a, 'haan'); const r = say(a, 'आज का हिसाब सुनाओ'); assert.match(r, /Aaj bhejna hai: koi nahi\. Late: koi nahi\./); assert.match(r, /ready: Metro Retail White shirt 300/); assert.match(r, /₹5000/); });
test('a WhatsApp draft carries the order facts, changes nothing and sends nothing', () => { const a = mk(), before = a.run('JSON.stringify(ordStore().list)'); assert.match(say(a, 'मेट्रो के लिए WhatsApp message बनाओ'), /Kuch bheja nahi gaya/); const text = a.run('ORD.note.text'); assert.match(text, /Namaste Metro Retail ji/); assert.match(text, /300 white shirt.*ORD-103/); assert.doesNotMatch(text, /advance/); assert.equal(a.run('JSON.stringify(ordStore().list)'), before); assert.match(a.run('ordWaLink(ORD.note.text)'), /^https:\/\/wa\.me\/\?text=Namaste%20Metro/); assert.match(a.run('ordVoiceCard()'), /WhatsApp message draft/); });
test('with two matching orders the app asks instead of picking one', () => { const a = mk(); assert.match(say(a, 'Gyan Deep ke liye message banao'), /2 order hain/); assert.equal(a.run('ORD.note'), null); });
test('a reminder is saved only after yes, at 10 in the morning', () => { const a = mk(), before = tasks(a); assert.match(say(a, 'Metro ke order ka kal reminder lagao'), /subah 10 baje\. Laga doon/); assert.equal(tasks(a), before); assert.match(say(a, 'haan'), /reminder lag gaya/); assert.equal(tasks(a), before+1); assert.equal(a.run('new Date(db.tasks[0].due).getHours()'), 10); assert.match(a.run('db.tasks[0].t'), /ORD-103/); });
test('a reminder without a date asks for it, and no cancels', () => { const a = mk(), before = tasks(a); assert.match(say(a, 'मेट्रो का रिमाइंडर लगाओ'), /Kis tarikh/); assert.match(say(a, 'haan'), /Tarikh boliye/); assert.match(say(a, 'kal'), /Laga doon/); assert.match(say(a, 'nahi'), /Koi reminder nahi laga/); assert.equal(tasks(a), before); });

// ---- what the speech model really wrote for the Hindi demo sentences ----
test('misspelt Hindi from the speech model is still understood', () => { const a = mk(); assert.match(say(a, 'नेभी यूनिवार्म की कुईन्तिटी एक सो पचास कर दो'), /quantity 120 se 150/); say(a, 'nahi'); assert.match(say(a, 'मेट्रो ने पाच ज़ार एड़वान्स दिया'), /advance ₹0 se ₹5000/); say(a, 'nahi'); assert.match(say(a, 'मेक्रो के लिए वाट्सेप मेसश बना हो'), /Metro Retail ka message/); });
test('"advance" glued to the next word is money, never a quantity', () => { const a = mk(); assert.match(say(a, 'metro ne 5000 advancedia'), /advance|Ek hi rakam/); assert.ok(!a.run('ORD.pending && ORD.pending.ch.some(c=>c.field==="qty")')); });
test('a lone "आ" from noise does not confirm a change', () => { const a = mk(); say(a, 'navy uniform ki quantity 150 kar do'); say(a, 'आ'); assert.equal(a.run('ordStore().list[0].qty'), 120); });
test('the Hindi "कर दो" is a request, never the number 2', () => { const a = mk(); say(a, 'नेवी यूनिफॉर्म की quantity 150 कर दो'); assert.match(say(a, 'आ, सेव कर दो.'), /Save ho gaya.*150/); assert.equal(a.run('ordStore().list[0].qty'), 150); assert.equal(a.run('ordNums(ordTok("दो सौ कर दो")).map(x=>x.v).join()'), '200'); });

// ---- payment terms per buyer and the reminder after delivery ----
const yes = (a, t) => { say(a, t); return say(a, 'haan'); };
const pays = a => a.run("JSON.stringify(db.tasks.filter(t=>t.from==='Payment' && !t.done).map(t=>({t:t.t, day:new Date(t.due).toLocaleDateString('en-CA')})))");
const inDays = (a, n) => a.run(`ordAdd(ordToday(),${n})`);
const metro = (a, term) => { yes(a, 'Metro ke order ka amount 60000 hai'); yes(a, `Metro ka payment term ${term}`); };
for (const [said, days] of [['cash', 0], ['7 din', 7], ['15 din', 15], ['30 din', 30], ['60 din', 60]])
  test(`delivery with "${said}" terms sets the payment reminder ${days} days after`, () => { const a = mk(); metro(a, said); assert.equal(JSON.parse(pays(a)).length, 0); const r = yes(a, 'Metro ka order bhej diya'); assert.match(r, /Baaki ₹60000\. Payment reminder .* ko laga diya/); const p = JSON.parse(pays(a)); assert.equal(p.length, 1); assert.equal(p[0].day, inDays(a, days)); assert.match(a.run('ORD.note.text'), /₹60000 payment baaki/); });
test('the amount and the term are read back and saved only after yes', () => { const a = mk(); assert.match(say(a, 'मेट्रो के ऑर्डर का अमाउंट 60000 है'), /order total darj nahi se ₹60000/); assert.equal(a.run('ordStore().list[2].total'), 0); say(a, 'haan'); assert.match(say(a, 'Metro ka payment term 30 din'), /payment terms darj nahi se 30 days/); assert.equal(a.run('ordStore().list[2].qty'), 300); });
test('an unsupported term is asked about, never rounded', () => { const a = mk(); assert.match(say(a, 'Metro ka payment term 20 din'), /cash, 7, 15, 30, 45 ya 60/); assert.equal(a.run('ORD.pending'), null); });
test('correcting a waiting term or amount never changes the quantity', () => { const a = mk(); say(a, 'Metro ka payment term 30 din'); assert.match(say(a, 'nahi 15 din'), /15 days/); say(a, 'cancel'); say(a, 'Metro ke order ka amount 60000'); assert.match(say(a, 'nahi 65000'), /₹65000/); say(a, 'haan'); assert.equal(a.run('ordStore().list[2].qty'), 300); assert.equal(a.run('ordStore().list[2].total'), 65000); });
test('delivery without an amount or a term asks for it instead of guessing', () => { const a = mk(); assert.match(yes(a, 'Metro ka order bhej diya'), /amount batayiye/); assert.match(yes(a, 'Metro ke order ka amount 60000'), /Payment term boliye/); assert.equal(JSON.parse(pays(a)).length, 0); assert.match(yes(a, 'Metro ka payment term 30 din'), /Payment reminder/); assert.equal(JSON.parse(pays(a)).length, 1); });
test('the term belongs to the buyer, and each buyer keeps their own', () => { const a = mk(); yes(a, 'ORD-101 payment term 15 din'); assert.equal(a.run('ordStore().list[1].terms'), 15); assert.equal(a.run('ordStore().list[2].terms'), ''); });
test('advance lowers the balance; part payment updates the one reminder; full payment closes it', () => { const a = mk(); metro(a, '30 din'); yes(a, 'Metro ne 10000 advance diya'); assert.match(yes(a, 'Metro ka order bhej diya'), /Baaki ₹50000/); assert.match(yes(a, 'Metro se 20000 payment mila'), /Baaki ₹30000/); let p = JSON.parse(pays(a)); assert.equal(p.length, 1); assert.match(p[0].t, /₹30000/); assert.match(yes(a, 'मेट्रो का पेमेंट आ गया'), /reminder band/); assert.equal(JSON.parse(pays(a)).length, 0); });
test('undoing the delivery removes its payment reminder', () => { const a = mk(); metro(a, '7 din'); yes(a, 'Metro ka order bhej diya'); yes(a, 'wapas karo'); assert.equal(JSON.parse(pays(a)).length, 0); assert.equal(a.run('ordStore().list[2].deliveredOn'), ''); });
test('"whose payment is pending" lists delivered balances with dates; a message asks for the money but sends nothing', () => { const a = mk(); assert.match(say(a, 'kiska payment baaki hai'), /koi payment baaki nahi/); metro(a, '15 din'); yes(a, 'Metro ka order bhej diya'); assert.match(say(a, 'किसका पेमेंट बाकी है'), /Metro Retail \(ORD-103\) ₹60000.*Kul ₹60000/); assert.match(say(a, 'Metro ke liye payment message banao'), /Kuch bheja nahi gaya/); assert.match(a.run('ORD.note.text'), /Payment ki tarikh/); });

// ---- vendors: what the owner has to pay ----
const vt = a => JSON.parse(a.run("JSON.stringify(db.tasks.filter(t=>t.from==='Vendor' && !t.done).map(t=>({t:t.t, day:new Date(t.due).toLocaleDateString('en-CA')})))"));
const bills = a => JSON.parse(a.run('JSON.stringify(venList())'));
for (const [said, days] of [['cash', 0], ['7 din', 7], ['15 din', 15], ['30 din', 30], ['60 din', 60]])
  test(`a vendor bill on "${said}" is saved after yes with a reminder ${days} days later`, () => { const a = mk(); assert.match(say(a, `vendor Gupta Traders ka 25000 ka bill ${said}`), /Naya vendor bill: Gupta Traders, ₹25000/); assert.equal(bills(a).length, 0); assert.match(say(a, 'haan'), /BILL-201.*reminder/); const r = vt(a); assert.equal(r.length, 1); assert.equal(r[0].day, a.run(`ordAdd(ordToday(),${days})`)); });
test('a bill in Hindi asks for what is missing and never guesses', () => { const a = mk(); assert.match(say(a, 'वेंडर का नया बिल'), /Vendor ka naam/); assert.match(say(a, 'Sharma Fabrics'), /rakam/); assert.match(say(a, '12000'), /cash, 7, 15, 30, 45 ya 60/); assert.match(say(a, '20 din'), /cash, 7, 15, 30, 45 ya 60/); assert.match(say(a, '30 दिन'), /Sharma Fabrics, ₹12000, 30 days/); say(a, 'nahi'); assert.equal(bills(a).length, 0); });
test('each vendor keeps its own term for the next bill', () => { const a = mk(); yes(a, 'vendor Gupta Traders ka 25000 ka bill 15 din'); assert.match(say(a, 'Gupta Traders ka 8000 ka naya bill'), /₹8000, 15 days.*Save kar doon/); });
test('part payment keeps one reminder; full payment closes it; overpaying is refused', () => { const a = mk(); yes(a, 'vendor Gupta Traders ka 25000 ka bill 30 din'); assert.match(say(a, 'Gupta Traders ko 10000 payment diya'), /₹10000\. Baaki ₹15000/); assert.equal(bills(a)[0].paid, 0); say(a, 'haan'); assert.equal(bills(a)[0].paid, 10000); assert.equal(vt(a).length, 1); assert.match(vt(a)[0].t, /₹15000/); assert.match(say(a, 'Gupta Traders ko 99999 payment diya'), /zyada hai/); assert.match(say(a, 'Gupta Traders ka payment kar diya'), /₹15000\. Baaki ₹0/); assert.match(say(a, 'haan'), /reminder band/); assert.equal(vt(a).length, 0); });
test('with two unpaid bills the app asks which one', () => { const a = mk(); yes(a, 'vendor Gupta Traders ka 25000 ka bill 30 din'); yes(a, 'Gupta Traders ka 8000 ka naya bill'); assert.match(say(a, 'Gupta Traders ko 5000 payment diya'), /2 bill baaki hain/); assert.match(say(a, 'Gupta Traders ko bill 202 ka 5000 payment diya'), /BILL-202: ₹5000/); });
test('"which vendor to pay" lists balances, and the order book is untouched', () => { const a = mk(), before = a.run('JSON.stringify(ordStore().list)'); assert.match(say(a, 'kis vendor ko payment dena hai'), /Kisi vendor ka payment baaki nahi/); yes(a, 'vendor Gupta Traders ka 25000 ka bill cash'); assert.match(say(a, 'किस वेंडर को पेमेंट देना है'), /Gupta Traders \(BILL-201\) ₹25000.*Kul ₹25000/); assert.match(say(a, 'aaj ka hisaab'), /Aaj tak vendor ko dena hai: Gupta Traders ₹25000/); assert.equal(a.run('JSON.stringify(ordStore().list)'), before); assert.match(a.run('ordVoiceCard()'), /Vendor payments to make/); });

// ---- found in a demo run, 7 Dec ----
test('"total 70000" sets the order value, not the quantity', () => { const a = mk(); const r = say(a, 'Gyan Deep wale navy order ka total 70000 hai'); assert.doesNotMatch(r, /quantity/); assert.match(r, /70000/); say(a, 'haan'); assert.equal(a.run("ordStore().list[0].total"), 70000); assert.equal(a.run("ordStore().list[0].qty"), 120); });
test('"total quantity 200 kar do" is still a quantity change', () => { const a = mk(); assert.match(say(a, 'Gyan Deep wale navy order mein total quantity 200 kar do'), /quantity 120 se 200/); });
test('a 45 day vendor term is accepted', () => { const a = mk(); assert.match(say(a, 'vendor Gupta Traders ka 25000 ka bill 45 din'), /45/); assert.match(say(a, 'haan'), /Save|Saved/); });


// ---- found 7 Dec: the app asked for the term and did not understand the answer ----
const delivered = a => { for (const t of ['Gyan Deep wale navy order ka total 70000 hai', 'haan', 'Gyan Deep wale navy order deliver ho gaya', 'haan']) say(a, t); };
for (const said of ['30 din', 'tees din', '30 दिन']) test(`"${said}" answers the payment term question`, () => { const a = mk(); delivered(a); assert.match(say(a, said), /Save kar doon/); assert.match(say(a, 'haan'), /Payment reminder .* laga diya/); });
test('an unsupported term is asked again, and another command is not taken as a term', () => { const a = mk(); delivered(a); assert.match(say(a, '20 din'), /cash, 7, 15, 30/); assert.match(say(a, '15 din'), /Save kar doon/); say(a, 'nahi'); delivered(a); assert.match(say(a, 'Metro order mein 300 ki jagah 340 kar do'), /340/); });

// ---- Any item, not only garments (added 10 Dec) ----
test('"50 kg atta" is a new order with the unit kept, and no colour is asked for', () => {
  const a = mk(); assert.match(say(a, 'Gupta ji ko 50 kg atta kal bhejna hai'), /Naya order: Gupta, atta \(kg\), quantity 50/);
  assert.match(say(a, 'haan'), /Order jud gaya/); assert.equal(a.run('ordStore().list[3].item'), 'Atta (kg)'); assert.equal(a.run('ordStore().list[3].colour'), '');
});
test('"20 box biscuits" works after the words "naya order"', () => { const a = mk(); assert.match(say(a, 'naya order gupta ji ka 20 box biscuits kal bhejna hai'), /biscuits \(box\), quantity 20/); });
test('two items in one sentence: asks for one at a time, guesses nothing', () => { const a = mk(); assert.match(say(a, 'Gupta ji ko 50 kg atta aur 10 litre tel bhejna hai'), /ek hi saamaan/); assert.equal(a.run('ordStore().list.length'), 3); });
test('a free item can be named when it is asked for', () => { const a = mk(); say(a, 'naya order sharma ji ka 40 kal bhejna hai'); assert.match(say(a, 'atta'), /Sharma, atta, quantity 40/); });
test('garment orders still ask for the colour', () => { const a = mk(); assert.match(say(a, 'naya order gupta ji ka 200 shirt kal bhejna hai'), /Kaunsa colour/); });
test('a new buyer with a garment is a new order even without the words "naya order"', () => { assert.match(say(mk(), 'Gupta ji ko 200 white shirt kal bhejna hai'), /Naya order: Gupta, white shirt, quantity 200/); });
test('a free-item order can be changed by its buyer and item', () => { const a = mk(); say(a, 'Gupta ji ko 50 kg atta kal bhejna hai'); say(a, 'haan'); assert.match(say(a, 'Gupta ka atta order 70 kar do'), /quantity 50 se 70/); });
test('a question about tomorrow is still a question, not a new order', () => { assert.match(say(mk(), 'Kal kya bhejna hai?'), /Kal \(/); });

// ---- Demo: one click puts back the made-up orders, vendor and GSTIN ----
const mkd = () => { const a = load(['notes', 'talk', 'workspace', 'orders', 'gst', 'books']); a.run('ordSeed()'); return a; };
test('Reset demo: amounts, terms, own GSTIN, Udyam vendor, GST on, and the receivable can be asked', () => {
  const a = mkd(); a.run("db.settings.mods={notes:true,workspace:true,orders:true,gst:true,books:true,talk:true}"); say(a, 'naya order gupta ji ka 20 box biscuits kal bhejna hai'); say(a, 'haan');
  a.run('ordDemoLoad()');
  assert.equal(a.run('ordStore().list.length'), 3); assert.equal(a.run('ordStore().list.map(o => o.total).join()'), '70000,48000,90000');
  assert.equal(a.run('gstOn()'), true); assert.equal(a.run("gstinValid(gstStore().myGstin) && gstinValid(gstStore().vendors['ramesh fabrics'].gstin) && gstStore().vendors['ramesh fabrics'].udyam"), true);
  assert.equal(a.run("has('talk')"), false);
  assert.match(say(a, 'Kiska payment baaki hai?'), /Metro Retail .*₹90000/);
});
test('Reset demo: the vendor bill sentence works without the word "vendor" and shows CGST + SGST and the 45 day warning', () => {
  const a = mkd(); a.run('ordDemoLoad()'); const r = say(a, 'Ramesh Fabrics ka 21000 ka bill, 5 percent GST, 60 din');
  assert.match(r, /CGST ₹500 \+ SGST ₹500/); assert.match(r, /45 din/); assert.doesNotMatch(r, /IGST/);
});
test('Reset demo: the invoice for the navy order has CGST + SGST', () => { const a = mkd(); a.run('ordDemoLoad()'); assert.match(say(a, 'Gyan Deep navy order ka invoice banao, plus 5 percent GST'), /CGST ₹1750 \+ SGST ₹1750/); });
test('Reset demo keeps a copy of what was there', () => { const a = mkd(); a.run('ordDemoLoad()'); assert.ok(a.run("localStorage.getItem('talkbuddy.v1.before-demo')")); });

// ---- UPI pay link in the payment reminder, docket kept (added 10 Dec) ----
const mkp = () => { const a = mkd(); a.run('ordDemoLoad()'); return a; };
test('payment reminder has no UPI link until you save your UPI id', () => { const a = mkp(); say(a, 'Metro ka payment ka WhatsApp message banao'); assert.match(a.run('ORD.note.text'), /payment baaki hai/); assert.doesNotMatch(a.run('ORD.note.text'), /upi:/); });
test('with a UPI id saved the reminder carries a pay link with the amount', () => {
  const a = mkp(); a.run("gstStore().upi = 'sharma@okbank'"); const t = a.run('ordPayText(ordById("ORD-103"))');
  assert.match(t, /upi:\/\/pay\?pa=sharma@okbank&pn=.*&am=90000&cu=INR/);
});
test('a badly written UPI id gives no link', () => { const a = mkp(); a.run("gstStore().upi = 'not an id'"); assert.doesNotMatch(a.run('ordPayText(ordById("ORD-103"))'), /upi:/); });
test('a docket is remembered by order, with its name and type', () => { const a = mkp(); a.run("gstDocketKeep('row1', {name:'lr.pdf', type:'application/pdf'})"); assert.equal(a.run("gstStore().dockets.row1.name"), 'lr.pdf'); assert.equal(a.run("gstStore().dockets.row1.mid"), 'docket-row1'); });

test('invoice unit follows the item: kg stays kg, a colour order stays Pcs', () => {
  const a = mkd(); assert.equal(JSON.stringify(a.call('gstUnitSplit', 'Atta (kg)')), JSON.stringify({name:'Atta', unit:'Kg'}));
  assert.equal(JSON.stringify(a.call('gstUnitSplit', 'Biscuits (box)')), JSON.stringify({name:'Biscuits', unit:'Box'}));
  assert.equal(JSON.stringify(a.call('gstUnitSplit', 'Navy Shirt')), JSON.stringify({name:'Navy Shirt', unit:'Pcs'}));
});
