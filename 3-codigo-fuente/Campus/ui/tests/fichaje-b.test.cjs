'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');

const demo = '/api/teacher-clock/demo';
const day = '2026-12-14';
const opened = { day, entry: day + 'T06:42:00Z', exit: null };
const marked = { ...opened, exit: day + 'T13:50:00Z' };
const tick = () => new Promise(resolve => setImmediate(resolve));
const reply = data => ({ ok: true, json: async () => data });
function setup() {
  let page, html, timer, focus;
  const calls = [], queue = [], listeners = {};
  const actor = { id: 'u-teacher', name: 'Álex <Mora>', role: 'teacher', group: '3A' };
  const routes = ['home', 'fichaje', 'horario', 'messages', 'espacio', 'mis-incidencias'];
  const location = { hash: '#fichaje' };
  const app = {
    user: () => actor,
    capabilities: { teacherDayDemo: true },
    esc: text => String(text).replaceAll('<', '&lt;').replaceAll('>', '&gt;'),
    register: mod => { page = mod; }, isConnected: true,
    refresh: () => { html = page.render(routes); }
  };
  const context = {
    window: { Edu: app, addEventListener: (key, fn) => { listeners[key] = fn; } },
    document: { querySelector: sel => ({ focus() { focus = sel; } }) },
    location, AbortController,
    setTimeout: fn => { timer = fn; return 1; }, clearTimeout: () => { timer = null; },
    fetch: async (url, opts) => { calls.push({ url, opts }); return queue.shift(); }
  };
  for (const name of ['teacher-day', 'fichaje-b']) {
    runInNewContext(readFileSync(join(__dirname, '../modules/' + name + '.js'), 'utf8'), context);
  }
  return {
    actor, app, calls, queue, events: listeners, location, page,
    html: () => html, focus: () => focus, timer: () => timer(),
    async mount(body) { queue.push(reply(body)); app.refresh(); await tick(); }
  };
}

test('Fichaje B usa la cuenta activa, muestra solo los destinos disponibles y conserva la selección', async () => {
  const x = setup();
  const prior = { day: '2026-12-10', entry: '2026-12-10T07:35:00Z', exit: '2026-12-10T14:41:00Z' };
  await x.mount({ day, days: [prior] });
  assert.equal(x.calls[0].url, demo + '?calendar=month');
  assert.match(x.html(), /Álex &lt;Mora&gt;/);
  assert.match(x.html(), /Diciembre de 2026/);
  assert.match(x.html(), /1 día fichado · 1 festivo · 0 días sin salida · 7 h 06 en total/);
  assert.match(x.html(), /data-action="fichaje-in"/);
  assert.doesNotMatch(x.html(), /href="#notifications"/);
  x.page.actions['fichaje-day']({ dataset: { day: prior.day } });
  assert.match(x.html(), /Jueves, 10 de diciembre<\/h2>/);
  assert.match(x.html(), /<dd>08:35<\/dd>/);
  assert.match(x.html(), /<dd>Completo<\/dd>/);
  assert.equal(x.focus(), '.fichaje-b .dia.sel');
  x.app.refresh();
  assert.equal(x.calls.length, 1);
});

test('la entrada envía solo la acción propia con CSRF, evita el doble clic y no realiza la salida', async () => {
  const x = setup();
  await x.mount({ day, days: [] });
  x.queue.push(reply({ token: 'test', headerName: 'X-TEST' }), reply({ ...opened, code: 'saved' }), reply({ day, days: [opened] }));
  const enter = x.page.actions['fichaje-in'];
  await Promise.all([enter(), enter()]);
  await enter();
  assert.deepEqual(x.calls.map(c => c.url), [demo + '?calendar=month', '/api/auth/csrf', demo, demo + '?calendar=month']);
  const { opts } = x.calls[2];
  assert.equal(opts.headers['X-TEST'], 'test');
  assert.equal(opts.method, 'POST');
  assert.equal(opts.body, '{"action":"in"}');
  assert.ok(x.calls.every(c => c.opts.cache === 'no-store' && c.opts.credentials === 'same-origin'));
  assert.match(x.html(), /href="#terminar-dia"/);
  assert.match(x.html(), /07:42/);
  assert.doesNotMatch(x.html(), /data-action="fichaje-in"/);
  x.queue.push(reply({ day, days: [marked] }));
  await x.timer();
  assert.match(x.html(), /<dd>7 h 08<\/dd>/);
  assert.doesNotMatch(x.html(), /href="#terminar-dia"/);
});

test('una respuesta tardía tras invalidación nunca recupera marcas ni autoriza un POST', async () => {
  const x = setup();
  await x.mount({ day, days: [] });
  let release;
  x.queue.push(new Promise(resolve => { release = resolve; }));
  const pending = x.page.actions['fichaje-in']();
  x.app.resetFichaje();
  x.actor.id = 'otra-cuenta';
  x.app.refresh();
  release(reply({ token: 'test', headerName: 'X-TEST' }));
  await pending;
  assert.equal(x.calls.length, 2);
  assert.equal(x.calls[1].opts.signal.aborted, true);
  assert.equal(x.html(), '');
  assert.equal(x.app.fichajeDisponible(), false);
});

test('el mes nominal respeta Madrid, año bisiesto y horario de verano sin copiar el calendario de Demo', async () => {
  const x = setup();
  Object.assign(x.actor, { id: 'staff-1', role: 'tutor', group: '4B' });
  x.app.capabilities = { teacherDay: true };
  const day = '2024-02-29';
  await x.mount({ day, days: [{ day, entry: '2024-02-28T23:10:00Z', exit: '2024-02-29T05:10:00Z' }] });
  assert.equal(x.calls[0].url, '/api/teacher-clock?calendar=month');
  assert.equal(x.html().match(/data-action="fichaje-day"/g).length, 29);
  assert.match(x.html(), /<dd>00:10<\/dd>/);
  assert.doesNotMatch(x.html(), /chipD|festivo/i);
  const dst = '2024-03-31';
  x.queue.push(reply({ day: dst, days: [{ day: dst, entry: dst + 'T00:00:00Z', exit: dst + 'T02:30:00Z' }] }));
  await x.timer();
  assert.match(x.html(), /Domingo, 31 de marzo<\/h2>/);
  assert.match(x.html(), /<dd>2 h 30<\/dd>/);
  assert.match(x.html(), /<dd>04:30<\/dd>/);
});

test('no autoriza roles ajenos, cuentas sin vínculo ni la Demo por grupo distinto', () => {
  const x = setup();
  x.actor.group = '4B';
  x.app.refresh();
  assert.equal(x.html(), '');
  for (const role of ['director', 'head', 'family', 'student', 'admin']) {
    x.actor.role = role;
    x.app.capabilities = { teacherDay: true };
    assert.equal(x.app.fichajeDisponible(), false);
  }
  x.actor.role = 'teacher';
  x.app.capabilities = {};
  assert.equal(x.app.fichajeDisponible(), false);
  assert.equal(x.calls.length, 0);
});

test('fallos y datos incoherentes permiten reconsultar, nunca simulan una entrada', async () => {
  for (const days of [[marked, marked], [{ ...marked, day: '2026-11-14' }], [{ ...marked, entry: null }], [null]]) {
    const x = setup();
    await x.mount({ day, days });
    assert.match(x.html(), /role="alert"/);
    assert.doesNotMatch(x.html(), /fichaje-in|<dd>/);
    x.queue.push(reply({ day, days: [opened] }));
    await x.page.actions['fichaje-retry']();
    assert.match(x.html(), /En el centro/);
    assert.ok(x.calls.every(c => !c.opts.method));
  }
});

test('al salir de la vista, el mes se descarta y se vuelve a leer al regresar', async () => {
  const x = setup();
  await x.mount({ day, days: [marked] });
  x.location.hash = '#home';
  x.events.hashchange();
  x.location.hash = '#fichaje';
  await x.mount({ day, days: [] });
  assert.match(x.html(), /Todavía no has fichado/);
  assert.equal(x.calls.length, 2);
  assert.equal(x.calls[0].opts.signal.aborted, true);
});
