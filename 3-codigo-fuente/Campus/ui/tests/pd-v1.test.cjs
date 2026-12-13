const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');

const source = readFileSync('ui/modules/pd-v1.js', 'utf8');
const resource = {centerId:'QA-CENTER', stageId:'PRIMARY', subject:'Synthetic'};
const revision = (state, conformed = false) => ({number:1, state, conformed, draft:{text:'<test>'}});
const view = (revisions = [], conformable = false) => ({resource, revisions, conformable, events:[]});
function fixture(role, initial) {
  const paths = [], input = {}, location = {hash:'#pd-v1'};
  let result = initial, page, actor = {id:role, role}, error, readError, wait;
  const app = {register:registered => { page = registered; }, user:() => actor, refresh() {},
    pdSample:() => '<p>Informe precomputado de la muestra sintética</p>',
    esc:value => String(value ?? '').replaceAll('<', '&lt;'),
    async pdRequest(path, command) {
      paths.push([path.split('/').at(-1), command && JSON.parse(JSON.stringify(command))]);
      if (command && error) throw error;
      if (!command && readError) throw readError;
      if (wait) await wait;
      return result;
    }};
  runInNewContext(source, {window:{Edu:app, location}, document:{addEventListener:(name, fn) => { input[name] = fn; }},
    FormData:class {constructor(form) { this.form = form; } get() { return this.form.text; }},
    crypto:{randomUUID:() => 'operation'}});
  return {page, paths, app, input, location, set:value => { result = value; },
    reject:status => { error = Object.assign(new Error('Rejected'), {status}); },
    rejectRead:status => { readError = Object.assign(new Error('Read denied'), {status}); },
    end:() => { actor = null; app.pdReset(); }, pause:promise => { wait = promise; }};
}

test('teacher reads server history, submits draft then finishes saved revision; close is a link', async () => {
  const f = fixture('teacher', view());
  await f.page.actions['pd-v1-read']();
  assert.deepEqual(f.paths, [['QA-PD-ASSIGNMENT-A', undefined], ['history', undefined]]);
  assert.match(f.page.render(), /href="#home">Cerrar/);
  assert.doesNotMatch(f.page.render(), /He terminado|Dar conformidad/);
  f.set(view([revision('DRAFT')]));
  await f.page.actions['pd-v1-save']({text:'<test>'});
  assert.deepEqual(f.paths[2], ['revisions', {expectedRevision:0, action:'saveDraft', text:'<test>', operationId:'operation'}]);
  assert.match(f.page.render(), /He terminado/);
  assert.match(f.page.render(), /&lt;test>/);
  f.set(view([revision('CLOSED')]));
  await f.page.actions['pd-v1-finish']();
  assert.deepEqual(f.paths[5], ['revisions', {expectedRevision:1, action:'finish', operationId:'operation'}]);
  assert.doesNotMatch(f.page.render(), /He terminado/);
});

test('Jefatura only offers conformance for eligible current head; refusal removes private view', async () => {
  const f = fixture('head', view([revision('DRAFT')], true));
  await f.page.actions['pd-v1-read']();
  assert.doesNotMatch(f.page.render(), /Dar conformidad|Entregar revisión/);
  f.set(view([revision('CLOSED')], true));
  await f.page.actions['pd-v1-read']();
  assert.match(f.page.render(), /Dar conformidad/);
  f.reject(403);
  await f.page.actions['pd-v1-conform']();
  assert.deepEqual(f.paths[2], ['jefatura', {expectedRevision:1, operationId:'operation'}]);
  assert.doesNotMatch(f.page.render(), /Dar conformidad|QA-CENTER|Historial autorizado/);
});

test('conflict preserves draft through a manual refresh and never submits automatically', async () => {
  const f = fixture('teacher', view([revision('DRAFT')]));
  await f.page.actions['pd-v1-read']();
  f.reject(409);
  await f.page.actions['pd-v1-save']({text:'pending text'});
  assert.match(f.page.render(), /pending text/);
  assert.match(f.page.render(), /La revisión cambió/);
  await f.page.actions['pd-v1-read']();
  assert.match(f.page.render(), /pending text/);
  assert.equal(f.paths.filter(([,body]) => body).length, 1);
});

test('background GET removes authorized PD data on 401, 403 or 404 without a user action', async () => {
  for (const status of [401, 403, 404]) {
    const f = fixture('head', view([revision('CLOSED')], true));
    await f.page.actions['pd-v1-read']();
    assert.match(f.page.render(), /Dar conformidad/);
    f.rejectRead(status);
    await f.app.pdRevalidate();
    assert.deepEqual(f.paths, [['jefatura', undefined], ['jefatura', undefined]]);
    assert.doesNotMatch(f.page.render(), /Dar conformidad|QA-CENTER|Historial autorizado/);
  }
  const f = fixture('teacher', view([revision('DRAFT')]));
  await f.page.actions['pd-v1-read']();
  f.input.input({target:{id:'pd-v1-text', value:'private pending draft'}});
  f.rejectRead(403);
  await f.app.pdRevalidate();
  assert.doesNotMatch(f.page.render(), /private pending draft|Entregar revisión|Historial autorizado/);
  assert.equal(f.paths.filter(([,body]) => body).length, 0);
});

test('authorized background GET keeps the current draft and its expected revision', async () => {
  const f = fixture('teacher', view([revision('DRAFT')]));
  await f.page.actions['pd-v1-read']();
  f.input.input({target:{id:'pd-v1-text', value:'pending original edit'}});
  f.set(view([{...revision('DRAFT'), number:2, draft:{text:'other edit'}}]));
  const check = f.app.pdRevalidate();
  await f.app.pdRevalidate();
  await check;
  assert.deepEqual(f.paths.slice(2), [['history', undefined]]);
  assert.match(f.page.render(), /pending original edit/);
  assert.doesNotMatch(f.page.render(), /other edit/);
  f.reject(409);
  await f.page.actions['pd-v1-save']({text:'pending original edit'});
  assert.equal(f.paths[3][1].expectedRevision, 1);
});

test('background GET never overlaps a PD command, and late responses cannot restore a session', async () => {
  const f = fixture('head', view([revision('CLOSED')], true));
  await f.page.actions['pd-v1-read']();
  let release;
  f.pause(new Promise(resolve => { release = resolve; }));
  const check = f.app.pdRevalidate();
  const command = f.page.actions['pd-v1-conform']();
  assert.deepEqual(f.paths, [['jefatura', undefined], ['jefatura', undefined]]);
  f.end();
  release();
  await Promise.all([check, command]);
  assert.deepEqual(f.paths, [['jefatura', undefined], ['jefatura', undefined]]);
  assert.doesNotMatch(f.page.render(), /QA-CENTER|Dar conformidad/);
});

test('only the authorized teacher of the demo assignment sees the sample until revocation', async () => {
  const authorized = {...view(), resource:{...resource, assignmentId:'QA-PD-ASSIGNMENT-A', teacherId:'teacher'}};
  const f = fixture('teacher', authorized);
  assert.doesNotMatch(f.page.render(), /Informe precomputado/);
  await f.page.actions['pd-v1-read']();
  assert.match(f.page.render(), /Informe precomputado/);
  assert.match(f.page.render(), /Entregar revisión/);
  f.rejectRead(403);
  await f.app.pdRevalidate();
  assert.doesNotMatch(f.page.render(), /Informe precomputado|Entregar revisión/);
  assert.equal(f.paths.filter(([,body]) => body).length, 0);
  for (const [role, result] of [['head', authorized], ['tutor', authorized], ['teacher', view()]]) {
    const other = fixture(role, result);
    await other.page.actions['pd-v1-read']();
    assert.doesNotMatch(other.page.render(), /Informe precomputado/);
  }
});

test('session exit discards even in-flight server responses', async () => {
  const f = fixture('head', view([revision('CLOSED')], true));
  let release;
  f.pause(new Promise(resolve => { release = resolve; }));
  const read = f.page.actions['pd-v1-read']();
  f.end();
  release();
  await read;
  assert.doesNotMatch(f.page.render(), /QA-CENTER|Dar conformidad/);
});
