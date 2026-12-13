'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../modules/attendance-p0.js'), 'utf8');
const daySummary = [
  { date: '2026-12-11', subject: 'Ciencias <b>', covered: 'Átomos & moléculas', homework: '<img src=x>', incident: 'Dato de incidencia' },
  { date: '2026-12-10', subject: 'Lengua', covered: 'Lectura', homework: '' },
  { date: '2026-11-31', subject: 'Fecha inválida', homework: 'Dato con fecha inválida' }
];
const grant = {
  centerId: 'demo-campus', groupId: '4B', familyId: 'f1', studentId: 's1',
  familyLabel: 'Familia <A>', studentLabel: 'Estudiante & A', category: 'C06', granted: false, version: 3
};
const grantFields = { centerId:'demo-campus', group:'4B', familyId:'f1', studentId:'s1', version:'3', confirmed:'yes' };

function setup(role, capabilities, family = {}) {
  const actor = { role, name: 'Persona ficticia' };
  const app = {
    capabilities, isConnected: true, state: { family, academic: { sessions: [{ homework: 'Borrador interno' }] } },
    user: () => actor,
    esc: value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]),
    register: page => { app.attendance = page; },
    familyAppointmentsAvailable: () => true
  };
  vm.runInNewContext(source, { window: { Edu: app } });
  return { app, home: () => app.p0.home(actor), attendance: () => app.attendance.render(),
    payload: (name, values = grantFields) => JSON.parse(JSON.stringify(app.p0.payload(name, values))) };
}

test('Inicio presenta solo la proyección familiar, con escape, fechas válidas y estado vacío', () => {
  const h = setup('family', { familyHomeworkRead: true }, { daySummary });
  const html = h.home();
  assert.match(html, /Contenido y deberes/);
  assert.doesNotMatch(html, /mensajes y ERP|Estado de jornada/);
  assert.match(html, /<time datetime="2026-12-11">2026-12-11<\/time>/);
  assert.match(html, /Ciencias &lt;b&gt;/);
  assert.match(html, /Átomos &amp; moléculas/);
  assert.match(html, /&lt;img src=x&gt;/);
  assert.match(html, /Sin deberes publicados/);
  assert.doesNotMatch(html, /<img|incidencia|Borrador interno|Fecha inválida/);
  h.app.state.family.daySummary = [];
  assert.match(h.home(), /Todavía no hay contenido ni deberes publicados/);
});

test('El permiso de asistencia no concede deberes y la retirada del permiso oculta la proyección', () => {
  const caps = { familyAttendanceRead: true, familyHomeworkRead: true };
  const h = setup('family', caps, { daySummary });
  assert.match(h.home(), /Contenido y deberes/);
  h.app.isConnected = false;
  assert.doesNotMatch(h.home(), /Contenido y deberes|Ciencias/);
  h.app.isConnected = true;
  caps.familyHomeworkRead = false;
  assert.doesNotMatch(h.home(), /Contenido y deberes|Ciencias/);
  assert.match(h.attendance(), /Consultar asistencia/);
  caps.appointmentsOnly = true;
  caps.familyHomeworkRead = true;
  assert.match(h.home(), /Abrir tutorías/);
  assert.doesNotMatch(h.home(), /Contenido y deberes|Ciencias/);
  assert.doesNotMatch(setup('student', { familyHomeworkRead:true }, { daySummary }).home(), /Contenido y deberes|Ciencias/);
});

test('Dirección muestra C06 en un bloque separado de asistencia y escapa los nombres', () => {
  const data = { attendanceGrants: [{ ...grant, category:'C05', familyLabel:'Otra familia' }],
    homeworkGrants: [grant, { ...grant, granted:true, familyId:'f2' }, { ...grant, category:'C05', familyLabel:'Fila C05 excluida' }] };
  const h = setup('director', { familyHomeworkManage:true, familyAttendanceManage:true }, data);
  assert.match(h.home(), /Gestionar asistencia y deberes/);
  assert.match(h.attendance(), /family-attendance-grant/);
  assert.match(h.attendance(), /Autorizaciones de deberes/);
  assert.match(h.attendance(), /family-homework-grant/);
  assert.match(h.attendance(), /family-homework-revoke/);
  assert.match(h.attendance(), /Familia &lt;A&gt;/);
  assert.match(h.attendance(), /Estudiante &amp; A/);
  assert.equal((h.attendance().match(/name="confirmed" value="yes" required/g) || []).length, 3);
  assert.doesNotMatch(h.attendance(), /Fila C05 excluida|name="category"/);
  assert.doesNotMatch(setup('director', { familyAttendanceManage:true }, data).attendance(), /Autorizaciones de deberes|family-homework-/);
  assert.match(setup('director', { familyHomeworkManage:true }).attendance(), /No hay vínculos gestionables para deberes/);
});

test('C06 exige Dirección, permiso, confirmación y un vínculo vigente para ambos comandos', () => {
  const data = { homeworkGrants: [grant, { ...grant, granted:true, familyId:'f2' }],
    attendanceGrants: [{ ...grant, familyId:'f3' }] };
  const h = setup('director', { familyHomeworkManage:true, familyAttendanceManage:true }, data);
  assert.deepEqual(h.payload('family-homework-grant', {...grantFields, category:'C05'}),
    {centerId:'demo-campus',group:'4B',familyId:'f1',studentId:'s1',version:3});
  assert.deepEqual(h.payload('family-homework-revoke', {...grantFields, familyId:'f2'}),
    {centerId:'demo-campus',group:'4B',familyId:'f2',studentId:'s1',version:3});
  assert.equal(h.payload('family-homework-revoke'), null);
  for (const [field, value] of Object.entries({ centerId:'otro', group:'5A', studentId:'s2', familyId:'f3', version:'2', confirmed:'' })) {
    assert.equal(h.payload('family-homework-grant', { ...grantFields, [field]:value }), null, field);
  }
  assert.equal(setup('family', { familyHomeworkManage:true }, data).payload('family-homework-grant'), null);
  assert.equal(setup('director', { familyAttendanceManage:true }, data).payload('family-homework-grant'), null);
  assert.equal(h.payload('family-attendance-grant'), null);
  assert.equal(h.payload('family-attendance-grant', { ...grantFields, familyId:'f3' }).familyId, 'f3');
});
