// Web edition of ThinkSync Buddy: adapted from the author's ThinkSync Buddy app. See README, "Where the code came from".
// Accounts for a small workshop: sales, purchases, sundry debtors and creditors, and expense heads.
// Ledgers are worked out each time from the order book, vendor bills, invoices and expenses, so they cannot drift apart.
// It keeps records for the accountant. It does not file anything and has no opening balances.
MODS.books = true;

const booksOn = () => !db.settings.mods || !!db.settings.mods.books;
const booksStore = () => { const o = ordStore(); const b = o.books = o.books || {}; b.exp = b.exp || []; return b; };

const BOOKS_HEADS = [   // key, ledger name, what was said
  ['ca', 'CA fees', /\b(ca|c a|chartered accountant|accountant)\b|सीए|सी ए|अकाउंटेंट/],
  ['legal', 'Legal fees (vakil)', /\b(vakil|wakil|vakeel|lawyer|advocate|legal)\b|वकील/],
  ['medical', 'Medical', /\b(medical|dawai|dawa|doctor|hospital)\b|मेडिकल|दवाई|दवा|डॉक्टर|अस्पताल/],
  ['travel', 'Travel expenses', /\b(travel|travelling|safar|yatra|auto|taxi|petrol|diesel|train|flight)\b|ट्रैवल|सफर|यात्रा|पेट्रोल|डीज़ल|डीजल/],
  ['rent', 'Rent', /\b(rent|kiraya)\b|किराया/],
  ['salary', 'Salaries and wages', /\b(salary|salaries|wages|tankhwah|tankha|majdoori|mazdoori)\b|सैलरी|तनख्वाह|मज़दूरी|मजदूरी/],
  ['power', 'Electricity', /\b(bijli|electricity)\b|बिजली/],
  ['other', 'Other expenses', /\b(kharcha|kharch|expense)\b|खर्च|खर्चा/]];
// Medical is split: for staff it is a business cost; for the owner or family it is money taken out of the business.
const BOOKS_STAFF = /\b(staff|worker|workers|karigar|labour|employee)\b|स्टाफ|कारीगर|मज़दूर|मजदूर|वर्कर/;
const BOOKS_SELF = /\b(apna|apni|mera|meri|ghar|family|personal|self)\b|अपना|अपनी|मेरा|मेरी|घर|परिवार/;
// The kind of business decides what the owner's personal spending is called and what the checklist shows.
// Checked 7 December 2026, mostly in secondary sources (see the study guide). A CA has to confirm every item.
const BOOKS_TYPES = {
  prop:{name:'Proprietorship', personal:'Drawings (owner personal)', list:['Keep a cash book, bank book, sales and purchase registers and party ledgers','Tax audit if turnover is above ₹1 crore (₹10 crore when cash is 5% or less)','Income tax return in the owner\'s own name']},
  partnership:{name:'Partnership firm', personal:'Partners\' drawings', list:['A capital and a current account for each partner, as the partnership deed says','Partner salary and interest only as the deed allows; interest up to 12%; TDS may apply','Tax audit if turnover is above ₹1 crore (₹10 crore when cash is 5% or less)','The firm files its own income tax return']},
  llp:{name:'Limited liability partnership (LLP)', personal:'Partners\' drawings', list:['A contribution account for each partner','Form 11 (annual return) by 30 May','Form 8 (accounts and solvency) by 30 October','Audit if turnover is above ₹40 lakh or contribution above ₹25 lakh','The LLP files its own income tax return']},
  pvt:{name:'Private limited company', personal:'Due from director (personal)', list:['Statutory audit every year, whatever the turnover','AOC-4 within 30 days and MGT-7 within 60 days of the AGM','Accounting software must keep an edit log that cannot be switched off','Keep books for 8 years','Share capital, director loans and board approvals recorded']},
  public:{name:'Public limited company', personal:'Due from director (personal)', list:['Statutory audit every year, whatever the turnover','AOC-4 and MGT-7 after the AGM','Accounting software must keep an edit log that cannot be switched off','Keep books for 8 years','More disclosure and governance rules apply; use a company secretary']}};
const booksType = () => BOOKS_TYPES[booksStore().type] ? booksStore().type : 'prop';
const booksCompany = () => booksType()==='pvt' || booksType()==='public';
const BOOKS_NAME = {staffmed:'Staff welfare (medical)'};
const booksName = k => k==='drawings' ? BOOKS_TYPES[booksType()].personal : BOOKS_NAME[k] || (BOOKS_HEADS.find(h => h[0]===k)||[])[1] || 'Other expenses';
const booksMode = str => /\b(bank|upi|online|cheque|check|gpay|phonepe|paytm|neft)\b|बैंक|यूपीआई|ऑनलाइन|चेक/.test(str) ? 'Bank' : /\b(cash|nakad)\b|कैश|नकद|नक़द/.test(str) ? 'Cash' : /\b(udhaar|udhar|baad mein|unpaid)\b|उधार|बाद में/.test(str) ? 'Unpaid' : null;

// ---- the ledgers ----
// Every entry is [debit account, credit account, amount, party], so the two sides always agree.
function booksEntries(){
  const out = [], add = (dr, cr, amt, party) => { if (amt > 0) out.push([dr, cr, amt, party||'']); };
  const gst = typeof gstOn==='function' && gstOn(), invoices = typeof gstInvoices==='function' ? gstInvoices() : {}, credit = gst && gstMyType()==='regular';
  ordStore().list.forEach(o => {
    const inv = invoices[o.rowId], total = inv ? inv.total : o.total;
    if (inv || (o.status==='Delivered' && total)){      // a sale is booked when billed or delivered, not when ordered
      add('Sundry debtors', 'Sales', total - (inv ? inv.tax : 0), o.buyer);
      add('Sundry debtors', 'Output GST', inv ? inv.tax : 0, o.buyer);
      add('Cash and bank', 'Sundry debtors', o.advance, o.buyer);
    } else add('Cash and bank', 'Advances from customers', o.advance, o.buyer);
  });
  venList().forEach(b => {
    const tax = credit ? b.tax : 0;                     // GST that gives no credit stays part of the purchase cost
    add('Purchases', 'Sundry creditors', b.amount - tax, b.vendor);
    add('Input GST', 'Sundry creditors', tax, b.vendor);
    add('Sundry creditors', 'Cash and bank', b.paid, b.vendor);
  });
  booksStore().exp.filter(x => !x.cancelled).forEach(x => add(booksName(x.head), x.mode==='Unpaid' ? 'Sundry creditors' : 'Cash and bank', x.amount, booksName(x.head)));
  return out;
}
// Balance per account: positive is a debit balance, negative is a credit balance.
function booksBalances(){
  const bal = {};
  booksEntries().forEach(([dr, cr, amt]) => { bal[dr] = (bal[dr]||0) + amt; bal[cr] = (bal[cr]||0) - amt; });
  return bal;
}
function booksParties(account){
  const bal = {};
  booksEntries().forEach(([dr, cr, amt, party]) => { if (dr===account) bal[party] = (bal[party]||0) + amt; if (cr===account) bal[party] = (bal[party]||0) - amt; });
  const sign = account==='Sundry creditors' ? -1 : 1;
  return Object.entries(bal).map(([p, v]) => [p, v*sign]).filter(x => x[1] !== 0);
}

// ---- questions ----
const booksAsked = str => /\b(debtors?|creditors?|trial balance|ledger|khata|hisaab kitab|hisab kitab)\b|देनदार|लेनदार|खाता|हिसाब किताब/.test(str) ||
  (/\b(sale|sales|bikri|purchase|purchases|kharid|kharidi|kharcha|kharch|expenses?)\b|बिक्री|खरीद|खर्च/.test(str) && /\b(kitna|kitni|kitne|total|summary|batao|how much)\b|कितना|कितनी|बताओ|कुल/.test(str) && !/\d{2,}/.test(str));
function booksAnswer(str){
  const bal = booksBalances(), sum = a => Math.abs(bal[a]||0);
  const party = (account, en, hi) => {
    const list = booksParties(account);
    if (!list.length) return ordT(en+': nothing outstanding.', hi+': kuch baaki nahi.');
    return ordT(en, hi)+' ₹'+list.reduce((n,x) => n+x[1], 0)+': '+list.map(x => x[0]+' ₹'+x[1]).join(', ')+'.';
  };
  if (/\bdebtors?\b|देनदार/.test(str)) return party('Sundry debtors', 'Sundry debtors, money to receive', 'Sundry debtors, lena hai');
  if (/\bcreditors?\b|लेनदार/.test(str)) return party('Sundry creditors', 'Sundry creditors, money to pay', 'Sundry creditors, dena hai');
  const heads = Object.keys(bal).filter(a => booksStore().exp.some(x => !x.cancelled && booksName(x.head)===a));
  if (/\b(kharcha|kharch|expenses?)\b|खर्च/.test(str)) return heads.length ? ordT('Expenses: ', 'Kharche: ')+heads.map(a => a+' ₹'+sum(a)).join(', ')+'.' : ordT('No expenses recorded.', 'Koi kharcha darj nahi hai.');
  return ordT('Sales ₹'+sum('Sales')+', purchases ₹'+sum('Purchases')+', to receive ₹'+sum('Sundry debtors')+', to pay ₹'+sum('Sundry creditors')+'.',
    'Bikri ₹'+sum('Sales')+', kharid ₹'+sum('Purchases')+', lena ₹'+sum('Sundry debtors')+', dena ₹'+sum('Sundry creditors')+'.');
}

// ---- recording an expense ----
const booksHeadIn = str => BOOKS_HEADS.find(h => h[2].test(str));
const booksExpenseAsked = str => !!booksHeadIn(str) && !/\border\b|ऑर्डर/.test(str) && !venAbout(str);
function booksWarn(x){
  if (x.mode==='Cash' && x.amount > 10000) return ' '+ordT('Cash above ₹10000 to one person in a day may not be allowed as a deduction. Ask your CA.', 'Ek din mein ek ko ₹10000 se zyada cash ka deduction shayad na mile. CA se poochiye.');
  if (x.head==='ca' || x.head==='legal') return ' '+ordT('TDS may apply on professional fees'+(x.head==='legal'?', and GST under reverse charge':'')+'. Ask your CA.', 'Professional fees par TDS lag sakta hai'+(x.head==='legal'?', aur GST reverse charge bhi':'')+'. CA se poochiye.');
  return '';
}
function booksNext(x){      // asks for the one thing still missing, then reads the entry back
  ORD.acc = x;
  if (!x.amount) return ordT('How much was it?', 'Kitne rupaye?');
  if (x.head==='medical') return ordT('Was it for staff, or for yourself and family?', 'Staff ka tha, ya apna / ghar ka?');
  if (!x.mode) return ordT('Paid by cash, by bank, or still unpaid?', 'Cash diya, bank se, ya udhaar hai?');
  return booksName(x.head)+', ₹'+x.amount+', '+x.mode+', '+ordFmt(x.date)+'.'+booksWarn(x)+' '+ordT('Save it?', 'Likh doon?');
}
function booksRead(x, str, tk){
  const d = ordDate(tk), nums = ordNums(tk.map((w,i) => d && i>=d.i && i<d.j ? '_' : w)).filter(n => n.v>0);
  if (nums.length === 1) x.amount = nums[0].v;
  if (d && d.iso <= ordToday()) x.date = d.iso;
  x.mode = booksMode(str) || x.mode;
  if (x.head==='medical') x.head = BOOKS_STAFF.test(str) ? 'staffmed' : BOOKS_SELF.test(str) ? 'drawings' : 'medical';
  return x;
}
function booksStart(str, tk){
  return booksNext(booksRead({head:booksHeadIn(str)[0], amount:0, mode:null, date:ordToday()}, str, tk));
}
function booksTurn(str, tk){
  const x = ORD.acc;
  if (tk.some(w => ORD_NO.test(w))){ ORD.acc = null; return ordT('Cancelled. Nothing was recorded.', 'Cancel kar diya. Kuch nahi likha.'); }
  const ready = x.amount && x.head!=='medical' && x.mode, before = JSON.stringify(x);
  booksRead(x, str, tk);
  if (ready && before === JSON.stringify(x) && (tk.some(w => ORD_YES.test(w)) || /\bkar do\b|कर दो|likh do|लिख दो/.test(str))){
    booksStore().exp.push({id:uid(), head:x.head, amount:x.amount, mode:x.mode, date:x.date, at:new Date().toISOString()}); ORD.acc = null; save();
    return ordT('Saved. '+booksName(x.head)+' ₹'+x.amount+'.', 'Likh diya. '+booksName(x.head)+' ₹'+x.amount+'.');
  }
  return booksNext(x);
}

// ---- screen and export ----
// Sales and purchase registers: what the accountant needs to prepare the returns. Nothing is filed from here.
function booksRegisters(){
  if (typeof gstInvoices!=='function') return [];
  return [['Sales register'], ['Invoice','Date','Type','Buyer','Buyer GSTIN','Value','Rate %','CGST','SGST','IGST','Total'],
    ...Object.values(gstInvoices()).map(i => [i.no, i.date, i.kind, i.buyer, i.buyerGstin||'', i.taxable, i.rate===null ? '' : i.rate, i.cgst, i.sgst, i.igst, i.total]), [],
    ['Purchase register'], ['Bill','Date','Vendor','Vendor GSTIN','Vendor phone','Value','GST','Total'],
    ...venList().map(v => [v.id, v.billDate, v.vendor, gstInfo(v.vendor).gstin, gstInfo(v.vendor).phone||'', v.amount-v.tax, v.tax, v.amount])];
}
function booksCsv(){
  const bal = booksBalances(), cell = v => '"'+String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g,'""')+'"', row = a => a.map(cell).join(',');
  return [row(['Account','Debit','Credit']), ...Object.entries(bal).filter(e => e[1]).map(([a,v]) => row([a, v>0?v:'', v<0?-v:''])), '',
    row(['Debit account','Credit account','Amount','Party']), ...booksEntries().map(row), '',
    ...booksRegisters().map(r => r.length ? row(r) : ''), '',
    row(['Business type', BOOKS_TYPES[booksType()].name]), row(['Expense date','Head','Amount','Paid by','Entered at','Cancelled at']), ...booksStore().exp.map(x => row([x.date, booksName(x.head), x.amount, x.mode, x.at||'', x.cancelled||'']))].join('\n');
}
function booksDownload(){
  const name = 'accounts-'+ordToday()+'.csv', text = booksCsv();
  if (window.__TAURI__){ window.__TAURI__.core.invoke('save_text_file', {name, content:text}).then(p => flash('Saved to '+p)).catch(() => flash('Could not save the file.')); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type:'text/csv'})); a.download = name; a.click();
}
function booksCard(){
  if (!booksOn()) return '';
  const rows = Object.entries(booksBalances()).filter(e => e[1]), line = t => '<div class="row"><span>'+t+'</span></div>';
  const type = booksType(), pick = '<div class="add"><label>Business type <select class="field" data-bookstype>'+Object.entries(BOOKS_TYPES).map(([k,t]) => '<option value="'+k+'"'+(k===type?' selected':'')+'>'+t.name+'</option>').join('')+'</select></label></div>';
  return '<div class="card" style="margin-bottom:14px"><h3>Accounts</h3>'+pick+
    (rows.length ? rows.map(([a,v]) => line(esc(a)+' · ₹'+Math.abs(v)+' '+(v>0?'Dr':'Cr'))).join('') : '<div class="sub">Nothing recorded yet.</div>')+
    ['Sundry debtors','Sundry creditors'].map(a => booksParties(a).map(([p,v]) => '<div class="sub">'+esc(a)+': '+esc(p)+' ₹'+v+'</div>').join('')).join('')+
    booksStore().exp.slice(-5).map(x => '<div class="row"><span>'+esc(ordFmt(x.date))+' · '+esc(booksName(x.head))+' · ₹'+x.amount+' · '+x.mode+(x.cancelled?' · cancelled':'')+'</span>'+(x.cancelled?'':'<button class="chip" data-books="del" data-id="'+x.id+'">Cancel entry</button>')+'</div>').join('')+
    (rows.length ? '<div class="add"><button class="chip" data-books="csv">⬇️ Download for your CA</button></div>' : '')+
    '<div class="sub">Say "CA fees 5000 bank se", "travel kharcha 1200 cash" or "sundry debtors". No opening balances are included. Your CA should check these books.</div>'+
    '<h3>Yearly checklist: '+BOOKS_TYPES[type].name+'</h3>'+BOOKS_TYPES[type].list.map(t => line('☐ '+esc(t))).join('')+
    '<div class="sub">'+(booksCompany() ? 'A company must keep its official books in software with a full edit log. This app does not meet that rule; use it only to collect entries. ' : '')+'Dates and limits change. Confirm with your CA.</div></div>';
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-books]'); if (!b) return;
  if (b.dataset.books==='csv') return booksDownload();
  if (confirm('Cancel this entry? It stays in the log, marked cancelled.')){ booksCancel(b.dataset.id); render(); }
});
function booksCancel(id){ const x = booksStore().exp.find(e => e.id===id); if (x && !x.cancelled){ x.cancelled = new Date().toISOString(); save(); } }   // never erased
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.bookstype!==undefined){ booksStore().type = e.target.value; save(); render(); } });
