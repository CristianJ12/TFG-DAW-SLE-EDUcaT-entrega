const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function harness() {
  const listeners = {};
  const root = { innerHTML: '' };
  const results = { innerHTML: '' };
  const input = { value: '', focus() { document.activeElement = this; } };
  const document = {
    activeElement: input,
    querySelector: selector => ({ '[data-app]': root, '[data-home-results]': results, '#home-subject': input }[selector] || null),
    addEventListener: (name, fn) => { listeners[name] = fn; }
  };
  let writes = 0;
  const window = { location: { hash: '#home' }, addEventListener() {}, confirm: () => true };
  const context = { window, document, console, localStorage: { getItem: () => null, setItem: () => { writes++; } }, FormData: class { constructor(form) { this.form = form; } get(key) { return this.form.values[key]; } } };
  for (const file of ['core.js', 'modules/academic.js', 'modules/lms.js']) vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context);
  const app = window.Edu;
  app.start();
  app.state.currentUserId = 'u-teacher';
  app.refresh();
  function filter(value) {
    input.value = value;
    const form = { dataset: { action: 'home-filter' }, values: { subject: value }, reportValidity: () => true };
    listeners.submit({ target: { closest: () => form }, preventDefault() {} });
  }
  function clear() {
    const button = { type: 'button', dataset: { action: 'home-clear' }, closest: () => null };
    listeners.click({ target: { closest: () => button } });
  }
  return { app, root, results, input, document, filter, clear, writes: () => writes };
}

test('Inicio docente muestra jornada y LMS propios sin sumar la sesión de tutoría', () => {
  const h = harness();
  assert.match(h.root.innerHTML, /Mi jornada/);
  assert.match(h.root.innerHTML, /2 sesiones pendientes/);
  assert.match(h.root.innerHTML, /09:00–09:50/);
  assert.match(h.root.innerHTML, /Laboratorio/);
  assert.doesNotMatch(h.root.innerHTML, /Lengua|10:00–10:50|href="#erp"/);
  assert.match(h.root.innerHTML, /Problemas de multiplicación/);
  assert.match(h.root.innerHTML, /href="#academic"/);
  h.app.state.academic.sessions[0].closed = true;
  h.app.refresh();
  assert.match(h.root.innerHTML, /Cerrada · solo consulta/);
  assert.match(h.root.innerHTML, /1 sesiones pendientes/);
});

test('Filtro por materia, vacío y limpieza conservan el control y su foco', () => {
  const h = harness();
  const shell = h.root.innerHTML;
  assert.match(shell, /for="home-subject"/);
  h.filter('  CIENCIAS  ');
  assert.match(h.results.innerHTML, /1 de 2 clases/);
  assert.match(h.results.innerHTML, /Ciencias/);
  assert.doesNotMatch(h.results.innerHTML, /Matemáticas/);
  assert.equal(h.document.activeElement, h.input);
  h.filter('no existe');
  assert.match(h.results.innerHTML, /No hay asignaturas que coincidan/);
  h.clear();
  assert.equal(h.input.value, '');
  assert.equal(h.document.activeElement, h.input);
  assert.match(h.results.innerHTML, /2 de 2 clases/);
  assert.equal(h.root.innerHTML, shell, 'el shell y el formulario no se reemplazan');
});

test('Consultar, filtrar y limpiar no muta datos ni persiste; vacíos defensivos', () => {
  const h = harness();
  const before = JSON.stringify(h.app.state);
  h.app.refresh(); h.filter('mates'); h.clear();
  assert.equal(JSON.stringify(h.app.state), before);
  assert.equal(h.writes(), 0);
  delete h.app.state.academic; delete h.app.state.lms;
  h.app.refresh();
  assert.match(h.root.innerHTML, /No hay clases asignadas/);
  assert.match(h.root.innerHTML, /No hay cursos asignados/);
  h.app.state.academic = { timetable: 'invalid', sessions: [] };
  h.app.refresh();
  assert.match(h.root.innerHTML, /No se puede mostrar la jornada/);
});
