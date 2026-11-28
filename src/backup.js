// Web edition of ThinkSync Buddy: adapted from the author's ThinkSync Buddy app. See README, "Where the code came from".
// ---- Backup module: one encrypted file with everything, written only to this device (a download, or a folder you choose). Nothing is uploaded. ----
// The file is encrypted with AES-256-GCM. The key comes from your passphrase (PBKDF2, 600,000 rounds). Without the passphrase the file cannot be opened by anyone.
MODS.backup = true;
const BKF = 'thinksync-backup/1', BKP = 'ThinkSyncBuddy-backup-', BKX = '.tsbbackup', BKITER = 600000;
const BK = {has:false, dir:null, perm:'', msg:'', busy:false, media:0, restoreInfo:'', setup:false};
const bkEnc = new TextEncoder();
const bkB64 = u8 => { let s = ''; for (let i=0;i<u8.length;i+=0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i+0x8000)); return btoa(s); };
const bkUn64 = t => Uint8Array.from(atob(t), c=>c.charCodeAt(0));
function bkOpen(){ return new Promise((ok,no)=>{ const r = indexedDB.open('tsb-backup',1); r.onupgradeneeded = () => r.result.createObjectStore('k',{keyPath:'id'}); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }
async function bkGet(id){ const d = await bkOpen(); return new Promise((ok,no)=>{ const q = d.transaction('k','readonly').objectStore('k').get(id); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); }
async function bkPut(rec){ const d = await bkOpen(); return new Promise((ok,no)=>{ const q = d.transaction('k','readwrite').objectStore('k').put(rec); q.onsuccess = () => ok(); q.onerror = () => no(q.error); }); }
async function bkDel(id){ const d = await bkOpen(); return new Promise(ok=>{ const q = d.transaction('k','readwrite').objectStore('k').delete(id); q.onsuccess = q.onerror = () => ok(); }); }
async function bkDerive(pass, salt, iter, extractable){
  const base = await crypto.subtle.importKey('raw', bkEnc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2', salt, iterations:iter, hash:'SHA-256'}, base, {name:'AES-GCM', length:256}, !!extractable, ['encrypt','decrypt']);
}
const bkGzip = async buf => new Response(new Blob([buf]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
const bkGunzip = async buf => new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
async function bkLoad(){
  try { const k = await bkGet('key'); BK.has = !!k; const d = await bkGet('dir'); BK.dir = d ? d.handle : null; BK.perm = BK.dir && BK.dir.queryPermission ? await BK.dir.queryPermission({mode:'readwrite'}) : ''; BK.media = (await mediaDo('readonly', st=>st.count()).catch(()=>0)) || 0; } catch(e){}
  if (s.view==='settings') render();
}
async function bkCollect(){
  const copy = JSON.parse(JSON.stringify(db)); copy.settings.elKey = ''; copy.settings.llmKey = '';   // keys stay on this device only
  const pack = async rows => { const out = []; for (const r of rows){ out.push(Object.assign({}, r, {blob:undefined, type:r.blob.type, b:bkB64(new Uint8Array(await r.blob.arrayBuffer()))})); } return out; };
  const media = await pack(await mediaDo('readonly', st=>st.getAll()).catch(()=>[]));
  const audio = typeof aqDo==='function' ? await pack(await aqDo('readonly', st=>st.getAll()).catch(()=>[])) : [];
  return {format:'thinksync-data/1', t:Date.now(), db:copy, hist:localStorage.getItem('talkbuddy.hist')||'', media, audio};
}
async function bkBuild(){
  const k = await bkGet('key'); if (!k) throw new Error('Set a passphrase first.');
  const data = JSON.stringify(await bkCollect()), gz = await bkGzip(bkEnc.encode(data)), iv = crypto.getRandomValues(new Uint8Array(12)), created = new Date().toISOString();
  const ct = await crypto.subtle.encrypt({name:'AES-GCM', iv, additionalData:bkEnc.encode(BKF+'|'+created)}, k.key, gz);
  return {text:JSON.stringify({format:BKF, app:'ThinkSync Buddy', created, kdf:{name:'PBKDF2-SHA256', iter:k.iter, salt:k.salt}, cipher:'AES-256-GCM', gzip:true, iv:bkB64(iv), data:bkB64(new Uint8Array(ct))}), created, key:k.key};
}
const bkName = () => { const d = new Date(), p = n => String(n).padStart(2,'0'); return BKP+d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'-'+p(d.getHours())+p(d.getMinutes())+BKX; };
async function bkVerify(text, key){
  const j = JSON.parse(text); await crypto.subtle.decrypt({name:'AES-GCM', iv:bkUn64(j.iv), additionalData:bkEnc.encode(j.format+'|'+j.created)}, key, bkUn64(j.data));
}
async function bkNow(auto){
  if (BK.busy) return; BK.busy = true; BK.msg = 'Making an encrypted backup…'; if (s.view==='settings') render();
  try {
    const b = await bkBuild(), name = bkName(), blob = new Blob([b.text], {type:'application/octet-stream'});
    let where = 'your downloads folder';
    if (BK.dir && (await BK.dir.queryPermission({mode:'readwrite'}))==='granted'){
      const fh = await BK.dir.getFileHandle(name, {create:true}), w = await fh.createWritable(); await w.write(blob); await w.close();
      await bkVerify(await (await fh.getFile()).text(), b.key);               // read it back and check it opens
      where = 'the folder "'+BK.dir.name+'"';
      const keep = db.settings.bkKeep || 7, files = []; for await (const [n] of BK.dir.entries()) if (n.startsWith(BKP) && n.endsWith(BKX)) files.push(n);
      files.sort().reverse().slice(keep).forEach(n => BK.dir.removeEntry(n).catch(()=>0));
    } else if (!auto){
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
    } else throw new Error('The backup folder needs your permission again. Open Settings → Protected backup.');
    db.settings.bkLast = Date.now(); db.settings.bkSize = blob.size; db.settings.bkWhere = where; save();
    BK.msg = 'Backup saved to '+where+' ('+(blob.size/1048576).toFixed(1)+' MB). Keep your passphrase safe: without it this file cannot be opened.'; if (auto) info('Backup saved to '+where);
  } catch(e){ BK.msg = 'The backup could not be made. '+(e.message||''); if (auto) info(BK.msg); }
  BK.busy = false; if (s.view==='settings') render();
}
async function bkSetup(p1, p2, ok){
  if (!ok) return 'Tick the box to confirm that you understand.';
  if (p1.length<10) return 'Use at least 10 characters. A few words in a row make a strong passphrase.';
  if (p1!==p2) return 'The two passphrases are different.';
  const salt = crypto.getRandomValues(new Uint8Array(16)), key = await bkDerive(p1, salt, BKITER, false);
  await bkPut({id:'key', key, salt:bkB64(salt), iter:BKITER}); BK.has = true; db.settings.bkOn = true; db.settings.bkEvery = db.settings.bkEvery || 'daily'; save(); return '';
}
async function bkChooseFolder(){
  if (!window.showDirectoryPicker){ BK.msg = 'This browser cannot save into a chosen folder. Use Chrome or Edge on a computer. Backups will download instead.'; render(); return; }
  try { const h = await showDirectoryPicker({mode:'readwrite', id:'tsb-backup'}); await bkPut({id:'dir', handle:h}); BK.dir = h; BK.perm = 'granted'; BK.msg = 'Backups will be saved in "'+h.name+'".'; } catch(e){ BK.msg = 'No folder was chosen.'; }
  render();
}
async function bkAllow(){ try { BK.perm = await BK.dir.requestPermission({mode:'readwrite'}); BK.msg = BK.perm==='granted' ? 'Permission given.' : 'Permission was not given.'; } catch(e){ BK.msg = 'Permission could not be requested.'; } render(); }
async function bkOpenFile(file, pass){
  const j = JSON.parse(await file.text()); if (j.format!==BKF) throw new Error('This is not a ThinkSync Buddy backup file.');
  const key = await bkDerive(pass, bkUn64(j.kdf.salt), j.kdf.iter, false); let gz;
  try { gz = await crypto.subtle.decrypt({name:'AES-GCM', iv:bkUn64(j.iv), additionalData:bkEnc.encode(j.format+'|'+j.created)}, key, bkUn64(j.data)); } catch(e){ throw new Error('Wrong passphrase, or the file is damaged.'); }
  return {d:JSON.parse(new TextDecoder().decode(await bkGunzip(gz))), created:j.created};
}
async function bkApply(d){
  try { localStorage.setItem('talkbuddy.v1.before-restore', localStorage.getItem(KEY)||''); } catch(e){}
  d.db.settings = Object.assign({}, d.db.settings, {elKey:db.settings.elKey||'', llmKey:db.settings.llmKey||''});   // keys belong to this device
  const unpack = rows => rows.map(r => Object.assign({}, r, {blob:new Blob([bkUn64(r.b)], {type:r.type}), b:undefined, type:undefined}));
  await mediaDo('readwrite', st=>st.clear()).catch(()=>0); MEDIA.urls = {};
  for (const r of unpack(d.media||[])) await mediaDo('readwrite', st=>st.put({id:r.id, blob:r.blob})).catch(()=>0);
  if (typeof aqDo==='function'){ await aqDo('readwrite', st=>st.clear()).catch(()=>0); for (const r of unpack(d.audio||[])) await aqDo('readwrite', st=>st.put({id:r.id, pid:r.pid, mode:r.mode, t:r.t, blob:r.blob})).catch(()=>0); }
  try { if (d.hist) localStorage.setItem('talkbuddy.hist', d.hist); localStorage.setItem(KEY, JSON.stringify(d.db)); } catch(e){ throw new Error('This device has no room to restore everything.'); }
  clearTimeout(saveTimer); location.reload();
}
function backupSettings(){
  const st = db.settings, last = st.bkLast, every = st.bkEvery || 'daily', keep = st.bkKeep || 7, seg = (key, opts, cur) => '<div class="seg">'+opts.map(([v,l])=>'<button data-bk="set" data-k="'+key+'" data-v="'+v+'" class="'+(String(cur)===String(v)?'on':'')+'">'+l+'</button>').join('')+'</div>';
  const items = db.pages.length+' pages, '+db.quick.length+' quick notes, '+db.tasks.length+' tasks'+((db.notebooks||[]).length?', '+db.notebooks.length+' notebooks':'')+((db.dbs||[]).length?', '+db.dbs.length+' databases':'')+((db.channels||[]).length?', '+db.channels.length+' channels':'')+(BK.media?', '+BK.media+' pictures, drawings or voice notes':'');
  let h = '<div class="card"><h3>Protected backup</h3><div class="sub" style="margin:0 0 8px">Everything you do in the app is saved into one encrypted file on this device: '+items+'. Nothing is uploaded anywhere. Only someone who knows your passphrase can open the file. <b>If you forget the passphrase, nobody can recover the backup, not even us.</b> API keys are left out and stay on this device.</div>';
  if (!BK.has || BK.setup){
    h += '<div class="set" style="display:block"><div class="sub" style="margin:0 0 6px">Choose a passphrase. At least 10 characters; a few words in a row work well. Write it down somewhere safe.</div><div class="form" style="margin:0 0 6px"><input class="field" id="bkp1" type="password" placeholder="Passphrase" autocomplete="new-password"><input class="field" id="bkp2" type="password" placeholder="Type it again" autocomplete="new-password"></div><label style="display:flex;gap:8px;align-items:center;font-size:13px;margin:0 0 8px"><input type="checkbox" id="bkok"> I understand that if I lose this passphrase, my backups cannot be opened.</label><button class="btn" data-bk="setup">Turn on protected backup</button>'+(BK.has?'<button class="chip" data-bk="cancelsetup" style="margin-left:8px">Cancel</button>':'')+'</div>';
  } else {
    h += '<div class="set"><div>Last backup<small>'+(last ? esc(new Date(last).toLocaleString())+' · '+((st.bkSize||0)/1048576).toFixed(1)+' MB · '+esc(st.bkWhere||'') : 'Not made yet')+'</small></div><button class="btn" data-bk="now"'+(BK.busy?' disabled':'')+'>Back up now</button></div>'+
      '<div class="set"><div>Backup folder<small>'+(BK.dir ? esc(BK.dir.name)+(BK.perm==='granted' ? ' · ready' : ' · needs your permission again') : 'None. Backups download as a file. Pick a folder, such as an external drive, to have them saved there automatically')+'</small></div><div class="add">'+(BK.dir && BK.perm!=='granted' ? '<button class="chip" data-bk="allow">Allow</button>' : '')+'<button class="chip" data-bk="folder">'+(BK.dir?'Change folder':'Choose folder')+'</button></div></div>'+
      '<div class="set"><div>Automatic backup<small>Runs while the app is open and a folder is set</small></div>'+seg('bkEvery',[['daily','Daily'],['weekly','Weekly'],['off','Off']],every)+'</div>'+
      '<div class="set"><div>Keep the newest<small>Older backup files in the folder are removed</small></div>'+seg('bkKeep',[[3,'3'],[7,'7'],[14,'14']],keep)+'</div>'+
      '<div class="add" style="margin:8px 0 0"><button class="chip" data-bk="share">Share the file…</button><button class="chip" data-bk="newpass">Change passphrase</button></div>';
  }
  h += '<div class="sub" style="margin:8px 0 0" id="bkmsg">'+esc(BK.msg)+'</div>'+
    '<h3 style="margin-top:16px">Restore from a backup</h3><div class="sub" style="margin:0 0 6px">Choose a backup file and type the passphrase it was made with. This replaces what is in the app now (a copy of the current data is kept so you can undo).</div><div class="form" style="margin:0 0 6px"><input type="file" id="bkfile" accept=".tsbbackup,application/octet-stream" class="field"><input class="field" id="bkrp" type="password" placeholder="Passphrase of that backup" autocomplete="off"><button class="btn" data-bk="restore">Restore</button></div>'+(BK.restoreInfo ? '<div class="sub" style="margin:0">'+esc(BK.restoreInfo)+'</div>' : '')+
    (localStorage.getItem('talkbuddy.v1.before-restore') ? '<div class="add" style="margin-top:8px"><button class="chip" data-bk="undorestore">Undo the last restore</button></div>' : '')+'</div>';
  return h;
}
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('button[data-bk]'); if (!b) return; const D = b.dataset;
  switch (D.bk){
    case 'setup': { const m = await bkSetup($('bkp1').value, $('bkp2').value, $('bkok').checked); BK.setup = !!m; BK.msg = m || 'Protected backup is on. Press Back up now to make the first one.'; render(); break; }
    case 'cancelsetup': BK.setup = false; render(); break;
    case 'newpass': BK.setup = true; BK.msg = 'A new passphrase only applies to backups made from now on. Older backup files still need the old passphrase.'; render(); break;
    case 'now': bkNow(false); break;
    case 'folder': bkChooseFolder(); break;
    case 'allow': bkAllow(); break;
    case 'set': db.settings[D.k] = D.k==='bkKeep' ? +D.v : D.v; save(); render(); break;
    case 'share': try { const bld = await bkBuild(), f = new File([bld.text], bkName(), {type:'application/octet-stream'}); if (navigator.canShare && navigator.canShare({files:[f]})) await navigator.share({files:[f], title:'ThinkSync Buddy backup'}); else { BK.msg = 'Sharing files is not available here. Use Back up now instead.'; render(); } } catch(err){ BK.msg = 'The file was not shared.'; render(); } break;
    case 'restore': { const f = $('bkfile').files[0], p = $('bkrp').value; if (!f || !p){ BK.restoreInfo = 'Choose a file and type its passphrase.'; render(); break; }
      try { BK.restoreInfo = 'Opening the backup…'; render(); const r = await bkOpenFile(f, p); if (!confirm('This backup was made on '+new Date(r.created).toLocaleString()+' and has '+r.d.db.pages.length+' pages, '+r.d.db.quick.length+' quick notes and '+r.d.db.tasks.length+' tasks. Replace everything in the app with it?')){ BK.restoreInfo = 'Restore cancelled. Nothing was changed.'; render(); break; } await bkApply(r.d); } catch(err){ BK.restoreInfo = err.message || 'The backup could not be opened.'; render(); } break; }
    case 'undorestore': { const old = localStorage.getItem('talkbuddy.v1.before-restore'); if (old){ localStorage.setItem(KEY, old); localStorage.removeItem('talkbuddy.v1.before-restore'); clearTimeout(saveTimer); location.reload(); } break; }
  }
});
// automatic backups: checked when the app opens and every half hour while it is open
function bkTick(){
  const st = db.settings, every = st.bkEvery || 'daily'; if (!BK.has || !st.bkOn || every==='off') return;
  const gap = every==='weekly' ? 7*864e5 : 864e5; if (Date.now() - (st.bkLast||0) < gap) return;
  if (BK.dir && BK.perm==='granted') bkNow(true);
  else if (Date.now() - (st.bkNag||0) > 864e5){ st.bkNag = Date.now(); save(); info('Your backup is due. Open Settings → Protected backup and press Back up now.'); }
}
bkLoad().then(() => { setTimeout(bkTick, 8000); setInterval(bkTick, 18e5); });
