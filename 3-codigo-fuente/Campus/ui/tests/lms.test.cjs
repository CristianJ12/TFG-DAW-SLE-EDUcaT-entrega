const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function load(user = { id: 'u-student', name: 'Lucía Vega', role: 'student', studentId: 's1', group: '3A' }, save = () => true) {
  const pages = [], state = {}, toasts = [];
  const edu = {
    state, today: '2026-11-09', people: [{ id: 'u-teacher', name: 'Mateo Soler' }],
    students: [{ id: 's1', name: 'Lucía Vega', group: '3A' }, { id: 's2', name: 'Daniel Ríos', group: '3A' }, { id: 's3', name: 'Nora Vidal', group: '3A' }],
    esc: value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])),
    register: page => pages.push(page), seed: (key, factory) => { if (!state[key]) state[key] = factory(); }, user: () => user,
    isTeaching: () => ['teacher', 'tutor', 'head', 'director'].includes(user.role), isManagement: () => ['admin', 'director', 'head'].includes(user.role),
    nextId: prefix => `${prefix}-${(state.__id = (state.__id || 0) + 1)}`, save, refresh: () => {}, toast: (message, kind) => toasts.push({ message, kind })
  };
  class FormDataStub { constructor(form) { return form.data; } }
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'modules', 'lms.js'), 'utf8'), { window: { Edu: edu }, FormData: FormDataStub });
  return { page: pages[0], state, toasts, edu };
}

test('student sees own courses and submission only; user text is escaped', () => {
  const { page, state } = load(); state.lms.submissions[0].text = '<img src=x onerror=alert(1)>';
  const html = page.render();
  assert.match(html, /Mis cursos/); assert.match(html, /&lt;img/);
  assert.match(html, /Tu respuesta/); assert.doesNotMatch(html, /Daniel Ríos|Nora Vidal|Primero multipliqué/);
  assert.match(html, /no es un servicio escolar conectado/i);
});

test('student can submit text to assigned activity and only own submission changes', () => {
  const { page, state, toasts } = load();
  page.actions['lms-submit']({ data: { get: key => ({ activityId: 'activity-1', text: 'Mi respuesta' }[key] || '') } });
  assert.equal(state.lms.submissions.length, 2); assert.equal(state.lms.submissions[0].studentId, 's1'); assert.equal(state.lms.submissions[0].text, 'Mi respuesta'); assert.match(toasts.at(-1).message, /guardad/);
});

test('student cannot alter another learner submission; rejected input preserves state', () => {
  const { page, state, toasts } = load(); const before = JSON.stringify(state.lms);
  page.actions['lms-submit']({ data: { get: key => ({ activityId: 'activity-other', text: 'Manipulación', studentId: 's2' }[key] || '') } });
  assert.equal(JSON.stringify(state.lms), before); assert.equal(toasts.at(-1).kind, 'error');
});

test('teaching role creates course activity and marks only in-scope submission', () => {
  const teacher = { id: 'u-teacher', name: 'Mateo Soler', role: 'teacher', group: '3A' };
  const { page, state } = load(teacher);
  page.actions['lms-create-activity']({ data: { get: key => ({ courseId: 'course-1', title: 'Tarea nueva', instructions: 'Resuelve el ejercicio', due: '2026-11-13' }[key] || '') } });
  assert.ok(state.lms.activities.some(item => item.title === 'Tarea nueva'));
  page.actions['lms-feedback']({ dataset: { id: 'submission-1' }, data: { get: key => ({ feedback: 'Buen trabajo', mark: '8' }[key] || '') } });
  assert.equal(state.lms.submissions.find(item => item.id === 'submission-1').mark, '8');
});

test('failed persistence reports failure and does not claim saved success', () => {
  const teacher = { id: 'u-teacher', name: 'Mateo', role: 'teacher', group: '3A' };
  const { page, toasts } = load(teacher, () => false);
  page.actions['lms-create-activity']({ data: { get: key => ({ courseId: 'course-1', title: 'Tarea', instructions: 'Detalle', due: '2026-11-13' }[key] || '') } });
  assert.match(toasts.at(-1).message, /no se pudieron guardar/i); assert.equal(toasts.at(-1).kind, 'error');
});
