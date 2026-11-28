// Web edition of ThinkSync Buddy: adapted from the author's ThinkSync Buddy app. See README, "Where the code came from".
// ---- Team module (topic streams), working on this device only: channels, threads, reactions, pins, saved items, scheduled messages, slash commands, status and Do Not Disturb. ----
// No server is used. Every message fires a 'tsb:message' event, so a later server module can listen to it and sync messages between people.
MODS.team = true;
const TEAM = {ch:'', thread:'', q:'', all:false, saved:false, pins:false, sched:false, status:false, react:''};
const EMOJI = ['👍','❤️','😂','🎉','👀','✅'], STATUSES = [['🟢','Active'],['🍽','At lunch'],['🏠','Working remotely'],['🤒','Out sick'],['🌴','On leave'],['','Clear status']];
const tcs = () => (db.channels = db.channels || []);
const tch = () => tcs().find(c=>c.id===TEAM.ch);
const tMe = () => (db.profile && db.profile.name) || 'You';
const tNew = (name, topic) => { const c = {id:uid(), name:String(name||'new-channel').toLowerCase().replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-+|-+$/g,'') || 'channel', topic:topic||'', created:Date.now(), arch:false, msgs:[], rules:[]}; tcs().push(c); return c; };
function tEnsure(){
  if (!tcs().length){ const a = tNew('notes-to-self','Your private stream: jot things down, set reminders with /remind'), g = tNew('general','Everything else'); TEAM.ch = a.id; save(); }
  if (!tch() || tch().arch) { const c = tcs().find(x=>!x.arch); TEAM.ch = c ? c.id : ''; }
}
function tFmt(text){
  let h = esc(text);
  h = h.replace(/`([^`\n]+)`/g,'<code>$1</code>').replace(/\*\*([^*\n]+)\*\*|\*([^*\n]+)\*/g,(m,a,b)=>'<b>'+(a||b)+'</b>').replace(/(^|[\s(])_([^_\n]+)_(?=$|[\s).,!?])/g,'$1<i>$2</i>').replace(/^&gt; ?(.*)$/gm,'<span style="border-left:3px solid var(--line);padding-left:8px;display:inline-block">$1</span>');
  h = h.replace(/https?:\/\/[^\s<]+/g, u=>'<a class="link" target="_blank" rel="noopener" href="'+u+'">'+u.replace(/^https?:\/\//,'').slice(0,40)+'</a>');
  h = h.replace(/\[\[([^\]]+)\]\]/g, (m,n)=>{ const p = db.pages.find(x=>(x.title||'').trim().toLowerCase()===n.trim().toLowerCase()); return p ? '<button class="link" data-p="'+p.id+'">'+esc(n)+'</button>' : '<span class="lab">'+esc(n)+'</span>'; });
  return h;
}
const tDay = t => new Date(t).toLocaleDateString([], {weekday:'long', day:'numeric', month:'long'});
const tTime = t => new Date(t).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
function tMsgHtml(c, m, inThread){
  const media = (m.media||[]).map(x=>x.kind==='img' ? '<img class="m" data-mid="'+x.id+'" alt="Picture" style="max-width:320px;border-radius:8px;display:block;margin-top:6px">' : '<a class="chip link" data-mid="'+x.id+'" data-fname="'+esc(x.name)+'" style="display:inline-block;margin-top:6px" data-notr>📎 '+esc(x.name)+'</a>').join('');
  return '<div class="msg" style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="sub" style="margin:0 0 2px"><b style="color:var(--text)" data-notr>'+esc(m.who||tMe())+'</b> · '+tTime(m.t)+(m.edited?' · edited':'')+(m.pin?' · 📌 pinned':'')+(m.saved?' · 🔖 saved':'')+'</div>'+
    (TEAM.edit===m.id ? '<textarea class="field" id="tedit" rows="3" style="width:100%;font:inherit">'+esc(m.text)+'</textarea><div class="add" style="margin-top:6px"><button class="btn" data-tm="saveedit" data-id="'+m.id+'">Save</button><button class="chip" data-tm="canceledit">Cancel</button></div>'
      : '<div data-notr style="white-space:pre-wrap;line-height:1.5">'+tFmt(m.text)+'</div>')+media+
    (m.react && m.react.length ? '<div style="margin-top:4px">'+m.react.map(e=>'<button class="chip" data-tm="react" data-id="'+m.id+'" data-e="'+e+'" style="border-color:var(--accent)">'+e+' 1</button>').join(' ')+'</div>' : '')+
    '<div class="tools" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:4px;font-size:12px;color:var(--dim)">'+(TEAM.react===m.id ? EMOJI.map(e=>'<button data-tm="react" data-id="'+m.id+'" data-e="'+e+'" style="font-size:16px">'+e+'</button>').join('') : '<button data-tm="reactmenu" data-id="'+m.id+'">React</button>')+
      (inThread ? '' : '<button data-tm="thread" data-id="'+m.id+'">'+((m.thread||[]).length ? 'Reply ('+m.thread.length+')' : 'Reply in thread')+'</button>')+
      (inThread ? '' : '<button data-tm="pin" data-id="'+m.id+'">'+(m.pin?'Unpin':'Pin')+'</button><button data-tm="save" data-id="'+m.id+'">'+(m.saved?'Unsave':'Save for later')+'</button><button data-tm="totask" data-id="'+m.id+'">Make a task</button><button data-tm="tonote" data-id="'+m.id+'">Make a note</button><button data-tm="edit" data-id="'+m.id+'">Edit</button>')+
      '<button data-tm="del" data-id="'+m.id+'"'+(inThread?' data-th="1"':'')+'>Delete</button></div>'+
    (!inThread && TEAM.thread===m.id ? '<div style="margin:8px 0 0 18px;border-left:3px solid var(--line);padding-left:12px">'+(m.thread||[]).map(r=>tMsgHtml(c, r, true).replace('data-tm="del"','data-tm="del" data-mid2="'+m.id+'"')).join('')+'<div class="form" style="margin:8px 0 0"><input class="field" id="trep" placeholder="Reply in thread"><button class="btn" data-tm="sendreply" data-id="'+m.id+'">Reply</button></div></div>' : '')+'</div>';
}
function teamView(){
  tEnsure(); const c = tch(), all = tcs();
  if (TEAM.q.trim()){
    const q = TEAM.q.trim().toLowerCase(), hits = all.flatMap(ch=>ch.msgs.filter(m=>!m.at && (m.text.toLowerCase().includes(q) || (m.thread||[]).some(r=>r.text.toLowerCase().includes(q)))).map(m=>({ch,m})));
    return '<div class="wrap"><button class="back" data-tm="clearq">‹ Back to topic chats</button><div class="h1">Search messages</div><div class="sub">'+hits.length+' result'+(hits.length===1?'':'s')+' for "'+esc(TEAM.q)+'"</div><div class="card">'+(hits.map(({ch,m})=>'<button class="row" data-tm="gomsg" data-ch="'+ch.id+'" data-id="'+m.id+'"><span data-notr>#'+esc(ch.name)+' · '+esc(m.text.slice(0,120))+'</span><small>'+ago(m.t)+'</small></button>').join('')||'No messages match.')+'</div></div>';
  }
  const dnd = (db.settings.dnd||0) > Date.now(), st = db.settings.status || {};
  const saved = all.flatMap(ch=>ch.msgs.filter(m=>m.saved).map(m=>({ch,m}))), sched = c ? c.msgs.filter(m=>m.at) : [], pins = c ? c.msgs.filter(m=>m.pin && !m.at) : [];
  let body = '';
  if (TEAM.saved) body = '<div class="card"><h3>Saved for later</h3>'+(saved.map(({ch,m})=>'<button class="row" data-tm="gomsg" data-ch="'+ch.id+'" data-id="'+m.id+'"><span data-notr>#'+esc(ch.name)+' · '+esc(m.text.slice(0,120))+'</span><small>'+ago(m.t)+'</small></button>').join('')||'Nothing saved yet. Use "Save for later" on a message.')+'</div>';
  else if (c){
    const shown = c.msgs.filter(m=>!m.at).sort((a,b)=>a.t-b.t); let last = '';
    body = (TEAM.pins ? '<div class="card"><h3>Pinned messages</h3>'+(pins.map(m=>'<div class="sub" data-notr style="margin:0 0 6px">'+tFmt(m.text)+'</div>').join('')||'No pinned messages.')+'</div>' : '')+
      (TEAM.sched ? '<div class="card"><h3>Scheduled messages</h3>'+(sched.map(m=>'<div class="set"><div data-notr>'+esc(m.text.slice(0,100))+'<small>Sends '+esc(fmtDue(m.at))+'</small></div><div class="add"><button class="chip" data-tm="sendnow" data-id="'+m.id+'">Send now</button><button class="chip" data-tm="del" data-id="'+m.id+'">Cancel</button></div></div>').join('')||'No scheduled messages. Pick a time next to the message box, then press Schedule.')+'</div>' : '')+
      '<div class="card" style="padding:6px 14px">'+(shown.map(m=>{ const d = tDay(m.t), sep = d!==last ? '<div class="sub" style="margin:10px 0 0;text-align:center">'+d+'</div>' : ''; last = d; return sep+tMsgHtml(c,m,false); }).join('')||'<div class="sub" style="padding:14px 0">No messages yet. Say something below.</div>')+'</div>'+
      '<div class="card"><textarea class="field" id="tmsg" rows="3" style="width:100%;font:inherit" placeholder="Message #'+esc(c.name)+'. Enter sends, Shift+Enter adds a line. Try /remind, /todo or /note"></textarea><div class="add" style="margin-top:8px;align-items:center"><button class="btn" data-tm="send">Send</button><input class="field" type="datetime-local" id="tat" aria-label="Send at" style="padding:5px 8px"><button class="chip" data-tm="schedule">Schedule</button><button class="chip" data-tm="attach">Attach</button></div></div>'+
      '<div class="card"><h3>Automations for this chat</h3>'+(c.rules.map((r,i)=>'<div class="set"><div data-notr>When a message contains "'+esc(r.word)+'", make a task<small>'+esc(r.task||'the message text')+'</small></div><button class="x" data-tm="delrule" data-i="'+i+'" aria-label="Remove">×</button></div>').join('')||'<div class="sub" style="margin:0 0 6px">No automations. Example: when a message contains "urgent", make a task.</div>')+'<div class="form" style="margin:6px 0 0"><input class="field" id="trw" placeholder="Word to watch for"><button class="chip" data-tm="addrule">Add automation</button></div></div>';
  }
  const on = x => (x ? 'on' : '');
  return '<div class="wrap"><div class="h1">Topic Chats</div><div class="sub">A separate chat for each topic. It stays on this device.</div><div class="chat2"><aside class="chlist">'+
    '<div class="form" style="margin:0"><input class="field" id="tq" placeholder="Search messages"><button class="chip" data-tm="search" aria-label="Search">Search</button></div>'+
    '<div class="chrows">'+all.filter(x=>!x.arch).map(x=>'<button class="chrow '+on(x.id===TEAM.ch&&!TEAM.saved)+'" data-tm="open" data-id="'+x.id+'"><span class="chh">#</span><span class="chn" data-notr>'+esc(x.name)+'</span><small>'+x.msgs.filter(m=>!m.at).length+'</small></button>').join('')+
    '<button class="chrow '+on(TEAM.saved)+'" data-tm="savedview"><span class="chh">🔖</span><span class="chn">Saved</span><small>'+saved.length+'</small></button><button class="chrow add" data-tm="newch"><span class="chh">＋</span><span class="chn">New topic chat</span></button></div>'+
    (TEAM.newch ? '<div class="form" style="margin:8px 0 0;flex-direction:column;align-items:stretch"><input class="field" id="chname" placeholder="Topic name"><input class="field" id="chtopic" placeholder="Topic (optional)"><button class="btn" data-tm="makech">Create</button></div>' : '')+
    '<div class="chme"><button class="chip" data-tm="statusmenu">'+(st.emoji ? esc(st.emoji)+' ' : '🙂 ')+(st.text ? esc(st.text) : 'Set a status')+'</button><button class="chip '+on(dnd)+'" data-tm="dnd" title="'+(dnd?'Do Not Disturb until '+tTime(db.settings.dnd)+' (turn off)':'Do Not Disturb for 1 hour')+'">'+(dnd?'🔕 Until '+tTime(db.settings.dnd):'🔔 Quiet for 1 hour')+'</button></div>'+
    (TEAM.status ? '<div class="add" style="margin-top:8px">'+STATUSES.map(([e,t])=>'<button class="chip" data-tm="setstatus" data-e="'+e+'" data-t="'+(e?t:'')+'">'+(e?e+' ':'')+t+'</button>').join('')+'</div>' : '')+
    '</aside><section class="chmain">'+
    (c && !TEAM.saved ? '<div style="display:flex;gap:8px;align-items:baseline;flex-wrap:wrap;margin-bottom:6px"><div class="h1" style="font-size:20px;margin:0"># <span contenteditable data-chname data-notr>'+esc(c.name)+'</span></div><div class="sub" style="margin:0;flex:1" contenteditable data-chtopic data-ph="Add a topic" data-notr>'+esc(c.topic)+'</div><button class="chip" data-tm="pins">Pins ('+pins.length+')</button><button class="chip" data-tm="sched">Scheduled ('+sched.length+')</button><button class="chip" data-tm="archch">Archive this chat</button></div>' : '')+
    body+'</section></div></div>';
}
function tAdd(c, text, opts){
  const m = Object.assign({id:uid(), t:Date.now(), text, who:'', react:[], thread:[], pin:false, saved:false, edited:false, at:'', media:[]}, opts||{});
  c.msgs.push(m); save();
  try { window.dispatchEvent(new CustomEvent('tsb:message', {detail:{channel:c.name, message:m}})); } catch(e){}
  c.rules.forEach(r => { if (!m.at && text.toLowerCase().includes(String(r.word).toLowerCase()) && !m.who){ addReminderTask({task:text.slice(0,80), due:'', repeat:''}, '#'+c.name, ''); info('Automation: task made from your message'); } });
  return m;
}
function tSend(at){
  const el = $('tmsg'), c = tch(); if (!el || !c) return; let text = el.value.trim(); const pend = TEAM.files || []; if (!text && !pend.length) return;
  const cmd = /^\/(remind|todo|note)\s+([\s\S]+)$/i.exec(text);
  if (cmd && !at){
    const k = cmd[1].toLowerCase(), body = cmd[2].trim(); tAdd(c, text);
    if (k==='remind'){ const r = parseReminder('remind me '+body); if (r){ const t = addReminderTask(r, '#'+c.name, ''); tAdd(c, '⏰ Reminder set: '+t.t+(t.due ? ' · '+fmtDue(t.due) : ' (no time found, added to your tasks)'), {who:'ThinkSync Buddy'}); } else tAdd(c, 'I could not read that. Try: /remind call Ramesh tomorrow at 5 pm', {who:'ThinkSync Buddy'}); }
    else if (k==='todo'){ addReminderTask({task:body, due:'', repeat:''}, '#'+c.name, ''); tAdd(c, '✅ Added to your tasks: '+body, {who:'ThinkSync Buddy'}); }
    else { db.quick.unshift(kNewSafe(body)); tAdd(c, '📝 Saved as a sticky note: '+body, {who:'ThinkSync Buddy'}); save(); }
  } else {
    const m = tAdd(c, text, {at: at||'', media:pend.slice()}); TEAM.files = [];
    if (c.name==='notes-to-self' && !at){ const r = parseReminder(text); if (r){ const t = addReminderTask(r, '#'+c.name, ''); tAdd(c, '⏰ Reminder set: '+t.t+(t.due ? ' · '+fmtDue(t.due)+(t.repeat?' · repeats '+t.repeat:'') : ' (no time found, added to your tasks)'), {who:'ThinkSync Buddy'}); } }
  }
  el.value = ''; if (at) info('Message scheduled for '+fmtDue(at)); render(); $('main').scrollTop = $('main').scrollHeight; const n = $('tmsg'); if (n) n.focus();
}
const kNewSafe = text => (typeof kNew==='function' ? kNew({b:text}) : {id:uid(), title:'', b:text, list:null, c:0, pin:false, arch:false, trash:0, labels:[], tid:'', remText:'', media:[], created:Date.now(), updated:Date.now()});
const tFile = document.createElement('input'); tFile.type = 'file'; tFile.multiple = true; tFile.hidden = true; document.body.appendChild(tFile);
tFile.addEventListener('change', async e => {
  const files = [...e.target.files]; e.target.value = ''; TEAM.files = TEAM.files || [];
  for (const f of files){ const id = uid(), img = f.type.startsWith('image/'); try { await mediaPut(id, img && typeof kImgBlob==='function' ? await kImgBlob(f) : f); TEAM.files.push({id, kind:img?'img':'file', name:f.name}); } catch(x){ info('That file could not be attached.'); } }
  info(TEAM.files.length+(TEAM.files.length===1?' file':' files')+' ready: press Send');
});
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[data-fname]'); if (!a) return; e.preventDefault(); mediaUrl(a.dataset.mid).then(u=>{ const l = document.createElement('a'); l.href = u; l.download = a.dataset.fname; l.click(); }); });
document.addEventListener('keydown', e => { if (e.target.id==='tmsg' && e.key==='Enter' && !e.shiftKey){ e.preventDefault(); tSend(''); } else if (e.target.id==='trep' && e.key==='Enter'){ e.preventDefault(); const b = document.querySelector('[data-tm=sendreply]'); if (b) b.click(); } else if (e.target.id==='tq' && e.key==='Enter'){ TEAM.q = e.target.value; render(); } });
document.addEventListener('input', e => { const t = e.target, D = t.dataset||{}, c = tch(); if (!c) return; if (D.chname!==undefined){ c.name = t.textContent.replace(/\n/g,' ').trim().toLowerCase().replace(/\s+/g,'-'); save(); } else if (D.chtopic!==undefined){ c.topic = t.textContent.replace(/\n/g,' '); save(); } });
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-tm]'); if (!b) return; const D = b.dataset, c = tch(), find = id => c && c.msgs.find(m=>m.id===id);
  switch (D.tm){
    case 'open': TEAM.ch = D.id; TEAM.saved = false; TEAM.thread = ''; render(); break;
    case 'newch': TEAM.newch = !TEAM.newch; render(); break;
    case 'makech': { const n = $('chname').value.trim(); if (!n) break; const x = tNew(n, $('chtopic').value.trim()); TEAM.ch = x.id; TEAM.newch = false; TEAM.saved = false; save(); render(); break; }
    case 'archch': if (tcs().filter(x=>!x.arch).length>1){ c.arch = true; save(); TEAM.ch = ''; render(); info('Chat archived', () => { c.arch = false; save(); TEAM.ch = c.id; render(); }); } else info('Keep at least one topic chat.'); break;
    case 'savedview': TEAM.saved = !TEAM.saved; render(); break;
    case 'search': TEAM.q = $('tq').value; render(); break;
    case 'clearq': TEAM.q = ''; render(); break;
    case 'gomsg': TEAM.ch = D.ch; TEAM.saved = false; TEAM.q = ''; render(); break;
    case 'pins': TEAM.pins = !TEAM.pins; render(); break;
    case 'sched': TEAM.sched = !TEAM.sched; render(); break;
    case 'send': tSend(''); break;
    case 'schedule': { const v = $('tat').value; if (!v){ info('Pick a date and time first.'); break; } tSend(new Date(v).toISOString()); break; }
    case 'attach': tFile.click(); break;
    case 'react': { const m = find(D.id); m.react = m.react.includes(D.e) ? m.react.filter(x=>x!==D.e) : m.react.concat(D.e); TEAM.react = ''; save(); render(); break; }
    case 'reactmenu': TEAM.react = D.id; render(); break;
    case 'thread': TEAM.thread = TEAM.thread===D.id ? '' : D.id; render(); break;
    case 'sendreply': { const m = find(D.id), v = $('trep').value.trim(); if (!v) break; m.thread.push({id:uid(), t:Date.now(), text:v, who:'', react:[]}); save(); try { window.dispatchEvent(new CustomEvent('tsb:message', {detail:{channel:c.name, message:m.thread.slice(-1)[0], thread:m.id}})); } catch(x){} render(); break; }
    case 'pin': { const m = find(D.id); m.pin = !m.pin; save(); render(); break; }
    case 'save': { const m = find(D.id); m.saved = !m.saved; save(); render(); break; }
    case 'edit': TEAM.edit = D.id; render(); break;
    case 'canceledit': TEAM.edit = ''; render(); break;
    case 'saveedit': { const m = find(D.id), v = $('tedit').value.trim(); if (v){ m.text = v; m.edited = true; } TEAM.edit = ''; save(); render(); break; }
    case 'del': { if (D.mid2){ const m = find(D.mid2); m.thread = m.thread.filter(r=>r.id!==D.id); save(); render(); break; } const m = find(D.id), at = c.msgs.indexOf(m); c.msgs.splice(at,1); save(); render(); info('Message deleted', () => { c.msgs.splice(at,0,m); save(); render(); }); break; }
    case 'totask': { const m = find(D.id); addReminderTask({task:m.text.slice(0,80), due:'', repeat:''}, '#'+c.name, ''); info('Task made from the message'); break; }
    case 'tonote': { const m = find(D.id); db.quick.unshift(kNewSafe(m.text)); save(); info('Sticky note made from the message'); break; }
    case 'sendnow': { const m = find(D.id); m.at = ''; m.t = Date.now(); save(); render(); break; }
    case 'addrule': { const w = $('trw').value.trim(); if (!w) break; c.rules.push({word:w, task:''}); save(); render(); break; }
    case 'delrule': c.rules.splice(+D.i,1); save(); render(); break;
    case 'statusmenu': TEAM.status = !TEAM.status; render(); break;
    case 'setstatus': db.settings.status = D.e ? {emoji:D.e, text:D.t} : {}; TEAM.status = false; save(); render(); break;
    case 'dnd': db.settings.dnd = (db.settings.dnd||0) > Date.now() ? 0 : Date.now()+36e5; save(); render(); break;
  }
});
// scheduled messages are delivered when their time comes
function tDeliver(){ let n = 0; tcs().forEach(c => c.msgs.forEach(m => { if (m.at && new Date(m.at) <= new Date()){ m.at = ''; m.t = Date.now(); n++; try { window.dispatchEvent(new CustomEvent('tsb:message', {detail:{channel:c.name, message:m}})); } catch(e){} } })); if (n){ save(); info(n+(n===1?' scheduled message was sent':' scheduled messages were sent')); if (s.view==='team') render(); } }
setInterval(tDeliver, 15000); setTimeout(tDeliver, 2000);
