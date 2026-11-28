// Web edition of ThinkSync Buddy: adapted from the author's ThinkSync Buddy app. See README, "Where the code came from".
// ---- Notebook module: add sources, then ask questions answered only from them, with citations ----
MODS.notebook = true;
let NB = {busy:false, msg:'', add:''};
const NB_MAX = 300000;                      // characters kept per source, so browser storage does not fill up
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
const nbSources = n => n.all ? db.pages.map(p=>({id:p.id,title:p.title||'Untitled',text:pageText(p)+(p.transcript?'\n\nTranscript\n'+p.transcript:'')})).filter(x=>x.text.trim().length>25) : n.sources;
const nbook = () => db.notebooks.find(n=>n.id===s.nid);
const nbWords = t => t.trim().split(/\s+/).filter(Boolean).length;
function nbTouch(n){ n.updated = Date.now(); save(); }
function nbShow(){ if (s.view==='notebook' || s.view==='notebooks') render(); }

function notebookView(){
  const n = nbook();
  if (s.view==='notebooks' || !n)
    return '<div class="wrap"><div class="h1">Notebooks</div><div class="sub">Ask questions about your documents</div>'+
      '<div class="ptiles">'+db.notebooks.map(x=>ptile('data-nb="open" data-id="'+x.id+'"','📚',esc(x.title||'Untitled notebook'),x.sources.length+(x.sources.length===1?' source':' sources'))).join('')+ptile('data-nb="new"','＋','New notebook','','new')+ptile('data-nb="askall"','🔎','Ask all my notes','','new')+'</div></div>';
  const notes = db.pages.filter(p=>pageText(p).trim().length>20 || p.transcript);
  return '<div class="wrap"><button class="back" data-v="notebooks">‹ Notebooks</button>'+
    '<div class="h1" contenteditable data-nbtitle data-ph="Untitled notebook">'+esc(n.title)+'</div><div class="sub">Answers come only from the sources below. Everything stays on this device.</div>'+
    (n.all ? '<div class="card"><h3>Sources</h3><div class="sub" style="margin:0">All your pages and meetings ('+nbSources(n).length+') are used automatically.</div></div>' : '<div class="card"><h3>Sources</h3>'+
      (n.sources.map(x=>'<div class="set"><div><span data-notr>'+esc(x.title)+'</span><small>'+nbWords(x.text)+' words</small></div><button class="x" data-nb="delsrc" data-id="'+x.id+'" aria-label="Remove source">×</button></div>').join('')||'<div class="sub" style="margin:0 0 8px">No sources yet. Add one to start.</div>')+
      '<div class="add" style="margin-top:8px"><button class="chip" data-nb="addpaste">Paste text</button><button class="chip" data-nb="addfile">Add a file</button><button class="chip" data-nb="addnote">Add from my notes</button></div>'+
      (NB.add==='paste' ? '<div style="margin-top:10px"><input class="field" id="nbst" placeholder="Name of this source" style="width:100%;margin-bottom:8px"><textarea class="field" id="nbtx" rows="6" placeholder="Paste the text here" style="width:100%;margin-bottom:8px;font:inherit"></textarea><button class="btn" data-nb="savepaste">Add source</button></div>' : '')+
      (NB.add==='note' ? '<div class="sub" style="margin:10px 0 4px">Choose a page or meeting</div><div class="add">'+(notes.map(p=>'<button class="chip" data-nb="pickpage" data-id="'+p.id+'"><span data-notr>'+esc(p.title||'Untitled')+'</span></button>').join('')||'<span class="sub">You have no pages or meetings with text yet.</span>')+'</div>' : '')+
      '<div class="sub" id="nbmsg" style="margin:8px 0 0">'+esc(NB.msg||'Text, Markdown and PDF files work. For a website, copy its text and use Paste text.')+'</div></div>')+studioHtml(n)+
    '<div class="card"><h3>Ask your sources</h3>'+
      n.chat.map(c=>'<div style="margin:0 0 14px"><div data-notr style="font-weight:600;margin-bottom:4px">'+esc(c.q)+'</div>'+
        (c.a ? '<div data-notr style="white-space:pre-wrap;line-height:1.55'+(c.err?';color:var(--dim)':'')+'">'+nbCiteHtml(c.a)+'</div>'+
          (c.cites.length ? '<details style="margin-top:6px"><summary class="sub" style="margin:0;cursor:pointer">'+c.cites.length+(c.cites.length===1?' passage used':' passages used')+'</summary>'+c.cites.map(x=>'<div class="sub" data-notr style="margin:6px 0 0"><b>['+x.n+'] '+esc(x.title)+'</b><br>'+esc(x.t)+'</div>').join('')+'</details>' : '')+
          (c.err ? '' : '<div class="add" style="margin-top:6px"><button class="chip" data-nb="tonote" data-id="'+c.id+'">Save as note</button><button class="chip" data-nb="delchat" data-id="'+c.id+'">Remove</button></div>')
          : '<div class="sub" style="margin:0">Gemma is reading your sources…</div>')+'</div>').join('')+
      '<div class="form" style="margin:0"><input class="field" id="nbq" placeholder="Ask a question about your sources"'+(NB.busy?' disabled':'')+'><button class="btn" data-nb="ask"'+(NB.busy?' disabled':'')+'>Ask</button></div></div>'+
    '<div class="add"><button class="chip'+(s.confirmDel?' warn':'')+'" data-nb="del">'+(s.confirmDel?'Confirm delete':'Delete notebook')+'</button></div></div>';
}
function nbCiteHtml(a){ return esc(a).replace(/\[([\d,\s]+)\]/g, (m, g) => '<sup style="color:var(--accent)">['+g.replace(/\s+/g,'')+']</sup>'); }

function nbAddSource(title, text){
  const n = nbook(); text = String(text||'').replace(/\r/g,'').replace(/[ \t]+/g,' ').replace(/ ?\n ?/g,'\n').trim();
  if (!n) return;
  if (!text){ NB.msg = 'No text could be read from that.'; nbShow(); return; }
  const cut = text.length > NB_MAX;
  n.sources.push({id:uid(), title:String(title||'Untitled source').slice(0,120), text:text.slice(0,NB_MAX), added:Date.now()});
  NB.add = ''; NB.msg = cut ? 'Source added. It was very long, so only the first part was kept.' : 'Source added.'; nbTouch(n); nbShow();
}
async function nbPdfText(file){
  const lib = await import(PDFJS+'pdf.min.mjs'); lib.GlobalWorkerOptions.workerSrc = PDFJS+'pdf.worker.min.mjs';
  const doc = await lib.getDocument({data:await file.arrayBuffer()}).promise; let out = '';
  for (let i=1; i<=doc.numPages && out.length<NB_MAX; i++){ const c = await (await doc.getPage(i)).getTextContent(); out += c.items.map(it=>it.str+(it.hasEOL?'\n':' ')).join('')+'\n\n'; }
  return out;
}
const nbFile = document.createElement('input'); nbFile.type = 'file'; nbFile.multiple = true; nbFile.hidden = true;
nbFile.accept = '.txt,.md,.markdown,.csv,.json,.pdf,text/*,application/pdf'; document.body.appendChild(nbFile);
nbFile.addEventListener('change', async e => {
  const files = [...e.target.files]; e.target.value = '';
  for (const f of files){
    const pdf = /\.pdf$/i.test(f.name) || f.type==='application/pdf';
    NB.msg = 'Reading '+f.name+'…'; nbShow();
    try { nbAddSource(f.name.replace(/\.[^.]+$/,''), pdf ? await nbPdfText(f) : await f.text()); }
    catch(err){ NB.msg = 'That file could not be read. '+(pdf?'A scanned PDF has no text to read.':''); nbShow(); }
  }
});

// Cut the sources into numbered passages; when there is too much to read at once, keep the passages that share the most words with the question.
function nbPassages(n){
  const out = [];
  nbSources(n).forEach(src => {
    let buf = ''; const push = t => out.push({title:src.title, t});
    src.text.split(/\n+/).forEach(par => {
      par = par.trim(); if (!par) return;
      if (buf && (buf.length+par.length) > 900){ push(buf); buf = par; } else buf = buf ? buf+'\n'+par : par;
      while (buf.length > 1400){ push(buf.slice(0,1100)); buf = buf.slice(1100); }
    });
    if (buf) push(buf);
  });
  return out;
}
function nbPick(ps, q){
  const LIMIT = 14000; if (ps.reduce((a,p)=>a+p.t.length,0) <= LIMIT) return ps;
  const words = [...new Set(q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>2))];
  const scored = ps.map((p,i)=>{ const t = p.t.toLowerCase(); return {p, i, sc:words.reduce((a,w)=>a+Math.min(3, t.split(w).length-1), 0)}; }).sort((a,b)=>b.sc-a.sc || a.i-b.i);
  const keep = []; let size = 0;
  for (const x of scored){ if (size + x.p.t.length > LIMIT) break; keep.push(x); size += x.p.t.length; }
  return keep.sort((a,b)=>a.i-b.i).map(x=>x.p);
}
async function nbAsk(){
  const n = nbook(), el = $('nbq'), q = (el && el.value || '').trim();
  if (!n || !q || NB.busy) return;
  if (!nbSources(n).length){ NB.msg = 'Add a source first.'; render(); return; }
  const item = {id:uid(), q, a:'', cites:[], t:Date.now(), err:false};
  NB.busy = true; n.chat.push(item); render();
  try {
    const models = V.ollama || await checkOllama();
    if (!models || !models.length) throw new Error('Gemma is not running. See Settings.');
    const model = models.includes(db.settings.model) ? db.settings.model : (GEMMAS.find(m=>models.includes(m)) || models[0]);
    const ps = nbPick(nbPassages(n), q);
    const sys = 'You answer questions using only the numbered passages the user gives you. After each statement, cite the passage numbers it came from in square brackets, like [2] or [1][4]. Do not use any other knowledge. If the passages do not contain the answer, say that the sources do not cover it and do not guess. Be brief and clear. '+(db.settings.lang ? langRule() : 'Reply in the language of the question.');
    const a = (await gemma(model, sys, 'PASSAGES:\n'+ps.map((p,i)=>'['+(i+1)+'] (from "'+p.title+'")\n'+p.t).join('\n\n')+'\n\nQUESTION: '+q)).trim();
    const nums = [...new Set((a.match(/\[([\d,\s]+)\]/g)||[]).flatMap(m=>m.slice(1,-1).split(',').map(x=>+x.trim())))].filter(i=>ps[i-1]).sort((x,y)=>x-y);
    item.a = a || 'Gemma gave no answer.'; item.cites = nums.map(i=>({n:i, title:ps[i-1].title, t:ps[i-1].t.slice(0,500)}));
  } catch(e){ item.a = e.message || 'Gemma could not answer.'; item.err = true; }
  NB.busy = false; nbTouch(n); nbShow();
}
function nbToNote(c){
  const blocks = [{id:uid(),k:'p',t:c.a.replace(/\s*\[[\d,\s]+\]/g,''),done:false}];
  if (c.cites.length){ blocks.push({id:uid(),k:'h',t:'Sources',done:false}); [...new Set(c.cites.map(x=>x.title))].forEach(t=>blocks.push({id:uid(),k:'bullet',t,done:false})); }
  const p = {id:uid(),kind:'page',title:c.q.slice(0,60),updated:Date.now(),transcript:'',brief:'',log:[],active:false,link:'',when:'',mins:60,auto:false,joined:false,blocks};
  db.pages.push(p); save(); s.pid = p.id; s.view = 'page'; render();
}

document.addEventListener('click', e => {
  const b = e.target.closest('button[data-nb]'); if (!b) return;
  const d = b.dataset, n = nbook();
  switch (d.nb){
    case 'askall': { let x = db.notebooks.find(y=>y.all); if (!x){ x = {id:uid(), title:'All my notes', updated:Date.now(), all:true, sources:[], chat:[], outputs:[]}; db.notebooks.unshift(x); save(); } s.nid = x.id; s.view = 'notebook'; s.confirmDel = false; NB.add = ''; NB.msg = ''; render(); $('main').scrollTop = 0; break; }
    case 'new': { const x = {id:uid(), title:'', updated:Date.now(), sources:[], chat:[], outputs:[]}; db.notebooks.unshift(x); save(); s.nid = x.id; s.view = 'notebook'; s.confirmDel = false; NB.add = ''; NB.msg = ''; render(); break; }
    case 'open': s.nid = d.id; s.view = 'notebook'; s.confirmDel = false; NB.add = ''; NB.msg = ''; render(); $('main').scrollTop = 0; break;
    case 'addpaste': NB.add = NB.add==='paste' ? '' : 'paste'; render(); break;
    case 'addnote': NB.add = NB.add==='note' ? '' : 'note'; render(); break;
    case 'addfile': nbFile.click(); break;
    case 'savepaste': nbAddSource($('nbst').value.trim() || $('nbtx').value.trim().slice(0,40), $('nbtx').value); break;
    case 'pickpage': { const p = db.pages.find(x=>x.id===d.id); if (p) nbAddSource(p.title||'Untitled', pageText(p)+(p.transcript ? '\n\nTranscript\n'+p.transcript : '')); break; }
    case 'delsrc': n.sources = n.sources.filter(x=>x.id!==d.id); NB.msg = 'Source removed.'; nbTouch(n); render(); break;
    case 'ask': nbAsk(); break;
    case 'tonote': nbToNote(n.chat.find(x=>x.id===d.id)); break;
    case 'delchat': n.chat = n.chat.filter(x=>x.id!==d.id); nbTouch(n); render(); break;
    case 'del': if (!s.confirmDel){ s.confirmDel = true; render(); } else { db.notebooks = db.notebooks.filter(x=>x.id!==s.nid); save(); s.confirmDel = false; s.view = 'notebooks'; render(); } break;
  }
});
document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.nbtitle!==undefined){ const n = nbook(); if (n){ n.title = e.target.textContent.replace(/\n/g,' '); nbTouch(n); } } });
document.addEventListener('keydown', e => {
  if (e.key==='Enter' && e.target.id==='nbq'){ nbAsk(); }
  else if (e.key==='Enter' && e.target.dataset && e.target.dataset.nbtitle!==undefined){ e.preventDefault(); e.target.blur(); }
});

// ---- Studio: make a report, study guide, flashcards, quiz, table, mind map, slides, infographic or audio script from the sources ----
NB.qz = {}; NB.sl = {}; NB.smsg = '';
const STUDIO = [
  {id:'report', name:'Report', p:'Write a briefing report on the sources: a short overview paragraph, then "## Key points" (bullets), "## Details" (a few short sections with headings) and "## Open questions". Under 600 words.'},
  {id:'guide', name:'Study guide', p:'Write a study guide: "## Big ideas" (3 to 7 bullets), "## Key terms" (term: meaning, one per line), "## Things to remember" (bullets) and "## Gaps" (anything mentioned but not explained).'},
  {id:'faq', name:'FAQ', p:'Write 8 to 10 questions a reader is likely to ask about the sources, each with a short answer from the sources. Format each as "Q: ..." then "A: ...".'},
  {id:'timeline', name:'Timeline', p:'Make a timeline of the dated events in the sources, oldest first, one per line as "date: event". If the sources contain no dates, say so.'},
  {id:'cards', name:'Flashcards', json:'{"cards":[{"q":"question","a":"answer"}]}', p:'Make 10 flashcards that test the most important facts.'},
  {id:'quiz', name:'Quiz', json:'{"questions":[{"q":"question","options":["A","B","C","D"],"answer":0,"why":"one sentence"}]}', p:'Make 5 multiple-choice questions with exactly four options each. "answer" is the number (0 to 3) of the correct option.'},
  {id:'table', name:'Data table', json:'{"title":"table title","columns":["column 1","column 2"],"rows":[["cell","cell"]]}', p:'Pull the key facts into one table with 3 to 6 columns and up to 15 rows. Choose the columns that fit the sources best.'},
  {id:'map', name:'Mind map', json:'{"center":"main topic","branches":[{"t":"branch","children":["point","point"]}]}', p:'Make a mind map with 4 to 7 branches, each with 2 to 5 short children.'},
  {id:'slides', name:'Slide deck', json:'{"slides":[{"title":"slide title","bullets":["point","point"]}]}', p:'Make a deck of 6 to 8 slides: a title slide, the main points, and a closing slide. Each slide has 2 to 4 short bullets.'},
  {id:'info', name:'Infographic', json:'{"title":"headline","stats":[{"value":"number or short phrase","label":"what it means"}],"points":["key point"]}', p:'Make a one-page infographic: a headline, 3 or 4 key numbers or facts from the sources, and 3 to 5 key points.'},
  {id:'audio', name:'Audio overview', p:'Write a lively two-person conversation about the sources, about 400 words. Speakers are A and B. Every line starts with "A:" or "B:". They explain the main ideas simply and react to each other. Use only facts from the sources.'}];
const stStr = v => String(v==null ? '' : v).trim();
function studioParse(id, raw){
  let j; try { j = JSON.parse(raw); } catch(e){ throw new Error('Gemma did not return a usable result. Try again.'); }
  const arr = v => Array.isArray(v) ? v : [];
  if (id==='cards'){ const c = arr(j.cards).map(x=>({q:stStr(x.q||x.question), a:stStr(x.a||x.answer)})).filter(x=>x.q&&x.a); if (!c.length) throw new Error('No flashcards came back. Try again.'); return c; }
  if (id==='quiz'){ const q = arr(j.questions).map(x=>{ const o = arr(x.options).map(stStr).filter(Boolean); let a = typeof x.answer==='number' ? x.answer : 'ABCD'.indexOf(stStr(x.answer).toUpperCase()[0]); if (!(a>=0 && a<o.length)) a = 0; return {q:stStr(x.q||x.question), options:o, answer:a, why:stStr(x.why)}; }).filter(x=>x.q && x.options.length>=2); if (!q.length) throw new Error('No questions came back. Try again.'); return q; }
  if (id==='table'){ const cols = arr(j.columns).map(stStr).filter(Boolean), rows = arr(j.rows).map(r=>arr(r).map(stStr)).filter(r=>r.length); if (!cols.length || !rows.length) throw new Error('No table came back. Try again.'); return {title:stStr(j.title), columns:cols, rows:rows.map(r=>cols.map((_,i)=>r[i]||''))}; }
  if (id==='map'){ const b = arr(j.branches).map(x=>({t:stStr(x.t||x.title), children:arr(x.children).map(stStr).filter(Boolean)})).filter(x=>x.t); if (!b.length) throw new Error('No map came back. Try again.'); return {center:stStr(j.center)||'Topic', branches:b}; }
  if (id==='slides'){ const sl = arr(j.slides).map(x=>({title:stStr(x.title), bullets:arr(x.bullets).map(stStr).filter(Boolean)})).filter(x=>x.title); if (!sl.length) throw new Error('No slides came back. Try again.'); return sl; }
  if (id==='info'){ const st = arr(j.stats).map(x=>({value:stStr(x.value), label:stStr(x.label)})).filter(x=>x.value); const pt = arr(j.points).map(stStr).filter(Boolean); if (!st.length && !pt.length) throw new Error('No infographic came back. Try again.'); return {title:stStr(j.title), stats:st, points:pt}; }
  return j;
}
async function nbStudio(id){
  const n = nbook(), st = STUDIO.find(x=>x.id===id); if (!n || !st || NB.busy) return;
  if (!nbSources(n).length){ NB.smsg = 'Add a source first.'; render(); return; }
  NB.busy = true; NB.smsg = 'Gemma is making the '+st.name.toLowerCase()+'. This can take a minute…'; render();
  try {
    const models = V.ollama || await checkOllama();
    if (!models || !models.length) throw new Error('Gemma is not running. See Settings.');
    const model = models.includes(db.settings.model) ? db.settings.model : (GEMMAS.find(m=>models.includes(m)) || models[0]), ps = nbPick(nbPassages(n), st.name+' '+n.title);
    const sys = 'You make a '+st.name.toLowerCase()+' using only the numbered passages the user gives you. Do not use any other knowledge and do not invent facts. '+(dictTerms() ? 'Copy these terms exactly: '+dictTerms()+'. ' : '')+(db.settings.lang ? langRule() : 'Write in the language of the passages.')+' '+(st.json ? 'Reply with JSON only, in exactly this shape: '+st.json : 'Use plain text with simple markdown headings and bullets only.');
    const raw = await gemma(model, sys, 'PASSAGES:\n'+ps.map((p,i)=>'['+(i+1)+'] (from "'+p.title+'")\n'+p.t).join('\n\n')+'\n\nTASK: '+st.p, !!st.json);
    n.outputs.unshift({id:uid(), type:id, name:st.name, t:Date.now(), data: st.json ? studioParse(id, raw) : raw.trim()});
    NB.smsg = 'The '+st.name.toLowerCase()+' is ready below. Check it against your sources.';
  } catch(e){ NB.smsg = 'Could not make it. '+(e.message||''); }
  NB.busy = false; nbTouch(n); render();
}
function studioHtml(n){
  return '<div class="card"><h3>Studio</h3><div class="sub" style="margin:0 0 8px">Make something from your sources. Each takes about half a minute to a minute on this device.</div><div class="add">'+
    STUDIO.map(x=>'<button class="chip" data-nb="studio" data-id="'+x.id+'"'+(NB.busy?' disabled':'')+'>'+x.name+'</button>').join('')+'</div><div class="sub" style="margin:8px 0 0">'+esc(NB.smsg)+'</div></div>'+
    n.outputs.map(o=>'<div class="card"><h3><span data-notr>'+esc(o.name)+'</span> <small class="sub" style="font-weight:400">'+ago(o.t)+'</small></h3>'+outBody(o)+'<div class="add" style="margin-top:10px">'+outButtons(o)+'<button class="chip" data-nb="delout" data-id="'+o.id+'">Remove</button></div></div>').join('');
}
const TEXTOUT = ['report','guide','faq','timeline','audio'];
function outButtons(o){
  if (TEXTOUT.includes(o.type)) return '<button class="chip" data-nb="outpage" data-id="'+o.id+'">Save as page</button><button class="chip" data-nb="outcopy" data-id="'+o.id+'">Copy</button><button class="chip" data-nb="outmd" data-id="'+o.id+'">Save as Markdown file</button>'+(o.type==='audio' ? '<button class="chip" data-nb="speak" data-id="'+o.id+'">Read aloud</button><button class="chip" data-nb="stopspeak">Stop</button>' : '');
  if (o.type==='table') return '<button class="chip" data-nb="csv" data-id="'+o.id+'">Save as CSV file</button>';
  return '';
}
function outBody(o){
  const d = o.data, k = o.id;
  if (TEXTOUT.includes(o.type)) return '<div class="tr" data-notr style="max-height:none;color:var(--text)">'+esc(d)+'</div>';
  if (o.type==='cards') return '<div data-notr>'+d.map(c=>'<details style="border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:0 0 8px"><summary style="cursor:pointer;font-weight:600">'+esc(c.q)+'</summary><div style="margin-top:8px;color:var(--dim)">'+esc(c.a)+'</div></details>').join('')+'</div>';
  if (o.type==='quiz'){
    const done = d.filter((_,i)=>NB.qz[k+':'+i]!==undefined), right = done.filter((q,i)=>NB.qz[k+':'+d.indexOf(q)]===q.answer).length;
    return '<div data-notr>'+d.map((q,i)=>{ const ch = NB.qz[k+':'+i];
      return '<div style="margin:0 0 14px"><div style="font-weight:600;margin-bottom:6px">'+(i+1)+'. '+esc(q.q)+'</div>'+q.options.map((t,j)=>'<button class="row" style="width:100%;text-align:left;margin:0 0 4px;'+(ch!==undefined ? (j===q.answer?'border-color:var(--accent);':(j===ch?'border-color:#c0504d;':'')) : '')+'" data-nb="qz" data-id="'+k+'" data-q="'+i+'" data-o="'+j+'"'+(ch!==undefined?' disabled':'')+'><span>'+'ABCD'[j]+'. '+esc(t)+'</span><small>'+(ch!==undefined && j===q.answer?'correct':ch===j?'not this one':'')+'</small></button>').join('')+(ch!==undefined && q.why ? '<div class="sub" style="margin:4px 0 0">'+esc(q.why)+'</div>' : '')+'</div>'; }).join('')+'<div class="sub">'+(done.length ? 'Score so far: '+right+' of '+done.length+' answered.' : 'Tap an answer to check it.')+'</div></div>';
  }
  if (o.type==='table') return '<div style="overflow:auto" data-notr>'+(d.title?'<div style="font-weight:600;margin-bottom:6px">'+esc(d.title)+'</div>':'')+'<table style="border-collapse:collapse;width:100%;font-size:14px"><tr>'+d.columns.map(c=>'<th style="text-align:left;border:1px solid var(--line);padding:6px 8px">'+esc(c)+'</th>').join('')+'</tr>'+d.rows.map(r=>'<tr>'+r.map(c=>'<td style="border:1px solid var(--line);padding:6px 8px;vertical-align:top">'+esc(c)+'</td>').join('')+'</tr>').join('')+'</table></div>';
  if (o.type==='map') return '<div data-notr><div style="display:inline-block;font-weight:700;font-size:16px;padding:8px 16px;border:2px solid var(--accent);border-radius:22px;margin-bottom:8px">'+esc(d.center)+'</div>'+d.branches.map(b=>'<div style="margin:8px 0 0 18px;padding-left:12px;border-left:3px solid var(--accent)"><b>'+esc(b.t)+'</b>'+b.children.map(c=>'<div class="sub" style="margin:3px 0 0 12px">• '+esc(c)+'</div>').join('')+'</div>').join('')+'</div>';
  if (o.type==='slides'){ const i = Math.min(NB.sl[k]||0, d.length-1), sl = d[i];
    return '<div data-notr><div style="border:1px solid var(--line);border-radius:14px;padding:28px 26px;min-height:190px;background:var(--panel)"><div style="font-size:22px;font-weight:700;margin-bottom:14px">'+esc(sl.title)+'</div>'+sl.bullets.map(b=>'<div style="margin:0 0 8px;line-height:1.5">• '+esc(b)+'</div>').join('')+'</div><div class="add" style="margin-top:8px;align-items:center"><button class="chip" data-nb="slide" data-id="'+k+'" data-d="-1"'+(i===0?' disabled':'')+'>‹ Back</button><span class="sub" style="margin:0">'+(i+1)+' of '+d.length+'</span><button class="chip" data-nb="slide" data-id="'+k+'" data-d="1"'+(i===d.length-1?' disabled':'')+'>Next ›</button></div></div>'; }
  if (o.type==='info') return '<div data-notr style="border:1px solid var(--line);border-radius:14px;padding:20px;background:var(--panel)"><div style="font-size:22px;font-weight:700;margin-bottom:12px">'+esc(d.title)+'</div>'+(d.stats.length?'<div class="grid" style="margin-bottom:12px">'+d.stats.map(x=>'<div class="stat"><b>'+esc(x.value)+'</b><small>'+esc(x.label)+'</small></div>').join('')+'</div>':'')+d.points.map(p=>'<div style="margin:0 0 6px">• '+esc(p)+'</div>').join('')+'</div>';
  return '';
}
const outText = o => TEXTOUT.includes(o.type) ? o.data : '';
function nbSpeak(text){
  if (!window.speechSynthesis) return; speechSynthesis.cancel();
  text.split('\n').map(l=>l.trim()).filter(Boolean).forEach(l => { const b = /^B\s*[:：]/.test(l), u = new SpeechSynthesisUtterance(l.replace(/^[AB]\s*[:：]\s*/,'')); u.lang = /[ऀ-ॿ]/.test(l) || db.settings.lang==='hindi' ? 'hi-IN' : 'en-US'; u.pitch = b ? 1.3 : 0.9; u.rate = 1; speechSynthesis.speak(u); });
}
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-nb]'); if (!b) return;
  const d = b.dataset, n = nbook(), o = n && d.id ? n.outputs.find(x=>x.id===d.id) : null;
  switch (d.nb){
    case 'studio': nbStudio(d.id); break;
    case 'delout': n.outputs = n.outputs.filter(x=>x.id!==d.id); nbTouch(n); render(); break;
    case 'qz': NB.qz[d.id+':'+d.q] = +d.o; render(); break;
    case 'slide': NB.sl[d.id] = Math.max(0, (NB.sl[d.id]||0) + +d.d); render(); break;
    case 'outpage': { const p = {id:uid(),kind:'page',title:(n.title||'Notebook')+': '+o.name,updated:Date.now(),transcript:'',brief:'',log:[],active:false,link:'',when:'',mins:60,auto:false,joined:false,blocks:mdToBlocks(outText(o))}; db.pages.push(p); save(); s.pid = p.id; s.view = 'page'; render(); break; }
    case 'outcopy': navigator.clipboard.writeText(outText(o)).then(()=>{ NB.smsg = 'Copied.'; render(); }, ()=>{ NB.smsg = 'Copying is blocked here.'; render(); }); break;
    case 'outmd': saveText(((n.title||'Notebook')+' '+o.name).replace(/[\\/:*?"<>|#]+/g,' ')+'.md', '# '+(n.title||'Notebook')+': '+o.name+'\n\n'+outText(o)+'\n'); break;
    case 'speak': nbSpeak(outText(o)); break;
    case 'stopspeak': if (window.speechSynthesis) speechSynthesis.cancel(); break;
    case 'csv': { const q = v => '"'+v.replace(/"/g,'""')+'"'; saveText(((n.title||'Notebook')+' table').replace(/[\\/:*?"<>|#]+/g,' ')+'.csv', [o.data.columns].concat(o.data.rows).map(r=>r.map(q).join(',')).join('\n')+'\n'); break; }
  }
});
