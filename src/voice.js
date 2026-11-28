// Web edition of ThinkSync Buddy: adapted from the author's ThinkSync Buddy app. See README, "Where the code came from".
// ---- Voice module: speaking with the system voice, Voicebox (local, free) or ElevenLabs ----
MODS.voice = true;
let elAudio = null;
async function elSpeak(text){     // ElevenLabs: only the words to be spoken are sent; uses the user's own key and credits
  const r = await fetch('https://api.elevenlabs.io/v1/text-to-speech/'+encodeURIComponent(db.settings.elVoice)+'?output_format=mp3_44100_128', {method:'POST', headers:{'xi-api-key':db.settings.elKey, 'Content-Type':'application/json'}, body:JSON.stringify({text})});
  if (!r.ok) throw new Error('error '+r.status);
  const url = URL.createObjectURL(await r.blob());
  try { await new Promise((res, rej) => { elAudio = new Audio(url); elAudio.onended = elAudio.onpause = res; elAudio.onerror = () => rej(new Error('could not play')); elAudio.play().catch(rej); }); }
  finally { URL.revokeObjectURL(url); elAudio = null; }
}
const VOICEBOX = 'http://127.0.0.1:17493';
async function vbSpeak(text){      // Voicebox: free voice cloning that runs on this computer; nothing leaves the device
  const r = await fetch(VOICEBOX+'/generate/stream', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(Object.assign({profile_id:db.settings.vbProfile, text}, db.settings.vbEngine ? {engine:db.settings.vbEngine} : {}))});
  if (!r.ok) throw new Error((await r.json().catch(()=>({}))).detail || 'error '+r.status);
  const url = URL.createObjectURL(await r.blob());
  try { await new Promise((res, rej) => { elAudio = new Audio(url); elAudio.onended = elAudio.onpause = res; elAudio.onerror = () => rej(new Error('could not play')); elAudio.play().catch(rej); }); }
  finally { URL.revokeObjectURL(url); elAudio = null; }
}
async function loadVbVoices(){
  const m = $('elmsg');
  try { const r = await fetch(VOICEBOX+'/profiles'); if (!r.ok) throw 0; V.vbVoices = (await r.json()).map(v=>({id:v.id, cloned:v.voice_type==='cloned', name:v.name+(v.voice_type==='cloned'?' (cloned)':'')})); render(); }
  catch(e){ V.vbVoices = null; if (m) m.textContent = 'Voicebox is not reachable. Start it with "Start ThinkSync Buddy" so it accepts requests from this app.'; }
}
function say(text){
  const si = typeof SI==='undefined' ? null : SI, done = () => { if (si){ si.speaking = false; si.buf = []; si.n = 0; } };
  if (si) si.speaking = true;
  const local = () => new Promise(res => {
    if (!('speechSynthesis' in window)) return res();
    const u = new SpeechSynthesisUtterance(text), v = speechSynthesis.getVoices().find(v=>v.name===db.settings.voice);
    const hi = /[\u0900-\u097F]/.test(text) || db.settings.lang==='hinglish', hv = hi && !(v && /^hi/i.test(v.lang)) && speechSynthesis.getVoices().find(x=>/^hi/i.test(x.lang));
    if (hv){ u.voice = hv; u.lang = hv.lang; } else if (v) u.voice = v; u.onend = u.onerror = res; speechSynthesis.speak(u);
  });
  const p = db.settings.vbProfile ? vbSpeak(text).catch(e => { vmsg('The Voicebox voice failed ('+(e.message||'not reachable')+'). Using the built-in voice.'); return local(); })
    : db.settings.elKey && db.settings.elVoice ? elSpeak(text).catch(e => { vmsg('The ElevenLabs voice failed ('+e.message+'). Using the built-in voice.'); return local(); }) : local();
  return p.then(done, done);
}
if ('speechSynthesis' in window){ speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => { if (s.view==='settings' && !(document.activeElement && document.activeElement.closest('input,textarea,select'))) render(); }; }
function quiet(){ if ('speechSynthesis' in window) speechSynthesis.cancel(); if (elAudio) elAudio.pause(); }
async function loadElVoices(){
  const m = $('elmsg');
  try { const r = await fetch('https://api.elevenlabs.io/v1/voices', {headers:{'xi-api-key':db.settings.elKey||''}}); if (!r.ok) throw new Error('error '+r.status);
    V.elVoices = (await r.json()).voices.map(v=>({id:v.voice_id, name:v.name})); if (!db.settings.elVoice && V.elVoices[0]){ db.settings.elVoice = V.elVoices[0].id; save(); } render(); }
  catch(e){ if (m) m.textContent = 'ElevenLabs did not accept that key ('+e.message+').'; }
}
function voiceSettings(){
  return '<div class="card"><h3>Stand-in voice</h3>'+
        '<div class="set"><div>Voicebox voice<small>Free, sounds human, and runs on this computer. Can be a clone of your own voice made in the Voicebox app</small></div>'+(V.vbVoices?'<select class="field" data-setin="vbProfile" aria-label="Voicebox voice"><option value="">Off</option>'+V.vbVoices.map(v=>'<option'+(db.settings.vbProfile===v.id?' selected':'')+' value="'+esc(v.id)+'">'+esc(v.name)+'</option>').join('')+'</select>':'<button class="ghost" data-act="vbvoices">'+(db.settings.vbProfile?'Change voice':'Load voices')+'</button>')+'</div>'+
        '<div class="set"><div>Built-in voice<small>Free and on this device. Sounds robotic unless a better voice is installed in your system settings. Hindi and Hinglish are read by the system\'s Hindi voice when one is installed</small></div><select class="field" data-setin="voice" aria-label="Built-in voice"><option value="">Default</option>'+('speechSynthesis' in window ? speechSynthesis.getVoices().filter(v=>/^(en|hi)/i.test(v.lang)).map(v=>'<option'+(db.settings.voice===v.name?' selected':'')+' value="'+esc(v.name)+'">'+esc(v.name+' ('+v.lang+')')+'</option>').join('') : '')+'</select></div>'+
        '<div class="set"><div>ElevenLabs voice<small>Sounds human. Uses your ElevenLabs credits for every sentence it speaks, and sends those words to ElevenLabs</small></div><input class="field" type="password" data-setin="elKey" placeholder="Paste your API key" aria-label="ElevenLabs API key" autocomplete="off" value="'+esc(db.settings.elKey||'')+'"></div>'+
        '<div class="set"><div>Voice<small>'+(V.elVoices?'Choose one of your voices':'Paste the key, then load your voices')+'</small></div>'+(V.elVoices?'<select class="field" data-setin="elVoice" aria-label="ElevenLabs voice">'+V.elVoices.map(v=>'<option'+(db.settings.elVoice===v.id?' selected':'')+' value="'+esc(v.id)+'">'+esc(v.name)+'</option>').join('')+'</select>':'<button class="ghost" data-act="elvoices">Load my voices</button>')+'</div>'+
        '<div class="add" style="margin-top:8px"><button class="chip" data-act="voicetest">Play a sample</button></div><div class="sub" id="elmsg" style="margin:6px 0 0">'+(db.settings.vbProfile?'Using Voicebox on this computer.':db.settings.elKey&&db.settings.elVoice?'Using ElevenLabs. The key is kept only in this browser and is left out of backups.':'Using the built-in voice.')+'</div></div>';
}
