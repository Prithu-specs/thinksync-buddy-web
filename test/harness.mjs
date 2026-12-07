// Test harness: loads the app's real source (core.js + chosen modules) into a sandbox with a stand-in browser, no dependencies.
//   const app = load(['notes','talk']);  app.run('cmdParse("open tasks")')  -> value
// The sandbox shares one global scope, so top-level const/let of the app are reachable from run().
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MODULES = ['notes', 'talk', 'standin', 'voice', 'notebook', 'workspace', 'team', 'backup', 'orders', 'gst', 'books', 'coach'];
const read = f => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');

// A forgiving stand-in for any DOM object: every property is another stand-in, every call returns one.
function dummy() {
  const fn = function () {};
  const p = new Proxy(fn, {
    get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : k === 'length' ? 0 : k === 'style' || k === 'dataset' || k === 'classList' ? dummy() : k === 'value' || k === 'textContent' || k === 'innerHTML' ? '' : k === 'children' || k === 'childNodes' ? [] : p,
    set: () => true, apply: () => p, construct: () => p, has: () => true,
  });
  return p;
}

export function storage(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)), removeItem: k => void m.delete(k), clear: () => m.clear(), get length() { return m.size; }, key: i => [...m.keys()][i], _m: m };
}

export function load(mods = MODULES, opts = {}) {
  const timers = [];
  const ls = storage(opts.storage);
  const sandbox = {
    console, Date, Math, JSON, Promise, Intl, URL, TextEncoder, TextDecoder, crypto: globalThis.crypto, Uint8Array, Float32Array, Blob, Response, structuredClone, CompressionStream, DecompressionStream, ReadableStream, WritableStream,
    localStorage: ls, sessionStorage: storage(), navigator: { language: 'en-IN', clipboard: dummy(), mediaDevices: dummy(), userAgent: 'test' },
    document: dummy(), matchMedia: () => ({ matches: false, addEventListener() {} }), requestAnimationFrame: f => 0,
    setTimeout: (f, ms) => { timers.push(f); return timers.length; }, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    fetch: opts.fetch || (async () => { throw new Error('network is off in tests'); }),
    indexedDB: { open() { const r = { error: new Error('no IndexedDB in tests') }; queueMicrotask(() => r.onerror && r.onerror()); return r; } }, URLSearchParams, Notification: undefined, speechSynthesis: dummy(), alert() {}, confirm: () => true, prompt: () => '',
    location: { hash: '', href: 'http://localhost/', origin: 'http://localhost' }, history: dummy(), Event: class {}, CustomEvent: class {}, Image: dummy(), Audio: dummy(),
    innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1, addEventListener() {}, removeEventListener() {}, open() {}, atob: globalThis.atob, btoa: globalThis.btoa, ...(opts.globals || {}),
  };
  sandbox.window = sandbox; sandbox.self = sandbox; sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);
  const src = [`const EDITION='test';`, read('core.js'), read('i18n.js').replace('/*TSB:TR*/{}', () => read('i18n.json').trim()), ...mods.map(m => read(m + '.js')), read('init.js')].join('\n');
  vm.runInContext(src, ctx, { filename: 'app.js' });
  if (!opts.raw) vm.runInContext(`db.settings.mods = Object.fromEntries(Object.keys(MODS).map(k => [k, true]));`, ctx);   // as if the person switched every installed module on
  let n = 0;
  return {
    ctx, ls, timers,
    run: code => vm.runInContext(code, ctx, { filename: 'test-' + n++ + '.js' }),
    // call a global function by name with JSON-safe args
    call(fn, ...args) { ctx.__a = args; return vm.runInContext(`${fn}(...__a)`, ctx); },
    set(code) { vm.runInContext(code, ctx); },
  };
}

// Fresh app with a clean database every time.
export const fresh = (mods, opts) => load(mods, opts);
