// Web edition of ThinkSync Buddy: adapted from the author's ThinkSync Buddy app. See README, "Where the code came from".
// ---- start ----
function startApp(){
  if (!db.settings.mods && Object.keys(MODS).length <= 1 && typeof LAZY==='undefined'){ db.settings.mods = Object.fromEntries(Object.keys(MODS).map(k=>[k,true])); save(); }
  applyTheme(); render(); checkReminders(); setInterval(checkReminders, 15000);
  if (!db.settings.toured && !needsWelcome()) setTimeout(() => tourShow(0), 700);
  if (MODS.talk){ checkOllama(); aqLoad(); }
  if (MODS.standin){ setTimeout(dailyLearn, 30000); setInterval(dailyLearn, 3600e3); }
  permLoad();
  if (typeof location!=='undefined' && /^https?:$/.test(location.protocol) && navigator.serviceWorker) navigator.serviceWorker.register('sw.js').catch(()=>{});
}
