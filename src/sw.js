// Offline copy, so the app still opens when the internet is weak or gone.
// The speech library (jsDelivr, version in the address) is kept after first use; the speech model is cached by that library itself.
const CACHE = 'tsb-offline-2';
// The two libraries that make the invoice PDF are fetched when the app is first installed, so the first PDF works with no internet.
const PDF_LIBS = ['https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js', 'https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(async c => { await c.add('./'); await Promise.all(PDF_LIBS.map(u => fetch(u, {mode:'no-cors'}).then(r => c.put(u, r)).catch(() => {}))); }).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('tsb-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url), lib = u.hostname === 'cdn.jsdelivr.net', own = u.origin === self.location.origin;
  if (r.method !== 'GET' || (!lib && !own)) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const kept = await c.match(r) || (r.mode === 'navigate' ? await c.match('./') : undefined);
    if (lib && kept) return kept;
    const net = fetch(r).then(res => { if (res.ok) e.waitUntil(c.put(r, res.clone())); return res; });
    if (!kept) return net;
    // Own page: prefer the newest, but do not wait more than 4 seconds for a weak network.
    return Promise.race([net.then(res => res.ok ? res : kept).catch(() => kept), new Promise(done => setTimeout(() => done(kept), 4000))]);
  }));
});
