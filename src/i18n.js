// Web edition of ThinkSync Buddy: adapted from the author's ThinkSync Buddy app. See README, "Where the code came from".
// ---- Screen language: English, Hindi or Hinglish. The wording lives in src/i18n.json: {"English text": ["हिन्दी", "Hinglish"]} ----
// Screens are written in English and translated as they appear, so modules need no changes. What the user wrote is never translated.
const TR = /*TSB:TR*/{};
const TRLONG = Object.keys(TR).filter(k=>k.length>=12).sort((a,b)=>b.length-a.length);
const TRPAT = [[/ Needs (.+?)\./, ' इसके लिए $1 चाहिए।', ' Iske liye $1 chahiye.'], [/(\d+) min ago/, '$1 मिनट पहले', '$1 min pehle'], [/(\d+) h ago/, '$1 घंटे पहले', '$1 ghante pehle'], [/^(\d+) words$/, '$1 शब्द', '$1 shabd'], [/^(\d+) sources?$/, '$1 स्रोत', '$1 sources'], [/^(\d+) passages? used$/, '$1 अंश इस्तेमाल हुए', '$1 hisse use hue'], [/^Reading (.+)…$/, '$1 पढ़ा जा रहा है…', '$1 padha ja raha hai…'], [/^All your pages and meetings \((\d+)\) are used automatically\.$/, 'आपके सभी पेज और मीटिंग ($1) अपने-आप इस्तेमाल होते हैं।', 'Aapke saare pages aur meetings ($1) apne-aap use hote hain.'], [/^Score so far: (\d+) of (\d+) answered\.$/, 'अब तक का स्कोर: $2 में से $1 सही।', 'Ab tak ka score: $2 mein se $1 sahi.'], [/^(\d+) of (\d+)$/, '$1 / $2', '$1 / $2'], [/^Gemma is working on (\d+) notes?…$/, 'Gemma $1 नोट पर काम कर रहा है…', 'Gemma $1 note par kaam kar raha hai…'], [/^Reminder added: (.+)$/, 'रिमाइंडर जोड़ा गया: $1', 'Reminder joda gaya: $1'], [/^Reminder updated: (.+)$/, 'रिमाइंडर बदला गया: $1', 'Reminder badla gaya: $1'], [/^Reminder set for (.+)$/, 'रिमाइंडर लगाया गया: $1', 'Reminder lagaya gaya: $1'], [/^(\d+) ticked items?$/, '$1 टिक किए आइटम', '$1 tick kiye items'], [/^(\d+) passages? used$/, '$1 अंश इस्तेमाल हुए', '$1 hisse use hue'], [/· edited/, '· बदला गया', '· edit hua'],
  [/^Good morning$/, 'सुप्रभात', 'Good morning'], [/^Good afternoon$/, 'नमस्ते', 'Namaste'], [/^Good evening$/, 'शुभ संध्या', 'Good evening'],
  [/^Theme: System$/, 'थीम: सिस्टम', 'Theme: System'], [/^Theme: Light$/, 'थीम: लाइट', 'Theme: Light'], [/^Theme: Dark$/, 'थीम: डार्क', 'Theme: Dark'], [/^Theme: Vibrant$/, 'थीम: वाइब्रेंट', 'Theme: Vibrant']];
const uiLang = () => db.settings.ui==='hi' ? 0 : db.settings.ui==='hing' ? 1 : -1;
function trText(t){
  const i = uiLang(); if (i<0 || !/[A-Za-z]{2}/.test(t)) return t;
  const core = t.trim(), hit = TR[core]; if (hit) return t.replace(core, () => hit[i]);
  let out = t;
  for (const k of TRLONG) if (out.includes(k)) out = out.split(k).join(TR[k][i]);
  for (const p of TRPAT) out = out.replace(p[0], p[i+1]);
  return out;
}
function trNode(n){
  if (n.nodeType===3){ const p = n.parentElement; if (!p || p.closest('[contenteditable],textarea,script,style,[data-notr]')) return; const v = trText(n.nodeValue); if (v!==n.nodeValue) n.nodeValue = v; return; }
  if (n.nodeType!==1 || n.closest('[contenteditable],[data-notr]')) return;
  const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT), list = []; let x; while ((x = w.nextNode())) list.push(x); list.forEach(trNode);
  [n, ...n.querySelectorAll('[placeholder],[aria-label],[title]')].forEach(e => ['placeholder','aria-label','title'].forEach(a => { const v = e.getAttribute(a); if (v){ const r = trText(v); if (r!==v) e.setAttribute(a, r); } }));
}
function uiLangRow(){ return '<div class="set"><div>Screen language<small>The language of the menus and buttons</small></div><div class="seg" data-notr>'+[['','English'],['hi','हिन्दी'],['hing','Hinglish']].map(([v,l])=>'<button data-ui="'+v+'" class="'+((db.settings.ui||'')===v?'on':'')+'">'+l+'</button>').join('')+'</div></div>'; }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-ui]'); if (b && (db.settings.ui||'')!==b.dataset.ui){ db.settings.ui = b.dataset.ui; try { localStorage.setItem(KEY, JSON.stringify(db)); } catch(e){} location.reload(); } });
function startTr(){
  document.documentElement.lang = db.settings.ui==='hi' ? 'hi' : 'hi-Latn';
  new MutationObserver(ms => { for (const m of ms){ if (m.type==='characterData') trNode(m.target); else m.addedNodes.forEach(trNode); } }).observe(document.body, {childList:true, subtree:true, characterData:true});
  trNode(document.body);
}
if (uiLang()>=0) startTr();
