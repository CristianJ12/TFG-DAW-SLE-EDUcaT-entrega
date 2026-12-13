'use strict';
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { test } = require('node:test');

function setup() {
  const actor = { id: 'u-teacher', role: 'teacher', group: '3A', name: 'Mateo <demo>' };
  const pages = new Map();
  let saved;
  const app = {
    state: {}, today: '2026-11-09', isConnected: false,
    user: () => actor, isTeaching: () => actor.role === 'teacher',
    esc: value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;'),
    register: page => pages.set(page.id, page), seed: (key, make) => { app.state[key] = make(); },
    save: () => { saved = JSON.stringify(app.state); return true; }, toast() {}, refresh() {}
  };
  for (const name of ['academic', 'teacher-day']) {
    runInNewContext(readFileSync(join(__dirname, '../modules', `${name}.js`), 'utf8'), {
      window: { Edu: app }, FormData: class { constructor(form) { this.form = form; } get(key) { return this.form[key]; } }
    });
  }
  return { app, actor, saved: () => saved, close: pages.get('academic').actions['academic-close'], render: (options = {}) => app.teacherDay.render({ synthetic: true, ...options }) };
}

test('offline synthetic journey preserves its authorized schedule, session cards and academic route', () => {
  const { app, actor, render } = setup();
  const { timetable, sessions } = app.state.academic;
  timetable.push({ ...timetable[0], time: '10:20–11:10', subject: 'Sin ficha' });
  sessions.push({ ...sessions[0], id: 'foreign', group: '4B', subject: 'Otro grupo', incident: 'No mostrar' });
  sessions.push({ ...sessions[0], id: 'stale', date: '2026-11-08', subject: 'Otro día' });
  const before = JSON.stringify(app.state);
  const html = render();
  assert.match(html, /Hola, Mateo &lt;demo&gt;/);
  assert.match(html, /Matemáticas[\s\S]*Sin ficha[\s\S]*Ciencias/);
  assert.equal((html.match(/<details/g) || []).length, 2);
  assert.match(html, /Sin sesión registrada/);
  assert.match(html, /href="#academic"/);
  assert.match(html, /data-action="academic-close"/);
  assert.match(html, /Fichaje de entrada y salida no disponible/);
  assert.doesNotMatch(html, /Lengua|Otro grupo|Otro día|No mostrar|p0-agenda-view/);
  assert.equal(JSON.stringify(app.state), before);
  assert.equal(app.teacherDay.render(), '');
  actor.id = 'real-teacher';
  assert.equal(render(), '');
  actor.id = 'u-teacher';
  actor.role = 'family';
  assert.equal(render(), '');
});

test('local close and internal incident use the existing academic action and saved state', () => {
  const { app, close, render, saved } = setup();
  assert.match(render(), /href="#academic"/);
  assert.match(render(), /data-action="academic-close" data-id="session-1"/);
  assert.match(render(), /name="incident"/);
  close({ dataset: { id: 'session-1' }, covered: 'Fracciones', homework: 'No asignados', incident: 'Nota <interna>' });
  const row = JSON.parse(saved()).academic.sessions[0];
  assert.equal(row.closed, true);
  assert.equal(row.incident, 'Nota <interna>');
  assert.match(render(), /Cerrada · solo lectura/);
  assert.match(render(), /Nota &lt;interna&gt;/);
  assert.doesNotMatch(render(), /data-id="session-1"/);
  app.state.academic.dayClosed = true;
  assert.doesNotMatch(render(), /data-action="academic-close"/);
});

test('missing or unknown data never creates a session, closure state or fichaje', () => {
  const { app, render, saved } = setup();
  app.state.academic = { timetable: [], sessions: [{ id: 'unknown', teacherId: 'u-teacher', group: '3A', subject: 'Sin estado' }] };
  assert.match(render(), /Estado de cierre no disponible/);
  assert.doesNotMatch(render(), /data-action=/);
  app.state.academic = undefined;
  assert.match(render(), /Horario no disponible/);
  assert.equal(saved(), undefined);
});
