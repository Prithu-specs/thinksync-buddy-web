import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './harness.mjs';

const mk = () => { const a = load(['notes', 'talk', 'workspace', 'orders', 'gst', 'books']); a.run('ordSeed()'); return a; };
const say = (a, t) => a.call('ordHandle', t);
const exp = a => JSON.parse(a.run('JSON.stringify(booksStore().exp)'));
const bal = a => JSON.parse(a.run('JSON.stringify(booksBalances())'));

for (const [said, name] of [['CA ki fees 5000 bank se', 'CA fees'], ['vakil ko 5000 bank se diye', 'Legal fees'], ['travel kharcha 5000 bank se', 'Travel expenses'], ['वकील को 5000 बैंक से दिए', 'Legal fees']])
  test(`"${said}" is read back and saved only after yes`, () => { const a = mk(); assert.match(say(a, said), new RegExp(name+'.*5000, Bank')); assert.equal(exp(a).length, 0); assert.match(say(a, 'haan'), /Likh diya/); assert.equal(exp(a)[0].amount, 5000); });
test('a medical bill asks who it was for: owner goes to drawings, staff to welfare', () => { const a = mk(); assert.match(say(a, 'medical bill 2500 cash'), /Staff ka tha/); assert.match(say(a, 'apna'), /Drawings/); say(a, 'haan'); assert.match(say(a, 'karigar ki dawai 800 cash'), /Staff welfare/); say(a, 'haan'); assert.deepEqual(exp(a).map(x => x.head), ['drawings', 'staffmed']); });
test('missing amount and payment mode are asked, never assumed', () => { const a = mk(); assert.match(say(a, 'travel kharcha'), /Kitne/); assert.match(say(a, '1200'), /Cash diya/); assert.match(say(a, 'cash'), /Likh doon/); say(a, 'nahi'); assert.equal(exp(a).length, 0); });
test('large cash payment is warned', () => { const a = mk(); assert.match(say(a, 'rent 15000 cash'), /10000 se zyada cash/); });
test('debtors, creditors and totals come from orders and bills, and the books balance', () => {
  const a = mk();
  say(a, 'Gyan Deep wale navy order ka total 70000 hai'); say(a, 'haan');
  assert.match(say(a, 'sundry debtors'), /kuch baaki nahi/);
  a.run("(()=>{const d=ordTrk(); d.rows[0].vals[d.props.find(p=>p.name==='Status').id]='Delivered';})()");
  assert.match(say(a, 'sundry debtors'), /70000: Gyan Deep School ₹70000/);
  say(a, 'vendor Ramu Tailor ka 3000 ka bill bina GST 15 din'); say(a, 'haan');
  assert.match(say(a, 'sundry creditors'), /3000: Ramu Tailor ₹3000/);
  say(a, 'CA ki fees 5000 udhaar'); say(a, 'haan');
  assert.match(say(a, 'sundry creditors'), /8000/);
  assert.match(say(a, 'total sale kitni hai'), /Bikri ₹70000, kharid ₹3000/);
  assert.match(say(a, 'kharcha kitna hai'), /CA fees ₹5000/);
  assert.equal(Object.values(bal(a)).reduce((n, v) => n + v, 0), 0);
});
test('switched off, expense words record nothing', () => { const a = mk(); a.run("db.settings.mods = {notes:true, talk:true, workspace:true, orders:true}"); say(a, 'CA ki fees 5000 bank se'); say(a, 'haan'); assert.equal(exp(a).length, 0); });

test("the owner's personal spending is named by business type", () => { const a = mk(); say(a, 'apni dawai 900 cash'); say(a, 'haan'); for (const [type, name] of [['prop','Drawings (owner personal)'],['partnership',"Partners' drawings"],['llp',"Partners' drawings"],['pvt','Due from director (personal)'],['public','Due from director (personal)']]){ a.run(`booksStore().type='${type}'`); assert.equal(bal(a)[name], 900); } });
test('a cancelled entry leaves the books but stays in the log', () => { const a = mk(); say(a, 'travel kharcha 1200 cash'); say(a, 'haan'); a.run('booksCancel(booksStore().exp[0].id)'); assert.equal(exp(a).length, 1); assert.ok(exp(a)[0].cancelled); assert.equal(bal(a)['Travel expenses'], undefined); assert.match(a.run('booksCsv()'), /Travel expenses","1200/); });
test('the checklist follows the business type', () => { const a = mk(); a.run("booksStore().type='llp'"); assert.match(a.run('booksCard()'), /Form 8/); a.run("booksStore().type='pvt'"); assert.match(a.run('booksCard()'), /does not meet that rule/); });
