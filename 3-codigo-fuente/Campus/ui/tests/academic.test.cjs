const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function load(user = { id: 'u-teacher', name: 'Mateo Soler', role: 'teacher', group: '3A' }, options = {}) {
  const pages = [], toasts = [], alerts = [], state = {};
  const edu = {
    state, today: '2026-11-09', people: [
      { id: 'u-teacher', name: 'Mateo Soler', role: 'teacher' }, { id: 'u-tutor', name: 'Clara Romero', role: 'tutor' },
      { id: 'u-admin', name: 'Vera Torres', role: 'admin' }, { id: 'u-director', name: 'Inés Navarro', role: 'director' }, { id: 'u-head', name: 'Hugo Martín', role: 'head' },
      { id: 'u-student', name: 'Lucía Vega', role: 'student', studentId: 's1', group: '3A' }, { id: 'u-family', name: 'Elena Vega', role: 'family', studentId: 's1', group: '3A' }
    ], students: [{ id: 's1', name: 'Lucía Vega', group: '3A' }, { id: 's2', name: 'Daniel Ríos', group: '3A' }, { id: 's3', name: 'Nora Vidal', group: '3A' }],
    esc: value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    register: page => pages.push(page), seed: (key, factory) => { if (!Object.hasOwn(state, key)) state[key] = factory(); return state[key]; }, user: () => user,
    isTeaching: () => ['teacher', 'tutor', 'head', 'director'].includes(user.role), isManagement: () => ['admin', 'director', 'head'].includes(user.role),
    nextId: prefix => `${prefix}-${(state.counter = (state.counter || 0) + 1)}`, save: () => options.save !== false, refresh() {}, toast: (message, kind) => toasts.push({ message, kind }),
    notify: (...args) => alerts.push(args)
  };
  class FormDataStub { constructor(form) { this.form = form; } get(key) { return this.form.data[key] ?? null; } }
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'modules', 'academic.js'), 'utf8'), { window: { Edu: edu }, FormData: FormDataStub });
  return { module: pages[0], state, toasts, alerts, edu };
}

test('academic module renders timetable, classroom workflow, coverage and scoped grades safely', () => {
  const { module } = load();
  const html = module.render();
  assert.match(html, /Horario/); assert.match(html, /Pasar lista/); assert.match(html, /Incidencias/);
  assert.match(html, /Cobertura docente/); assert.match(html, /Notas/); assert.match(html, /transporte de alertas es simulado/);
  assert.match(html, /Cerrada/); assert.doesNotMatch(html, /<script>alert/);
});

test('teacher cannot assign coverage; management assignment alerts only recipient', () => {
  const teacher = load();
  const before = JSON.stringify(teacher.state.academic);
  teacher.module.actions['academic-assign']({ data: { sessionId: 'session-1', teacherId: 'u-teacher' } });
  assert.equal(JSON.stringify(teacher.state.academic), before);
  assert.equal(teacher.alerts.length, 0); assert.equal(teacher.toasts.at(-1).kind, 'error');
  const manager = load({ id: 'u-head', name: 'Hugo Martín', role: 'head' });
  manager.module.actions['academic-assign']({ data: { sessionId: 'session-1', teacherId: 'u-teacher' } });
  assert.equal(manager.state.academic.sessions.find(s => s.id === 'session-1').teacherId, 'u-teacher');
  assert.equal(manager.alerts.length, 1); assert.equal(manager.alerts[0][0], 'u-teacher');
});

test('teacher closes assigned session once, preserving attendance, homework and incident; closed record is immutable', () => {
  const { module, state, toasts } = load();
  const session = state.academic.sessions.find(s => s.id === 'session-1');
  session.attendance[0].status = 'Ausente';
  module.actions['academic-close']({ dataset: { id: session.id }, data: { covered: '<script>alert(1)</script>', homework: 'Páginas 20-21', incident: 'Rotura de material' } });
  assert.equal(session.closed, true); assert.equal(session.lesson, '<script>alert(1)</script>');
  assert.match(module.render(), /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.equal(session.attendance[0].status, 'Ausente');
  const after = JSON.stringify(session);
  module.actions['academic-close']({ dataset: { id: session.id } });
  assert.equal(JSON.stringify(session), after); assert.equal(toasts.at(-1).kind, 'error');
});

test('student sees only own grades and other roles cannot mutate attendance or close tutor day early', () => {
  const student = load({ id: 'u-student', name: 'Lucía Vega', role: 'student', studentId: 's1', group: '3A' });
  const html = student.module.render(); assert.match(html, /Lucía Vega/); assert.doesNotMatch(html, /Daniel Ríos/);
  const studentActor = load({ id: 'u-student', name: 'Lucía Vega', role: 'student', studentId: 's1', group: '3A' }); const before = JSON.stringify(studentActor.state.academic);
  studentActor.module.actions['academic-attendance']({ data: { sessionId: 'session-1', studentId: 's2', status: 'Ausente' } });
  assert.equal(JSON.stringify(studentActor.state.academic), before);
  const tutor = load({ id: 'u-tutor', name: 'Clara Romero', role: 'tutor', group: '3A' });
  tutor.module.actions['academic-day-close']();
  assert.equal(tutor.state.academic.dayClosed, false); assert.equal(tutor.toasts.at(-1).kind, 'error');
  tutor.state.academic.sessions.forEach(session => { session.closed = true; });
  tutor.module.actions['academic-day-close']();
  assert.equal(tutor.state.academic.dayClosed, true);
});

test('failed local persistence does not claim mutation succeeded', () => {
  const { module, state, toasts } = load(undefined, { save: false });
  const before = JSON.stringify(state.academic);
  module.actions['academic-close']({ dataset: { id: 'session-1' }, data: { covered: 'Contenido', homework: 'No asignados', incident: '' } });
  assert.equal(state.academic.sessions[0].closed, true);
  assert.match(toasts.at(-1).message, /guardar/i); assert.equal(toasts.at(-1).kind, 'error');
});
