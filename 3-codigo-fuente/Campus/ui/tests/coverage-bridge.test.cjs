const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dir = path.join(__dirname, '..');
const tick = () => new Promise(resolve => setImmediate(resolve));
const response = (status, body) => ({ status, ok: status >= 200 && status < 300, json: async () => body });
const person = role => ({ id: role === 'head' ? 'u-head' : 'u-tutor', name: role, label: role, role, group: '3A' });
const session = { id: 'session-1', centerId: 'demo-campus', group: '3A', date: '2026-11-09', time: '09:00–09:50', closed: false };
const proposals = [{ ...session, subject: 'Matemáticas', status: 'AVAILABLE',
  candidates: [{ proposalId: 'ref:/1', name: 'Elegible', priority: 'Guardia verde', dayMinutes: 0, weekMinutes: 30 }] }];
const offer = { id: 'offer-first', sessionId: 'session-1', date: session.date, time: session.time, status: 'PENDING' };
const bootstrap = (role, sessionRow = session) => ({ user: person(role), today: session.date, capabilities: { coverageIssuer: role === 'head', coverageRecipient: role === 'tutor' }, state: { academic: { sessions: [sessionRow] } } });
function load(fetch) {
  const listeners = {};
  const root = { innerHTML: '' };
  const focused = [];
  const window = { location: { hash: '#home' }, addEventListener: (key, fn) => { listeners[key] = fn; } };
  const document = { querySelector: key => key === '[data-app]' ? root : null,
    getElementById: id => id === 'coverage-live-title' ? { focus: () => focused.push(id) } : null,
    addEventListener: (key, fn) => { listeners[key] = fn; } };
  window.document = document;
  const context = { window, document, fetch, queueMicrotask, Headers, URLSearchParams,
    crypto: { randomUUID: () => '81231622-06c8-4432-8ab6-553ea58df907' },
    FormData: class { constructor(form) { this.form = form; } get(key) { return this.form.values[key]; } },
    EventSource: class { addEventListener() {} close() {} }, setInterval: () => 1, clearInterval() {} };
  for (const file of ['core.js', 'modules/coverage-demo.js', 'modules/academic.js', 'modules/attendance-p0.js', 'connected.js'])
    vm.runInNewContext(fs.readFileSync(path.join(dir, file), 'utf8'), context, { filename: file });
  function click(action, extra = {}) {
    const button = { dataset: { action, ...extra }, closest: () => null };
    listeners.click({ target: { closest: key => key === '[data-action]' ? button : null } });
  }
  function submit(action, values) {
    const form = { dataset: { action }, values, closest: () => form, reportValidity: () => true };
    listeners.submit({ target: form, preventDefault() {} });
  }
  window.Edu.start(true);
  return { app: window.Edu, root, window, click, submit, focused,
    page(hash) { window.location.hash = hash; listeners.hashchange(); } };
}
function support(url) {
  if (url === '/api/auth/demo') return response(200, { enabled: false });
  if (url === '/api/auth/csrf') return response(200, { token: 'csrf-demo', headerName: 'X-CSRF-TOKEN' });
  if (url === '/api/notifications') return response(200, []);
  throw Error(`Unexpected request: ${url}`);
}

test('P0 mounts private recipient coverage at home and uses the existing CSRF command transport', async () => {
  let answered = false;
  const calls = [];
  const ui = load(async (url, opts = {}) => {
    calls.push([url, opts]);
    if (url === '/api/bootstrap') return response(200, bootstrap('tutor'));
    if (url === '/api/academic/coverage-offers') return response(200, { sessions: proposals, offers: [{ ...offer, status: answered ? 'ACCEPTED' : 'PENDING' }] });
    if (url === '/api/commands/academic-coverage-respond') { answered = true; return response(200, bootstrap('tutor', { ...session, teacherId: 'u-tutor' })); }
    return support(url);
  });
  await tick();
  assert.match(ui.root.innerHTML, /coverage-live-respond/);
  ui.click('coverage-live-respond', { offerId: 'offer-first', decision: 'ACCEPTED', extra: 'ignored' });
  await tick();
  const writes = calls.filter(([url]) => url.includes('/commands/'));
  assert.equal(writes.length, 1);
  const [[, request]] = writes;
  assert.equal(request.credentials, 'same-origin');
  assert.equal(request.headers.get('X-CSRF-TOKEN'), 'csrf-demo');
  assert.equal(request.headers.get('X-Command-Id'), '81231622-06c8-4432-8ab6-553ea58df907');
  assert.deepEqual(JSON.parse(request.body), { offerId: 'offer-first', decision: 'ACCEPTED' });
  assert.equal(calls.filter(([url, opts]) => url === '/api/academic/coverage-offers' && opts.cache === 'no-store').length, 2);
  assert.match(ui.root.innerHTML, /Respuesta confirmada/);
  assert.match(ui.root.innerHTML, /Horario actual<\/h3><ul><li>2026-11-09 · 09:00–09:50 · Abierta/);
  assert.doesNotMatch(ui.root.innerHTML, /coverage-live-respond|href="#academic"/);
});

test('P0 Jefatura uses only issued, uses the proposed candidate, and hides private actions on denial', async () => {
  let status = 200, issued = false;
  const writes = [];
  const ui = load(async (url, opts = {}) => {
    if (url === '/api/bootstrap') return response(200, bootstrap('head'));
    if (url === '/api/academic/coverage-offers/issued') return response(status, { sessions: proposals, offers: issued ? [{ ...offer, schedule: { status: 'OPEN', date: session.date, time: session.time, assignedToRecipient: false } }] : [] });
    if (url === '/api/commands/academic-coverage-offer') { writes.push(JSON.parse(opts.body)); issued = true; return response(200, bootstrap('head')); }
    return support(url);
  });
  await tick(); assert.match(ui.root.innerHTML, /coverage-live-offer/);
  ui.submit('coverage-live-offer', { sessionId: 'session-1', proposalId: 'ref:/1', teacherId: 'ignored' }); await tick();
  assert.deepEqual(writes, [{ sessionId: 'session-1', proposalId: 'ref:/1' }]);
  assert.match(ui.root.innerHTML, /Oferta confirmada/);
  status = 403;
  ui.click('coverage-live-refresh'); await tick();
  assert.doesNotMatch(ui.root.innerHTML, /coverage-live-|Ofertas emitidas/);
});

test('Inicio Jefatura shows one escaped acceptance notice from the current issued offer only', async () => {
  const schedule = { status: 'OPEN', date: offer.date, time: offer.time, assignedToRecipient: true };
  const accepted = { ...offer, status: 'ACCEPTED', schedule, acceptance: { teacherName: 'Docente <3A>', subject: 'Ciencias & Arte' } };
  let outcome = response(200, { sessions: proposals, offers: [accepted] });
  const calls = [];
  const ui = load(async (url, opts = {}) => {
    calls.push([url, opts.method || 'GET']);
    if (url === '/api/bootstrap') return response(200, bootstrap('head'));
    if (url === '/api/academic/coverage-offers/issued') return outcome;
    if (url === '/api/notifications') return response(200, [{ id: 'existing', userId: 'u-head', title: 'Cobertura aceptada', body: 'Solo en bandeja', read: false }]);
    return support(url);
  });
  await tick();
  const heading = /<h4>Cobertura aceptada<\/h4>/g;
  assert.match(ui.root.innerHTML, /Estado: Aceptada/);
  assert.equal([...ui.root.innerHTML.matchAll(heading)].length, 1);
  assert.ok(ui.root.innerHTML.includes('<h4>Cobertura aceptada</h4><p>Docente &lt;3A&gt; · Ciencias &amp; Arte · 2026-11-09 · 09:00–09:50</p>'));
  ui.page('#notifications');
  assert.equal([...ui.root.innerHTML.matchAll(/<h2>Cobertura aceptada /g)].length, 1);
  assert.doesNotMatch(ui.root.innerHTML, heading);
  ui.page('#home'); await tick();
  for (const row of [
    { ...accepted, status: 'PENDING' }, { ...accepted, status: 'REJECTED' },
    { ...accepted, acceptance: undefined }, { ...accepted, acceptance: { ...accepted.acceptance, subject: ' ' } },
    { ...accepted, schedule: { ...schedule, assignedToRecipient: false } },
    { ...accepted, schedule: { ...schedule, date: '2026-11-10' } },
    { ...accepted, schedule: { status: 'UNAVAILABLE', assignedToRecipient: true } }
  ]) {
    outcome = response(200, { sessions: proposals, offers: [row] });
    ui.click('coverage-live-refresh'); await tick();
    assert.doesNotMatch(ui.root.innerHTML, heading);
    assert.match(ui.root.innerHTML, new RegExp(`Estado: ${{ PENDING: 'Pendiente', REJECTED: 'Rechazada', ACCEPTED: 'Aceptada' }[row.status]}`));
    assert.equal(ui.focused.at(-1), 'coverage-live-title');
  }
  outcome = response(200, { sessions: proposals, offers: [accepted] });
  ui.click('coverage-live-refresh'); await tick();
  assert.equal([...ui.root.innerHTML.matchAll(heading)].length, 1);
  let finish;
  outcome = new Promise(resolve => { finish = resolve; });
  ui.click('coverage-live-refresh');
  assert.doesNotMatch(ui.root.innerHTML, heading);
  ui.page('#profile');
  finish(response(200, { sessions: proposals, offers: [accepted] })); await tick();
  assert.doesNotMatch(ui.root.innerHTML, heading);
  assert.ok(calls.every(([, method]) => method === 'GET'));

  const tutor = load(async url => {
    if (url === '/api/bootstrap') return response(200, bootstrap('tutor'));
    if (url === '/api/academic/coverage-offers') return response(200, { sessions: proposals, offers: [accepted] });
    return support(url);
  });
  await tick();
  assert.match(tutor.root.innerHTML, /Estado: Aceptada/);
  assert.doesNotMatch(tutor.root.innerHTML, heading);
});

test('P0 discards a late GET after logging out and handles a fresh 401 as session expiry', async () => {
  let finish;
  const pending = new Promise(resolve => { finish = resolve; });
  let outcome = pending;
  const fetch = async url => {
    if (url === '/api/bootstrap') return response(200, bootstrap('tutor'));
    if (url === '/api/academic/coverage-offers') return outcome;
    if (url === '/api/auth/logout') return response(200, {});
    return support(url);
  };
  const ui = load(fetch); await tick();
  assert.doesNotMatch(ui.root.innerHTML, /coverage-live-/);
  ui.click('logout'); await tick();
  finish(response(200, { sessions: proposals, offers: [offer] })); await tick();
  assert.doesNotMatch(ui.root.innerHTML, /coverage-live-/);
  assert.equal(ui.app.user(), null);
  outcome = Promise.resolve(response(401, {}));
  const expired = load(fetch); await tick();
  assert.equal(expired.app.user(), null);
  assert.doesNotMatch(expired.root.innerHTML, /coverage-live-/);
});
