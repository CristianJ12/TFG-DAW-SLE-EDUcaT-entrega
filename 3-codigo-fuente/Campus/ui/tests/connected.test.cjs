'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function connectedHarness(fetchImpl, {pd = false, p0 = false, profile = false, loginSlots = false} = {}) {
  const listeners = {};
  let periodic;
  let html = '';
  const root = { writes: 0, get innerHTML() { return html; }, set innerHTML(next) { this.writes++; html = next; } };
  const demoSlot = {innerHTML:''};
  const manualSummary = {hidden:true};
  const feedback = {textContent:'',dataset:{},setAttribute(){}};
  function inboxSlot(selector) {
    const slots = {'[data-inbox-entries]': /(<section data-inbox-entries>)([\s\S]*?)(<\/section>)/,
      '[data-inbox-count]': /(<a [^>]*data-inbox-count[^>]*>)([^<]*)(<\/a>)/};
    const pattern = slots[selector];
    if (!pattern?.test(html)) return null;
    return {
      get innerHTML() { return html.match(pattern)[2]; },
      set innerHTML(content) { html = html.replace(pattern, (_, open, old, close) => open + content + close); },
      get textContent() { return this.innerHTML; },
      set textContent(content) { this.innerHTML = content; }
    };
  }
  const doc = { querySelector: s => ({'[data-app]':root,'[data-feedback]':feedback,'[data-demo-login]':loginSlots ? demoSlot : null,'[data-manual-login-summary]':loginSlots ? manualSummary : null}[s] || inboxSlot(s)), addEventListener: (n, f) => listeners[n] = f, visibilityState: 'visible' };
  const win = { location: { hash: '' }, addEventListener: (n, f) => listeners[n] = f };
  class TestFormData { constructor(form) { this.form = form; } get(name) { return this.form.values?.[name] ?? null; } entries() { return Object.entries(this.form.values || [])[Symbol.iterator](); } }
  const context = { window: win, document: doc, fetch: fetchImpl, Headers, FormData: TestFormData, URLSearchParams, URL, crypto: { randomUUID: () => 'test-command-uuid' }, EventSource: class { addEventListener() {} close() {} }, setInterval: (fn, ms) => { if (ms === 10000) periodic = fn; return 1; }, clearInterval() {}, console };
  vm.runInNewContext(fs.readFileSync(require.resolve('../core.js'), 'utf8'), context);
  if (p0) vm.runInNewContext(fs.readFileSync(require.resolve('../modules/attendance-p0.js'), 'utf8'), context);
  if (pd) vm.runInNewContext(fs.readFileSync(require.resolve('../modules/pd-v1.js'), 'utf8'), context);
  if (profile) vm.runInNewContext(fs.readFileSync(require.resolve('../modules/profile.js'), 'utf8'), context);
  vm.runInNewContext(fs.readFileSync(require.resolve('../connected.js'), 'utf8'), context);
  return { app: win.Edu, root, listeners, win, doc, demoSlot, manualSummary, feedback, tick: () => periodic() };
}
const response = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

test('connected bootstraps through public API and renders username/password login without local demo identities', async () => {
  const calls = [];
  const h = connectedHarness(async (url, options = {}) => { calls.push([url, options]); if (url === '/api/auth/csrf') return response({ token: 'csrf', headerName: 'X-CSRF-TOKEN' }); if (url === '/api/bootstrap') return response({ user: null, people: [], students: [], today: '2026-11-09', state: { version: 1, alerts: [], counters: {} }, capabilities: {} }); throw Error(url); });
  h.app.start(true); await new Promise(resolve => setTimeout(resolve, 0));
  assert.ok(calls.some(([url]) => url === '/api/bootstrap'));
  assert.match(h.root.innerHTML, /name="username"/);
  assert.match(h.root.innerHTML, /name="password"/);
  assert.doesNotMatch(h.root.innerHTML, /Elige un perfil/);
});

test('Campus timer hides Jefatura history after a same-session GET denial', async () => {
  const actor = {id:'u-head', role:'head', name:'Demo head', label:'Jefatura'};
  const tick = () => new Promise(resolve => setImmediate(resolve));
  const methods = [];
  let granted = true;
  const h = connectedHarness(async (url, options = {}) => {
    if (url === '/api/bootstrap') return response({user:actor});
    if (url === '/api/auth/demo') return response({enabled:true, users:[]});
    if (url === '/api/notifications') return response([]);
    if (url.endsWith('/jefatura')) {
      methods.push(options.method || 'GET');
      return granted ? response({resource:{centerId:'private scope'}, conformable:true, events:[],
        revisions:[{number:1, state:'CLOSED', draft:{text:'private revision'}}]}) : response({message:'Forbidden'}, 403);
    }
    throw Error(url);
  }, {pd:true});
  h.app.start(true);
  await tick();
  h.win.location.hash = '#pd-v1';
  h.app.refresh();
  const button = {dataset:{action:'pd-v1-read'}, closest:() => null};
  h.listeners.click({target:{closest:() => button}});
  await tick();
  assert.match(h.root.innerHTML, /private revision/);
  assert.match(h.root.innerHTML, /Dar conformidad/);
  granted = false;
  h.tick();
  await tick();
  assert.equal(h.app.user().id, actor.id);
  assert.deepEqual(methods, ['GET', 'GET']);
  assert.doesNotMatch(h.root.innerHTML, /private revision|private scope|Dar conformidad/);
});

test('a Campus refresh delayed by PD does not restart after logout', async () => {
  const actor = {id:'u-head', role:'head', name:'Demo head', label:'Jefatura'};
  const tick = () => new Promise(resolve => setImmediate(resolve));
  let bootstraps = 0;
  const h = connectedHarness(async url => {
    if (url === '/api/bootstrap') { bootstraps++; return response({user:actor}); }
    if (url === '/api/auth/demo') return response({enabled:true, users:[]});
    if (url === '/api/auth/csrf') return response({token:'csrf'});
    if (url === '/api/auth/logout') return response({ok:true});
    if (url === '/api/notifications') return response([]);
    throw Error(url);
  });
  h.app.start(true);
  await tick();
  assert.equal(bootstraps, 1);
  let resume;
  const delayed = new Promise(resolve => { resume = resolve; });
  h.app.pdRevalidate = () => delayed;
  h.tick();
  const button = {dataset:{action:'logout'}, closest:() => null};
  h.listeners.click({target:{closest:() => button}});
  await tick();
  resume();
  await tick();
  assert.equal(h.app.user(), null);
  assert.equal(bootstraps, 1);
});

test('connected login uses credentials, renews CSRF, and trusts bootstrap identity without a role picker', async () => {
  const calls = [];
  const actor = { id: 'u-family', name: 'Elena Vega', role: 'family', label: 'Familia', studentId: 's1', group: '3A' };
  const h = connectedHarness(async (url, options = {}) => { calls.push([url, options]); if (url === '/api/auth/csrf') return response({ token: `csrf-${calls.length}`, headerName: 'X-CSRF-TOKEN' }); if (url === '/api/auth/login') return response({ ok: true }); if (url === '/api/bootstrap') return response({ user: actor, people: [], students: [{ id: 's1', name: 'Lucía', group: '3A' }], today: '2026-11-09', state: { version: 1, alerts: [], counters: {}, family: { messages: [] } }, capabilities: {} }); if (url === '/api/notifications') return response([]); throw Error(url); });
  h.app.start(true); await new Promise(resolve => setTimeout(resolve, 0));
  const form = { tagName: 'FORM', dataset: { action: 'login' }, values: { username: 'u-family', password: 'password' }, reportValidity: () => true };
  h.listeners.submit({ target: { closest: () => form }, preventDefault() {} });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(h.app.user().id, 'u-family');
  assert.match(h.root.innerHTML, /Elena Vega/);
  assert.doesNotMatch(h.root.innerHTML, /Cambiar al perfil/);
  assert.equal(calls.find(([url]) => url === '/api/auth/login')[1].body.toString(), 'username=u-family&password=password');
});

test('connected command is posted with CSRF and UUID; rejection leaves input and authoritative state unchanged', async () => {
  const calls = [];
  const h = connectedHarness(async (url, options = {}) => { calls.push([url, options]); if (url === '/api/auth/csrf') return response({ token: 'csrf' }); if (url === '/api/bootstrap') return response({ user: { id: 'u-teacher', name: 'Mateo', role: 'teacher', label: 'Profesorado', group: '3A' }, people: [], students: [], today: '2026-11-09', state: { version: 1, alerts: [], counters: {}, academic: { marker: 'server' } }, capabilities: {} }); if (url.includes('/commands/')) return response({ message: 'Rechazado' }, 409); throw Error(url); });
  h.app.start(true); await new Promise(resolve => setTimeout(resolve, 0));
  h.app.register({ id: 'connected-test', title: 'Prueba', area: 'academic', roles: ['teacher'], render: () => '', actions: { 'academic-close': () => { throw Error('local handler must not run'); } } });
  const form = { tagName: 'FORM', dataset: { action: 'academic-close' }, values: { covered: 'texto sin guardar' }, reportValidity: () => true };
  h.listeners.submit({ target: { closest: () => form }, preventDefault() {} });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(h.app.state.academic.marker, 'server');
  assert.equal(h.app.state.academic.marker, 'server');
  const command = calls.find(([url]) => url.includes('/commands/'));
  assert.ok(command);
  assert.equal(command[1].headers.get('X-Command-Id'), 'test-command-uuid');
  assert.equal(command[1].headers.get('X-CSRF-TOKEN'), 'csrf');
  assert.equal(form.values.covered, 'texto sin guardar');
  assert.match(h.root.innerHTML, /Conectado/);
});

const demoNames = ['admin','prof_normal','prof_tutor','prof_director','prof_jefatura','alu_acneae','alu_normal','fam_normal'];
function anonymousDemoFetch(enabled) {
  return async url => {
    if (url === '/api/auth/demo') return response(enabled ? { enabled: true, password: 'admin', users: demoNames.map(username => ({ username, label: 'Perfil ficticio' })) } : { enabled: false });
    if (url === '/api/bootstrap') return response({ message: 'Autenticación requerida.' }, 401);
    throw Error(url);
  };
}

const nextTurn = () => new Promise(resolve => setImmediate(resolve));
function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

const headInboxActor = {id:'u-head', role:'head', name:'Demo head', label:'Jefatura'};
const headInbox = [1, 2, 3].map(id => ({id:`notice-${id}`, title:`Cobertura aceptada ${id}`, body:'Sesión de prueba', read:false}));
function inboxFixture(options) {
  const calls = [];
  const profile = {userId:headInboxActor.id, displayName:headInboxActor.name, bio:'Perfil guardado', locale:'es'};
  const fixture = { bootstrap: response({user:headInboxActor, state:{profile}}), inbox: response(headInbox) };
  const h = connectedHarness(async (url, options) => {
    calls.push([options?.method || 'GET', url]);
    if (url === '/api/bootstrap') return fixture.bootstrap;
    if (url === '/api/notifications') return fixture.inbox;
    if (url === '/api/auth/demo') return response({enabled:false});
    if (url === '/api/auth/csrf') return response({token:'csrf'});
    if (url === '/api/auth/logout') return response(null,204);
    throw Error(url);
  }, options);
  const navigate = hash => { h.win.location.hash = hash; h.listeners.hashchange(); };
  const counts = () => ({loaded:h.app.state.alerts.length, visible:[...h.root.innerHTML.matchAll(/<h2>Cobertura aceptada /g)].length});
  h.app.start(true);
  return { h, fixture, calls, navigate, counts };
}

for (const last of ['bootstrap', 'inbox']) {
  test(`inbox keeps three loaded and visible when ${last} completes last`, async () => {
    const {h, fixture, calls, navigate, counts} = inboxFixture();
    await nextTurn();
    navigate('#notifications');
    assert.deepEqual(counts(), {loaded:3, visible:3});
    const waiting = deferred();
    fixture.inbox = response(headInbox.map(row => ({...row, body:'Sesión actualizada'})));
    const result = fixture[last];
    fixture[last] = waiting.promise;
    const before = calls.length;
    h.tick();
    await nextTurn();
    waiting.resolve(result);
    await nextTurn();
    assert.deepEqual(calls.slice(before).sort(), [['GET','/api/bootstrap'], ['GET','/api/notifications']]);
    assert.deepEqual(counts(), {loaded:3, visible:3});
    assert.equal([...h.root.innerHTML.matchAll(/<p>Sesión actualizada<\/p>/g)].length, 3);
  });
}

for (const action of ['identity change', 'logout', 'scope denial', 'confirmed empty']) {
  test(`inbox clears on ${action} and does not restore an older response`, async () => {
    const {h, fixture, calls, navigate, counts} = inboxFixture();
    await nextTurn();
    navigate('#notifications');
    assert.deepEqual(counts(), {loaded:3, visible:3});
    const delayed = deferred();
    fixture.inbox = delayed.promise;
    const before = calls.length;
    h.tick();
    await nextTurn();
    if (action === 'logout') h.listeners.click({target:{closest:()=>({dataset:{action:'logout'},closest:()=>null})}});
    else if (action === 'identity change') {
      fixture.bootstrap = response({user:{...headInboxActor,id:'u-next', name:'Otro actor'}});
      h.tick();
    } else {
      fixture.inbox = action === 'scope denial' ? response({message:'Sin acceso'},403) : response([]);
      h.tick();
    }
    await nextTurn();
    delayed.resolve(response(headInbox));
    await nextTurn();
    assert.deepEqual(counts(), {loaded:0, visible:0});
    assert.equal(h.app.user()?.id ?? null, action === 'logout' ? null : action === 'identity change' ? 'u-next' : headInboxActor.id);
    assert.deepEqual(calls.slice(before).filter(([method]) => method !== 'GET'), action === 'logout' ? [['POST','/api/auth/logout']] : []);
  });
}

test('inbox timer updates the header without replacing a focused unsaved editor', async () => {
  const {h, fixture, calls, navigate} = inboxFixture({profile:true});
  await nextTurn();
  navigate('#profile');
  assert.match(h.root.innerHTML, /data-profile-form/);
  const editor = {name:'bio', value:'Sin guardar', closest:selector => selector === '[data-profile-form]' ? {} : null};
  h.doc.activeElement = editor;
  h.listeners.input({target:editor});
  assert.equal(h.app.hasPendingEdits(), true);
  const writes = h.root.writes;
  const before = calls.length;
  fixture.inbox = response([]);
  h.tick();
  await nextTurn();
  assert.equal(h.root.writes, writes);
  assert.equal(h.doc.activeElement, editor);
  assert.equal(editor.value, 'Sin guardar');
  assert.match(h.root.innerHTML, /Notificaciones \(0\)/);
  assert.deepEqual(calls.slice(before), [['GET','/api/notifications']]);
});

test('late anonymous bootstrap does not replace the live login DOM before keyboard submission', async () => {
  const initial = deferred();
  const submissions = [];
  let authenticated = false;
  const h = connectedHarness(async (url, options) => {
    if (url === '/api/bootstrap') return authenticated ? response({user:{id:'u-admin',role:'admin',name:'Admin'}}) : initial.promise;
    if (url === '/api/auth/csrf') return response({token:'csrf'});
    if (url === '/api/auth/login') { submissions.push(options.body.toString()); authenticated = true; return response({}); }
    if (url === '/api/notifications') return response([]);
    return anonymousDemoFetch(true)(url);
  }, {p0:true});
  h.app.start(true);
  await nextTurn();
  assert.match(h.root.innerHTML, /<option value="admin"/);
  const before = h.root.writes;
  initial.resolve(response({message:'Autenticación requerida.'}, 401));
  await nextTurn();
  assert.equal(h.root.writes, before, 'a root write would replace the focused button, details and credentials');
  assert.doesNotMatch(h.root.innerHTML, /La sesión ha caducado|No se pudo conectar/);
  const form = {dataset:{action:'login'}, values:{username:'admin',password:'admin'}, reportValidity:()=>true};
  h.listeners.submit({target:{closest:()=>form},preventDefault(){}});
  await nextTurn();
  assert.deepEqual(submissions, ['username=admin&password=admin']);
  assert.equal(h.app.user().id,'u-admin');
});

test('late demo discovery updates only the demo slot, not the manual form', async () => {
  const discovery = deferred();
  const h = connectedHarness(async url => url === '/api/auth/demo' ? discovery.promise : response({}, 401), {p0:true,loginSlots:true});
  h.app.start(true);
  await nextTurn();
  const before = h.root.writes;
  discovery.resolve(await anonymousDemoFetch(true)('/api/auth/demo'));
  await nextTurn();
  assert.equal(h.root.writes, before, 'manual inputs and their focus must remain in the original DOM');
  assert.match(h.demoSlot.innerHTML, /<option value="admin"/);
  assert.equal(h.manualSummary.hidden, false);
});

test('authenticated bootstrap 401 and explicit logout clear identity and replace credential inputs', async () => {
  for (const action of ['expiry', 'logout']) {
    const calls = [];
    let expired = false;
    const h = connectedHarness(async url => {
      calls.push(url);
      if (url === '/api/bootstrap') return expired ? response({},401) : response({user:{id:'u-admin',role:'admin',name:'Admin'}});
      if (url === '/api/auth/csrf') return response({token:'csrf'});
      if (url === '/api/auth/logout') return response(null,204);
      return response([]);
    });
    h.app.start(true);
    await nextTurn();
    assert.equal(h.app.user().id, 'u-admin');
    if (action === 'expiry') { expired = true; h.tick(); }
    else h.listeners.click({target:{closest:()=>({dataset:{action:'logout'},closest:()=>null})}});
    await nextTurn();
    assert.equal(h.app.user(), null);
    assert.match(h.root.innerHTML, /name="password" type="password" autocomplete="current-password" required>/);
    assert.equal(calls.includes('/api/auth/logout'),action === 'logout');
    assert.equal(h.feedback.textContent.includes('La sesión ha caducado'),action === 'expiry');
  }
});

test('development login offers exactly the eight server-enabled accounts', async () => {
  const h = connectedHarness(anonymousDemoFetch(true));
  h.app.start(true); await new Promise(resolve => setTimeout(resolve, 0));
  assert.match(h.root.innerHTML, /<select name="username"/);
  const options = [...h.root.innerHTML.matchAll(/<option value="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(options, demoNames);
  assert.equal(h.app.user(), null, 'Selecting an account is not authentication');
});

test('development login supplies demo password automatically and preserves manual login', async () => {
  const h = connectedHarness(anonymousDemoFetch(true));
  h.app.start(true); await new Promise(resolve => setTimeout(resolve, 0));
  assert.match(h.root.innerHTML, /name="password" type="hidden" value="admin"/);
  assert.match(h.root.innerHTML, /Acceder con otra cuenta/);
  assert.match(h.root.innerHTML, /name="password" type="password"/);
});

test('development login disabled keeps manual login without demo credentials', async () => {
  const h = connectedHarness(anonymousDemoFetch(false));
  h.app.start(true); await new Promise(resolve => setTimeout(resolve, 0));
  assert.match(h.root.innerHTML, /name="username" autocomplete="username"/);
  assert.doesNotMatch(h.root.innerHTML, /prof_normal|alu_acneae|value="admin"|<select name="username"/);
});

test('offline mode preserves demo login and connected build uses ui/dist/index.html', () => {
  const build = fs.readFileSync(require.resolve('../build.cjs'), 'utf8');
  assert.match(build, /ui[\\/]dist[\\/]index\.html/);
  assert.match(build, /01-campus\.html/);
});
