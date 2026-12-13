const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const { runInNewContext } = require('node:vm');
const path = require('node:path');

const build = path.join(__dirname, '..', 'build.cjs');
const head = { id: 'u-head', role: 'head', name: 'Jefatura', group: '3A' };
const tutor = { id: 'u-tutor', role: 'tutor', name: 'Docente', group: '3A' };
function load() {
  const html = execFileSync(process.execPath, [build, '--coverage-demo'], { encoding: 'utf8' });
  const location = { hash: '#academic' };
  const root = { innerHTML: '' };
  let focused;
  const listeners = {};
  const document = { querySelector: key => key === '[data-app]' ? root : null,
    addEventListener: (name, handler) => { listeners[name] = handler; },
    getElementById: id => ({ focus() { focused = id; } }) };
  const window = { location, document, addEventListener() {} };
  const localStorage = { getItem: () => null, setItem() { assert.fail('Unexpected storage write'); } };
  runInNewContext(html.match(/<script>([\s\S]*)<\/script>/)[1], { window, document, localStorage,
    fetch() { assert.fail('Unexpected network request'); }, FormData: class { constructor(form) { this.form = form; } get(key) { return this.form[key]; } } });
  const app = window.Edu;
  // Use the SPA's already registered actions via the actual click/submit delegates.
  const profiles = app.people.slice();
  function actor(user, hash = '#academic') {
    const profile = profiles.find(row => row.id === user.id) || user;
    app.setIdentity(profile, profiles.filter(row => row.id !== profile.id));
    location.hash = hash;
    app.refresh();
  }
  function submit(action, fields) {
    const page = { ...fields, dataset: { action }, closest: () => page, reportValidity: () => true };
    listeners.submit({ target: page, preventDefault() {} });
  }
  function click(action, fields) {
    const button = { dataset: { action, ...fields }, closest: () => null };
    listeners.click({ target: { closest: selector => selector === '[data-action]' ? button : null } });
  }
  return { actor, submit, click, refresh: app.refresh, html: () => root.innerHTML, focused: () => focused };
}

test('isolated SPA demo offers two synthetic sessions and only the recipient can resolve them', () => {
  const ui = load();
  ui.actor(head);
  assert.match(ui.html(), /Autorización de demo local/);
  assert.match(ui.html(), /<label[^>]*>Sesión sintética<select/);
  for (const id of ['demo-slot-1', 'demo-slot-2']) ui.submit('coverage-demo-offer', { sessionId: id, teacherId: 'u-tutor' });
  assert.match(ui.html(), /Oferta simulada registrada/);
  assert.match(ui.html(), /Ofertas emitidas/);
  assert.equal((ui.html().match(/Estado: Pendiente/g) || []).length, 2);
  assert.doesNotMatch(ui.html(), /data-action="coverage-demo-respond"/);
  ui.actor(tutor);
  assert.equal((ui.html().match(/Estado: Pendiente/g) || []).length, 2);
  assert.match(ui.html(), /<button[^>]*type="button"[^>]*data-action="coverage-demo-respond"/);
  ui.click('coverage-demo-respond', { offerId: 'demo-offer-1', decision: 'ACCEPTED' });
  assert.equal(ui.focused(), 'coverage-demo-heading');
  ui.click('coverage-demo-respond', { offerId: 'demo-offer-2', decision: 'REJECTED' });
  assert.match(ui.html(), /Estado: Aceptada/);
  assert.match(ui.html(), /Estado: Rechazada/);
  assert.match(ui.html(), /09:00 · Asignada al docente demo/);
  assert.match(ui.html(), /10:00 · Sin cambio de asignación/);
  assert.doesNotMatch(ui.html(), /data-action="coverage-demo-respond"|Ofertas emitidas/);
  ui.actor(head);
  assert.match(ui.html(), /Estado: Aceptada/);
  assert.match(ui.html(), /Estado: Rechazada/);
  assert.match(ui.html(), /Sesión actual: Abierta · 2026-12-09 · 09:00 · Asignada al docente demo/);
  assert.match(ui.html(), /Sesión actual: Abierta · 2026-12-09 · 10:00 · Sin asignar al destinatario/);
  assert.doesNotMatch(ui.html(), /data-action="coverage-demo-respond"/);
});

test('refused commands leave projection unchanged and never show a success message', () => {
  const ui = load();
  ui.actor({ ...head, id: 'other-head' });
  assert.doesNotMatch(ui.html(), /Autorización de demo local/);
  ui.submit('coverage-demo-offer', { sessionId: 'demo-slot-1', teacherId: 'u-tutor' });
  ui.actor(head, '#home');
  ui.submit('coverage-demo-offer', { sessionId: 'demo-slot-1', teacherId: 'u-tutor' });
  ui.actor(head);
  ui.submit('coverage-demo-offer', { sessionId: 'demo-slot-1', teacherId: 'real-person' });
  ui.refresh();
  assert.match(ui.html(), /role="alert"[^>]*>No se pudo registrar la oferta simulada/);
  assert.doesNotMatch(ui.html(), /Oferta simulada registrada/);
  ui.actor(tutor);
  assert.match(ui.html(), /No hay ofertas simuladas/);
  ui.actor(head);
  ui.submit('coverage-demo-offer', { sessionId: 'demo-slot-1', teacherId: 'u-tutor' });
  ui.actor(tutor);
  ui.click('coverage-demo-respond', { offerId: 'demo-offer-1', decision: 'PENDING' });
  ui.refresh();
  assert.match(ui.html(), /Estado: Pendiente/);
  assert.match(ui.html(), /role="alert"[^>]*>No se pudo registrar la respuesta simulada/);
  ui.click('coverage-demo-respond', { offerId: 'demo-offer-1', decision: 'REJECTED' });
  ui.click('coverage-demo-respond', { offerId: 'demo-offer-1', decision: 'ACCEPTED' });
  ui.refresh();
  assert.match(ui.html(), /Estado: Rechazada/);
  assert.match(ui.html(), /Sin cambio de asignación/);
  assert.match(ui.html(), /role="alert"[^>]*>No se pudo registrar la respuesta simulada/);
  assert.doesNotMatch(ui.html(), /Respuesta simulada registrada/);
});

test('demo build cannot emit a connected artifact', () => {
  const result = spawnSync(process.execPath, [build, '--coverage-demo', '--connected'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, '--coverage-demo cannot be used with --connected.\n');
});
