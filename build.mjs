#!/usr/bin/env node
// Builds the ThinkSync Buddy web app from src/ into one file: public/index.html. No dependencies.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const MODULES = ['notes', 'talk', 'standin', 'voice', 'notebook', 'workspace', 'team', 'backup', 'orders', 'gst', 'books', 'coach'];   // load order
const read = f => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');

const script = [`const EDITION = "ThinkSync Buddy";`, read('core.js'), read('i18n.js').replace('/*TSB:TR*/{}', () => read('i18n.json').trim()), ...MODULES.map(m => read(m + '.js')), read('init.js'), 'startApp();'].join('\n');
const html = read('shell.html').replace('/*TSB:SCRIPT*/', () => script);
fs.mkdirSync(path.join(ROOT, 'public'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'public', 'index.html'), html);
fs.copyFileSync(path.join(ROOT, 'src', 'sw.js'), path.join(ROOT, 'public', 'sw.js'));
console.log(`public/index.html ${(html.length / 1024).toFixed(0)} KB`);
