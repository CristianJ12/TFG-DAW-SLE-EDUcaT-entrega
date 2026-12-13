const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../modules/family.js'), 'utf8');
function load(id, capability = true) {
  const user = { id, role: id === 'u-tutor' ? 'tutor' : 'family', group: '3A' };
  const commands = [];
  const app = {
    state: {}, students: [], isConnected: true, capabilities: { familyAppointments: capability },
    user: () => user, isTeaching: () => user.role === 'tutor', isManagement: () => false,
    seed(key, factory) { this.state[key] = factory(); },
    register(module) { this.module = module; },
    esc: value => String(value ?? '').replaceAll('<', '&lt;'),
    command: (...args) => commands.push(args), toast() {},
    save() { assert.fail('Connected appointments must not save local state'); }
  };
  vm.runInNewContext(source, { window: { Edu: app } });
  return { app, commands, module: app.module };
}

for (const id of ['u-family', 'u-tutor']) {
  test(`${id} can request connected appointments and only respond on its own turn`, () => {
    const { app, module, commands } = load(id);
    const other = id === 'u-family' ? 'u-tutor' : 'u-family';
    const appointment = { id: 'appointment-12345678-1234-1234-1234-123456789abc', title: '<demo>', requestedAt: 1794225600000, date: '2026-11-10', time: '16:00', requestedBy: other, status: 'Pendiente de confirmación' };
    app.state.family.appointments.push(appointment);
    const html = module.render();
    assert.match(html, /data-action="family-appointment"/);
    assert.match(html, /data-action="family-tutor-confirm"/);
    assert.match(html, /data-action="family-tutor-propose"/);
    assert.match(html, /&lt;demo>/);
    assert.doesNotMatch(html, /\.ics/);
    const form = { dataset: { id: appointment.id } };
    module.actions['family-appointment'](form);
    module.actions['family-tutor-confirm'](form);
    assert.deepEqual(commands, [['family-appointment', form], ['family-tutor-confirm', form]]);
    appointment.requestedBy = id;
    appointment.status = 'Propuesta de cambio';
    appointment.deadline = '2026-11-11T12:00:00Z';
    assert.match(module.render(), /data-action="family-accept-time"/);
    appointment.status = 'Confirmada';
    assert.match(module.render(), /download="tutoria-demo.ics"/);
    assert.doesNotMatch(module.render(), /data-action="family-accept-time"/);
  });
}

test('only the authorized tutor receives a family destination selector', () => {
  const targets = [{ id: 'u-family', label: 'Familia 1' }, { id: 'u-family-appointments-2', label: '<Familia 2>' }];
  for (const id of ['u-tutor', 'u-family', 'u-family-appointments-2']) {
    const { app, module } = load(id);
    app.capabilities.appointmentFamilyTargets = targets;
    app.capabilities.appointmentsOnly = id === 'u-family-appointments-2';
    const html = module.render();
    if (id === 'u-tutor') {
      assert.match(html, /<select name="familyId" required>/);
      assert.match(html, /value="u-family-appointments-2">&lt;Familia 2>/);
    } else assert.doesNotMatch(html, /name="familyId"/);
  }
});

test('only the connected tutor sees projected family labels on appointment rows', () => {
  for (const id of ['u-tutor', 'u-family', 'u-family-appointments-2']) {
    const { app, module } = load(id);
    app.capabilities.appointmentsOnly = id === 'u-family-appointments-2';
    app.state.family.appointments.push(
      { title: 'Primera', requestedBy: 'u-family', familyName: 'Familia 1' },
      { title: 'Segunda', requestedBy: 'u-family-appointments-2', familyName: '<Familia 2>' },
      { title: 'Del tutor', requestedBy: 'u-tutor', familyName: '<Familia 2>' },
      { title: 'Sin etiqueta', requestedBy: 'u-family' }
    );
    const origins = [...module.render().matchAll(/<p>Origen: ([^]*?)<\/p>/g)].map(([, origin]) => origin);
    assert.deepEqual(origins, id === 'u-tutor'
      ? ['Familia · Familia 1', 'Familia · &lt;Familia 2>', 'Tutor · &lt;Familia 2>', 'Familia']
      : ['Familia', 'Familia', 'Tutor', 'Familia']);
  }
});

test('connected operation without server capability neither displays nor sends appointment commands', () => {
  const { module, commands } = load('u-family', false);
  assert.doesNotMatch(module.render(), /data-action="family-appointment"/);
  module.actions['family-appointment']({});
  assert.deepEqual(commands, []);
});

test('P0 exposes the appointment route and POST only to a capable synthetic participant', async () => {
  for (const [id, capability, allowed] of [['u-family', true, true], ['u-family-appointments-2', true, true], ['u-tutor', true, true], ['u-family', false, false], ['u-family-appointments-2', false, false], ['other-tutor', true, false]]) {
    const root = { innerHTML: '' };
    const calls = [];
    const user = { id, role: id.startsWith('u-family') ? 'family' : 'tutor', name: 'Demo' };
    const bootstrap = { user, people: [], students: [], state: { family: { appointments: [], slots: [{ id: 'slot-1', date: '2026-11-10', time: '16:00' }] } }, capabilities: { familyAppointments: capability, appointmentsOnly: id === 'u-family-appointments-2' } };
    const window = { location: { hash: '#family' }, addEventListener() {} };
    const listeners = {};
    const document = { querySelector: key => key === '[data-app]' ? root : null, addEventListener: (type, fn) => { listeners[type] = fn; }, getElementById() {}, visibilityState: 'visible' };
    let tick, streams = 0;
    let session = bootstrap;
    const fetch = async (url, opts) => {
      calls.push([url, opts]);
      if (url === '/api/auth/demo') {
        return session?.capabilities.appointmentsOnly ? { ok: false } : { ok: true, json: async () => ({
          enabled: true, password: 'demo', users: [{ username: 'fam_tutorias_2' }]
        }) };
      }
      if (url === '/api/auth/logout') session = null;
      if (url === '/api/auth/login') {
        assert.equal(opts.body.get('username'), 'fam_normal');
        session = { ...bootstrap, user: { ...user, id: 'u-family' }, capabilities: { familyAppointments: true } };
      }
      const body = url === '/api/auth/csrf' ? { token: 'test-token' } : url === '/api/notifications' ? [] : session;
      return { ok: true, json: async () => structuredClone(body) };
    };
    class FormData { constructor(form) { this.values = form.values; } get(key) { return this.values[key]; } entries() { return Object.entries(this.values); } }
    const context = { window, document, fetch, Headers, FormData, URLSearchParams, crypto: { randomUUID: () => 'command-id' },
      EventSource: class { constructor() { streams++; } addEventListener() {} close() {} },
      setInterval: fn => { tick = fn; return 1; }, clearInterval: () => { tick = null; } };
    for (const file of ['../core.js', '../modules/family.js', '../modules/attendance-p0.js', '../connected.js']) {
      vm.runInNewContext(fs.readFileSync(require.resolve(file), 'utf8'), context);
    }
    window.Edu.start(true);
    await new Promise(resolve => setImmediate(resolve));
    const restricted = id === 'u-family-appointments-2';
    assert.equal(streams, restricted ? 0 : 1);
    assert.equal(calls.filter(([url]) => url === '/api/notifications').length, restricted ? 0 : 1);
    if (restricted) {
      for (const route of ['profile', 'attendance-p0', 'notifications']) {
        window.location.hash = `#${route}`;
        window.Edu.refresh();
        assert.equal(window.location.hash, '#home');
        assert.doesNotMatch(root.innerHTML, /href="#(?:profile|attendance-p0|notifications)"/);
        assert.match(root.innerHTML, /solo tiene acceso a tutorías/);
      }
      assert.equal(root.innerHTML.includes('Abrir tutorías'), allowed);
      const bootstraps = calls.filter(([url]) => url === '/api/bootstrap').length;
      tick();
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(calls.filter(([url]) => url === '/api/bootstrap').length, bootstraps + 1);
      assert.equal(calls.some(([url]) => url.startsWith('/api/notifications')), false);
    } else {
      assert.match(root.innerHTML, /href="#profile"/);
      assert.match(root.innerHTML, /href="#notifications"/);
    }
    window.location.hash = '#family';
    window.Edu.refresh();
    assert.equal(root.innerHTML.includes('Tutorías conectadas · demo sintética'), allowed);
    const values = { slotId: 'slot-1', title: 'Demo', description: 'Synthetic' };
    await window.Edu.command('family-appointment', { tagName: 'FORM', values });
    const posts = calls.filter(([url]) => url.endsWith('/family-appointment'));
    assert.equal(posts.length, allowed ? 1 : 0);
    if (allowed) {
      assert.deepEqual(JSON.parse(posts[0][1].body), values);
      assert.equal(posts[0][1].headers.get('X-Command-Id'), 'command-id');
      assert.equal(posts[0][1].headers.get('X-CSRF-TOKEN'), 'test-token');
    }
    if (restricted) {
      listeners.click({ target: { closest: () => ({ dataset: { action: 'logout' }, closest: () => null }) } });
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(window.Edu.user(), null);
      assert.equal(tick, null);
      assert.equal(calls.filter(([url]) => url === '/api/auth/logout').length, 1);
      assert.equal(calls.some(([url]) => url.startsWith('/api/notifications')), false);
      assert.match(root.innerHTML, /value="fam_tutorias_2"/);
      const form = { dataset: { action: 'login' }, reportValidity: () => true, values: { username: 'fam_normal', password: 'demo' } };
      listeners.submit({ target: { closest: () => form }, preventDefault() {} });
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(window.Edu.user()?.id, 'u-family');
      assert.equal(streams, 1);
      assert.equal(calls.filter(([url]) => url === '/api/notifications').length, 1);
      assert.match(root.innerHTML, /href="#profile"/);
      assert.match(root.innerHTML, /href="#notifications"/);
    }
  }
});
