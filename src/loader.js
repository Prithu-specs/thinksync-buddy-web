// Web edition of ThinkSync Buddy: adapted from the author's ThinkSync Buddy app. See README, "Where the code came from".
// ---- Module loader (only in the Lite edition): features are separate files that are installed when the user asks, kept on this device, and can be removed again ----
const LAZY = /*TSB:LAZY*/{};
function modOpen(){ return new Promise((ok,no)=>{ const r = indexedDB.open('tsb-modules',1); r.onupgradeneeded = () => r.result.createObjectStore('m',{keyPath:'id'}); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }
async function modTx(mode, fn){ const d = await modOpen(); return new Promise((ok,no)=>{ const q = fn(d.transaction('m', mode).objectStore('m')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); }
function modInject(n, text){ const sc = document.createElement('script'); sc.textContent = text+'\n//# sourceURL=tsb-module-'+n+'.js'; document.head.appendChild(sc); sc.remove(); }
async function bootModules(){
  let rows = []; try { rows = await modTx('readonly', st=>st.getAll()); } catch(e){}
  for (const n of ORDER.filter(x=>rows.some(r=>r.id===x))){ try { modInject(n, rows.find(r=>r.id===n).text); } catch(e){ console.error('Module '+n+' could not start', e); } }
}
function modAfter(n){
  if (n==='talk'){ checkOllama(); aqLoad(); }
  if (n==='standin'){ setTimeout(dailyLearn, 30000); setInterval(dailyLearn, 3600e3); }
}
async function modInstall(n){
  if (!LAZY[n]) throw new Error('This part is not available.');
  const need = CATALOG[n].needs; if (need && !installed(need)) await modInstall(need);
  if (!installed(n)){
    const r = await fetch(LAZY[n].file).catch(()=>null); if (!r || !r.ok) throw new Error('The '+CATALOG[n].title+' file could not be loaded. Open the app from its own address, not from a copied page.');
    const text = await r.text(); await modTx('readwrite', st=>st.put({id:n, text, t:Date.now()})); modInject(n, text); modAfter(n);
  }
  db.settings.mods = Object.assign({}, db.settings.mods, {[n]:true}); save();
}
async function modRemove(n){
  ORDER.filter(x=>CATALOG[x].needs===n && installed(x)).forEach(x=>{ db.settings.mods[x] = false; modTx('readwrite', st=>st.delete(x)).catch(()=>0); });
  await modTx('readwrite', st=>st.delete(n)).catch(()=>0); db.settings.mods = Object.assign({}, db.settings.mods, {[n]:false}); clearTimeout(saveTimer); localStorage.setItem(KEY, JSON.stringify(db)); location.reload();
}
