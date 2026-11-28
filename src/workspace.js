// Web edition of ThinkSync Buddy: adapted from the author's ThinkSync Buddy app. See README, "Where the code came from".
// ---- Workspace module (full workspace): sub-pages, favourites, icons, links between pages, version history, slash menu, and databases with views. Everything stays on this device. ----
MODS.workspace = true;
const ICONS = ['📄','📌','⭐','💡','📚','✅','🎯','🧾','📞','🛒','🏠','💼'];
const BLOCK_MENU = [['p','Text'],['h','Heading'],['todo','To-do list'],['bullet','Bulleted list'],['num','Numbered list'],['toggle','Toggle'],['callout','Callout'],['quote','Quote'],['code','Code'],['divider','Divider']];
const wsPage = id => db.pages.find(p=>p.id===id);
let WS = {more:false, icon:false, hist:false, pick:false, db:'', vid:'', row:'', panel:'', month:null, drag:''};

// ---- page tools ----
function pageTools(p){
  return '<button class="chip" data-ws="sub">+ Sub-page</button><button class="chip" data-ws="fav">'+(p.fav?'★ Favourite':'☆ Favourite')+'</button><button class="chip" data-ws="icon">Icon</button><button class="chip" data-ws="link">Link to a page</button><button class="chip" data-ws="hist">History</button>'+BLOCK_MENU.slice(4).map(([k,l])=>'<button class="chip" data-add="'+k+'">+ '+l+'</button>').join('');
}
function pageCrumbs(p){
  const chain = []; let c = wsPage(p.parent), n = 0; while (c && n++<8){ chain.unshift(c); c = wsPage(c.parent); }
  return chain.length ? '<div class="sub" style="margin:0 0 4px">'+chain.map(x=>'<button class="link" data-p="'+x.id+'" data-notr>'+esc((x.icon?x.icon+' ':'')+(x.title||'Untitled'))+'</button>').join(' / ')+' /</div>' : '';
}
const wsLinks = p => [...new Set(p.blocks.flatMap(b=>(b.t+' '+(b.body||'')).match(/\[\[([^\]]+)\]\]/g)||[]))].map(x=>x.slice(2,-2).trim()).filter(Boolean);
function pageExtras(p){
  histMaybe(p);
  const kids = db.pages.filter(x=>x.parent===p.id && x.kind==='page'), out = wsLinks(p), inn = db.pages.filter(x=>x.id!==p.id && p.title && wsLinks(x).some(t=>t.toLowerCase()===p.title.trim().toLowerCase()));
  let h = '';
  if (WS.icon) h += '<div class="card" style="margin-top:14px"><h3>Page icon</h3><div class="add">'+ICONS.map(i=>'<button class="chip" data-ws="seticon" data-i="'+i+'" style="font-size:18px">'+i+'</button>').join('')+'<button class="chip" data-ws="seticon" data-i="">No icon</button></div></div>';
  if (WS.pick) h += '<div class="card" style="margin-top:14px"><h3>Link to a page</h3><div class="sub" style="margin:0 0 6px">Adds a line like [[Page name]] so the two pages are connected.</div><div class="add">'+(db.pages.filter(x=>x.id!==p.id && x.kind==='page').map(x=>'<button class="chip" data-ws="addlink" data-id="'+x.id+'"><span data-notr>'+esc(x.title||'Untitled')+'</span></button>').join('')||'<span class="sub">There are no other pages yet.</span>')+'</div></div>';
  if (kids.length) h += '<div class="card" style="margin-top:14px"><h3>Pages inside this page</h3>'+kids.map(x=>'<button class="row" data-p="'+x.id+'"><span data-notr>'+esc((x.icon?x.icon+' ':'')+(x.title||'Untitled'))+'</span><small>'+ago(x.updated)+'</small></button>').join('')+'</div>';
  if (out.length || inn.length) h += '<div class="card" style="margin-top:14px"><h3>Connected pages</h3>'+(out.length ? '<div class="sub" style="margin:0 0 4px">Links from this page</div><div class="add">'+out.map(t=>{ const x = db.pages.find(y=>(y.title||'').trim().toLowerCase()===t.toLowerCase()); return x ? '<button class="chip" data-p="'+x.id+'"><span data-notr>'+esc(x.title)+'</span></button>' : '<span class="chip" title="No page has this name yet"><span data-notr>'+esc(t)+'</span> (no page yet)</span>'; }).join('')+'</div>' : '')+(inn.length ? '<div class="sub" style="margin:8px 0 4px">Linked from</div><div class="add">'+inn.map(x=>'<button class="chip" data-p="'+x.id+'"><span data-notr>'+esc(x.title||'Untitled')+'</span></button>').join('')+'</div>' : '')+'</div>';
  if (WS.hist){ const l = HIST[p.id] || []; h += '<div class="card" style="margin-top:14px"><h3>Version history</h3><div class="sub" style="margin:0 0 6px">Earlier versions are kept on this device, at most one every 5 minutes, newest 15.</div>'+(l.length ? l.map((v,i)=>'<div class="set"><div><span data-notr>'+esc(new Date(v.t).toLocaleString())+'</span><small>'+JSON.parse(v.s).length+' blocks</small></div><button class="ghost" data-ws="restore" data-i="'+i+'">Restore</button></div>').join('') : '<span class="sub">No earlier versions yet.</span>')+'<div class="add" style="margin-top:8px"><button class="chip" data-ws="savever">Save a version now</button></div></div>'; }
  return h;
}
// ---- version history (kept apart from the notes so backups stay small) ----
let HIST = (() => { try { return JSON.parse(localStorage.getItem('talkbuddy.hist')||'{}'); } catch(e){ return {}; } })();
const histStore = () => { try { localStorage.setItem('talkbuddy.hist', JSON.stringify(HIST)); } catch(e){} };
function histMaybe(p, force){
  if (!p || p.kind!=='page') return;
  const l = HIST[p.id] = HIST[p.id] || [], last = l[0], snap = JSON.stringify(p.blocks);
  if (last && last.s===snap) return;
  if (!force && last && Date.now()-last.t < 300000) return;
  l.unshift({t:Date.now(), title:p.title, s:snap}); l.length = Math.min(l.length, 15); histStore();
}
// ---- slash menu: type / in an empty line ----
let SL = null;
function slashHide(){ document.querySelectorAll('.slashmenu').forEach(x=>x.remove()); SL = null; }
function slashCheck(t, b){
  const m = /^\/(\w*)$/.exec(b.t); slashHide(); if (!m || b.k!=='p') return;
  const q = m[1].toLowerCase(), items = BLOCK_MENU.filter(([k,l]) => !q || l.toLowerCase().includes(q) || k.startsWith(q)); if (!items.length) return;
  const r = t.getBoundingClientRect(), d = document.createElement('div'); d.className = 'slashmenu'; d.style.left = r.left+'px'; d.style.top = (r.bottom+4)+'px';
  d.innerHTML = items.map(([k,l],i)=>'<button data-slash="'+k+'" data-sb="'+b.id+'" class="'+(i?'':'on')+'">'+l+'</button>').join(''); document.body.appendChild(d); SL = {first:items[0][0], b:b.id};
}
function slashPick(k, bid){
  const p = page(), b = p && p.blocks.find(x=>x.id===bid); if (!b) return; slashHide();
  b.k = k; b.t = ''; let focus = b.id;
  if (k==='divider'){ const nb = {id:uid(),k:'p',t:'',done:false,rem:'',body:'',open:false}; p.blocks.splice(p.blocks.indexOf(b)+1, 0, nb); focus = nb.id; }
  touch(p); render(); focusBlock(focus, 0);
}
document.addEventListener('keydown', e => { if (!SL) return; if (e.key==='Enter'){ e.preventDefault(); e.stopImmediatePropagation(); slashPick(SL.first, SL.b); } else if (e.key==='Escape') slashHide(); }, true);
document.addEventListener('mousedown', e => { const b = e.target.closest && e.target.closest('[data-slash]'); if (b){ e.preventDefault(); slashPick(b.dataset.slash, b.dataset.sb); } else if (SL && !e.target.closest('.slashmenu')) slashHide(); });

// ---- databases ----
const PTYPES = [['text','Text'],['number','Number'],['select','Select'],['multi','Multi-select'],['date','Date'],['check','Checkbox'],['url','Link'],['relation','Relation'],['rollup','Rollup'],['formula','Formula']];
const wsDb = () => (db.dbs||[]).find(d=>d.id===WS.db);
const wsView = d => d.views.find(v=>v.id===WS.vid) || d.views[0];
const wsTitleProp = d => d.props[0];
const rowTitle = (d, r) => String(r.vals[wsTitleProp(d).id] || '').trim() || 'Untitled';
const mkProp = (name, type, extra) => Object.assign({id:uid(), name, type, opts:[], rel:'', roll:{rel:'',prop:'',fn:'count'}, expr:''}, extra||{});
const mkOpts = names => names.map((n,i)=>({id:uid(), name:n, c:[2,3,1,4,5,6][i%6]}));
function wsTemplates(){
  return [
    {name:'Customer orders', props:[mkProp('Buyer','title'), mkProp('Item','text'), mkProp('Colour','text'), mkProp('Quantity','number'), mkProp('Due date','date'), mkProp('Status','select',{opts:mkOpts(['New','In production','Ready','Delivered'])}), mkProp('Advance (₹)','number')], views:['table','board','calendar']},
    {name:'Tasks', props:[mkProp('Name','title'), mkProp('Status','select',{opts:mkOpts(['To do','Doing','Done'])}), mkProp('Due','date'), mkProp('Priority','select',{opts:mkOpts(['High','Medium','Low'])})], views:['table','board','calendar']},
    {name:'Reading list', props:[mkProp('Title','title'), mkProp('Author','text'), mkProp('Status','select',{opts:mkOpts(['Want to read','Reading','Finished'])}), mkProp('Pages','number'), mkProp('Link','url')], views:['table','gallery']},
    {name:'Contacts', props:[mkProp('Name','title'), mkProp('Phone','text'), mkProp('Stage','select',{opts:mkOpts(['New','Talking','Customer','Not now'])}), mkProp('Follow up','date'), mkProp('Notes','text')], views:['table','board']},
    {name:'Shop ledger', props:[mkProp('Customer','title'), mkProp('Owes (₹)','number'), mkProp('Paid (₹)','number'), mkProp('Date','date')], views:['table','list']},
    {name:'Blank tracker', props:[mkProp('Name','title'), mkProp('Notes','text')], views:['table']}];
}
function wsNewDb(i){
  const t = wsTemplates()[i], d = {id:uid(), title:t.name, props:t.props, rows:[], views:[]};
  if (t.name==='Shop ledger'){ const own = d.props[1], paid = d.props[2]; d.props.push(mkProp('Balance','formula',{expr:'{'+own.name+'} - {'+paid.name+'}'})); }
  t.views.forEach(v=>d.views.push({id:uid(), name:v[0].toUpperCase()+v.slice(1), type:v, filters:[], sort:{p:'',dir:'asc'}, group:'', dateP:''}));
  db.dbs = db.dbs || []; db.dbs.unshift(d); WS.db = d.id; WS.vid = d.views[0].id; WS.row = ''; WS.panel = ''; s.view = 'db'; save(); render();
}
function wsRowAdd(d, vals){ const r = {id:uid(), vals:Object.assign({}, vals||{}), pid:'', created:Date.now()}; d.rows.push(r); save(); return r; }
function wsCompute(d, r, p){
  if (p.type==='rollup'){ const rp = d.props.find(x=>x.id===p.roll.rel), od = rp && (db.dbs||[]).find(x=>x.id===rp.rel); if (!od) return ''; const rows = (r.vals[rp.id]||[]).map(i=>od.rows.find(x=>x.id===i)).filter(Boolean), tp = od.props.find(x=>x.id===p.roll.prop), nums = tp ? rows.map(x=>parseFloat(x.vals[tp.id])).filter(n=>!isNaN(n)) : [];
    return p.roll.fn==='count' ? rows.length : p.roll.fn==='sum' ? nums.reduce((a,b)=>a+b,0) : nums.length ? (p.roll.fn==='min' ? Math.min(...nums) : Math.max(...nums)) : ''; }
  if (p.type==='formula'){
    try { const expr = String(p.expr||'').replace(/\{([^}]+)\}/g, (m,n)=>{ const q = d.props.find(x=>x.name===n); if (!q) return '0'; const f = parseFloat(q.type==='rollup'||q.type==='formula' ? wsCompute(d,r,q) : r.vals[q.id]); return isNaN(f) ? '0' : String(f); });
      if (!expr.trim() || !/^[\d\s+\-*/().%]+$/.test(expr)) return 'Error'; const v = Function('"use strict";return ('+expr+')')(); return Number.isFinite(v) ? Math.round(v*1e6)/1e6 : 'Error'; } catch(e){ return 'Error'; } }
  return '';
}
function wsShow(d, r, p){
  const v = r.vals[p.id];
  if (p.type==='rollup' || p.type==='formula') return String(wsCompute(d, r, p));
  if (p.type==='relation'){ const od = (db.dbs||[]).find(x=>x.id===p.rel); return (v||[]).map(i=>{ const x = od && od.rows.find(y=>y.id===i); return x ? rowTitle(od,x) : ''; }).filter(Boolean).join(', '); }
  if (p.type==='multi') return (v||[]).join(', ');
  if (p.type==='check') return v ? 'Yes' : '';
  return v==null ? '' : String(v);
}
function wsRows(d, v){
  let rows = d.rows.slice();
  v.filters.forEach(f => { const p = d.props.find(x=>x.id===f.p); if (!p) return; rows = rows.filter(r => { const x = wsShow(d,r,p).toLowerCase(), q = String(f.v||'').toLowerCase(), dt = p.type==='date', n = dt ? x : parseFloat(x), m = dt ? q : parseFloat(f.v);
    return f.op==='contains' ? x.includes(q) : f.op==='is' ? x===q : f.op==='isnot' ? x!==q : f.op==='gt' ? (dt ? !!x && n>m : n>m) : f.op==='lt' ? (dt ? !!x && n<m : n<m) : f.op==='empty' ? !x : f.op==='notempty' ? !!x : true; }); });
  const sp = d.props.find(x=>x.id===v.sort.p);
  if (sp) rows.sort((a,b)=>{ const x = wsShow(d,a,sp), y = wsShow(d,b,sp), numeric = ['number','rollup','formula'].includes(sp.type), nx = parseFloat(x), ny = parseFloat(y), c = (numeric && !isNaN(nx) && !isNaN(ny)) ? nx-ny : x.localeCompare(y); return v.sort.dir==='desc' ? -c : c; });
  return rows;
}
const optColour = (p, name) => { const o = p.opts.find(x=>x.name===name); return o ? o.c : 0; };
function wsCell(d, r, p, compact){
  const ref = r.id+'|'+p.id, v = r.vals[p.id], inp = (type, val) => '<input class="field" '+(type?'type="'+type+'" ':'')+'data-wc="'+ref+'" value="'+esc(val==null?'':val)+'" aria-label="'+esc(p.name)+'" style="width:100%;min-width:80px">';
  if (p.type==='title') return '<div style="display:flex;gap:6px;align-items:center">'+inp('', v)+'<button class="chip" data-wd="openrow" data-id="'+r.id+'">Open</button></div>';
  if (p.type==='text') return inp('', v);
  if (p.type==='url') return inp('url', v)+(v ? '<a class="link" target="_blank" rel="noopener" href="'+esc(v)+'" data-notr>open</a>' : '');
  if (p.type==='number') return inp('number', v);
  if (p.type==='date') return inp('date', v);
  if (p.type==='check') return '<input type="checkbox" data-wc="'+ref+'"'+(v?' checked':'')+' aria-label="'+esc(p.name)+'">';
  if (p.type==='select') return '<select class="field" data-wc="'+ref+'" aria-label="'+esc(p.name)+'"><option value="">—</option>'+p.opts.map(o=>'<option'+(v===o.name?' selected':'')+'>'+esc(o.name)+'</option>').join('')+'</select>';
  if (p.type==='multi' || p.type==='relation'){
    const od = p.type==='relation' ? (db.dbs||[]).find(x=>x.id===p.rel) : null, cur = v||[], label = x => p.type==='relation' ? (()=>{ const y = od && od.rows.find(z=>z.id===x); return y ? rowTitle(od,y) : '?'; })() : x;
    const all = p.type==='relation' ? (od ? od.rows.map(x=>x.id) : []) : p.opts.map(o=>o.name), left = all.filter(x=>!cur.includes(x));
    return '<div>'+cur.map(x=>'<span class="lab" data-notr>'+esc(label(x))+' <button class="x" data-wd="rmchip" data-ref="'+ref+'" data-v="'+esc(x)+'" aria-label="Remove">×</button></span>').join('')+'</div><select class="field" data-wadd="'+ref+'" aria-label="Add"><option value="">+ add</option>'+left.map(x=>'<option value="'+esc(x)+'">'+esc(label(x))+'</option>').join('')+'</select>';
  }
  return '<span data-notr>'+esc(wsShow(d, r, p))+'</span>';
}
function wsTable(d, v, rows){
  return '<div style="overflow:auto"><table style="border-collapse:collapse;width:100%;font-size:14px"><tr>'+d.props.map(p=>'<th style="text-align:left;border:1px solid var(--line);padding:6px 8px;white-space:nowrap">'+esc(p.name)+'</th>').join('')+'<th></th></tr>'+
    rows.map(r=>'<tr>'+d.props.map(p=>'<td style="border:1px solid var(--line);padding:4px 6px;vertical-align:top">'+wsCell(d,r,p)+'</td>').join('')+'<td><button class="x" data-wd="delrow" data-id="'+r.id+'" aria-label="Delete row">×</button></td></tr>').join('')+'</table></div><button class="btn" data-wd="newrow" style="margin-top:10px">+ New row</button>';
}
function wsCard(d, r, extra){
  const props = d.props.slice(1).filter(p=>wsShow(d,r,p)).slice(0,3);
  return '<div class="kn" draggable="true" data-wdrag="'+r.id+'" style="background:var(--panel);margin-bottom:8px"><button class="link" data-wd="openrow" data-id="'+r.id+'" style="font-weight:600;text-align:left" data-notr>'+esc(rowTitle(d,r))+'</button>'+props.map(p=>'<div class="sub" style="margin:3px 0 0" data-notr>'+esc(p.name)+': '+esc(wsShow(d,r,p))+'</div>').join('')+(extra||'')+'</div>';
}
function wsBoard(d, v, rows){
  const gp = d.props.find(x=>x.id===v.group && x.type==='select') || d.props.find(x=>x.type==='select'); if (!gp) return '<div class="card">Add a Select property to group cards into columns.</div>';
  const cols = gp.opts.map(o=>o.name).concat(['']);
  return '<div style="display:flex;gap:12px;overflow:auto;align-items:flex-start">'+cols.map(c=>'<div data-wcol="'+esc(c)+'" data-gp="'+gp.id+'" style="min-width:220px;flex:1;background:var(--k0);border:1px solid var(--line);border-radius:12px;padding:10px"><div style="font-weight:600;margin-bottom:8px" data-notr>'+(c ? '<span class="lab" style="margin:0;background:var(--k'+optColour(gp,c)+')">'+esc(c)+'</span>' : 'No '+esc(gp.name))+'</div>'+rows.filter(r=>(r.vals[gp.id]||'')===c).map(r=>wsCard(d,r)).join('')+'<button class="chip" data-wd="newrow" data-gp="'+gp.id+'" data-v="'+esc(c)+'">+ New</button></div>').join('')+'</div>';
}
function wsCalendar(d, v, rows){
  const dp = d.props.find(x=>x.id===v.dateP && x.type==='date') || d.props.find(x=>x.type==='date'); if (!dp) return '<div class="card">Add a Date property to see rows on a calendar.</div>';
  const m = WS.month || new Date(); const y = m.getFullYear(), mo = m.getMonth(), first = new Date(y,mo,1), days = new Date(y,mo+1,0).getDate(), lead = (first.getDay()+6)%7, pad = n => String(n).padStart(2,'0');
  let cells = ''; for (let i=0;i<lead;i++) cells += '<div></div>';
  for (let day=1; day<=days; day++){ const key = y+'-'+pad(mo+1)+'-'+pad(day), here = rows.filter(r=>r.vals[dp.id]===key);
    cells += '<div style="border:1px solid var(--line);border-radius:8px;padding:4px;min-height:74px;font-size:12px"><div class="sub" style="margin:0 0 3px">'+day+' <button class="x" data-wd="newrow" data-gp="'+dp.id+'" data-v="'+key+'" aria-label="Add on this day">+</button></div>'+here.map(r=>'<button class="chip" data-wd="openrow" data-id="'+r.id+'" style="display:block;margin:0 0 3px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" data-notr>'+esc(rowTitle(d,r))+'</button>').join('')+'</div>'; }
  const undated = rows.filter(r=>!r.vals[dp.id]);
  return '<div class="add" style="align-items:center;margin-bottom:8px"><button class="chip" data-wd="month" data-d="-1">‹</button><b>'+m.toLocaleDateString([], {month:'long', year:'numeric'})+'</b><button class="chip" data-wd="month" data-d="1">›</button></div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-bottom:6px">'+['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(x=>'<div class="sub" style="margin:0;text-align:center">'+x+'</div>').join('')+cells+'</div>'+(undated.length ? '<div class="sub">No date: '+undated.map(r=>'<button class="link" data-wd="openrow" data-id="'+r.id+'" data-notr>'+esc(rowTitle(d,r))+'</button>').join(', ')+'</div>' : '');
}
function wsList(d, v, rows){ return '<div class="card">'+(rows.map(r=>'<button class="row" data-wd="openrow" data-id="'+r.id+'"><span data-notr>'+esc(rowTitle(d,r))+'</span><small data-notr>'+esc(d.props.slice(1).map(p=>wsShow(d,r,p)).filter(Boolean).slice(0,3).join(' · '))+'</small></button>').join('')||'No rows yet.')+'</div><button class="btn" data-wd="newrow">+ New row</button>'; }
function wsGallery(d, v, rows){ return '<div class="keep">'+rows.map(r=>wsCard(d,r)).join('')+'</div><button class="btn" data-wd="newrow">+ New row</button>'; }
function wsPanel(d, v){
  const sel = (id, opts, cur, attr) => '<select class="field" '+attr+'>'+opts.map(([val,l])=>'<option value="'+esc(val)+'"'+(cur===val?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select>';
  const pOpts = [['','—']].concat(d.props.map(p=>[p.id,p.name]));
  if (WS.panel==='filter') return '<div class="card"><h3>Filter and sort</h3>'+v.filters.map((f,i)=>'<div class="form" style="margin:0 0 6px">'+sel('',pOpts.slice(1),f.p,'data-wf="p" data-i="'+i+'"')+sel('',[['contains','contains'],['is','is'],['isnot','is not'],['gt','is greater than'],['lt','is less than'],['empty','is empty'],['notempty','is not empty']],f.op,'data-wf="op" data-i="'+i+'"')+'<input class="field" data-wf="v" data-i="'+i+'" value="'+esc(f.v||'')+'" placeholder="Value"><button class="x" data-wd="delfilter" data-i="'+i+'" aria-label="Remove filter">×</button></div>').join('')+
    '<button class="chip" data-wd="addfilter">+ Filter</button><div class="form" style="margin:10px 0 0;align-items:center"><span class="sub" style="margin:0">Sort by</span>'+sel('',pOpts,v.sort.p,'data-wf="sort"')+sel('',[['asc','Ascending'],['desc','Descending']],v.sort.dir,'data-wf="dir"')+'</div></div>';
  if (WS.panel==='view'){ const dates = [['','—']].concat(d.props.filter(p=>p.type==='date').map(p=>[p.id,p.name])), sels = [['','—']].concat(d.props.filter(p=>p.type==='select').map(p=>[p.id,p.name]));
    return '<div class="card"><h3>This view</h3><div class="form" style="margin:0 0 6px;align-items:center"><span class="sub" style="margin:0">Name</span><input class="field" data-wf="vname" value="'+esc(v.name)+'"></div>'+(v.type==='board' ? '<div class="form" style="margin:0 0 6px;align-items:center"><span class="sub" style="margin:0">Columns by</span>'+sel('',sels,v.group,'data-wf="group"')+'</div>' : '')+(v.type==='calendar' ? '<div class="form" style="margin:0 0 6px;align-items:center"><span class="sub" style="margin:0">Date property</span>'+sel('',dates,v.dateP,'data-wf="datep"')+'</div>' : '')+'<button class="chip warn" data-wd="delview">Delete this view</button></div>'; }
  if (WS.panel==='props') return '<div class="card"><h3>Properties</h3>'+d.props.map((p,i)=>'<div style="border-bottom:1px solid var(--line);padding:8px 0"><div class="form" style="margin:0;align-items:center"><input class="field" data-wp="name" data-id="'+p.id+'" value="'+esc(p.name)+'"><span class="sub" style="margin:0">'+(i===0?'Title':esc((PTYPES.find(t=>t[0]===p.type)||[,p.type])[1]))+'</span>'+(i? '<button class="x" data-wd="delprop" data-id="'+p.id+'" aria-label="Delete property">×</button>' : '')+'</div>'+
      (p.type==='select'||p.type==='multi' ? '<div class="form" style="margin:6px 0 0;align-items:center"><span class="sub" style="margin:0">Options (comma separated)</span><input class="field" data-wp="opts" data-id="'+p.id+'" value="'+esc(p.opts.map(o=>o.name).join(', '))+'"></div>' : '')+
      (p.type==='relation' ? '<div class="form" style="margin:6px 0 0;align-items:center"><span class="sub" style="margin:0">Links to</span>'+sel('',[['','—']].concat((db.dbs||[]).map(x=>[x.id,x.title||'Untitled'])),p.rel,'data-wp="rel" data-id="'+p.id+'"')+'</div>' : '')+
      (p.type==='rollup' ? (()=>{ const rps = d.props.filter(x=>x.type==='relation'), rp = rps.find(x=>x.id===p.roll.rel), od = rp && (db.dbs||[]).find(x=>x.id===rp.rel); return '<div class="form" style="margin:6px 0 0;align-items:center">'+sel('',[['','Relation…']].concat(rps.map(x=>[x.id,x.name])),p.roll.rel,'data-wp="rrel" data-id="'+p.id+'"')+sel('',[['count','Count'],['sum','Sum'],['min','Smallest'],['max','Largest']],p.roll.fn,'data-wp="rfn" data-id="'+p.id+'"')+(od ? sel('',[['','of…']].concat(od.props.filter(x=>x.type==='number').map(x=>[x.id,x.name])),p.roll.prop,'data-wp="rprop" data-id="'+p.id+'"') : '')+'</div>'; })() : '')+
      (p.type==='formula' ? '<div class="form" style="margin:6px 0 0;align-items:center"><span class="sub" style="margin:0">Formula</span><input class="field" data-wp="expr" data-id="'+p.id+'" value="'+esc(p.expr)+'" placeholder="{Price} * {Quantity}"></div><div class="sub" style="margin:2px 0 0">Use property names in braces with + - * / and brackets.</div>' : '')+'</div>').join('')+
    '<div class="form" style="margin:10px 0 0"><input class="field" id="wpname" placeholder="New property name">'+sel('',PTYPES,'text','id="wptype"')+'<button class="btn" data-wd="addprop">Add property</button></div></div>';
  return '';
}
function wsRowCard(d){
  const r = d.rows.find(x=>x.id===WS.row); if (!r) return '';
  return '<div class="card" style="border-color:var(--accent)"><h3>'+esc(rowTitle(d,r))+'</h3>'+d.props.map(p=>'<div class="set"><div>'+esc(p.name)+'</div><div style="min-width:200px">'+wsCell(d,r,p)+'</div></div>').join('')+'<div class="add" style="margin-top:10px"><button class="btn" data-wd="rowpage" data-id="'+r.id+'">'+(r.pid && wsPage(r.pid) ? 'Open its page' : 'Open as a page')+'</button><button class="chip" data-wd="closerow">Close</button><button class="chip warn" data-wd="delrow" data-id="'+r.id+'">Delete row</button></div></div>';
}
function workspaceView(){
  if (s.view==='dbs' || !wsDb()){
    return '<div class="wrap"><div class="h1">Trackers</div><div class="sub">Tracking details for orders, customers, expenses or stock. See them as a table, a board or a calendar.</div>'+
      '<div class="ptiles">'+((db.dbs||[]).map(x=>ptile('data-wd="open" data-id="'+x.id+'"','🗂️','<span data-notr>'+esc(x.title||'Untitled')+'</span>',x.rows.length+(x.rows.length===1?' row':' rows'))).join(''))+'</div>'+
      '<div class="sect"><h3>Start a new tracker</h3></div><div class="ptiles">'+wsTemplates().map((t,i)=>ptile('data-wd="new" data-i="'+i+'"',({'Customer orders':'📦','Tasks':'✅','Reading list':'📚','Contacts':'👥','Shop ledger':'🧾','Blank tracker':'➕'})[t.name]||'🗂️',esc(t.name),'','new')).join('')+'</div></div>';
  }
  const d = wsDb(), v = wsView(d), rows = wsRows(d, v);
  return '<div class="wrap" style="max-width:1100px"><button class="back" data-v="dbs">‹ Trackers</button><div class="h1" contenteditable data-dbtitle data-ph="Untitled tracker">'+esc(d.title)+'</div>'+
    '<div class="add" style="margin:0 0 10px;align-items:center">'+d.views.map(x=>'<button class="chip" data-wd="view" data-id="'+x.id+'" style="'+(x.id===v.id?'border-color:var(--accent);color:var(--text)':'')+'"><span data-notr>'+esc(x.name)+'</span></button>').join('')+'<span style="flex:1"></span><button class="chip" data-wd="more">⚙️ More options</button></div>'+(WS.more?'<div class="add" style="margin:0 0 10px;align-items:center"><select class="field" data-wd-addview style="padding:3px 8px"><option value="">+ View</option>'+['table','board','list','calendar','gallery'].map(t=>'<option value="'+t+'">'+t[0].toUpperCase()+t.slice(1)+'</option>').join('')+'</select><button class="chip" data-wd="panel" data-v="filter">Filter and sort'+(v.filters.length||v.sort.p?' ●':'')+'</button><button class="chip" data-wd="panel" data-v="view">View settings</button><button class="chip" data-wd="panel" data-v="props">Properties</button></div>':'')+
    '<div class="tiles" style="margin-top:0"><button class="tile go" data-wd="newrow"><span class="ti">➕</span><span>'+(d.title==='Customer orders'?'Add order':'Add new')+'</span></button></div>'+((d.title==='Customer orders' && typeof ordVoiceCard==='function' && has('orders'))?ordVoiceCard(d):'')+
    wsPanel(d, v)+wsRowCard(d)+
    ({table:wsTable, board:wsBoard, list:wsList, calendar:wsCalendar, gallery:wsGallery}[v.type] || wsTable)(d, v, rows)+
    '<div class="add" style="margin-top:14px"><button class="chip" data-wd="csv">Save as CSV file</button><button class="chip '+(s.confirmDel?'warn':'')+'" data-wd="deldb">'+(s.confirmDel?'Confirm delete tracker':'Delete tracker')+'</button></div></div>';
}
// ---- events ----
function wsSet(ref, val){ const [rid, pid] = ref.split('|'), d = wsDb(), r = d && d.rows.find(x=>x.id===rid); if (r){ r.vals[pid] = val; save(); } return r; }
document.addEventListener('input', e => {
  const t = e.target, D = t.dataset; if (!D) return;
  if (D.wc && (t.type!=='checkbox' && t.tagName!=='SELECT')) wsSet(D.wc, t.value);
  else if (D.dbtitle!==undefined){ const d = wsDb(); if (d){ d.title = t.textContent.replace(/\n/g,' '); save(); } }
  else if (D.wf==='v'){ const v = wsView(wsDb()); v.filters[+D.i].v = t.value; save(); }
  else if (D.wf==='vname'){ wsView(wsDb()).name = t.value; save(); }
  else if (D.wp==='name'){ wsDb().props.find(p=>p.id===D.id).name = t.value; save(); }
});
document.addEventListener('change', e => {
  const t = e.target, D = t.dataset; if (!D) return; const d = wsDb();
  if (D.wc){ wsSet(D.wc, t.type==='checkbox' ? t.checked : t.value); render(); }
  else if (D.wadd){ if (!t.value) return; const [rid, pid] = D.wadd.split('|'), r = d.rows.find(x=>x.id===rid); r.vals[pid] = (r.vals[pid]||[]).concat(t.value); save(); render(); }
  else if (t.hasAttribute && t.hasAttribute('data-wd-addview')){ if (!t.value) return; const v = {id:uid(), name:t.value[0].toUpperCase()+t.value.slice(1), type:t.value, filters:[], sort:{p:'',dir:'asc'}, group:'', dateP:''}; d.views.push(v); WS.vid = v.id; save(); render(); }
  else if (D.wf){ const v = wsView(d); if (D.wf==='p') v.filters[+D.i].p = t.value; else if (D.wf==='op') v.filters[+D.i].op = t.value; else if (D.wf==='sort') v.sort.p = t.value; else if (D.wf==='dir') v.sort.dir = t.value; else if (D.wf==='group') v.group = t.value; else if (D.wf==='datep') v.dateP = t.value; save(); render(); }
  else if (D.wp){ const p = d.props.find(x=>x.id===D.id); if (D.wp==='opts') p.opts = t.value.split(',').map(x=>x.trim()).filter(Boolean).map((n,i)=>p.opts.find(o=>o.name===n) || {id:uid(), name:n, c:[2,3,1,4,5,6][i%6]}); else if (D.wp==='rel') p.rel = t.value; else if (D.wp==='rrel') p.roll.rel = t.value; else if (D.wp==='rfn') p.roll.fn = t.value; else if (D.wp==='rprop') p.roll.prop = t.value; else if (D.wp==='expr') p.expr = t.value; save(); render(); }
});
document.addEventListener('dragstart', e => { const c = e.target.closest && e.target.closest('[data-wdrag]'); if (c){ WS.drag = c.dataset.wdrag; try { e.dataTransfer.setData('text/plain', WS.drag); } catch(x){} } });
document.addEventListener('dragover', e => { if (WS.drag && e.target.closest && e.target.closest('[data-wcol]')) e.preventDefault(); });
document.addEventListener('drop', e => { const col = e.target.closest && e.target.closest('[data-wcol]'); if (!col || !WS.drag) return; e.preventDefault(); const d = wsDb(), r = d.rows.find(x=>x.id===WS.drag); WS.drag = ''; if (r){ r.vals[col.dataset.gp] = col.dataset.wcol; save(); render(); } });
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-ws], button[data-wd]'); if (!b) return;
  const D = b.dataset;
  if (D.ws){
    const p = page();
    switch (D.ws){
      case 'sub': { const n = {id:uid(),parent:p.id,fav:false,icon:'',kind:'page',title:'',updated:Date.now(),transcript:'',brief:'',log:[],active:false,link:'',when:'',mins:60,auto:false,joined:false,blocks:[{id:uid(),k:'p',t:'',done:false,rem:'',body:'',open:false}]}; db.pages.push(n); s.pid = n.id; save(); render(); break; }
      case 'fav': p.fav = !p.fav; touch(p); render(); break;
      case 'icon': WS.icon = !WS.icon; render(); break;
      case 'seticon': p.icon = D.i; WS.icon = false; touch(p); render(); break;
      case 'link': WS.pick = !WS.pick; render(); break;
      case 'addlink': { const x = wsPage(D.id); p.blocks.push({id:uid(),k:'p',t:'[['+(x.title||'Untitled')+']]',done:false,rem:'',body:'',open:false}); WS.pick = false; touch(p); render(); break; }
      case 'hist': WS.hist = !WS.hist; render(); break;
      case 'savever': histMaybe(p, true); render(); break;
      case 'restore': { const v = (HIST[p.id]||[])[+D.i]; if (v){ histMaybe(p, true); p.blocks = JSON.parse(v.s); touch(p); render(); } break; }
    }
    return;
  }
  const d = wsDb();
  switch (D.wd){
    case 'new': wsNewDb(+D.i); break;
    case 'open': WS.db = D.id; WS.vid = ''; WS.row = ''; WS.panel = ''; s.view = 'db'; s.confirmDel = false; render(); break;
    case 'view': WS.vid = D.id; WS.panel = ''; render(); break;
    case 'panel': WS.panel = WS.panel===D.v ? '' : D.v; render(); break;
    case 'more': WS.more = !WS.more; if (!WS.more) WS.panel = ''; render(); break;
    case 'newrow': { const vals = {}; if (D.gp) vals[D.gp] = D.v; const r = wsRowAdd(d, vals); WS.row = r.id; render(); break; }
    case 'delrow': d.rows = d.rows.filter(r=>r.id!==D.id); if (WS.row===D.id) WS.row = ''; save(); render(); break;
    case 'openrow': WS.row = D.id; render(); $('main').scrollTop = 0; break;
    case 'closerow': WS.row = ''; render(); break;
    case 'rowpage': { const r = d.rows.find(x=>x.id===D.id); let pg = r.pid && wsPage(r.pid); if (!pg){ pg = {id:uid(),parent:'',fav:false,icon:'',kind:'page',title:rowTitle(d,r),updated:Date.now(),transcript:'',brief:'',log:[],active:false,link:'',when:'',mins:60,auto:false,joined:false,blocks:[{id:uid(),k:'p',t:'',done:false,rem:'',body:'',open:false}]}; db.pages.push(pg); r.pid = pg.id; save(); } s.pid = pg.id; s.view = 'page'; render(); break; }
    case 'rmchip': { const [rid, pid] = D.ref.split('|'), r = d.rows.find(x=>x.id===rid); r.vals[pid] = (r.vals[pid]||[]).filter(x=>x!==D.v); save(); render(); break; }
    case 'month': { const m = WS.month || new Date(); WS.month = new Date(m.getFullYear(), m.getMonth()+(+D.d), 1); render(); break; }
    case 'addfilter': { const v = wsView(d); v.filters.push({p:d.props[0].id, op:'contains', v:''}); save(); render(); break; }
    case 'delfilter': { const v = wsView(d); v.filters.splice(+D.i,1); save(); render(); break; }
    case 'delview': if (d.views.length>1){ d.views = d.views.filter(x=>x.id!==wsView(d).id); WS.vid = ''; WS.panel = ''; save(); render(); } break;
    case 'addprop': { const n = $('wpname').value.trim(), t = $('wptype').value; if (!n) break; d.props.push(mkProp(n, t)); save(); render(); break; }
    case 'delprop': d.props = d.props.filter(p=>p.id!==D.id); d.rows.forEach(r=>delete r.vals[D.id]); save(); render(); break;
    case 'csv': { const q = v => '"'+String(v).replace(/"/g,'""')+'"'; saveText((d.title||'Tracker').replace(/[\\/:*?"<>|#]+/g,' ')+'.csv', [d.props.map(p=>p.name)].concat(d.rows.map(r=>d.props.map(p=>wsShow(d,r,p)))).map(r=>r.map(q).join(',')).join('\n')+'\n'); break; }
    case 'deldb': if (!s.confirmDel){ s.confirmDel = true; render(); } else { db.dbs = db.dbs.filter(x=>x!==d); s.confirmDel = false; s.view = 'dbs'; save(); render(); } break;
  }
});
