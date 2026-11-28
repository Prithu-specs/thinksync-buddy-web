// workspace.js: trackers (databases) with table/board/list/calendar/gallery, slash menu, links, history.
import test from 'node:test'; import assert from 'node:assert/strict'; import { load } from './harness.mjs';
const mk = () => load(['notes', 'workspace']);
test('there are templates, each creates a tracker with a title column', () => {
  const a = mk(); const n = a.run('wsTemplates().length'); assert.ok(n >= 5);
  for (let i = 0; i < n; i++) { a.run(`db.dbs.length=0; wsNewDb(${i})`); assert.equal(a.run('db.dbs.length'), 1, 'template ' + i); assert.ok(a.run('db.dbs[0].props.length') >= 1); assert.ok(a.run('db.dbs[0].views.length') >= 1); }
});
test('rows can be added and read back with their title', () => { const a = mk(); a.run('db.dbs.length=0; wsNewDb(5)'); a.run("var _d=db.dbs[0]; wsRowAdd(_d,{[_d.props[0].id]:'First row'})"); assert.equal(a.run('rowTitle(_d,_d.rows[0])'), 'First row'); assert.equal(a.run("rowTitle(_d,{vals:{}})"), 'Untitled'); });
test('every view type renders for every template', () => {
  const a = mk(); const n = a.run('wsTemplates().length');
  for (let i = 0; i < n; i++) { a.run(`db.dbs.length=0; wsNewDb(${i}); var _d=db.dbs[0]; wsRowAdd(_d,{})`); for (const v of ['wsTable', 'wsBoard', 'wsCalendar', 'wsList', 'wsGallery']) assert.doesNotThrow(() => a.run(`${v}(_d, wsView(_d), wsRows(_d, wsView(_d)))`), v + ' template ' + i); }
});
test('page links [[Title]] are found', () => { const a = mk(); assert.equal(a.run("wsLinks({blocks:[{t:'see [[Plan]] and [[Plan]] and [[Other]]',body:''}]}).join()"), 'Plan,Other'); });
test('mkOpts gives every option a colour', () => { const a = mk(); assert.ok(a.run("mkOpts(['a','b','c','d','e','f','g'])").every(o => o.c >= 1)); });
test('workspaceView renders', () => { const a = mk(); a.run('wsNewDb(0)'); assert.doesNotThrow(() => a.run('workspaceView()')); });
