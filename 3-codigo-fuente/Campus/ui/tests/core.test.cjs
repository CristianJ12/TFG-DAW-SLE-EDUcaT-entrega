const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const core = fs.readFileSync(require.resolve('../core.js'), 'utf8');

function appWith(storage = null, DateClass = Date) {
  const location = { hash: '' };
  const listeners = {};
  const root = { innerHTML: '' };
  const document = { querySelector: selector => selector === '[data-app]' ? root : null, querySelectorAll: () => [], addEventListener: (name, fn) => listeners[name] = fn, getElementById: () => null };
  let nextProfile = 'u-family';
  const window = { location, addEventListener: (name, fn) => listeners['window:' + name] = fn, confirm: () => true };
  class TestFormData { constructor() {} get(name) { return name === 'userId' ? nextProfile : null; } }
  const context = { window, document, localStorage: storage || { getItem: () => null, setItem: () => {} }, console, URLSearchParams, FormData: TestFormData, Date: DateClass, setTimeout, clearTimeout };
  vm.runInNewContext(core, context);
  return { app: window.Edu, window, document, listeners, root, chooseProfile: id => { nextProfile = id; } };
}

test('core API exposes demo identities, role-aware route registry and escaping', () => {
  const { app } = appWith();
  assert.equal(app.today, '2026-11-09');
  assert.equal(app.people.length, 7);
  assert.equal(typeof app.register, 'function');
  assert.equal(app.esc('<img>'), '&lt;img&gt;');
});

test('unavailable persistence returns false and does not claim success', () => {
  const { app } = appWith({ getItem() { throw Error('unavailable'); }, setItem() { throw Error('unavailable'); } });
  assert.equal(app.save(), false);
});

test('reload restores seeded module data and profile through stable shared state', () => {
  let stored = null;
  const storage = { getItem: () => stored, setItem: (_key, value) => { stored = value; }, removeItem: () => { stored = null; } };
  const first = appWith(storage);
  first.app.seed('sample', () => ({ value: 'default' }));
  first.app.state.sample.value = 'saved';
  first.app.state.currentUserId = 'u-family';
  first.app.save();
  const second = appWith(storage);
  second.app.seed('sample', () => ({ value: 'fresh' }));
  second.app.register({ id: 'sample-page', title: 'Sample', area: 'academic', roles: ['family'], render: () => `<h1>${second.app.state.sample.value}:${second.app.user()?.id}</h1>`, actions: {} });
  second.app.start();
  assert.equal(second.app.state.sample.value, 'saved');
  assert.equal(second.app.user().id, 'u-family');
  assert.match(second.root.innerHTML, /href=\"#sample-page\"/);
  second.window.location.hash = '#sample-page';
  second.listeners['window:hashchange']();
  assert.match(second.root.innerHTML, /saved:u-family/);
});

test('malformed and partial local state are normalized without breaking module counters', () => {
  const storage = { getItem: () => JSON.stringify({ version: 1, currentUserId: 'bogus', counters: [], alerts: {}, sample: { value: 'loaded' } }), setItem() {} };
  const { app, window } = appWith(storage);
  app.seed('sample', () => ({ value: 'default' }));
  app.register({ id: 'sample-page', title: 'Sample', area: 'academic', roles: ['admin'], render: () => 'safe', actions: {} });
  window.location.hash = '#%E0%A4%A';
  app.start();
  assert.equal(app.user(), null);
  assert.equal(app.state.sample.value, 'loaded');
  assert.equal(app.nextId('test'), 'test-1');
});

test('recipient inbox marks only the current profile alert as read and reset is scoped', () => {
  let removed = null;
  const storage = { getItem: () => null, setItem() {}, removeItem(key) { removed = key; } };
  const { app, window, listeners, root } = appWith(storage);
  app.start();
  app.state.currentUserId = 'u-family';
  app.notify('u-family', 'Aviso privado', 'Solo destinataria');
  app.notify('u-teacher', 'Otro aviso', 'No visible');
  app.refresh();
  window.location.hash = '#notifications';
  listeners['window:hashchange']();
  assert.match(root.innerHTML, /Aviso privado/);
  assert.doesNotMatch(root.innerHTML, /Otro aviso/);
  const readButton = { dataset: { action: 'notification-read', id: 'alert-1' }, closest: () => null };
  listeners.click({ target: { closest: () => readButton } });
  assert.equal(app.state.alerts[0].read, true);
  window.location.hash = '#profile';
  listeners['window:hashchange']();
  const resetButton = { dataset: { action: 'reset' }, closest: () => null };
  listeners.click({ target: { closest: () => resetButton } });
  assert.equal(removed, 'educat-review-v1');
});

test('offline canvas login handles a submit-button click without native form submission', () => {
  const storage = { getItem() { throw Error('opaque origin'); }, setItem() { throw Error('opaque origin'); } };
  const { app, listeners, root, chooseProfile } = appWith(storage);
  chooseProfile('u-teacher');
  app.start();
  const form = { dataset: { action: 'login' }, closest: () => form, reportValidity: () => true };
  const button = { type: 'submit', dataset: {}, closest: selector => selector === 'button[type="submit"]' ? button : form };
  let prevented = false;
  listeners.click({ target: button, preventDefault() { prevented = true; } });
  // A scripts-only canvas does not emit the native submit event; click must suffice.
  assert.equal(prevented, true);
  assert.equal(app.user()?.id, 'u-teacher');
  assert.match(root.innerHTML, /Buenos días, Mateo Soler/);
  assert.doesNotMatch(root.innerHTML, /Entrar en la demo/);
});

test('teacher welcome rotates without repaint or persistence and is restricted to teacher Inicio', () => {
  const stored = JSON.stringify({ version: 1, currentUserId: 'u-teacher', alerts: [], counters: {},
    profiles: { 'u-teacher': { userId: 'u-teacher', displayName: 'Docente <demo>' } } });
  let writes = 0;
  let localDay = 9;
  class DemoDate extends Date { constructor() { super(2026, 10, localDay, 12); } }
  const { app, window, document, listeners, root, chooseProfile } = appWith({ getItem: () => stored, setItem: () => { writes++; } }, DemoDate);
  app.start();
  const pattern = /<p id="teacher-welcome-phrase" aria-live="polite">([^<]+)<\/p>/;
  const read = () => root.innerHTML.match(pattern)?.[1];
  assert.match(root.innerHTML, /Buenos días, Docente &lt;demo&gt;[^<]*<time[^>]*>[^<]+<\/time><\/p>\s*<p id="teacher-welcome-phrase"/);
  assert.match(root.innerHTML, /<button class="button secondary" type="button" data-action="teacher-welcome-next" aria-controls="teacher-welcome-phrase">Probar otra frase<\/button>/);
  const first = read();
  const phrase = { textContent: first };
  const button = { dataset: { action: 'teacher-welcome-next' }, closest: () => null };
  document.getElementById = id => id === 'teacher-welcome-phrase' ? phrase : null;
  const click = () => listeners.click({ target: { closest: selector => selector === '[data-action]' ? button : null } });
  const before = root.innerHTML;
  for (let i = 0; i < 6; i++) {
    const previous = phrase.textContent;
    click();
    assert.notEqual(phrase.textContent, previous);
    assert.ok(phrase.textContent.trim());
  }
  assert.equal(root.innerHTML, before);
  app.refresh();
  assert.equal(read(), phrase.textContent);
  localDay++;
  app.refresh();
  assert.notEqual(read(), first);
  assert.notEqual(read(), phrase.textContent);
  window.location.hash = '#profile';
  listeners['window:hashchange']();
  assert.doesNotMatch(root.innerHTML, /Probar otra frase/);
  const last = phrase.textContent;
  click();
  assert.equal(phrase.textContent, last);
  assert.equal(writes, 0);
  chooseProfile('u-family');
  const form = { dataset: { action: 'profile' }, reportValidity: () => true };
  listeners.submit({ target: { closest: () => form }, preventDefault() {} });
  assert.match(root.innerHTML, /<h1>Hola, [^<]+<\/h1>/);
  assert.doesNotMatch(root.innerHTML, /Buenos días|Probar otra frase/);
  click();
  assert.equal(phrase.textContent, last);
  assert.equal(writes, 1);
});

test('offline canvas submit-button clicks keep validation and execute an action once', () => {
  const { app, listeners } = appWith();
  let calls = 0;
  app.register({ id: 'canvas-test', title: 'Canvas test', area: 'academic', roles: ['family'], render: () => '', actions: { 'canvas-action': () => { calls += 1; } } });
  app.start();
  app.state.currentUserId = 'u-family';
  let valid = false;
  const form = { dataset: { action: 'canvas-action' }, closest: () => form, reportValidity: () => valid };
  const button = { type: 'submit', dataset: {}, closest: selector => selector === 'button[type="submit"]' ? button : form };
  const click = () => { let prevented = false; listeners.click({ target: button, preventDefault() { prevented = true; } }); return prevented; };
  assert.equal(click(), true);
  assert.equal(calls, 0);
  valid = true;
  assert.equal(click(), true);
  assert.equal(calls, 1, 'Preventing the native default avoids a second submit dispatch');
});

test('demo login and profile switch use public event dispatch; direct hashes enforce role access', () => {
  const { app, window, listeners, root, chooseProfile } = appWith();
  app.register({ id: 'staff', title: 'Staff', area: 'academic', roles: ['teacher'], render: () => '<h1>Staff page</h1>', actions: {} });
  app.register({ id: 'family', title: 'Family', area: 'family', roles: ['family'], render: () => '<h1>Family page</h1>', actions: {} });
  app.start();
  assert.match(root.innerHTML, /Elige un perfil/);
  let prevented = false;
  const form = { dataset: { action: 'login' }, closest: () => form, reportValidity: () => true };
  listeners.submit({ target: form, preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(app.user().id, 'u-family');
  assert.match(root.innerHTML, /href=\"#family\"/);
  window.location.hash = '#staff';
  listeners['window:hashchange']();
  assert.notEqual(window.location.hash, '#staff');
  assert.match(root.innerHTML, /href=\"#family\"/);
  chooseProfile('u-teacher');
  window.location.hash = '#profile';
  listeners['window:hashchange']();
  const profileForm = { dataset: { action: 'profile' }, closest: () => profileForm, reportValidity: () => true };
  listeners.submit({ target: profileForm, preventDefault() {} });
  assert.equal(app.user().id, 'u-teacher');
  assert.match(root.innerHTML, /href=\"#staff\"/);
  window.location.hash = '#staff';
  listeners['window:hashchange']();
  assert.equal(window.location.hash, '#staff');
  assert.match(root.innerHTML, /Staff page/);
});
