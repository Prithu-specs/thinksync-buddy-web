// Web edition of ThinkSync Buddy: adapted from the author's ThinkSync Buddy app. See README, "Where the code came from".
// ---- Orders module: a small workshop owner changes an order by speaking, hears the exact change read back, confirms or corrects it by voice, and asks what is due. ----
// Speech to text runs on this device. Replies are spoken with Google's online Hindi voice when the browser has it (the reply text goes to Google), else a system voice or the Voice module.
// The logic (ordHandle) is separate from the microphone, so the same code runs from the typed test box.
MODS.orders = true;
const ORD = {on:false, state:'idle', pending:null, ask:null, log:[], heard:'', text:'', idle:0, stream:null, ctx:null, an:null, thr:0.02, busy:false};
const ordTrk = () => (db.dbs||[]).find(d => d.title==='Customer orders');
const ORD_AL = {sharma:['sharma','शर्मा'], metro:['metro','मेट्रो'], uniform:['uniform','यूनिफॉर्म','यूनिफार्म','यूनीफॉर्म'], shirt:['shirt','शर्ट','कमीज'], navy:['navy','नेवी','नीला','blue','नेवी ब्लू'], grey:['grey','gray','ग्रे','स्लेटी','धूसर'], white:['white','सफेद','सफ़ेद','वाइट','safed']};
const ordAl = v => { const w = String(v||'').toLowerCase().trim(), ws = w.split(/\s+/)[0]; return Array.from(new Set([w].concat(ORD_AL[w]||[], ORD_AL[ws]||[]).filter(Boolean))); };
function ordPull(o){   // the order book is the "Customer orders" tracker; the voice screen reads and writes its rows
  const d = ordTrk(); if (!d) return; const pid = n => (d.props.find(p => p.name===n)||{}).id;
  const P = {b:pid('Buyer'), i:pid('Item'), c:pid('Colour'), q:pid('Quantity'), d:pid('Due date')};
  o.list = d.rows.map((r,k) => ({id:'ORD-'+(101+k), rowId:r.id, buyer:String(r.vals[P.b]||'').trim(), item:String(r.vals[P.i]||'').trim(), colour:String(r.vals[P.c]||'').trim(), qty:parseInt(r.vals[P.q],10), due:String(r.vals[P.d]||'')}))
    .filter(x => x.buyer && x.qty>0 && /^\d{4}-\d{2}-\d{2}$/.test(x.due)).map(x => Object.assign(x, {al:{buyer:ordAl(x.buyer), item:ordAl(x.item), colour:ordAl(x.colour)}}));
}
function ordPush(o){
  const d = ordTrk(), r = d && d.rows.find(x => x.id===o.rowId); if (!r) return; const pid = n => (d.props.find(p => p.name===n)||{}).id;
  r.vals[pid('Quantity')] = o.qty; r.vals[pid('Due date')] = o.due;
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
const ORD_DEV = {'हाँ':'haan','हां':'haan','हा':'haan','जी':'ji','नहीं':'nahi','नही':'nahi','नहि':'nahi','कैंसल':'cancel','रद्द':'cancel','कल':'kal','परसों':'parso','परसो':'parso','आज':'aaj','जगह':'jagah','की':'ki','का':'ka','के':'ke','में':'mein','मे':'mein','कर':'kar','करो':'karo','कीजिए':'kijiye','सौ':'sau','हज़ार':'hazaar','हजार':'hazaar','ऑर्डर':'order','आर्डर':'order','ठीक':'theek','है':'hai','तारीख':'tarikh','तारीख़':'tarikh','डिलीवरी':'delivery','क्वांटिटी':'quantity','मात्रा':'quantity','क्या':'kya','कौन':'kaun','कौनसा':'kaunsa','कितना':'kitna','कितने':'kitne','भेजना':'bhejna','डिस्पैच':'dispatch','दिन':'din','बाद':'baad','को':'ko','तक':'tak','वाले':'wale','वाला':'wala','ऑल':'all','सही':'sahi','पक्का':'pakka','रुको':'ruko','रहने':'rehne','छोड़':'chhod','बदल':'badal','बदलो':'badlo','सेव':'save','ओके':'ok','ठीकहै':'theek','पिछला':'pichhla','वापस':'wapas','वापिस':'wapas','बदला':'badla','बदलाव':'badlav','हुआ':'hua','दोबारा':'dobara','दुबारा':'dobara','फिर':'phir','से':'se','बोलो':'bolo','बोलिए':'boliye','बोलिये':'boliye'};
function ordTok(text){
  let t = String(text||'').toLowerCase().replace(/[०-९]/g, c => '०१२३४५६७८९'.indexOf(c));
  t = t.replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/(\d)\s+(?=\d{3}\b)/g, '$1');
  return t.split(/\s+/).filter(Boolean).map(w => ORD_DEV[w] || w);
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
      if (w==='do' && !used && !(nx==='sau' || nx==='hazaar')) break;
      if (w==='ek' && !used && !(nx==='sau' || nx==='hazaar')) break;       // "ek order" means "an order", not 1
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
  [['Sharma','Uniform','Navy',120,1],['Sharma','Uniform','Grey',80,4],['Metro Retail','Shirt','White',300,2]].forEach(([b,i,c,q,n]) => wsRowAdd(d, {[pid('Buyer')]:b, [pid('Item')]:i, [pid('Colour')]:c, [pid('Quantity')]:q, [pid('Due date')]:ordAdd(t,n), [pid('Status')]:'New'}));
  ordStore().hist = []; save();
}
const ordById = id => ordStore().list.find(x => x.id===id);
const ordName = o => o.buyer+' '+o.colour+' '+o.item.toLowerCase();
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
function ordProposal(o, ch){
  const bits = ch.map(c => c.field==='qty' ? ordT('quantity '+c.old+' to '+c.nw, 'quantity '+c.old+' se '+c.nw) : ordT('delivery '+ordFmt(c.old)+' to '+ordFmt(c.nw), 'delivery '+ordFmt(c.old)+' se '+ordFmt(c.nw)));
  return ordT(o.buyer+', '+o.colour.toLowerCase()+' '+o.item.toLowerCase()+', '+o.id+'. '+bits.join('. ')+'. Save it?', o.buyer+' ka '+o.colour.toLowerCase()+' '+o.item.toLowerCase()+' order, '+o.id+'. '+bits.join('. ')+'. Save kar doon?');
}
function ordReadChanges(tk, o, wantDate){     // finds the new quantity and/or date in what was said
  const ch = [], d = ordDate(tk), kw = tk.some(w => /^(delivery|dispatch|due|date|tarikh|deliver|bhejna)$/.test(w));
  const rest = tk.map((w,i) => d && i>=d.i && i<d.j ? '_' : w), nums = ordNums(rest);
  let nw = null; const ij = rest.indexOf('jagah');
  if (ij > 0){ const a = nums.find(n => n.i>ij); if (a) nw = a.v; }
  if (nw===null){ const a = nums.find(n => /^(kar|karo|kardo|kijiye|ho|rakh|badal|set|chahiye)$/.test(rest[n.j]||'') || /^(quantity|qty|ab|new|naya|nayi)$/.test(rest[n.i-1]||'')); if (a) nw = a.v; }
  if (nw===null && nums.length===1 && nums[0].v>=2 && !(d && kw && !rest.some(w=>/^(quantity|qty|pieces|piece|units|unit)$/.test(w)) && !rest.includes('jagah'))) nw = nums[0].v;
  if (nw!==null && nw>0 && !wantDate) ch.push({field:'qty', old:o.qty, nw});
  if (d && (kw || ch.length===0 || wantDate) && d.iso!==o.due) ch.push({field:'due', old:o.due, nw:d.iso});
  if (nw!==null && wantDate && !d && nums.length) ch.push({field:'qty', old:o.qty, nw});
  return ch;
}
function ordDueAnswer(tk){
  const d = ordDate(tk), L = ordStore().list, today = ordToday();
  const line = o => o.buyer+' '+o.colour.toLowerCase()+' '+o.item.toLowerCase()+', '+o.qty;
  if (d){
    const hit = L.filter(o => o.due===d.iso), rel = d.iso===today ? ordT('Today','Aaj') : d.iso===ordAdd(today,1) ? ordT('Tomorrow','Kal') : '', when = rel ? rel+' ('+ordFmt(d.iso)+')' : ordFmt(d.iso);
    return hit.length ? ordT(when+': '+hit.map(line).join('; ')+'.', when+' ko: '+hit.map(line).join('; ')+'.') : ordT('Nothing is due on '+when+'.', when+' ko kuch dispatch nahi karna hai.');
  }
  const up = L.filter(o => o.due>=today).sort((a,b) => a.due<b.due?-1:1);
  return up.length ? ordT('Coming up: '+up.map(o => ordFmt(o.due)+', '+line(o)).join('; ')+'.', 'Aane wale orders: '+up.map(o => ordFmt(o.due)+' ko '+line(o)).join('; ')+'.') : ordT('No orders are due.', 'Koi order baaki nahi hai.');
}
function ordApply(o, ch, undone){            // the order and its history entries are written together
  const st = ordStore(), t = Date.now(), g = uid();
  if (undone) st.hist.forEach(h => { if (undone.includes(h.id)) h.undone = true; });     // so the next undo goes one step further back
  ch.forEach(c => { st.hist.unshift({id:uid(), oid:o.id, name:ordName(o), field:c.field, old:c.old, nw:c.nw, t, g, undo:!!undone}); if (c.field==='qty') o.qty = c.nw; else o.due = c.nw; });
  ordPush(o); st.hist = st.hist.slice(0, 200); save(); if (typeof flash==='function') flash('Saved: '+ordName(o)+', quantity '+o.qty);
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
  const line = h => h.name+', '+(h.field==='qty' ? 'quantity '+h.old+ordT(' to ', ' se ')+h.nw : 'delivery '+ordFmt(h.old)+ordT(' to ', ' se ')+ordFmt(h.nw));
  return list.length ? ordT('Latest changes: ', 'Pichhle badlav: ')+list.map(line).join('; ')+'.' : ordT('No change has been saved yet.', 'Abhi tak koi badlav save nahi hua.');
}
// "wapas karo": proposes the old values of the last save. Like any change, it waits for yes.
function ordUndo(str, tk){
  const st = ordStore(), ids = ordFind(str, tk).map(o => o.id);
  const top = st.hist.find(h => !h.undo && !h.undone && (!ids.length || ids.includes(h.oid)));
  if (!top) return ordT('There is no saved change to undo.', 'Wapas karne ke liye koi badlav nahi hai.');
  const group = st.hist.filter(h => h.oid===top.oid && (top.g ? h.g===top.g : h.t===top.t) && !h.undo), o = ordById(top.oid);
  if (!o || group.some(h => (h.field==='qty' ? o.qty : o.due) !== h.nw)) return ordT('That order has changed since then, so I will not undo it.', 'Us order mein baad mein badlav hua hai, isliye wapas nahi karunga.');
  ORD.pending = {id:o.id, ch:group.map(h => ({field:h.field, old:h.nw, nw:h.old})), undo:group.map(h => h.id)};
  return ordProposal(o, ORD.pending.ch);
}
function ordHandle(text){
  const str = ordTok(text).join(' '), tk = str.split(' ').filter(Boolean);
  if (!tk.length) return ordT('I did not hear anything. Please say it again.', 'Kuch sunai nahi diya. Phir se boliye.');
  const d = ordDate(tk), nums = ordNums(tk.map((w,i) => d && i>=d.i && i<d.j ? '_' : w));
  const again = ordRepeat(str) || ordHistAnswer(str, tk);
  if (again) return again;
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
    if (hasVal){      // a correction: "nahi, 140" or "24 November"
      const ch = ORD.pending.ch.map(c => ({...c})), q = ch.find(c => c.field==='qty'), dt = ch.find(c => c.field==='due');
      const rest = tk.map((w,i) => d && i>=d.i && i<d.j ? '_' : w), n = ordNums(rest);
      if (d && (dt || !q)){ if (dt){ dt.nw = d.iso; } else ch.push({field:'due', old:o.due, nw:d.iso}); }
      else if (n.length){ if (q) q.nw = n[n.length-1].v; else if (dt && n[0].v>=1 && n[0].v<=31 && !d){ const [y,m] = ordToday().split('-').map(Number); dt.nw = y+'-'+String(m).padStart(2,'0')+'-'+String(n[0].v).padStart(2,'0'); } else ch.push({field:'qty', old:o.qty, nw:n[n.length-1].v}); }
      ORD.pending = {id:o.id, ch}; return ordProposal(o, ch);
    }
    if (yes && !no){ const p = ORD.pending; ORD.pending = null; ordApply(o, p.ch, p.undo); return ordT('Saved. '+ordName(o)+': '+p.ch.map(c => c.field==='qty' ? 'quantity is now '+c.nw : 'delivery is now '+ordFmt(c.nw)).join(', ')+'.', 'Save ho gaya. '+ordName(o)+': '+p.ch.map(c => c.field==='qty' ? 'quantity ab '+c.nw+' hai' : 'delivery ab '+ordFmt(c.nw)+' hai').join(', ')+'.'); }
    return ordT('Say yes to save, no to cancel, or give the new value.', 'Save ke liye haan, cancel ke liye nahi, ya naya value boliye.');
  }
  // 3) a new request
  if (!nums.length && !d && /\b(wapas|vapas|undo)\b/.test(str)) return ordUndo(str, tk);
  if (tk.some(w => ORD_YES.test(w)) && tk.length<=3 && !nums.length) return ordT('There is no change waiting to be saved.', 'Abhi save karne ke liye koi badlav nahi hai.');
  const isChange = tk.includes('jagah') || (nums.length && tk.some(w => /^(kar|karo|kardo|kijiye|badal|badlo|change|update|set)$/.test(w))) || (d && tk.some(w => /^(delivery|date|tarikh)$/.test(w)) && tk.some(w => /^(kar|karo|kijiye|badal|badlo|change|update)$/.test(w)));
  if (!isChange && tk.some(w => ORD_QW.test(w))) return ordDueAnswer(tk);
  const found = ordFind(str, tk);
  if (!found.length) return ordT('I could not find that order. Say the buyer name, for example Sharma or Metro.', 'Wo order nahi mila. Buyer ka naam boliye, jaise Sharma ya Metro.');
  if (found.length > 1){ ORD.ask = {ids:found.map(o=>o.id), tk}; return ordT(found[0].buyer+' has '+found.length+' orders: '+found.map(o => o.colour.toLowerCase()+' '+o.item.toLowerCase()+' ('+o.id+')').join(' and ')+'. Which one?', found[0].buyer+' ke '+found.length+' order hain: '+found.map(o => o.colour.toLowerCase()+' '+o.item.toLowerCase()+' ('+o.id+')').join(' aur ')+'. Kaun sa?'); }
  const o = found[0], ch = ordReadChanges(tk, o, false);
  if (!ch.length) return ordT('What should change on '+o.id+'? Say the new quantity or date.', o.id+' mein kya badalna hai? Naya quantity ya date boliye.');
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
const ORD_QUIET = 2000, ORD_LONGEST = 60000, ORD_NOSPEECH = 12000;
const ordTurnOver = (spoke, quiet, total) => spoke ? quiet >= ORD_QUIET || total >= ORD_LONGEST : total >= ORD_NOSPEECH;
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
    let text = ''; try { text = ordClean(await transcribe(await toPCM(blob), ordHearLang())); } catch(e){ ORD.msg = 'The speech model could not run: '+(e.message||'unknown error'); break; }
    if (!text) continue;     // noise or silence is not a command
    ORD.heard = text; ORD.log.push({who:'you', t:text});
    const reply = ordHandle(text); ORD.state = 'speaking'; render();
    await ordSay(reply, true);      // the microphone is not recording while the app speaks
  }
  ordStop();
}
function ordSend(text){ text = String(text||'').trim(); if (!text) return; ORD.heard = text; ORD.log.push({who:'you', t:text}); const r = ordHandle(text); ordSay(r, false); ORD.text = ''; render(); }

// ---- Screen ----
function ordVoiceCard(){
  const st = ordStore(), today = ordToday(), p = ORD.pending, po = p && ordById(p.id);
  const sorted = [...st.list].sort((a,b) => a.due<b.due?-1:1);
  const status = {idle:'Microphone is off', listening:'Listening… speak now', thinking:'Turning your speech into text on this device…', speaking:'Speaking…'}[ORD.state];
  return '<div class="card" style="margin-bottom:14px"><h3>🎤 Change an order by voice</h3><div class="sub" style="margin:0 0 8px">Press Start talking and say, for example: Sharma wale navy order mein 120 ki jagah 150 kar do. The app reads it back. Say haan to save.</div></div>'+
    '<div class="card"><div class="add"><button class="btn" data-or="'+(ORD.on?'stop':'start')+'">'+(ORD.on?'Stop listening':'Start talking')+'</button>'+
    '<select class="field" data-orlang aria-label="Reply language"><option value="hinglish"'+(ordLang()==='hinglish'?' selected':'')+'>Replies in Hinglish</option><option value="en"'+(ordLang()==='en'?' selected':'')+'>Replies in English</option></select></div>'+
    '<div class="sub" style="margin:8px 0 0" id="vmsg">'+esc(ORD.on ? status : (ORD.msg||V.msg||status))+'</div>'+
    (ORD.on && ORD.state==='listening'?'<meter id="orlevel" min="0" max="1" value="0" aria-label="Microphone level" style="width:100%;height:18px;margin-top:8px"></meter><div class="sub" style="margin:4px 0 8px" id="ornote">'+esc(ordMicNote(0, false, 0))+'</div><button class="chip" data-or="done">I have finished</button><div class="sub" style="margin:6px 0 0">Your words appear under “Heard” after you finish, not while you speak.</div>':'')+
    (ORD.heard?'<div class="sub" style="margin:4px 0 0">Heard: <b>'+esc(ORD.heard)+'</b></div>':'')+'</div>'+
    (p&&po?'<div class="card" style="border-color:var(--accent,#7a5af8)"><h3>Waiting for your answer</h3><div>'+esc(ordProposal(po, p.ch))+'</div><div class="add" style="margin-top:8px"><button class="chip" data-or="yes">Yes, save</button><button class="chip" data-or="no">Cancel</button></div></div>':'')+
    (ORD.ask?'<div class="card"><h3>Which order?</h3><div>Say the colour or the order number.</div></div>':'')+
    (ORD.log.length?'<div class="card"><h3>Conversation</h3>'+ORD.log.slice(-8).map(m => '<div class="row"><span><b>'+(m.who==='you'?'You':'App')+':</b> '+esc(m.t)+'</span></div>').join('')+'</div>':'')+
    '<div class="card"><h3>Test without the microphone</h3><div class="sub" style="margin:0 0 8px">Type what you would say. It uses exactly the same steps as speaking.</div><div class="add"><input class="field" id="ortext" placeholder="Sharma wale navy order mein 120 ki jagah 150 kar do" value="'+esc(ORD.text)+'" aria-label="Typed test sentence"><button class="chip" data-or="send">Send</button></div></div>'+
    (sorted.length?'':'<div class="card"><h3>No orders yet</h3><div class="sub" style="margin:0 0 8px">Press Add order, or add 3 sample orders to try the voice change.</div><div class="add"><button class="chip" data-or="seed">Add 3 sample orders</button></div></div>')+
    '<div class="card"><h3>Changes made by voice</h3>'+(st.hist.length?st.hist.slice(0,12).map(h => '<div class="row"><span>'+esc(h.name)+' · '+(h.field==='qty'?'quantity '+h.old+' → '+h.nw:'delivery '+ordFmt(h.old)+' → '+ordFmt(h.nw))+' · '+new Date(h.t).toLocaleString()+'</span></div>').join(''):'<div class="sub">No changes yet. Every saved change is listed here with the old and new value.</div>')+'</div>';
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button[data-or]'); if (!b) return;
  switch (b.dataset.or){
    case 'start': ordStart(); break;
    case 'stop': ordStop(); break;
    case 'done': ORD.done = true; break;
    case 'send': { const el = $('ortext'); ordSend(el ? el.value : ORD.text); break; }
    case 'yes': ordSend('haan'); break;
    case 'no': ordSend('cancel'); break;
    case 'seed': ordSeed(); ORD.pending = ORD.ask = null; ORD.log = []; render(); break;
  }
});
document.addEventListener('input', e => { if (e.target.id==='ortext') ORD.text = e.target.value; });
document.addEventListener('keydown', e => { if (e.target.id==='ortext' && e.key==='Enter'){ e.preventDefault(); ordSend(e.target.value); } });
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.orlang!==undefined){ db.settings.ordLang = e.target.value; save(); } });
