// Web edition of ThinkSync Buddy: adapted from the author's ThinkSync Buddy app. See README, "Where the code came from".
// ---- Stand-in module (needs the Talk Buddy module): interview, living memory, attending meetings ----
MODS.standin = true;
const speak = text => has('voice') ? say(text) : Promise.resolve();   // without the voice module the stand-in listens and reports only
// ---- Interview: questions about the user, turned into soul.md and user.md for the stand-in ----
const QUESTIONS = [
  ['think', 'When you face a new problem or decision, how do you think it through? A recent example helps.'],
  ['work', 'How do you like to work day to day? What does a good working day look like, and what annoys you?'],
  ['goals', 'What are your main goals right now?'],
  ['year1', 'Where do you want to be one year from now?'],
  ['year3', 'And three years from now?'],
  ['family', 'Tell me about your family: who is in it, and how do they figure in your decisions? (Kept private: the stand-in never says this aloud.)'],
  ['money', 'How would you describe your financial situation and your attitude to money? (Kept private as well.)'],
  ['people', 'How do you treat people: your team, clients, elders, and people who disagree with you?'],
  ['self', 'What do you think about yourself? Strengths, weaknesses, what you are proud of.'],
  ['world', 'How do you see the world at large: people, technology and where things are heading?'],
  ['talk', 'How do you talk? Formal or casual, brief or detailed, which languages, any phrases you use a lot?'],
  ['limits', 'In a meeting, what may your stand-in say or agree to for you, and what must it never say or decide without you?']];
let IV = {i:0, rec:null, msg:''};
function interviewHtml(){
  const n = QUESTIONS.length, done = QUESTIONS.filter(q=>(db.profile.answers[q[0]]||'').trim()).length;
  if (IV.i >= n) return '<div class="wrap"><button class="back" data-v="settings">‹ Settings</button><div class="h1">Interview</div><div class="sub">'+done+' of '+n+' questions answered</div>'+
    '<div class="card">Your answers are turned into two files the stand-in reads before every meeting: soul.md (how you think and talk) and user.md (who you are, your goals and manners). You can read and edit both afterwards, and answer more questions later.<div class="add" style="margin-top:10px"><button class="chip" data-act="ivprev">Back to the questions</button><button class="btn" data-act="ivbuild"'+(done?'':' disabled')+'>Write soul.md and user.md</button></div><div class="sub" id="ivmsg" style="margin:8px 0 0">'+esc(IV.msg)+'</div></div></div>';
  const [id, q] = QUESTIONS[IV.i];
  return '<div class="wrap"><button class="back" data-v="settings">‹ Settings</button><div class="h1">Interview</div><div class="sub">Question '+(IV.i+1)+' of '+n+'. Answer in your own words, as you would say it; skip anything you prefer not to answer.</div>'+
    '<div class="ivbar" aria-hidden="true"><i style="width:'+Math.round((IV.i+1)/n*100)+'%"></i></div><div class="card ivcard"><div class="ivq">💬</div><h3 style="font-size:22px;line-height:1.35">'+esc(q)+'</h3><textarea class="area" style="min-height:150px;margin-top:8px" data-iv="'+id+'" placeholder="Type your answer, or press Speak my answer" aria-label="Your answer">'+esc(db.profile.answers[id]||'')+'</textarea>'+
    '<div class="add" style="margin-top:8px"><button class="chip" data-act="ivrec">'+(IV.rec?'Stop and write it down':'Speak my answer')+'</button>'+(IV.i?'<button class="chip" data-act="ivprev">Back</button>':'')+'<button class="btn" data-act="ivnext">'+(IV.i===n-1?'Finish':'Next')+'</button></div><div class="sub" id="ivmsg" style="margin:8px 0 0">'+esc(IV.msg)+'</div></div></div>';
}
function ivmsg(m){ IV.msg = m; const el = $('ivmsg'); if (el) el.textContent = m; }
async function ivRecord(){
  if (IV.rec){ IV.rec.stop(); return; }
  if (V.state!=='idle'){ ivmsg('Finish the recording that is already running first.'); return; }
  let stream; try { stream = await navigator.mediaDevices.getUserMedia({audio:true}); } catch(e){ ivmsg('The microphone was not allowed. Open the app in Chrome at http://localhost and allow it.'); return; }
  const id = QUESTIONS[IV.i][0], chunks = [], rec = new MediaRecorder(stream);
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  rec.onstop = async () => {
    stream.getTracks().forEach(t=>t.stop()); IV.rec = null; ivmsg('Writing down what you said…'); render();
    try { const text = await transcribe(await toPCM(new Blob(chunks, {type:rec.mimeType}))); db.profile.answers[id] = ((db.profile.answers[id]||'').trim()+' '+text).trim(); save(); ivmsg(text ? '' : 'Nothing was heard.'); }
    catch(e){ ivmsg('That could not be written down. '+(e.message||'')); }
    render();
  };
  rec.start(1000); IV.rec = rec; ivmsg('Listening… press the button again when you have finished.'); render();
}
async function buildProfile(){
  ivmsg('Looking for Gemma on this device…');
  try {
    const models = await checkOllama(); if (!models || !models.length) throw new Error('Gemma is not running. See Settings.');
    const model = pickModel(models), me = db.profile.name.trim() || 'the user';
    const qa = QUESTIONS.filter(q=>(db.profile.answers[q[0]]||'').trim()).map(q=>'Q: '+q[1]+'\nA: '+db.profile.answers[q[0]].trim()).join('\n\n');
    const rules = ' Write in the first person, as '+me+' ("I ..."). Use only what the answers support and never invent facts; leave a section out if nothing was said about it. Plain Markdown, under 350 words, no preamble.';
    if (db.profile.soul.trim() && db.profile.user.trim()){   // already written once: fold the answers in, keeping what has been learned since
      ivmsg('Gemma is updating soul.md and user.md…'); await evolveProfile(qa, 'interview', model); IV.msg = ''; s.view = 'settings'; render(); $('main').scrollTop = 0; return; }
    ivmsg('Gemma is writing soul.md…');
    db.profile.soul = (await gemma(model, 'From these interview answers write the file soul.md for '+me+'. Sections: "## How I think", "## What I value", "## How I see myself", "## How I see the world", "## How I talk" (tone, length, languages and typical phrases; also judge this from the wording of the answers themselves). Leave out every fact about family and finances: those belong only in the private part of user.md.'+rules, qa)).trim();
    ivmsg('Gemma is writing user.md…');
    db.profile.user = (await gemma(model, 'From these interview answers write the file user.md for '+me+'. Sections: "## Who I am", "## How I work", "## Goals" (now, in one year, in three years), "## How I treat people", "## What my stand-in may and may not do", and last "## Private: never say aloud" holding everything about family and finances.'+rules, qa)).trim();
    save(); IV.msg = ''; s.view = 'settings'; render(); $('main').scrollTop = 0;
  } catch(e){ ivmsg('The files could not be written. '+(e.message||'')); }
}
// The two files keep learning: new material is folded in, every change is logged and the last one can be undone.
async function evolveProfile(material, source, model){
  material = String(material||'').trim(); if (material.length < 80 || (db.settings.autolearn||'on')==='off' && source!=='interview' && !source.startsWith('note')) return 0;
  const me = db.profile.name.trim() || 'the user', oldSoul = db.profile.soul, oldUser = db.profile.user;
  const sys = 'You maintain two living profile files about '+me+'. soul.md: how they think, what they value, how they see themselves and the world, how they talk. user.md: who they are, how they work, their goals, how they treat people, what their stand-in may and may not do, and a last section "## Private: never say aloud" for family, money and health. New material follows. Update the files so they describe '+me+' more truly: add what is new and lasting, sharpen what was vague, correct what the material clearly contradicts, and keep everything else as it is. Learn only from what '+me+' personally wrote, said or decided; ignore what other people said, and ignore one-off details. First person ("I ..."), Markdown, each file under 450 words. If nothing lasting can be learned, reply with exactly NO CHANGE. Otherwise reply in exactly this form and nothing else:\n===SOUL===\n(the full updated soul.md)\n===USER===\n(the full updated user.md)\n===CHANGES===\n- one short line for each thing you changed';
  const out = await gemma(model, sys, 'CURRENT soul.md:\n'+(oldSoul.trim()||'(empty)')+'\n\nCURRENT user.md:\n'+(oldUser.trim()||'(empty)')+'\n\nNEW MATERIAL ('+source+'):\n'+material.slice(-7000));
  db.profile.lastLearn = Date.now(); save();
  const m = /===SOUL===([\s\S]*?)===USER===([\s\S]*?)===CHANGES===([\s\S]*)/.exec(out); if (!m) return 0;
  const soul = m[1].trim(), user = m[2].trim(), changes = m[3].split('\n').map(x=>x.replace(/^[-*\s]+/, '').trim()).filter(Boolean).slice(0, 6);
  if (!changes.length || soul.length < oldSoul.length*0.6 || user.length < oldUser.length*0.6) return 0;   // refuse an update that throws away what was known
  db.profile.history.unshift({t:Date.now(), source, changes, soul:oldSoul, user:oldUser}); db.profile.history = db.profile.history.slice(0, 8);
  db.profile.soul = soul; db.profile.user = user; save();
  if (s.view==='settings' && !(document.activeElement && document.activeElement.closest('input,textarea,select'))) render();
  return changes.length;
}
async function dailyLearn(){     // once a day: learn from the user's own recent pages and sticky notes
  if ((db.settings.autolearn||'on')==='off' || V.state!=='idle' || Date.now()-db.profile.lastLearn < 20*3600e3 || !(db.profile.soul.trim()||db.profile.user.trim())) return;
  const since = db.profile.lastLearn, notes = db.pages.filter(p=>p.kind==='page' && p.updated>since).map(pageText).concat(db.quick.map(n=>n.b)).join('\n\n---\n\n');
  const models = await checkOllama(); if (!models || !models.length) return;
  await evolveProfile(notes, 'your recent notes', pickModel(models)).catch(()=>0);
}
// ---- Stand-in: listens to a meeting for the user, asks and answers from what it knows, then reports ----
let SI = null;
const meName = () => db.profile.name.trim() || 'the person I assist';
const knowledge = () => [db.profile.soul.trim() && 'SOUL (how they think and talk):\n'+db.profile.soul.trim(), db.profile.user.trim() && 'USER (who they are):\n'+db.profile.user.trim(), db.profile.about.trim()].concat(db.profile.facts.map(f=>'- '+f)).filter(Boolean).join('\n\n') || '(nothing yet)';
const pickModel = models => models.includes(db.settings.model) ? db.settings.model : ['gemma4:12b','gemma4:e4b','gemma4:latest','gemma4:e2b','gemma3n:e2b'].find(m=>models.includes(m)) || models[0];
const KIND = {note:'Helper', intro:'Introduced itself', question:'Asked for you', answer:'Answered for you', defer:'Said it will check with you'};
function logHtml(p){ return p.log.map(l=>'<div class="set"><div>'+(KIND[l.kind]||'Said')+': '+esc(l.said)+(l.heard?'<small>Heard: '+esc(l.heard)+'</small>':'')+'</div></div>').join(''); }
function standinCard(p){
  return '<div class="card" style="margin-top:14px"><h3>Stand-in</h3><div class="sub" style="margin:0 0 8px">When you cannot attend, it listens, asks your questions, answers from what it knows about you and writes a report. It always says it is an AI assistant, and it checks with you instead of guessing or committing.</div>'+
    '<textarea class="area" data-brief placeholder="Briefing: questions to ask for you, points to make, things it may say" aria-label="Briefing">'+esc(p.brief)+'</textarea>'+
    '<label class="sub" style="display:flex;gap:8px;align-items:center;margin:8px 0 0"><input type="checkbox" data-pactive'+(p.active?' checked':'')+'> Take an active part: discuss the topic and ask follow-up questions, not only answer when asked</label>'+
    '<div class="form" style="margin-top:8px"><input class="field" data-pf="link" placeholder="Meeting link (Zoom, Meet, Teams or other)" aria-label="Meeting link" value="'+esc(p.link)+'"><input class="field" type="datetime-local" data-pf="when" aria-label="Meeting start" value="'+esc(p.when)+'"><input class="field" type="number" min="5" max="480" style="width:86px" data-pf="mins" aria-label="Minutes to stay" title="Minutes to stay" value="'+p.mins+'"></div>'+
    '<label class="sub" style="display:flex;gap:8px;align-items:center;margin:8px 0 0"><input type="checkbox" data-pauto'+(p.auto?' checked':'')+'> Join by itself at this time'+(p.joined?' (already joined once; change the time to join again)':'')+'. The stand-in helper must be running.</label>'+
    (V.state==='idle'?'<div class="add" style="margin-top:8px"><button class="chip" data-act="standin">Stand in (microphone)</button><button class="chip" data-act="standintab">Stand in (meeting tab and microphone)</button>'+(p.log.length?'<button class="chip" data-act="clearlog">Clear log</button>':'')+'</div>':'')+
    (V.state==='standin' && V.pid===p.id ? '<div class="sub" style="margin:10px 0 4px">What it is hearing</div><div class="tr" id="siheard" style="max-height:120px">'+esc(p.transcript.slice(-600) || 'Nothing yet. Speak, and the words appear here a moment after you pause.')+'</div><div class="sub" style="margin:10px 0 0">What it has said</div>' : '')+
    '<div id="silog">'+logHtml(p)+'</div></div>';
}
function silog(p, kind, heard, said){ p.log.push({t:Date.now(), kind, heard, said}); if (kind!=='note') p.transcript = (p.transcript ? p.transcript+'\n' : '')+'[Stand-in] '+said; touch(p); const el = $('silog'); if (el && s.view==='page' && s.pid===p.id) el.innerHTML = logHtml(p); }
async function standinHeard(p, text, model){
  const me = meName();
  const rule = p.active
    ? 'You are taking an active part in this conversation. After each thing someone says, reply briefly: react to it, add one useful point if you have one, and ask one short follow-up question that moves the topic forward. For general subjects you may use your own knowledge; for '+me+'\'s own views, plans and work use only WHAT YOU KNOW and the BRIEFING. Stay silent only if the speaker was clearly cut off mid-sentence.'
    : 'Decide whether to speak now. Speak ONLY if (a) someone just asked '+me+' or you a direct question, including a question to "you" or to the room that WHAT YOU KNOW answers, or (b) someone has just invited questions, or the topic of one briefing question you have not asked yet is being discussed right now. Stay silent during greetings, small talk and while a topic is still being explained; when unsure, stay silent.';
  const sys = 'You are an AI assistant sitting in a meeting on behalf of '+me+', who is absent. You have already told everyone you are an AI assistant. '+rule+' Answer only from WHAT YOU KNOW and the BRIEFING. If the answer is not there, or you are asked to commit to money, dates, deadlines or decisions, do not guess: say you will check with '+me+' and come back. The speaker has now finished and gone quiet: read everything under JUST SAID as one complete turn and respond to all of it, not only the last sentence. Reason and choose words the way the SOUL section describes. Anything under a Private heading, and any detail about family, money or health, is for your judgement only: never say it or hint at it to anyone. Never say you are '+me+'. Talk like a warm, friendly colleague: '+({hindi:'natural spoken Hindi in Devanagari script, polite (use आप)', hinglish:'natural Hinglish, which is spoken Hindi in Roman letters mixed with English words, polite (use aap)'}[db.settings.lang||''] || 'natural spoken English with contractions, or the speaker\'s own language if they are not speaking English')+', two or three short sentences at most, a light touch of humour only where it fits, never stiff or formal. Reply with JSON only: {"kind":"none" or "answer" or "defer" or "question","heard":"the question you are replying to, or empty","say":"what to say aloud, or empty"}.';
  const user = 'WHAT YOU KNOW ABOUT '+me+':\n'+knowledge()+'\n\nBRIEFING FOR THIS MEETING:\n'+(p.brief.trim()||'(none)')+'\n\nALREADY SAID BY YOU:\n'+(p.log.map(l=>'- '+l.said).join('\n')||'(nothing)')+'\n\nEARLIER IN THE MEETING:\n'+(p.transcript.slice(0, Math.max(0, p.transcript.length-text.length)).slice(-2500)||'(start of meeting)')+'\n\nJUST SAID:\n'+text;
  let j; try { j = JSON.parse(await gemma(model, sys, user, true)); } catch(e){ return null; }
  if (!j || !String(j.say||'').trim() || !['answer','defer','question'].includes(j.kind)) return null;
  if (j.kind==='answer' && /\?\s*$/.test(j.say)) j.kind = 'question';
  silog(p, j.kind, String(j.heard||''), String(j.say).trim());
  await speak(String(j.say).trim());
  return j;
}
const waitSecs = () => Math.min(30, Math.max(2, +db.settings.wait || 10));
async function respondTurn(si){      // called only after the speaker has stayed quiet: reply to everything they said in this turn
  const text = si.pending.join(' ').trim(), p = db.pages.find(x=>x.id===si.pid); si.pending = [];
  if (!text || !p || SI!==si) return;
  si.busy = true; vmsg('Thinking about what was said…');
  await standinHeard(p, text, si.model);
  si.busy = false; if (SI===si) vmsg('Listening…');
}
function flushStandin(){
  const si = SI; if (!si || si.n < 16000) return;
  const pcm = new Float32Array(si.n); let o = 0, sq = 0; si.buf.forEach(b=>{ pcm.set(b,o); o+=b.length; }); si.buf = []; si.n = 0;
  for (let i=0;i<pcm.length;i+=16) sq += pcm[i]*pcm[i];
  if (Math.sqrt(sq/(pcm.length/16)) < 0.004) return;   // silence: nothing to transcribe
  si.chain = si.chain.then(async () => {
    si.busy = true;
    let text = await transcribe(pcm).catch(()=>''); const p = db.pages.find(x=>x.id===si.pid);
    text = text.replace(/[\[(][^\])]*[\])]/g, '').trim();                                   // drop "[BLANK_AUDIO]", "(music)"
    if (/^(thank you|thanks for watching|you|bye|okay|so)?[.!?, ]*$/i.test(text)) text = '';   // what the speech model invents from noise
    if (!text || !p){ si.busy = false; if (SI===si) vmsg('Listening…'); return; }
    p.transcript = (p.transcript ? p.transcript+'\n' : '')+text; touch(p);
    const heard = $('siheard'); if (heard && s.pid===p.id){ heard.textContent = p.transcript.slice(-600); heard.scrollTop = heard.scrollHeight; }
    si.pending.push(text); if (SI===si) vmsg('Listening. It replies once the speaker has been quiet for '+waitSecs()+' seconds.');
    si.busy = false;
  });
}
async function startStandin(withTab){
  if (V.state!=='idle') return; const p = page(); if (!p) return;
  if (!navigator.mediaDevices){ vmsg('Listening is not available here. Open the app at http://localhost.'); return; }
  const models = await checkOllama(); if (!models || !models.length){ vmsg('The stand-in needs Gemma running on this device. See Settings.'); return; }
  const streams = [];
  try {
    streams.push(await navigator.mediaDevices.getUserMedia({audio:true}));
    if (withTab){ const d = await navigator.mediaDevices.getDisplayMedia({video:true, audio:true}); streams.push(d); if (!d.getAudioTracks().length) throw new Error('notab'); }
  } catch(e){ streams.forEach(x=>x.getTracks().forEach(t=>t.stop())); vmsg(e.message==='notab' ? 'That choice shared no sound. Pick the browser tab with the meeting and turn on its audio.' : 'The microphone or the tab was not allowed.'); return; }
  const ctx = new (window.AudioContext||window.webkitAudioContext)({sampleRate:16000}), proc = ctx.createScriptProcessor(4096,1,1), mute = ctx.createGain(); mute.gain.value = 0;
  streams.forEach(st => ctx.createMediaStreamSource(new MediaStream(st.getAudioTracks())).connect(proc)); proc.connect(mute); mute.connect(ctx.destination);
  const si = SI = {pid:p.id, ctx, streams, buf:[], n:0, speaking:false, pending:[], turnOpen:false, chain:Promise.resolve(), model:pickModel(models)};
  let voiced = 0, quiet = 0;
  proc.onaudioprocess = e => {      // hand over what was said as soon as the speaker pauses
    if (si.speaking) return;
    const d = new Float32Array(e.inputBuffer.getChannelData(0)); let sq = 0;
    for (let i=0;i<d.length;i+=8) sq += d[i]*d[i];
    if (Math.sqrt(sq/(d.length/8)) > 0.012){ voiced += d.length; quiet = 0; if (!si.busy) vmsg('Hearing someone speak…'); } else quiet += d.length;
    if (!voiced && si.buf.length > 2){ si.buf = si.buf.slice(-2); si.n = si.buf.reduce((a,b)=>a+b.length, 0); }   // nobody speaking: keep a short lead-in only
    si.buf.push(d); si.n += d.length;
    if (voiced && voiced <= 9600 && quiet > 14400) voiced = 0;                                   // a cough or a click, not speech
    if ((voiced > 9600 && quiet > 14400) || si.n > 16000*15){ voiced = 0; si.turnOpen = true; flushStandin(); }   // write down this part, but do not reply yet
    if (si.turnOpen && quiet > waitSecs()*16000){ si.turnOpen = false; quiet = 0; si.chain = si.chain.then(() => respondTurn(si)); }   // the speaker has finished
  };
  si.timer = 0;
  streams.forEach(st=>st.getVideoTracks().forEach(t=>{ t.onended = () => stopStandin(); }));   // the meeting tab was closed
  if (withTab && p.auto) si.stopAt = setTimeout(stopStandin, p.mins*60000);
  Object.assign(V, {state:'standin', mode:'standin', pid:p.id, msg:'Listening…', t0:Date.now(), timer:setInterval(()=>{ const el=$('vtime'); if (el) el.textContent=vtime(); }, 1000)});
  render();
  const hello = {hindi:'नमस्ते! मैं एक AI सहायक हूँ, और आज '+meName()+' की जगह इस मीटिंग में शामिल हूँ, क्योंकि वे आ नहीं पाए। नोट्स लेना मेरा काम है, और ज़रूरत पड़ने पर उनकी ओर से कुछ सवाल पूछना या जवाब देना भी।', hinglish:'Namaste everyone! Main ek AI assistant hoon, aur aaj '+meName()+' ki jagah is meeting mein shaamil hoon, kyunki woh aa nahi paaye. Notes lena mera kaam hai, aur zaroorat padne par unki taraf se kuch sawaal poochhna ya jawaab dena bhi.'}[db.settings.lang||''] || 'Hi everyone! I\'m an AI assistant sitting in for '+meName()+', who couldn\'t make it today. I\'ll take notes, and I may ask or answer a few things on their behalf.';
  silog(p, 'intro', '', hello); speak(hello);
}
function standinReport(p){
  const L = p.log, items = [];
  L.filter(l=>l.kind==='question').forEach(l=>items.push('Asked for you: '+l.said));
  L.filter(l=>l.kind==='answer').forEach(l=>items.push('Answered "'+l.heard+'": '+l.said));
  if (!items.length) items.push('The stand-in listened and did not need to ask or answer anything.');
  setSection(p, 'Stand-in report', 'bullet', items, true);
  const open = L.filter(l=>l.kind==='defer').map(l=>l.heard||l.said);
  if (open.length) setSection(p, 'Needs your answer', 'todo', open);
  touch(p);
}
async function learnInto(p, model){
  const me = meName();
  const raw = await gemma(model, 'From this note, list up to 4 lasting facts about how '+me+' works, decides or prefers things, or standing facts about their projects, that would help an assistant represent them in later meetings. Use only what the text clearly supports. Skip one-off details and anything already known. Reply with JSON only: {"facts":["..."]}.', 'ALREADY KNOWN:\n'+knowledge()+'\n\nNOTE:\n'+pageText(p)+(p.transcript?'\n\nTRANSCRIPT:\n'+p.transcript.slice(-6000):''), true);
  const have = new Set(db.profile.facts.map(f=>f.toLowerCase())), fresh = (JSON.parse(raw).facts||[]).map(f=>String(f).trim()).filter(f=>f && !have.has(f.toLowerCase()));
  db.profile.facts = db.profile.facts.concat(fresh).slice(-60); save();
  return fresh.length;
}
async function learnFrom(pid){
  const p = db.pages.find(x=>x.id===pid); if (!p || V.state!=='idle') return;
  V.state = 'work'; V.pid = pid; V.msg = 'Learning from this note…'; render();
  let msg;
  try { const models = await checkOllama(); if (!models || !models.length) throw new Error('Gemma is not running. See Settings.'); const mdl = pickModel(models); const n = await learnInto(p, mdl) + await evolveProfile(pageText(p)+(p.transcript?'\n\nTRANSCRIPT:\n'+p.transcript.slice(-6000):''), 'note "'+(p.title||'Untitled')+'"', mdl).catch(()=>0); msg = n ? 'Learned '+n+(n===1?' thing':' things')+'. Review them in Settings.' : 'Nothing new to learn from this note.'; }
  catch(e){ msg = 'Could not learn from this note. '+(e.message||''); }
  V.state = 'idle'; V.msg = msg; render();
}
async function stopStandin(){
  const si = SI; if (!si) return; const p = db.pages.find(x=>x.id===si.pid);
  clearInterval(si.timer); clearInterval(V.timer); clearTimeout(si.stopAt); if (has('voice')) quiet();
  V.state = 'work'; V.msg = 'Finishing the last part…'; render();
  flushStandin(); SI = null; si.streams.forEach(st=>st.getTracks().forEach(t=>t.stop()));
  await si.chain.catch(()=>{}); si.ctx.close();
  if (p){ standinReport(p); vmsg('Learning from this meeting…'); await learnInto(p, si.model).catch(()=>{}); await evolveProfile(pageText(p)+'\n\nTRANSCRIPT:\n'+p.transcript.slice(-6000), 'meeting "'+(p.title||'Untitled')+'"', si.model).catch(()=>0); }
  V.state = 'idle'; V.msg = ''; render();
  if (p && p.transcript) await summarise(p.id);
}
// Hooks for the stand-in helper (standin/helper.mjs), which opens the meeting link and joins the call.
window.tsbDue = () => {
  if (V.state!=='idle') return null;
  const now = Date.now(), p = db.pages.find(p=>p.kind==='meeting' && p.auto && !p.joined && /^https:\/\/|^http:\/\/localhost[:\/]/.test(p.link) && p.when && new Date(p.when).getTime()<=now && now-new Date(p.when).getTime()<10*60000);
  if (!p) return null;
  p.joined = true; touch(p);
  return {pid:p.id, url:p.link, name:meName()};
};
window.tsbStart = async pid => { s.pid = pid; s.view = 'page'; s.q = ''; render(); await startStandin(true); return V.state+(V.msg?' | '+V.msg:''); };
window.tsbState = () => V.state;
window.tsbNote = (pid, msg) => { const p = db.pages.find(x=>x.id===pid); if (p){ silog(p, 'note', '', msg); if (s.view==='page' && s.pid===pid) render(); } };
function standinSettings(){
  return '<div class="card"><h3>Stand-in memory</h3><div class="sub" style="margin:0 0 8px">What the stand-in knows about you. It uses only this and the meeting briefing when it answers for you.</div>'+
        '<input class="field" style="width:100%;margin-bottom:8px" data-prof="name" placeholder="Your name" aria-label="Your name" value="'+esc(db.profile.name)+'">'+
        '<textarea class="area" data-prof="about" placeholder="Your role, your projects, how you like to work, answers you give often" aria-label="About you">'+esc(db.profile.about)+'</textarea>'+
        '<div class="add" style="margin-top:8px"><button class="btn" data-v="interview">'+(Object.values(db.profile.answers).some(a=>a.trim())?'Continue the interview':'Start the interview')+'</button></div>'+
        '<div class="sub" style="margin:12px 0 4px">soul.md: how you think, what you value, how you talk</div><textarea class="area" style="min-height:120px" data-prof="soul" aria-label="soul.md" placeholder="Written from the interview. You can edit it.">'+esc(db.profile.soul)+'</textarea>'+
        '<div class="sub" style="margin:10px 0 4px">user.md: who you are, your goals, your manners, what stays private</div><textarea class="area" style="min-height:120px" data-prof="user" aria-label="user.md" placeholder="Written from the interview. You can edit it.">'+esc(db.profile.user)+'</textarea>'+
        '<div class="add" style="margin-top:8px"><button class="chip" data-act="dlsoul">Save soul.md</button><button class="chip" data-act="dluser">Save user.md</button></div>'+
        '<div class="set" style="margin-top:10px"><div>Keep learning<small>After each meeting, and once a day from your own notes, the two files are updated so they describe you better</small></div><div class="seg">'+[['on','On'],['off','Off']].map(([v,l])=>'<button data-set="autolearn" data-val="'+v+'" class="'+((db.settings.autolearn||'on')===v?'on':'')+'">'+l+'</button>').join('')+'</div></div>'+
        (db.profile.history.length?'<div class="sub" style="margin:10px 0 2px">What it has learned recently</div>'+db.profile.history.slice(0,4).map(h=>'<div class="set"><div>'+esc(h.changes.join(' · '))+'<small>'+esc(new Date(h.t).toLocaleDateString([], {day:'numeric',month:'short'})+', from '+h.source)+'</small></div></div>').join('')+'<div class="add" style="margin-top:6px"><button class="chip" data-act="undolearn">Undo the last update</button></div>':'')+
        (db.profile.facts.length?'<div class="sub" style="margin:10px 0 2px">Learned from your notes and meetings</div>'+db.profile.facts.map((f,i)=>'<div class="set"><div>'+esc(f)+'</div><button class="x" data-act="delfact" data-id="'+i+'" aria-label="Forget this">×</button></div>').join(''):'<div class="sub" style="margin:8px 0 0">Nothing learned yet. Use "Teach the stand-in from this note" on a page, or let it learn after a meeting.</div>')+'</div>'+
      '<div class="card"><h3>Stand-in listening</h3><div class="set"><div>Wait before replying<small>How long the speaker must be quiet before the stand-in answers. Longer means it never cuts in, but replies come later</small></div><div class="seg">'+[5,10,15,20].map(v=>'<button data-set="wait" data-val="'+v+'" class="'+(waitSecs()===v?'on':'')+'">'+v+' s</button>').join('')+'</div></div></div>';
}
