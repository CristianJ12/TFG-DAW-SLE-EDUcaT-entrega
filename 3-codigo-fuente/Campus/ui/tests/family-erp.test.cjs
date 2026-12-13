const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function loadModule(file, user = { id: 'u-family', name: 'Elena Vega', role: 'family', studentId: 's1', group: '3A' }) {
  const modules = [];
  const state = {};
  const toasts = [];
  const edu = {
    state,
    people: [{ id: 'u-family', name: 'Elena Vega' }, { id: 'u-tutor', name: 'Clara Romero' }],
    students: [
      { id: 's1', name: 'Lucía Vega', group: '3A', familyId: 'u-family' },
      { id: 's2', name: 'Daniel Ríos', group: '3A', familyId: 'other-family' }
    ],
    today: '2026-11-09',
    esc: value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])),
    register: module => modules.push(module),
    seed: (key, factory) => { if (!state[key]) state[key] = factory(); },
    user: () => user,
    isManagement: () => ['admin', 'director', 'head'].includes(user.role),
    isTeaching: () => ['teacher', 'tutor', 'head', 'director'].includes(user.role),
    nextId: prefix => `${prefix}-${(state.__id = (state.__id || 0) + 1)}`,
    save: () => true,
    refresh: () => {},
    toast: (message, kind) => toasts.push({ message, kind })
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'modules', file), 'utf8'), { window: { Edu: edu }, FormData: class { constructor(form) { return form.data; } } });
  return { module: modules[0], state, toasts, edu };
}

test('family view scopes child data, escapes text, and stores messages locally without delivery claims', () => {
  const { module, state } = loadModule('family.js');
  const html = module.render();
  assert.match(html, /Lucía Vega/);
  assert.doesNotMatch(html, /Daniel Ríos/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /Simulación local en este navegador/);
  assert.doesNotMatch(html, /incidente privado/i);
  assert.ok(state.family);
});

test('family mutation rejects non-family roles without changing records', () => {
  const { module, state, toasts } = loadModule('family.js', { id: 'u-teacher', name: 'Mateo', role: 'teacher', group: '3A' });
  const before = JSON.stringify(state.family);
  module.actions['family-message']({ data: { get: key => ({ message: 'hola', studentId: 's1' }[key] ?? '') } });
  assert.equal(JSON.stringify(state.family), before);
  assert.equal(toasts.at(-1).kind, 'error');
});

test('family request holds its slot until tutor confirmation and only the assigned family can accept changes', () => {
  const family = loadModule('family.js');
  const form = { data: { get: key => ({ slotId: 'slot-1', title: 'Seguimiento', description: 'Progreso de Lucía' }[key] ?? '') } };
  family.module.actions['family-appointment'](form);
  assert.equal(family.state.family.slots.some(slot => slot.id === 'slot-1'), false);
  assert.equal(family.state.family.appointments[0].status, 'Pendiente de confirmación');
  const appointmentId = family.state.family.appointments[0].id;
  const tutor = loadModule('family.js', { id: 'u-tutor', name: 'Clara Romero', role: 'tutor', group: '3A' });
  tutor.state.family = family.state.family;
  tutor.module.actions['family-tutor-confirm']({ dataset: { id: appointmentId } });
  assert.equal(family.state.family.appointments[0].status, 'Confirmada');
  const stranger = loadModule('family.js');
  stranger.state.family = family.state.family;
  const before = JSON.stringify(stranger.state.family.appointments);
  stranger.module.actions['family-accept-time']({ dataset: { id: appointmentId } });
  assert.equal(JSON.stringify(stranger.state.family.appointments), before);
  assert.equal(stranger.toasts.at(-1).kind, 'error');
});

test('administrator can configure the response period and unauthorized or invalid changes preserve it', () => {
  const admin = loadModule('family.js', { id: 'u-admin', name: 'Vera Torres', role: 'admin' });
  assert.match(admin.module.render(), /Periodo de respuesta/);
  const settingForm = hours => ({ data: { get: key => key === 'hours' ? String(hours) : '' } });
  admin.module.actions['family-response-period'](settingForm(72));
  assert.equal(admin.state.family.responseHours, 72);
  const tutor = loadModule('family.js', { id: 'u-tutor', name: 'Clara Romero', role: 'tutor', group: '3A' });
  tutor.state.family = admin.state.family;
  tutor.state.family.appointments.push({ id: 'appt-new', familyId: 'u-family', familyName: 'Elena Vega', group: '3A', title: 'Seguimiento', date: '2026-11-10', time: '16:00', status: 'Pendiente de confirmación' });
  tutor.module.actions['family-tutor-propose']({ dataset: { id: 'appt-new' }, data: { get: key => key === 'slotId' ? 'slot-1' : '' } });
  const proposal = tutor.state.family.appointments.find(item => item.id === 'appt-new');
  assert.equal(proposal.responseHours, 72);
  assert.equal(proposal.proposedAt + proposal.responseHours * 3600000, proposal.proposedAt + 72 * 3600000);
  const family = loadModule('family.js');
  const before = family.state.family.responseHours;
  family.module.actions['family-response-period'](settingForm(0));
  assert.equal(family.state.family.responseHours, before);
  assert.equal(family.toasts.at(-1).kind, 'error');
  admin.module.actions['family-response-period'](settingForm('48.5'));
  assert.equal(admin.state.family.responseHours, 72);
  assert.equal(admin.toasts.at(-1).kind, 'error');
});

test('ERP is management-only, validates purchase quantities and receives an order once', () => {
  const { module, state, toasts } = loadModule('erp.js', { id: 'u-teacher', name: 'Mateo', role: 'teacher', group: '3A' });
  assert.match(module.render(), /solo.*gestión/i);
  module.actions['erp-receive']({ dataset: { id: 'po-demo' } });
  assert.equal(state.erp.orders.find(order => order.id === 'po-demo').received, false);
  assert.equal(toasts.at(-1).kind, 'error');
  const manager = loadModule('erp.js', { id: 'u-admin', name: 'Vera', role: 'admin' });
  assert.match(manager.module.render(), /no conectado/i);
  assert.match(manager.module.render(), /pago/i);
  const order = manager.state.erp.orders[0];
  const quantityBefore = manager.state.erp.inventory[0].quantity;
  manager.module.actions['erp-receive']({ dataset: { id: order.id } });
  assert.equal(manager.state.erp.inventory[0].quantity, quantityBefore + order.quantity);
  assert.equal(order.received, true);
  manager.module.actions['erp-receive']({ dataset: { id: order.id } });
  assert.equal(manager.state.erp.inventory[0].quantity, quantityBefore + order.quantity);
  assert.equal(manager.toasts.at(-1).kind, 'error');
});
