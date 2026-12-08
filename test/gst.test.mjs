import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './harness.mjs';

const mk = () => { const a = load(['notes', 'talk', 'workspace', 'orders', 'gst']); a.run('ordSeed()'); return a; };
const say = (a, t) => a.call('ordHandle', t);
const gstin = (a, first14) => first14 + a.call('gstinCheckChar', first14);
const setUp = (a, { vendorState = '07', type = 'regular', udyam = false } = {}) => {
  a.run(`gstStore().myGstin = '${gstin(a, '07AAAAA0000A1Z')}'`);
  a.call('gstSaveVendor', 'Gupta Traders', gstin(a, vendorState + 'BBBBB1111B1Z'), type, udyam);
};
const bill = a => a.run('JSON.stringify(venList()[0])');

test('GSTIN check character: a published sample passes, one wrong character fails', () => { const a = mk(); assert.equal(a.call('gstinValid', '27AAPFU0939F1ZV'), true); assert.equal(a.call('gstinValid', '27AAPFU0939F1ZA'), false); assert.equal(a.call('gstinValid', 'ABC'), false); });
test('GST included in the amount is split into CGST and SGST in the same state', () => { const a = mk(); setUp(a); assert.match(say(a, 'vendor Gupta Traders ka 21000 ka bill 5 percent GST 30 din'), /Kul ₹21000: maal ₹20000, CGST ₹500 \+ SGST ₹500 \(5%\)/); say(a, 'haan'); const b = JSON.parse(bill(a)); assert.equal(b.amount, 21000); assert.equal(b.tax, 1000); });
test('"plus GST" adds the tax, and another state gives IGST', () => { const a = mk(); setUp(a, { vendorState: '27' }); assert.match(say(a, 'vendor Gupta Traders ka 20000 ka bill plus 18% GST 15 din'), /Kul ₹23600: maal ₹20000, IGST ₹3600/); });
test('without a rate nothing about GST is assumed', () => { const a = mk(); setUp(a); assert.doesNotMatch(say(a, 'vendor Gupta Traders ka 25000 ka bill 30 din'), /GST/); say(a, 'haan'); assert.equal(JSON.parse(bill(a)).tax, 0); });
test('a Udyam vendor on 60 days is warned and the pay-by day stops at 45', () => { const a = mk(); setUp(a, { udyam: true }); assert.match(say(a, 'vendor Gupta Traders ka 10000 ka bill 60 din'), /Udyam vendor hai: 45 din/); say(a, 'haan'); assert.equal(JSON.parse(bill(a)).payBy, a.run('ordAdd(ordToday(), 45)')); });
test('credit waits for GSTR-2B and is marked only after yes', () => { const a = mk(); setUp(a); say(a, 'vendor Gupta Traders ka 21000 ka bill 5 percent GST 30 din'); say(a, 'haan'); assert.match(say(a, 'GST credit kitna hai'), /intezaar ₹1000/); assert.match(say(a, 'Gupta Traders ka bill 2B mein aa gaya'), /likh doon/); assert.match(say(a, 'GST credit kitna hai'), /Save ke liye haan/); say(a, 'haan'); assert.match(say(a, 'GST credit kitna hai'), /GSTR-2B mein aa gaya ₹1000/); });
test('a composition vendor cannot charge GST: none is recorded', () => { const a = mk(); setUp(a, { type: 'composition' }); assert.match(say(a, 'vendor Gupta Traders ka 21000 ka bill 5 percent GST 30 din'), /GST nahi likha jayega/); say(a, 'haan'); const b = JSON.parse(bill(a)); assert.equal(b.tax, 0); assert.equal(b.amount, 21000); });
test('switched off, GST words change nothing', () => { const a = mk(); a.run("db.settings.mods = {notes:true, talk:true, workspace:true, orders:true}"); assert.doesNotMatch(say(a, 'vendor Gupta Traders ka 25000 ka bill 30 din'), /maal/); });

// ---- small suppliers with no GST ----
for (const said of ['bina GST', 'GST nahi', 'without GST']) test(`a bill said "${said}" is saved with no GSTIN and no tax`, () => { const a = mk(); assert.match(say(a, `vendor Ramu Tailor ka 3000 ka bill ${said} 15 din`), /Bina GST ka bill/); assert.match(say(a, 'haan'), /Save ho gaya/); const b = JSON.parse(bill(a)); assert.equal(b.amount, 3000); assert.equal(b.tax, 0); assert.equal(a.run("gstInfo('Ramu Tailor').type"), 'unregistered'); });
test('"bina GST" said as a correction does not cancel the bill', () => { const a = mk(); say(a, 'vendor Ramu Tailor ka 3000 ka bill 5 percent GST 15 din'); assert.match(say(a, 'GST nahi hai'), /Bina GST ka bill/); say(a, 'haan'); assert.equal(JSON.parse(bill(a)).tax, 0); });
test('an owner without GST registration sees GST as cost, not credit', () => { const a = mk(); setUp(a); a.run("gstStore().myType = 'unregistered'"); say(a, 'vendor Gupta Traders ka 21000 ka bill 5 percent GST 30 din'); say(a, 'haan'); assert.match(say(a, 'GST credit kitna hai'), /aapki lagat hai ₹1000/); });

// ---- sales invoices ----
const priced = a => { say(a, 'Gyan Deep wale navy order ka total 70000 hai'); say(a, 'haan'); };
const ASK = 'Gyan Deep wale navy order ka invoice banao 5 percent GST';
const inv = a => JSON.parse(a.run('JSON.stringify(Object.values(gstInvoices()))'));
test('a buyer without GSTIN gets a tax invoice with CGST and SGST', () => { const a = mk(); setUp(a); priced(a); assert.match(say(a, ASK), /Tax invoice.*CGST ₹1667 \+ SGST ₹1667.*GSTIN nahi hai/); assert.match(say(a, 'haan'), /INV\/\d\d-\d\d\/001/); assert.equal(inv(a)[0].total, 70000); });
test('a buyer with GSTIN in another state gets IGST on the invoice', () => { const a = mk(); setUp(a); priced(a); a.call('gstSaveBuyer', 'Gyan Deep School', gstin(a, '27CCCCC2222C1Z')); assert.match(say(a, ASK), /IGST ₹3333.*buyer credit le sakta hai/); say(a, 'haan'); assert.match(a.run('gstInvoiceFile(Object.values(gstInvoices())[0])'), /GSTIN: 27CCCCC2222C1Z/); });
test('"plus GST" raises what the buyer owes', () => { const a = mk(); setUp(a); priced(a); say(a, 'Gyan Deep wale navy order ka invoice banao plus 5 percent GST'); say(a, 'haan'); assert.equal(a.run('ordStore().list[0].total'), 73500); });
test('with no rate said the app asks and never assumes one', () => { const a = mk(); setUp(a); priced(a); assert.match(say(a, 'Gyan Deep wale navy order ka invoice banao'), /GST rate boliye/); assert.match(say(a, '5 percent GST'), /Bana doon/); });
for (const type of ['unregistered', 'composition']) test(`a ${type} seller can still sell: bill of supply, no GST`, () => { const a = mk(); a.run(`gstStore().myType = '${type}'`); priced(a); assert.match(say(a, ASK), /Bill of supply/); say(a, 'haan'); assert.equal(inv(a)[0].tax, 0); assert.equal(inv(a)[0].total, 70000); });
test('one invoice per order, and no is no', () => { const a = mk(); setUp(a); priced(a); say(a, ASK); say(a, 'nahi'); assert.equal(inv(a).length, 0); say(a, ASK); say(a, 'haan'); assert.match(say(a, ASK), /pehle se bana hai/); });

// ---- current rates, GST 2.0 ----
for (const rate of [12, 28, 29]) test(`${rate}% is refused on a sales invoice`, () => { const a = mk(); setUp(a); priced(a); assert.match(say(a, `Gyan Deep wale navy order ka invoice banao ${rate} percent GST`), /abhi ka GST rate nahi hai/); say(a, 'haan'); assert.equal(inv(a).length, 0); });
test('clothes under Rs 2500 a piece at 18% get a rate warning, at 5% none', () => { const a = mk(); setUp(a); priced(a); assert.match(say(a, 'Gyan Deep wale navy order ka invoice banao 18 percent GST'), /aam taur par 5%/); say(a, 'nahi'); assert.doesNotMatch(say(a, ASK), /Rate check/); });
test('a vendor bill at an old rate is flagged', () => { const a = mk(); setUp(a); assert.match(say(a, 'vendor Gupta Traders ka 11200 ka bill 12 percent GST 30 din'), /12% abhi ka GST rate nahi hai/); });
test('GST starts unticked on the welcome screen', () => { const a = mk(); a.run('welcomeHtml()'); assert.equal(a.run('WELCOME.gst'), false); assert.equal(a.run('WELCOME.orders'), true); });

// ---- IGST said by voice ----
test('IGST for a buyer without GSTIN in another state', () => { const a = mk(); setUp(a); priced(a); assert.match(say(a, 'Gyan Deep wale navy order ka invoice banao 5 percent IGST'), /IGST ₹3333.*doosre state/); say(a, 'haan'); assert.equal(inv(a)[0].cgst, 0); assert.equal(inv(a)[0].igst, 3333); });
test('"IGST" said at the read-back changes the split', () => { const a = mk(); setUp(a); priced(a); say(a, ASK); assert.match(say(a, 'IGST lagao'), /IGST ₹3333/); say(a, 'haan'); assert.equal(inv(a)[0].igst, 3333); });
test('a buyer GSTIN from the same state overrides "IGST"', () => { const a = mk(); setUp(a); priced(a); a.call('gstSaveBuyer', 'Gyan Deep School', gstin(a, '07CCCCC2222C1Z')); assert.match(say(a, 'Gyan Deep wale navy order ka invoice banao 5 percent IGST'), /CGST ₹1667.*IGST nahi lagega/); });
test('a vendor bill said with IGST and no saved GSTIN is IGST', () => { const a = mk(); a.run(`gstStore().myGstin = '${gstin(a, '07AAAAA0000A1Z')}'`); assert.match(say(a, 'vendor Surat Mills ka 10500 ka bill 5 percent IGST 30 din'), /IGST ₹500/); say(a, 'haan'); assert.equal(a.run("gstSplit('Surat Mills', 500)"), 'IGST ₹500'); });

// ---- the four things the video called planned ----
const off = a => a.run("db.settings.mods = {notes:true, talk:true, workspace:true, orders:true, books:true}");
test('billing works with GST switched off: a plain bill with no tax or GSTIN', () => { const a = load(['notes', 'talk', 'workspace', 'orders', 'gst', 'books']); a.run('ordSeed()'); off(a); priced(a); assert.match(say(a, 'Gyan Deep wale navy order ka bill banao'), /Bill, Gyan Deep School.*70000.*GST band hai/); say(a, 'haan'); const f = a.run('gstInvoiceFile(Object.values(gstInvoices())[0])'); assert.match(f, /^BILL  INV/); assert.doesNotMatch(f, /GSTIN|CGST/); assert.match(a.run('booksCsv()'), /Sales register/); assert.equal(a.run("booksBalances().Sales"), -70000); });
test('a vendor is registered with a mobile number, and a wrong number is refused', () => { const a = mk(); assert.match(a.run("venRegister('Gupta Traders', '12345')"), /10 digit/); assert.match(a.run("venRegister('Gupta Traders', '90000 00000')"), /Saved/); setUp(a); assert.equal(a.run("gstInfo('Gupta Traders').phone"), '9000000000'); assert.match(a.run('gstCard()'), /9000000000/); });
test('the CA file carries sales and purchase registers with GSTIN and tax split', () => { const a = load(['notes', 'talk', 'workspace', 'orders', 'gst', 'books']); a.run('ordSeed()'); setUp(a); priced(a); say(a, ASK); say(a, 'haan'); say(a, 'vendor Gupta Traders ka 21000 ka bill 5 percent GST 30 din'); say(a, 'haan'); const csv = a.run('booksCsv()'); assert.match(csv, /"INV\/26-27\/001".*"66666","5","1667","1667","0","70000"/); assert.match(csv, /"BILL-201".*"20000","1000","21000"/); });

test('the invoice carries both addresses and prints safely', () => { const a = mk(); setUp(a); priced(a); a.run("gstStore().myAddr = 'Karol Bagh, Delhi'"); a.call('gstSaveBuyer', 'Gyan Deep School', '', 'Sector 9 <b>'); say(a, ASK); say(a, 'haan'); const [i] = inv(a); const text = a.run(`gstInvoiceFile(gstInvoices()['${i.rowId}'])`); assert.match(text, /Address: Karol Bagh, Delhi/); assert.match(text, /Address: Sector 9/); const html = a.run(`gstPrintHtml(gstInvoices()['${i.rowId}'])`); assert.match(html, /<h1>Tax Invoice<\/h1>/); assert.match(html, /Output CGST @ 2.5%/); assert.match(html, /INR Seventy Thousand Only/); assert.match(html, /Delhi, Code : 07/); assert.doesNotMatch(html, /Sector 9 <b>/); });
test('amounts are spoken the Indian way', () => { const a = mk(); assert.equal(a.call('gstWords', 12345678), 'INR One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Only'); assert.equal(a.call('gstWords', 3334), 'INR Three Thousand Three Hundred Thirty Four Only'); });
test('without GST the print is a plain invoice with no HSN or tax table', () => { const a = mk(); a.run("db.settings.mods = {notes:true, talk:true, workspace:true, orders:true, gst:false}"); priced(a); say(a, 'Gyan Deep wale navy order ka bill banao'); say(a, 'haan'); const [i] = inv(a); const html = a.run(`gstPrintHtml(gstInvoices()['${i.rowId}'])`); assert.match(html, /<h1>Invoice<\/h1>/); assert.doesNotMatch(html, /HSN|CGST|GSTIN|Tax Amount/); });
test('the dispatch list groups open orders and drops delivered ones', () => { const a = mk(); a.run("const L = ordStore().list.slice(), put = (o, field, nw) => ordApply(o, [{field, old:o[field], nw}]); put(L[0], 'due', ordAdd(ordToday(), -1)); put(L[1], 'due', ordAdd(ordToday(), 1)); put(L[2], 'status', 'Delivered')"); const g = JSON.parse(a.run('JSON.stringify(ordDispatchGroups().map(x => [x[0], x[1].length]))')); assert.deepEqual(g, [['Late', 1], ['Tomorrow', 1]]); });
