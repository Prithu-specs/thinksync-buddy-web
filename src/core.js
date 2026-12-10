// Web edition of ThinkSync Buddy: adapted from the author's ThinkSync Buddy app. See README, "Where the code came from".
const KEY = 'talkbuddy.v1';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);
const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const BLOCKS = ['p','h','todo','bullet','num','toggle','callout','quote','code','divider'], LISTK = ['todo','bullet','num'];
let storageOK = true, saveTimer, db = load();
let s = {view:'home', pid:null, nid:null, q:'', share:false, confirmDel:false, alerts:[]};
let V = {q:[], state:'idle', mode:'', pid:null, msg:'', t0:0, rec:null, timer:0, ollama:null};

// ---- Modules: each feature is a separate file; a build includes some of them, and the user switches them on or off ----
const MODS = {};       // filled in by the module files that are part of this build
const CATALOG = {
  notes:   {title:'Notes and tasks', desc:'Pages, sticky notes, tasks and reminders.'},
  talk:    {title:'Meetings', desc:'Record a meeting, turn the speech into text on this device and get a summary. Also dictation into notes.'},
  standin: {title:'Stand-in', desc:'Attends a meeting for you, asks and answers from what it has learned about you, and reports back.', needs:'talk'},
  voice:   {title:'Human voice', desc:'Lets the stand-in speak in a natural or cloned voice, not the robotic system voice.', needs:'standin'},
  workspace:{title:'Workspace', desc:'A full workspace: pages inside pages, favourites, icons, links between pages, version history, and trackers (tracking lists) with table, board, list, calendar and gallery views.', needs:'notes'},
  team:    {title:'Channels', desc:'Private topic chats on this device: threads, reactions, pins, saved items, scheduled messages, /remind, status and Do Not Disturb. Nothing leaves the device.'},
  backup:  {title:'Protected backup', desc:'One encrypted backup file of everything, saved only on this device (or a folder you choose, such as an external drive). Only your passphrase opens it.'},
  orders:  {title:'Voice changes for order book', desc:'A workshop owner changes an order by speaking, hears the exact change read back, confirms or corrects it aloud, and asks what is due. Everything stays on this device.', needs:'workspace'},
  gst:     {title:'GST (optional)', desc:'For GST users: sales invoices, GST split and input tax credit status on vendor bills, and the 45 day warning for Udyam vendors. It records what you say; it does not file returns.', needs:'orders'},
  books:   {title:'Accounts', desc:'Sales, purchases, sundry debtors and creditors, and expenses such as CA, lawyer, medical and travel, by voice. A file for your CA.', needs:'orders'},
  coach:   {title:'Meeting coach', desc:'Ask what you missed after a meeting. Answers quote the transcript and say how sure they are. Also asks for consent before recording.', needs:'talk'},
  notebook:{title:'Notebooks', desc:'Add documents and notes as sources, then ask questions answered only from them, with citations.', needs:'talk'}};
const ORDER = ['notes','talk','standin','voice','notebook','workspace','team','backup','orders','gst','books','coach'];
const quickText = n => [n.title, n.b].concat((n.list||[]).map(i=>i.t), n.labels||[]).filter(Boolean).join(' ');
const installed = n => !!MODS[n];
const avail = n => installed(n) || (typeof LAZY!=='undefined' && !!LAZY[n]);
const has = n => installed(n) && !!(db.settings.mods||{})[n] && (!CATALOG[n].needs || has(CATALOG[n].needs));
const needsWelcome = () => !db.settings.mods && (Object.keys(MODS).length > 1 || typeof LAZY!=='undefined');
let WELCOME = {};
function welcomeHtml(){
  ORDER.filter(avail).forEach(n => { if (!(n in WELCOME)) WELCOME[n] = n!=='gst' && (typeof LAZY==='undefined' || n==='notes'); });   // GST is only for those who choose it
  const IC={notes:'📝',talk:'🎙️',standin:'🧑\u200d💼',voice:'🔊',notebook:'📚',workspace:'📊',team:'💬',backup:'🔒',orders:'📦'}, SH={notes:'Notes',talk:'Meetings',standin:'Stand-in',voice:'Voice',notebook:'Notebooks',workspace:'Trackers',team:'Topic Chats',backup:'Backup',orders:'Orders',gst:'GST',books:'Accounts'};
  return '<div class="wrap"><div class="h1">Pick your tools</div><div class="sub">Tap to choose. Add or remove any later.</div><div class="card">'+uiLangRow()+'</div>'+
    '<div class="wgrid">'+ORDER.filter(avail).map(n => '<label class="wtile" title="'+(CATALOG[CATALOG[n].needs||'x']?'Needs '+CATALOG[CATALOG[n].needs].title+'. ':'')+CATALOG[n].desc.replace(/"/g,'&quot;')+'"><input type="checkbox" data-wm="'+n+'"'+(WELCOME[n]?' checked':'')+'><span class="wic">'+(IC[n]||'✨')+'</span><b>'+(SH[n]||CATALOG[n].title)+'</b><i class="wok">✓</i></label>').join('')+'</div>'+
    '<div class="sub" style="margin:10px 0 0"><button class="chip" data-act="welcomebiz">Small business only: orders, GST, accounts, backup</button></div>'+
    '<button class="btn bigstart" data-act="welcomego">Start ▶</button></div>';
}
function chooseModules(pick){
  const mods = {}; ORDER.filter(avail).forEach(n => { mods[n] = !!pick[n]; });
  ORDER.forEach(n => { if (mods[n]) for (let d = CATALOG[n].needs; d && avail(d); d = CATALOG[d].needs) mods[d] = true; });   // a chosen feature brings everything it needs, all the way down
  if (!Object.values(mods).some(Boolean)) mods[ORDER.find(avail)] = true;
  if (typeof LAZY!=='undefined'){ info('Installing… one moment'); (async () => { try { for (const n of ORDER.filter(x=>mods[x])) await modInstall(n); Object.assign(db.settings, {mods, firstUse:Date.now(), nextAsk:Date.now()+15*864e5}); save(); s.view = 'home'; render(); info('Installed'); } catch(e){ info(e.message || 'Install failed'); } })(); return; }
  Object.assign(db.settings, {mods, firstUse:Date.now(), nextAsk:Date.now()+15*864e5}); save(); s.view = 'home'; render();
}
function setModule(n, on){
  const mods = db.settings.mods = Object.assign({}, db.settings.mods);
  mods[n] = on;
  if (on && CATALOG[n].needs && installed(CATALOG[n].needs)) setModule(CATALOG[n].needs, true);
  save(); render();
}
function featuresCard(){
  return '<div class="card"><h3>Features</h3><div class="sub" style="margin:0 0 6px">Use only what you need. Turning a feature off hides it; your notes and settings are kept.</div>'+
    ORDER.map(n => '<div class="set"><div>'+CATALOG[n].title+'<small>'+CATALOG[n].desc+(CATALOG[n].needs?' Needs '+CATALOG[CATALOG[n].needs].title+'.':'')+'</small></div>'+
      (installed(n) ? '<div class="seg">'+[['on','On'],['off','Off']].map(([v,l])=>'<button data-act="modset" data-id="'+n+'" data-val="'+v+'" class="'+(has(n)===(v==='on')?'on':'')+'">'+l+'</button>').join('')+'</div>'+(typeof LAZY!=='undefined' ? '<button class="ghost" data-act="modremove" data-id="'+n+'">Remove</button>' : '')
                    : (typeof LAZY!=='undefined' && LAZY[n] ? '<button class="ghost" data-act="modinstall" data-id="'+n+'">Install ('+Math.round(LAZY[n].size/1024)+' KB)</button>' : '<div class="v">Not in this edition</div>'))+'</div>').join('')+
    (ORDER.every(installed) || typeof LAZY!=='undefined' ? '' : '<div class="sub" style="margin:8px 0 0">This is the '+EDITION+' edition. The full ThinkSync Buddy includes everything listed here.</div>')+'</div>';
}
// A gentle suggestion: at most one, first after 15 days and then once every 30 days, never while recording, and it can be switched off for good.
function suggestion(){
  const st = db.settings;
  if (!st.mods || st.noAsk || V.state!=='idle' || Date.now() < (st.nextAsk||0)) return null;
  const off = ORDER.find(n => installed(n) && !st.mods[n] && (!CATALOG[n].needs || st.mods[CATALOG[n].needs]));
  if (off) return {n:off, add:true};
  const missing = ORDER.find(n => !installed(n));
  return missing ? {n:missing, add:false} : null;
}
function suggestHtml(){
  const g = suggestion(); if (!g) return '';
  const c = CATALOG[g.n];
  return '<div class="card" style="border-color:var(--accent)"><h3>'+(g.add ? 'Would you like to try '+c.title+'?' : 'Enjoying ThinkSync Buddy?')+'</h3>'+
    (g.add ? c.desc+' You can turn it off again in Settings.' : 'The full edition also has '+c.title+': '+c.desc)+
    '<div class="add" style="margin-top:10px">'+(g.add ? '<button class="chip" data-act="sugyes" data-id="'+g.n+'">Yes, add it</button>' : '')+'<button class="chip" data-act="sugno">'+(g.add?'Not now':'Thanks, noted')+'</button><button class="chip" data-act="sugnever">Don\'t ask again</button></div></div>';
}

function vmsg(m){ V.msg = m; const el = $('vmsg'); if (el) el.textContent = m; if (typeof holdMirror==='function') holdMirror(m); }
function vtime(){ const n = Math.floor((Date.now()-V.t0)/1000); return Math.floor(n/60)+':'+String(n%60).padStart(2,'0'); }

function seed(){
  return {settings:{theme:'system'}, quick:[{id:uid(),b:'Sticky notes live here. Pin the ones that matter.',c:1,pin:false}], tasks:[],
    pages:[{id:uid(),kind:'page',title:'Welcome to ThinkSync Buddy',updated:Date.now(),blocks:[
      {id:uid(),k:'p',t:'This is a page. Click anywhere and type.'},
      {id:uid(),k:'h',t:'Shortcuts'},
      {id:uid(),k:'bullet',t:'Press Enter for a new line'},
      {id:uid(),k:'bullet',t:'Type "# " for a heading, "- " for a bullet, "[] " for a to-do'},
      {id:uid(),k:'todo',t:'Tick this off',done:false}]}]};
}
function norm(d){
  const arr = v => Array.isArray(v) ? v : [];
  const pf = d.profile||{};
  return {settings:Object.assign({theme:'system'}, d.settings||{}), profile:{name:String(pf.name||''),about:String(pf.about||''),facts:arr(pf.facts).map(String),history:arr(pf.history).slice(0,8).map(h=>({t:+h.t||0,source:String(h.source||''),changes:arr(h.changes).map(String),soul:String(h.soul||''),user:String(h.user||'')})),lastLearn:+pf.lastLearn||0,soul:String(pf.soul||''),user:String(pf.user||''),answers:Object.fromEntries(Object.entries(pf.answers&&typeof pf.answers==='object'?pf.answers:{}).map(([k,v])=>[k,String(v||'')]))},
    pages:arr(d.pages).map(p=>({id:String(p.id||uid()),parent:String(p.parent||''),fav:!!p.fav,icon:String(p.icon||'').slice(0,4),kind:p.kind==='meeting'?'meeting':'page',consent:!!p.consent,coach:arr(p.coach).filter(a=>a&&typeof a==='object').slice(-8).map(a=>({id:String(a.id||uid()),t:+a.t||0,q:String(a.q||''),partial:!!a.partial,summary:String(a.summary||''),points:arr(a.points).map(x=>({point:String((x&&x.point)||''),confidence:['high','medium','guess'].includes(x&&x.confidence)?x.confidence:'guess',lens:String((x&&x.lens)||''),ask:String((x&&x.ask)||''),quotes:arr(x&&x.quotes).map(q=>({n:+(q&&q.n)||0,t:String((q&&q.t)||'')}))}))})),title:String(p.title||''),updated:+p.updated||Date.now(),transcript:String(p.transcript||''),brief:String(p.brief||''),active:!!p.active,link:String(p.link||''),when:String(p.when||''),mins:+p.mins>0?+p.mins:60,auto:!!p.auto,joined:!!p.joined,log:arr(p.log).map(l=>({t:+l.t||0,kind:String(l.kind||''),heard:String(l.heard||''),said:String(l.said||'')})),
      blocks:arr(p.blocks).map(b=>({id:String(b.id||uid()),k:BLOCKS.includes(b.k)?b.k:'p',t:String(b.t||''),done:!!b.done,rem:String(b.rem||''),body:String(b.body||''),open:!!b.open}))})),
    quick:arr(d.quick).map(n=>({id:String(n.id||uid()),title:String(n.title||''),b:String(n.b||''),list:Array.isArray(n.list)?n.list.map(i=>({id:String(i.id||uid()),t:String(i.t||''),done:!!i.done})):null,c:+n.c>=0&&+n.c<=11?+n.c:1,pin:!!n.pin,arch:!!n.arch,trash:+n.trash||0,labels:arr(n.labels).map(String).filter(Boolean),tid:String(n.tid||''),remText:String(n.remText||''),media:arr(n.media).map(m=>({id:String(m.id||''),kind:['img','draw','aud'].includes(m.kind)?m.kind:'img',dur:+m.dur||0})).filter(m=>m.id),created:+n.created||Date.now(),updated:+n.updated||Date.now()})),
    tasks:arr(d.tasks).map(t=>({id:String(t.id||uid()),t:String(t.t||''),done:!!t.done,due:String(t.due||''),notified:!!t.notified,repeat:['daily','weekly','monthly','yearly'].includes(t.repeat)?t.repeat:'',base:String(t.base||''),qid:String(t.qid||''),from:String(t.from||'')})),
    dbs:Array.isArray(d.dbs)?d.dbs:[],
    channels:Array.isArray(d.channels)?d.channels:[],
    orders:d.orders&&typeof d.orders==='object'?d.orders:{},
    recipes:arr(d.recipes).map(r=>({id:String(r.id||uid()),name:String(r.name||''),prompt:String(r.prompt||''),many:!!r.many})),
    notebooks:arr(d.notebooks).map(n=>({id:String(n.id||uid()),title:String(n.title||''),updated:+n.updated||Date.now(),all:!!n.all,outputs:arr(n.outputs).map(o=>({id:String(o.id||uid()),type:String(o.type||''),name:String(o.name||''),t:+o.t||0,data:o.data})),sources:arr(n.sources).map(x=>({id:String(x.id||uid()),title:String(x.title||''),text:String(x.text||''),added:+x.added||0})),chat:arr(n.chat).map(x=>({id:String(x.id||uid()),q:String(x.q||''),a:String(x.a||''),t:+x.t||0,err:!!x.err,cites:arr(x.cites).map(y=>({n:+y.n||0,title:String(y.title||''),t:String(y.t||'')}))}))}))};
}
function load(){
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && Array.isArray(d.pages)) return norm(d); }
  catch(e){ storageOK = false; }
  try { localStorage.setItem(KEY+'.probe','1'); localStorage.removeItem(KEY+'.probe'); } catch(e){ storageOK = false; }
  return norm(seed());
}
function save(){
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch(e){ storageOK = false; $('warn').hidden = false; } }, 250);
}
const page = () => db.pages.find(p => p.id === s.pid);
const touch = p => { p.updated = Date.now(); save(); if (typeof histMaybe==='function') histMaybe(p); };
function ago(ts){ const m = Math.round((Date.now()-ts)/60000); if (m<1) return 'just now'; if (m<60) return m+' min ago'; if (m<1440) return Math.round(m/60)+' h ago'; return new Date(ts).toLocaleDateString([], {day:'numeric',month:'short'}); }
const fmtDue = d => new Date(d).toLocaleString([], {weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const openCount = () => db.tasks.filter(t=>!t.done).length + db.pages.flatMap(p=>p.blocks).filter(b=>b.k==='todo'&&!b.done).length;
function applyTheme(){
  const t = db.settings.theme;
  if (t==='system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
  if (db.settings.vib && db.settings.vib!=='plum') document.documentElement.setAttribute('data-vib', db.settings.vib); else document.documentElement.removeAttribute('data-vib');
  $('themebtn').textContent = 'Theme: ' + t[0].toUpperCase() + t.slice(1);
  let silk = document.getElementById('silk');   // the flowing silk shapes only exist in the Vibrant look
  if (t==='vibrant' && !silk){ silk = document.createElement('div'); silk.id = 'silk'; silk.setAttribute('aria-hidden', 'true');
    silk.innerHTML = '<svg viewBox="0 0 1440 420" preserveAspectRatio="none"><path class="s2" d="M0 260C180 200 320 330 520 270S860 150 1060 230 1320 300 1440 220V420H0Z"/><path class="s1" d="M0 330C220 270 380 380 600 320S940 230 1140 300 1340 360 1440 300V420H0Z"/></svg>'; document.body.insertBefore(silk, document.body.firstChild); }
  else if (t!=='vibrant' && silk) silk.remove();
}
function pageText(p){
  return (p.title||'Untitled') + '\n\n' + p.blocks.map(b => b.k==='h' ? '\n# '+b.t : b.k==='todo' ? (b.done?'[x] ':'[ ] ')+b.t : b.k==='bullet' ? '- '+b.t : b.t).join('\n');
}
function saveText(name, text){
  if (window.__TAURI__){ window.__TAURI__.core.invoke('save_text_file', {name, content:text}).then(p => { try { flash('Saved in Documents/ThinkSync Buddy Meetings'); vmsg('Saved in Documents/ThinkSync Buddy Meetings: '+name); noteSend('ThinkSync Buddy', 'Saved '+name+' in Documents/ThinkSync Buddy Meetings'); } catch(e){} }, e => { try { vmsg('Could not save the file: '+e); } catch(_){} }); return; }
  flash('Saved: '+name); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type:'text/markdown'})); a.download = name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href), 2000); }
function meetingMd(p){
  const d = new Date(p.when || p.updated), L = ['# '+(p.title||'Untitled meeting'), '', '- Date: '+d.toLocaleString()];
  if (p.link) L.push('- Link: '+p.link);
  L.push('- Saved from ThinkSync Buddy', '');
  p.blocks.forEach(b=>{ if (b.k==='h') L.push('', '## '+b.t, ''); else if (b.k==='todo') L.push('- ['+(b.done?'x':' ')+'] '+b.t); else if (b.k==='bullet') L.push('- '+b.t); else if (b.t.trim()) L.push(b.t, ''); });
  L.push('', '## Transcript', '', p.transcript.trim() || '(No transcript yet.)', '');
  return L.join('\n').replace(/\n{3,}/g, '\n\n');
}
function transcriptMd(p){
  const d = new Date(p.when || p.updated), L = ['# Transcript: '+(p.title||'Untitled meeting'), '', '- Date: '+d.toLocaleString()];
  if (p.link) L.push('- Link: '+p.link);
  L.push('- Saved from ThinkSync Buddy', '', p.transcript.trim() || '(No transcript yet.)', '');
  return L.join('\n');
}
function saveTranscriptMd(p){
  const d = new Date(p.when || p.updated), day = d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  saveText(day+' '+((p.title||'Meeting').replace(/[\\/:*?"<>|#]+/g,' ').trim().slice(0,60)||'Meeting')+' transcript.md', transcriptMd(p));
}
function saveMeetingMd(p){
  const d = new Date(p.when || p.updated), day = d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  saveText(day+' '+((p.title||'Meeting').replace(/[\\/:*?"<>|#]+/g,' ').trim().slice(0,60)||'Meeting')+'.md', meetingMd(p));
}
function newPage(kind){
  const p = {id:uid(),kind:kind||'page',title:'',updated:Date.now(),transcript:'',brief:'',log:[],active:false,link:'',when:'',mins:60,auto:false,joined:false,blocks:[{id:uid(),k:'p',t:''}]};
  if (kind==='meeting'){
    p.title = 'Meeting ' + new Date().toLocaleDateString([], {day:'numeric',month:'short'});
    p.blocks = [['h','Attendees'],['bullet',''],['h','Notes'],['p',''],['h','Decisions'],['bullet',''],['h','Action items'],['todo','']].map(([k,t])=>({id:uid(),k,t,done:false}));
  }
  db.pages.push(p); s.view='page'; s.pid=p.id; s.share=false; s.confirmDel=false; save(); render();
  const el = kind==='meeting' ? document.querySelector('.blk') : document.querySelector('[data-title]'); if (el) el.focus();
}
function focusBlock(id, off){
  const el = document.querySelector('[data-bid="'+id+'"]'); if (!el) return;
  el.focus(); const r = document.createRange(), n = el.firstChild;
  if (n && n.nodeType===3) r.setStart(n, Math.min(off, n.length)); else r.setStart(el, 0);
  r.collapse(true); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
}
function caret(el){
  const sel = getSelection(); if (!sel.rangeCount) return 0;
  const r = sel.getRangeAt(0), pre = r.cloneRange(); pre.selectNodeContents(el); pre.setEnd(r.startContainer, r.startOffset);
  return pre.toString().length;
}
const NAVIC = {home:'🏠',quick:'🗒️',tasks:'✅',meetings:'🎤',recipes:'✍️',notebooks:'📚',dbs:'🗂️',team:'💬',orders:'📦',settings:'⚙️',pages:'📄'};
const nb = (v,l,extra) => '<button data-v="'+v+'" aria-label="'+l+'" class="'+(s.view===v?'on':'')+'"><span class="ni">'+(NAVIC[v]||'')+'</span><span class="nl">'+l+'</span>'+(extra||'')+'</button>';
const ICONRX = [[/save|download|export/i,'⬇️'],[/import|upload/i,'⬆️'],[/delete|remove|clear|trash/i,'🗑️'],[/copy/i,'📋'],[/record|dictate|speak|mic/i,'🎙️'],[/summar|generate|make|run|write|studio/i,'✨'],[/share|send|email|whatsapp/i,'📤'],[/ask|search|find/i,'🔎'],[/edit|rename/i,'✏️'],[/undo|restore|back/i,'↩️'],[/new|add|create|\+/i,'➕'],[/stop|cancel|close/i,'⏹️'],[/pin|star/i,'📌'],[/archive/i,'📦']];
const TOOLIC = {p:'🔤', h:'🅷', todo:'☑️', bullet:'•', num:'🔢', toggle:'▸', callout:'💡', quote:'❝', code:'⌨️', divider:'➖'};
const EYEB = {'Notepad':'Your writing','Sticky notes':'Quick thoughts','Tasks and reminders':'Stay on track','Notebooks':'Ask your documents','Write for me':'Let it draft','Trackers':'Keep it in order','Topic Chats':'One chat per topic','Settings':'Make it yours','Meetings':'Capture the call','Search':'Find anything','Interview':'Get to know you'};
const MSGIC = [[/^React$/,'😀'],[/^Reply/,'↩️'],[/^(Un)?[Pp]in$/,'📌'],[/^(Save for later|Unsave)$/,'🔖'],[/^Make a task$/,'✅'],[/^Make a note$/,'📝'],[/^Edit$/,'✏️'],[/^Delete$/,'🗑️']];
function polish(root){
  root.querySelectorAll('.msg .tools button[data-tm]:not([data-ic2])').forEach(b => { b.dataset.ic2 = '1'; const t = b.textContent.trim(), m = MSGIC.find(r=>r[0].test(t)); if (m){ b.title = t; b.setAttribute('aria-label', t); b.innerHTML = '<span class="emo">'+m[1]+'</span>'+(/^Reply \(/.test(t) ? ' <small>'+t.slice(6)+'</small>' : ''); } });
  root.querySelectorAll('.wrap').forEach(w => { const h1 = w.querySelector(':scope > .h1'); if (h1 && h1.textContent.trim()==='Write for me' && !w.querySelector(':scope > .cols2')){ const k = document.createElement('div'); k.className = 'cols2'; [...w.querySelectorAll(':scope > .card')].forEach(x => k.appendChild(x)); w.appendChild(k); } });
  root.querySelectorAll('.wrap').forEach(w => { const h1 = w.querySelector(':scope > .h1'); if (h1 && h1.textContent.trim()==='Settings' && !w.querySelector(':scope > .cols')){ const cols = document.createElement('div'); cols.className = 'cols'; [...w.querySelectorAll(':scope > .card')].forEach(k => cols.appendChild(k)); w.appendChild(cols); } });   // one calm header on every screen: small eyebrow, serif title, one-line caption
  root.querySelectorAll('.wrap > .h1:not([contenteditable])').forEach(h => { const w = h.parentElement; if (w.classList.contains('home2') || w.querySelector(':scope > .eyebrow')) return; const t = h.textContent.trim(); if (EYEB[t]){ const e = document.createElement('div'); e.className = 'eyebrow'; e.textContent = EYEB[t]; w.insertBefore(e, h); }
    const s = h.nextElementSibling; if (s && s.classList.contains('sub')){ s.title = s.textContent; s.classList.add('one'); } });
}
function iconify(root){ polish(root);
  root.querySelectorAll('.chip').forEach(b => { if (b.dataset.tl) return; if (!b.closest('.tool') && !/^\s*\+/.test(b.textContent||'')) return; b.dataset.tl = '1'; const label = (b.textContent||'').replace(/^\s*\+\s*/, '').trim(); if (!label) return;
    const ic = TOOLIC[b.dataset.add] || {checklist:'✅',image:'🖼️',photo:'📷',drawing:'✏️','voice note':'🎙️'}[label.toLowerCase()] || (/favou?rite/i.test(label) ? '⭐' : /^icon/i.test(label) ? '🙂' : /link/i.test(label) ? '🔗' : /sub-?page/i.test(label) ? '📄' : /history/i.test(label) ? '🕘' : /rename/i.test(label) ? '✏️' : /share/i.test(label) ? '📤' : /delete|confirm/i.test(label) ? '🗑️' : /dictate/i.test(label) ? '🎙️' : /teach/i.test(label) ? '🧠' : '•');
    b.innerHTML = '<span class="ci emo">'+ic+'</span><span class="cl"></span>'; b.lastChild.textContent = label; b.setAttribute('aria-label', label); b.title = label; if (!b.closest('.tool')) b.classList.add('ico'); });
  root.querySelectorAll('.tiles .tile').forEach(b => { const l = b.querySelector('span:not(.ti)'); if (l){ b.setAttribute('aria-label', l.textContent.trim()); b.title = l.textContent.trim(); } });
  root.querySelectorAll('button.act').forEach(b => { if (b.querySelector('.ti')) return; const k = b.dataset.v || b.dataset.act, ic = NAVIC[k] || {newpage:'📄',newmeeting:'🎤'}[k]; if (ic) b.insertAdjacentHTML('afterbegin','<span class="ti" style="font-size:34px;display:block">'+ic+'</span>'); });
  root.querySelectorAll('.chip,.btn,.ghost').forEach(b => { if (b.dataset.ic || b.querySelector('.ti')) return; b.dataset.ic = '1';
    const tx = (b.textContent||'').trim(); if (!tx || /^[\p{Extended_Pictographic}]/u.test(tx)) return;
    const m = ICONRX.find(r=>r[0].test(tx)); if (m) b.insertAdjacentHTML('afterbegin', '<span class="ci">'+m[1]+'</span>'); });
}

function blockHtml(b, i, arr){
  const PH = {h:'Heading',todo:'To-do',bullet:'List item',num:'List item',toggle:'Toggle title',callout:'Callout',quote:'Quote',code:'Code'};
  const ed = '<div class="blk'+(b.k==='h'?' h':b.k==='code'?' code':'')+'" contenteditable data-bid="'+b.id+'" data-ph="'+(PH[b.k]||'Type something')+'">'+esc(b.t)+'</div>';
  if (b.k==='todo') return '<div class="b'+(b.done?' done':'')+'"><input type="checkbox" data-bdone="'+b.id+'"'+(b.done?' checked':'')+' aria-label="Done">'+ed+'</div>';
  if (b.k==='bullet') return '<div class="b"><span class="dot">•</span>'+ed+'</div>';
  if (b.k==='num'){ let n = 1, j = i-1; while (j>=0 && arr[j].k==='num'){ n++; j--; } return '<div class="b"><span class="dot" style="min-width:20px">'+n+'.</span>'+ed+'</div>'; }
  if (b.k==='toggle') return '<div class="b"><button class="x" data-tog="'+b.id+'" aria-label="Open or close">'+(b.open?'▾':'▸')+'</button>'+ed+'</div>'+(b.open ? '<div class="b" style="margin-left:26px"><div class="blk" contenteditable data-bbody="'+b.id+'" data-ph="Hidden content">'+esc(b.body)+'</div></div>' : '');
  if (b.k==='callout') return '<div class="b callout"><span>💡</span>'+ed+'</div>';
  if (b.k==='quote') return '<div class="b quote">'+ed+'</div>';
  if (b.k==='divider') return '<div class="b"><hr class="bdiv"><button class="x" data-bdel="'+b.id+'" aria-label="Remove divider">×</button></div>';
  return '<div class="b">'+ed+'</div>';
}
function taskHtml(t){
  const late = t.due && !t.done && new Date(t.due) < new Date();
  return '<div class="task'+(t.done?' done':'')+'"><input type="checkbox" data-tdone="'+t.id+'"'+(t.done?' checked':'')+' aria-label="Done"><span class="tt">'+esc(t.t)+'</span>'+
    (t.repeat?'<span class="due">↻ '+t.repeat+'</span>':'')+(t.due?'<span class="due'+(late?' late':'')+'">'+esc(fmtDue(t.due))+'</span>':'')+'<button class="x" data-act="deltask" data-id="'+t.id+'" aria-label="Delete task">×</button></div>';
}
function pageRows(list){
  return list.map(p=>'<button class="row" data-p="'+p.id+'"><span>'+esc(p.title||'Untitled')+'</span><small>'+ago(p.updated)+'</small></button>').join('');
}
function pageTiles(list, ic, act, newLabel){   // list as a grid of cards, ending with a dashed "new" card
  return '<div class="ptiles">'+list.map(p=>'<button class="ptile" data-p="'+p.id+'"><span class="pti">'+(p.icon||ic)+'</span><b>'+esc(p.title||'Untitled')+'</b><small>'+ago(p.updated)+'</small></button>').join('')+'<button class="ptile new" data-act="'+act+'"><span class="pti">＋</span><b>'+newLabel+'</b></button></div>';
}
const ptile = (at, ic, t, sub, cls) => '<button class="ptile '+(cls||'')+'" '+at+'><span class="pti">'+ic+'</span><b>'+t+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</button>';
function pageTree(parent, depth){
  const ids = new Set(db.pages.map(p=>p.id)), kids = db.pages.filter(p => p.kind==='page' && (parent ? p.parent===parent : (!p.parent || !ids.has(p.parent))));
  const fav = !parent ? db.pages.filter(p=>p.kind==='page' && p.fav) : [];
  const btn = (p,d,star) => '<button data-p="'+p.id+'" class="'+(s.view==='page'&&s.pid===p.id?'on':'')+'" style="padding-left:'+(12+d*14)+'px">'+(star?'★ ':'')+(p.icon?p.icon+' ':'')+esc(p.title||'Untitled')+'</button>';
  return (fav.length ? fav.map(p=>btn(p,0,true)).join('')+'<div style="height:6px"></div>' : '')+kids.map(p=>btn(p,depth,false)+pageTree(p.id,depth+1)).join('');
}
function render(){
  $('nav').innerHTML = nb('home','Home')+(has('notes')?nb('pages','Notepads')+nb('quick','Sticky notes')+nb('tasks','Tasks and reminders','<span class="count">'+openCount()+'</span>'):'')+(has('talk')?nb('meetings','Meetings')+nb('recipes','Write for me'):'')+(has('notebook')?nb('notebooks','Notebooks'):'')+(has('workspace')?nb('dbs','Trackers'):'')+(has('team')?nb('team','Topic Chats'):'');
  $('nav2').innerHTML = nb('settings','Settings');
  document.querySelector('.sec').hidden = !has('notes');
  $('tree').innerHTML = !has('notes') ? '' : pageTree('', 0);
  $('tabbar').innerHTML = nb('home','Home')+(has('notes')?nb('pages','Notepad')+nb('quick','Notes')+nb('tasks','Tasks'):'')+(has('talk')&&!has('notes')?nb('meetings','Meetings'):'')+(has('notebook')?nb('notebooks','Notebooks'):'')+nb('settings','Settings');
  if (typeof dockPlace==='function') dockPlace();   // the bottom menu is drawn now, so the floating bar can keep clear of it
  $('warn').hidden = storageOK;
  const now = new Date(), M = $('main'); let h = '';

  if (needsWelcome()){ h = welcomeHtml(); }
  else if (s.q.trim()){
    const q = s.q.trim().toLowerCase(), hit = t => t.toLowerCase().includes(q);
    const ps = db.pages.filter(p => hit(p.title) || p.blocks.some(b=>hit(b.t))), qs = db.quick.filter(n=>!n.trash && hit(quickText(n))), ts = db.tasks.filter(t=>hit(t.t));
    h = '<div class="wrap"><div class="h1">Search</div><div class="sub">'+(ps.length+qs.length+ts.length)+(ps.length+qs.length+ts.length===1?' result':' results')+' for "'+esc(s.q.trim())+'"</div>'+
      (ps.length?'<div class="card"><h3>Notepads</h3>'+pageRows(ps)+'</div>':'')+
      (qs.length?'<div class="card"><h3>Sticky notes</h3>'+qs.map(n=>'<div class="row"><span>'+esc((n.title?n.title+': ':'')+quickText(n).slice(0,160))+'</span></div>').join('')+'</div>':'')+
      (ts.length?'<div class="card"><h3>Tasks</h3>'+ts.map(taskHtml).join('')+'</div>':'')+
      (!ps.length&&!qs.length&&!ts.length?'<div class="card">Nothing matches. Try a shorter word.</div>':'')+'</div>';
  }
  else if (s.view==='home'){
    const hr = now.getHours(), dueToday = db.tasks.filter(t=>t.due&&!t.done&&new Date(t.due).toDateString()===now.toDateString());
    const recent = [...db.pages].sort((a,b)=>b.updated-a.updated).slice(0,5);
    const nm = (db.profile && db.profile.name || '').trim().split(/\s+/)[0], T = (v,ic,t,d,at) => '<button class="ws" '+(at||'data-v="'+v+'"')+'><span class="wsi">'+ic+'</span><b>'+t+'</b><small>'+d+'</small></button>';
    const stats = has('notes') ? '<span class="hstats"><span><b>'+db.pages.length+'</b>Notepads</span><span><b>'+db.quick.filter(n=>!n.trash&&!n.arch).length+'</b>Sticky notes</span><span><b>'+openCount()+'</b>Open tasks</span></span>' : '';
    h = '<div class="wrap home2"><div class="hhead"><div class="eyebrow">A little more room to think</div><div class="h1">Good <span>'+(hr<12?'morning':hr<17?'afternoon':'evening')+'</span>'+(nm?', '+esc(nm):'')+'.</div><div class="sub">Your notes, meetings and ideas, together in one calm place.</div>'+suggestHtml()+'</div>'+
      '<div class="hmain">'+(has('talk')?'<button class="hero2" data-act="quickmeet"><span class="orb"><span class="emo">🎙️</span></span><span class="h2t"><b>Record a meeting</b><small>One tap. Ends with notes and a Markdown file.</small><i class="pill">Ready</i></span>'+stats+'</button>':'')+
      '<div class="sect"><h3>Your workspace</h3></div><div class="wsgrid">'+(has('notes')?T('','📝','Notepads','Write and organise',' data-act="newpage"')+T('quick','🗒️','Sticky notes','Quick thoughts'):'')+
      (has('talk')?T('','🎤','Meetings','Notes and actions',' data-act="newmeeting"')+T('recipes','✍️','Write for me','Minutes and emails'):'')+(has('workspace')?T('dbs','🗂️','Trackers','Orders and stock'):'')+(has('team')?T('team','💬','Topic Chats','One chat per topic'):'')+(has('notebook')?T('notebooks','📚','Notebooks','Ask your documents'):'')+'</div></div>'+
      (has('notes')?'<aside class="haside"><div class="card"><h3>Due today</h3>'+(dueToday.map(taskHtml).join('')||'<span class="sub">Nothing due. Enjoy the quiet.</span>')+'</div><div class="card"><h3>Recently edited</h3>'+(pageRows(recent)||'<span class="sub">Create your first notepad to see it here.</span>')+'</div></aside>':'')+'</div>';
  }
  else if (s.view==='pages' && has('notes')){ h = pagesView(); }
  else if (s.view==='page' && page()){
    const p = page(), text = pageText(p);
    h = '<div class="wrap"><button class="back" data-v="'+(p.kind==='meeting'?'meetings':'pages')+'">‹ '+(p.kind==='meeting'?'Meetings':'Notepad')+'</button>'+
      (typeof pageCrumbs==='function'?pageCrumbs(p):'')+'<div class="h1" contenteditable data-title data-ph="Untitled">'+esc(p.title)+'</div><div class="sub">'+(p.kind==='meeting'?'Meeting note':'Notepad')+' · edited '+ago(p.updated)+' · click the title to rename it'+'</div>'+
      '<div id="blocks">'+p.blocks.map(blockHtml).join('')+'</div>'+
      '<div class="add tool"><button class="chip" data-add="p">+ Text</button><button class="chip" data-add="h">+ Heading</button><button class="chip" data-add="todo">+ To-do</button><button class="chip" data-add="bullet">+ Bullet</button>'+
      (typeof pageTools==='function'?pageTools(p):'')+'<button class="chip" data-act="renamepage">Rename</button><button class="chip" data-act="share">Share</button><button class="chip'+(s.confirmDel?' warn':'')+'" data-act="delpage">'+(s.confirmDel?'Confirm delete':'Delete')+'</button></div>'+
      (typeof pageExtras==='function'?pageExtras(p):'')+(has('coach')&&p.kind==='meeting'?coConsentHtml(p):'')+(has('talk')?voiceHtml(p):'')+(has('coach')?coachCard(p):'')+
      (s.share?'<div class="card" style="margin-top:14px"><h3>Send this page</h3><div class="add" style="margin-top:6px"><button class="chip" data-act="copy">Copy as text</button>'+
        '<a class="chip" href="mailto:?subject='+encodeURIComponent(p.title||'Note')+'&body='+encodeURIComponent(text)+'">Email</a>'+
        '<a class="chip" target="_blank" rel="noopener" href="https://wa.me/?text='+encodeURIComponent(text)+'">WhatsApp</a>'+
        (navigator.share?'<button class="chip" data-act="sysshare">More apps</button>':'')+'</div><div class="sub" style="margin:8px 0 0" id="sharemsg">Sends a copy of the text. The other person cannot edit your page yet.</div></div>':'')+'</div>';
  }
  else if (s.view==='quick' && has('notes')){ h = quickView(); }
  else if (s.view==='tasks' && has('notes')){ h = tasksView(now); }
  else if (s.view==='meetings' && has('talk')){
    h = '<div class="wrap"><div class="h1">Meetings</div><div class="tiles big mtiles"><button class="tile go" data-act="quickmeet"><span class="ti">🔴</span><span>Record a meeting</span></button></div>'+
      pageTiles(db.pages.filter(p=>p.kind==='meeting'),'🎤','newmeeting','New meeting note')+'</div>';
  }
  else if (s.view==='interview' && has('standin')){ h = interviewHtml(); }
  else if (s.view==='recipes' && has('talk')){ h = recipesView(); }
  else if ((s.view==='dbs' || s.view==='db') && has('workspace')){ h = workspaceView(); }
  else if (s.view==='team' && has('team')){ h = teamView(); }
  else if (s.view==='orders' && has('orders')){ s.view = 'dbs'; h = workspaceView(); }
  else if ((s.view==='notebooks' || s.view==='notebook') && has('notebook')){ h = notebookView(); }
  else {
    h = '<div class="wrap"><div class="h1">Settings</div><div class="sub">Stored on this device.</div>'+
      '<div class="card"><h3>Appearance</h3><div class="set"><div>Theme<small>System follows your device. Vibrant is a deep night look with a sunrise glow.</small></div><div class="seg">'+['system','light','dark','vibrant'].map(t=>'<button data-theme-set="'+t+'" class="'+(db.settings.theme===t?'on':'')+'">'+t[0].toUpperCase()+t.slice(1)+'</button>').join('')+'</div></div>'+(db.settings.theme==='vibrant'?'<div class="set"><div>Colour</div><div class="vibs">'+[["plum", "Plum", "#FFC247,#6B2FD0"], ["aurora", "Aurora", "#F9C9D4,#B9DDEB"], ["oceanglass", "Ocean glass", "#A8E6E3,#C9B8EE"], ["midnight", "Midnight", "#B79CFF,#2A1850"], ["emeraldglass", "Emerald glass", "#7FE3CF,#0B2B2A"], ["calm", "Calm", "#E3EEDC,#1F5B4E"], ["black", "Black", "#F2F2F5,#111"], ["graphite", "Gray", "#8FD0FF,#3A3F47"], ["mist", "Light gray", "#4B2BD6,#E4E6EC"], ["forest", "Dark green", "#5BE3A1,#0B3A2C"], ["emerald", "Green", "#B6F36B,#157A4A"], ["ocean", "Blue", "#6CC4FF,#0F3A8A"]].map(v=>'<button data-vib-set="'+v[0]+'" title="'+v[1]+'" class="'+((db.settings.vib||'plum')===v[0]?'on':'')+'" style="background:linear-gradient(135deg,'+v[2]+')"></button>').join('')+'</div></div>':'')+uiLangRow()+'</div>'+
      (typeof accountSettings==='function'?accountSettings():'')+(typeof holdSettings==='function'?holdSettings():'')+(typeof agentSettings==='function'?agentSettings():'')+(has('connect')&&typeof connectSettings==='function'?connectSettings():'')+(has('coach')&&typeof coachSettings==='function'?coachSettings():'')+(has('notes')?notesSettings():'')+
      '<div class="card"><h3>Backup</h3><div class="set"><div>Export backup<small>Saves all pages, notes and tasks to one file</small></div><button class="ghost" data-act="export">Export</button></div>'+
        '<div class="set"><div>Import backup<small>Replaces what is here with the file\'s contents</small></div><button class="ghost" data-act="import">Import</button></div><div class="sub" id="bmsg" style="margin:6px 0 0"></div><div class="sub" style="margin:6px 0 0">Images, drawings and voice notes stay on this device and are not in the backup file yet.</div></div>'+
      '<div class="card"><h3>Welcome tour</h3><div class="add"><button class="chip" data-tour="again">Show the tour again</button></div></div>'+(typeof dockCard==='function'?dockCard():'')+permsCard()+(has('backup')?backupSettings():'')+featuresCard()+(has('standin')?standinSettings():'')+(has('voice')?voiceSettings():'')+(has('talk')?talkSettings():'')+'</div>';
  }
  M.innerHTML = h; iconify(M); animateIn(M); if (typeof dockDraw==='function') dockDraw();
  drawToasts(); hydrateMedia(); if (typeof ordAfterRender==='function') ordAfterRender();
}
// ---- Reminders in plain words: finds "remind me to ... tomorrow at 5 pm" (English, Hindi, Hinglish) and returns a task and a time ----
const REM_TRIG = /(remind me|set (?:a |an )?reminder|reminder|don'?t forget|do not forget|remember to|yaad\s*dila\w*|yaad\s*rakh\w*|याद\s*दिला[\p{L}\p{M}]*|याद\s*रख[\p{L}\p{M}]*|रिमाइंडर)/iu;
const MONTHS = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const WDAYS = [['sun','sunday','ravivar','रविवार','itwar'],['mon','monday','somvar','सोमवार'],['tue','tues','tuesday','mangalvar','मंगलवार'],['wed','wednesday','budhvar','बुधवार'],['thu','thur','thurs','thursday','guruvar','veervar','गुरुवार','वीरवार'],['fri','friday','shukravar','शुक्रवार'],['sat','saturday','shanivar','शनिवार']];
const DEV = '०१२३४५६७८९';
function parseReminder(text, now){
  now = now || new Date();
  let src = String(text||'').replace(/[०-९]/g, c=>DEV.indexOf(c)).replace(/\s+/g,' ').trim();
  if (!src || src.length>400 || !REM_TRIG.test(src)) return null;
  let t = ' '+src+' ', d = null, hh = null, mm = 0, rep = '', rel = null, period = '', tn = false;
  const cut = re => { const m = re.exec(t); if (m) t = t.slice(0,m.index)+' '+t.slice(m.index+m[0].length); return m; };
  const ws = '(?:^|[\\s,.])', we = '(?=$|[\\s,.!?])';
  // repeat
  let m;
  if ((m = cut(new RegExp(ws+'(?:every ?day|daily|roz|rozana|har ?din|हर ?दिन|रोज़|रोज|प्रतिदिन)'+we,'i')))) rep = 'daily';
  else if ((m = cut(new RegExp(ws+'(?:every ?week|weekly|har ?hafte|हर ?हफ़्ते|हर ?हफ्ते)'+we,'i')))) rep = 'weekly';
  else if ((m = cut(new RegExp(ws+'(?:every ?month|monthly|har ?mahine|हर ?महीने)'+we,'i')))) rep = 'monthly';
  else if ((m = cut(new RegExp(ws+'(?:every ?year|yearly|annually|har ?saal|हर ?साल)'+we,'i')))) rep = 'yearly';
  // relative: in 30 minutes / 2 ghante mein
  if ((m = cut(/(?:\bin\s+)?(\d+|an?|half an?)\s*(minutes?|mins?|hours?|hrs?|days?|weeks?|ghante|ghanta|घंटे|घंटा|मिनट|din|दिन)\s*(?:mein|baad|में|बाद)?(?=$|[\s,.!?])/i)) && /(\bin\b|mein|baad|में|बाद)/i.test(m[0])){
    const n = /^half/i.test(m[1]) ? .5 : /^an?$/i.test(m[1]) ? 1 : +m[1], u = m[2].toLowerCase();
    const ms = /^(min|मिनट)/.test(u) ? 6e4 : /^(h|g|घ)/.test(u) ? 36e5 : /^(w)/.test(u) ? 6048e5 : 864e5;
    rel = new Date(now.getTime()+n*ms);
  } else if (m) { t = t.slice(0,m.index)+m[0]+t.slice(m.index); }   // not a relative phrase: put it back
  // day words
  if (!rel){
    if (cut(new RegExp(ws+'(?:day after tomorrow|parso|परसों|परसो)'+we,'i'))) d = new Date(now.getFullYear(),now.getMonth(),now.getDate()+2);
    else if (cut(new RegExp(ws+'(?:tomorrow|tmrw|tmr|kal|कल)'+we,'i'))) d = new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
    else if ((m = cut(new RegExp(ws+'(?:today|tonight|aaj|आज)'+we,'i')))){ d = new Date(now.getFullYear(),now.getMonth(),now.getDate()); if (/tonight/i.test(m[0])) tn = true; }
    else if (cut(new RegExp(ws+'(?:next week|agle hafte|अगले हफ़्ते|अगले हफ्ते)'+we,'i'))) d = new Date(now.getFullYear(),now.getMonth(),now.getDate()+7);
    else {
      let hit = null;
      WDAYS.forEach((names,i)=>{ if (hit) return; const mm2 = cut(new RegExp(ws+'(?:(?:next|on|agle|अगले)\\s+)?(?:'+names.join('|')+')'+we,'i')); if (mm2) hit = i; });
      if (hit!==null){ const add = (hit-now.getDay()+7)%7 || 7; d = new Date(now.getFullYear(),now.getMonth(),now.getDate()+add); }
    }
    if (!d){
      if ((m = cut(new RegExp(ws+'(?:on\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?('+MONTHS.join('|')+')[a-z]*'+we,'i')))) d = new Date(now.getFullYear(), MONTHS.indexOf(m[2].toLowerCase().slice(0,3)), +m[1]);
      else if ((m = cut(new RegExp(ws+'(?:on\\s+)?('+MONTHS.join('|')+')[a-z]*\\s+(\\d{1,2})(?:st|nd|rd|th)?'+we,'i')))) d = new Date(now.getFullYear(), MONTHS.indexOf(m[1].toLowerCase().slice(0,3)), +m[2]);
      else if ((m = cut(/(?:^|[\s,])(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?(?=$|[\s,.!?])/))) d = new Date(m[3] ? (+m[3]<100 ? 2000+ +m[3] : +m[3]) : now.getFullYear(), +m[2]-1, +m[1]);
      if (d && !(m && m[3]) && d < new Date(now.getFullYear(),now.getMonth(),now.getDate())) d.setFullYear(d.getFullYear()+1);
    }
    // time of day
    if (cut(new RegExp(ws+'(?:noon|midday)'+we,'i'))) hh = 12;
    else if (cut(new RegExp(ws+'midnight'+we,'i'))) { hh = 0; }
    if (hh===null){
      if ((m = cut(/(?:\bat\s+|\bby\s+|@\s*)?(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)(?=$|[\s,.!?])/i))){ hh = +m[1]%12 + (/^p/i.test(m[3]) ? 12 : 0); mm = +(m[2]||0); }
      else if ((m = cut(/(?:\bat\s+|\bby\s+|@\s*)?(\d{1,2}):(\d{2})(?=$|[\s,.!?])/))){ hh = +m[1]; mm = +m[2]; }
      else if ((m = cut(/(?:\bat\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(?:baje|बजे|o'?clock)/i))){ hh = +m[1]; mm = +(m[2]||0); period = '?'; }
      else if ((m = cut(/\bat\s+(\d{1,2})(?=$|[\s,.!?])/i))){ hh = +m[1]; period = '?'; }
    }
    const pw = cut(new RegExp(ws+'(?:in the |this )?(morning|subah|subha|सुबह|afternoon|dopahar|दोपहर|evening|shaam|शाम|night|raat|रात)'+we,'i'));
    if (pw){ const w = pw[1].toLowerCase(); period = /morning|subah|subha|सुबह/.test(w) ? 'am' : /afternoon|dopahar|दोपहर/.test(w) ? 'noon' : /evening|shaam|शाम/.test(w) ? 'pm' : 'night';
      if (hh===null) hh = period==='am' ? 8 : period==='noon' ? 13 : period==='pm' ? 18 : 21; }
    if (tn && (!period || period==='?')){ period = 'night'; if (hh===null) hh = 21; }
    if (hh!==null && hh<=12 && period && period!=='?'){
      if (period==='pm' || period==='noon') { if (hh<12) hh += 12; if (period==='noon' && hh===12+0) hh = 12; }
      else if (period==='night'){ if (hh>=6 && hh<12) hh += 12; else if (hh===12) hh = 0; }
      else if (period==='am' && hh===12) hh = 0;
    } else if (hh!==null && period==='?' && hh<=12){ hh = hh===12 ? 12 : hh<=7 ? hh+12 : hh; }
  }
  let due = null;
  if (rel) due = rel;
  else if (d || hh!==null){
    due = d ? new Date(d) : new Date(now.getFullYear(),now.getMonth(),now.getDate());
    if (hh!==null) due.setHours(hh,mm,0,0); else due.setHours(9,0,0,0);
    if (!d && due <= now) due.setDate(due.getDate()+1);
  }
  // the task itself: what is left after removing the trigger and time words
  t = t.replace(REM_TRIG,' ').replace(/\b(?:please|pls|me|mujhe|mujhko)\b|मुझे/gi,' ').replace(/(^|\s)(?:to|about|that|for|at|on|by|in)(?=\s|$)/gi,' ').replace(/[,;:!?]+/g,' ').replace(/\s+/g,' ').trim().replace(/^(?:to|about)\s+/i,'').replace(/\s+(?:ki|कि)$/,'').replace(/[.\s]+$/,'');
  if (!t) t = src;
  t = t.charAt(0).toUpperCase()+t.slice(1);
  return {task:t, due: due ? due.toISOString() : '', repeat: rep, hasTime: hh!==null || !!rel};
}

function addReminderTask(r, from, qid){ const t = {id:uid(),t:r.task,done:false,due:r.due,notified:false,repeat:r.repeat||'',base:'',qid:qid||'',from:from||''}; db.tasks.unshift(t); save(); return t; }
// A short message at the bottom of the screen, with an optional Undo
let INFO = null, infoTimer;
function info(msg, undo){ INFO = {msg, undo}; drawToasts(); clearTimeout(infoTimer); infoTimer = setTimeout(()=>{ INFO = null; drawToasts(); }, undo ? 9000 : 6000); }
function autoRemind(text, from, qid){
  const r = parseReminder(text); if (!r) return null;
  const t = addReminderTask(r, from, qid);
  info('Reminder added: '+t.t+(t.due ? ' · '+fmtDue(t.due)+(t.repeat ? ' · repeats '+t.repeat : '') : ' · no time found, so it is in your tasks without a time'));
  if (s.view==='tasks') render();
  return t;
}
function nextOcc(iso, rep){
  const d = new Date(iso); const n = new Date();
  do { if (rep==='daily') d.setDate(d.getDate()+1); else if (rep==='weekly') d.setDate(d.getDate()+7); else if (rep==='monthly') d.setMonth(d.getMonth()+1); else if (rep==='yearly') d.setFullYear(d.getFullYear()+1); else break; } while (d <= n);
  return d;
}
function advanceTask(t){ t.due = nextOcc(t.base||t.due, t.repeat).toISOString(); t.base = ''; t.notified = false; }
function snoozeTask(id, ms){ const t = db.tasks.find(x=>x.id===id); if (!t) return; if (t.repeat && !t.base) t.base = t.due; t.due = new Date(ms==='tomorrow' ? new Date(new Date().getFullYear(),new Date().getMonth(),new Date().getDate()+1,9,0) : Date.now()+ms).toISOString(); t.notified = false; s.alerts = s.alerts.filter(i=>i!==id); save(); render(); }
function drawToasts(){
  $('toasts').innerHTML = s.alerts.map(id=>db.tasks.find(t=>t.id===id)).filter(Boolean).map(t=>'<div class="toast"><b>Reminder</b><div>'+esc(t.t)+'</div><div class="add"><button class="chip" data-act="alertdone" data-id="'+t.id+'">Mark done</button><button class="chip" data-act="snooze" data-id="'+t.id+'" data-ms="600000">Snooze 10 min</button><button class="chip" data-act="snooze" data-id="'+t.id+'" data-ms="3600000">1 hour</button><button class="chip" data-act="snooze" data-id="'+t.id+'" data-ms="tomorrow">Tomorrow</button><button class="chip" data-act="alertx" data-id="'+t.id+'">Dismiss</button></div></div>').join('')+
    (INFO ? '<div class="toast"><div>'+esc(INFO.msg)+'</div>'+(INFO.undo ? '<div class="add"><button class="chip" data-act="infoundo">Undo</button></div>' : '')+'</div>' : '');
}
// Images, drawings and voice notes are kept in the browser's file store, not in the notes data
const MEDIA = {db:null, urls:{}};
function mediaOpen(){ return MEDIA.db ? Promise.resolve(MEDIA.db) : new Promise((ok,no)=>{ const r = indexedDB.open('tsb-media',1); r.onupgradeneeded = () => r.result.createObjectStore('m',{keyPath:'id'}); r.onsuccess = () => { MEDIA.db = r.result; ok(r.result); }; r.onerror = () => no(r.error); }); }
async function mediaDo(mode, fn){ const d = await mediaOpen(); return new Promise((ok,no)=>{ const rq = fn(d.transaction('m', mode).objectStore('m')); rq.onsuccess = () => ok(rq.result); rq.onerror = () => no(rq.error); }); }
const mediaPut = (id, blob) => mediaDo('readwrite', st=>st.put({id, blob}));
const mediaDel = id => { delete MEDIA.urls[id]; return mediaDo('readwrite', st=>st.delete(id)).catch(()=>0); };
async function mediaUrl(id){ if (MEDIA.urls[id]) return MEDIA.urls[id]; const r = await mediaDo('readonly', st=>st.get(id)); return r ? (MEDIA.urls[id] = URL.createObjectURL(r.blob)) : ''; }
function hydrateMedia(){ document.querySelectorAll('[data-mid]').forEach(el => { if (el.getAttribute('src')) return; mediaUrl(el.dataset.mid).then(u => { if (u) el.setAttribute('src', u); }).catch(()=>0); }); }
// ---- Motion and the welcome tour (ThinkSync Buddy Design System: calm, transform and opacity only, off when the device asks for less motion) ----
const calm = () => !(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches);
let LASTKEY = '';
function countUp(b){ const n = parseInt(b.textContent, 10); if (isNaN(n) || n===0) return; const t0 = performance.now(), step = t => { const p = Math.min(1, (t-t0)/700); b.textContent = p<1 ? Math.round(n*(1-Math.pow(1-p, 3))) : n; if (p<1) requestAnimationFrame(step); }; b.textContent = 0; requestAnimationFrame(step); }
function animateIn(M){   // the screen eases in when the person moves to another screen, never on every redraw
  const key = s.view+'|'+(s.pid||''); if (key===LASTKEY) return; LASTKEY = key;
  const w = M.firstElementChild; if (!w || !calm()) return; w.classList.remove('enter'); void w.offsetWidth; w.classList.add('enter'); M.querySelectorAll('.stat b').forEach(countUp);
}
function flash(msg){   // a small "saved" confirmation with a drawn check
  const e = document.createElement('div'); e.className = 'flash'; e.setAttribute('role', 'status');
  e.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#FFD23F" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg><span></span>'; e.lastChild.textContent = msg; document.body.appendChild(e); setTimeout(() => e.remove(), 2700);
}
const TOUR_STEPS = [['1','Capture','Press Record a meeting, Dictate, or write a sticky note. The buttons are big and every one has a name.'],['2','Understand','Speech becomes text on your own device. The local model writes the summary, decisions, action items and minutes.'],['3','Act','Reminders pop up on time. A customer order changes when you say it and confirm with haan. Write for me drafts the email.'],['4','Keep','A Markdown file is saved for you. Everything else stays on this device, with a protected backup.']];
function tourShow(i){
  let t = document.getElementById('tour'); if (!t){ t = document.createElement('div'); t.id = 'tour'; t.className = 'tour'; t.setAttribute('role', 'dialog'); t.setAttribute('aria-label', 'Welcome tour'); document.body.appendChild(t); }
  const d = TOUR_STEPS[i], last = i===TOUR_STEPS.length-1; t.dataset.i = i;
  t.innerHTML = '<div class="tcard"><div class="tn">'+d[0]+'</div><h2>'+d[1]+'</h2><p>'+d[2]+'</p><div class="dots">'+TOUR_STEPS.map((x,k)=>'<i class="'+(k===i?'on':'')+'"></i>').join('')+'</div><div class="tiles" style="margin:0"><button class="tile go" data-tour="next"><span class="ti">'+(last?'✅':'➡️')+'</span><span>'+(last?'Start':'Next')+'</span></button>'+(last?'':'<button class="tile" data-tour="skip"><span class="ti">⏭️</span><span>Skip</span></button>')+'</div></div>';
  const b = t.querySelector('[data-tour="next"]'); if (b) b.focus();
}
function tourEnd(){ const t = document.getElementById('tour'); if (t) t.remove(); db.settings.toured = true; save(); }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-tour]'); if (!b) return; const t = document.getElementById('tour'), i = t ? +t.dataset.i : 0;
  if (b.dataset.tour==='again') tourShow(0); else if (b.dataset.tour==='skip') tourEnd(); else if (i >= TOUR_STEPS.length-1) tourEnd(); else tourShow(i+1); });
document.addEventListener('keydown', e => { if (e.key==='Escape' && document.getElementById('tour')) tourEnd(); });

// ---- Permissions: asked only when the user presses a button ----
const PERM = {storage:'', mic:'', cam:'', note:'', usage:''};
// Notifications: the browser's own API in a browser, the native notification plugin inside the desktop app
const TN = () => window.__TAURI__ && window.__TAURI__.notification;
let NOTEP = null;
if (TN()) TN().isPermissionGranted().then(g => { NOTEP = g ? 'granted' : 'default'; if (typeof s!=='undefined' && s.view==='settings') render(); }, ()=>{});
function notePerm(){ return TN() ? (NOTEP||'default') : ('Notification' in window ? Notification.permission : 'unsupported'); }
async function noteAsk(){ if (TN()){ try { NOTEP = await TN().requestPermission(); } catch(e){ NOTEP = 'denied'; } } else if ('Notification' in window) await Notification.requestPermission(); }
function noteSend(title, body){ try { if (TN()){ if (NOTEP==='granted') TN().sendNotification({title, body}); } else if ('Notification' in window && Notification.permission==='granted') new Notification(title, {body}); } catch(e){} }
async function permLoad(){
  try { PERM.storage = navigator.storage && navigator.storage.persisted ? (await navigator.storage.persisted() ? 'granted' : 'default') : 'unsupported'; const e = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; PERM.usage = e ? (e.usage/1048576).toFixed(1)+' MB used of about '+Math.round(e.quota/1073741824)+' GB' : ''; } catch(e){ PERM.storage = 'unsupported'; }
  for (const [k,n] of [['mic','microphone'],['cam','camera']]){ try { PERM[k] = (await navigator.permissions.query({name:n})).state; } catch(e){ PERM[k] = 'default'; } }
  PERM.note = notePerm();
  if (s.view==='settings') render();
}
function permsCard(){
  const row = (name, hint, st, act) => '<div class="set"><div>'+name+'<small>'+hint+'</small></div>'+(st==='granted' ? '<div class="v">Allowed</div>' : st==='denied' ? '<div class="v">Blocked in browser settings</div>' : st==='unsupported' ? '<div class="v">Not available here</div>' : '<button class="ghost" data-act="'+act+'">Allow</button>')+'</div>';
  return '<div class="card"><h3>Permissions</h3><div class="sub" style="margin:0 0 6px">The app asks only when you press Allow. Nothing is sent anywhere. You can take any permission back in your browser settings.</div>'+
    row('Keep my data safe', 'Stops the browser from clearing notes, pictures and backups when the device is short of space.'+(PERM.usage?' '+PERM.usage+'.':''), PERM.storage, 'permstore')+
    row('Microphone', 'For recording meetings, dictation and voice notes.', PERM.mic, 'permmic')+
    row('Camera', 'For taking a photo into a note.', PERM.cam, 'permcam')+
    row('Notifications', 'For reminders. They appear only while the app is open.', PERM.note, 'permnote')+'</div>';
}
function checkReminders(){
  if ((db.settings.dnd||0) > Date.now()) return;   // Do Not Disturb: reminders wait and fire when it ends
  const now = new Date(); let fired = false;
  db.tasks.forEach(t => {
    if (t.due && !t.done && !t.notified && new Date(t.due) <= now){
      t.notified = true; fired = true; s.alerts.push(t.id);
      noteSend('ThinkSync Buddy reminder', t.t);
    }
  });
  if (fired){ save(); render(); }
}
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset, go = v => { s.view=v; s.share=false; s.confirmDel=false; s.q=''; $('q').value=''; render(); $('main').scrollTop=0; };
  if (d.v) go(d.v);
  else if (d.p){ s.pid=d.p; go('page'); }
  else if (d.set){ db.settings[d.set]=d.val; save(); render(); }
  else if (d.vibSet){ db.settings.vib=d.vibSet; applyTheme(); save(); render(); }
  else if (d.themeSet){ db.settings.theme=d.themeSet; applyTheme(); save(); render(); }
  else if (d.tog){ const p=page(), b2=p.blocks.find(x=>x.id===d.tog); b2.open=!b2.open; touch(p); render(); }
  else if (d.bdel){ const p=page(); p.blocks=p.blocks.filter(x=>x.id!==d.bdel); if (!p.blocks.length) p.blocks.push({id:uid(),k:'p',t:'',done:false}); touch(p); render(); }
  else if (d.add){ const p=page(), nbk={id:uid(),k:d.add,t:'',done:false,rem:'',body:'',open:false}; if (d.add==='divider'){ p.blocks.push(nbk, {id:uid(),k:'p',t:'',done:false,rem:'',body:'',open:false}); touch(p); render(); return; } p.blocks.push(nbk); touch(p); render(); focusBlock(nbk.id,0); }
  else switch (d.act){
    case 'theme': { const o=['system','light','dark','vibrant']; db.settings.theme=o[(o.indexOf(db.settings.theme)+1)%4]; applyTheme(); save(); if (s.view==='settings') render(); break; }
    case 'newpage': newPage('page'); break;
    case 'renamepage': { const el = document.querySelector('[data-title]'); if (el){ el.scrollIntoView({block:'center'}); el.focus(); const r = document.createRange(); r.selectNodeContents(el); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); } break; }
    case 'newmeeting': newPage('meeting'); break;
    case 'quickmeet': newPage('meeting'); startRec('meeting'); break;
    case 'share': s.share=!s.share; render(); break;
    case 'copy': navigator.clipboard.writeText(pageText(page())).then(()=>{ $('sharemsg').textContent='Copied to the clipboard.'; }, ()=>{ $('sharemsg').textContent='Copying is blocked here. Select the text and copy it by hand.'; }); break;
    case 'sysshare': navigator.share({title:page().title||'Note', text:pageText(page())}).catch(()=>{}); break;
    case 'delpage': if (!s.confirmDel){ s.confirmDel=true; render(); } else { const k=page().kind, up=page().parent||''; db.pages.forEach(x=>{ if (x.parent===s.pid) x.parent=up; }); db.pages=db.pages.filter(p=>p.id!==s.pid); save(); go(k==='meeting'?'meetings':'pages'); } break;
    case 'addtask': addTask(); break;
    case 'deltask': db.tasks=db.tasks.filter(t=>t.id!==d.id); s.alerts=s.alerts.filter(i=>i!==d.id); save(); render(); break;
    case 'alertdone': { const t=db.tasks.find(t=>t.id===d.id); if (t.repeat) advanceTask(t); else t.done=true; s.alerts=s.alerts.filter(i=>i!==d.id); save(); render(); break; }
    case 'alertx': { const t=db.tasks.find(t=>t.id===d.id); if (t && t.repeat) advanceTask(t); s.alerts=s.alerts.filter(i=>i!==d.id); save(); render(); break; }
    case 'snooze': snoozeTask(d.id, d.ms==='tomorrow' ? 'tomorrow' : +d.ms); break;
    case 'infoundo': { const u = INFO && INFO.undo; INFO = null; drawToasts(); if (u) u(); break; }
    case 'notify': noteAsk().then(render); break;
    case 'export': { const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(Object.assign({}, db, {settings:Object.assign({}, db.settings, {elKey:'', llmKey:''})}),null,1)],{type:'application/json'})); a.download='bol-order-bol-backup-'+new Date().toISOString().slice(0,10)+'.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),2000); $('bmsg').textContent='Backup file saved to your downloads.'; break; }
    case 'import': $('file').click(); break;
    case 'dictate': startRec('dictate'); break;
    case 'record': startRec('meeting'); break;
    case 'stoprec': stopRec(); break;
    case 'micsettings': if (window.__TAURI__) window.__TAURI__.core.invoke('open_mic_settings'); break;
    case 'importaudio': $('afile').click(); break;
    case 'summarise': summarise(s.pid); break;
    case 'deltranscript': { const p=page(); p.transcript=''; touch(p); render(); break; }
    case 'reclater': startRec('meeting', true); break;
    case 'txqueue': aqRun(s.pid); break;
    case 'dlqueue': (V.q||[]).filter(x=>x.pid===s.pid).forEach(x=>aqDel(x.id)); setTimeout(aqLoad, 200); break;
    case 'savetmd': saveTranscriptMd(page()); vmsg('Transcript saved as a Markdown file in your downloads.'); break;
    case 'savemd': saveMeetingMd(page()); vmsg('Markdown file saved to your downloads.'); break;
    case 'copytranscript': navigator.clipboard.writeText(page().transcript).then(()=>vmsg('Transcript copied.'), ()=>vmsg('Copying is blocked here.')); break;
    case 'standin': startStandin(false); break;
    case 'standintab': startStandin(true); break;
    case 'stopstandin': stopStandin(); break;
    case 'learn': learnFrom(s.pid); break;
    case 'delfact': db.profile.facts.splice(+d.id,1); save(); render(); break;
    case 'clearlog': { const p=page(); p.log=[]; touch(p); render(); break; }
    case 'voicetest': say('Hi! This is how I\'ll sound when I sit in on your meetings.'); break;
    case 'elvoices': loadElVoices(); break;
    case 'vbvoices': loadVbVoices(); break;
    case 'ivprev': IV.i = Math.max(0, IV.i-1); render(); break;
    case 'ivnext': IV.i = Math.min(QUESTIONS.length, IV.i+1); render(); break;
    case 'ivrec': ivRecord(); break;
    case 'ivbuild': buildProfile(); break;
    case 'dlsoul': saveText('soul.md', db.profile.soul); break;
    case 'dluser': saveText('user.md', db.profile.user); break;
    case 'undolearn': { const h = db.profile.history.shift(); if (h){ db.profile.soul = h.soul; db.profile.user = h.user; save(); render(); } break; }
    case 'welcomebiz': WELCOME = {}; ORDER.forEach(n => { WELCOME[n] = ['notes','workspace','orders','gst','books','backup'].includes(n); }); render(); break;
    case 'welcomego': chooseModules(WELCOME); break;
    case 'modinstall': { b.disabled = true; modInstall(d.id).then(()=>{ info(CATALOG[d.id].title+' installed'); render(); }).catch(e=>{ b.disabled = false; info(e.message || 'Install failed'); }); break; }
    case 'modremove': if (confirm('Remove '+CATALOG[d.id].title+' from this device? Your notes and data are kept.')) modRemove(d.id); break;
    case 'permstore': try { await navigator.storage.persist(); } catch(e){} permLoad(); break;
    case 'permmic': case 'permcam': { try { const st = await navigator.mediaDevices.getUserMedia(d.act==='permmic' ? {audio:true} : {video:true}); st.getTracks().forEach(t=>t.stop()); } catch(e){} permLoad(); break; }
    case 'permnote': try { await noteAsk(); } catch(e){} permLoad(); break;
    case 'modset': setModule(d.id, d.val==='on'); break;
    case 'sugyes': setModule(d.id, true); db.settings.nextAsk = Date.now()+30*864e5; save(); render(); break;
    case 'sugno': db.settings.nextAsk = Date.now()+30*864e5; save(); render(); break;
    case 'sugnever': db.settings.noAsk = true; save(); render(); break;
    case 'checkollama': V.ollama=null; render(); checkOllama(); break;
  }
});
function addTask(){
  const t = $('tt').value.trim(); if (!t){ $('tt').focus(); return; }
  db.tasks.unshift({id:uid(),t,done:false,due:$('td').value||'',notified:false}); save(); render(); $('tt').focus();
}
$('file').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => { let msg; try { const d = JSON.parse(r.result); if (!d || !Array.isArray(d.pages)) throw 0; db = norm(d); save(); applyTheme(); msg='Backup imported.'; } catch(err){ msg='That file is not a ThinkSync Buddy backup.'; }
    render(); const m=$('bmsg'); if (m) m.textContent=msg; };
  r.readAsText(f); e.target.value='';
});
document.addEventListener('change', e => {
  const c = e.target, d = c.dataset; if (c.type!=='checkbox') return;
  if (d.wm){ WELCOME[d.wm] = c.checked; return; }
  if (d.pactive!==undefined){ const p=page(); p.active=c.checked; touch(p); return; }
  if (d.pauto!==undefined){ const p=page(); p.auto=c.checked; p.joined=false; touch(p); return; }
  if (d.bdone){ const p=page(); p.blocks.find(b=>b.id===d.bdone).done=c.checked; touch(p); c.closest('.b').classList.toggle('done', c.checked); ($('nav').querySelector('.count')||{}).textContent=openCount(); }
  else if (d.tdone){ const t=db.tasks.find(t=>t.id===d.tdone); if (t.repeat && c.checked) advanceTask(t); else t.done=c.checked; s.alerts=s.alerts.filter(i=>i!==t.id); save(); render(); }
  else if (d.pdone){ const p=db.pages.find(p=>p.id===d.pdone); p.blocks.find(b=>b.id===d.b).done=c.checked; touch(p); render(); }
});
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (t.id==='q'){ s.q=t.value; render(); return; }
  if (d.setin){ db.settings[d.setin]=t.value; if (d.setin==='vbProfile'){ const v=(V.vbVoices||[]).find(x=>x.id===t.value); db.settings.vbEngine = v && v.cloned ? 'chatterbox_turbo' : ''; }
    save(); if (d.setin==='vbProfile') render(); return; }
  if (d.iv){ db.profile.answers[d.iv] = t.value; save(); return; }
  if (d.prof){ db.profile[d.prof]=t.value; save(); return; }
  if (d.pf){ const p=page(); p[d.pf] = d.pf==='mins' ? Math.min(480, Math.max(5, +t.value||60)) : t.value; if (d.pf!=='mins') p.joined=false; touch(p); return; }
  if (d.brief!==undefined){ const p=page(); p.brief=t.value; touch(p); return; }
  if (d.title!==undefined){ const p=page(); p.title=t.textContent.replace(/\n/g,' '); touch(p); const btn=document.querySelector('#tree [data-p="'+p.id+'"]'); if (btn) btn.textContent=p.title||'Untitled'; }
  else if (d.bbody){ const p=page(), b=p.blocks.find(b=>b.id===d.bbody); if (b){ b.body=t.innerText.replace(/\n$/,''); touch(p); } }
  else if (d.bid){ const p=page(), b=p.blocks.find(b=>b.id===d.bid); b.t = b.k==='code' ? t.innerText.replace(/\n$/,'') : t.textContent; touch(p);
    if (b.k==='p'){ const m=/^(# |- |\* |\[\] |1\. |> |" |``` |--- )/.exec(b.t); if (m){ const k = {'# ':'h','- ':'bullet','* ':'bullet','[] ':'todo','1. ':'num','> ':'toggle','" ':'quote','``` ':'code','--- ':'divider'}[m[1]]; b.k = k; b.t = b.t.slice(m[1].length); if (k==='divider'){ p.blocks.splice(p.blocks.indexOf(b)+1,0,{id:uid(),k:'p',t:'',done:false,rem:'',body:'',open:false}); } render(); focusBlock(k==='divider' ? p.blocks[p.blocks.indexOf(b)+1].id : b.id,0); } }
    if (typeof slashCheck==='function') slashCheck(t, b); }
  else if (d.qid){ db.quick.find(n=>n.id===d.qid).b=t.innerText.replace(/\n$/,''); save(); }
});
document.addEventListener('keydown', e => {
  const t = e.target, d = t.dataset;
  if (e.key==='Enter' && t.id==='take'){ if (typeof kAddText==='function') kAddText(t.value); return; }
  if (e.key==='Enter' && (t.id==='tt'||t.id==='td')){ addTask(); return; }
  if (e.key==='Enter' && d.title!==undefined){ e.preventDefault(); const f=document.querySelector('#blocks .blk'); if (f) f.focus(); return; }
  if (!d.bid) return;
  const p = page(), i = p.blocks.findIndex(b=>b.id===d.bid), b = p.blocks[i];
  if (e.key==='Enter' && !e.shiftKey && b.k==='code') return;
  if (e.key==='Enter' && !e.shiftKey){
    e.preventDefault();
    if (b.k!=='h' && !b.rem && has('notes')){ const tk = autoRemind(b.t, p.title||'Untitled'); if (tk) b.rem = tk.id; }
    if (LISTK.includes(b.k) && !b.t){ b.k='p'; touch(p); render(); focusBlock(b.id,0); return; }
    const off = caret(t), nbk = {id:uid(),k:LISTK.includes(b.k)?b.k:'p',t:b.t.slice(off),done:false};
    b.t = b.t.slice(0,off); p.blocks.splice(i+1,0,nbk); touch(p); render(); focusBlock(nbk.id,0);
  }
  else if (e.key==='Backspace' && getSelection().isCollapsed && caret(t)===0){
    if (b.k!=='p'){ e.preventDefault(); b.k='p'; touch(p); render(); focusBlock(b.id,0); }
    else if (i>0){ e.preventDefault(); const prev=p.blocks[i-1], at=prev.t.length; prev.t+=b.t; p.blocks.splice(i,1); touch(p); render(); focusBlock(prev.id,at); }
  }
  else if (e.key==='ArrowUp' && i>0 && caret(t)===0){ e.preventDefault(); focusBlock(p.blocks[i-1].id, p.blocks[i-1].t.length); }
  else if (e.key==='ArrowDown' && i<p.blocks.length-1 && caret(t)===b.t.length){ e.preventDefault(); focusBlock(p.blocks[i+1].id, 0); }
});
document.addEventListener('paste', e => {
  if (!e.target.closest || !e.target.closest('[contenteditable]')) return;
  e.preventDefault(); const text = (e.clipboardData||window.clipboardData).getData('text/plain');
  const single = e.target.closest('[data-qid]') ? text : text.replace(/\s*\n\s*/g,' ');
  document.execCommand('insertText', false, single);
});
