// Web edition of ThinkSync Buddy: adapted from the author's ThinkSync Buddy app. See README, "Where the code came from".
// ---- Orders module: a small workshop owner changes an order by speaking, hears the exact change read back, confirms or corrects it by voice, and asks what is due. ----
// Speech to text runs on this device. Replies are spoken with Google's online Hindi voice when the browser has it (the reply text goes to Google), else a system voice or the Voice module.
// The logic (ordHandle) is separate from the microphone, so the same code runs from the typed test box.
MODS.orders = true;
const ORD = {on:false, state:'idle', pending:null, ask:null, draft:null, note:null, ven:null, log:[], heard:'', text:'', idle:0, stream:null, ctx:null, an:null, thr:0.02, busy:false};
const ordTrk = () => (db.dbs||[]).find(d => d.title==='Customer orders');
const ORD_AL = {gyan:['gyan','gyaan','ज्ञान'], metro:['metro','मेट्रो','मेक्रो'], uniform:['uniform','यूनिवार्म','यूनिफॉर्म','यूनिफार्म','यूनीफॉर्म'], shirt:['shirt','शर्ट','कमीज'], navy:['navy','नेवी','नेभी','नीला','blue','नेवी ब्लू'], grey:['grey','gray','ग्रे','स्लेटी','धूसर'], white:['white','सफेद','सफ़ेद','वाइट','safed']};
const ordAl = v => { const w = String(v||'').toLowerCase().trim(), ws = w.split(/\s+/)[0]; return Array.from(new Set([w].concat(ORD_AL[w]||[], ORD_AL[ws]||[]).filter(Boolean))); };
function ordPull(o){   // the order book is the "Customer orders" tracker; the voice screen reads and writes its rows
  const d = ordTrk(); if (!d) return; const pid = n => (d.props.find(p => p.name===n)||{}).id;
  const P = {b:pid('Buyer'), i:pid('Item'), c:pid('Colour'), q:pid('Quantity'), d:pid('Due date'), s:pid('Status'), a:pid('Advance (₹)'), tt:pid('Order total (₹)'), on:pid('Delivered on')};
  o.list = d.rows.map((r,k) => ({id:'ORD-'+(101+k), rowId:r.id, buyer:String(r.vals[P.b]||'').trim(), item:String(r.vals[P.i]||'').trim(), colour:String(r.vals[P.c]||'').trim(), qty:parseInt(r.vals[P.q],10), due:String(r.vals[P.d]||''), status:String(r.vals[P.s]||'New'), advance:parseInt(r.vals[P.a],10)||0, total:parseInt(r.vals[P.tt],10)||0, deliveredOn:String(r.vals[P.on]||'')}))
    .map(x => Object.assign(x, {terms:(o.terms||{})[x.buyer.toLowerCase()] ?? ''}))     // payment terms belong to the buyer
    .filter(x => x.buyer && x.qty>0 && /^\d{4}-\d{2}-\d{2}$/.test(x.due)).map(x => Object.assign(x, {al:{buyer:ordAl(x.buyer), item:ordAl(x.item.replace(/\s*\(.*?\)\s*/g, '')), colour:ordAl(x.colour)}}));
}
function ordPush(o){
  const d = ordTrk(), r = d && d.rows.find(x => x.id===o.rowId); if (!r) return; const pid = n => (d.props.find(p => p.name===n)||{}).id;
  r.vals[pid('Quantity')] = o.qty; r.vals[pid('Due date')] = o.due; if (pid('Status')) r.vals[pid('Status')] = o.status; if (pid('Advance (₹)') && o.advance) r.vals[pid('Advance (₹)')] = o.advance; else if (pid('Advance (₹)')) delete r.vals[pid('Advance (₹)')];
  const keep = (name, type, v) => { let col = d.props.find(p => p.name===name); if (!col){ if (v==='' || v===0) return; col = mkProp(name, type); d.props.push(col); } if (v==='' || v===0) delete r.vals[col.id]; else r.vals[col.id] = v; };
  keep('Order total (₹)', 'number', o.total); keep('Delivered on', 'date', o.deliveredOn); keep('Payment terms', 'text', o.terms==='' ? '' : ordTermsText(o.terms));
  const book = db.orders.terms = db.orders.terms || {}, key = o.buyer.toLowerCase(); if (o.terms==='') delete book[key]; else book[key] = o.terms;
}
const ordStore = () => { const o = db.orders = db.orders || {}; o.list = o.list || []; o.hist = o.hist || []; if (ordTrk()) ordPull(o); return o; };
const ordLang = () => db.settings.ordLang || 'hinglish';
const ordT = (en, hg) => ordLang() === 'en' ? en : hg;

// ---- India-time dates ----
const ordToday = () => new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Kolkata', year:'numeric', month:'2-digit', day:'2-digit'}).format(Date.now());
const ordAdd = (iso, n) => { const [y,m,d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m-1, d+n)).toISOString().slice(0,10); };
const ORD_MON = ['january','february','march','april','may','june','july','august','september','october','november','december'];
const ordFmt = iso => { const [y,m,d] = iso.split('-').map(Number); return d+' '+ORD_MON[m-1][0].toUpperCase()+ORD_MON[m-1].slice(1); };
const ordDow = iso => { const [y,m,d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m-1, d)).getUTCDay(); };
const ORD_MWORDS = {jan:1,january:1,'जनवरी':1,feb:2,february:2,'फरवरी':2,'फ़रवरी':2,mar:3,march:3,'मार्च':3,apr:4,april:4,'अप्रैल':4,may:5,'मई':5,jun:6,june:6,'जून':6,jul:7,july:7,'जुलाई':7,aug:8,august:8,'अगस्त':8,sep:9,sept:9,september:9,'सितंबर':9,'सितम्बर':9,oct:10,october:10,'अक्टूबर':10,nov:11,november:11,'नवंबर':11,'नवम्बर':11,dec:12,december:12,'दिसंबर':12,'दिसम्बर':12};
const ORD_WD = {sunday:0,ravivar:0,'रविवार':0,monday:1,somvar:1,'सोमवार':1,tuesday:2,mangalvar:2,'मंगलवार':2,wednesday:3,budhvar:3,'बुधवार':3,thursday:4,guruvar:4,brihaspativar:4,'गुरुवार':4,friday:5,shukravar:5,'शुक्रवार':5,saturday:6,shanivar:6,'शनिवार':6};

// ---- Words to numbers (digits, English and Hindi in Roman or Devanagari letters) ----
const ORD_NUMW = (() => {
  const rom = 'ek do teen char paanch chhe saat aath nau das gyarah barah terah chaudah pandrah solah satrah atharah unnis bees ikkis baais teis chaubis pachchis chhabbis sattais atthais unatis tees ikatis battis taintis chauntis paintis chhattis saintis adtis untalis chalis iktalis bayalis taintalis chauvalis paintalis chhiyalis saintalis adtalis unchas pachas ikyavan bavan tirpan chauvan pachpan chhappan satavan athavan unsath saath iksath basath tirsath chausath painsath chhiyasath sadsath adsath unhattar sattar ikhattar bahattar tihattar chauhattar pachhattar chhihattar satattar athattar unyasi assi ikyasi bayasi tirasi chaurasi pachasi chhiyasi sattasi atthasi navasi nabbe ikyanve banve tiranve chauranve pachanve chhiyanve sattanve atthanve ninyanve'.split(' ');
  const dev = 'एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पंचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे'.split(' ');
  const o = {zero:0, one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9, ten:10, eleven:11, twelve:12, thirteen:13, fourteen:14, fifteen:15, sixteen:16, seventeen:17, eighteen:18, nineteen:19, twenty:20, thirty:30, forty:40, fifty:50, sixty:60, seventy:70, eighty:80, ninety:90, panch:5, chhah:6, chhah_:6, pachaas:50, pachas:50, pachis:25, tis:30, bis:20, 'छः':6, 'पांच':5, 'पचास':50, 'चालिस':40};
  rom.forEach((w, i) => { o[w] = i+1; }); dev.forEach((w, i) => { o[w] = i+1; });
  Object.assign(o, {paintees:35, painteis:35, chalees:40, pachaas:50, sattar:70, assi:80, nabbe:90, tees:30, bis:20});
  return o;
})();
const ORD_DEV = {'हाँ':'haan','हां':'haan','हा':'haan','जी':'ji','नहीं':'nahi','नही':'nahi','नहि':'nahi','कैंसल':'cancel','रद्द':'cancel','कल':'kal','परसों':'parso','परसो':'parso','आज':'aaj','जगह':'jagah','की':'ki','का':'ka','के':'ke','में':'mein','मे':'mein','कर':'kar','करो':'karo','कीजिए':'kijiye','सौ':'sau','हज़ार':'hazaar','हजार':'hazaar','ऑर्डर':'order','आर्डर':'order','ठीक':'theek','है':'hai','तारीख':'tarikh','तारीख़':'tarikh','डिलीवरी':'delivery','क्वांटिटी':'quantity','मात्रा':'quantity','क्या':'kya','कौन':'kaun','कौनसा':'kaunsa','कितना':'kitna','कितने':'kitne','भेजना':'bhejna','डिस्पैच':'dispatch','दिन':'din','बाद':'baad','को':'ko','तक':'tak','वाले':'wale','वाला':'wala','ऑल':'all','सही':'sahi','पक्का':'pakka','रुको':'ruko','रहने':'rehne','छोड़':'chhod','बदल':'badal','बदलो':'badlo','सेव':'save','ओके':'ok','ठीकहै':'theek','पिछला':'pichhla','वापस':'wapas','वापिस':'wapas','बदला':'badla','बदलाव':'badlav','हुआ':'hua','दोबारा':'dobara','दुबारा':'dobara','फिर':'phir','एडवांस':'advance','ऐडवांस':'advance','एडवान्स':'advance','नया':'naya','नई':'nayi','लिए':'liye','से':'se','बोलो':'bolo','बोलिए':'boliye','बोलिये':'boliye'};
// Spellings the speech model produces, compared without the Hindi dot (nukta). "आ" is deliberately not read as yes.
const ORD_HEARD = {'जार':'hazaar', 'हजार':'hazaar', 'सो':'sau', 'पाच':'paanch', 'सतर':'sattar', 'हाजार':'hazaar', 'पाज':'paanch'};
// "advance" is about money, so it is found even misspelt or glued to the next word ("advancedia"): it must never be read as a quantity
const ordMoneySpelling = t => t.replace(/\badva?n[cs]e?(?=\s|$|d)/g, ' advance ').replace(/(एड\u093c?|ऐड\u093c?|ए\u095c|ऐ\u095c)वा(न्|ं|ँ)?[सश]/g, ' advance ');
// How the on-device speech model wrote the billing words in testing. Put right before matching, so a billing sentence is not read as something else
const ORD_MISHEARD = [[/इन\s*व[ॉो](?:इ|ई|य)[सजश]\u093c?/g, ' invoice '], [/पर\s*[सश]ें?[टथ]|पर्[सश]ें?[टथ]/g, ' percent '],
  [/व्?हा[टथ]्?\s*(?:स|से)\s*(?:अक|एक|एप|ऐप|अप)(?![\p{L}\p{M}])/gu, ' whatsapp '], [/मेसेच|मैसेच/g, ' message '], [/तोटल/g, ' total '], [/(?:अडर|अर्दर|और\s*्?\s*(?:दर|गर))(?:्?(?=का|कव))?/g, ' order '], [/अच्टी/g, ' अस्ती '], [/पर्श्थ/g, ' percent '], [/जी\s+(?:एस|अस|ऐस)्?\s*(?:टी|ती)(?![\p{L}\p{M}])/gu, ' gst '], [/प्लस/g, ' plus '], [/बनाव(?![\p{L}\p{M}])/gu, ' banao ']];
const ordFix = text => ORD_MISHEARD.reduce((t, [re, w]) => t.replace(re, w), String(text||'')).replace(/ {2,}/g, ' ').trim();
function ordTok(text){
  let t = String(text||'').toLowerCase().replace(/[०-९]/g, c => '०१२३४५६७८९'.indexOf(c));
  t = t.replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/(\d)\s+(?=\d{3}\b)/g, '$1');
  t = ordFix(t);
  return ordMoneySpelling(t).split(/\s+/).filter(Boolean).map(w => ORD_DEV[w] || ORD_HEARD[w.normalize('NFD').replace(/\u093c/g,'')] || w);
}
// Indian fraction words: dedh sau = 150, dhai sau = 250, sava sau = 125, saade teen sau = 350, paune do sau = 175.
const ordKey = w => String(w||'').normalize('NFD').replace(/\u093C/g, '');      // so ढ़ matches with or without the dot
const ORD_HALF = new Map([['dedh',1.5],['derh',1.5],['deedh',1.5],['डेढ',1.5],['dhai',2.5],['dhaai',2.5],['adhai',2.5],['ढाई',2.5],['अढाई',2.5]].map(([w,v])=>[ordKey(w),v]));
const ORD_PART = new Map([['sava',0.25],['sawa',0.25],['सवा',0.25],['saade',0.5],['sade',0.5],['sadhe',0.5],['saadhe',0.5],['साढे',0.5],['paune',-0.25],['pone',-0.25],['पौने',-0.25]].map(([w,v])=>[ordKey(w),v]));
const ordBig = w => w==='sau' || w==='hundred' || w==='hazaar' || w==='hajar' || w==='thousand';
function ordFrac(tk, i){      // the multiplier before "sau" or "hazaar", or null
  const w = ordKey(tk[i]);
  if (ORD_HALF.has(w)) return ordBig(tk[i+1]) ? {v:ORD_HALF.get(w), next:i+1} : null;
  if (!ORD_PART.has(w)) return null;
  if (ordBig(tk[i+1])) return {v:1+ORD_PART.get(w), next:i+1};
  const base = /^\d+$/.test(tk[i+1]||'') ? +tk[i+1] : ORD_NUMW[tk[i+1]];
  return base!==undefined && ordBig(tk[i+2]) ? {v:base+ORD_PART.get(w), next:i+2} : null;
}
function ordWNum(tk, i){      // reads one number starting at token i: "150", "ek sau pachaas", "do sau", "hazaar"
  let total = 0, cur = 0, used = false, k = i;
  const fr = ordFrac(tk, i); if (fr){ cur = fr.v; used = true; k = fr.next; i = fr.next; }
  for (; k < tk.length; k++){
    const w = tk[k], nx = tk[k+1];
    if (k>i && ordFrac(tk, k)) break;      // a new fraction starts the next number
    if (w==='sau' || w==='hundred'){ cur = (cur||1)*100; used = true; }
    else if (w==='hazaar' || w==='hajar' || w==='thousand'){ total += (cur||1)*1000; cur = 0; used = true; }
    else if (/^\d+$/.test(w) && !used){ cur = +w; used = true; }
    else if (ORD_NUMW[w]!==undefined && cur%100===0 && !/^\d+$/.test(w)){
      if ((w==='do' || w==='दो') && !used && !(nx==='sau' || nx==='hazaar')) break;
      if ((w==='ek' || w==='एक') && !used && !(nx==='sau' || nx==='hazaar')) break;       // "ek order" means "an order", not 1
      cur += ORD_NUMW[w]; used = true;
    } else break;
  }
  return used ? {v:total+cur, next:k} : null;
}
function ordNums(tk){ const out = []; for (let i = 0; i < tk.length;){ const r = ordWNum(tk, i); if (r){ out.push({v:r.v, i, j:r.next}); i = r.next; } else i++; } return out; }

// ---- Dates from words ----
function ordDate(tk){
  const today = ordToday(), nums = ordNums(tk);
  for (let i = 0; i < tk.length; i++){
    const w = tk[i];
    if (w==='aaj' || w==='today') return {iso:today, i, j:i+1};
    if (w==='kal' || w==='tomorrow') return {iso:ordAdd(today, 1), i, j:i+1};
    if (w==='parso') return {iso:ordAdd(today, 2), i, j:i+1};
    if (ORD_WD[w]!==undefined){ let n = (ORD_WD[w] - ordDow(today) + 7) % 7 || 7; return {iso:ordAdd(today, n), i, j:i+1}; }
  }
  for (const n of nums){ if (tk[n.j]==='din' && tk[n.j+1]==='baad') return {iso:ordAdd(today, n.v), i:n.i, j:n.j+2}; }
  for (const n of nums){
    if (n.v < 1 || n.v > 31) continue;
    const before = ORD_MWORDS[tk[n.i-1]], after = ORD_MWORDS[tk[n.j]], mo = after || before;
    if (mo){
      const [ty, tm] = today.split('-').map(Number); let y = ty, iso = y+'-'+String(mo).padStart(2,'0')+'-'+String(n.v).padStart(2,'0');
      if (iso < today){ y++; iso = y+'-'+String(mo).padStart(2,'0')+'-'+String(n.v).padStart(2,'0'); }
      return {iso, i:Math.min(n.i, before ? n.i-1 : n.i), j:Math.max(n.j, after ? n.j+1 : n.j)};
    }
    if (/^(tarikh|tak|ko|date)$/.test(tk[n.j]||'') && !/^\d{3,}$/.test(String(n.v))){
      let [y, m] = today.split('-').map(Number), iso = y+'-'+String(m).padStart(2,'0')+'-'+String(n.v).padStart(2,'0');
      if (iso < today){ m++; if (m>12){ m = 1; y++; } iso = y+'-'+String(m).padStart(2,'0')+'-'+String(n.v).padStart(2,'0'); }
      return {iso, i:n.i, j:n.j+1};
    }
  }
  return null;
}

// ---- Orders ----
function ordSeed(){   // adds three made-up orders to the "Customer orders" tracker (creating it if needed)
  const t = ordToday(); let d = ordTrk();
  if (!d){ const tp = wsTemplates().find(x => x.name==='Customer orders'); d = {id:uid(), title:tp.name, props:tp.props, rows:[], views:[]};
    tp.views.forEach(v => d.views.push({id:uid(), name:v[0].toUpperCase()+v.slice(1), type:v, filters:[], sort:{p:'',dir:'asc'}, group:'', dateP:''})); db.dbs = db.dbs || []; db.dbs.unshift(d); }
  const pid = n => d.props.find(p => p.name===n).id;
  [['Gyan Deep School','Uniform','Navy',120,1],['Gyan Deep School','Uniform','Grey',80,4],['Metro Retail','Shirt','White',300,2]].forEach(([b,i,c,q,n]) => wsRowAdd(d, {[pid('Buyer')]:b, [pid('Item')]:i, [pid('Colour')]:c, [pid('Quantity')]:q, [pid('Due date')]:ordAdd(t,n), [pid('Status')]:'New'}));
  ordStore().hist = []; save();
}
const ordById = id => ordStore().list.find(x => x.id===id);
const ordName = o => [o.buyer, o.colour, o.item.toLowerCase()].filter(Boolean).join(' ');
function ordFind(str, tk){
  const L = ordStore().list, has = (o, k) => (o.al[k]||[o[k].toLowerCase()]).some(a => str.includes(a.toLowerCase()));
  const idm = str.match(/(?:ord[- ]?|order\s*(?:number|no|nambar)?\s*)(\d{3})/), pick = L.filter(o => idm && o.id.endsWith(idm[1]));
  if (pick.length === 1) return pick;
  let c = L.filter(o => has(o,'buyer'));
  if (!c.length) c = L.filter(o => has(o,'colour') || has(o,'item'));
  if (c.length > 1){ const byC = c.filter(o => has(o,'colour')); if (byC.length) c = byC; }
  if (c.length > 1){ const byI = c.filter(o => has(o,'item')); if (byI.length) c = byI; }
  return c;
}

// ---- The conversation: one function takes what was said and returns what to say back ----
const ORD_YES = /^(haan|han|haa|ha|haanji|yes|yeah|yep|ok|okay|theek|thik|sahi|correct|confirm|save|pakka|ji)$/;
const ORD_NO = /^(nahi|nahin|nai|no|nope|cancel|ruko|stop|rehne|chhod|chhodo|mat)$/;
const ORD_QW = /^(kya|kaun|kaunse|kaunsa|which|what|kitne|kitna|due|dispatch|jana|jaana|bhejna|bhejne|deliver)$/;
const ORD_FIELD = {qty:'quantity', due:'delivery', status:'status', advance:'advance', total:'order total', terms:'payment terms'};
const ordVal = (field, v) => field==='due' ? ordFmt(v) : field==='advance' ? '₹'+v : field==='total' ? (v ? '₹'+v : ordT('not set', 'darj nahi')) : field==='terms' ? (v==='' ? ordT('not set', 'darj nahi') : ordTermsText(v)) : v;
const ordBit = c => c.field==='new' ? ordT('new order added', 'naya order juda') : ORD_FIELD[c.field]+' '+ordVal(c.field, c.old)+ordT(' to ', ' se ')+ordVal(c.field, c.nw);
const ordNowIs = c => ORD_FIELD[c.field]+ordT(' is now ', ' ab ')+ordVal(c.field, c.nw)+ordT('', ' hai');

// ---- Advance money by voice. Money is never guessed: "received" adds, "total ... kar do" replaces, anything else is asked ----
const ORD_GOT = /\b(diya|diye|mila|mile|aaya|aaye|aya|jama|received|paid|aa gaya|aa gya|aa gayi|mil gaya)\b|दिया|दिए|मिला|मिले|आया|आए|आ गया|आ गई|मिल गया|जमा/;
const ORD_SET = /\btotal\b|\b(kar do|kardo|karo|set|change|update)\b|कुल|टोटल/;
const ordMoneyWord = str => /\badvance\b/.test(str);
function ordMoneyNums(tk){      // the amounts in a sentence, leaving out an order number and a date
  const str = tk.join(' ').replace(/\b(ord|order( number| no)?) ?\d{3}\b/g, 'order'), rest = str.split(' '), d = ordDate(rest);
  return ordNums(rest.map((w,i) => d && i>=d.i && i<d.j ? '_' : w)).filter(n => n.v>0).map(n => n.v);
}
function ordMoneyMode(str){ return /\btotal\b|कुल|टोटल/.test(str) ? 'set' : ORD_GOT.test(str) ? 'add' : ORD_SET.test(str) ? 'set' : null; }
function ordMoneyChange(tk, o){
  const str = tk.join(' '), nums = ordMoneyNums(tk), mode = ordMoneyMode(str);
  if (nums.length!==1 || !mode) return null;
  return {field:'advance', old:o.advance, nw:mode==='add' ? o.advance+nums[0] : nums[0], add:mode==='add'};
}
function ordMoneyHelp(){ return ordT('Say one amount, as "2000 advance received" to add it, or "total advance 5000" to replace the total.', 'Ek hi rakam boliye: jodne ke liye "2000 advance mila", ya total badalne ke liye "total advance 5000 kar do".'); }
function ordMoneyAnswer(str, tk){
  const found = ordFind(str, tk), list = found.length ? found : ordStore().list.filter(o => o.advance>0);
  if (!list.length) return ordT('No advance is recorded.', 'Abhi koi advance darj nahi hai.');
  return list.map(o => ordName(o)+' ('+o.id+'): advance ₹'+o.advance).join('; ')+'.';
}

// ---- Payments: each buyer has terms (cash, 7, 15, 30, 45 or 60 days). After delivery the app sets the reminder itself; sending stays with the owner ----
const ORD_TERMS = [0, 7, 15, 30, 45, 60];
const ordTermsText = v => v===0 ? 'cash' : v+' days';
const ORD_PAYWORD = /\bpayment\b|पेमेंट|भुगतान/;
const ORD_TOTALWORD = /\b(bill|amount|rakam|keemat|price)\b|बिल|रकम|क़ीमत|कीमत|अमाउंट/;
const ORD_TERMWORD = /\b(term|terms|udhaar|credit|cash|nakad)\b|टर्म|उधार|कैश|नकद|नक़द/;
function ordPayKind(str){
  if (ordMoneyWord(str)) return null;                    // "advance" has its own rules
  if (ORD_TERMWORD.test(str) || (ORD_PAYWORD.test(str) && /\b(din|days?)\b/.test(str))) return 'terms';
  if (ORD_TOTALWORD.test(str)) return 'total';
  // "total 70000" is the order's value; "total quantity 200" stays a quantity change
  if (/\btotal\b|टोटल|कुल/.test(str) && !/\b(quantity|qty|piece|pieces|pcs|jagah)\b|पीस|मात्रा|क्वांटिटी|जगह/.test(str) && (/\d{4,}|\b(hazaar|hazar|lakh|rupaye|rupees|rs)\b|₹|हज़ार|हजार|लाख|रुपय/.test(str))) return 'total';
  // "total ... hai" with the amount lost in hearing: ask for the amount, not for a quantity or date
  if (/\btotal\b|टोटल/.test(str) && !/\b(quantity|qty|piece|pieces|pcs|jagah|kitna|kitne|kya|what|how)\b|पीस|जगह|कितन|क्या/.test(str) && !ordNums(str.split(' ')).length) return 'total';
  return ORD_PAYWORD.test(str) && ORD_GOT.test(str) ? 'received' : null;
}
function ordTermsSaid(str, tk){      // only these terms are accepted; anything else is asked for again
  if (/\b(cash|nakad)\b|कैश|नकद|नक़द/.test(str)) return 0;
  const nums = ordMoneyNums(tk);
  return nums.length===1 && ORD_TERMS.includes(nums[0]) ? nums[0] : null;
}
function ordPayChange(kind, tk, o){
  const str = tk.join(' '), nums = ordMoneyNums(tk);
  if (kind==='terms'){ const v = ordTermsSaid(str, tk); return v===null || v===o.terms ? null : {field:'terms', old:o.terms, nw:v}; }
  if (kind==='total') return nums.length===1 && nums[0]!==o.total ? {field:'total', old:o.total, nw:nums[0]} : null;
  if (nums.length===1) return {field:'advance', old:o.advance, nw:o.advance+nums[0], add:true};
  return !nums.length && o.total>o.advance ? {field:'advance', old:o.advance, nw:o.total} : null;     // "payment aa gaya": the whole balance
}
function ordPayHelp(kind){
  if (kind==='terms') return ordT('Say one payment term: cash, 7, 15, 30, 45 or 60 days.', 'Payment term boliye: cash, 7, 15, 30, 45 ya 60 din.');
  if (kind==='total') return ordT('Say one amount, as "order amount 60000".', 'Ek rakam boliye, jaise "order ka amount 60000".');
  return ordT('Say the amount received. For "payment received" in full, the order total must be set first.', 'Mili hui rakam boliye. Poora "payment aa gaya" ke liye pehle order ka amount darj karein.');
}
const ordBalance = o => Math.max(0, o.total - o.advance);
const ordPayTag = o => 'pay:'+o.rowId;
const ordPayDay = o => ordAdd(o.deliveredOn || ordToday(), o.terms);
function ordPaySync(o){       // keeps exactly one open payment reminder per delivered, unpaid order, and returns what to say about it
  const had = db.tasks.some(t => t.qid===ordPayTag(o) && !t.done);
  db.tasks = db.tasks.filter(t => !(t.qid===ordPayTag(o) && !t.done));
  if (o.status!=='Delivered') return '';
  if (!o.total) return ordT(' Say the order amount, then I can set the payment reminder.', ' Order ka amount batayiye, tab payment reminder lagega.');
  if (!ordBalance(o)) return had ? ordT(' Fully paid, so the payment reminder is closed.', ' Poora payment ho gaya, reminder band kar diya.') : '';
  if (o.terms==='') ORD.termFor = o.rowId;     // the next bare "30 din" answers this question
  if (o.terms==='') return ordT(' Balance ₹'+ordBalance(o)+'. Say the payment term: cash, 7, 15, 30, 45 or 60 days.', ' Baaki ₹'+ordBalance(o)+'. Payment term boliye: cash, 7, 15, 30, 45 ya 60 din.');
  const day = ordPayDay(o), [y,m,d] = day.split('-').map(Number);
  addReminderTask({task:'Payment ₹'+ordBalance(o)+' · '+o.buyer+' · '+o.id+' ('+ordTermsText(o.terms)+')', due:new Date(y, m-1, d, ORD_REMIND_HOUR).toISOString(), repeat:''}, 'Payment', ordPayTag(o));
  ORD.note = {id:o.id, text:ordPayText(o)};
  return ordT(' Balance ₹'+ordBalance(o)+'. Payment reminder set for '+ordFmt(day)+'; the message draft is on the screen.', ' Baaki ₹'+ordBalance(o)+'. Payment reminder '+ordFmt(day)+' ko laga diya; message ka draft screen par hai.');
}
function ordPayText(o){
  const when = o.terms==='' || !o.deliveredOn ? '' : o.terms===0 ? '\nPayment delivery par cash tha.' : '\nPayment ki tarikh: '+ordFmt(ordPayDay(o))+'.';
  const upi = typeof gstUpiLink==='function' ? gstUpiLink(ordBalance(o), o.id) : '';
  return 'Namaste '+o.buyer+' ji,\nOrder '+o.id+' ('+o.qty+' '+[o.colour, o.item].filter(Boolean).join(' ').toLowerCase()+') ka ₹'+ordBalance(o)+' payment baaki hai.'+when+(upi ? '\nUPI se bhejne ke liye: '+upi : '')+'\nDhanyavaad.';
}
const ORD_PAYASK = str => ORD_PAYWORD.test(str) && /\b(baaki|baki|pending|kiska|kisne|kaun|due|late)\b|बाकी|बाक़ी|किसका|किसने|कौन/.test(str);
function ordPayAnswer(){
  const today = ordToday(), due = ordStore().list.filter(o => o.status==='Delivered' && ordBalance(o)>0);
  if (!due.length) return ordT('No payment is pending on delivered orders with a recorded amount.', 'Delivered orders mein, jinka amount darj hai, koi payment baaki nahi hai.');
  const line = o => o.buyer+' ('+o.id+') ₹'+ordBalance(o)+(o.terms==='' ? ordT(', term not set', ', term darj nahi') : ', '+ordFmt(ordPayDay(o))+(ordPayDay(o)<today ? ordT(', overdue', ', tarikh nikal gayi') : ''));
  return ordT('Payments pending: ', 'Baaki payment: ')+due.map(line).join('; ')+ordT('. Total ₹', '. Kul ₹')+due.reduce((sum,o) => sum+ordBalance(o), 0)+'.';
}

// ---- Vendors: what the owner has to pay. Bills live in the "Vendor bills" tracker; every entry waits for yes ----
const VEN_TITLE = 'Vendor bills';
const VEN_COLS = [['Vendor','title'], ['Amount (₹)','number'], ['Paid (₹)','number'], ['Bill date','date'], ['Pay by','date'], ['Payment terms','text']];
const VEN_WORD = /\b(vendor|vendors|supplier|suppliers)\b|वेंडर|वेन्डर|सप्लायर|विक्रेता/;
const VEN_PAID = /\b(diya|diye|de diya|kar diya|paid|chuka|chukaya|bheja)\b|दिया|दिए|चुका|भेजा/;
const VEN_ASK = /\b(baaki|baki|pending|kisko|kis|kaun|kitna|dena hai|due|late)\b|बाकी|बाक़ी|किसको|किस|कौन|कितना|देना है/;
const venTrk = () => (db.dbs||[]).find(d => d.title===VEN_TITLE);
function venList(){
  const d = venTrk(); if (!d) return [];
  const col = n => (d.props.find(p => p.name===n)||{}).id;
  return d.rows.map((r,k) => ({id:'BILL-'+(201+k), rowId:r.id, vendor:String(r.vals[col('Vendor')]||'').trim(), amount:parseInt(r.vals[col('Amount (₹)')],10)||0,
    paid:parseInt(r.vals[col('Paid (₹)')],10)||0, tax:parseInt(r.vals[col('GST (₹)')],10)||0, billDate:String(r.vals[col('Bill date')]||''), payBy:String(r.vals[col('Pay by')]||'')})).filter(b => b.vendor && b.amount>0);
}
const venBalance = b => Math.max(0, b.amount - b.paid);
const venOpen = () => venList().filter(b => venBalance(b)>0).sort((a,b) => a.payBy<b.payBy?-1:1);
const venBook = () => { const o = ordStore(); return o.venTerms = o.venTerms || {}; };
const venNames = () => { const n = venList().map(b => b.vendor); if (typeof gstStore==='function') Object.keys(gstStore().vendors).forEach(k => { if (!n.some(x => x.toLowerCase()===k)) n.push(ordTitle(k)); }); return [...new Set(n)]; };      // vendors with a bill, and vendors saved in the GST panel
const venKnown = str => venNames().sort((a,b) => b.length-a.length).find(n => (' '+str+' ').includes(' '+n.toLowerCase()+' ')) || null;
const venAbout = str => VEN_WORD.test(str) || !!venKnown(str);
function venSaid(tk){        // amounts and the term are told apart: a number followed by "din" is the term
  const str = tk.join(' '), d = ordDate(tk), g = typeof gstOn==='function' && gstOn() ? gstSaid(tk) : {rate:null, extra:false, rest:tk}, rest = g.rest.map((w,i) => d && i>=d.i && i<d.j ? '_' : w), nums = ordNums(rest).filter(n => n.v>0);
  const days = nums.filter(n => /^(din|days?)$/.test(rest[n.j]||'') || /^दिन/.test(rest[n.j]||''));
  const amounts = nums.filter(n => !days.includes(n)).map(n => n.v);
  const terms = /\b(cash|nakad)\b|कैश|नकद|नक़द/.test(str) ? 0 : days.length===1 && ORD_TERMS.includes(days[0].v) ? days[0].v : null;
  return {amounts, terms, badTerm:days.length>0 && terms===null, date:d ? d.iso : null, gst:g.none ? {none:true, rate:null} : g.rate===null ? {} : {rate:g.rate, extra:g.extra, none:false, ...(g.inter ? {inter:true} : {})}};
}
function venName(str, tk, asked){
  const known = venKnown(str); if (known) return known;
  const skip = /^(vendor|vendors|supplier|suppliers|वेंडर|वेन्डर|सप्लायर|naya|new|ka|ke|ki|ko|se|ne|bill|बिल|hai|है|ji|naam)$/;
  if (asked){ const words = tk.filter(w => !skip.test(w)).slice(0, 4); return words.length ? ordTitle(words.join(' ')) : null; }
  const at = tk.findIndex(w => VEN_WORD.test(w)); if (at<0) return null;
  const words = [];
  for (let i = at+1; i < tk.length && words.length<4; i++){
    if (/^(ka|ke|ki|ko|se|ne|bill|बिल|payment|पेमेंट)$/.test(tk[i]) || ordNums([tk[i]]).length) break;
    if (!skip.test(tk[i])) words.push(tk[i]);
  }
  return words.length ? ordTitle(words.join(' ')) : null;
}
const venDraftText = n => n.vendor+', ₹'+n.amount+', '+ordTermsText(n.terms)+', bill '+ordFmt(n.billDate)+', '+ordT('pay by ', 'payment tarikh ')+ordFmt(typeof gstOn==='function' && gstOn() ? gstPayBy(n) : ordAdd(n.billDate, n.terms))+(typeof gstOn==='function' && gstOn() ? gstDraftText(n)+gstUdyamWarn(n) : '');
function venDraftNext(draft){
  if (draft.vendor && draft.terms===undefined && venBook()[draft.vendor.toLowerCase()]!==undefined) draft.terms = venBook()[draft.vendor.toLowerCase()];
  const asks = {vendor:ordT('What is the vendor name?', 'Vendor ka naam boliye.'), amount:ordT('What is the bill amount?', 'Bill ki rakam boliye.'), terms:ordPayHelp('terms')};
  const missing = Object.keys(asks).find(k => draft[k]===undefined || draft[k]===null);
  if (missing){ ORD.ven = {draft, asked:missing}; return asks[missing]; }
  ORD.ven = {add:draft};
  return ordT('New vendor bill: '+venDraftText(draft)+'. Save it?', 'Naya vendor bill: '+venDraftText(draft)+'. Save kar doon?');
}
function venSync(bill){      // one open reminder per unpaid bill, on its pay-by day
  db.tasks = db.tasks.filter(t => !(t.qid==='ven:'+bill.rowId && !t.done));
  if (!venBalance(bill)) return;
  const [y,m,d] = bill.payBy.split('-').map(Number);
  addReminderTask({task:'Vendor payment ₹'+venBalance(bill)+' · '+bill.vendor+' · '+bill.id, due:new Date(y, m-1, d, ORD_REMIND_HOUR).toISOString(), repeat:''}, 'Vendor', 'ven:'+bill.rowId);
}
function venAdd(n){
  let d = venTrk();
  if (!d){ d = {id:uid(), title:VEN_TITLE, props:VEN_COLS.map(c => mkProp(c[0], c[1])), rows:[], views:[{id:uid(), name:'Table', type:'table', filters:[], sort:{p:'',dir:'asc'}, group:'', dateP:''}]}; db.dbs = db.dbs || []; db.dbs.push(d); }
  const col = name => d.props.find(p => p.name===name).id;
  if (typeof gstOn==='function' && gstOn()) gstRemember(n);
  const a = typeof gstOn==='function' && gstOn() && n.rate!==undefined ? gstAmounts(n) : null, g = a && a.rate!==null ? a : null;
  if (g) [['GST rate (%)','number'], ['Taxable (₹)','number'], ['GST (₹)','number']].forEach(c => { if (!d.props.some(p => p.name===c[0])) d.props.push(mkProp(c[0], c[1])); });
  wsRowAdd(d, {[col('Vendor')]:n.vendor, [col('Amount (₹)')]:g ? g.total : n.amount, [col('Bill date')]:n.billDate, [col('Pay by')]:typeof gstOn==='function' && gstOn() ? gstPayBy(n) : ordAdd(n.billDate, n.terms), [col('Payment terms')]:ordTermsText(n.terms), ...(g ? {[col('GST rate (%)')]:g.rate, [col('Taxable (₹)')]:g.taxable, [col('GST (₹)')]:g.tax} : {})});
  venBook()[n.vendor.toLowerCase()] = n.terms;
  const bill = venList().at(-1); venSync(bill); save();
  return bill;
}
function venPay(bill, amount){
  const d = venTrk(), row = d.rows.find(r => r.id===bill.rowId);
  let col = d.props.find(p => p.name==='Paid (₹)'); row.vals[col.id] = bill.paid + amount;
  const now = venList().find(b => b.rowId===bill.rowId); venSync(now); save();
  return now;
}
function venDues(){
  const today = ordToday(), open = venOpen();
  if (!open.length) return ordT('Nothing is pending to any vendor.', 'Kisi vendor ka payment baaki nahi hai.');
  return ordT('To pay: ', 'Dena hai: ')+open.map(b => b.vendor+' ('+b.id+') ₹'+venBalance(b)+', '+ordFmt(b.payBy)+(b.payBy<today ? ordT(', overdue', ', tarikh nikal gayi') : '')).join('; ')+ordT('. Total ₹', '. Kul ₹')+open.reduce((sum,b) => sum+venBalance(b), 0)+'.';
}
function venTurn(str, tk){       // while a new bill is being filled in, or a bill or payment waits for yes
  const v = ORD.ven, said = venSaid(tk), no = (typeof gstOn==='function' && gstOn() ? gstSaid(tk).rest : tk).some(w => ORD_NO.test(w)), yes = tk.some(w => ORD_YES.test(w)) || /\bkar do\b|कर दो/.test(str);
  if (v.gst) return gstTurn(v.gst, yes, no);
  if (v.sale) return gstSaleTurn(v.sale, tk, yes, no);
  if (v.draft){
    if (no){ ORD.ven = null; return ordT('Okay, dropped. Nothing was saved.', 'Theek hai, chhod diya. Kuch save nahi hua.'); }
    const next = {...v.draft};
    if (v.asked==='vendor') next.vendor = venName(str, tk, true);
    if (v.asked==='amount' && said.amounts.length===1) next.amount = said.amounts[0];
    if (said.terms!==null) next.terms = said.terms;
    return venDraftNext({...next, ...said.gst});
  }
  if (v.add && (said.amounts.length===1 || said.terms!==null || said.gst.rate!==undefined)){   // "bina GST" is a correction too      // a correction before saving
    return venDraftNext({...v.add, ...(said.amounts.length===1 ? {amount:said.amounts[0]} : {}), ...(said.terms!==null ? {terms:said.terms} : {}), ...said.gst});
  }
  if (v.pay && said.amounts.length===1){
    const bill = venList().find(b => b.rowId===v.pay.rowId);
    if (said.amounts[0]>venBalance(bill)) return ordT('That is more than the balance ₹'+venBalance(bill)+'.', 'Yeh baaki ₹'+venBalance(bill)+' se zyada hai.');
    ORD.ven = {pay:{...v.pay, amount:said.amounts[0]}}; return venPayProposal(bill, said.amounts[0]);
  }
  if (no){ ORD.ven = null; return ordT('Cancelled. Nothing was saved.', 'Cancel kar diya. Kuch save nahi hua.'); }
  if (!yes) return ordT('Say yes to save, or no to cancel.', 'Save ke liye haan, ya cancel ke liye nahi boliye.');
  ORD.ven = null;
  if (v.add){ const bill = venAdd(v.add); return ordT('Saved. '+bill.id+', '+bill.vendor+' ₹'+bill.amount+'. Payment reminder set for '+ordFmt(bill.payBy)+'.', 'Save ho gaya. '+bill.id+', '+bill.vendor+' ₹'+bill.amount+'. Payment reminder '+ordFmt(bill.payBy)+' ko laga diya.'); }
  const now = venPay(venList().find(b => b.rowId===v.pay.rowId), v.pay.amount);
  return venBalance(now) ? ordT('Saved. Balance ₹'+venBalance(now)+' to '+now.vendor+'; the reminder stays on '+ordFmt(now.payBy)+'.', 'Save ho gaya. '+now.vendor+' ka baaki ₹'+venBalance(now)+'; reminder '+ordFmt(now.payBy)+' ka hi rahega.')
    : ordT('Saved. '+now.vendor+' is fully paid, so the reminder is closed.', 'Save ho gaya. '+now.vendor+' ka poora payment ho gaya, reminder band kar diya.');
}
const venPayProposal = (bill, amount) => ordT('Payment to '+bill.vendor+', '+bill.id+': ₹'+amount+'. Balance will be ₹'+(venBalance(bill)-amount)+'. Save it?', bill.vendor+' ko payment, '+bill.id+': ₹'+amount+'. Baaki ₹'+(venBalance(bill)-amount)+' rahega. Save kar doon?');
function venHandle(str, tk){
  const said = venSaid(tk), isBill = /\bbill\b|बिल/.test(str), payWord = ORD_PAYWORD.test(str) || /\b(paise|paisa)\b|पैसे|पैसा/.test(str);
  if (typeof gstOn==='function' && gstOn()){ const done = gstHandle(str); if (done) return done; }
  if (VEN_ASK.test(str) && !said.amounts.length) return venDues();
  if (said.badTerm) return ordPayHelp('terms');
  if (VEN_PAID.test(str) && (payWord || said.amounts.length) && !/\bnaya\b|नया/.test(str) && (!isBill || /\b(chuka|paid)\b|चुका/.test(str) || payWord)){
    const name = venKnown(str), bills = venOpen().filter(b => !name || b.vendor===name), picked = bills.filter(b => str.includes(b.id.toLowerCase().replace('-',' ')));
    const list = picked.length ? picked : bills;
    if (!name && list.length!==1) return ordT('Which vendor? Say the name.', 'Kaunse vendor ko? Naam boliye.');
    if (!list.length) return ordT('No unpaid bill for '+(name||'that vendor')+'.', (name||'Us vendor')+' ka koi bill baaki nahi hai.');
    if (list.length>1) return ordT('There are '+list.length+' unpaid bills: '+list.map(b => b.id+' ₹'+venBalance(b)).join(', ')+'. Say it again with the bill number.', list.length+' bill baaki hain: '+list.map(b => b.id+' ₹'+venBalance(b)).join(', ')+'. Bill number ke saath dobara boliye.');
    const bill = list[0], bare = tk.join(' ').replace(/\bbill \d{3}\b/g,'bill'), amounts = venSaid(bare.split(' ')).amounts;
    if (amounts.length>1) return ordT('Say one amount.', 'Ek hi rakam boliye.');
    const amount = amounts.length ? amounts[0] : venBalance(bill);      // no amount said: the whole balance, read back before saving
    if (amount>venBalance(bill)) return ordT('That is more than the balance ₹'+venBalance(bill)+'.', 'Yeh baaki ₹'+venBalance(bill)+' se zyada hai.');
    ORD.ven = {pay:{rowId:bill.rowId, amount}}; return venPayProposal(bill, amount);
  }
  if (isBill || /\bnaya\b|नया/.test(str)){
    const draft = {billDate:said.date && said.date<=ordToday() ? said.date : ordToday()};
    const name = venName(str, tk, false); if (name) draft.vendor = name;
    if (said.amounts.length===1) draft.amount = said.amounts[0];
    if (said.terms!==null) draft.terms = said.terms;
    return venDraftNext({...draft, ...said.gst});
  }
  return ordT('For vendors say: "vendor Gupta Traders bill 25000, 30 days", "Gupta Traders payment 10000 paid", or "which vendor do I have to pay".', 'Vendor ke liye boliye: "vendor Gupta Traders ka 25000 ka bill, 30 din", "Gupta Traders ko 10000 payment diya", ya "kis vendor ko payment dena hai".');
}
function venCard(){
  const open = venOpen();
  return open.length ? '<div class="card"><h3>Vendor payments to make</h3>'+open.map(b => '<div class="row"><span>'+esc(b.vendor)+' · '+b.id+' · ₹'+venBalance(b)+' · pay by '+ordFmt(b.payBy)+(b.payBy<ordToday()?' · overdue':'')+'</span></div>').join('')+'</div>' : '';
}

// ---- "what is late?" and "how much work is left?" ----
const ORD_LATE = /\b(late|overdue|delayed|der)\b|लेट|देरी/;
const ORD_LEFT = /\b(baaki|baki|pending|summary|hisaab|hisab|kitna kaam)\b|बाकी|बाक़ी|हिसाब|कितना काम/;
function ordSummary(str){
  const today = ordToday(), open = ordStore().list.filter(o => o.status!=='Delivered'), late = open.filter(o => o.due<today);
  const line = o => ordName(o)+', '+o.qty+', '+ordFmt(o.due);
  if (ORD_LATE.test(str)) return late.length ? ordT(late.length+' late: ', late.length+' order late hain: ')+late.map(line).join('; ')+'.' : ordT('No order is late.', 'Koi order late nahi hai.');
  if (!open.length) return ordT('No work is pending.', 'Koi kaam baaki nahi hai.');
  const pieces = open.reduce((sum,o) => sum+o.qty, 0), ready = open.filter(o => o.status==='Ready').length, next = [...open].sort((a,b) => a.due<b.due?-1:1)[0];
  return ordT(open.length+' orders are open, '+pieces+' pieces. '+ready+' ready, '+late.length+' late. Earliest: '+line(next)+'.',
    open.length+' order baaki hain, kul '+pieces+' piece. '+ready+' ready, '+late.length+' late. Sabse pehle: '+line(next)+'.');
}

// ---- Order status by voice: "Metro ka order bhej diya" ----
const ORD_STATUS = [
  ['Delivered', /\b(bhej diya|bhej di|bhej diye|de diya|delivered|dispatched|deliver ho gaya|dispatch ho gaya)\b|भेज (दिया|दी|दिए)|दे दिया|(डिलीवर|deliver|dispatch) हो/],
  ['Ready', /\b(ready|taiyar|taiyaar|tayyar)\b|तैयार|रेडी/],
  ['In production', /\b(production|ban raha|ban rahi|ban rahe)\b|प्रोडक्शन|बन रह/]];
function ordStatusOf(str){      // a statement only: "kaun se order ready hain?" is a question
  if (/\b(kya|kaun|kaunse|kaunsa|which|what|kitne|kitna)\b|कौन/.test(str)) return null;
  const hit = ORD_STATUS.find(x => x[1].test(str));
  return hit ? hit[0] : null;
}
function ordProposal(o, ch){
  const bits = ch.map(ordBit);
  return ordT(o.buyer+', '+[o.colour, o.item].filter(Boolean).join(' ').toLowerCase()+', '+o.id+'. '+bits.join('. ')+'. Save it?', o.buyer+' ka '+[o.colour, o.item].filter(Boolean).join(' ').toLowerCase()+' order, '+o.id+'. '+bits.join('. ')+'. Save kar doon?');
}
function ordReadChanges(tk, o, wantDate){     // finds the new quantity, date or status in what was said
  if (ordMoneyWord(tk.join(' '))){ const m = ordMoneyChange(tk, o); return m && m.nw!==m.old ? [m] : []; }
  const kind = ordPayKind(tk.join(' '));
  if (kind){ const c = ordPayChange(kind, tk, o); return c ? [c] : []; }
  const status = ordStatusOf(tk.join(' '));   // a status sentence changes only the status: an order number in it is not a quantity
  if (status) return status===o.status ? [] : [{field:'status', old:o.status, nw:status}];
  if (tk.some(w => /^(plus|percent|gst|invoice|%)$/.test(w))) return [];     // a billing sentence never changes the quantity
  const ch = [], d = ordDate(tk), kw = tk.some(w => /^(delivery|dispatch|due|date|tarikh|deliver|bhejna)$/.test(w));
  const rest = tk.map((w,i) => d && i>=d.i && i<d.j ? '_' : w), nums = ordNums(rest);
  let nw = null; const ij = rest.indexOf('jagah');
  if (ij > 0){ const a = nums.find(n => n.i>ij); if (a) nw = a.v; }
  if (nw===null){ const a = nums.find(n => rest[n.i-1]==='to'); if (a) nw = a.v; }     // English: "from 120 to 150", "change it to 150"
  if (nw===null){ const a = nums.find(n => /^(kar|karo|kardo|kijiye|ho|rakh|badal|set|chahiye)$/.test(rest[n.j]||'') || /^(quantity|qty|ab|new|naya|nayi)$/.test(rest[n.i-1]||'')); if (a) nw = a.v; }
  if (nw===null && nums.length===1 && nums[0].v>=2 && !(d && kw && !rest.some(w=>/^(quantity|qty|pieces|piece|units|unit)$/.test(w)) && !rest.includes('jagah'))) nw = nums[0].v;
  if (nw!==null && nw>0 && !wantDate) ch.push({field:'qty', old:o.qty, nw});
  if (d && (kw || ch.length===0 || wantDate) && d.iso!==o.due) ch.push({field:'due', old:o.due, nw:d.iso});
  if (nw!==null && wantDate && !d && nums.length) ch.push({field:'qty', old:o.qty, nw});
  return ch;
}
function ordDueAnswer(tk){
  const d = ordDate(tk), L = ordStore().list, today = ordToday();
  const line = o => o.buyer+' '+[o.colour, o.item].filter(Boolean).join(' ').toLowerCase()+', '+o.qty;
  if (d){
    const hit = L.filter(o => o.due===d.iso && o.status!=='Delivered'), rel = d.iso===today ? ordT('Today','Aaj') : d.iso===ordAdd(today,1) ? ordT('Tomorrow','Kal') : '', when = rel ? rel+' ('+ordFmt(d.iso)+')' : ordFmt(d.iso);
    return hit.length ? ordT(when+': '+hit.map(line).join('; ')+'.', when+' ko: '+hit.map(line).join('; ')+'.') : ordT('Nothing is due on '+when+'.', when+' ko kuch dispatch nahi karna hai.');
  }
  const up = L.filter(o => o.due>=today && o.status!=='Delivered').sort((a,b) => a.due<b.due?-1:1);
  return up.length ? ordT('Coming up: '+up.map(o => ordFmt(o.due)+', '+line(o)).join('; ')+'.', 'Aane wale orders: '+up.map(o => ordFmt(o.due)+' ko '+line(o)).join('; ')+'.') : ordT('No orders are due.', 'Koi order baaki nahi hai.');
}
function ordApply(o, ch, undone){            // the order and its history entries are written together
  const st = ordStore(), t = Date.now(), g = uid();
  const before = o.status;
  if (undone) st.hist.forEach(h => { if (undone.includes(h.id)) h.undone = true; });     // so the next undo goes one step further back
  ch.forEach(c => { st.hist.unshift({id:uid(), oid:o.id, name:ordName(o), field:c.field, old:c.old, nw:c.nw, t, g, undo:!!undone}); o[c.field] = c.nw; });
  if (o.status!==before) o.deliveredOn = o.status==='Delivered' ? ordToday() : '';
  ordPush(o); st.hist = st.hist.slice(0, 200);
  const touched = ch.some(c => ['status','advance','total','terms'].includes(c.field));
  let extra = '';
  if (touched){
    extra = ordPaySync(o);
    if (ch.some(c => c.field==='terms')) ordStore().list.filter(x => x.id!==o.id && x.buyer.toLowerCase()===o.buyer.toLowerCase()).forEach(ordPaySync);     // the term is the buyer's
  }
  save(); if (typeof flash==='function') flash('Saved: '+ordName(o)+', quantity '+o.qty);
  return extra;
}
// "dobara boliye": the last reply again. It changes nothing, so a waiting change stays waiting.
function ordRepeat(str){
  if (!/\b(dobara|dubara|repeat|say (it |that )?again|phir se (bolo|boliye|sunao|sunaiye))\b/.test(str)) return null;
  const last = [...ORD.log].reverse().find(m => m.who==='app');
  return last ? last.t : ordT('I have not said anything yet.', 'Abhi maine kuch nahi bola hai.');
}
// "kya badla?": the last saved changes, for the named order or for all orders.
function ordHistAnswer(str, tk){
  if (!/\b(kya (kya )?(badla|badle|badlav)|badlav kya|what (has )?changed|history)\b/.test(str)) return null;
  const ids = ordFind(str, tk).map(o => o.id), list = ordStore().hist.filter(h => !ids.length || ids.includes(h.oid)).slice(0, 3);
  const line = h => h.name+', '+ordBit(h);
  return list.length ? ordT('Latest changes: ', 'Pichhle badlav: ')+list.map(line).join('; ')+'.' : ordT('No change has been saved yet.', 'Abhi tak koi badlav save nahi hua.');
}
// "wapas karo": proposes the old values of the last save. Like any change, it waits for yes.
function ordUndo(str, tk){
  const st = ordStore(), ids = ordFind(str, tk).map(o => o.id);
  const top = st.hist.find(h => h.field!=='new' && !h.undo && !h.undone && (!ids.length || ids.includes(h.oid)));
  if (!top) return ordT('There is no saved change to undo.', 'Wapas karne ke liye koi badlav nahi hai.');
  const group = st.hist.filter(h => h.oid===top.oid && (top.g ? h.g===top.g : h.t===top.t) && !h.undo), o = ordById(top.oid);
  if (!o || group.some(h => o[h.field] !== h.nw)) return ordT('That order has changed since then, so I will not undo it.', 'Us order mein baad mein badlav hua hai, isliye wapas nahi karunga.');
  ORD.pending = {id:o.id, ch:group.map(h => ({field:h.field, old:h.nw, nw:h.old})), undo:group.map(h => h.id)};
  return ordProposal(o, ORD.pending.ch);
}
// ---- A new order by voice: what was not said is asked for, one thing at a time; nothing is guessed ----
const ORD_COLOURS = {Navy:['navy','नेवी'], Blue:['blue','neela','नीला','ब्लू'], White:['white','safed','सफेद','सफ़ेद','वाइट'], Black:['black','kala','काला','ब्लैक'], Grey:['grey','gray','ग्रे','स्लेटी'], Red:['red','laal','लाल','रेड'], Green:['green','hara','हरा','ग्रीन'], Yellow:['yellow','peela','पीला','येलो'], Pink:['pink','gulabi','गुलाबी','पिंक']};
const ORD_ITEMS = {'T-shirt':['t shirt','tshirt','टी शर्ट'], Shirt:['shirt','shirts','शर्ट','कमीज'], Uniform:['uniform','uniforms','यूनिफॉर्म','यूनिफार्म'], Trouser:['trouser','trousers','pant','pants','पैंट'], Kurta:['kurta','kurte','कुर्ता','कुर्ते'], Saree:['saree','sari','साड़ी'], Jacket:['jacket','jackets','जैकेट']};
const ORD_ASKS = {buyer:['Who is the buyer?', 'Buyer ka naam boliye.'], item:['Which item?', 'Kaunsa saamaan, jaise shirt ya uniform?'], colour:['Which colour?', 'Kaunsa colour?'], qty:['How many?', 'Kitne piece?'], due:['What is the delivery date?', 'Kis tarikh ko bhejna hai?']};
// Anything that is not one of the garment words is taken as it was said: "50 kg atta", "20 box biscuits". The unit stays in the item name.
const ORD_UNITS = {kg:'kg', kilo:'kg', kilos:'kg', kilogram:'kg', litre:'litre', liter:'litre', ltr:'litre', box:'box', boxes:'box', peti:'box', dozen:'dozen', darjan:'dozen', packet:'packet', packets:'packet', pcs:'pcs', piece:'pcs', pieces:'pcs', meter:'metre', metre:'metre', bag:'bag', bags:'bag', bori:'bag', carton:'carton', cartons:'carton'};
const ORD_STOP = /^(kal|aaj|parso|ko|bhejna|bhej|bhejo|chahiye|hai|hain|ka|ke|ki|aur|order|naya|nayi|new|de|do|dena|dedo|kar|karo|kardo|kijiye|please|ji|haan|nahi|se|tak|mein|me|par|for|to|and|the|a|_)$/;
function ordFreeItems(tk, nums){      // tk has the date words already replaced by "_"
  const out = [];
  for (const n of nums){
    let k = n.j; const unit = ORD_UNITS[tk[k]] || ''; if (unit) k++;
    const words = []; while (k < tk.length && words.length < 3 && !ORD_STOP.test(tk[k]) && !/^\d/.test(tk[k]) && !ORD_UNITS[tk[k]]) { if (!ordWord(tk[k], ORD_COLOURS)) words.push(tk[k]); k++; }
    if (words.length) out.push({qty:n.v, item:ordTitle(words.join(' '))+(unit ? ' ('+unit+')' : '')});
  }
  return out;
}
const ordWord = (str, table) => Object.keys(table).find(k => table[k].some(a => (' '+str+' ').includes(' '+a.normalize('NFC')+' '))) || null;
const ordWantsNew = str => /\b(naya|nayi|new) order\b|\border (jodo|jod do|add karo|banao)\b/.test(str);
const ordTitle = w => w.replace(/(^|\s)([a-z])/g, (m, a, b) => a+b.toUpperCase());
function ordBuyerIn(str, tk, asked){
  const known = ordStore().list.find(o => o.al.buyer.some(a => (' '+str+' ').includes(' '+a+' ')));
  if (asked){ const name = tk.filter(w => !/^(ji|hai|ka|ke|ki|naam|buyer|hain|है)$/.test(w)).slice(0, 3).join(' '); return known ? known.buyer : name ? ordTitle(name) : null; }
  const at = tk.findIndex((w, i) => i>0 && (w==='ji' || (w==='ke' && tk[i+1]==='liye')));
  const before = at>0 ? tk[at-1] : '';
  return known ? known.buyer : before && !/^(order|naya|nayi|new|haan|nahi)$/.test(before) ? ordTitle(before) : null;
}
function ordDraftRead(str, tk, asked, have){       // only what was really said; two different numbers mean the quantity is asked for
  const d = ordDate(tk), masked = tk.map((w,i) => d && i>=d.i && i<d.j ? '_' : w), nums = ordNums(masked).filter(n => n.v>0);
  const got = {buyer:ordBuyerIn(str, tk, asked==='buyer'), item:ordWord(str, ORD_ITEMS), colour:ordWord(str, ORD_COLOURS),
    qty:asked!=='due' && nums.length===1 ? nums[0].v : null, due:d ? d.iso : null};
  if (!got.item && !have && asked!=='buyer' && asked!=='due'){
    const f = ordFreeItems(masked, nums);
    if (f.length>1) got.many = true;
    else if (f.length===1){ got.item = f[0].item; got.free = true; got.colour = ''; if (nums.length===1) got.qty = f[0].qty; }
    else if (asked==='item'){ const w = masked.filter(x => !ORD_STOP.test(x) && !/^\d/.test(x) && !ORD_YES.test(x) && !ORD_NO.test(x)).slice(0, 3); if (w.length){ got.item = ordTitle(w.join(' ')); got.free = true; got.colour = ''; } }
  }
  Object.keys(got).forEach(k => { if (got[k]===null) delete got[k]; });
  return got;
}
const ordDraftText = n => n.buyer+', '+[n.colour, n.item].filter(Boolean).join(' ').toLowerCase()+', quantity '+n.qty+', delivery '+ordFmt(n.due);
function ordDraftNext(draft){
  if (draft.many){ const {many, qty, free, ...rest} = draft; ORD.draft = {...rest, asked:'item'}; return ordT('One item in one order for now. Say the first item, for example 50 kg atta.', 'Ek order mein ek hi saamaan. Pehle ek bolein, jaise 50 kg atta.'); }
  const missing = Object.keys(ORD_ASKS).find(k => !draft[k] && !(k==='colour' && draft.free));
  if (missing){ ORD.draft = {...draft, asked:missing}; return ordT(...ORD_ASKS[missing]); }
  ORD.draft = null; ORD.pending = {add:draft, ch:[]};
  return ordT('New order: '+ordDraftText(draft)+'. Add it?', 'Naya order: '+ordDraftText(draft)+'. Jod doon?');
}
function ordAddRow(n){
  const d = ordTrk(); if (!d) return null; const pid = name => (d.props.find(p => p.name===name)||{}).id;
  wsRowAdd(d, {[pid('Buyer')]:n.buyer, [pid('Item')]:n.item, [pid('Colour')]:n.colour||'', [pid('Quantity')]:n.qty, [pid('Due date')]:n.due, [pid('Status')]:'New'});
  const st = ordStore(), o = st.list[st.list.length-1], t = Date.now();
  st.hist.unshift({id:uid(), oid:o.id, name:ordName(o), field:'new', old:'', nw:o.qty, t, g:uid()}); save();
  return o;
}
function ordNewOrder(str, tk){       // the conversation while a new order is being filled in or waits for yes
  const no = tk.some(w => ORD_NO.test(w));
  if (ORD.draft){
    if (no){ ORD.draft = null; return ordT('Okay, dropped. No order was added.', 'Theek hai, chhod diya. Koi order nahi juda.'); }
    const {asked, ...sofar} = ORD.draft;
    return ordDraftNext({...sofar, ...ordDraftRead(str, tk, asked, sofar.item)});
  }
  const add = ORD.pending.add, fix = ordDraftRead(str, tk, null, add.item);
  if (Object.keys(fix).length){ ORD.pending = null; return ordDraftNext({...add, ...fix}); }
  if (no){ ORD.pending = null; return ordT('Cancelled. No order was added.', 'Cancel kar diya. Koi order nahi juda.'); }
  if (!tk.some(w => ORD_YES.test(w)) && !/\b(jod do|add kar do)\b/.test(str)) return ordT('Say yes to add it, no to cancel, or give the new value.', 'Jodne ke liye haan, cancel ke liye nahi, ya naya value boliye.');
  ORD.pending = null; const o = ordAddRow(add);
  return o ? ordT('Added. '+o.id+', '+ordDraftText(add)+'.', 'Order jud gaya. '+o.id+', '+ordDraftText(add)+'.') : ordT('The order list is not open.', 'Order list nahi mili.');
}
// ---- Help: the spoken list of what can be said ----
const ORD_HELP = /\b(help|madad|kya kya bol|what can i say)\b|मदद|kya kya (बोल|bol)/;     // "क्या" is already turned into "kya"
function ordHelp(){
  return ordT('You can say: change navy uniform from 120 to 150. Metro order amount 60000. Metro payment term 30 days. Whose payment is pending. Vendor Gupta Traders bill 25000, 30 days. Which vendor do I have to pay. New order. Metro order delivered. Metro advance 5000 received. What is due tomorrow. Today summary. Make a WhatsApp message for Metro. Set a reminder for Metro tomorrow. What changed. Undo. Say again.',
    'Aap bol sakte hain: navy uniform ki quantity 150 kar do. Metro ka amount 60000. Metro ka payment term 30 din. Kiska payment baaki hai. Vendor Gupta Traders ka 25000 ka bill, 30 din. Kis vendor ko payment dena hai. Naya order. Metro ka order bhej diya. Metro ne 5000 advance diya. Kal kya bhejna hai. Aaj ka hisaab. Metro ke liye WhatsApp message banao. Metro ka kal reminder lagao. Kya badla. Wapas karo. Phir se boliye.');
}

// ---- "aaj ka hisaab": what needs attention today ----
const ORD_TODAY = str => /\b(aaj|today)\b/.test(str) && /\b(hisaab|hisab|report|summary)\b|हिसाब|रिपोर्ट/.test(str);
function ordTodayReport(){
  const today = ordToday(), all = ordStore().list, open = all.filter(o => o.status!=='Delivered');
  const names = list => list.map(o => ordName(o)+' '+o.qty).join('; ');
  const part = (en, hg, list) => ordT(en, hg)+': '+(list.length ? names(list) : ordT('none', 'koi nahi'))+'.';
  const advance = all.reduce((sum,o) => sum+o.advance, 0);
  return [part('To send today', 'Aaj bhejna hai', open.filter(o => o.due===today)), part('Late', 'Late', open.filter(o => o.due<today)),
    part('Ready to send', 'Bhejne ke liye ready', open.filter(o => o.status==='Ready')),
    ordT('Advance recorded on all orders: ₹'+advance+'.', 'Sab orders par darj advance: ₹'+advance+'.'),
    venOpen().some(b => b.payBy<=today) ? ordT('Vendor payments due by today: ', 'Aaj tak vendor ko dena hai: ')+venOpen().filter(b => b.payBy<=today).map(b => b.vendor+' ₹'+venBalance(b)).join('; ')+'.' : ''].join(' ').trim();
}

// ---- Which one order is meant? Used by the message and the reminder: with two matches the app asks, it does not pick ----
function ordOne(str, tk){
  const found = ordFind(str, tk);
  if (found.length===1) return {order:found[0]};
  if (!found.length) return {reply:ordT('Say the buyer name or order number in the same sentence.', 'Isi vakya mein buyer ka naam ya order number boliye.')};
  const list = found.map(o => [o.colour, o.item].filter(Boolean).join(' ').toLowerCase()+' ('+o.id+')').join(ordT(' and ', ' aur '));
  return {reply:ordT('There are '+found.length+' orders: '+list+'. Say it again with the colour or order number.', found.length+' order hain: '+list+'. Colour ya order number ke saath dobara boliye.')};
}

// ---- A WhatsApp message draft. The app only writes it: the owner picks the contact and presses send ----
const ORD_MSG = /\b(whatsapp|message|msg|sandesh)\b|व्हाट्सएप|व्हाट्सऐप|वॉट्सऐप|वाट्सेप|वाट्सएप|मैसेज|मेसेज|मेसश|संदेश/;
const ORD_STAGE = {'New':'order mil gaya hai', 'In production':'order ban raha hai', 'Ready':'order taiyar hai', 'Delivered':'order bhej diya gaya hai'};
function ordMessageText(o){
  const what = o.qty+' '+[o.colour, o.item].filter(Boolean).join(' ').toLowerCase();
  const date = o.status==='Delivered' ? '' : '\nDelivery ki tarikh: '+ordFmt(o.due)+'.';
  const paid = o.advance>0 ? '\nMila hua advance: ₹'+o.advance+'.' : '';
  const from = typeof gstStore==='function' && gstStore().myName || '', inv = typeof gstInvoices==='function' ? gstInvoices()[o.rowId] : null;
  const bill = inv ? '\n'+(inv.kind==='Bill of supply' ? 'Bill of supply ' : 'Invoice ')+inv.no+' dated '+ordFmt(inv.date)+': ₹'+inv.total+(inv.tax ? ' (GST ₹'+inv.tax+' shamil)' : '')+'.' : '';
  const sent = inv && (inv.courier || inv.docket) ? '\n'+[inv.courier && 'Transport: '+inv.courier, inv.docket && 'Docket no: '+inv.docket].filter(Boolean).join(', ')+'.' : '';
  const how = inv && inv.instr ? '\nDelivery instructions: '+inv.instr : '';
  return 'Namaste '+o.buyer+' ji,\nAapka '+what+' ka '+(inv && inv.docket ? ORD_STAGE.Delivered : ORD_STAGE[o.status]||'order darj hai')+' ('+o.id+').'+date+paid+bill+sent+how+'\nDhanyavaad.'+(from ? '\n'+from : '');
}
const ordWaLink = text => 'https://wa.me/?text='+encodeURIComponent(text);
function ordMakeMessage(str, tk){
  const one = ordOne(str, tk); if (one.reply) return one.reply;
  const wantsPay = ORD_PAYWORD.test(str);
  if (wantsPay && !ordBalance(one.order)) return ordT('No balance is recorded for '+one.order.id+'. Set the order amount first.', one.order.id+' par koi baaki rakam darj nahi hai. Pehle order ka amount darj karein.');
  ORD.note = {id:one.order.id, text:wantsPay ? ordPayText(one.order) : ordMessageText(one.order)};
  if (typeof gstPrepare==='function') gstPrepare(one.order.rowId);
  return ordT('The message for '+one.order.buyer+' is ready on the screen. Nothing has been sent. Check it, then send it yourself.', one.order.buyer+' ka message screen par taiyar hai. Kuch bheja nahi gaya hai. Padhkar aap khud bhejiye.');
}

// ---- A reminder for an order: saved in Tasks after yes. A missing date is asked for ----
const ORD_REMIND = /\b(reminder|remind|yaad dila\w*)\b|रिमाइंडर|याद दिला/;
const ORD_REMIND_HOUR = 10;
function ordRemindProposal(r){
  return ordT('Reminder: '+r.task+', on '+ordFmt(r.date)+' at '+ORD_REMIND_HOUR+' AM. Set it?', 'Reminder: '+r.task+', '+ordFmt(r.date)+' ko subah '+ORD_REMIND_HOUR+' baje. Laga doon?');
}
function ordStartReminder(str, tk){
  const one = ordOne(str, tk); if (one.reply) return one.reply;
  const o = one.order, r = {oid:o.id, task:o.id+' '+ordName(o)+', quantity '+o.qty, date:(ordDate(tk)||{}).iso||''};
  ORD.pending = {remind:r, ch:[]};
  if (!r.date) return ordT('On which date? Say tomorrow, or a date such as 5 December.', 'Kis tarikh ko? Kal boliye, ya jaise 5 December.');
  return ordRemindProposal(r);
}
function ordReminderTurn(str, tk){
  const r = ORD.pending.remind, d = ordDate(tk);
  if (tk.some(w => ORD_NO.test(w))){ ORD.pending = null; return ordT('Cancelled. No reminder was set.', 'Cancel kar diya. Koi reminder nahi laga.'); }
  if (d){ r.date = d.iso; return ordRemindProposal(r); }
  if (!r.date) return ordT('Say the date, or no to cancel.', 'Tarikh boliye, ya cancel ke liye nahi.');
  if (!tk.some(w => ORD_YES.test(w)) && !/\b(laga do|lagao)\b/.test(str)) return ordRemindProposal(r);
  ORD.pending = null;
  if (r.date<ordToday()) return ordT('That date has passed. No reminder was set.', 'Wo tarikh nikal chuki hai. Reminder nahi laga.');
  const [y,m,day] = r.date.split('-').map(Number);
  addReminderTask({task:r.task, due:new Date(y, m-1, day, ORD_REMIND_HOUR).toISOString(), repeat:''}, 'Order', '');
  return ordT('Reminder set for '+ordFmt(r.date)+'. It is in Tasks.', ordFmt(r.date)+' ka reminder lag gaya. Tasks mein dikhega.');
}
function ordExtra(str, tk){      // requests that do not change an order
  if (ORD_TODAY(str)) return ordTodayReport();
  if (ORD_REMIND.test(str)) return ordStartReminder(str, tk);
  if (ORD_MSG.test(str)) return ordMakeMessage(str, tk);
  return null;
}
// "Gupta ji ko 50 kg atta bhejna hai" is a new order when the buyer is not already in the book
const ordImplicitNew = (str, tk, nums) => nums.length>0 && /\b(bhejna|bhej do|bhejo|chahiye|dena|de do)\b/.test(str) && !!ordBuyerIn(str, tk, false) && !ordStore().list.some(o => o.al.buyer.some(x => (' '+str+' ').includes(' '+x+' ')));
function ordHandle(text){
  const str = ordTok(text).join(' '), tk = str.split(' ').filter(Boolean);
  if (!tk.length) return ordT('I did not hear anything. Please say it again.', 'Kuch sunai nahi diya. Phir se boliye.');
  const d = ordDate(tk), nums = ordNums(tk.map((w,i) => d && i>=d.i && i<d.j ? '_' : w));
  const again = ordRepeat(str) || ordHistAnswer(str, tk) || (ORD_HELP.test(str) ? ordHelp() : null);
  if (again) return again;
  if (ORD.draft || (ORD.pending && ORD.pending.add)) return ordNewOrder(str, tk);
  if (ORD.ven) return venTurn(str, tk);
  if (typeof booksOn==='function' && booksOn()){
    if (ORD.acc) return booksTurn(str, tk);
    if (!ORD.pending && !ORD.ask && booksAsked(str)) return booksAnswer(str);
    if (!ORD.pending && !ORD.ask && booksExpenseAsked(str)) return booksStart(str, tk);
  }
  if (!ORD.pending && !ORD.draft && !ORD.ask && typeof gstOn==='function' && gstOn() && gstAsked(str)) return gstSummary();
  if (!ORD.pending && !ORD.draft && !ORD.ask && typeof gstSale==='function' && gstSaleAsked(str) && !venAbout(str)) return gstSale(str, tk);
  if (!ORD.pending && !ORD.draft && !ORD.ask && venAbout(str)) return venHandle(str, tk);
  if (ORD.pending && ORD.pending.remind) return ordReminderTurn(str, tk);
  // 1) waiting for which order
  if (ORD.ask){
    if (tk.some(w => ORD_NO.test(w))){ ORD.ask = null; return ordT('Okay, dropped. Nothing was changed.', 'Theek hai, chhod diya. Kuch nahi badla.'); }
    const pick = ordFind(str, tk).filter(o => ORD.ask.ids.includes(o.id)), byNum = ORD.ask.ids.filter(id => nums.some(n => id.endsWith(String(n.v))));
    const ids = pick.length===1 ? [pick[0].id] : byNum.length===1 ? byNum : [];
    if (ids.length !== 1) return ordT('Which one? Say the colour or the order number.', 'Kaun sa? Colour ya order number boliye.');
    const o = ordById(ids[0]), req = ORD.ask.tk; ORD.ask = null;
    const ch = ordReadChanges(req, o, false);
    if (!ch.length) return ordT('What should change on '+o.id+'? Say the new quantity or date.', o.id+' mein kya badalna hai? Naya quantity ya date boliye.');
    ORD.pending = {id:o.id, ch}; return ordProposal(o, ch);
  }
  // 2) waiting for yes / no / a correction
  if (ORD.pending){
    const o = ordById(ORD.pending.id), hasVal = nums.length>0 || !!d, no = tk.some(w => ORD_NO.test(w)), yes = tk.some(w => ORD_YES.test(w)) || /\bkar do\b|\bkardo\b/.test(str);
    if (no && !hasVal){ ORD.pending = null; return ordT('Cancelled. Nothing was changed.', 'Cancel kar diya. Kuch nahi badla.'); }
    const pay = ORD.pending.ch.find(c => c.field==='advance');
    if (hasVal && pay){      // correcting a waiting payment changes the amount, never the quantity
      const amounts = ordMoneyNums(tk);
      if (amounts.length!==1) return ordMoneyHelp();
      ORD.pending = {id:o.id, ch:[{...pay, nw:pay.add ? pay.old+amounts[0] : amounts[0]}]}; return ordProposal(o, ORD.pending.ch);
    }
    const money = ORD.pending.ch.find(c => c.field==='total' || c.field==='terms');
    if ((hasVal || ordTermsSaid(str, tk)===0) && money){      // a corrected amount or term must never become a quantity
      const v = money.field==='terms' ? ordTermsSaid(str, tk) : (ordMoneyNums(tk).length===1 ? ordMoneyNums(tk)[0] : null);
      if (v===null) return ordPayHelp(money.field);
      ORD.pending = {id:o.id, ch:[{...money, nw:v}]}; return ordProposal(o, ORD.pending.ch);
    }
    if (hasVal){      // a correction: "nahi, 140" or "24 November"
      const ch = ORD.pending.ch.map(c => ({...c})), q = ch.find(c => c.field==='qty'), dt = ch.find(c => c.field==='due');
      const rest = tk.map((w,i) => d && i>=d.i && i<d.j ? '_' : w), n = ordNums(rest);
      if (d && (dt || !q)){ if (dt){ dt.nw = d.iso; } else ch.push({field:'due', old:o.due, nw:d.iso}); }
      else if (n.length){ if (q) q.nw = n[n.length-1].v; else if (dt && n[0].v>=1 && n[0].v<=31 && !d){ const [y,m] = ordToday().split('-').map(Number); dt.nw = y+'-'+String(m).padStart(2,'0')+'-'+String(n[0].v).padStart(2,'0'); } else ch.push({field:'qty', old:o.qty, nw:n[n.length-1].v}); }
      ORD.pending = {id:o.id, ch}; return ordProposal(o, ch);
    }
    if (yes && !no){ const p = ORD.pending; ORD.pending = null; const extra = ordApply(o, p.ch, p.undo) || ''; return ordT('Saved. '+ordName(o)+': '+p.ch.map(ordNowIs).join(', ')+'.'+extra, 'Save ho gaya. '+ordName(o)+': '+p.ch.map(ordNowIs).join(', ')+'.'+extra); }
    return ordT('Say yes to save, no to cancel, or give the new value.', 'Save ke liye haan, cancel ke liye nahi, ya naya value boliye.');
  }
  // 3) the answer to "say the payment term", given without naming the order again
  if (ORD.termFor){
    const o = ordStore().list.find(x => x.rowId === ORD.termFor), said = ordNums(tk), bare = tk.filter((w,i) => !said.some(n => i>=n.i && i<n.j) && !/^(din|days?|cash|nakad|payment|term|ka|ke|ki|hai|दिन|कैश|नकद|नक़द|पेमेंट|टर्म)$/.test(w)).length === 0;
    ORD.termFor = null;
    if (o && bare && tk.length){
      const v = ordTermsSaid(str, tk);
      if (v === null){ ORD.termFor = o.rowId; return ordPayHelp('terms'); }
      ORD.pending = {id:o.id, ch:[{field:'terms', old:o.terms, nw:v}]}; return ordProposal(o, ORD.pending.ch);
    }
  }
  // 4) a new request
  if (ORD_PAYASK(str) && !ORD_MSG.test(str)) return ordPayAnswer();
  const extra = ordExtra(str, tk);
  if (extra) return extra;
  if (ordWantsNew(str) || ordImplicitNew(str, tk, nums)) return ordDraftNext(ordDraftRead(str, tk, null));
  if (!nums.length && !d && /\b(wapas|vapas|undo)\b/.test(str)) return ordUndo(str, tk);
  if (tk.some(w => ORD_YES.test(w)) && tk.length<=3 && !nums.length) return ordT('There is no change waiting to be saved.', 'Abhi save karne ke liye koi badlav nahi hai.');
  const money = ordMoneyWord(str), payKind = ordPayKind(str);
  if (money && !ordMoneyMode(str) && /\b(kitna|kitne|how much|what|kya)\b|कितना/.test(str)) return ordMoneyAnswer(str, tk);
  const isChange = money || !!payKind || !!ordStatusOf(str) || (tk.includes('from') && tk.includes('to') && nums.length>0) || (nums.length && tk.includes('to') && tk.includes('make')) || tk.includes('jagah') || (nums.length && tk.some(w => /^(kar|karo|kardo|kijiye|badal|badlo|change|update|set)$/.test(w))) || (d && tk.some(w => /^(delivery|date|tarikh)$/.test(w)) && tk.some(w => /^(kar|karo|kijiye|badal|badlo|change|update)$/.test(w)));
  if (!isChange && !d && (ORD_LATE.test(str) || ORD_LEFT.test(str))) return ordSummary(str);
  if (!isChange && tk.some(w => ORD_QW.test(w))) return ordDueAnswer(tk);
  const found = ordFind(str, tk);
  if (!found.length) return ordT('I could not find that order. Say the buyer name, for example Gyan Deep or Metro.', 'Wo order nahi mila. Buyer ka naam boliye, jaise Gyan Deep ya Metro.');
  if (found.length > 1){ ORD.ask = {ids:found.map(o=>o.id), tk}; return ordT(found[0].buyer+' has '+found.length+' orders: '+found.map(o => [o.colour, o.item].filter(Boolean).join(' ').toLowerCase()+' ('+o.id+')').join(' and ')+'. Which one?', found[0].buyer+' ke '+found.length+' order hain: '+found.map(o => [o.colour, o.item].filter(Boolean).join(' ').toLowerCase()+' ('+o.id+')').join(' aur ')+'. Kaun sa?'); }
  const o = found[0], ch = ordReadChanges(tk, o, false);
  if (!ch.length) return payKind ? ordPayHelp(payKind) : money ? ordMoneyHelp() : ordT('What should change on '+o.id+'? Say the new quantity or date.', o.id+' mein kya badalna hai? Naya quantity ya date boliye.');
  ORD.pending = {id:o.id, ch}; return ordProposal(o, ch);
}

// ---- Speaking and listening ----
// Google's Hindi voice sounds the most natural in Chrome. It is an online voice, so the reply text goes to Google; without it the first Hindi voice is used.
const ordHindiVoice = vs => vs.find(v => v.name==='Google हिन्दी') || vs.find(v => /^hi/i.test(v.lang));
function ordSpeakLocal(text){
  return new Promise(res => {
    if (!('speechSynthesis' in window)) return res();
    const u = new SpeechSynthesisUtterance(text), vs = speechSynthesis.getVoices(), hi = ordLang()!=='en' && ordHindiVoice(vs), en = vs.find(v => /^en-IN/i.test(v.lang));
    if (hi){ u.voice = hi; u.lang = hi.lang; } else if (en){ u.voice = en; u.lang = en.lang; }
    u.onend = u.onerror = res; speechSynthesis.speak(u);
  });
}
const ordSpeak = text => (typeof say==='function' && (db.settings.vbProfile || (db.settings.elKey && db.settings.elVoice))) ? say(text) : ordSpeakLocal(text);
function ordSay(reply, speak){ ORD.log.push({who:'app', t:reply}); if (ORD.log.length>40) ORD.log.shift(); return speak ? ordSpeak(reply) : Promise.resolve(); }
// A sentence ends only after 2 full seconds of quiet, so a pause while thinking does not cut the speaker off.
const ORD_QUIET = 2000, ORD_LONGEST = 120000, ORD_NOSPEECH = 30000;
const ordEnding = () => db.settings.ordEnd || 'button';    // "button": only "I have finished" ends a sentence; "quiet": two seconds of silence does
const ordTurnOver = (spoke, quiet, total) => total >= (spoke ? ORD_LONGEST : ORD_NOSPEECH) || (spoke && ordEnding()==='quiet' && quiet >= ORD_QUIET);
async function ordTurn(){     // records one sentence: starts when you speak, ends after about two seconds of quiet
  return new Promise(res => {
    const chunks = [], rec = new MediaRecorder(ORD.stream), buf = new Float32Array(ORD.an.fftSize), t0 = Date.now(); let spoke = false, last = t0;
    rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => res(spoke || ORD.done ? new Blob(chunks, {type:rec.mimeType}) : null);
    ORD.done = false; let peak = 0;
    rec.start(250);
    const iv = setInterval(() => {
      ORD.an.getFloatTimeDomainData(buf); let sum = 0; for (let i = 0; i < buf.length; i++) sum += buf[i]*buf[i];
      const rms = Math.sqrt(sum/buf.length), now = Date.now();
      peak = Math.max(peak, rms);
      const bar = $('orlevel'), note = $('ornote');
      if (bar) bar.value = Math.min(1, rms*8);
      if (note) note.textContent = ordMicNote(peak, spoke, now-t0);
      if (rms > (spoke ? ORD.thr*0.6 : ORD.thr)){ spoke = true; last = now; }     // once started, a softer voice still counts
      if (!ORD.on || ORD.done || ordTurnOver(spoke, now-last, now-t0)){ clearInterval(iv); if (rec.state!=='inactive') rec.stop(); }
    }, 100);
  });
}
function ordMicNote(peak, spoke, ms){      // says in plain words what the microphone is doing
  const mic = ORD.mic ? ' ('+ORD.mic+')' : '';
  if (spoke) return 'I can hear you. Stop speaking, or press "I have finished".';
  if (ms > 3000 && peak < 0.001) return 'No sound is coming from the microphone'+mic+'. Check the microphone chosen in Chrome and in your computer\'s sound settings.';
  if (ms > 5000) return 'The sound is very low'+mic+'. Speak closer, then press "I have finished".';
  return 'Microphone on'+mic+'. The bar moves when it picks up sound.';
}
const ordThreshold = levels => Math.min(0.05, Math.max(0.012, Math.min(...levels)*3));   // from the quietest moment, so early speech is not mistaken for room noise
async function ordStart(){
  if (ORD.on) return;
  if (!navigator.mediaDevices || !window.MediaRecorder){ ORD.msg = 'The microphone is not available here. Open the app at http://localhost in Chrome, Edge or Safari. You can still use the typed test box below.'; return render(); }
  try { ORD.stream = await navigator.mediaDevices.getUserMedia({audio:true}); } catch(e){ ORD.msg = 'The microphone was not allowed. Allow it in the browser, or use the typed test box below.'; return render(); }
  ORD.ctx = new (window.AudioContext||window.webkitAudioContext)(); ORD.an = ORD.ctx.createAnalyser(); ORD.an.fftSize = 2048; ORD.ctx.createMediaStreamSource(ORD.stream).connect(ORD.an);
  try { await ORD.ctx.resume(); } catch(e){}
  const track = ORD.stream.getAudioTracks()[0]; ORD.mic = (track && track.label) || '';
  ORD.on = true; ORD.idle = 0; ORD.msg = ''; ORD.heard = ''; ordLoop();
}
function ordStop(){ ORD.on = false; ORD.state = 'idle'; if ('speechSynthesis' in window) speechSynthesis.cancel(); if (ORD.stream) ORD.stream.getTracks().forEach(t => t.stop()); if (ORD.ctx) ORD.ctx.close().catch(()=>0); ORD.stream = ORD.ctx = ORD.an = null; render(); }
// With no language the speech model assumes English and garbles Hindi, so Hinglish replies mean Hindi is heard.
const ordHearLang = () => ordLang()==='en' ? 'english' : 'hindi';
const ordClean = t => String(t||'').replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();     // drops "[BLANK_AUDIO]", "(music)"
async function ordLoop(){
  const buf = new Float32Array(ORD.an.fftSize), levels = [];
  for (let k = 0; k < 8 && ORD.on; k++){ await new Promise(r => setTimeout(r, 50)); ORD.an.getFloatTimeDomainData(buf); levels.push(Math.sqrt(buf.reduce((a,x) => a+x*x, 0)/buf.length)); }
  if (!ORD.on) return;
  ORD.thr = ordThreshold(levels);
  while (ORD.on){
    ORD.state = 'listening'; render();
    const blob = await ordTurn(); if (!ORD.on) break;
    if (!blob){ if (++ORD.idle >= 2){ ORD.msg = 'I heard nothing, so the microphone is off. Press the button to start again.'; break; } continue; }
    ORD.idle = 0; ORD.state = 'thinking'; render();
    // 'small' model: the base one wrote Hindi in Urdu letters
    let text = ''; try { const heard = await toPCM(blob); text = ordClean(await transcribe(typeof nearVoice==='function' ? nearVoice(heard) : heard, ordHearLang(), undefined, 'transcribe', 'small')); } catch(e){ ORD.msg = 'The speech model could not run: '+(e.message||'unknown error'); break; }
    if (!text) continue;     // noise or silence is not a command
    ORD.heard = text; ORD.log.push({who:'you', t:text});
    const reply = await ordRoute(text); ORD.state = 'speaking'; render();
    await ordSay(reply, true);      // the microphone is not recording while the app speaks
  }
  ordStop();
}
// What is said or typed on this screen: orders as before, and also notes, tasks and (with Gemma on this computer) several things at once
function ordRoute(text){   // answers at once for an order, so only the longer routes wait
  text = ordFix(text);
  if (typeof agentTurn!=='function') return ordHandle(text);
  const c = cmdParse(text), explicit = !!c && (c.k==='note' || c.k==='task' || c.k==='blanknote');
  const own = explicit || (!!c && c.k==='remind' && !ORDER_TALK.test(text) && !agentOrderBusy());
  const screen = run => { AGENT.inScreen = true; try { return run(); } finally { AGENT.inScreen = false; } };
  if (AGENT.wait || AGENT.queue.length || (!explicit && !agentOrderBusy() && AGENT_MANY.test(text))) return (async () => {
    AGENT.inScreen = true;
    try { const r = await agentTurn(text, c); return r===null ? (own ? cmdRun(c) : ordHandle(text)).replace(/^Done: /, '') : r.replace(/^Done: /, ''); }
    finally { AGENT.inScreen = false; }
  })();
  return screen(() => own ? cmdRun(c).replace(/^Done: /, '') : ordHandle(text));
}
function ordSend(text){
  text = String(text||'').trim(); if (!text) return; ORD.heard = text; ORD.log.push({who:'you', t:text}); ORD.text = '';
  const done = r => { ordSay(r, false); render(); }, r = ordRoute(text);
  return r && r.then ? r.then(done) : done(r);
}

// ---- Screen ----
// What has to go out, grouped by day, so it is visible without asking.
function ordDispatchGroups(){
  const today = ordToday(), next = ordAdd(today, 1), open = ordStore().list.filter(x => x.status !== 'Delivered' && x.due).sort((a,b) => a.due<b.due?-1:1);
  return [['Late', open.filter(x => x.due < today)], ['Today', open.filter(x => x.due === today)], ['Tomorrow', open.filter(x => x.due === next)], ['Later', open.filter(x => x.due > next)]].filter(g => g[1].length);
}
function ordDispatchCard(){
  const groups = ordDispatchGroups();
  return groups.length ? '<div class="card"><h3>🚚 To dispatch</h3>'+groups.map(g => g[1].map(x => '<div class="row"><span><b>'+g[0]+'</b> · '+esc(x.buyer+' · '+[x.colour, x.item].filter(Boolean).join(' ')+' · '+x.qty)+'</span><span>'+esc(ordFmt(x.due)+' · '+(x.status||''))+'</span></div>').join('')).join('')+'</div>' : '';
}
function ordVoiceCard(){
  const st = ordStore(), today = ordToday(), p = ORD.pending, po = p && ordById(p.id);
  const sorted = [...st.list].sort((a,b) => a.due<b.due?-1:1);
  const status = {idle:'Microphone is off', listening:'Listening… speak now', thinking:'Turning your speech into text on this device…', speaking:'Speaking…'}[ORD.state];
  return '<div class="card" style="margin-bottom:14px"><h3>🎤 Change an order by voice</h3><div class="sub" style="margin:0 0 8px">Press Start talking and say, for example: Gyan Deep wale navy order mein 120 ki jagah 150 kar do. The app reads it back. Say haan to save.</div></div>'+
    '<div class="card"><div class="add"><button class="btn" data-or="'+(ORD.on?'stop':'start')+'">'+(ORD.on?'Stop listening':'Start talking')+'</button>'+
    '<select class="field" data-orend aria-label="How a sentence ends"><option value="button"'+(ordEnding()==='button'?' selected':'')+'>I press "I have finished"</option><option value="quiet"'+(ordEnding()==='quiet'?' selected':'')+'>End after 2 seconds of quiet</option></select>'+
    '<select class="field" data-orlang aria-label="Reply language"><option value="hinglish"'+(ordLang()==='hinglish'?' selected':'')+'>Replies in Hinglish</option><option value="en"'+(ordLang()==='en'?' selected':'')+'>Replies in English</option></select></div>'+
    '<div class="sub" style="margin:8px 0 0" id="vmsg">'+esc(ORD.on ? status : (ORD.msg||V.msg||status))+'</div>'+
    (ORD.on && ORD.state==='listening'?'<meter id="orlevel" min="0" max="1" value="0" aria-label="Microphone level" style="width:100%;height:18px;margin-top:8px"></meter><div class="sub" style="margin:4px 0 8px" id="ornote">'+esc(ordMicNote(0, false, 0))+'</div><button class="chip" data-or="done">I have finished</button><div class="sub" style="margin:6px 0 0">Your words appear under “Heard” after you finish, not while you speak.</div>':'')+
    (ORD.heard?'<div class="sub" style="margin:4px 0 0">Heard: <b>'+esc(ORD.heard)+'</b></div>':'')+'</div>'+
    (p&&(po||p.add||p.remind)?'<div class="card" style="border-color:var(--accent,#7a5af8)"><h3>Waiting for your answer</h3><div>'+esc(p.remind ? (p.remind.date ? ordRemindProposal(p.remind) : p.remind.task) : p.add ? ordDraftText(p.add) : ordProposal(po, p.ch))+'</div><div class="add" style="margin-top:8px"><button class="chip" data-or="yes">Yes, save</button><button class="chip" data-or="no">Cancel</button></div></div>':'')+
    (ORD.ven&&(ORD.ven.add||ORD.ven.pay)?'<div class="card" style="border-color:var(--accent,#7a5af8)"><h3>Waiting for your answer</h3><div>'+esc(ORD.ven.add ? 'Vendor bill: '+venDraftText(ORD.ven.add) : venPayProposal(venList().find(b => b.rowId===ORD.ven.pay.rowId), ORD.ven.pay.amount))+'</div><div class="add" style="margin-top:8px"><button class="chip" data-or="yes">Yes, save</button><button class="chip" data-or="no">Cancel</button></div></div>':'')+venCard()+(typeof gstCard==='function' ? gstCard() : '')+(typeof booksCard==='function' ? booksCard() : '')+
    (ORD.note?'<div class="card"><h3>WhatsApp message draft</h3><div class="sub" style="margin:0 0 8px">Not sent. The button opens WhatsApp with this text; you choose the contact and press send.</div><div style="white-space:pre-wrap">'+esc(ORD.note.text)+'</div><div class="add" style="margin-top:8px"><a class="chip" target="_blank" rel="noopener" href="'+esc(ordWaLink(ORD.note.text))+'">Open in WhatsApp</a><button class="chip" data-or="copy">Copy text</button><button class="chip" data-or="hidenote">Close</button></div>'+(typeof gstShareHtml==='function' ? gstShareHtml(ORD.note) : '')+'</div>':'')+
    (ORD.ask?'<div class="card"><h3>Which order?</h3><div>Say the colour or the order number.</div></div>':'')+
    (ORD.log.length?'<div class="card"><h3>Conversation</h3>'+ORD.log.slice(-8).map(m => '<div class="row"><span><b>'+(m.who==='you'?'You':'App')+':</b> '+esc(m.t)+'</span></div>').join('')+'</div>':'')+
    '<div class="card"><h3>Test without the microphone</h3><div class="sub" style="margin:0 0 8px">Type what you would say. It uses exactly the same steps as speaking.</div><div class="sub" style="margin:0 0 8px">Using Wispr Flow or your keyboard microphone? Speak into this box: a dictated sentence sends itself after a moment. <label><input type="checkbox" data-orauto'+(db.settings.ordAuto!==false ? ' checked' : '')+'> Send dictated sentences by themselves</label></div><div class="add"><input class="field" id="ortext" placeholder="Gyan Deep wale navy order mein 120 ki jagah 150 kar do" value="'+esc(ORD.text)+'" aria-label="Typed test sentence"><button class="chip" data-or="send">Send</button></div></div>'+
    (sorted.length?'':'<div class="card"><h3>No orders yet</h3><div class="sub" style="margin:0 0 8px">Press Add order, or add 3 sample orders to try the voice change.</div><div class="add"><button class="chip" data-or="seed">Add 3 sample orders</button></div></div>')+
    ordDispatchCard()+'<div class="card"><h3>Changes made by voice</h3>'+(st.hist.length?st.hist.slice(0,12).map(h => '<div class="row"><span>'+esc(h.name)+' · '+(h.field==='new' ? 'new order, quantity '+h.nw : ORD_FIELD[h.field]+' '+ordVal(h.field, h.old)+' → '+ordVal(h.field, h.nw))+' · '+new Date(h.t).toLocaleString()+'</span></div>').join(''):'<div class="sub">No changes yet. Every saved change is listed here with the old and new value.</div>')+'</div>'+ordDemoCard();
}
// ---- Demo: one click puts back the made-up orders, vendor and GSTIN, so the same walk-through can be shown again ----
const ORD_DEMO_BASE = {mine:'29AAPFS4521K1Z', vendor:'29AABCR5734M1Z'};      // made up; the last character is worked out
const ORD_DEMO_MODS = ['notes', 'workspace', 'orders', 'gst', 'books', 'backup'];
function ordDemoLoad(){
  try { localStorage.setItem('talkbuddy.v1.before-demo', JSON.stringify(db)); } catch(e){}       // a copy of what was there
  db.dbs = (db.dbs||[]).filter(d => d.title!=='Customer orders'); db.orders = {list:[], hist:[]}; db.tasks = (db.tasks||[]).filter(t => t.from!=='Order');
  ordSeed(); if (typeof WS!=='undefined' && ordTrk()){ WS.db = ordTrk().id; WS.vid = (ordTrk().views[0]||{}).id; }      // stay on the order book, which is a new tracker now
  const t = ordToday(), st = ordStore(), by = (b, c) => st.list.find(o => o.buyer===b && o.colour===c);
  [['Gyan Deep School', 'Navy', 70000], ['Gyan Deep School', 'Grey', 48000], ['Metro Retail', 'White', 90000]].forEach(([b, c, v]) => { const o = by(b, c); o.total = v; o.terms = b==='Metro Retail' ? 30 : 15; ordPush(o); });
  const m = by('Metro Retail', 'White'); m.status = 'Delivered'; m.deliveredOn = ordAdd(t, -5); ordPush(m);      // so "Kiska payment baaki hai?" has an answer
  const mods = {}; ORDER.forEach(n => { mods[n] = ORD_DEMO_MODS.includes(n); }); db.settings.mods = mods;
  db.settings.ordLang = 'hinglish'; if (!db.settings.firstUse) db.settings.firstUse = Date.now();
  if (typeof gstStore==='function'){ const g = gstStore(); g.myGstin = ORD_DEMO_BASE.mine+gstinCheckChar(ORD_DEMO_BASE.mine); g.myName = 'Sharma Garments (made up)';
    g.vendors['ramesh fabrics'] = {phone:'', gstin:ORD_DEMO_BASE.vendor+gstinCheckChar(ORD_DEMO_BASE.vendor), type:'regular', udyam:true}; }
  ORD.pending = ORD.ask = ORD.draft = ORD.note = ORD.ven = ORD.acc = ORD.termFor = null; ORD.log = []; ORD.demoAsk = false; save();
}
const ordDemoCard = () => '<div class="card"><h3>Demo</h3>'+(ORD.demoAsk
  ? '<div class="sub" style="margin:0 0 8px">This replaces the orders, bills, expenses and tasks made by voice in this browser with made-up demo data. A copy of what is here is kept. Notes and settings stay.</div><div class="add"><button class="chip" data-or="demoyes">Yes, load the demo</button> <button class="chip" data-or="demono">Cancel</button></div>'
  : '<div class="sub" style="margin:0 0 8px">Puts back three made-up orders with amounts and terms, a vendor, and a made-up GSTIN, with GST on.</div><div class="add"><button class="chip" data-or="demo">Reset demo</button></div>')+'</div>';
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button[data-or]'); if (!b) return;
  switch (b.dataset.or){
    case 'start': ordStart(); break;
    case 'stop': ordStop(); break;
    case 'done': ORD.done = true; break;
    case 'send': { const el = $('ortext'); ordSend(el ? el.value : ORD.text); break; }
    case 'yes': ordSend('haan'); break;
    case 'no': ordSend('cancel'); break;
    case 'copy': if (ORD.note && navigator.clipboard) navigator.clipboard.writeText(ORD.note.text).then(() => flash('Message copied')).catch(() => flash('Could not copy. Select the text and copy it.')); break;
    case 'hidenote': ORD.note = null; render(); break;
    case 'demo': ORD.demoAsk = true; render(); break;
    case 'demono': ORD.demoAsk = false; render(); break;
    case 'demoyes': ordDemoLoad(); render(); break;
    case 'seed': ordSeed(); ORD.pending = ORD.ask = ORD.draft = ORD.note = ORD.ven = ORD.acc = ORD.termFor = null; ORD.log = []; render(); break;
  }
});
// A dictation tool (Wispr Flow, the keyboard microphone) drops a whole sentence into the box at once: that sends itself after a moment.
// Typing by hand never does: it is sent with Enter or Send. Nothing is saved by sending: the app reads it back and waits for "haan".
let ORD_LEN = 0, ORD_AUTO = 0;
document.addEventListener('input', e => {
  if (e.target.id!=='ortext') return; const v = e.target.value; ORD.text = v; clearTimeout(ORD_AUTO);
  const grew = v.length - ORD_LEN; ORD_LEN = v.length;
  if (db.settings.ordAuto!==false && v.trim() && (grew>=12 || /^insertFromPaste|^insertReplacementText|^insertFromDrop/.test(e.inputType||''))) ORD_AUTO = setTimeout(() => { const el = $('ortext'); if (el && el.value===v) { ORD_LEN = 0; ordSend(v); } }, 900);
});
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.orauto!==undefined){ db.settings.ordAuto = e.target.checked; save(); } });
function ordAfterRender(){      // the sentence box is ready to speak into, with no click
  const el = document.getElementById('ortext'); ORD_LEN = el ? el.value.length : 0;
  if (el && window.innerWidth>=800 && (!document.activeElement || document.activeElement===document.body)){ try { el.focus({preventScroll:true}); el.setSelectionRange(el.value.length, el.value.length); } catch(x){} }
}
document.addEventListener('keydown', e => { if (e.target.id==='ortext' && e.key==='Enter'){ e.preventDefault(); ordSend(e.target.value); } });
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.orend!==undefined){ db.settings.ordEnd = e.target.value; save(); } });
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.orlang!==undefined){ db.settings.ordLang = e.target.value; save(); } });
