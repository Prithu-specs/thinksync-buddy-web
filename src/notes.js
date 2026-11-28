// Web edition of ThinkSync Buddy: adapted from the author's ThinkSync Buddy app. See README, "Where the code came from".
// ---- Notes module: pages list, sticky notes, tasks and reminders ----
MODS.notes = true;
function pagesView(){
  return '<div class="wrap"><div class="h1">Notepad</div><div class="sub">Your notepads. Open one and click its title to rename it.</div>'+pageTiles(db.pages.filter(p=>p.kind==='page'),'📄','newpage','New notepad')+'</div>';
}
// ---- Sticky notes, the quick way: text and checklist notes, colours, pin, archive, trash, labels, reminders, images, drawings and voice notes ----
const KCN = ['Default','Yellow','Green','Blue','Pink','Teal','Purple','Orange','Red','Grey','Brown','Sage'];
let K = {view:'notes', label:'', type:'', col:-1, menu:null, rec:null, drag:'', imgFor:''};
const kn = id => db.quick.find(n=>n.id===id);
const kTouch = n => { n.updated = Date.now(); save(); };
const kNew = o => Object.assign({id:uid(), title:'', b:'', list:null, c:0, pin:false, arch:false, trash:0, labels:[], tid:'', remText:'', media:[], created:Date.now(), updated:Date.now()}, o||{});
const kLabels = () => [...new Set(db.quick.filter(n=>!n.trash).flatMap(n=>n.labels))].sort();
const kTask = n => n.tid ? db.tasks.find(t=>t.id===n.tid) : null;
const kLocal = iso => { const d = new Date(iso), p = x => String(x).padStart(2,'0'); return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes()); };
function kVisible(){
  let l = db.quick.filter(n => K.view==='trash' ? n.trash : !n.trash && (K.view==='archive' ? n.arch : K.view==='reminders' ? (kTask(n) && !kTask(n).done) : !n.arch));
  if (K.label) l = l.filter(n=>n.labels.includes(K.label));
  if (K.type) l = l.filter(n => K.type==='list' ? n.list : n.media.some(m=>m.kind===K.type));
  if (K.col>=0) l = l.filter(n=>n.c===K.col);
  return K.view==='reminders' ? l.sort((a,b)=>new Date(kTask(a).due||8e15)-new Date(kTask(b).due||8e15)) : l.sort((a,b)=>b.pin-a.pin);
}
function kText(n){ return (n.title ? n.title+'\n\n' : '')+(n.list ? n.list.map(i=>(i.done?'[x] ':'[ ] ')+i.t).join('\n') : n.b); }
function kMd(n){ return '# '+(n.title||'Note')+'\n\n'+(n.list ? n.list.map(i=>'- ['+(i.done?'x':' ')+'] '+i.t).join('\n') : n.b)+(n.labels.length ? '\n\nLabels: '+n.labels.join(', ') : '')+'\n'; }
function kCard(n){
  const tr = !!n.trash, t = kTask(n), pop = K.menu && K.menu.id===n.id ? K.menu.what : '', ce = tr ? '' : ' contenteditable';
  const item = i => '<div class="it'+(i.done?' d':'')+'"><input type="checkbox" data-kck="'+n.id+'" data-iid="'+i.id+'"'+(i.done?' checked':'')+(tr?' disabled':'')+' aria-label="Ticked"><div class="blk"'+ce+' data-ki="'+n.id+'" data-iid="'+i.id+'" data-ph="List item">'+esc(i.t)+'</div>'+(tr?'':'<button class="x" data-kp="delitem" data-id="'+n.id+'" data-iid="'+i.id+'" aria-label="Delete item">×</button>')+'</div>';
  const open = n.list ? n.list.filter(i=>!i.done) : [], done = n.list ? n.list.filter(i=>i.done) : [];
  const urls = [...new Set((kText(n).match(/https?:\/\/[^\s<>"]+/g)||[]))].slice(0,3);
  const tools = tr ? '<button data-kp="restore" data-id="'+n.id+'">Restore</button><button data-kp="forever" data-id="'+n.id+'">Delete forever</button>' :
    ['pin:'+(n.pin?'Unpin':'Pin'), 'remind:Remind', 'colour:Colour', 'label:Label', 'img:Image', 'photo:Photo', 'draw:Draw', 'voice:'+(K.rec&&K.rec.id===n.id?'Stop recording':'Voice'), 'archive:'+(n.arch?'Unarchive':'Archive'), 'trash:Delete', 'more:More'].map(x=>{ const [a,b] = x.split(':'); return '<button data-kp="'+a+'" data-id="'+n.id+'">'+b+'</button>'; }).join('');
  let h = '<div class="kn" data-kid="'+n.id+'" style="background:var(--k'+n.c+')">'+(tr?'':'<span class="x" data-kdrag title="Drag to reorder" style="float:right;cursor:grab;user-select:none">⠿</span>')+
    '<div class="kti blk"'+ce+' data-kt="'+n.id+'" data-ph="Title">'+esc(n.title)+'</div>'+
    (n.list ? open.map(item).join('')+(tr?'':'<button class="chip" data-kp="additem" data-id="'+n.id+'" style="margin:4px 0">+ List item</button>')+(done.length ? '<details style="margin-top:6px"><summary class="sub" style="margin:0;cursor:pointer">'+done.length+(done.length===1?' ticked item':' ticked items')+'</summary>'+done.map(item).join('')+(tr?'':'<button class="chip" data-kp="clearticked" data-id="'+n.id+'" style="margin-top:4px">Clear ticked items</button>')+'</details>' : '')
           : '<div class="blk"'+ce+' data-kb="'+n.id+'" data-ph="Note">'+esc(n.b)+'</div>')+
    n.media.map(m => m.kind==='aud' ? '<audio controls data-mid="'+m.id+'"></audio><div class="sub" style="margin:2px 0 0">Voice note, '+m.dur+' s'+(tr?'':' · <button class="link" data-kp="delmedia" data-id="'+n.id+'" data-mid="'+m.id+'">Remove</button>')+'</div>'
        : '<img class="m" data-mid="'+m.id+'" alt="'+(m.kind==='draw'?'Drawing':'Image')+'">'+(tr?'':'<div class="sub" style="margin:2px 0 0"><button class="link" data-kp="delmedia" data-id="'+n.id+'" data-mid="'+m.id+'">Remove '+(m.kind==='draw'?'drawing':'image')+'</button></div>')).join('')+
    (K.rec && K.rec.id===n.id ? '<div class="sub" style="margin:8px 0 0"><span class="recdot"></span> Recording <b id="krt">0:00</b></div>' : '')+
    (urls.length ? '<div>'+urls.map(u=>'<a class="chip link" target="_blank" rel="noopener" href="'+esc(u)+'" style="margin:6px 6px 0 0;display:inline-block" data-notr>'+esc(u.replace(/^https?:\/\//,'').slice(0,34))+'</a>').join('')+'</div>' : '')+
    '<div>'+(t ? '<span class="lab" data-notr>⏰ '+(t.due ? esc(fmtDue(t.due)) : 'no time')+(t.repeat ? ' ↻ '+t.repeat : '')+(t.done?' · done':'')+'</span>' : '')+n.labels.map(l=>'<span class="lab" data-notr>'+esc(l)+'</span>').join('')+'</div>';
  if (pop==='remind') h += '<div class="pop"><div class="add"><button class="chip" data-kp="remq" data-id="'+n.id+'" data-w="later">Later today</button><button class="chip" data-kp="remq" data-id="'+n.id+'" data-w="tomorrow">Tomorrow morning</button><button class="chip" data-kp="remq" data-id="'+n.id+'" data-w="week">Next week</button></div>'+
    '<div class="form" style="margin:8px 0 0"><input class="field" type="datetime-local" id="krd" value="'+(t&&t.due?kLocal(t.due):'')+'" aria-label="Remind me at"><select class="field" id="krr" aria-label="Repeat">'+[['','Does not repeat'],['daily','Every day'],['weekly','Every week'],['monthly','Every month'],['yearly','Every year']].map(([v,l])=>'<option value="'+v+'"'+((t&&t.repeat||'')===v?' selected':'')+'>'+l+'</option>').join('')+'</select><button class="btn" data-kp="remsave" data-id="'+n.id+'">Save</button>'+(t?'<button class="chip" data-kp="remdel" data-id="'+n.id+'">Remove reminder</button>':'')+'</div><div class="sub" style="margin:6px 0 0">You can also just write it in the note, for example: remind me to call Ramesh tomorrow at 5 pm</div></div>';
  if (pop==='colour') h += '<div class="pop">'+KCN.map((nm,i)=>'<button class="sw'+(n.c===i?' on':'')+'" style="background:var(--k'+i+')" data-kp="col" data-id="'+n.id+'" data-c="'+i+'" title="'+nm+'" aria-label="'+nm+'"></button>').join('')+'</div>';
  if (pop==='label') h += '<div class="pop"><div class="add">'+kLabels().map(l=>'<button class="chip" data-kp="tog" data-id="'+n.id+'" data-l="'+esc(l)+'" style="'+(n.labels.includes(l)?'border-color:var(--accent);color:var(--text)':'')+'"><span data-notr>'+(n.labels.includes(l)?'✓ ':'')+esc(l)+'</span></button>').join('')+'</div><div class="form" style="margin:8px 0 0"><input class="field" id="klab" placeholder="New label"><button class="btn" data-kp="addlab" data-id="'+n.id+'">Add label</button></div></div>';
  if (pop==='more') h += '<div class="pop"><div class="add"><button class="chip" data-kp="copy" data-id="'+n.id+'">Make a copy</button><button class="chip" data-kp="topage" data-id="'+n.id+'">Make page</button><button class="chip" data-kp="totext" data-id="'+n.id+'">Copy as text</button><button class="chip" data-kp="tomd" data-id="'+n.id+'">Save as Markdown file</button><a class="chip" href="mailto:?subject='+encodeURIComponent(n.title||'Note')+'&body='+encodeURIComponent(kText(n))+'">Email</a><a class="chip" target="_blank" rel="noopener" href="https://wa.me/?text='+encodeURIComponent(kText(n))+'">WhatsApp</a></div></div>';
  return h+'<div class="tools">'+tools+'</div></div>';
}
function quickView(){
  const list = kVisible(), labs = kLabels(), V2 = (v,l) => '<button class="chip" data-kp="kview" data-v="'+v+'" style="'+(K.view===v&&!K.label?'border-color:var(--accent);color:var(--text)':'')+'">'+l+'</button>';
  const flt = (a,l,on) => '<button class="chip" data-kp="'+a+'" style="'+(on?'border-color:var(--accent);color:var(--text)':'')+'"'+'>'+l+'</button>';
  return '<div class="wrap" style="max-width:920px"><div class="h1">Sticky notes</div><div class="sub">Type or say it. Say "remind me to call Ramesh tomorrow at 5" to set a reminder.</div>'+
    '<div class="form"><input class="field" id="take" placeholder="Take a note, then press Enter"><button class="chip" data-kp="newlist">+ Checklist</button><button class="chip" data-kp="newimg">+ Image</button><button class="chip" data-kp="newphoto">+ Photo</button><button class="chip" data-kp="newdraw">+ Drawing</button><button class="chip" data-kp="newvoice">+ Voice note</button></div>'+
    '<div class="add" style="margin:0 0 10px">'+V2('notes','Notes')+V2('reminders','Reminders')+V2('archive','Archive')+V2('trash','Trash')+labs.map(l=>'<button class="chip" data-kp="klabel" data-l="'+esc(l)+'" style="'+(K.label===l?'border-color:var(--accent);color:var(--text)':'')+'"><span data-notr>'+esc(l)+'</span></button>').join('')+'</div>'+
    '<div class="add" style="margin:0 0 14px;align-items:center">'+[['list','Lists'],['img','Images'],['draw','Drawings'],['aud','Voice notes']].map(([v,l])=>flt('ktype" data-v="'+v,l,K.type===v)).join('')+
      '<span class="sub" style="margin:0 4px 0 8px">Colour</span>'+KCN.map((nm,i)=>'<button class="sw'+(K.col===i?' on':'')+'" style="background:var(--k'+i+');width:16px;height:16px" data-kp="kcol" data-c="'+i+'" title="'+nm+'" aria-label="'+nm+'"></button>').join('')+
      '<span style="flex:1"></span><button class="chip" data-kp="kgrid">'+(db.settings.kview==='list'?'Grid view':'List view')+'</button></div>'+
    (K.view==='trash' ? '<div class="card sub" style="margin:0 0 12px">Notes in the trash are deleted after 7 days. <button class="link" data-kp="emptytrash">Empty trash now</button></div>' : '')+
    '<div class="keep'+(db.settings.kview==='list'?' list':'')+'">'+list.map(kCard).join('')+'</div>'+
    (list.length?'':'<div class="card">'+({notes:'No notes here yet. Type one above.',reminders:'No notes with a reminder. Write "remind me to ..." in a note.',archive:'Nothing archived.',trash:'The trash is empty.'}[K.view])+'</div>')+'</div>';
}
function tasksView(now){
    const open = db.tasks.filter(t=>!t.done), day = now.toDateString();
    const late = open.filter(t=>t.due&&new Date(t.due)<now&&new Date(t.due).toDateString()!==day), today = open.filter(t=>t.due&&new Date(t.due).toDateString()===day),
      later = open.filter(t=>t.due&&new Date(t.due)>now&&new Date(t.due).toDateString()!==day).sort((a,b)=>new Date(a.due)-new Date(b.due)), none = open.filter(t=>!t.due), done = db.tasks.filter(t=>t.done);
    const todos = db.pages.flatMap(p=>p.blocks.filter(b=>b.k==='todo'&&!b.done&&b.t.trim()).map(b=>({p,b})));
    const SI = {Overdue:'🔥',Today:'☀️',Upcoming:'📅','No date':'📌',Done:'✅'};
    const sec = (title,list) => list.length ? '<div class="card tsec t-'+title.replace(/\W/g,'').toLowerCase()+'"><h3><span class="tsi">'+(SI[title]||'')+'</span>'+title+'<span class="tcount">'+list.length+'</span></h3>'+list.map(taskHtml).join('')+'</div>' : '';
    return '<div class="wrap"><div class="h1">Tasks and reminders</div><div class="sub">Things to do</div>'+
      '<div class="form"><input class="field" id="tt" placeholder="Add a task"><input class="field" id="td" type="datetime-local" aria-label="Remind me at"><button class="btn" data-act="addtask">Add</button></div>'+
      '<div class="tcols">'+sec('Overdue',late)+sec('Today',today)+sec('Upcoming',later)+sec('No date',none)+
      (todos.length?'<div class="card tsec"><h3><span class="tsi">📝</span>From your notepads<span class="tcount">'+todos.length+'</span></h3>'+todos.map(({p,b})=>'<div class="task"><input type="checkbox" data-pdone="'+p.id+'" data-b="'+b.id+'" aria-label="Done"><span class="tt">'+esc(b.t)+'<br><button class="link" data-p="'+p.id+'" style="font-size:12px">'+esc(p.title||'Untitled')+'</button></span></div>').join('')+'</div>':'')+
      (!open.length&&!todos.length?'<div class="card tempty"><div class="pti">🎉</div>Nothing to do. Add a task above.</div>':'')+sec('Done',done)+'</div></div>';
}
function notesSettings(){ const perm = notePerm();
  return '<div class="card"><h3>Reminders</h3><div class="set"><div>System notifications<small>Reminders appear only while ThinkSync Buddy is open</small></div>'+
        (perm==='granted'?'<div class="v">On</div>':perm==='default'?'<button class="ghost" data-act="notify">Turn on</button>':'<div class="v">'+(perm==='denied'?(window.__TAURI__?'Blocked. Allow ThinkSync Buddy in System Settings, then Notifications':'Blocked in browser settings'):'Not available here')+'</div>')+'</div></div>';
}

// ---- Keep behaviour ----
function kRemind(n, text){
  text = String(text||'').trim(); if (!text || n.remText===text) return;
  const r = parseReminder(text); if (!r) return;
  n.remText = text; const old = kTask(n);
  if (old && !old.done){ old.t = r.task; old.due = r.due; old.repeat = r.repeat; old.base = ''; old.notified = false; save(); info('Reminder updated: '+r.task+(r.due ? ' · '+fmtDue(r.due)+(r.repeat?' · repeats '+r.repeat:'') : '')); }
  else { const t = addReminderTask(r, n.title || (n.b||'').slice(0,40) || 'Note', n.id); n.tid = t.id; info('Reminder added: '+t.t+(t.due ? ' · '+fmtDue(t.due)+(t.repeat?' · repeats '+t.repeat:'') : ' · no time found, so it is in your tasks without a time')); }
  kTouch(n);
}
function kAddText(v){
  v = (v||'').trim(); if (!v) return;
  const n = kNew({b:v, c:K.col>0?K.col:0, labels:K.label?[K.label]:[]}); db.quick.unshift(n); if (K.view==='trash'||K.view==='archive') K.view = 'notes'; save(); kRemind(n, v); render(); const t = $('take'); if (t) t.focus();
}
function kNewList(){ const n = kNew({list:[{id:uid(),t:'',done:false}], labels:K.label?[K.label]:[]}); db.quick.unshift(n); K.view = K.view==='trash'||K.view==='archive' ? 'notes' : K.view; save(); render(); kFocus(n.id, n.list[0].id); }
function kFocus(nid, iid){ setTimeout(()=>{ const el = document.querySelector('[data-ki="'+nid+'"][data-iid="'+iid+'"]'); if (el){ el.focus(); } }, 30); }
function kUsed(mid, except){ return db.quick.some(n=>n!==except && n.media.some(m=>m.id===mid)); }
function kDropMedia(n){ n.media.forEach(m=>{ if (!kUsed(m.id, n)) mediaDel(m.id); }); }
function kPurge(){ const cut = Date.now()-7*864e5; db.quick.filter(n=>n.trash && n.trash<cut).forEach(n=>kDropMedia(n)); const before = db.quick.length; db.quick = db.quick.filter(n=>!(n.trash && n.trash<cut)); if (db.quick.length!==before) save(); }
function kUndoable(n, field, val, msg){ const old = n[field]; n[field] = val; kTouch(n); render(); info(msg, () => { n[field] = old; kTouch(n); render(); }); }
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset; if (!d) return;
  if (d.kt){ const n = kn(d.kt); if (n){ n.title = t.innerText.replace(/\n/g,' '); kTouch(n); } }
  else if (d.kb){ const n = kn(d.kb); if (n){ n.b = t.innerText.replace(/\n$/,''); kTouch(n); } }
  else if (d.ki){ const n = kn(d.ki), i = n && n.list.find(x=>x.id===d.iid); if (i){ i.t = t.innerText.replace(/\n/g,' '); kTouch(n); } }
});
document.addEventListener('focusout', e => {
  const t = e.target, d = t.dataset; if (!d || !t.isContentEditable) return;
  const id = d.kb || d.ki || d.kt, n = id && kn(id); if (!n || n.trash) return;
  const before = n.tid; kRemind(n, t.innerText); if (n.tid!==before) setTimeout(render, 60);
});
document.addEventListener('keydown', e => {
  const t = e.target, d = t.dataset || {};
  if (d.ki && e.key==='Enter' && !e.shiftKey){ e.preventDefault(); const n = kn(d.ki), idx = n.list.findIndex(x=>x.id===d.iid); kRemind(n, t.innerText); const ni = {id:uid(),t:'',done:false}; n.list.splice(idx+1,0,ni); kTouch(n); render(); kFocus(n.id, ni.id); }
  else if (d.ki && e.key==='Backspace' && !t.innerText.trim()){ const n = kn(d.ki); if (n.list.length>1){ e.preventDefault(); const idx = n.list.findIndex(x=>x.id===d.iid); n.list.splice(idx,1); kTouch(n); render(); const prev = n.list[Math.max(0,idx-1)]; kFocus(n.id, prev.id); } }
  else if (d.kt && e.key==='Enter'){ e.preventDefault(); const n = kn(d.kt), b = document.querySelector('[data-kb="'+n.id+'"],[data-ki="'+n.id+'"]'); if (b) b.focus(); }
});
document.addEventListener('change', e => {
  const c = e.target, d = c.dataset; if (!d) return;
  if (d.kck){ const n = kn(d.kck), i = n && n.list.find(x=>x.id===d.iid); if (i){ i.done = c.checked; kTouch(n); render(); } }
});
$('main').addEventListener('mousedown', e => { if (e.target.closest('[data-kdrag]')){ const c = e.target.closest('.kn'); if (c) c.draggable = true; } });
document.addEventListener('dragstart', e => { const c = e.target.closest && e.target.closest('.kn'); if (c && c.draggable){ K.drag = c.dataset.kid; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', K.drag); } catch(x){} } });
document.addEventListener('dragover', e => { const c = e.target.closest && e.target.closest('.kn'); if (c && K.drag){ e.preventDefault(); document.querySelectorAll('.kn.over').forEach(x=>x.classList.remove('over')); if (c.dataset.kid!==K.drag) c.classList.add('over'); } });
document.addEventListener('drop', e => { const c = e.target.closest && e.target.closest('.kn'); if (!c || !K.drag) return; e.preventDefault(); const a = kn(K.drag), b = kn(c.dataset.kid); K.drag = ''; if (!a || !b || a===b) return; db.quick.splice(db.quick.indexOf(a),1); db.quick.splice(db.quick.indexOf(b),0,a); a.pin = b.pin; save(); render(); });
document.addEventListener('dragend', () => { K.drag = ''; document.querySelectorAll('.kn.over').forEach(x=>x.classList.remove('over')); document.querySelectorAll('.kn[draggable=true]').forEach(x=>x.draggable = false); });

const kImg = document.createElement('input'); kImg.type = 'file'; kImg.accept = 'image/*'; kImg.multiple = true; kImg.hidden = true; document.body.appendChild(kImg);
async function kImgBlob(file){ const bmp = await createImageBitmap(file), sc = Math.min(1, 1280/Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.round(bmp.width*sc); c.height = Math.round(bmp.height*sc); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return new Promise(ok => c.toBlob(ok, 'image/jpeg', .85)); }
kImg.addEventListener('change', async e => {
  const files = [...e.target.files]; e.target.value = ''; if (!files.length) return;
  let n = K.imgFor ? kn(K.imgFor) : null; if (!n){ n = kNew({labels:K.label?[K.label]:[]}); db.quick.unshift(n); }
  K.imgFor = '';
  for (const f of files){ try { const id = uid(); await mediaPut(id, await kImgBlob(f)); n.media.push({id, kind:'img', dur:0}); } catch(x){ info('That picture could not be added.'); } }
  kTouch(n); render();
});
function kDraw(id){
  const n = id ? kn(id) : null; let note = n;
  const ov = document.createElement('div'); ov.id = 'drawov';
  ov.innerHTML = '<div class="box"><div class="add" style="margin-bottom:8px;align-items:center">'+['#111111','#d33a2c','#1a6fd1','#1d9a4b'].map(c=>'<button class="sw" data-pen="'+c+'" style="background:'+c+'" aria-label="Pen"></button>').join('')+'<button class="chip" data-pen="erase">Eraser</button><button class="chip" data-pen="clear">Clear</button><span style="flex:1"></span><button class="chip" data-pen="cancel">Cancel</button><button class="btn" data-pen="save">Save drawing</button></div><canvas width="640" height="400"></canvas></div>';
  document.body.appendChild(ov);
  const cv = ov.querySelector('canvas'), cx = cv.getContext('2d'); let pen = '#111111', down = false, last = null;
  const white = () => { cx.globalCompositeOperation = 'source-over'; cx.fillStyle = '#fff'; cx.fillRect(0,0,cv.width,cv.height); }; white();
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX-r.left)*cv.width/r.width, (e.clientY-r.top)*cv.height/r.height]; };
  cv.addEventListener('pointerdown', e => { down = true; last = pos(e); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!down) return; const p = pos(e); cx.strokeStyle = pen==='erase' ? '#fff' : pen; cx.lineWidth = pen==='erase' ? 18 : 3; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(last[0], last[1]); cx.lineTo(p[0], p[1]); cx.stroke(); last = p; });
  cv.addEventListener('pointerup', () => { down = false; });
  ov.addEventListener('click', async e => {
    const b = e.target.closest('[data-pen]'); if (!b) return; const v = b.dataset.pen;
    if (v==='cancel') ov.remove();
    else if (v==='clear') white();
    else if (v==='save'){ const blob = await new Promise(ok=>cv.toBlob(ok,'image/png')); if (!note){ note = kNew({labels:K.label?[K.label]:[]}); db.quick.unshift(note); } const mid = uid(); await mediaPut(mid, blob); note.media.push({id:mid, kind:'draw', dur:0}); kTouch(note); ov.remove(); render(); }
    else pen = v;
  });
}
async function kPhoto(id){
  let st; try { st = await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}}); } catch(e){ info('The camera was not allowed. You can allow it in Settings → Permissions.'); return; }
  const ov = document.createElement('div'); ov.id = 'drawov'; ov.innerHTML = '<div class="box"><video autoplay playsinline muted style="max-width:100%;max-height:60vh;border-radius:8px;display:block"></video><div class="add" style="margin-top:8px"><button class="btn" data-cam="snap">Take photo</button><button class="chip" data-cam="cancel">Cancel</button></div></div>'; document.body.appendChild(ov);
  const v = ov.querySelector('video'); v.srcObject = st; const stop = () => { st.getTracks().forEach(t=>t.stop()); ov.remove(); };
  ov.addEventListener('click', async e => { const b = e.target.closest('[data-cam]'); if (!b) return; if (b.dataset.cam==='cancel'){ stop(); return; }
    const c = document.createElement('canvas'); c.width = v.videoWidth || 640; c.height = v.videoHeight || 480; c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); const blob = await new Promise(ok=>c.toBlob(ok,'image/jpeg',.85)); stop();
    let n = id ? kn(id) : null; if (!n){ n = kNew({labels:K.label?[K.label]:[]}); db.quick.unshift(n); } const mid = uid(); await mediaPut(mid, blob); n.media.push({id:mid, kind:'img', dur:0}); kTouch(n); render(); });
}
async function kVoice(id){
  if (K.rec){ K.rec.mr.stop(); return; }
  let n = id ? kn(id) : null; let st;
  try { st = await navigator.mediaDevices.getUserMedia({audio:true}); } catch(e){ info('The microphone was not allowed. Allow it in the browser and try again.'); return; }
  if (!n){ n = kNew({labels:K.label?[K.label]:[]}); db.quick.unshift(n); save(); }
  const mr = new MediaRecorder(st), chunks = [], t0 = Date.now(), nid = n.id;
  K.rec = {id:nid, mr, timer:setInterval(()=>{ const el = $('krt'); if (el){ const s2 = Math.floor((Date.now()-t0)/1000); el.textContent = Math.floor(s2/60)+':'+String(s2%60).padStart(2,'0'); } }, 1000)};
  mr.ondataavailable = ev => { if (ev.data.size) chunks.push(ev.data); };
  mr.onstop = async () => {
    clearInterval(K.rec.timer); st.getTracks().forEach(t=>t.stop()); K.rec = null;
    const note = kn(nid), dur = Math.round((Date.now()-t0)/1000), blob = new Blob(chunks, {type:mr.mimeType}); if (!note) return;
    const mid = uid(); await mediaPut(mid, blob); note.media.push({id:mid, kind:'aud', dur}); kTouch(note); render();
    if (typeof transcribe==='function'){
      info('Turning your voice note into text on this device. The first time it downloads the speech model…');
      try {
        const heard = await heardSpeech(await toPCM(blob)); let text = heard.text;
        if (text){ if (typeof toRoman==='function') text = await toRoman(text).catch(()=>text); if (typeof applyDict==='function') text = applyDict(text); note.b = (note.b ? note.b+'\n' : '')+withTranslation(text, heard.translation); kTouch(note); kRemind(note, text); render(); if (heard.failed) info('The words are saved, but the English translation could not be made.'); }
        else info('No speech was heard in that voice note.');
      } catch(x){ info('The voice note is saved, but it could not be turned into text.'); }
    }
  };
  mr.start(1000); render();
}
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-kp]'); if (!b) return;
  const d = b.dataset, n = d.id ? kn(d.id) : null, menu = what => { K.menu = K.menu && K.menu.id===d.id && K.menu.what===what ? null : {id:d.id, what}; render(); };
  switch (d.kp){
    case 'kview': K.view = d.v; K.label = ''; K.menu = null; render(); break;
    case 'klabel': K.label = K.label===d.l ? '' : d.l; render(); break;
    case 'ktype': K.type = K.type===d.v ? '' : d.v; render(); break;
    case 'kcol': K.col = K.col===+d.c ? -1 : +d.c; render(); break;
    case 'kgrid': db.settings.kview = db.settings.kview==='list' ? 'grid' : 'list'; save(); render(); break;
    case 'newlist': kNewList(); break;
    case 'newimg': K.imgFor = ''; kImg.click(); break;
    case 'newdraw': kDraw(''); break;
    case 'newphoto': kPhoto(''); break;
    case 'photo': kPhoto(d.id); break;
    case 'newvoice': kVoice(''); break;
    case 'img': K.imgFor = d.id; kImg.click(); break;
    case 'draw': kDraw(d.id); break;
    case 'voice': kVoice(d.id); break;
    case 'pin': n.pin = !n.pin; kTouch(n); render(); break;
    case 'archive': kUndoable(n, 'arch', !n.arch, n.arch ? 'Note unarchived' : 'Note archived'); break;
    case 'trash': kUndoable(n, 'trash', Date.now(), 'Note moved to the trash'); break;
    case 'restore': n.trash = 0; kTouch(n); render(); break;
    case 'forever': kDropMedia(n); db.quick = db.quick.filter(x=>x!==n); { const t = kTask(n); if (t) db.tasks = db.tasks.filter(x=>x!==t); } save(); render(); break;
    case 'emptytrash': db.quick.filter(x=>x.trash).forEach(x=>{ kDropMedia(x); const t = kTask(x); if (t) db.tasks = db.tasks.filter(y=>y!==t); }); db.quick = db.quick.filter(x=>!x.trash); save(); render(); break;
    case 'col': n.c = +d.c; kTouch(n); K.menu = null; render(); break;
    case 'remind': menu('remind'); break; case 'colour': menu('colour'); break; case 'label': menu('label'); break; case 'more': menu('more'); break;
    case 'remq': { const w = d.w, now = new Date(), when = w==='later' ? new Date(Math.max(now.getTime()+36e5, new Date(now.getFullYear(),now.getMonth(),now.getDate(),18,0).getTime())) : w==='tomorrow' ? new Date(now.getFullYear(),now.getMonth(),now.getDate()+1,9,0) : new Date(now.getFullYear(),now.getMonth(),now.getDate()+7,9,0); kSetRemind(n, when.toISOString(), ''); break; }
    case 'remsave': { const v = $('krd').value; if (!v){ info('Choose a date and time first.'); break; } kSetRemind(n, new Date(v).toISOString(), $('krr').value); break; }
    case 'remdel': { const t = kTask(n); if (t) db.tasks = db.tasks.filter(x=>x!==t); n.tid = ''; n.remText = ''; kTouch(n); K.menu = null; render(); break; }
    case 'tog': n.labels = n.labels.includes(d.l) ? n.labels.filter(x=>x!==d.l) : n.labels.concat(d.l); kTouch(n); render(); break;
    case 'addlab': { const v = $('klab').value.trim(); if (v && !n.labels.includes(v)){ n.labels.push(v); kTouch(n); } render(); break; }
    case 'additem': { const ni = {id:uid(),t:'',done:false}; n.list.push(ni); kTouch(n); render(); kFocus(n.id, ni.id); break; }
    case 'delitem': if (n.list.length>1) n.list = n.list.filter(i=>i.id!==d.iid); else n.list = [{id:uid(),t:'',done:false}]; kTouch(n); render(); break;
    case 'clearticked': { const old = n.list.slice(); n.list = n.list.filter(i=>!i.done); if (!n.list.length) n.list = [{id:uid(),t:'',done:false}]; kTouch(n); render(); info('Ticked items cleared', () => { n.list = old; kTouch(n); render(); }); break; }
    case 'delmedia': n.media = n.media.filter(m=>m.id!==d.mid); if (!kUsed(d.mid)) mediaDel(d.mid); kTouch(n); render(); break;
    case 'copy': { const c = kNew({title:n.title, b:n.b, list:n.list ? n.list.map(i=>({id:uid(),t:i.t,done:i.done})) : null, c:n.c, labels:n.labels.slice(), media:n.media.map(m=>Object.assign({}, m))}); db.quick.splice(db.quick.indexOf(n), 0, c); save(); K.menu = null; render(); break; }
    case 'topage': { const blocks = [].concat(n.list ? n.list.map(i=>({id:uid(),k:'todo',t:i.t,done:i.done,rem:''})) : (n.b||'').split('\n').filter(Boolean).map(l=>({id:uid(),k:'p',t:l,done:false,rem:''}))); if (!blocks.length) blocks.push({id:uid(),k:'p',t:'',done:false,rem:''}); const p = {id:uid(),kind:'page',title:n.title||(n.b||'').split('\n')[0].slice(0,60)||'Note',updated:Date.now(),transcript:'',brief:'',log:[],active:false,link:'',when:'',mins:60,auto:false,joined:false,blocks}; db.pages.push(p); save(); s.pid = p.id; s.view = 'page'; K.menu = null; render(); break; }
    case 'totext': navigator.clipboard.writeText(kText(n)).then(()=>info('Copied.'), ()=>info('Copying is blocked here.')); break;
    case 'tomd': saveText(((n.title||(n.b||'Note').split('\n')[0]).replace(/[\\/:*?"<>|#]+/g,' ').trim().slice(0,60)||'Note')+'.md', kMd(n)); break;
  }
});
function kSetRemind(n, iso, rep){
  const old = kTask(n), label = n.title || (n.list ? (n.list[0]||{}).t : n.b) || 'Note';
  if (old && !old.done){ old.due = iso; old.repeat = rep; old.base = ''; old.notified = false; save(); }
  else { const t = addReminderTask({task:String(label).split('\n')[0].slice(0,80), due:iso, repeat:rep}, 'Sticky note', n.id); n.tid = t.id; }
  n.remText = ''; kTouch(n); K.menu = null; render(); info('Reminder set for '+fmtDue(iso)+(rep ? ' · repeats '+rep : ''));
}
kPurge(); setInterval(kPurge, 36e5);
