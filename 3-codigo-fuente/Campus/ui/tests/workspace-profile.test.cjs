'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function harness(options = {}) {
  const listeners = {}, root = { innerHTML: '' }, status = { textContent: '', setAttribute() {} }, fieldset = { disabled: false }, profileForm = { setAttribute() {} };
  let disclosures = [];
  const win = { location: { hash: '#workspace' }, addEventListener(name, callback) { listeners['window:' + name] = callback; }, confirm: () => true };
  const document = { querySelector: selector => selector === '[data-app]' ? root : selector === '[data-profile-state]' ? status : selector === '[data-profile-fields]' ? fieldset : selector === '[data-profile-form]' ? profileForm : null, addEventListener(name, callback) { listeners[name] = callback; }, visibilityState: 'visible' };
  document.querySelectorAll = () => disclosures;
  let saved = options.saved || null, writes = 0;
  const context = { window: win, document, console, localStorage: { getItem: () => saved, setItem(_key, value) { if (options.failSave) throw Error('unavailable'); writes++; saved = value; } }, FormData: class { constructor(form) { this.values = form.values || {}; } get(key) { return this.values[key] ?? null; } entries() { return Object.entries(this.values)[Symbol.iterator](); } }, Headers, URLSearchParams, crypto: { randomUUID: () => 'profile-command-test' }, fetch: options.fetch, EventSource: class { addEventListener() {} close() {} }, setInterval: callback => { listeners.interval = callback; return 1; }, clearInterval() {} };
  context.FileReader = options.FileReader; context.Image = options.Image;
  for (const name of ['core.js', 'modules/academic.js', 'modules/lms.js', 'modules/workspace.js', 'modules/profile.js', ...(options.connected ? ['connected.js'] : [])]) vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', name), 'utf8'), context);
  const app = win.Edu;
  app.start(!!options.connected);
  if (!options.connected) { app.state.currentUserId = options.actor || 'u-teacher'; win.location.hash = '#workspace'; app.refresh(); }
  function submit(action, values) { const form = { tagName: 'FORM', dataset: { action }, values, reportValidity: () => true }; listeners.submit({ target: { closest: () => form }, preventDefault() {} }); return form; }
  function action(name, data) { const button = { type: 'button', dataset: { action: name, ...data }, closest: () => null }; listeners.click({ target: { closest: () => button }, preventDefault() {} }); }
  return { app, win, root, status, fieldset, listeners, submit, action, setDetails: values => { disclosures = values; }, saved: () => saved, writes: () => writes };
}
const profile = { displayName: 'Mateo Docente', email: 'mateo@educat.example', phone: '+34 600 000 101', locale: 'es', bio: 'Material de ejemplo.', avatarDataUrl: '' };

test('Mi aula usa asignaciones propias, fichas enriquecidas y consulta sin modificar asistencia', () => {
  const h = harness(); const before = JSON.stringify(h.app.state);
  assert.match(h.root.innerHTML, /Lucía Vega|Daniel Ríos|Nora Vidal/);
  assert.match(h.root.innerHTML, /Clara Romero/); assert.match(h.root.innerHTML, /Evaluación 1/);
  h.action('workspace-section', { section: 'schedule' });
  assert.match(h.root.innerHTML, /09:00–09:50|11:20–12:10/); assert.match(h.root.innerHTML, /10:50–11:20/);
  assert.doesNotMatch(h.root.innerHTML, /10:00–10:50/);
  assert.equal(JSON.stringify(h.app.state), before); assert.equal(h.writes(), 0);
  h.app.state.currentUserId = 'u-head'; h.app.refresh();
  assert.doesNotMatch(h.root.innerHTML, /09:00–09:50/);
});

test('libros propios contienen capítulos originales, recursos estándar/adaptados y contenido escapado', () => {
  const h = harness(); h.action('workspace-section', { section: 'books' });
  assert.match(h.root.innerHTML, /Números en el barrio/); assert.match(h.root.innerHTML, /El patio es un ecosistema/);
  assert.match(h.root.innerHTML, /cuatro cajas con seis manzanas/); assert.match(h.root.innerHTML, /Divisiones paso a paso/);
  assert.doesNotMatch(h.root.innerHTML, /diagnóstico|Lucía Vega.*Ejercicio adaptado/);
  h.app.state.lms.materials[0].body = '<script>unsafe()</script>'; h.app.refresh();
  assert.match(h.root.innerHTML, /&lt;script&gt;unsafe\(\)&lt;\/script&gt;/);
  h.app.state.currentUserId = 'u-family'; h.app.refresh(); assert.equal(h.win.location.hash, '#home');
});

test('perfil propio persiste, restaura tras recarga y no convierte datos personales en permisos', () => {
  const h = harness(); h.win.location.hash = '#profile'; h.app.refresh();
  assert.match(h.root.innerHTML, /Mi perfil/); assert.match(h.root.innerHTML, /Cambiar cuenta de demostración/);
  h.submit('profile-update', { ...profile, role: 'admin', group: '9Z', userId: 'u-admin' });
  assert.equal(h.app.user().name, profile.displayName); assert.equal(h.app.user().role, 'teacher'); assert.equal(h.app.user().id, 'u-teacher');
  assert.equal(h.app.state.profiles['u-teacher'].group, undefined); assert.equal(h.app.hasPendingEdits(), false);
  const reloaded = harness({ saved: h.saved() }); assert.equal(reloaded.app.user().name, profile.displayName);
});

test('perfil rechaza valores inválidos y fallo de almacenamiento conserva borrador sin falso guardado', () => {
  const h = harness({ failSave: true }); const initial = JSON.stringify(h.app.state.profiles);
  h.submit('profile-update', { ...profile, email: 'not-an-email' });
  assert.equal(JSON.stringify(h.app.state.profiles), initial); assert.match(h.status.textContent, /correo válido/);
  h.submit('profile-update', profile);
  assert.equal(JSON.stringify(h.app.state.profiles), initial); assert.equal(h.app.hasPendingEdits(), true);
  assert.match(h.status.textContent, /No se ha guardado/);
  h.win.location.hash = '#profile'; h.app.refresh(); assert.match(h.root.innerHTML, /Mateo Docente/);
});

const response = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const actor = { id: 'u-teacher', name: 'Mateo Soler', role: 'teacher', label: 'Profesorado', group: '3A' };
function bootstrapResult(withWorkspace = true) { return { user: actor, people: [], students: [], today: '2026-11-09', state: { alerts: [], counters: {}, profile: { userId: actor.id, ...profile }, ...(withWorkspace ? { workspace: { teacherId: actor.id, academicYear: '2026/2027', students: [], teachers: [], timetable: [], books: [], courses: [], materials: [] } } : {}) }, capabilities: {} }; }
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

test('connected sin workspace informa error y no inventa alumnado ni libros locales', async () => {
  const h = harness({ connected: true, fetch: async url => url === '/api/bootstrap' ? response(bootstrapResult(false)) : response([]) });
  await tick(); h.win.location.hash = '#workspace'; h.app.refresh();
  assert.match(h.root.innerHTML, /No se ha podido cargar tu aula/);
  assert.doesNotMatch(h.root.innerHTML, /Números en el barrio|Lucía Vega/);
});

test('connected protege edición frente al refresco y sólo envía seis campos; error mantiene borrador', async () => {
  const calls = []; let reject = true;
  const h = harness({ connected: true, fetch: async (url, options = {}) => { calls.push([url, options]); if (url === '/api/auth/csrf') return response({ token: 'csrf' }); if (url === '/api/bootstrap') return response(bootstrapResult()); if (url === '/api/commands/profile-update') return reject ? response({ message: 'No se pudo guardar.' }, 409) : response(bootstrapResult()); return response([]); } });
  await tick(); h.win.location.hash = '#profile'; h.app.refresh();
  const form = { values: { ...profile, bio: 'Borrador sin perder' } };
  h.listeners.input({ target: { name: 'bio', value: 'Borrador sin perder', closest: () => form } });
  const before = calls.filter(([url]) => url === '/api/bootstrap').length;
  h.listeners.interval(); await tick();
  assert.equal(calls.filter(([url]) => url === '/api/bootstrap').length, before);
  h.submit('profile-update', { ...profile, bio: 'Borrador sin perder', role: 'admin', photo: 'untrusted' }); await tick();
  assert.equal(h.app.hasPendingEdits(), true);
  const command = calls.find(([url]) => url === '/api/commands/profile-update');
  assert.deepEqual(Object.keys(JSON.parse(command[1].body)).sort(), Object.keys(profile).sort());
  assert.equal(command[1].headers.get('X-CSRF-TOKEN'), 'csrf');
  reject = false; h.submit('profile-update', profile); await tick(); assert.equal(h.app.hasPendingEdits(), false);
});

test('una respuesta de refresco en vuelo no reemplaza un perfil que empezó a editarse después', async () => {
  let requests = 0, complete;
  const h = harness({ connected: true, fetch: async url => {
    if (url === '/api/bootstrap') {
      if (++requests === 1) return response(bootstrapResult());
      return new Promise(resolve => { complete = () => resolve(response(bootstrapResult())); });
    }
    return response([]);
  } });
  await tick(); h.win.location.hash = '#profile'; h.app.refresh();
  h.listeners.interval(); await tick(); assert.equal(typeof complete, 'function');
  h.listeners.input({ target: { name: 'bio', value: 'Edición en curso', closest: () => ({}) } });
  const editingDOM = h.root.innerHTML;
  complete(); await tick();
  assert.equal(h.root.innerHTML, editingDOM);
  assert.equal(h.app.hasPendingEdits(), true);
});

test('un guardado lento bloquea la edición y libera el formulario al recibir la respuesta', async () => {
  let complete;
  const h = harness({ connected: true, fetch: async (url, options) => {
    if (url === '/api/bootstrap') return response(bootstrapResult());
    if (url === '/api/auth/csrf') return response({ token: 'csrf' });
    if (url === '/api/commands/profile-update') return new Promise(resolve => { complete = () => resolve(response(bootstrapResult())); });
    return response([]);
  } });
  await tick(); h.win.location.hash = '#profile'; h.app.refresh();
  h.submit('profile-update', profile); await tick();
  assert.equal(h.fieldset.disabled, true);
  h.listeners.input({ target: { name: 'bio', value: 'No debe entrar durante bloqueo', closest: () => ({}) } });
  h.action('profile-discard'); h.app.refresh();
  assert.match(h.root.innerHTML, /data-profile-fields disabled/);
  assert.doesNotMatch(h.root.innerHTML, /No debe entrar durante bloqueo/);
  complete(); await tick();
  assert.equal(h.fieldset.disabled, false); assert.equal(h.app.hasPendingEdits(), false);
});

test('descartar o quitar foto invalida callbacks diferidos de FileReader e Image', () => {
  const readers = [], images = [];
  class DeferredReader { constructor() { readers.push(this); this.result = 'data:image/png;base64,aGVsbG8='; } readAsDataURL() {} }
  class DeferredImage { constructor() { images.push(this); this.naturalWidth = 32; this.naturalHeight = 32; } }
  const h = harness({ FileReader: DeferredReader, Image: DeferredImage });
  h.win.location.hash = '#profile'; h.app.refresh();
  const choose = () => h.listeners.change({ target: { name: 'photo', matches: () => true, files: [{ type: 'image/png', size: 5 }] } });
  choose(); assert.equal(h.app.hasPendingEdits(), true);
  h.action('profile-discard'); readers[0].onload();
  assert.equal(images.length, 0); assert.equal(h.app.hasPendingEdits(), false);
  choose(); readers[1].onload(); assert.equal(images.length, 1);
  h.action('profile-remove-photo'); images[0].onload(); h.app.refresh();
  assert.doesNotMatch(h.root.innerHTML, /src="data:image/);
  assert.match(h.root.innerHTML, /name="avatarDataUrl" value=""/);
  h.action('profile-discard'); assert.equal(h.app.hasPendingEdits(), false);
});

test('refresh conserva fichas y capítulos abiertos o cerrados por cuenta sin mutar datos; logout limpia', () => {
  const h = harness(); const before = JSON.stringify(h.app.state);
  const disclosure = (key, open, actor = 'u-teacher') => ({ dataset: { workspaceDetail: key, workspaceActor: actor }, open, isConnected: true });
  h.listeners.toggle({ target: disclosure('student:s1', true) }); h.app.refresh();
  assert.match(h.root.innerHTML, /data-workspace-detail="student:s1" data-workspace-actor="u-teacher" open/);
  // Native details has closed, but its queued toggle has not run yet.
  h.setDetails([disclosure('student:s1', false)]); h.app.refresh(); h.setDetails([]);
  assert.doesNotMatch(h.root.innerHTML, /data-workspace-detail="student:s1" data-workspace-actor="u-teacher" open/);
  h.action('workspace-section', { section: 'books' });
  const chapter = 'book:book-demo-math:math-1';
  h.listeners.toggle({ target: disclosure(chapter, true) }); h.app.refresh();
  assert.match(h.root.innerHTML, /data-workspace-detail="book:book-demo-math:math-1" data-workspace-actor="u-teacher" open/);
  assert.equal(JSON.stringify(h.app.state), before); assert.equal(h.writes(), 0);
  h.app.state.currentUserId = 'u-tutor'; h.app.refresh();
  assert.doesNotMatch(h.root.innerHTML, /data-workspace-actor="u-teacher"/);
  h.listeners.toggle({ target: disclosure(chapter, false) }); // stale event from previous actor
  h.app.state.currentUserId = 'u-teacher'; h.app.refresh();
  assert.match(h.root.innerHTML, /data-workspace-detail="book:book-demo-math:math-1" data-workspace-actor="u-teacher" open/);
  h.listeners.toggle({ target: disclosure(chapter, false) }); h.app.refresh();
  assert.doesNotMatch(h.root.innerHTML, /data-workspace-detail="book:book-demo-math:math-1" data-workspace-actor="u-teacher" open/);
  h.listeners.toggle({ target: disclosure(chapter, true) }); h.action('logout');
  h.app.state.currentUserId = 'u-teacher'; h.win.location.hash = '#workspace'; h.action('workspace-section', { section: 'books' });
  assert.doesNotMatch(h.root.innerHTML, /data-workspace-detail="book:book-demo-math:math-1" data-workspace-actor="u-teacher" open/);
});
