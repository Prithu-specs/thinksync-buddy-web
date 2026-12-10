// Web edition of ThinkSync Buddy: adapted from the author's ThinkSync Buddy app. See README, "Where the code came from".
// GST on vendor bills for a small workshop: tax split, input tax credit status and the 45 day warning for Udyam vendors.
// It records and calculates from the rate the owner says. It never assumes a rate, never files anything, and an
// accountant has to confirm every credit.
MODS.gst = true;

const gstOn = () => !db.settings.mods || !!db.settings.mods.gst;
const gstStore = () => { const o = ordStore(); const g = o.gst = o.gst || {}; g.vendors = g.vendors || {}; g.in2b = g.in2b || {}; g.myGstin = g.myGstin || ''; return g; };
// Your UPI id, set once; the payment reminder then carries a pay link. Nothing is made up: with no id saved there is no link.
const gstUpiOk = v => /^[A-Za-z0-9._-]{2,}@[A-Za-z]{2,}$/.test(String(v||'').trim());
function gstUpiLink(amount, ref){
  const id = String(gstStore().upi||'').trim(); if (!gstUpiOk(id) || !(amount>0)) return '';
  return 'upi://pay?pa='+id+'&pn='+encodeURIComponent(gstStore().myName||'Shop')+'&am='+amount+'&cu=INR&tn='+encodeURIComponent('Order '+ref);
}
const gstInfo = name => gstStore().vendors[String(name||'').toLowerCase()] || {gstin:'', type:'regular', udyam:false};

const GSTIN_ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function gstinCheckChar(first14){
  let sum = 0;
  for (let i = 0; i < 14; i++){ const p = GSTIN_ABC.indexOf(first14[i]) * (i%2 ? 2 : 1); sum += Math.floor(p/36) + p%36; }
  return GSTIN_ABC[(36 - sum%36) % 36];
}
// Checks the shape and the check character only. Whether the number is active has to be looked up on the GST portal.
function gstinValid(g){
  const s = String(g||'').trim().toUpperCase();
  return /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(s) && gstinCheckChar(s) === s[14];
}

// GST 2.0 rates in force from 22 September 2025, checked 7 December 2026 (secondary sources; confirm with an accountant).
// 12% and 28% were removed. 0.25% (rough stones) is left out.
const GST_RATES = [0, 3, 5, 18, 40];
const gstRateOk = r => GST_RATES.includes(r);
const gstRateList = () => GST_RATES.map(r => r+'%').join(', ');
// Ready-made clothes: 5% up to Rs 2500 a piece, 18% above. Only a warning: the owner decides the rate.
const GST_CLOTHES = /uniform|shirt|trouser|pant|dress|blazer|jacket|sweater|kurta|frock|skirt/i;
function gstClothesWarn(d){
  if (d.kind !== 'Tax invoice' || !d.qty || !GST_CLOTHES.test(d.item)) return '';
  const piece = Math.round(d.taxable/d.qty), usual = piece > 2500 ? 18 : 5;
  return d.rate === usual ? '' : ' '+ordT('Check the rate: clothes at ₹'+piece+' a piece usually carry '+usual+'%.', 'Rate check kijiye: ₹'+piece+' per piece ke kapde par aam taur par '+usual+'% lagta hai.');
}

// ---- what was said ----
const GST_WORD = /^(gst|igst|cgst|sgst|जीएसटी|आईजीएसटी)$/;
// "IGST" or "dusre state" marks a sale or purchase across states. A saved GSTIN still decides over what was said.
const GST_INTER = /\bigst\b|आईजीएसटी|\b(other|dusre|doosre|bahar ke) state\b|दूसरे (state|स्टेट|राज्य)|बाहर के (state|स्टेट|राज्य)/;
const GST_PCT = /^(percent|per|pratishat|प्रतिशत|परसेंट|फीसदी|feesadi)$/;
// Finds "5 percent GST" or "GST 18" and takes the rate out, so it is not read as an amount of money.
const GST_NONE = /\b(bina|without|no) gst\b|\bgst (nahi|nahin|nai)\b|\bunregistered\b|\bka(c|cc)ha bill\b|बिना (gst|जीएसटी)|(gst|जीएसटी) nahi|कच्चा बिल/;
function gstSaid(tk){
  // a small supplier with no GST is normal: record the bill, with no tax. Its "nahi" must not be taken as "cancel".
  if (GST_NONE.test(tk.join(' '))) return {rate:null, none:true, extra:false, rest:tk.map((w,i) => /^(nahi|nahin|nai|no)$/.test(w) && /^(gst|जीएसटी)$/.test(tk[i-1]||tk[i+1]||'') ? '_' : w)};
  const rest = tk.slice(), at = tk.findIndex(w => GST_WORD.test(w));
  let rate = null;
  if (at >= 0){
    // a rate spoken as a word ("paanch percent") counts only when "percent" follows it
    const num = i => /^\d{1,2}$/.test(tk[i]) ? +tk[i] : GST_PCT.test(tk[i+1]||'') && typeof ORD_NUMW!=='undefined' ? ORD_NUMW[tk[i]] : undefined;
    const isRate = i => i >= 0 && i < tk.length && num(i) <= 40 && !/^(din|days?|दिन)$/.test(tk[i+1]||'');
    const i = [at-1, GST_PCT.test(tk[at-1]||'') ? at-2 : -1, at+1, at+2].find(isRate);
    if (i !== undefined){ rate = num(i); rest[i] = '_'; }
  }
  const extra = at >= 0 && /\b(plus|alag|extra|upar)\b|प्लस|अलग|ऊपर/.test(tk.join(' '));
  return {rate, extra, rest, inter:GST_INTER.test(tk.join(' '))};
}

// Unregistered and composition suppliers cannot charge GST on their bill, so none is recorded for them.
const gstNoTax = n => !!n.none || gstInfo(n.vendor).type !== 'regular';
// Remembers a supplier first heard of as "without GST". A vendor already saved with details is left as it is.
function gstRemember(n){
  const key = String(n.vendor||'').toLowerCase();
  if (n.none && !gstStore().vendors[key]) gstStore().vendors[key] = {gstin:'', type:'unregistered', udyam:false};
  else if (n.inter && !gstInfo(n.vendor).gstin) gstStore().vendors[key] = {...gstInfo(n.vendor), inter:true};
}

// The amount said is what has to be paid, GST included, unless "plus GST" was said.
function gstAmounts(n){
  const rate = n.rate === undefined || n.rate === null ? null : n.rate;
  if (rate === null || gstNoTax(n)) return {total:n.amount, taxable:null, tax:null, rate:null};
  if (n.extra){ const tax = Math.round(n.amount*rate/100); return {total:n.amount+tax, taxable:n.amount, tax, rate}; }
  const taxable = Math.round(n.amount*100/(100+rate));
  return {total:n.amount, taxable, tax:n.amount-taxable, rate};
}

// Same state code on both numbers: CGST and SGST. Different: IGST. If either is missing, it is not guessed.
function gstSplit(vendor, tax, inter){
  if (!gstInfo(vendor).gstin && (inter || gstInfo(vendor).inter)) return 'IGST ₹'+tax;
  const mine = gstStore().myGstin, theirs = gstInfo(vendor).gstin;
  if (!gstinValid(mine) || !gstinValid(theirs)) return 'GST ₹'+tax;
  if (mine.slice(0,2) !== theirs.slice(0,2)) return 'IGST ₹'+tax;
  const half = Math.floor(tax/2);
  return 'CGST ₹'+half+' + SGST ₹'+(tax-half);
}

// With a Udyam micro or small vendor the pay-by day is never later than 45 days after the bill.
const gstPayBy = n => { const days = gstInfo(n.vendor).udyam ? Math.min(n.terms, 45) : n.terms; return ordAdd(n.billDate, days); };
const gstUdyamWarn = n => gstInfo(n.vendor).udyam && n.terms > 45 ? ordT(' Udyam vendor: pay within 45 days, by '+ordFmt(gstPayBy(n))+', or the tax deduction may move to a later year.', ' Udyam vendor hai: 45 din ke andar, '+ordFmt(gstPayBy(n))+' tak payment kijiye, warna tax deduction agle saal ja sakta hai.') : '';

function gstDraftText(n){
  const a = gstAmounts(n);
  if (gstNoTax(n) && n.vendor) return '. '+(n.rate === undefined || n.rate === null ? ordT('Bill without GST', 'Bina GST ka bill') : ordT('This vendor is saved as not charging GST, so no GST is recorded. If they are registered now, add their GSTIN', 'Yeh vendor GST nahi lagata, isliye GST nahi likha jayega. Ab registered hain to GSTIN jodiye'));
  return a.rate === null ? '' : '. '+ordT('Total', 'Kul')+' ₹'+a.total+': '+ordT('value', 'maal')+' ₹'+a.taxable+', '+gstSplit(n.vendor, a.tax, n.inter)+' ('+a.rate+'%)'+(gstRateOk(a.rate) ? '' : '. '+ordT(a.rate+'% is not a current GST rate, check the bill', a.rate+'% abhi ka GST rate nahi hai, bill check kijiye'));
}

// ---- input tax credit, per bill ----
function gstCredit(b){
  if (!b.tax) return 'none';
  if (gstMyType() !== 'regular') return 'me';
  const v = gstInfo(b.vendor);
  if (v.type !== 'regular') return 'no';
  if (!gstinValid(v.gstin) || !gstinValid(gstStore().myGstin)) return 'gstin';
  return gstStore().in2b[b.rowId] ? 'in2b' : 'waiting';
}
const GST_CREDIT_TEXT = {no:'No credit: composition or unregistered vendor', gstin:'Add both GSTINs first', waiting:'Waiting to show in GSTR-2B', in2b:'In GSTR-2B: confirm the credit with your accountant', none:'No GST recorded', me:'No credit for you (not a regular GST dealer): GST is part of your cost'};

function gstSummary(){
  const sum = {in2b:0, waiting:0, gstin:0, no:0, me:0};
  venList().forEach(b => { const c = gstCredit(b); if (c !== 'none') sum[c] += b.tax; });
  const sold = Object.values(gstInvoices()).reduce((n,i) => n+i.tax, 0), sales = sold ? ordT('GST charged on your sales ₹'+sold+'. ', 'Aapki bikri par GST ₹'+sold+'. ') : '';
  if (!Object.values(sum).some(Boolean)) return sales+ordT('No GST is recorded on any vendor bill.', 'Kisi vendor bill par GST darj nahi hai.');
  const part = (k, en, hi) => sum[k] ? ordT(en, hi)+' ₹'+sum[k] : '';
  return sales+ordT('GST on purchases. ', 'Kharid par GST. ')+[part('in2b','In GSTR-2B','GSTR-2B mein aa gaya'), part('waiting','Waiting for the vendor to file','Vendor ki filing ka intezaar'), part('gstin','GSTIN missing','GSTIN baaki'), part('no','No credit','Credit nahi milega'), part('me','Part of your cost, you get no credit','Aapko credit nahi, yeh aapki lagat hai')].filter(Boolean).join(', ')+'. '+ordT('Confirm with your accountant.', 'Accountant se confirm kijiye.');
}
const gstAsked = str => /\b(gst|igst|input credit|itc)\b|जीएसटी|इनपुट/.test(str) && /\b(kitna|kitne|summary|hisaab|hisab|how much|credit)\b|कितना|हिसाब|क्रेडिट/.test(str) && !/\bbill\b.*\d{3,}|\d{3,}.*\bbill\b/.test(str);

// "Gupta Traders ka bill 2B mein aa gaya"
function gstHandle(str){
  if (!/\b(2 ?b|gstr)\b|टू बी/.test(str)) return null;
  const name = venKnown(str), waiting = venList().filter(b => gstCredit(b) === 'waiting' && (!name || b.vendor === name));
  const picked = waiting.filter(b => str.includes(b.id.toLowerCase().replace('-',' '))), list = picked.length ? picked : waiting;
  if (!list.length) return ordT('No bill is waiting for GSTR-2B.', 'Koi bill GSTR-2B ke intezaar mein nahi hai.');
  if (list.length > 1) return ordT('Say the bill number: ', 'Bill number boliye: ')+list.map(b => b.id+' '+b.vendor).join(', ')+'.';
  ORD.ven = {gst:list[0].rowId};
  return ordT('Mark '+list[0].id+', '+list[0].vendor+', GST ₹'+list[0].tax+' as seen in GSTR-2B?', list[0].id+', '+list[0].vendor+', GST ₹'+list[0].tax+' ko GSTR-2B mein aaya hua likh doon?');
}
function gstTurn(rowId, yes, no){
  if (no){ ORD.ven = null; return ordT('Cancelled. Nothing was saved.', 'Cancel kar diya. Kuch save nahi hua.'); }
  if (!yes) return ordT('Say yes to save, or no to cancel.', 'Save ke liye haan, ya cancel ke liye nahi boliye.');
  ORD.ven = null; gstStore().in2b[rowId] = ordToday(); save();
  return ordT('Saved. Confirm the credit with your accountant.', 'Save ho gaya. Credit accountant se confirm kijiye.');
}

// ---- screen: GSTINs are typed, because speaking 15 characters is not reliable ----
const gstPhoneOk = p => !p || /^(\+91)?[6-9]\d{9}$/.test(p);
const gstCleanPhone = p => String(p||'').replace(/[\s-]/g,'');
// Name and phone only, for when GST is off. Any GST details already saved are kept.
function venRegister(name, phone){
  const n = String(name||'').trim(), p = gstCleanPhone(phone);
  if (!n) return 'Write the vendor name.';
  if (!gstPhoneOk(p)) return 'Write a 10 digit mobile number.';
  gstStore().vendors[n.toLowerCase()] = {...gstInfo(n), phone:p}; save(); return 'Saved '+n+'.';
}
const venDirectory = () => Object.entries(gstStore().vendors).map(([n,v]) => '<div class="row"><span>'+esc(ordTitle(n))+(v.phone ? ' · '+esc(v.phone) : '')+(gstOn() ? ' · '+(v.type === 'composition' ? 'composition' : v.type === 'unregistered' ? 'no GST' : v.gstin ? esc(v.gstin) : 'GSTIN not added')+(v.udyam ? ' · Udyam' : '') : '')+'</span></div>').join('');
function gstSaveVendor(name, gstin, type, udyam, phone){
  const n = String(name||'').trim(), g = String(gstin||'').trim().toUpperCase();
  if (!n) return 'Write the vendor name.';
  if (g && !gstinValid(g)) return 'That GSTIN is not valid. Check each character.';
  const p = gstCleanPhone(phone) || gstInfo(n).phone || '';
  if (!gstPhoneOk(p)) return 'Write a 10 digit mobile number.';
  gstStore().vendors[n.toLowerCase()] = {phone:p, gstin:g, type:['regular','composition','unregistered'].includes(type) ? type : 'regular', udyam:!!udyam};
  // an unpaid bill of a Udyam vendor is pulled in to the 45th day, and its reminder moves with it
  if (udyam) venList().filter(b => b.vendor.toLowerCase() === n.toLowerCase() && venBalance(b)).forEach(b => {
    const limit = ordAdd(b.billDate, 45); if (b.payBy <= limit) return;
    const d = venTrk(), row = d.rows.find(r => r.id === b.rowId); row.vals[d.props.find(p => p.name === 'Pay by').id] = limit;
    venSync(venList().find(x => x.rowId === b.rowId));
  });
  save(); return 'Saved '+n+'.';
}
// An item said with a unit is kept as "Atta (kg)"; the invoice shows the name and the unit apart. No unit said: Pcs, as before.
function gstUnitSplit(item){ const m = /^(.*?)\s*\(([^()]+)\)\s*$/.exec(String(item||'')); return m ? {name:m[1], unit:m[2].charAt(0).toUpperCase()+m[2].slice(1)} : {name:String(item||''), unit:'Pcs'}; }
function gstCard(){
  const vname = '<input class="field" id="gst-name" aria-label="Vendor name" placeholder="Vendor name"><input class="field" id="gst-phone" aria-label="Vendor mobile, optional" placeholder="Mobile (optional)" inputmode="tel">';
  if (!gstOn()) return '<div class="card"><h3>Vendors</h3><div class="add" style="flex-wrap:wrap">'+vname+'<button class="chip" data-gst="register">Save vendor</button></div>'+
    (ORD.gstMsg ? '<div class="sub">'+esc(ORD.gstMsg)+'</div>' : '')+venDirectory()+'</div>'+gstSalesCard();
  const g = gstStore(), bills = venList().filter(b => b.tax);
  return '<div class="card"><h3>GST on purchases</h3>'+
    '<div class="add"><input class="field" id="gst-mine" aria-label="Your GSTIN" placeholder="Your GSTIN" value="'+esc(g.myGstin)+'"><button class="chip" data-gst="mine">Save mine</button></div>'+
    '<div class="add" style="margin-top:8px"><input class="field" id="gst-upi" aria-label="Your UPI id" placeholder="Your UPI id, like shop@bank" value="'+esc(g.upi||'')+'"><button class="chip" data-gst="upi">Save UPI id</button></div>'+
    '<div class="sub">GST is optional. A vendor without GST needs only a name: say the bill with "bina GST", or just say the bill without a rate.</div>'+
    '<div class="add" style="margin-top:8px;flex-wrap:wrap">'+vname+'<input class="field" id="gst-gstin" aria-label="Vendor GSTIN" placeholder="Vendor GSTIN">'+
    '<select class="field" id="gst-type" aria-label="Vendor type"><option value="regular">Regular</option><option value="composition">Composition</option><option value="unregistered">Unregistered</option></select>'+
    '<label><input type="checkbox" id="gst-udyam"> Udyam micro or small</label><button class="chip" data-gst="vendor">Save vendor</button></div>'+
    (ORD.gstMsg ? '<div class="sub">'+esc(ORD.gstMsg)+'</div>' : '')+
    bills.map(b => '<div class="row"><span>'+esc(b.vendor)+' · '+b.id+' · '+esc(gstSplit(b.vendor, b.tax))+' · '+GST_CREDIT_TEXT[gstCredit(b)]+'</span></div>').join('')+
    venDirectory()+
    '<div class="sub">Some purchases from unregistered suppliers can carry reverse charge. Ask your accountant.</div>'+
    '<div class="sub">The app records the rate you say. It does not file returns. Confirm with your accountant.</div></div>'+gstSalesCard();
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button[data-gst]'); if (!b) return;
  const val = id => (document.getElementById(id)||{}).value || '';
  if (b.dataset.gst === 'mine'){ const g = val('gst-mine').trim().toUpperCase(); if (g && !gstinValid(g)) ORD.gstMsg = 'That GSTIN is not valid. Check each character.'; else { gstStore().myGstin = g; save(); ORD.gstMsg = 'Saved your GSTIN.'; } }
  else if (b.dataset.gst === 'upi'){ const u = val('gst-upi').trim(); if (u && !gstUpiOk(u)) ORD.gstMsg = 'That UPI id does not look right. It is like shop@bank.'; else { gstStore().upi = u; save(); ORD.gstMsg = u ? 'Saved your UPI id. Payment reminders now carry a pay link.' : 'UPI id removed.'; } }
  else if (b.dataset.gst === 'buyer') ORD.gstMsg = gstSaveBuyer(val('gst-bname'), val('gst-bgstin'), val('gst-baddr'));
  else if (b.dataset.gst === 'print') return gstPrint(b.dataset.row);
  else if (b.dataset.gst === 'wa') return gstWhatsApp(b.dataset.row);
  else if (b.dataset.gst === 'pdf') return gstMakePdf(b.dataset.row);
  else if (b.dataset.gst === 'share') return gstShare(b.dataset.row);
  else if (b.dataset.gst === 'savepdf') return gstSaveFile(GST_SEND.files[b.dataset.row]);
  else if (b.dataset.gst === 'get') return gstDownload(b.dataset.row);
  else if (b.dataset.gst === 'register') ORD.gstMsg = venRegister(val('gst-name'), val('gst-phone'));
  else ORD.gstMsg = gstSaveVendor(val('gst-name'), val('gst-gstin'), val('gst-type'), (document.getElementById('gst-udyam')||{}).checked, val('gst-phone'));
  render();
});

// ---- sales: the invoice for a buyer, with or without a GSTIN ----
const gstMyType = () => gstStore().myType || 'regular';
// With the GST module off, billing still works: a plain bill with no tax and no GSTIN.
const gstSellerType = () => gstOn() ? gstMyType() : 'off';
const gstBuyers = () => { const g = gstStore(); return g.buyers = g.buyers || {}; };
const gstInvoices = () => { const g = gstStore(); return g.invoices = g.invoices || {}; };
const gstBuyer = name => gstBuyers()[String(name||'').toLowerCase()] || {gstin:''};

function gstSaveBuyer(name, gstin, addr){
  const n = String(name||'').trim(), g = String(gstin||'').trim().toUpperCase();
  if (!n) return 'Write the buyer name.';
  if (g && !gstinValid(g)) return 'That GSTIN is not valid. Check each character.';
  const old = gstBuyer(n); gstBuyers()[n.toLowerCase()] = {gstin:g || old.gstin, addr:String(addr||'').trim() || old.addr || ''}; save(); return 'Saved buyer '+n+'.';
}
function gstNextNumber(date){
  const y = +date.slice(0,4), start = +date.slice(5,7) >= 4 ? y : y-1, fy = String(start).slice(2)+'-'+String(start+1).slice(2);
  return 'INV/'+fy+'/'+String(Object.values(gstInvoices()).filter(i => i.no.includes('/'+fy+'/')).length+1).padStart(3,'0');
}
// What the invoice would say. A seller who is not a regular GST dealer cannot charge GST: it is a bill of supply.
function gstSaleDraft(o, rate, extra, inter){
  const charges = gstSellerType() === 'regular', mine = gstStore().myGstin, theirs = gstBuyer(o.buyer).gstin;
  const a = charges ? gstAmounts({amount:o.total, rate, extra}) : {total:o.total, taxable:o.total, tax:0, rate:null};
  const igst = charges && (theirs ? theirs.slice(0,2) !== mine.slice(0,2) : !!inter), half = Math.ceil((a.tax||0)/2);
  // CGST and SGST on an invoice are always equal: an odd rupee goes into the tax, out of the value (or onto a "plus GST" total)
  if (!igst && a.tax % 2){ a.tax += 1; if (extra) a.total += 1; else a.taxable -= 1; }
  return {inter:!!inter, extra:!!extra, rowId:o.rowId, buyer:o.buyer, buyerGstin:theirs, item:[o.colour, o.item].filter(Boolean).join(' '), qty:o.qty, rate:a.rate, asked:rate, taxable:a.taxable, tax:a.tax||0, total:a.total,
    cgst:igst ? 0 : half, sgst:igst ? 0 : half, igst:igst ? a.tax : 0, kind:charges ? 'Tax invoice' : gstOn() ? 'Bill of supply' : 'Bill'};
}
function gstSaleText(d){
  if (d.kind === 'Bill') return ordT('Bill', 'Bill')+', '+d.buyer+', '+d.qty+' '+d.item+'. '+ordT('Total', 'Kul')+' ₹'+d.total+'. '+ordT('GST is off, so no GST is on it. If you are GST registered, switch GST on first.', 'GST band hai, isliye bill par GST nahi hai. Aap GST registered hain to pehle GST on kijiye.');
  const tax = d.kind !== 'Tax invoice' ? ordT('You do not charge GST, so this is a bill of supply', 'Aap GST nahi lagate, isliye bill of supply banega') : (d.igst ? 'IGST ₹'+d.igst : 'CGST ₹'+d.cgst+' + SGST ₹'+d.sgst)+' ('+d.rate+'%)';
  const who = d.buyerGstin ? ordT('Buyer GSTIN is on it, so the buyer can claim the credit after you report it', 'Buyer ka GSTIN bill par hoga, aapki filing ke baad buyer credit le sakta hai') : ordT('Buyer has no GSTIN'+(d.kind!=='Tax invoice'?'':d.igst?'; taken as a sale to another state':'; taken as a sale in your own state'), 'Buyer ka GSTIN nahi hai'+(d.kind!=='Tax invoice'?'':d.igst?'; doosre state ki bikri maani hai':'; aapke hi state ki bikri maani hai'));
  const same = d.inter && d.buyerGstin && !d.igst && d.kind==='Tax invoice' ? ' '+ordT('The buyer GSTIN is from your own state, so IGST does not apply.', 'Buyer ka GSTIN aapke hi state ka hai, isliye IGST nahi lagega.') : '';
  return d.kind+', '+d.buyer+', '+d.qty+' '+d.item+'. '+ordT('Total', 'Kul')+' ₹'+d.total+': '+ordT('value', 'maal')+' ₹'+d.taxable+', '+tax+'. '+who+'.'+same;
}
function gstInvoiceFile(inv){
  const g = gstStore();
  return [inv.kind.toUpperCase()+'  '+inv.no, 'Date: '+inv.date, '', 'From: '+(g.myName||'(add your business name)'), 'Address: '+(g.myAddr||'(add)'), ...(inv.kind==='Bill' ? [] : ['GSTIN: '+(gstMyType()==='unregistered' ? 'not registered' : g.myGstin||'(add)')]), '',
    'To: '+inv.buyer, 'Address: '+(gstBuyer(inv.buyer).addr||'(add)'), ...(inv.kind==='Bill' ? [] : ['GSTIN: '+(inv.buyerGstin||'unregistered buyer')]), '', 'Item: '+inv.item, ...(inv.kind==='Bill' ? [] : ['HSN/SAC: '+(g.hsn||'(add)')]), 'Quantity: '+inv.qty, 'Value: Rs '+inv.taxable,
    ...(inv.kind==='Tax invoice' ? (inv.igst ? ['IGST '+inv.rate+'%: Rs '+inv.igst] : ['CGST '+inv.rate/2+'%: Rs '+inv.cgst, 'SGST '+inv.rate/2+'%: Rs '+inv.sgst]) : gstMyType()==='composition' ? ['Composition taxable person, not eligible to collect tax on supplies'] : []),
    'Total: Rs '+inv.total, '', 'Draft made by ThinkSync Buddy. Check addresses and other required details with your accountant before issuing.'].join('\n');
}
const gstSaleAsked = str => /\binvoice\b|\bbill (bana|banao|banado|banaiye)|इनवॉइस|इन्वॉइस|बिल बना|चालान/.test(str);
function gstSaleStart(o, rate, extra, inter){
  const done = gstInvoices()[o.rowId];
  if (done) return ordT('This order already has '+done.no+', ₹'+done.total+'.', 'Is order ka '+done.no+' pehle se bana hai, ₹'+done.total+'.');
  if (!o.total) return ordT('Say the order amount first, for example "'+o.buyer+' order total 70000".', 'Pehle order ka amount boliye, jaise "'+o.buyer+' order ka total 70000".');
  if (gstSellerType() === 'regular'){
    if (!gstinValid(gstStore().myGstin)) return ordT('Add your GSTIN first, or choose "Not registered" in the GST box.', 'Pehle apna GSTIN jodiye, ya GST box mein "Not registered" chuniye.');
    if (rate === null){ ORD.ven = {sale:{rowId:o.rowId, extra, inter}}; return ordT('Which GST rate? Say "5 percent GST", or "0 percent" if exempt.', 'GST rate boliye: jaise "5 percent GST", ya exempt ho to "0 percent GST".'); }
    if (!gstRateOk(rate)){ ORD.ven = {sale:{rowId:o.rowId, extra, inter}}; return ordT(rate+'% is not a current GST rate. Say one of '+gstRateList()+'.', rate+'% abhi ka GST rate nahi hai. Inmein se boliye: '+gstRateList()+'.'); }
  }
  const d = gstSaleDraft(o, rate, extra, inter);
  ORD.ven = {sale:d};
  return gstSaleText(d)+gstClothesWarn(d)+' '+ordT('Save it?', 'Bana doon?');
}
function gstSale(str, tk){
  const found = ordFind(str, tk);
  if (found.length !== 1) return ordT('Which order? Say the buyer and colour.', 'Kaunse order ka? Buyer aur colour boliye.');
  const g = gstSaid(tk);
  return gstSaleStart(found[0], g.rate, g.extra, g.inter);
}
function gstSaleTurn(s, tk, yes, no){
  if (no){ ORD.ven = null; return ordT('Cancelled. No invoice was made.', 'Cancel kar diya. Koi invoice nahi bana.'); }
  const g = gstSaid(tk), o = ordStore().list.find(x => x.rowId === s.rowId);
  if (g.rate !== null) return gstSaleStart(o, g.rate, g.extra || s.extra || false, g.inter || s.inter);
  if (g.inter && s.total) return gstSaleStart(o, s.asked, s.extra, true);     // "IGST" said at the read-back
  if (!s.total) return ordT('Say the GST rate, or no to cancel.', 'GST rate boliye, ya cancel ke liye nahi.');
  if (!yes) return ordT('Say yes to save, or no to cancel.', 'Save ke liye haan, ya cancel ke liye nahi boliye.');
  ORD.ven = null;
  const inv = {...s, no:gstNextNumber(ordToday()), date:ordToday()};
  gstInvoices()[s.rowId] = inv;
  if (o.total !== s.total) ordApply(o, [{field:'total', old:o.total, nw:s.total}]);     // "plus GST" raises what the buyer owes
  save();
  return ordT('Saved. '+inv.no+', ₹'+inv.total+'. Download it from Sales invoices.', 'Save ho gaya. '+inv.no+', ₹'+inv.total+'. Sales invoices se download kijiye.');
}
// ---- printed invoice, in the layout Indian businesses know from Tally ----
const GST_STATES = {'01':'Jammu & Kashmir','02':'Himachal Pradesh','03':'Punjab','04':'Chandigarh','05':'Uttarakhand','06':'Haryana','07':'Delhi','08':'Rajasthan','09':'Uttar Pradesh','10':'Bihar','11':'Sikkim','12':'Arunachal Pradesh','13':'Nagaland','14':'Manipur','15':'Mizoram','16':'Tripura','17':'Meghalaya','18':'Assam','19':'West Bengal','20':'Jharkhand','21':'Odisha','22':'Chhattisgarh','23':'Madhya Pradesh','24':'Gujarat','26':'Dadra & Nagar Haveli and Daman & Diu','27':'Maharashtra','29':'Karnataka','30':'Goa','31':'Lakshadweep','32':'Kerala','33':'Tamil Nadu','34':'Puducherry','35':'Andaman & Nicobar Islands','36':'Telangana','37':'Andhra Pradesh','38':'Ladakh'};
const gstState = gstin => { const c = String(gstin||'').slice(0,2); return GST_STATES[c] ? GST_STATES[c]+', Code : '+c : ''; };
const gstMoney = n => Number(n).toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2});
function gstWords(n){
  const one = ['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'], ten = ['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
  const say = x => x >= 10000000 ? say(Math.floor(x/10000000))+' Crore '+say(x%10000000) : x >= 100000 ? say(Math.floor(x/100000))+' Lakh '+say(x%100000) : x >= 1000 ? say(Math.floor(x/1000))+' Thousand '+say(x%1000) : x >= 100 ? one[Math.floor(x/100)]+' Hundred '+say(x%100) : x >= 20 ? ten[Math.floor(x/10)]+' '+one[x%10] : one[x];
  return 'INR '+(Math.round(n) ? say(Math.round(n)).replace(/\s+/g,' ').trim() : 'Zero')+' Only';
}
function gstPrintHtml(inv){
  const g = gstStore(), buyer = gstBuyer(inv.buyer), order = ordStore().list.find(x => x.rowId === inv.rowId) || {};
  const plain = inv.kind === 'Bill', taxed = inv.kind === 'Tax invoice', mine = plain || gstMyType() === 'unregistered' ? '' : g.myGstin || '';
  const state = gstState(inv.buyerGstin) || (inv.inter ? '' : gstState(mine));
  const date = new Date(inv.date+'T00:00:00').toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'2-digit'}).replace(/ /g,'-');
  const each = inv.taxable / (inv.qty||1), rate = Math.abs(Math.round(each*100)/100*inv.qty - inv.taxable) < .005 ? gstMoney(each) : each.toFixed(4);
  const line = (label, v) => v ? '<div>'+label+esc(v)+'</div>' : '';
  const party = (title, name, addr, gstin) => '<td class="party"><small>'+title+'</small><b>'+esc(name)+'</b>'+line('', addr)+line('GSTIN/UIN : ', gstin)+(plain ? '' : line('State Name : ', state))+'</td>';
  const cell = (label, v) => '<td><small>'+label+'</small><b>'+esc(v||'')+'</b></td>';
  const grid = [['Invoice No.', inv.no, 'Dated', date], ['Delivery Note', '', 'Mode/Terms of Payment', order.terms === 0 ? 'Cash' : order.terms ? order.terms+' Days' : ''], ["Buyer's Order No.", order.id, 'Dated', ''], ['Dispatch Doc No.', inv.docket, 'Delivery Note Date', ''], ['Dispatched through', inv.courier, 'Destination', ''], ['Terms of Delivery', inv.instr, 'Reference No.', '']];
  const seller = '<td rowspan="'+(grid.length)+'" class="seller"><div class="party"><b>'+esc(g.myName||'')+'</b>'+line('', g.myAddr)+line('GSTIN/UIN : ', mine)+(mine ? line('State Name : ', gstState(mine)) : '')+'</div><div class="party rule"><small>Consignee (Ship to)</small><b>'+esc(inv.buyer)+'</b>'+line('', buyer.addr)+line('GSTIN/UIN : ', inv.buyerGstin)+'</div><div class="party rule"><small>Buyer (Bill to)</small><b>'+esc(inv.buyer)+'</b>'+line('', buyer.addr)+line('GSTIN/UIN : ', inv.buyerGstin)+(plain ? '' : line('State Name : ', state))+line('Place of Supply : ', plain ? '' : state.split(',')[0])+'</div></td>';
  const head = '<table class="head">'+grid.map((r,i) => '<tr>'+(i ? '' : seller)+cell(r[0], r[1])+cell(r[2], r[3])+'</tr>').join('')+'</table>';
  const taxes = !taxed ? [] : inv.igst ? [['IGST', inv.rate, inv.igst]] : [['CGST', inv.rate/2, inv.cgst], ['SGST', inv.rate/2, inv.sgst]];
  const hsn = plain ? [] : [g.hsn || ''];
  const goods = '<table class="goods"><thead><tr><th>Sl<br>No.</th><th>Description of Goods</th>'+hsn.map(() => '<th>HSN/SAC</th>').join('')+'<th>Quantity</th><th>Rate</th><th>per</th><th>Amount</th></tr></thead><tbody>'+
    '<tr><td class="c">1</td><td><b>'+esc(gstUnitSplit(inv.item).name)+'</b></td>'+hsn.map(h => '<td class="c">'+esc(h)+'</td>').join('')+'<td class="n"><b>'+inv.qty+' '+gstUnitSplit(inv.item).unit+'</b></td><td class="n">'+rate+'</td><td class="c">'+gstUnitSplit(inv.item).unit+'</td><td class="n"><b>'+gstMoney(inv.taxable)+'</b></td></tr>'+
    taxes.map(t => '<tr class="tax"><td></td><td class="n"><b><i>Output '+t[0]+' @ '+t[1]+'%</i></b></td>'+hsn.map(() => '<td></td>').join('')+'<td></td><td></td><td></td><td class="n">'+gstMoney(t[2])+'</td></tr>').join('')+
    '<tr class="fill"><td></td><td></td>'+hsn.map(() => '<td></td>').join('')+'<td></td><td></td><td></td><td></td></tr>'+
    '<tr class="total"><td></td><td class="n">Total</td>'+hsn.map(() => '<td></td>').join('')+'<td class="n"><b>'+inv.qty+' '+gstUnitSplit(inv.item).unit+'</b></td><td></td><td></td><td class="n"><b>₹ '+gstMoney(inv.total)+'</b></td></tr></tbody></table>';
  const words = '<div class="box"><span class="eoe">E. &amp; O.E</span><small>Amount Chargeable (in words)</small><b>'+gstWords(inv.total)+'</b></div>';
  const analysis = !taxed ? '' : '<table class="analysis"><tr><th rowspan="2">HSN/SAC</th><th rowspan="2">Taxable<br>Value</th>'+taxes.map(t => '<th colspan="2">'+t[0]+'</th>').join('')+'<th rowspan="2">Total<br>Tax Amount</th></tr><tr>'+taxes.map(() => '<th>Rate</th><th>Amount</th>').join('')+'</tr>'+
    [[esc(g.hsn||''), ''], ['<b>Total</b>', 'total']].map(r => '<tr class="'+r[1]+'"><td>'+r[0]+'</td><td class="n">'+gstMoney(inv.taxable)+'</td>'+taxes.map(t => '<td class="n">'+(r[1] ? '' : t[1]+'%')+'</td><td class="n">'+gstMoney(t[2])+'</td>').join('')+'<td class="n">'+gstMoney(inv.tax)+'</td></tr>').join('')+'</table>'+
    '<div class="box">Tax Amount (in words) : <b>'+gstWords(inv.tax)+'</b></div>';
  const pan = g.myPan || (mine.length === 15 ? mine.slice(2,12) : '');
  const foot = '<table class="foot"><tr><td>'+line("Company's PAN : ", pan)+(!plain && gstMyType() === 'composition' ? '<div><b>Composition taxable person, not eligible to collect tax on supplies</b></div>' : '')+'<small><u>Declaration</u></small>We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.</td>'+
    '<td>'+(g.myBank ? "<small>Company's Bank Details</small><b>"+esc(g.myBank)+'</b>' : '')+'<div class="sign"><b>for '+esc(g.myName||'')+'</b><br><br><br>Authorised Signatory</div></td></tr></table>';
  const title = taxed ? 'Tax Invoice' : plain ? 'Invoice' : 'Bill of Supply';
  return '<!doctype html><meta charset="utf-8"><title>'+esc(inv.no.replace(/\//g,'-'))+'</title><style>@page{size:A4;margin:10mm}body{font:11px/1.35 Arial,Helvetica,sans-serif;color:#000;background:#fff;margin:8px}h1{font-size:15px;text-align:center;margin:0 0 6px}.sheet{border:1px solid #000}table{width:100%;border-collapse:collapse}td,th{border:1px solid #000;padding:3px 5px;vertical-align:top;text-align:left;font-weight:400}th{text-align:center}table>*>tr>*:first-child{border-left:0}table>*>tr>*:last-child{border-right:0}small{display:block;font-size:10px}b{display:block}.head tr:first-child>*{border-top:0}.head td{width:25%}.head td.seller{width:50%;padding:0}.party{padding:3px 5px}.rule{border-top:1px solid #000}.goods td{border-top:0;border-bottom:0}.goods .fill td{height:150px}.goods .total td,.goods th{border:1px solid #000}.c{text-align:center}.n{text-align:right}.n b{display:inline}.box{padding:4px 6px;border-bottom:1px solid #000}.box>b{display:inline}.box small+b{display:block}.eoe{float:right;font-style:italic}.foot td{width:50%;border-bottom:0;border-top:0}.sign{text-align:right;border-top:1px solid #000;margin-top:16px;padding-top:4px}.end{text-align:center;margin-top:6px;font-size:10px}</style>'+
    '<h1>'+title+'</h1><div class="sheet">'+head+goods+words+analysis+foot+'</div><div class="end">This is a Computer Generated Invoice</div>';
}
function gstPrint(rowId){
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0';
  f.onload = () => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); };
  f.srcdoc = gstPrintHtml(gstInvoices()[rowId]); document.body.appendChild(f);
}
// ---- sending: the invoice as a PDF, the courier docket and the message. The owner picks the contact and presses send ----
const GST_PDF_LIBS = ['https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js', 'https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js'];
const GST_SEND = {docket:{}, files:{}, busy:''};   // kept only until the page is closed
const gstScript = src => new Promise((done, fail) => { if (document.querySelector('script[src="'+src+'"]')) return done(); const s = document.createElement('script'); s.src = src; s.onload = done; s.onerror = () => { s.remove(); fail(new Error('offline')); }; document.head.appendChild(s); });
async function gstPdfFile(inv){
  await Promise.all(GST_PDF_LIBS.map(gstScript));
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;left:-9999px;top:0;width:794px;height:1123px;border:0';
  try {
    await new Promise(done => { f.onload = done; f.srcdoc = gstPrintHtml(inv); document.body.appendChild(f); });
    const shot = await window.html2canvas(f.contentDocument.body, {scale:2, windowWidth:794, backgroundColor:'#ffffff'});
    const pdf = new window.jspdf.jsPDF({unit:'mm', format:'a4'}), w = 200, h = shot.height * w / shot.width, fit = Math.min(1, 287 / h);
    pdf.addImage(shot.toDataURL('image/jpeg', .92), 'JPEG', 5 + w*(1-fit)/2, 5, w*fit, h*fit);
    return new File([pdf.output('blob')], inv.no.replace(/\//g,'-')+'.pdf', {type:'application/pdf'});
  } finally { f.remove(); }
}
function gstMakePdf(rowId){
  GST_SEND.busy = rowId; render();
  gstPdfFile(gstInvoices()[rowId]).then(file => { GST_SEND.files[rowId] = file; }).catch(() => flash('Could not make the PDF. The first time needs internet.')).finally(() => { GST_SEND.busy = ''; render(); });
}
// Make the PDF as soon as the draft opens, so sending is one press. A press on the button retries if this fails.
function gstPrepare(rowId){
  if (window.__TAURI__ || !window.HTMLIFrameElement || !gstInvoices()[rowId] || GST_SEND.files[rowId] || GST_SEND.busy) return;
  setTimeout(() => gstMakePdf(rowId), 0);
}
// The docket picture or PDF is kept on this device (the same place as sticky-note pictures), so it is still there after a reload.
function gstDocketKeep(rowId, file){
  const dk = gstStore().dockets = gstStore().dockets || {}; dk[rowId] = {mid:'docket-'+rowId, name:file.name, type:file.type}; save();
  if (typeof mediaPut==='function') mediaPut('docket-'+rowId, file).catch(() => flash('The docket is attached now, but could not be kept for later.'));
}
async function gstDocketLoad(){
  const dk = (gstStore().dockets) || {}; let any = false;
  for (const [rowId, m] of Object.entries(dk)){ if (GST_SEND.docket[rowId]) continue;
    try { const r = await mediaDo('readonly', st => st.get(m.mid)); if (r && r.blob){ GST_SEND.docket[rowId] = new File([r.blob], m.name || 'docket', {type:m.type || r.blob.type}); any = true; } } catch(x){} }
  if (any) render();
}
if (typeof setTimeout==='function') setTimeout(() => { try { gstDocketLoad(); } catch(x){} }, 300);
const gstSendFiles = rowId => [GST_SEND.files[rowId], GST_SEND.docket[rowId]].filter(Boolean);
function gstSaveFile(file){ const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); }
function gstShare(rowId){
  const files = gstSendFiles(rowId), data = {files, text:ORD.note ? ORD.note.text : ''};
  if (data.text && navigator.clipboard) navigator.clipboard.writeText(data.text).catch(() => {});   // WhatsApp can drop the text beside files: paste it
  if (navigator.canShare && navigator.canShare(data)) navigator.share(data).catch(e => { if (e && e.name !== 'AbortError') flash('Sharing did not work. Use Download, then attach in WhatsApp.'); });
  else { files.forEach(gstSaveFile); flash('Saved. Attach the files in WhatsApp yourself.'); }
}
function gstShareHtml(note){
  const o = ordById(note.id), inv = o && gstInvoices()[o.rowId];
  if (!inv || window.__TAURI__) return '';
  const id = esc(o.rowId), ready = GST_SEND.files[o.rowId], docket = GST_SEND.docket[o.rowId];
  return '<div class="add" style="margin-top:8px;flex-wrap:wrap">'+(ready ? '<button class="btn" data-gst="share" data-row="'+id+'">Send on WhatsApp with invoice PDF'+(docket ? ' + docket' : '')+'</button><button class="chip" data-gst="savepdf" data-row="'+id+'">Download PDF</button>' : '<button class="chip" data-gst="pdf" data-row="'+id+'">'+(GST_SEND.busy===o.rowId ? 'Making the PDF…' : 'Attach invoice PDF')+'</button>')+
    '</div><div class="sub" style="margin:6px 0 0">'+(docket ? 'Courier docket attached: '+esc(docket.name)+'.' : 'To add the courier docket, use "Docket photo or PDF" under Sales invoices.')+' Choose WhatsApp, then the contact. The message is also copied: paste it if it does not appear. "Open in WhatsApp" carries the text only.</div>';
}
function gstWhatsApp(rowId){
  const o = ordStore().list.find(x => x.rowId === rowId); if (!o) return;
  ORD.note = {id:o.id, text:ordMessageText(o)}; delete GST_SEND.files[rowId]; render(); gstPrepare(rowId);
}
function gstDownload(rowId){
  const inv = gstInvoices()[rowId], name = inv.no.replace(/\//g,'-')+'.txt', text = gstInvoiceFile(inv);
  if (window.__TAURI__){ window.__TAURI__.core.invoke('save_text_file', {name, content:text}).then(p => flash('Saved to '+p)).catch(() => flash('Could not save the file.')); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type:'text/plain'})); a.download = name; a.click();
}
function gstSalesCard(){
  const g = gstStore(), on = gstOn(), opt = (v, t) => '<option value="'+v+'"'+(gstMyType()===v?' selected':'')+'>'+t+'</option>';
  return '<div class="card"><h3>Sales invoices</h3>'+
    '<div class="add" style="flex-wrap:wrap">'+(on ? '<select class="field" data-gstmetype aria-label="My GST registration">'+opt('regular','My GST: Regular')+opt('composition','My GST: Composition')+opt('unregistered','My GST: Not registered')+'</select>' : '')+
    '<input class="field" data-gstset="myName" aria-label="Business name" placeholder="Business name" value="'+esc(g.myName||'')+'"><input class="field" data-gstset="myAddr" aria-label="Business address" placeholder="Business address" value="'+esc(g.myAddr||'')+'">'+'<input class="field" data-gstset="myBank" aria-label="Bank details for the invoice" placeholder="Bank, A/c no., IFSC" value="'+esc(g.myBank||'')+'">'+(on ? '<input class="field" data-gstset="hsn" aria-label="HSN or SAC code" placeholder="HSN/SAC code" value="'+esc(g.hsn||'')+'">' : '')+'</div>'+
    '<div class="add" style="margin-top:8px;flex-wrap:wrap"><input class="field" id="gst-bname" aria-label="Buyer name" placeholder="Buyer name"><input class="field" id="gst-baddr" aria-label="Buyer address" placeholder="Buyer address">'+(on ? '<input class="field" id="gst-bgstin" aria-label="Buyer GSTIN, optional" placeholder="Buyer GSTIN (optional)">' : '')+'<button class="chip" data-gst="buyer">Save buyer</button></div>'+
    Object.values(gstInvoices()).map(i => '<div class="row"><span>'+esc(i.no)+' · '+esc(i.buyer)+' · ₹'+i.total+' · '+(i.tax ? 'GST ₹'+i.tax : 'no GST')+(i.kind === 'Bill' ? '' : ' · '+(i.buyerGstin ? 'buyer has GSTIN' : 'unregistered buyer'))+'</span><span>'+(window.__TAURI__ ? '' : '<button class="chip" data-gst="print" data-row="'+i.rowId+'">Print / PDF</button> ')+'<button class="chip" data-gst="get" data-row="'+i.rowId+'">Download</button> <button class="chip" data-gst="wa" data-row="'+i.rowId+'">WhatsApp</button></span></div>'+
      '<div class="add" style="flex-wrap:wrap;margin:6px 0 10px"><input class="field" data-gstdoc="courier" data-row="'+i.rowId+'" aria-label="Courier or transport" placeholder="Courier / transport" value="'+esc(i.courier||'')+'"><input class="field" data-gstdoc="docket" data-row="'+i.rowId+'" aria-label="Docket or LR number" placeholder="Docket / LR no." value="'+esc(i.docket||'')+'"><input class="field" data-gstdoc="instr" data-row="'+i.rowId+'" aria-label="Delivery instructions" placeholder="Delivery instructions" value="'+esc(i.instr||'')+'"><label class="chip">Docket photo or PDF<input type="file" accept="image/*,application/pdf" data-gstfile="'+i.rowId+'" hidden></label></div>').join('')+
    '<div class="sub">'+(on ? 'Say "Gyan Deep navy order ka invoice banao 5 percent GST". A buyer without a GSTIN needs no setup.' : 'Say "Gyan Deep navy order ka bill banao".')+'</div></div>';
}
document.addEventListener('change', e => { const d = e.target.dataset || {};
  if (d.gstfile){ if (e.target.files[0]){ const f = e.target.files[0]; GST_SEND.docket[d.gstfile] = f; gstDocketKeep(d.gstfile, f); flash('Docket attached.'); render(); } return; }
  if (d.gstdoc){ const inv = gstInvoices()[d.row]; inv[d.gstdoc] = e.target.value.trim(); delete GST_SEND.files[d.row]; save(); return; }
  if (d.gstmetype !== undefined){ gstStore().myType = e.target.value; save(); render(); }
  else if (d.gstset){ gstStore()[d.gstset] = e.target.value.trim(); save(); } });
