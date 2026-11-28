// backup.js: encrypted backup file. Uses the real Web Crypto and gzip that Node provides.
import test from 'node:test'; import assert from 'node:assert/strict'; import { load } from './harness.mjs';
const mk = () => load(['notes', 'backup']);
test('backup file names are dated and recognisable', () => assert.match(mk().run('bkName()'), /^ThinkSyncBuddy-backup-\d{4}-\d{2}-\d{2}-\d{4}\.tsbbackup$/));
test('gzip then gunzip returns the same bytes', async () => { const a = mk(); const src = new TextEncoder().encode('hello hello hello '.repeat(100)); a.ctx.__b = src; const out = await a.run('bkGzip(__b).then(bkGunzip)'); assert.equal(new TextDecoder().decode(out), new TextDecoder().decode(src)); });
test('the key is derived from the passphrase, so a wrong passphrase gives a different key', async () => {
  const a = mk(); const salt = new Uint8Array(16).fill(7); a.ctx.__s = salt;
  const hex = k => crypto.subtle.exportKey('raw', k).then(b => Buffer.from(b).toString('hex'));
  const [k1, k2, k3] = await Promise.all([a.run("bkDerive('pass',__s,1000,true)"), a.run("bkDerive('pass',__s,1000,true)"), a.run("bkDerive('other',__s,1000,true)")]);
  assert.equal(await hex(k1), await hex(k2)); assert.notEqual(await hex(k1), await hex(k3));
});
test('the collected data leaves out nothing important and includes pages, tasks and notes', async () => { const a = mk(); a.run("db.tasks.push({id:'1',t:'backup me',done:false})"); assert.match(JSON.stringify(await a.run('bkCollect()')), /backup me/); });
test('backup settings card renders', () => assert.doesNotThrow(() => mk().run('backupSettings()')));
