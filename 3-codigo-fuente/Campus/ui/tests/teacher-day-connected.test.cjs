const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const path = '/api/teacher-clock/demo';
const day = '2040-04-15';
const entry = `${day}T08:13:01Z`;
const exit = `${day}T18:14:02.123456789Z`;
const view = (code = 'ok', entry = null, exit = null, dayValue = day) => ({ code, day: dayValue, entry, exit });
const response = (body, status = 200) => ({ status, ok: status < 300, json: async () => structuredClone(body) });
const settle = () => new Promise(resolve => setImmediate(resolve));

async function start(capability, serveClock, academic, { serveCommand, actor, nominal = false, students = [], confirm = () => true, lab = false } = {}) {
  const root = { innerHTML: '' }, listeners = {}, hashListeners = {}, calls = [], streams = [];
  const result = { user: { id: 'u-teacher', group: '3A', role: 'teacher', name: 'Demo' }, today: '2026-11-09', state: { academic }, capabilities: { teacherDayDemo: capability, teacherDay: nominal } };
  if (actor) result.user = actor;
  result.students = students;
  const feedback = { textContent: '', dataset: {}, setAttribute() {} };
  const document = { querySelector: key => key === '[data-app]' ? root : key === '[data-feedback]' ? feedback : null, addEventListener: (key, fn) => { (listeners[key] ??= []).push(fn); }, getElementById() {} };
  let localAccesses = 0;
  const window = { location: { hash: '#home' }, addEventListener(key, fn) { hashListeners[key] = fn; }, confirm,
    get navigator() { localAccesses++; throw Error('Connected flow must not access browser locks'); },
    get localStorage() { localAccesses++; throw Error('Connected flow must not access browser storage'); } };
  const fetch = async (url, opts) => {
    calls.push([url, opts]);
    if (url === path || url === '/api/teacher-clock') return serveClock(opts);
    if (url.startsWith('/api/commands/')) return serveCommand(url.split('/').pop(), opts, result);
    return response(url === '/api/bootstrap' ? result : url === '/api/auth/csrf' ? { token: 'test' } : []);
  };
  const context = { window, document, fetch, Headers, URLSearchParams, crypto: require('node:crypto'), setInterval: () => 1, clearInterval() {}, EventSource: class { constructor(url) { this.url = url; streams.push(this); } addEventListener() {} close() { this.closed = true; } } };
  const drafts = `${__dirname}/../modules/class-incidents.js`;
  for (const file of ['../core.js', '../modules/attendance-p0.js', '../modules/teacher-day.js', '../modules/roll-call.js', '../modules/class-continuity.js', ...(lab ? [drafts] : []), '../connected.js']) {
    vm.runInNewContext(fs.readFileSync(require.resolve(file), 'utf8'), context);
  }
  window.Edu.start(true);
  await settle();
  return { root, document, calls, streams, result, feedback, app: window.Edu, localAccesses: () => localAccesses,
    refresh: async () => { await window.Edu.reloadConnected(); await settle(); },
    click: async (value, action = 'teacher-day-clock') => {
      const button = { dataset: { action, clock: value, view: value, ...value }, closest: () => null };
      for (const listener of listeners.click) listener({ target: { closest: selector => selector === '[data-action]' && !value?.rollCall ? button : selector === '[data-roll-call]' && value?.rollCall ? button : null } });
      await settle();
    },
    change: (index, value) => listeners.change?.forEach(listener => listener({ target: { dataset: { rollCallRow: String(index) }, value } })),
    draftField: (incidentField, value, { checked, event = 'change', block = incidentField.startsWith('disruption') ? 'class-disruptions' : 'class-incidents' } = {}) =>
      listeners[event]?.forEach(listener => listener({ target: { closest: selector => selector === `#${block}` ? {} : null, dataset: { incidentField }, value, checked } })),
    draftAdd: incidentAdd => listeners.click?.forEach(listener => listener({ target: { closest: selector => selector === '#class-incidents [data-incident-add]' ? { dataset: { incidentAdd } } : null } })),
    saveDisruption: async () => {
      for (const listener of listeners.click) listener({ target: { closest: selector => selector === '#class-disruptions [data-disruption-save]' ? {} : null } });
      await settle();
    },
    navigate: hash => { window.location.hash = hash; hashListeners.hashchange?.(); }
  };
}

test('Horario on synthetic Inicio replaces the legacy preview once and retains clock and session details', async () => {
  const session = (id, date, subject) => ({ id, date, subject, teacherId: 'u-teacher', group: '3A', time: '10:00', room: 'Aula 3A', closed: true, lesson: 'Contenido registrado' });
  const h = await start(true, () => response(view()), {
    sessions: [session('today', '2026-11-09', 'Sesión fechada'), session('next', '2026-11-10', 'Sesión del martes'), session('undated', null, 'Sesión sin fecha')],
    timetable: [session('preview', null, 'Previsión estática')]
  });
  assert.equal((h.root.innerHTML.match(/<h2[^>]*>Horario efectivo<\/h2>/g) || []).length, 1);
  assert.doesNotMatch(h.root.innerHTML, /<h2>Horario<\/h2>|Previsión estática|Sesión sin fecha|Sesión del martes/);
  assert.match(h.root.innerHTML, /<summary>[^<]*Sesión fechada[^<]*Ver ficha de sesión<\/summary>/);
  assert.match(h.root.innerHTML, /Contenido registrado/);
  const calls = h.calls.length;
  await h.click('week', 'p0-agenda-view');
  assert.match(h.root.innerHTML, /Sesión del martes/);
  assert.match(h.root.innerHTML, /Registrar entrada/);
  assert.equal(h.calls.length, calls);
  assert.equal(h.localAccesses(), 0);
});

test('only the authorized journey probes GET; POST uses CSRF and shows server day and marks', async () => {
  for (const granted of [undefined, 'true', true]) {
    const h = await start(granted, opts => {
      const action = opts.body && JSON.parse(opts.body).action;
      return response(action === 'in' ? view('saved', entry) : action === 'out' ? view('saved', entry, exit) : view());
    });
    assert.match(h.root.innerHTML, /href="#attendance-p0"/);
    assert.equal(h.calls.filter(([url]) => url === path).length, granted === true ? 1 : 0);
    assert.equal(h.root.innerHTML.includes('Registrar entrada'), granted === true);
    await h.click('in');
    if (granted === true) {
      assert.match(h.root.innerHTML, /Fecha UTC: 2040-04-15/);
      assert.match(h.root.innerHTML, new RegExp(entry));
      assert.match(h.root.innerHTML, /Registrar salida/);
      await h.click('out');
      assert.ok(h.root.innerHTML.includes(exit));
      assert.doesNotMatch(h.root.innerHTML, /Registrar (entrada|salida)/);
    }
    const posts = h.calls.filter(([url, opts]) => url === path && opts.method === 'POST');
    assert.deepEqual(posts.map(([, opts]) => JSON.parse(opts.body)), granted === true ? [{ action: 'in' }, { action: 'out' }] : []);
    assert.ok(posts.every(([, opts]) => opts.credentials === 'same-origin' && opts.headers.get('X-CSRF-TOKEN') === 'test' && opts.headers.get('Content-Type') === 'application/json'));
    assert.equal(h.localAccesses(), 0);
  }
});

test('404, 403 and invalid projections do not enable clock writes', async () => {
  for (const r of [response({}, 404), response({}, 403), response(view('ok', `${day}T24:00:00Z`)), response(view('ok', null, exit))]) {
    const h = await start(true, () => r);
    await h.click('in');
    assert.doesNotMatch(h.root.innerHTML, /Registrar (entrada|salida)/);
    assert.equal(h.calls.filter(([url]) => url === path).length, 1);
    assert.equal(h.localAccesses(), 0);
  }
});

test('503 exposes retry; a valid 409 replaces the projection without claiming success', async () => {
  let attempt = 0;
  const next = '2040-04-16';
  const h = await start(true, opts => {
    if (opts.method === 'POST') return response(view('entry-required', null, null, next), 409);
    return ++attempt === 1 ? response({}, 503) : response(view('ok', entry));
  });
  assert.match(h.root.innerHTML, /Fichaje de entrada y salida no disponible/);
  assert.match(h.root.innerHTML, /Reintentar fichaje/);
  await h.click(undefined, 'teacher-day-clock-retry');
  assert.match(h.root.innerHTML, /Registrar salida/);
  await h.click('out');
  assert.ok(h.root.innerHTML.includes(next));
  assert.doesNotMatch(h.root.innerHTML, /08:13:01/);
  assert.match(h.feedback.textContent, /entrada antes de la salida/);
  assert.equal(h.feedback.dataset.kind, 'error');
  assert.match(h.root.innerHTML, /Registrar entrada/);
});

test('late marks are discarded across an identity change; 401 expires the active session', async () => {
  let complete;
  const pending = new Promise(resolve => { complete = resolve; });
  const h = await start(true, opts => opts.method === 'POST' ? pending : response(view()));
  await h.click('in');
  h.result.user = { id: 'u-tutor', role: 'tutor', group: '3A', name: 'Tutor' };
  await h.refresh();
  complete(response(view('saved', entry)));
  await settle();
  assert.equal(h.app.user().id, 'u-tutor');
  assert.doesNotMatch(h.root.innerHTML, /Fichaje|08:13:01/);
  h.result.user = { id: 'u-teacher', role: 'teacher', group: '3A', name: 'Demo' };
  await h.refresh();
  assert.match(h.root.innerHTML, /Registrar entrada/);
  assert.doesNotMatch(h.root.innerHTML, /08:13:01/);
  const expired = await start(true, () => response({}, 401));
  assert.equal(expired.app.user(), null);
  assert.match(expired.root.innerHTML, /Iniciar sesión/);
  assert.match(expired.feedback.textContent, /sesión ha caducado/);
  assert.equal(expired.localAccesses(), 0);
});

test('a stale clock 401 cannot sign out a different actor', async () => {
  let complete;
  const pending = new Promise(resolve => { complete = resolve; });
  const h = await start(true, () => pending);
  h.result.user = { id: 'u-tutor', role: 'tutor', group: '3A', name: 'Tutor' };
  await h.refresh();
  complete(response({}, 401));
  await settle();
  assert.equal(h.app.user().id, 'u-tutor');
  assert.equal(h.feedback.textContent, '');
});

const classStart = 'academic-class-start', classConfirm = 'academic-roll-call-confirm';
const scope = { centerId: 'demo-campus', group: '3A', sessionId: 'session-1', date: '2026-11-09' };
const occurrence = (patch = {}) => ({ id: scope.sessionId, date: scope.date, group: scope.group, teacherId: 'u-tutor', subject: 'Matemáticas', closed: false, startClassAvailable: true, ...patch });
const tutor = { id: 'u-tutor', group: scope.group, role: 'tutor', name: 'Tutor' };
const snapshot = (a = null, b = null, readyToContinue = false) => ({ readyToContinue, roster: [{ studentId: 'a', status: a }, { studentId: 'b', status: b }] });
const posts = h => h.calls.filter(([, opts]) => opts.method === 'POST');
const choose = (h, patch) => h.click({ ...scope, mode: 'start', ...patch }, 'class-start');
const roll = (h, rollCall) => h.click({ rollCall }, undefined);

test('connected Inicio uses the exact server occurrence, keeps a reversible complete draft, and only advances on matching server confirmation', async () => {
  const replies = [];
  const prompts = [];
  const h = await start(false, () => response(view()), { sessions: [occurrence(), occurrence({ id: 'session-2', startClassAvailable: false })] }, {
    actor: tutor,
    students: [{ id: 'a', name: 'Alumno A' }, { id: 'b', name: 'Alumno B' }, { id: 'c', name: 'No forma parte de la lista' }],
    confirm(message) { prompts.push(message); return true; },
    serveCommand(name, opts, result) {
      if (name === classStart) {
        const row = result.state.academic.sessions[0];
        delete row.startClassAvailable;
        row.rollCall = snapshot();
        return response(result);
      }
      return replies.shift()(result);
    }
  });
  assert.equal((h.root.innerHTML.match(/Empezar clase/g) || []).length, 1);
  await choose(h, { date: '2026-11-10' });
  await choose(h, { group: '3B' });
  await choose(h, { sessionId: 'session-2' });
  assert.equal(posts(h).length, 0);
  await choose(h);
  assert.doesNotMatch(h.root.innerHTML, /Empezar clase|Panel de continuidad|>Continuar</);
  assert.match(h.root.innerHTML, /Alumno A[\s\S]*Alumno B/);
  assert.doesNotMatch(h.root.innerHTML, /No forma parte de la lista|Justificada/);
  assert.equal((h.root.innerHTML.match(/value="" selected/g) || []).length, 2);
  await roll(h, 'save');
  assert.equal(posts(h).length, 1);
  await roll(h, 'toggle');
  assert.match(h.root.innerHTML, /Desmarcar todos/);
  await roll(h, 'toggle');
  assert.equal(prompts.length, 1);
  assert.equal((h.root.innerHTML.match(/value="" selected/g) || []).length, 2);
  h.change(0, 'F'); h.change(1, 'R');
  replies.push(() => response({}, 503), result => response({ ...result, state: { academic: { sessions: [occurrence({ id: 'session-2', rollCall: snapshot('F', 'R', true) })] } } }),
    result => response({ ...result, state: { academic: { sessions: [occurrence({ startClassAvailable: undefined, rollCall: snapshot('P', 'R', true) })] } } }),
    result => { result.state.academic.sessions[0].rollCall = snapshot('F', 'R', true); return response(result); });
  for (let attempt = 0; attempt < 3; attempt++) {
    await roll(h, 'save');
    await h.refresh();
    await roll(h, 'continue');
    assert.match(h.root.innerHTML, /Se conservan las marcas/);
    assert.match(h.root.innerHTML, /value="F" selected[\s\S]*value="R" selected/);
    assert.doesNotMatch(h.root.innerHTML, /Panel de continuidad|>Continuar</);
  }
  await roll(h, 'save');
  assert.match(h.root.innerHTML, /Asistencia guardada\.[\s\S]*>Continuar</);
  assert.doesNotMatch(h.root.innerHTML, /Panel de continuidad/);
  await roll(h, 'continue');
  assert.match(h.root.innerHTML, /Panel de continuidad[\s\S]*Contenido previsto: No disponible/);
  assert.deepEqual(posts(h).map(([url, opts]) => [url, JSON.parse(opts.body)]), [
    [`/api/commands/${classStart}`, scope], ...Array.from({ length: 4 }, () => [`/api/commands/${classConfirm}`, { ...scope, marks: { a: 'F', b: 'R' } }])
  ]);
  assert.ok(posts(h).every(([, opts]) => opts.credentials === 'same-origin' && opts.headers.get('X-CSRF-TOKEN') === 'test' && opts.headers.get('X-Command-Id')));
  assert.equal(h.localAccesses(), 0);
});

test('ungranted, foreign and undated sessions cannot start from Inicio or another route', async () => {
  const denied = [occurrence({ startClassAvailable: 'true' }), occurrence({ id: 'foreign', teacherId: 'someone-else' }), occurrence({ id: 'undated', date: null })];
  const h = await start(false, () => response(view()), { sessions: denied }, { actor: tutor });
  assert.doesNotMatch(h.root.innerHTML, /Empezar clase|Panel de continuidad/);
  for (const row of denied) await choose(h, { sessionId: row.id, date: row.date });
  h.result.state.academic.sessions = [occurrence()];
  await h.refresh();
  h.navigate('#attendance-p0');
  await choose(h);
  assert.equal(posts(h).length, 0);
  assert.doesNotMatch(h.root.innerHTML, /Empezar clase|Lista de asistencia/);
});

test('late start results do not advance after changing route or actor', async () => {
  for (const switchActor of [false, true]) {
    let complete;
    const h = await start(false, () => response(view()), { sessions: [occurrence()] }, {
      actor: tutor, serveCommand: () => new Promise(resolve => { complete = resolve; })
    });
    await choose(h);
    assert.equal(posts(h).length, 1);
    if (switchActor) {
      h.result.user = { ...tutor, id: 'other-teacher', role: 'teacher' };
      await h.refresh();
    } else {
      h.navigate('#attendance-p0');
      h.navigate('#home');
    }
    complete(response({ ...h.result, user: tutor, state: { academic: { sessions: [occurrence({ startClassAvailable: undefined, rollCall: snapshot() })] } } }));
    await settle();
    assert.equal(h.app.user().id, switchActor ? 'other-teacher' : tutor.id);
    assert.doesNotMatch(h.root.innerHTML, /Lista de asistencia|Panel de continuidad/);
  }
});

test('a pending server list can be resumed on Inicio; a stale save cannot advance a different occurrence', async () => {
  let complete;
  const pending = occurrence({ startClassAvailable: undefined, rollCall: snapshot() });
  const next = { ...pending, id: 'session-2' };
  const h = await start(false, () => response(view()), { sessions: [pending, next] }, {
    actor: tutor, serveCommand: () => new Promise(resolve => { complete = resolve; })
  });
  assert.match(h.root.innerHTML, /Retomar asistencia/);
  assert.doesNotMatch(h.root.innerHTML, /Empezar clase|Lista de asistencia/);
  await choose(h, { mode: 'resume' });
  await roll(h, 'toggle');
  await roll(h, 'save');
  assert.equal(posts(h).length, 1);
  h.navigate('#attendance-p0');
  h.navigate('#home');
  await choose(h, { mode: 'resume', sessionId: 'session-2' });
  complete(response({ ...h.result, state: { academic: { sessions: [{ ...pending, rollCall: snapshot('P', 'P', true) }, next] } } }));
  await settle();
  assert.doesNotMatch(h.root.innerHTML, /Asistencia guardada|>Continuar<|Panel de continuidad/);
  assert.equal((h.root.innerHTML.match(/value="" selected/g) || []).length, 2);
  assert.deepEqual(posts(h).map(([url, opts]) => [url, JSON.parse(opts.body)]), [[`/api/commands/${classConfirm}`, { ...scope, marks: { a: 'P', b: 'P' } }]]);
});

const incidentCommand = 'academic-student-incident-draft';
const disruptionCommand = 'academic-class-disruption-draft';
async function openDraftJourney(actor, { lab = true, confirmed = snapshot('P', 'P', true), save, saveIncident } = {}) {
  const pending = occurrence({ teacherId: actor.id, startClassAvailable: undefined, rollCall: snapshot() });
  const h = await start(false, () => response(view()), { sessions: [pending, { ...pending, id: 'session-2' }] }, {
    actor, lab, students: [{ id: 'a', name: 'Alumno A' }, { id: 'b', name: 'Alumno B' }, { id: 'c', name: 'Fuera del listado' }],
    serveCommand(name, opts, result) {
      if (name === incidentCommand) return saveIncident(opts, result);
      if (name === disruptionCommand) return save(opts, result);
      assert.equal(name, classConfirm);
      result.state.academic.sessions[0].rollCall = confirmed;
      return response(result);
    }
  });
  await choose(h, { mode: 'resume' });
  await roll(h, 'toggle');
  await roll(h, 'save');
  return h;
}

const draftCopy = /Guardado privado · no se publica/;
function saveIncident(opts, result) {
  const {category, type, severity, studentIds, description, measures} = JSON.parse(opts.body);
  const id = new Headers(opts.headers).get('X-Command-Id');
  (result.state.academic.sessions[0].incidentDrafts ??= []).push({id,category,type,severity,studentIds,description,measures});
  return response(result);
}
test('INC-01 persists multiple private records after Continue and reopens without another POST', async () => {
  const h = await openDraftJourney(tutor, {saveIncident});
  assert.doesNotMatch(h.root.innerHTML, draftCopy);
  await roll(h, 'continue');
  assert.match(h.root.innerHTML, /Panel de continuidad[\s\S]*Incidencias del alumnado[\s\S]*Imprevistos generales de clase/);
  assert.match(h.root.innerHTML, draftCopy);
  assert.doesNotMatch(h.root.innerHTML, /<form|Fuera del listado|type="submit"/);
  const [inc, doc] = h.root.innerHTML.split('id="class-disruption-title"');
  assert.match(inc, /type="checkbox"[^>]*value="a"[^>]*>\s*Alumno A/);
  assert.match(inc, /type="checkbox"[^>]*value="b"[^>]*>\s*Alumno B/);
  assert.doesNotMatch(doc, /checkbox|Alumno [AB]/);
  h.draftField('category', 'behavior'); h.draftField('type', 'interrupts');
  h.draftField('pupil', 'c', { checked: true });
  h.draftField('pupil', 'a', { checked: true, block: 'class-disruptions' });
  h.draftAdd('incident'); await settle();
  assert.match(h.root.innerHTML, /Selecciona al menos un alumno/);
  assert.doesNotMatch(h.root.innerHTML, /data-incident-record/);
  h.draftField('pupil', 'a', { checked: true });
  h.draftField('severity', '3');
  h.draftAdd('incident'); await settle();
  h.draftField('category', 'material'); h.draftField('type', 'loses-material');
  h.draftField('pupil', 'b', { checked: true });
  h.draftAdd('incident'); await settle();
  h.draftField('disruption', 'equipment');
  h.draftField('disruption-pupil', 'a', { checked: true });
  h.draftField('disruption', 'a');
  h.draftField('disruption-description', 'Texto provisional', { event: 'input' });
  await h.refresh();
  assert.equal((h.root.innerHTML.match(/data-incident-record/g) || []).length, 2);
  assert.match(h.root.innerHTML, /Interrumpe la clase · Gravedad 3[\s\S]*Alumno A[\s\S]*Pierde el material · Gravedad 1[\s\S]*Alumno B/);
  const disruption = h.root.innerHTML.split('id="class-disruption-title"')[1];
  assert.match(disruption, /value="equipment" selected>Avería de equipos[\s\S]*Texto provisional/);
  assert.doesNotMatch(disruption, /checkbox|Alumno [AB]|value="a"/);
  assert.equal(posts(h).length, 3);
  assert.deepEqual(posts(h).slice(1).map(([url, opts]) => [url,JSON.parse(opts.body)]), [
    ['/api/commands/'+incidentCommand,{...scope,category:'behavior',type:'interrupts',severity:'3',studentIds:['a']}],
    ['/api/commands/'+incidentCommand,{...scope,category:'material',type:'loses-material',severity:'1',studentIds:['b']}]
  ]);
  h.navigate('#attendance-p0'); h.navigate('#home'); await h.refresh();
  await choose(h,{mode:'drafts'});
  assert.equal((h.root.innerHTML.match(/data-incident-record/g) || []).length,2);
  assert.equal(posts(h).length,3);
  assert.equal(h.localAccesses(), 0);
});

test('INC-01 valida las medidas privadas y conserva el borrador si el servidor no las confirma', async () => {
  const keys = [];
  const h = await openDraftJourney(tutor, {saveIncident(opts, result) {
    keys.push(new Headers(opts.headers).get('X-Command-Id'));
    if (keys.length === 1) {
      const wrong = structuredClone(result);
      saveIncident(opts, wrong);
      delete wrong.state.academic.sessions[0].incidentDrafts[0].measures;
      return response(wrong);
    }
    return saveIncident(opts, result);
  }});
  await roll(h, 'continue');
  h.draftField('category', 'behavior');
  h.draftField('type', 'interrupts');
  h.draftField('pupil', 'a', {checked:true});
  const measures = value => h.draftField('measures-description', value, {event:'input'});
  measures('x'.repeat(501));
  h.draftAdd('incident'); await settle();
  assert.match(h.root.innerHTML, /Las medidas no pueden superar/);
  assert.equal(keys.length, 0);
  measures('  Acuerdo <b>individual<\/b>  ');
  h.draftAdd('incident'); await settle();
  assert.match(h.root.innerHTML, /No se pudo confirmar/);
  assert.match(h.root.innerHTML, /Acuerdo &lt;b&gt;/);
  measures('  Acuerdo <b>revisado<\/b>  ');
  h.draftAdd('incident'); await settle();
  assert.equal(keys.length, 2);
  assert.notEqual(keys[0], keys[1]);
  assert.equal(JSON.parse(posts(h).at(-1)[1].body).measures, 'Acuerdo <b>revisado<\/b>');
  assert.match(h.root.innerHTML, /Medidas adoptadas · Acuerdo &lt;b&gt;revisado/);
  assert.doesNotMatch(h.root.innerHTML, /<b>revisado|No se pudo confirmar/);
  assert.doesNotMatch(h.root.innerHTML.split('id="class-disruption-title"')[1], /Acuerdo|Medidas adoptadas/);
  assert.equal(h.localAccesses(), 0);
});

test('INC-01 validates Other, preserves edits on lost or mismatched response and reuses the command key', async () => {
  const keys = [];
  const h = await openDraftJourney(tutor,{saveIncident(opts,result) {
    keys.push(new Headers(opts.headers).get('X-Command-Id'));
    if (keys.length === 1) throw Error('network');
    if (keys.length === 2) {
      const wrong = structuredClone(result);
      saveIncident(opts,wrong);
      wrong.state.academic.sessions[0].incidentDrafts[0].studentIds = ['b'];
      return response(wrong);
    }
    return saveIncident(opts,result);
  }});
  await roll(h,'continue');
  h.draftField('category','other'); h.draftField('type','other'); h.draftField('severity','1');
  h.draftField('pupil','a',{checked:true});
  h.draftAdd('incident'); await settle();
  assert.match(h.root.innerHTML,/Describe la incidencia/);
  h.draftField('incident-description','x'.repeat(501),{event:'input'});
  h.draftAdd('incident'); await settle();
  assert.match(h.root.innerHTML,/500 caracteres/);
  assert.equal(keys.length,0);
  h.draftField('incident-description','<em>Nota</em>',{event:'input'});
  for (let i=0;i<2;i++) {
    h.draftAdd('incident'); h.draftAdd('incident'); await settle();
    assert.match(h.root.innerHTML,/No se pudo confirmar/);
    assert.match(h.root.innerHTML,/&lt;em&gt;Nota/);
    assert.doesNotMatch(h.root.innerHTML,/data-incident-record/);
  }
  h.draftAdd('incident'); await settle();
  assert.ok(keys[0]);
  assert.deepEqual(keys,[keys[0],keys[0],keys[0]]);
  assert.match(h.root.innerHTML,/data-incident-record[\s\S]*&lt;em&gt;Nota/);
  assert.doesNotMatch(h.root.innerHTML,/<em>Nota|No se pudo confirmar/);
  assert.equal(h.localAccesses(),0);
});

test('draft gates preserve the existing step and discard drafts on route, actor or occurrence changes', async () => {
  const legacy = await openDraftJourney(tutor, { lab: false });
  await roll(legacy, 'continue');
  assert.match(legacy.root.innerHTML, /Panel de continuidad/);
  assert.doesNotMatch(legacy.root.innerHTML, draftCopy);
  const denied = await openDraftJourney(tutor, { confirmed: snapshot('P', 'P', false) });
  await roll(denied, 'continue');
  assert.doesNotMatch(denied.root.innerHTML, draftCopy);
  for (const revoke of [
    h => { h.navigate('#attendance-p0'); h.navigate('#home'); },
    h => { h.result.user = { ...tutor, id: 'other' }; },
    h => { h.result.state.academic.sessions[0].closed = true; },
    h => { h.result.state.academic.sessions[0].id = 'different'; },
    h => { h.result.state.academic.sessions[0].rollCall = snapshot('P', 'P', false); },
    async h => { await choose(h, { mode: 'resume', sessionId: 'session-2' }); }
  ]) {
    const h = await openDraftJourney({ ...tutor, role: 'teacher' });
    await roll(h, 'continue');
    assert.match(h.root.innerHTML, draftCopy);
    h.draftField('disruption-description', 'Texto que caduca', { event: 'input' });
    await revoke(h);
    await h.refresh();
    assert.doesNotMatch(h.root.innerHTML, /Guardado privado|Texto que caduca/);
    assert.equal(posts(h).length, 1);
  }
  for (const role of ['family', 'director', 'student']) {
    const h = await openDraftJourney({ ...tutor, role });
    await roll(h, 'continue');
    h.draftField('disruption', 'equipment');
    await h.saveDisruption();
    assert.doesNotMatch(h.root.innerHTML, /Guardado privado|Guardar borrador privado/);
    assert.equal(posts(h).length, 0);
  }
});

const docBlock = h => h.root.innerHTML.split('id="class-disruption-title"')[1] || '';
const savePosts = h => posts(h).filter(([url]) => url === `/api/commands/${disruptionCommand}`);
const savedLabel = /Borrador privado guardado · no publicado/;
const saveError = /No se pudo confirmar el guardado\. Se conserva el borrador\./;

test('DOC-04 saves only the exact live occurrence, with no student fields, and displays private server text', async () => {
  const h = await openDraftJourney(tutor, { save(opts, result) {
    const { category, description } = JSON.parse(opts.body);
    (result.state.academic.sessions[0].disruptionDrafts ??= []).push({ category, ...(description ? { description } : {}) });
    return response(result);
  } });
  await h.saveDisruption();
  assert.equal(savePosts(h).length, 0);
  await roll(h, 'continue');
  await h.saveDisruption();
  assert.match(docBlock(h), /Selecciona una categoría\./);
  assert.equal(savePosts(h).length, 0);
  h.draftField('disruption', 'equipment');
  h.draftField('disruption-pupil', 'a', { checked: true });
  h.draftField('disruption-description', 'x'.repeat(501), { event: 'input' });
  await h.saveDisruption();
  assert.match(docBlock(h), /La descripción no puede superar los 500 caracteres\./);
  assert.equal(savePosts(h).length, 0);
  h.draftField('disruption-description', '  <em>Sin señal</em>  ', { event: 'input' });
  await h.saveDisruption();
  assert.match(docBlock(h), savedLabel);
  assert.match(docBlock(h), /&lt;em&gt;Sin señal&lt;\/em&gt;/);
  assert.doesNotMatch(docBlock(h), /<em>|checkbox|Alumno [AB]/);
  assert.match(docBlock(h), /value="" selected/);
  h.draftField('disruption', 'other');
  await h.saveDisruption();
  await h.refresh();
  assert.equal((docBlock(h).match(new RegExp(savedLabel.source, 'g')) || []).length, 2);
  const writes = savePosts(h);
  assert.deepEqual(writes.map(([, opts]) => JSON.parse(opts.body)), [
    { ...scope, category: 'equipment', description: '<em>Sin señal</em>' }, { ...scope, category: 'other' }
  ]);
  assert.ok(writes.every(([, opts]) => opts.credentials === 'same-origin' && opts.headers.get('X-CSRF-TOKEN') === 'test' && opts.headers.get('X-Command-Id')));
  assert.equal(h.localAccesses(), 0);
});

test('DOC-04 retains input on rejected, mismatched and unchanged command responses', async () => {
  const entry = { category: 'drill', description: 'Texto provisional' };
  const staleRecord = { category: 'equipment', description: 'Ya guardado' };
  const h = await openDraftJourney(tutor, { save(opts, result) {
    const next = structuredClone(result);
    const [row, other] = next.state.academic.sessions;
    switch (savePosts(h).length) {
      case 1: return response({}, 503);
      case 2: other.disruptionDrafts = [entry]; break;
      case 3: next.user.id = 'other'; row.disruptionDrafts.push(entry); break;
      case 4: break; // an older identical record is not an acknowledgement
      case 5: row.disruptionDrafts.push({ ...entry, description: 'Distinto' }); break;
      case 6: row.disruptionDrafts.push(entry); break;
    }
    return response(next);
  } });
  h.result.state.academic.sessions[0].disruptionDrafts = [staleRecord, entry];
  await h.refresh();
  await roll(h, 'continue');
  h.draftField('disruption', 'drill');
  h.draftField('disruption-description', entry.description, { event: 'input' });
  for (let i = 0; i < 5; i++) {
    await h.saveDisruption();
    assert.match(docBlock(h), saveError);
    assert.match(docBlock(h), /value="drill" selected[\s\S]*Texto provisional<\/textarea>/);
    assert.equal((docBlock(h).match(new RegExp(savedLabel.source, 'g')) || []).length, 2);
    assert.doesNotMatch(docBlock(h), /Distinto/);
  }
  await h.saveDisruption();
  assert.doesNotMatch(docBlock(h), saveError);
  assert.equal((docBlock(h).match(new RegExp(savedLabel.source, 'g')) || []).length, 3);
  assert.equal(new Set(savePosts(h).map(([, opts]) => opts.headers.get('X-Command-Id'))).size, 1);
});

test('DOC-04 ignores late acknowledgements and cannot submit off-lab or when the live scope is revoked', async () => {
  const off = await openDraftJourney(tutor, { lab: false });
  await roll(off, 'continue');
  await off.saveDisruption();
  assert.equal(savePosts(off).length, 0);
  assert.equal(docBlock(off), '');
  for (const revoke of [
    h => { h.navigate('#attendance-p0'); h.navigate('#home'); },
    h => { h.result.user = { ...tutor, id: 'foreign' }; },
    h => { h.result.today = '2026-11-10'; },
    h => { h.result.state.academic.sessions[0].group = '3B'; },
    h => { h.result.state.academic.sessions[0].closed = true; },
    h => { h.result.state.academic.sessions[0].teacherId = 'foreign'; },
    h => { h.result.state.academic.sessions[0].rollCall = snapshot('P', 'P', false); }
  ]) {
    let complete;
    const h = await openDraftJourney(tutor, { save: () => new Promise(resolve => { complete = resolve; }) });
    await roll(h, 'continue');
    h.draftField('disruption', 'external');
    const ack = structuredClone(h.result);
    ack.state.academic.sessions[0].disruptionDrafts = [{ category: 'external' }];
    await h.saveDisruption();
    await h.saveDisruption();
    assert.equal(savePosts(h).length, 1);
    revoke(h);
    await h.refresh();
    complete(response(ack));
    await settle();
    await h.saveDisruption();
    assert.equal(savePosts(h).length, 1);
    assert.equal(docBlock(h), '');
    assert.equal(h.feedback.textContent, '');
  }
});

test('the existing CSRF retry reuses the start command ID and never opens a denied list', async () => {
  const h = await start(false, () => response(view()), { sessions: [occurrence()] }, {
    actor: tutor, serveCommand: () => response({}, 403)
  });
  await choose(h);
  const writes = posts(h);
  assert.equal(writes.length, 2);
  assert.ok(writes.every(([url, opts]) => url === `/api/commands/${classStart}` && opts.body === writes[0][1].body &&
    opts.headers.get('X-Command-Id') === writes[0][1].headers.get('X-Command-Id')));
  assert.equal(h.calls.filter(([url]) => url === '/api/auth/csrf').length, 2);
  assert.equal(h.feedback.textContent, 'No se pudo empezar la clase. Actualiza el horario e inténtalo de nuevo.');
  assert.doesNotMatch(h.root.innerHTML, /Lista de asistencia|>Continuar<|Panel de continuidad/);
});

test('a nominal teacher without a main group uses the Madrid clock and the exact projected center', async () => {
  const actor = { id: 'staff-42', role: 'teacher', name: 'Docente' };
  const nominal = { ...occurrence(), teacherId: actor.id, group: '4B', centerId: '37' };
  const other = { ...nominal, id: 'other', teacherId: 'staff-43' };
  const midnightMadrid = '2040-04-14T22:13:00Z';
  const h = await start(false, opts => response(opts.method === 'POST'
    ? view('saved', midnightMadrid) : view()), { sessions: [nominal, other] }, {
    actor, nominal: true,
    serveCommand(name, opts, result) {
      assert.equal(name, classStart);
      assert.deepEqual(JSON.parse(opts.body), { ...scope, centerId: '37', group: '4B' });
      delete nominal.startClassAvailable;
      nominal.rollCall = snapshot();
      return response(result);
    }
  });
  assert.match(h.root.innerHTML, /Fecha de Madrid: 2040-04-15/);
  assert.doesNotMatch(h.root.innerHTML, /Fichaje de demostración/);
  await h.click('in');
  assert.match(h.root.innerHTML, /Registrar salida/);
  assert.equal(h.calls.filter(([url]) => url === path).length, 0);
  assert.equal(h.calls.filter(([url, opts]) => url === '/api/teacher-clock' && opts.method === 'POST').length, 1);
  await choose(h, { group: '4B', sessionId: 'other' });
  assert.equal(h.calls.filter(([url]) => url.includes(classStart)).length, 0);
  await choose(h, { group: '4B' });
  assert.match(h.root.innerHTML, /Asistencia de clase/);
});

test('an interrupted notification stream updates only the connection note, keeping the focused content mounted', async () => {
  const h = await start(true, () => response(view()), { sessions: [] });
  const note = { setAttribute(key, value) { this[key] = value; } };
  const query = h.document.querySelector;
  h.document.querySelector = key => key === '#contenido > .demo-note' ? note : query(key);
  const focused = h.document.activeElement = { id: 'contenido' };
  Object.defineProperty(h.root, 'innerHTML', {
    set() { h.document.activeElement = null; }
  });
  h.streams[0].onerror();
  assert.equal(h.document.activeElement, focused);
  assert.match(note.textContent, /Conexión de avisos interrumpida/);
  assert.equal(note['aria-live'], 'polite');
});

test('staff accounts omit inbox transport, including when switching from and back to an authorized account', async () => {
  const h = await start(true, () => response(view()), { sessions: [] });
  const demo = h.result.user;
  assert.equal(h.streams.length, 1);
  assert.match(h.root.innerHTML, /href="#notifications"/);
  h.result.user = { id: 'staff-42', role: 'teacher', name: 'Docente' };
  h.result.capabilities = { teacherDay: true };
  const count = h.calls.filter(([url]) => url.startsWith('/api/notifications')).length;
  await h.refresh();
  assert.equal(h.streams[0].closed, true);
  assert.equal(h.streams.length, 1);
  assert.equal(h.calls.filter(([url]) => url.startsWith('/api/notifications')).length, count);
  assert.doesNotMatch(h.root.innerHTML, /href="#notifications"|data-inbox-status/);
  assert.match(h.root.innerHTML, /href="#profile"|Sesiones asignadas según el horario del centro/);
  h.streams[0].onerror();
  assert.doesNotMatch(h.root.innerHTML, /Conexión de avisos interrumpida/);
  h.navigate('#notifications');
  assert.doesNotMatch(h.root.innerHTML, /Bandeja de notificaciones/);
  h.result.user = demo;
  h.result.capabilities = { teacherDayDemo: true };
  await h.refresh();
  assert.equal(h.streams.length, 2);
  assert.match(h.root.innerHTML, /href="#notifications"/);
});
