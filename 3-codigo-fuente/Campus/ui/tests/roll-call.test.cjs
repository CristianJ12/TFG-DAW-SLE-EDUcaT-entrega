'use strict';
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { test } = require('node:test');

const ids = ['s2', 's1', 's3', 's4'];
const snapshot = (readyToContinue = false, marks = Array(4).fill(null), rosterIds = ids) => Object.freeze({
  readyToContinue,
  roster: Object.freeze(rosterIds.map((studentId, i) => Object.freeze({ studentId, status: marks[i] })))
});
const source = snapshot();
function setup(server = source, options = {}) {
  const app = { esc: value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;') };
  runInNewContext(readFileSync(join(__dirname, '../modules/roll-call.js'), 'utf8'), { window: { Edu: app } });
  return app.rollCall.create({ snapshot: server, ...options });
}
const saveDisabled = /<button[^>]+data-roll-call="save"[^>]+disabled[^>]*>Guardar asistencia<\/button>/;
const selected = ui => [...ui.render().matchAll(/<option value="([PFRS]?)" selected>/g)].map(match => match[1]);

test('renders the server roster in order, starts blank and offers native named P/F/R/S controls', () => {
  const ui = setup(source, { students: [{ id: 's1', name: 'B & "<demo>"' }, { id: 's2', name: 'A <demo>' }, { id: 'outside', name: 'Fuera de lista' }] });
  const html = ui.render();
  assert.match(html, /<table><caption>Lista de asistencia<\/caption><thead><tr><th scope="col">Estudiante<\/th><th scope="col">Estado<\/th>/);
  assert.match(html, /<th scope="row">A &lt;demo&gt;<\/th>[\s\S]*<th scope="row">B &amp; &quot;&lt;demo&gt;&quot;<\/th>/);
  assert.match(html, /<label class="field">Estado de A &lt;demo&gt; \(fila 1\)<select data-roll-call-row="0" required>/);
  assert.match(html, /<option value="P">P · Presente<\/option><option value="F">F · Ausente<\/option><option value="R">R · Retraso<\/option><option value="S">S · Se ha ido<\/option>/);
  assert.match(html, /<button[^>]+type="button"[^>]*>Marcar todos \(presentes\)<\/button>/);
  assert.doesNotMatch(html, /Fuera de lista|value="J"|<demo>|<a\b/);
  assert.deepEqual(selected(ui), ['', '', '', '']);
  assert.match(html, saveDisabled);
  assert.equal(ui.readyToContinue(), false);
});

test('bulk marking is reversible and warns before losing exceptions or marks', () => {
  const prompts = [];
  let accept = false;
  const ui = setup(source, { confirmBulk: warning => { prompts.push(warning); return accept; } });
  ui.togglePresent();
  assert.deepEqual(prompts, []);
  assert.deepEqual(selected(ui), ['P', 'P', 'P', 'P']);
  assert.match(ui.render(), /Desmarcar todos/);
  ui.togglePresent();
  assert.deepEqual(prompts, ['Se borrarán todos los estados marcados. ¿Desmarcar todos?']);
  assert.deepEqual(selected(ui), ['P', 'P', 'P', 'P']);
  accept = true;
  ui.togglePresent();
  assert.deepEqual(selected(ui), ['', '', '', '']);
  assert.match(ui.render(), saveDisabled);
  ui.setStatus(0, 'F');
  for (const [index, code] of [[1, 'R'], [2, 'S'], [3, 'P']]) ui.setStatus(index, code);
  accept = false;
  ui.togglePresent();
  assert.equal(prompts.at(-1), 'Se sustituirán las excepciones por Presente. ¿Marcar todos?');
  assert.deepEqual(selected(ui), ['F', 'R', 'S', 'P']);
  accept = true;
  ui.togglePresent();
  assert.deepEqual(selected(ui), ['P', 'P', 'P', 'P']);
  const noConfirmation = setup();
  noConfirmation.setStatus(0, 'R');
  noConfirmation.togglePresent();
  assert.deepEqual(selected(noConfirmation), ['R', '', '', '']);
  assert.deepEqual(source.roster.map(row => row.status), [null, null, null, null]);
});

test('invalid changes and incomplete drafts cannot submit or advance', async () => {
  let calls = 0;
  const ui = setup(source, { submitMarks: () => { calls++; } });
  ui.setStatus(0, 'F');
  ui.setStatus(0, 'J');
  ui.setStatus(4, 'P');
  assert.equal(await ui.save(), false);
  assert.equal(calls, 0);
  assert.equal(ui.readyToContinue(), false);
  assert.deepEqual(selected(ui), ['F', '', '', '']);
  assert.match(ui.render(), saveDisabled);
});

test('save submits exactly one complete payload, locks while pending, and opens only on authoritative success', async () => {
  let finish;
  const payloads = [];
  const marks = ['F', 'R', 'S', 'P'];
  const ui = setup(source, { submitMarks: payload => { payloads.push(payload); return new Promise(resolve => { finish = resolve; }); } });
  marks.forEach((code, index) => ui.setStatus(index, code));
  assert.doesNotMatch(ui.render(), saveDisabled);
  const saving = ui.save();
  assert.equal(ui.readyToContinue(), false);
  assert.match(ui.render(), saveDisabled);
  ui.setStatus(0, 'P');
  ui.togglePresent();
  assert.equal(await ui.save(), false);
  assert.deepEqual(selected(ui), marks);
  assert.deepEqual(payloads.map(payload => Object.fromEntries(Object.entries(payload))), [{ s2: 'F', s1: 'R', s3: 'S', s4: 'P' }]);
  finish(snapshot(true, ['P', 'S', 'F', 'R'], ['s4', 's3', 's2', 's1']));
  assert.equal(await saving, true);
  assert.equal(ui.readyToContinue(), true);
  assert.match(ui.render(), /Asistencia guardada/);
  assert.doesNotMatch(ui.render(), /<select|data-roll-call=/);
  assert.deepEqual(source.roster.map(row => row.status), [null, null, null, null]);
});

test('rejected, negative, malformed and different-roster responses retain the draft and allow retry', async () => {
  const marks = ['F', 'R', 'S', 'P'];
  let calls = 0;
  const responses = [() => { throw new Error('<detalle privado>'); }, () => snapshot(false, marks), () => ({ readyToContinue: true }), () => snapshot(true, marks, ['s2', 's1', 's3', 'foreign']), () => snapshot(true, ['P', 'R', 'S', 'P']), () => snapshot(true, marks)];
  const ui = setup(source, { submitMarks: () => responses[calls++]() });
  marks.forEach((code, index) => ui.setStatus(index, code));
  for (let attempt = 0; attempt < 5; attempt++) {
    assert.equal(await ui.save(), false);
    assert.equal(ui.readyToContinue(), false);
    assert.deepEqual(selected(ui), marks);
    assert.match(ui.render(), /role="alert">No se ha podido guardar la asistencia\. Se conservan las marcas\./);
    assert.doesNotMatch(ui.render(), /detalle privado/);
    assert.doesNotMatch(ui.render(), saveDisabled);
  }
  assert.equal(await ui.save(), true);
  assert.equal(calls, 6);
  assert.equal(ui.readyToContinue(), true);
  assert.doesNotMatch(ui.render(), /No se ha podido guardar/);
});

test('server-confirmed and closed rosters are read-only; invalid snapshots fail closed', async () => {
  for (const ready of [false, true]) {
    const ui = setup(snapshot(ready, ['P', 'F', 'R', 'S']));
    assert.equal(ui.readyToContinue(), ready);
    assert.match(ui.render(), /P · Presente[\s\S]*F · Ausente[\s\S]*R · Retraso[\s\S]*S · Se ha ido/);
    assert.doesNotMatch(ui.render(), /<select|data-roll-call=/);
    assert.equal(await ui.save(), false);
  }
  for (const invalid of [null, snapshot(true), snapshot(false, []), snapshot(false, [null], ['']), snapshot(false, [null, null], ['s1', 's1']), snapshot(false, [], []), snapshot(true, ['P', 'J', 'R', 'S']), snapshot(false, ['P', null, null, null])]) {
    const ui = setup(invalid);
    assert.equal(ui.readyToContinue(), false);
    assert.equal(await ui.save(), false);
    assert.match(ui.render(), /Lista de asistencia no disponible/);
    assert.doesNotMatch(ui.render(), /<table|<select|data-roll-call=/);
  }
});
