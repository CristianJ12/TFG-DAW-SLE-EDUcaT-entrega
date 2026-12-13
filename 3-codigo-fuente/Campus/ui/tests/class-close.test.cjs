'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const app = { user: () => ({ id: 'teacher' }), state: { academic: {} }, esc: String };
vm.runInNewContext(fs.readFileSync(require.resolve('../modules/class-close.js'), 'utf8'), { window: { Edu: app } });
const { nextClass, verify, render } = app.classClose;
const current = { id: '1', group: '3A', teacherId: 'teacher', date: '2026-11-09', time: '09:00–09:50', closed: true };
const after = { ...current, id: '2', closed: false, time: '10:00–10:50' };
const scope = { date: current.date, sessionId: current.id, group: current.group };

test('La siguiente clase es la primera abierta del docente en el mismo día y grupo', () => {
  const unrelated = [{ teacherId: 'other' }, { date: '2026-11-10' }, { group: '3B' }, { closed: true },
    { time: '09:15–09:40' }].map((fields, i) => ({ ...after, id: String(10+i), ...fields }));
  assert.equal(nextClass(current, unrelated), null);
  const last = { ...after, id: '3', time: '11:20–12:10' };
  assert.equal(nextClass(current, [last, ...unrelated, after]), after);
});

test('El horario ambiguo o incompleto no sugiere un inicio', () => {
  assert.equal(nextClass(current, [after, { ...after, id: '3' }]), null);
  assert.equal(nextClass(current, [after, { ...after, id: '3', time: 'sin hora' }]), null);
  assert.equal(nextClass({ ...current, time: '25:01–25:20' }, [after]), null);
});

test('Un cierre solo se confirma si coinciden profesor, sesión, fecha, grupo y campos', () => {
  const row = { ...current, lesson: 'Sumas', homework: 'Ficha' };
  const check = (...sessions) => verify({ user: app.user(), state: { academic: { sessions } } }, scope,
    { covered: row.lesson, homework: row.homework });
  check(row);
  assert.throws(() => check(row, row));
  for (const change of [{ id: '3' }, { teacherId: 'other' }, { closed: false }, { date: '' }, { group: '3B' },
    { lesson: '' }, { homework: '' }]) assert.throws(() => check({ ...row, ...change }));
});

test('El formulario de cierre requiere lista confirmada y sesión abierta', () => {
  assert.equal(render(scope, after), '');
  const rollCall = { readyToContinue: true };
  assert.equal(render(scope, { ...current, rollCall }), '');
  assert.match(render(scope, { ...after, rollCall }), /Contenido impartido/);
});

test('La jornada nominal salta al primer grupo posterior de ese docente y centro', () => {
  const first = { ...current, centerId: '37' };
  const next = { ...after, centerId: '37', group: '4B' };
  const foreign = { ...next, id: 'foreign', centerId: '38', time: '09:50–10:15' };
  assert.equal(nextClass(first, [foreign, next]), next);
  assert.equal(nextClass(first, [foreign]), null);
});
