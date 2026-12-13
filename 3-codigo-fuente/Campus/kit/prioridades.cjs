'use strict';
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { browserFixture, get, origin } = require('./navegador.cjs');
const users = '/api/practice-users';
const close = '/api/commands/academic-close';

async function write(ctx, method, path, data, headers = {}) {
  const csrf = await get(ctx, '/api/auth/csrf');
  return ctx.request.fetch(origin + path, { method, data, headers: {
    [csrf.headerName || 'X-CSRF-TOKEN']: csrf.token, ...headers
  } });
}

async function adminFlow({ ctx, page }) {
  await page.locator('nav a[href="#practice-users"]').click();
  const action = name => page.locator('[data-action="practice-' + name + '"]');
  const form = action('save');
  const fill = async (name, role) => {
    await form.locator('input').fill(name);
    await form.locator('select').selectOption(role);
    await form.getByRole('button').first().click();
  };
  const lookup = async () => {
    await page.reload();
    await action('list').click();
    await page.getByText('Listado actualizado.', { exact: true }).waitFor();
    return get(ctx, users);
  };
  const status = text => page.getByText(text, { exact: true }).waitFor();
  assert.deepEqual(await get(ctx, users), []);
  await fill('Ficha sintética', 'teacher');
  await status('Usuario creado.');
  const [first] = await lookup();
  assert.equal(first.name, 'Ficha sintética');
  assert.equal(first.role, 'teacher');
  await action('edit').click();
  await fill('Ficha modificada', 'tutor');
  await status('Usuario modificado.');
  // Reproduce bootstrap completing before the demo configuration on reload.
  await page.route('**/api/auth/demo', async route => {
    await page.locator('header button[data-action="logout"]').waitFor();
    await route.continue();
  }, { times: 1 });
  const [second] = await lookup();
  assert.equal(second.id, first.id);
  assert.equal(second.name, 'Ficha modificada');
  assert.equal(second.role, 'tutor');
  assert.notEqual(first.version, second.version);
  const old = { 'X-Record-Version': first.version };
  assert.equal((await write(ctx, 'DELETE', users + '/' + first.id, undefined, old)).status(), 409);
  assert.equal((await write(ctx, 'DELETE', users + '/u-admin', undefined, old)).status(), 404);
  assert.equal((await write(ctx, 'POST', users, { name: 'Ficticio', role: 'admin' })).status(), 400);
  assert.equal((await ctx.request.post(origin + users, { data: { name: 'Ficticio', role: 'teacher' } })).status(), 403);
  page.once('dialog', d => d.accept());
  await action('delete').click();
  await status('Usuario eliminado.');
  assert.deepEqual(await lookup(), []);
  await status('Sin usuarios de práctica.');
  console.log('PASS ADMIN · CRUD conectado, recarga, versión obsoleta, cuenta protegida, perfil no permitido y CSRF');
}

async function lessonFlow({ ctx, page }) {
  assert.equal((await ctx.request.get(origin + users)).status(), 403);
  assert.equal((await write(ctx, 'POST', users, { name: 'Ficticio', role: 'student' })).status(), 403);
  const scope = { centerId: 'demo-campus', group: '3A', date: '2026-11-09', sessionId: 'session-1' };
  const payload = { ...scope, progress: [{ title: 'Sumas y restas', status: 'H' }], note: '', homework: 'Actividad 2' };
  const send = (values, id = randomUUID()) => write(ctx, 'POST', close, values, { 'X-Command-Id': id });
  assert.equal((await send(payload)).status(), 409);
  const start = id => page.locator('[data-action="class-start"][data-session-id="' + id + '"]');
  await start('session-1').click();
  const rows = page.locator('[data-lista-code="P"]');
  await rows.first().waitFor();
  assert.equal(await rows.count(), 3);
  assert.equal(await page.locator('[data-lista-code][aria-pressed=true]').count(), 0);
  for (const [i, mark] of ['P', 'R', 'S'].entries()) {
    await page.locator(`[data-lista-row="${i}"][data-lista-code="${mark}"]`).click();
  }
  await page.locator('[data-roll-call="save"]').click();
  await page.locator('[data-roll-call="continue"]').click();
  const during = key => page.locator(`[data-during="${key}"]`);
  await page.locator('#lesson-title').waitFor();
  await page.reload();
  await start('session-1').click();
  await page.locator('#lesson-title').waitFor();
  assert.equal((await send({ ...payload, date: '2026-11-10' })).status(), 403);
  await during('entry').fill(payload.progress[0].title);
  await during('add').click();
  await during('c.setH').click();
  await during('terminar').click();
  await during('togNota').click();
  await during('homework').fill(payload.homework);
  await during('resume').click();
  await page.locator('#lesson-title').waitFor();
  await during('terminar').click();
  assert.equal(await during('homework').inputValue(), payload.homework);
  const sent = page.waitForResponse(r => r.url() === origin + close);
  await during('cerrar').click();
  const response = await sent;
  assert.equal(response.status(), 200);
  assert.deepEqual(response.request().postDataJSON(), payload);
  const receipt = response.request().headers()['x-command-id'];
  assert.equal((await send(payload, receipt)).status(), 200);
  assert.equal((await send({ ...payload, progress: [{ title: 'Distinto',status:'H' }] }, receipt)).status(), 409);
  await page.reload();
  const summary = page.locator('[data-closed-session="session-1"]');
  await summary.waitFor();
  assert.match(await summary.textContent(), /Ciencias.*11:20/);
  const current = (await get(ctx, '/api/bootstrap')).state.academic.sessions.find(row => row.id === 'session-1');
  assert.equal(current.closed, true);
  assert.equal(current.lesson, payload.progress[0].title + '.');
  assert.equal(current.homework, payload.homework);
  assert.deepEqual(current.rollCall.roster.map(row => row.status), ['P','R','S']);
  assert.equal(await during('cerrar').count(), 0);
  assert.equal(await start('session-1').count(), 0);
  await summary.getByRole('button').click();
  assert.equal(await page.evaluate(() => document.activeElement.dataset.sessionId), 'session-3');
  await start('session-3').click();
  await rows.first().waitFor();
  assert.equal(await page.locator('[data-lista-code][aria-pressed=true]').count(), 0);
  console.log('PASS Profesor · sin acceso ADMIN, cierre con lista confirmada, fecha, cancelación, idempotencia, recarga, contenido, deberes y arranque de Ciencias');
}

(async () => {
  const { b, open, errors, outside } = await browserFixture();
  try {
    await adminFlow(await open('admin', { width: 1440, height: 900 }));
    await lessonFlow(await open('prof_normal', { width: 390, height: 844 }));
    assert.deepEqual(errors, []);
    assert.deepEqual(outside, []);
  } finally {
    await b.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
