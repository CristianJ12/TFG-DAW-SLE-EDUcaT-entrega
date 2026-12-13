const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../modules/coverage-demo.js'), 'utf8');
const head = { id: 'u-head', role: 'head' };
const tutor = { id: 'u-tutor', role: 'tutor' };
const session = { id: 'session-1', centerId: 'demo-campus', group: '3A', date: '2026-11-09', time: '09:00–09:50', closed: false };
const proposals = [{ ...session, subject: 'Matemáticas', status: 'AVAILABLE',
  candidates: [{ proposalId: 'ref:/1', name: 'Elegible', priority: 'Guardia verde', dayMinutes: 0, weekMinutes: 30 }] }];
const offer = { id: 'offer-1', sessionId: 'session-1', date: session.date, time: session.time, status: 'PENDING' };
const tick = () => new Promise(resolve => setImmediate(resolve));
function load(initial = tutor) {
  let actor = initial, page = 'home', html;
  const calls = [], reads = [], writes = [];
  const app = { isConnected: true, user: () => actor, get capabilities() { return { coverageIssuer: actor?.role === 'head', coverageRecipient: actor?.role === 'tutor' }; }, esc: s => String(s),
    state: { academic: { sessions: [session] } }, refresh() { html = app.coverageDemo.renderConnected(page); },
    coverageTransport: {
      read(role) { calls.push(['GET', role]); return reads.shift()(); },
      write(role, payload) { calls.push(['POST', role, JSON.parse(JSON.stringify(payload))]); return writes.shift()(); }
    }
  };
  const window = { Edu: app, document: { getElementById: () => null } };
  vm.runInNewContext(source, { window, queueMicrotask, FormData: class { constructor(form) { this.form = form; } get(key) { return this.form[key]; } } });
  return { app, calls, html: () => html, render: app.refresh, read(status, offers) { reads.push(async () => ({ status, body: { offers, sessions: proposals } })); },
    deferred() { let resolve; const pending = new Promise(done => { resolve = done; }); reads.push(() => pending); return resolve; },
    write(status, sessions) { writes.push(async () => {
      if (sessions) app.state.academic.sessions = sessions;
      return status;
    }); }, identity(value) { app.coverageDemo.resetConnected(); actor = value; app.refresh(); },
    page(value) { page = value; app.refresh(); }, act(name, element) { return app.coverageDemo.actions[name](element); } };
}

test('current server gate opens the right panel and a command re-reads projection and timetable', async () => {
  const ui = load();
  const complete = ui.deferred();
  ui.render();
  assert.doesNotMatch(ui.html(), /coverage-live-respond/);
  await ui.act('coverage-live-respond', { dataset: { offerId: 'offer-1', decision: 'ACCEPTED' } });
  assert.deepEqual(ui.calls, [['GET', 'recipient']]);
  complete({ status: 200, body: { offers: [offer] } }); await tick();
  assert.match(ui.html(), /Estado: Pendiente/);
  ui.write(200, [{ ...session, teacherId: 'u-tutor', time: '10:00–10:50' }]);
  ui.read(200, [{ ...offer, status: 'ACCEPTED' }]);
  await ui.act('coverage-live-respond', { dataset: { offerId: 'offer-1', decision: 'ACCEPTED', extra: 'ignored' } });
  assert.match(ui.html(), /Estado: Aceptada/);
  assert.match(ui.html(), /Horario actual<\/h3><ul><li>2026-11-09 · 10:00–10:50 · Abierta/);
  assert.doesNotMatch(ui.html(), /coverage-live-respond/);
  assert.deepEqual(ui.calls, [['GET', 'recipient'], ['POST', 'recipient', { offerId: 'offer-1', decision: 'ACCEPTED' }], ['GET', 'recipient']]);

  ui.read(200, [{ ...offer, status: 'REJECTED', schedule: { status: 'UNAVAILABLE', assignedToRecipient: false } }]);
  ui.app.state.academic.sessions = [{ ...session }];
  delete ui.app.state.academic.sessions[0].centerId; // Legacy fixture rows omit the center field.
  ui.identity(head); await tick();
  assert.match(ui.html(), /Estado: Rechazada/);
  assert.match(ui.html(), /Sesión actual: No disponible/);
  assert.doesNotMatch(ui.html(), /coverage-live-respond/);
  ui.write(200); ui.read(200, [{ ...offer, id: 'offer-2', schedule: { status: 'OPEN', date: session.date, time: session.time, assignedToRecipient: false } }]);
  await ui.act('coverage-live-offer', { sessionId: 'session-1', proposalId: 'ref:/1', teacherId: 'ignored' });
  assert.deepEqual(ui.calls.slice(-2), [['POST', 'head', { sessionId: 'session-1', proposalId: 'ref:/1' }], ['GET', 'head']]);
  assert.match(ui.html(), /Sesión actual: Abierta · 2026-11-09 · 09:00–09:50/);
  assert.match(ui.html(), /Oferta confirmada/);
});

test('401/403, navigation and stale same-identity results never restore controls', async () => {
  for (const status of [401, 403]) {
    const ui = load(); ui.read(status); ui.render(); await tick();
    assert.equal(ui.html(), '');
    await ui.act('coverage-live-respond', { dataset: { offerId: 'offer-1', decision: 'REJECTED' } });
    assert.deepEqual(ui.calls, [['GET', 'recipient']]);
  }
  const ui = load(); const stale = ui.deferred(); ui.render(); await tick();
  ui.identity(null); ui.read(403); ui.identity(tutor); await tick();
  stale({ status: 200, body: { offers: [offer] } }); await tick();
  assert.equal(ui.html(), '');
  ui.page('profile'); ui.read(200, [offer]); ui.page('home'); await tick();
  assert.match(ui.html(), /coverage-live-respond/);
  ui.page('profile'); assert.equal(ui.html(), '');
});

test('a rejected command or failed confirmation does not claim success or change the projected answer', async () => {
  const ui = load(); ui.read(200, [offer]); ui.render(); await tick();
  const response = { dataset: { offerId: 'offer-1', decision: 'REJECTED' } };
  ui.write(409); ui.read(200, [offer]); await ui.act('coverage-live-respond', response);
  assert.match(ui.html(), /role="alert"/);
  assert.match(ui.html(), /Estado: Pendiente/);
  assert.doesNotMatch(ui.html(), /Respuesta confirmada/);
  ui.write(200); ui.read(503); await ui.act('coverage-live-respond', response);
  assert.match(ui.html(), /No se pudo verificar el resultado/);
  assert.doesNotMatch(ui.html(), /Respuesta confirmada|coverage-live-respond/);
});
