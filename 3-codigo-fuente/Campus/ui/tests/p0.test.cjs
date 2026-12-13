'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function connectedHarness(fetchImpl) {
  const listeners = {};
  const focused = [];
  const root = { innerHTML: '' };
  const doc = { querySelector: s => s === '[data-app]' ? root : null, addEventListener: (n, f) => listeners[n] = f, visibilityState: 'visible', getElementById: id => ({focus: () => focused.push(id), remove: () => { if (id === 'calendar-minimum') root.innerHTML = root.innerHTML.replace(/<section id="calendar-minimum"[\s\S]*?<\/section>/, ''); }}) };
  const win = { location: { hash: '' }, addEventListener: () => {} };
  class TestFormData { constructor(form) { this.form = form; } get(name) { return this.form.values?.[name] ?? null; } entries() { return Object.entries(this.form.values || [])[Symbol.iterator](); } }
  const context = { window: win, document: doc, fetch: fetchImpl, Headers, FormData: TestFormData, URLSearchParams, URL, crypto: { randomUUID: () => 'test-command-uuid' }, EventSource: class { addEventListener(name, callback) { listeners[`sse:${name}`] = callback; } close() {} }, setInterval: () => 1, clearInterval() {}, console };
  vm.runInNewContext(fs.readFileSync(require.resolve('../core.js'), 'utf8'), context);
  for (const file of ['../modules/attendance-p0.js', '../modules/calendar-display.js', '../modules/teacher-day.js', '../connected.js']) vm.runInNewContext(fs.readFileSync(require.resolve(file), 'utf8'), context);
  return { app: win.Edu, root, listeners, win, focused, doc };
}
const response = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

const tick = () => new Promise(resolve => setImmediate(resolve));
const actor = (role, extra = {}) => ({id: 'actor', name: 'Sintético', label: role, role, group:'3A', ...extra});
function fixture(h, form) {
  form.tagName = 'FORM'; form.reportValidity = () => true;
  h.listeners.submit({ target: {closest: () => form}, preventDefault() {} });
}
function start(role, data, handler = async () => response({}, 403)) {
  const calls = [];
  const user = actor(role, data.actor);
  if (role === 'family') { delete user.group; delete user.studentId; }
  const bootstrap = { user, people: [], students: role === 'family' ? [] : [{id:'s1',name:'Sintética',group:'3A'}], today:'2026-01-01', state:data.state, capabilities:data.capabilities };
  const h = connectedHarness(async (url, opts = {}) => {
    calls.push([url, opts]);
    if (url === '/api/bootstrap' && opts.cache !== 'no-store') return response(structuredClone(bootstrap));
    if (url === '/api/auth/demo') return response({enabled:true, users:['admin','prof_normal','prof_tutor','prof_director','prof_jefatura','alu_acneae','alu_normal','fam_normal'].map(username=>({username}))});
    if (url === '/api/auth/csrf') return response({token:'synthetic'});
    if (url === '/api/notifications') return response([]);
    return handler(url,opts,bootstrap);
  });
  h.win.location.hash = '#attendance-p0'; h.app.start(true);
  return { ...h, calls };
}
async function openHome(initialRole, initialSessions, today = '2026-11-09', id = 'actor') {
  const calls = [];
  const session = (sessionId, date, subject, teacherId = id) => ({ id: sessionId, date, subject, teacherId, time: '09:00–09:50', group: '3A', room: 'Aula 3A' });
  const preview = [{ ...session('preview', today, 'Previsión estática'), day: 1, kind: 'class' }, { day: 1, kind: 'break', subject: 'Recreo estático' }];
  let sessions = initialSessions(session), role = initialRole;
  const h = connectedHarness(async url => {
    calls.push(url);
    if (url !== '/api/bootstrap') return response([]);
    return response({ user: actor(role, { id }), today, state: {
      academic: { sessions, timetable: preview }, counters: { session: 8 }
    } });
  });
  h.win.location.hash = '#home'; h.app.start(true);
  await tick();
  function click(action, dataset) {
    const button = { dataset: { action, ...dataset }, closest: () => null, type: 'button' };
    h.listeners.click({ target: { closest: () => button }, preventDefault() {} });
  }
  return {
    ...h, calls, view: value => click('p0-agenda-view', { view: value }),
    async project(nextRole, nextSessions) {
      role = nextRole; sessions = nextSessions(session);
      await h.app.reloadConnected();
    }
  };
}

test('Horario efectivo Día uses only valid, dated sessions assigned to the connected teacher', async () => {
  const h = await openHome('teacher', session => [
    session('today', '2026-11-09', 'Sesión propia'),
    session('undated', undefined, 'Sin fecha'),
    session('invalid', '2026-11-31', 'Fecha imposible'),
    session('timestamp', '2026-11-09T00:00:00Z', 'Fecha con hora'),
    session('other-day', '2026-11-10', 'Sesión de mañana'),
    session('foreign', '2026-11-09', 'Sesión ajena', 'actor '),
    session('unassigned', '2026-11-09', 'Sin asignación', ''),
    session(' ', '2026-11-09', 'Sin identificador')
  ]);
  assert.match(h.root.innerHTML, /aria-pressed="true">Día<\/button>/);
  assert.match(h.root.innerHTML, /<h3>Sesión propia<\/h3>/);
  assert.doesNotMatch(h.root.innerHTML, /Sin fecha|Fecha imposible|Fecha con hora|Sesión de mañana|Sesión ajena|Sin asignación|Sin identificador|Previsión estática|Recreo estático/);
});

test('basic agenda shows only the assigned teacher’s closed lesson and homework, even without roll call', async () => {
  const rows = session => {
    const closed = { ...session('c', '2026-11-09', 'Lengua'), closed: true,
      lesson: 'Lectura <b>final</b>', homework: 'A & B', incident: 'Dato privado' };
    return [closed,
      { ...closed, id: 'open', closed: false, lesson: 'Sin cerrar', homework: 'Borrador' },
      { ...closed, id: 'other', teacherId: 'other', lesson: 'Ajena', homework: 'Otro docente' },
      { ...closed, id: 'group', group: '4B', lesson: 'Otro grupo', homework: 'Sin asignación' }];
  };
  const h = await openHome('tutor', rows);
  const calls = h.calls.slice();
  for (const view of ['day', 'week']) {
    h.view(view);
    assert.match(h.root.innerHTML, /Cerrada · solo lectura/);
    assert.match(h.root.innerHTML, /Contenido<\/dt><dd>Lectura &lt;b&gt;final&lt;\/b&gt;/);
    assert.match(h.root.innerHTML, /Deberes<\/dt><dd>A &amp; B/);
    assert.equal(h.root.innerHTML.match(/<dt>Deberes<\/dt>/g).length, 1);
    assert.doesNotMatch(h.root.innerHTML, /Dato privado|Ajena|Otro docente|Otro grupo|Sin asignación|Sin cerrar|Borrador|data-class-close/);
  }
  assert.deepEqual(h.calls, calls);
  await h.project('family', rows);
  assert.doesNotMatch(h.root.innerHTML, /Lectura &lt;|Deberes|Dato privado/);
});

test('Horario efectivo Semana spans the canonical Monday through Sunday across a year boundary', async () => {
  const h = await openHome('tutor', session => [
    session('sun-before', '2026-12-27', 'Domingo anterior'),
    session('sun', '2027-01-03', 'Domingo actual'),
    session('mon', '2026-12-28', 'Lunes actual'),
    session('mon-after', '2027-01-04', 'Lunes posterior'),
    session('invalid', '2026-12-32', 'Fecha imposible'),
    session('undated', null, 'Sin fecha')
  ], '2027-01-03');
  const calls = h.calls.slice(), state = JSON.stringify(h.app.state);
  const selector = '[data-action="p0-agenda-view"][data-view="week"]';
  let focus = 0;
  const query = h.doc.querySelector;
  h.doc.querySelector = s => s === selector ? { focus: () => focus++ } : query(s);
  h.view('week');
  assert.match(h.root.innerHTML, /aria-pressed="true">Semana<\/button>/);
  assert.match(h.root.innerHTML, /Lunes actual[\s\S]*Domingo actual/);
  assert.doesNotMatch(h.root.innerHTML, /Domingo anterior|Lunes posterior|Fecha imposible|Sin fecha|Previsión estática|Recreo estático/);
  assert.equal(focus, 1);
  assert.deepEqual(h.calls, calls);
  assert.equal(JSON.stringify(h.app.state), state);
});

test('Horario efectivo Día y Semana follow the current projection after an accepted substitute assignment', async () => {
  const accepted = (session, teacherId) => session('accepted', '2026-11-09', 'Clase reasignada', teacherId);
  const undated = session => session('undated', null, 'Clase sin fechar');
  const original = await openHome('teacher', session => [accepted(session, 'teacher-1'), undated(session)], undefined, 'teacher-1');
  const recipient = await openHome('tutor', session => [undated(session)], undefined, 'tutor-1');
  for (const view of ['day', 'week']) {
    original.view(view); recipient.view(view);
    assert.match(original.root.innerHTML, /Clase reasignada/);
    assert.doesNotMatch(recipient.root.innerHTML, /Clase reasignada|Clase sin fechar/);
  }
  await original.project('teacher', session => [undated(session)]);
  await recipient.project('tutor', session => [accepted(session, 'tutor-1'), undated(session)]);
  for (const [view, period] of [['day', 'este día'], ['week', 'esta semana']]) {
    original.view(view); recipient.view(view);
    assert.match(original.root.innerHTML, new RegExp(`No hay sesiones fechadas disponibles para ${period}\\.`));
    assert.doesNotMatch(original.root.innerHTML, /Clase reasignada|Clase sin fechar|No hay clases/);
    assert.match(recipient.root.innerHTML, /Clase reasignada/);
    assert.doesNotMatch(recipient.root.innerHTML, /Clase sin fechar/);
  }
});

test('Horario does not appear on management Home or change the connected workspace route gate', async () => {
  const h = await openHome('head', session => [session('own', '2026-11-09', 'Dato académico')]);
  assert.match(h.root.innerHTML, /Sin estado de jornada disponible para este perfil/);
  assert.doesNotMatch(h.root.innerHTML, /Dato académico|p0-agenda-view/);
  const teacher = await openHome('teacher', () => []);
  assert.doesNotMatch(teacher.root.innerHTML, /href="#workspace"/);
  teacher.win.location.hash = '#workspace';
  teacher.app.refresh();
  assert.equal(teacher.win.location.hash, '#home');
});

test('teacher saves only assigned attendance via the confirmed contract', async () => {
  const h = start('teacher',{state:{academic:{sessions:[{id:'a',date:'2026-11-09',group:'3A',teacherId:'actor',attendance:[{studentId:'s1',status:'Presente'}]}]}}});
  await tick(); h.win.location.hash='#attendance-p0'; h.app.refresh();
  assert.match(h.root.innerHTML,/P · Presente/); assert.match(h.root.innerHTML,/Guardar asistencia/);
  assert.match(h.root.innerHTML,/J · Justificada/);
  assert.match(h.root.innerHTML,/R · Retraso/);
  fixture(h,{dataset:{action:'academic-attendance'}, values:{centerId:'demo-campus',group:'3A',sessionId:'a',studentId:'s1',date:'2026-11-09',status:'Justificada'}});
  await tick(); const post = h.calls.find(([url]) => url.endsWith('/academic-attendance'))[1];
  assert.equal(post.headers.get('X-Command-Id'),'test-command-uuid'); assert.equal(post.headers.get('X-CSRF-TOKEN'),'synthetic');
  assert.deepEqual(JSON.parse(post.body),{centerId:'demo-campus',group:'3A',sessionId:'a',studentId:'s1',date:'2026-11-09',status:'Justificada'});
  assert.equal(h.app.state.academic.sessions[0].attendance[0].status,'Presente');
  const attempts = h.calls.filter(([url]) => url.endsWith('/academic-attendance')).length;
  fixture(h,{dataset:{action:'academic-attendance'}, values:{centerId:'demo-campus',group:'3A',sessionId:'a',studentId:'s1',date:'2026-11-08',status:'Justificada'}});
  await tick();
  assert.equal(h.calls.filter(([url]) => url.endsWith('/academic-attendance')).length,attempts);
});
test('SSE bootstrap restores focused Home navigation after repaint, but not after role loss', async () => {
  const bootstrap = (role, name) => response({ user:actor(role,{name}), state:{} });
  let requests = 0, release;
  const h = connectedHarness(async url => {
    if (url !== '/api/bootstrap') return response([]);
    if (++requests === 1) return bootstrap('teacher','Inicial');
    return new Promise(resolve => { release = resolve; });
  });
  h.app.start(true);
  await tick();
  assert.equal(h.win.location.hash,'#home');
  let markup = h.root.innerHTML;
  const link = () => ({ getAttribute: name => name === 'href' ? '#attendance-p0' : null, focus() { h.doc.activeElement = this; } });
  let currentLink = link();
  Object.defineProperty(h.root,'innerHTML',{get:()=>markup,set:value=>{
    markup = value; h.doc.activeElement = null;
    currentLink = value.includes('>Abrir asistencia</a>') ? link() : null;
  }});
  h.doc.querySelectorAll = selector => selector === '#contenido a[href^="#"]' && currentLink ? [currentLink] : [];
  h.listeners['sse:notification']();
  await tick();
  const originalLink = currentLink;
  originalLink.focus();
  release(bootstrap('teacher','Actualizada'));
  await tick();
  assert.match(h.root.innerHTML,/Actualizada/);
  assert.notEqual(currentLink,originalLink);
  assert.equal(h.doc.activeElement,currentLink);
  h.listeners['sse:notification']();
  await tick();
  release(bootstrap('student','Sin acceso'));
  await tick();
  assert.equal(h.app.user().role,'student');
  assert.doesNotMatch(h.root.innerHTML,/Abrir asistencia/);
  assert.equal(h.doc.activeElement,null);
});
for (const editor of ['.p0-attendance form', '[data-class-close]', '[data-action="practice-save"]']) {
  test(`SSE bootstrap protects the active editor ${editor} while an update is in flight`, async () => {
    const session = {id:'a',date:'2026-11-09',group:'3A',teacherId:'actor',subject:'Original',attendance:[{studentId:'s1',status:'Justificada'}]};
    const bootstrap = subject => ({ user:actor('teacher'), students:[{id:'s1',name:'Sintética'}], state:{academic:{sessions:[{...session,subject}]}} });
    let requests = 0, release;
    const h = connectedHarness(async url => {
      if (url !== '/api/bootstrap') return response([]);
      if (++requests === 2) return new Promise(resolve => { release = resolve; });
      return response(bootstrap(requests === 1 ? 'Original' : 'Actualizada'));
    });
    h.app.start(true);
    await tick();
    h.listeners['sse:notification']();
    await tick();
    assert.equal(requests,2);
    h.win.location.hash='#attendance-p0'; h.app.refresh();
    const original = h.root.innerHTML;
    assert.match(original,/Original/);
    // Match a complete selector within a CSS selector list, never a partial name.
    h.doc.activeElement = {
      closest: selectors => selectors.split(',').some(css => css.trim() === editor) ? {} : null
    };
    release(response(bootstrap('Respuesta en vuelo')));
    await tick();
    assert.equal(h.app.state.academic.sessions[0].subject,'Original');
    assert.equal(h.root.innerHTML,original);
    h.listeners['sse:notification']();
    await tick();
    assert.equal(requests,2);
    await h.app.reloadConnected();
    assert.equal(requests,3);
    assert.match(h.root.innerHTML,/Actualizada/);
  });
}
test('family consumes only a fresh authorized bootstrap projection and clears it on same-session revoke', async () => {
  let granted = true;
  const h=start('family',{state:{family:{attendance:[{subject:'Old secret'}]}},capabilities:{familyAttendanceRead:true}}, async (url, opts, bootstrap) => {
    assert.equal(url,'/api/bootstrap'); assert.equal(opts.cache,'no-store'); assert.equal(opts.credentials,'same-origin');
    return response({...bootstrap,capabilities:{familyAttendanceRead:granted},state:{family:{attendance:granted ? [{sessionId:'a',date:'2026-01-01',subject:'New subject',status:'Justificada'}] : [{subject:'Unauthorized row'}]}}});
  });
  await tick(); h.win.location.hash='#attendance-p0'; h.app.refresh();
  assert.match(h.root.innerHTML,/Consultar asistencia/); assert.doesNotMatch(h.root.innerHTML,/Old secret|family-attendance-grant/);
  fixture(h,{dataset:{action:'p0-family-read'}}); await tick(); assert.match(h.root.innerHTML,/New subject/); assert.match(h.root.innerHTML,/Justificada/);
  granted=false; fixture(h,{dataset:{action:'p0-family-read'}}); await tick();
  assert.doesNotMatch(h.root.innerHTML,/Old secret|New subject|Unauthorized row|Consultar asistencia/); assert.match(h.root.innerHTML,/No tienes acceso/);
  assert.equal(h.app.user().id,'actor'); assert.equal(h.app.state.family.attendance, undefined);
  const requests = h.calls.filter(([url, opts])=>url==='/api/bootstrap' && opts.cache==='no-store');
  fixture(h,{dataset:{action:'p0-family-read'}}); await tick();
  assert.equal(h.calls.filter(([url, opts])=>url==='/api/bootstrap' && opts.cache==='no-store').length,requests.length);
  assert.ok(h.calls.every(([url])=>!url.startsWith('/api/family/attendance')));
});
test('attendance fails closed for an HTTP denial or a bootstrap with the wrong actor', async () => {
  for (const reason of ['403', 'actor mismatch']) {
    const h=start('family',{state:{family:{}},capabilities:{familyAttendanceRead:true}}, async (_url, _opts, bootstrap) => reason==='403' ? response({},403) : response({...bootstrap,user:{...bootstrap.user,id:'different'},state:{family:{attendance:[{subject:'Wrong account'}]}}}));
    await tick(); h.win.location.hash='#attendance-p0'; h.app.refresh();
    assert.match(h.root.innerHTML,/Consultar asistencia/);
    fixture(h,{dataset:{action:'p0-family-read'}}); await tick();
    assert.doesNotMatch(h.root.innerHTML,/Wrong account/); assert.equal(h.app.user().id,'actor');
    assert.match(h.root.innerHTML,reason==='403' ? /No tienes acceso/ : /No se pudo consultar/);
  }
});
test('director submits versioned grants and revocations from server rows', async () => {
  const h=start('director',{state:{family:{attendanceGrants:[{familyId:'f',studentId:'s1',centerId:'demo-campus',groupId:'3A',granted:false,version:0}]}},capabilities:{attendanceGrants:true}});
  await tick(); h.win.location.hash='#attendance-p0'; h.app.refresh(); assert.match(h.root.innerHTML,/Conceder acceso/);
  fixture(h,{dataset:{action:'family-attendance-grant'}, values:{centerId:'demo-campus',group:'3A',studentId:'s1',familyId:'f',version:'0',confirmed:'yes'}});
  await tick(); assert.deepEqual(JSON.parse(h.calls.find(([url])=>url.endsWith('family-attendance-grant'))[1].body),{centerId:'demo-campus',group:'3A',studentId:'s1',familyId:'f',version:0});
  h.app.state.family.attendanceGrants[0].granted=true; h.app.state.family.attendanceGrants[0].version=1; h.app.refresh(); assert.match(h.root.innerHTML,/Revocar acceso/);
  fixture(h,{dataset:{action:'family-attendance-revoke'}, values:{centerId:'demo-campus',group:'3A',studentId:'s1',familyId:'f',version:'1',confirmed:'yes'}});
  await tick(); assert.deepEqual(JSON.parse(h.calls.find(([url])=>url.endsWith('family-attendance-revoke'))[1].body),{centerId:'demo-campus',group:'3A',studentId:'s1',familyId:'f',version:1});
});

test('connected P0 demo opens with a required, empty profile selection', async () => {
  const h = connectedHarness(async url => {
    if (url === '/api/auth/demo') return response({ enabled: true, password: 'synthetic-test-only', users: [{ username: 'prof_normal' }] });
    return response({ user: null, state: {}, capabilities: {} });
  });
  h.app.start(true);
  await tick();
  const opening = h.root.innerHTML.match(/<select name="username" required>(<option[^>]*>[^<]*<\/option>)/);
  assert.ok(opening, 'the demo provides a required profile selector');
  assert.match(opening[1], /^<option value="" disabled selected>Selecciona un perfil<\/option>$/);
  assert.match(h.root.innerHTML, /<option value="prof_normal">Profesor normal<\/option>/);
  assert.match(h.root.innerHTML, /<input name="username" autocomplete="username" required>/);
});

test('seven demo profiles supplied by the enabled endpoint; no minor chat route', async () => {
  const h=connectedHarness(async url => {
    if (url==='/api/auth/demo') return response({enabled:true,password:'synthetic-test-only',users:['prof_normal','prof_tutor','prof_jefatura','prof_director','admin','fam_normal','alu_normal','alu_acneae'].map(username=>({username}))});
    return response({user:null,state:{},capabilities:{}});
  });
  h.app.start(true); await tick();
  assert.deepEqual([...h.root.innerHTML.matchAll(/<option value="([^"]+)"/g)].map(m=>m[1]),['prof_normal','prof_tutor','prof_jefatura','prof_director','admin','fam_normal','alu_normal']);
  assert.match(h.root.innerHTML,/p0-demo-only/); assert.doesNotMatch(h.root.innerHTML,/alu_acneae/);
  const student=start('student',{state:{}}); await tick(); student.win.location.hash='#family'; student.app.refresh();
  assert.equal(student.win.location.hash,'#home'); assert.match(student.root.innerHTML,/chat de menores permanece desactivado/); assert.doesNotMatch(student.root.innerHTML,/href="#family"/);
});
test('a delayed family response cannot restore data after logout', async () => {
  let finish;
  const h=start('family',{state:{family:{}},capabilities:{familyAttendanceRead:true}}, async (url, _opts, bootstrap)=>{
    if (url==='/api/bootstrap') return new Promise(resolve=>{finish=()=>resolve(response({...bootstrap,state:{family:{attendance:[{subject:'Late private row'}]}}}));});
    if (url==='/api/auth/logout') return response(null,204);
    throw Error(url);
  });
  await tick(); h.win.location.hash='#attendance-p0'; h.app.refresh(); fixture(h,{dataset:{action:'p0-family-read'}});
  await tick(); assert.equal(typeof finish,'function');
  const logout={type:'button',dataset:{action:'logout'},closest:()=>null};
  h.listeners.click({target:{closest:selector=>selector==='[data-action]' ? logout : null}});
  await tick(); assert.equal(h.app.user(),null);
  finish(); await tick();
  assert.doesNotMatch(h.root.innerHTML,/Late private row/); assert.equal(h.app.state.family,undefined);
});


test('keyboard login success focuses main even when the incoming hash was already home', async () => {
  let signedIn = false;
  const h=connectedHarness(async url => {
    if (url==='/api/auth/demo') return response({enabled:false});
    if (url==='/api/auth/csrf') return response({token:'synthetic'});
    if (url==='/api/auth/login') { signedIn=true; return response({}); }
    if (url==='/api/bootstrap') return response({user:signedIn ? actor('teacher') : null, people:[], students:[], state:{}, capabilities:{}});
    if (url==='/api/notifications') return response([]);
    throw Error(url);
  });
  h.win.location.hash='#home'; h.app.start(true); await tick();
  fixture(h,{dataset:{action:'login'}, values:{username:'synthetic',password:'test-only'}});
  await tick(); assert.equal(h.app.user().id,'actor');
  assert.match(h.root.innerHTML,/id="contenido" tabindex="-1"/);
  assert.deepEqual(h.focused,['contenido']);
});

test('teacher tables are named by session and Save retains the visible label plus pupil context', async () => {
  const h=start('teacher',{state:{academic:{sessions:[{id:'a',date:'2026-11-09',group:'3A',teacherId:'actor',subject:'Ciencias & arte',time:'09:00',attendance:[{studentId:'s1',status:'Presente'}]},{id:'b',group:'3A',teacherId:'actor',subject:'Lengua',time:'10:00',attendance:[]}]}}});
  await tick(); h.win.location.hash='#attendance-p0'; h.app.refresh();
  assert.match(h.root.innerHTML,/aria-label="Asistencia · Ciencias &amp; arte · 09:00"/);
  assert.match(h.root.innerHTML,/aria-label="Asistencia · Lengua · 10:00"/);
  assert.match(h.root.innerHTML,/<section class="card p0-teacher-session">.*<table><caption>Asistencia · Ciencias &amp; arte · 09:00<\/caption>/);
  assert.match(h.root.innerHTML,/<th scope="row">Sintética<\/th><td>Presente<\/td><td><form[^>]*>.*<label class="field">Estado de Sintética<select name="status" required>.*<\/select><\/label><button[^>]*aria-label="Guardar asistencia de Sintética"[^>]*>Guardar asistencia<\/button>/);
});


test('synthetic timetable resource matches the validated generator subset', () => {
  const fixtures = '../../infrastructure/demo-fixtures/academic/';
  const { fromSeedSql, generate, validate } = require(fixtures + 'generate-goal-timetable.cjs');
  const source = fromSeedSql(fs.readFileSync(require.resolve(fixtures + 'goal_demo_seed.sql'), 'utf8'));
  const timetable = generate(source);
  assert.equal(validate(timetable, source).ok, true);
  const expected = timetable.lessons.filter(row => row.group_code === 'PRI-3A')
    .map(({ day, start, end, subject_code: subject }) => ({ day, start, end, subject }));
  assert.equal(expected.length, 25);
  assert.deepEqual(require('../../backend/src/main/resources/demo/goal-timetable-3a.json'), expected);
});

for (const teacherDayDemo of [false, true]) {
  test(`connected teacher welcome uses the server identity and rotates only in Inicio (teacherDayDemo=${teacherDayDemo})`, async () => {
    let payload = {
      user: actor('teacher', { id: 'u-teacher', name: 'Docente <servidor>' }),
      today: '2026-11-09', state: {}, capabilities: { teacherDayDemo }
    };
    const calls = [];
    const h = connectedHarness(async url => {
      calls.push(url);
      return response(url === '/api/bootstrap' ? payload : []);
    });
    h.app.start(true);
    await tick();
    assert.equal(h.win.location.hash, '#home');
    assert.match(h.root.innerHTML, /Buenos días, Docente &lt;servidor&gt;/);
    assert.match(h.root.innerHTML, /<button class="button secondary" type="button" data-action="teacher-welcome-next" aria-controls="teacher-welcome-phrase">Probar otra frase<\/button>/);
    const initial = h.root.innerHTML.match(/<p id="teacher-welcome-phrase" aria-live="polite">([^<]+)<\/p>/)?.[1];
    assert.ok(initial);
    const phrase = { textContent: initial };
    h.doc.getElementById = id => id === 'teacher-welcome-phrase' ? phrase : null;
    const button = { dataset: { action: 'teacher-welcome-next' }, closest: () => null };
    const click = () => h.listeners.click({ target: { closest: selector => selector === '[data-action]' ? button : null } });
    const markup = h.root.innerHTML;
    const requests = calls.slice();
    click();
    await tick();
    assert.notEqual(phrase.textContent, initial);
    assert.equal(h.root.innerHTML, markup);
    assert.deepEqual(calls, requests);
    assert.match(markup, /href="#attendance-p0">Abrir asistencia/i);

    payload = { ...payload, user: actor('family', { name: 'Familia sintética' }) };
    await h.app.reloadConnected();
    assert.match(h.root.innerHTML, /Hola, Familia sintética/);
    assert.doesNotMatch(h.root.innerHTML, /Buenos días|Probar otra frase/);
    const rotated = phrase.textContent;
    click();
    assert.equal(phrase.textContent, rotated);
  });
}

test('connected Inicio renders a separate synthetic timetable only for the current 3A teacher', async () => {
  let payload = {
    user: actor('teacher', { id: 'u-teacher' }), today: '2026-11-09',
    state: {}, capabilities: { calendarRead: false }, calendar: [],
    syntheticTimetablePreview: { group: '3A', lessons: [{ day: 'MON', start: '09:00', end: '09:50', subject: 'LENG' }] }
  };
  const h = connectedHarness(async url => response(url === '/api/bootstrap' ? payload : []));
  h.app.start(true);
  await tick();
  assert.match(h.root.innerHTML, /Vista previa del horario sintético · Grupo 3A/);
  assert.match(h.root.innerHTML, /Lunes.*09:00.*09:50.*LENG/);
  assert.doesNotMatch(h.root.innerHTML, /Sesión sintética de calendario|datetime="\d{4}-/);
  assert.match(h.root.innerHTML, /datetime="09:00"/);
  for (const user of [actor('teacher', { id: 'u-teacher', group: '3B' }),
    actor('tutor', { id: 'u-tutor' }), actor('student'), actor('family')]) {
    payload = { ...payload, user };
    await h.app.reloadConnected();
    assert.doesNotMatch(h.root.innerHTML, /Vista previa del horario sintético|LENG/);
  }
  payload = { ...payload, user: actor('teacher', { id: 'u-teacher' }) };
  await h.app.reloadConnected();
  assert.match(h.root.innerHTML, /Vista previa del horario sintético/);
  h.app.calendar.clear();
  assert.doesNotMatch(h.root.innerHTML, /Vista previa del horario sintético/);
  delete payload.syntheticTimetablePreview;
  await h.app.reloadConnected();
  assert.doesNotMatch(h.root.innerHTML, /Vista previa del horario sintético/);
});

test('connected Inicio shows only a current calendar projection and preserves its offset and precision', async () => {
  const startsAt = '2026-12-08T10:00:02.123456789+01:00';
  const title = 'Sesión sintética de calendario';
  const bootstrap = (role, granted) => response({
    user: actor(role), today: '2026-11-09', state: {},
    capabilities: { calendarRead: granted },
    calendar: granted ? [{ title, centerId: 'demo-campus', group: '3A', startsAt, zone: 'Europe/Madrid' }] : []
  });
  for (const role of ['teacher', 'tutor', 'director']) {
    let next = bootstrap(role, role === 'director');
    const h = connectedHarness(async url => url === '/api/bootstrap' ? next : response([]));
    h.app.start(true);
    await tick();
    assert.doesNotMatch(h.root.innerHTML, /Sesión sintética de calendario/);
    if (role === 'director') continue;
    for (const denied of [bootstrap(role, false), response({}, 503), response(null), response({}, 401)]) {
      next = bootstrap(role, true);
      await h.app.reloadConnected();
      assert.match(h.root.innerHTML, /Sesión sintética de calendario/);
      assert.ok(h.root.innerHTML.includes(`datetime="${startsAt}"`));
      assert.match(h.root.innerHTML, /10:00:02.*GMT\+1.*Europe\/Madrid/);
      assert.match(h.root.innerHTML, /F02\/F03/);
      assert.equal(h.app.today, '2026-11-09');
      next = denied;
      await h.app.reloadConnected();
      assert.doesNotMatch(h.root.innerHTML, /Sesión sintética de calendario|datetime=|F02\/F03/);
    }
  }
  let finishRefresh;
  let pending = false;
  const h = connectedHarness(async url => {
    if (url === '/api/bootstrap') return pending ? new Promise(resolve => { finishRefresh = resolve; }) : bootstrap('teacher', true);
    if (url === '/api/auth/csrf') return response({token:'synthetic'});
    if (url === '/api/auth/logout') return response(null, 204);
    return response([]);
  });
  h.app.start(true);
  await tick();
  assert.match(h.root.innerHTML, /Sesión sintética de calendario/);
  pending = true;
  const refresh = h.app.reloadConnected();
  const logout = {type:'button',dataset:{action:'logout'},closest:()=>null};
  h.listeners.click({target:{closest:selector=>selector==='[data-action]' ? logout : null}});
  assert.doesNotMatch(h.root.innerHTML, /Sesión sintética de calendario|F02\/F03/);
  finishRefresh(bootstrap('teacher', true));
  await refresh;
  await tick();
  assert.doesNotMatch(h.root.innerHTML, /Sesión sintética de calendario|F02\/F03/);
  const signedOut = connectedHarness(async url => url === '/api/bootstrap' ? response({}, 401) : response([]));
  signedOut.app.start(true);
  await tick();
  assert.doesNotMatch(signedOut.root.innerHTML, /Sesión sintética de calendario|F02\/F03/);
});
