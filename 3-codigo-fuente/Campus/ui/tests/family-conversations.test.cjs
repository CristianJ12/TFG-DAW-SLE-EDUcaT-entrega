'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function load(user, connected = false) {
  const modules = [], calls = [], state = { family: { threads: [{ id: 'thread-s1-family-tutor', studentId: 's1', familyId: 'u-family', familyName: 'Elena Vega', tutorId: 'u-tutor', tutorName: 'Clara Romero' }], messages: [
    { id: 'legacy-1', from: 'Clara Romero (tutora)', text: '<script>safe</script>', at: '2026-11-09 09:15', studentId: 's1', threadId: 'thread-s1-family-tutor', senderId: 'u-tutor' }
  ], appointments: [], slots: [], responseHours: 48, grades: [], timetable: [], daySummary: [], contacts: {} } };
  const app = {
    state, people: [{ id: 'u-family', name: 'Elena Vega' }, { id: 'u-tutor', name: 'Clara Romero' }], students: [{ id: 's1', name: 'Lucía Vega' }], today: '2026-11-09',
    esc: value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c])),
    register: page => modules.push(page), seed: () => state.family, user: () => user,
    isManagement: () => false, isTeaching: () => user.role === 'tutor', save: () => true,
    refresh: () => {}, toast: () => {}, nextId: () => 'message-2',
    isConnected: connected, command: (action, form) => calls.push([action, Object.fromEntries(form.data.entries())])
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'modules', 'family.js'), 'utf8'), { window: { Edu: app }, FormData: class { constructor(form) { return form.data; } }, Date });
  return { module: modules[0], calls, state };
}

test('tutor and family render the authorized conversation, thread choice, and mode-accurate persistence copy', () => {
  const tutor = load({ id: 'u-tutor', name: 'Clara Romero', role: 'tutor', group: '3A' }, true);
  const tutorHtml = tutor.module.render();
  assert.match(tutorHtml, /Mensajes con la familia/);
  assert.match(tutorHtml, /guardados en el servidor/);
  assert.match(tutorHtml, /Lucía Vega/);
  const family = load({ id: 'u-family', name: 'Elena Vega', role: 'family', studentId: 's1', group: '3A' }, false);
  const familyHtml = family.module.render();
  assert.match(familyHtml, /simulación local en este navegador/i);
  assert.match(familyHtml, /&lt;script&gt;/);
});

test('message action submits selected thread and student through the connected API without local mutation', () => {
  const h = load({ id: 'u-family', name: 'Elena Vega', role: 'family', studentId: 's1', group: '3A' }, true);
  const before = JSON.stringify(h.state.family.messages);
  h.module.actions['family-message']({ data: { get: key => ({ message: 'Hola', threadId: 'thread-s1-family-tutor', studentId: 's1' }[key] || ''), entries: () => Object.entries({ message: 'Hola', threadId: 'thread-s1-family-tutor', studentId: 's1' })[Symbol.iterator]() } });
  assert.deepEqual(h.calls, [['family-message', { message: 'Hola', threadId: 'thread-s1-family-tutor', studentId: 's1' }]]);
  assert.equal(JSON.stringify(h.state.family.messages), before);
});
