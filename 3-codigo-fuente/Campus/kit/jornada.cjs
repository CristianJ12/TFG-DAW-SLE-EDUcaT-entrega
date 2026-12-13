'use strict';
const assert = require('node:assert/strict');
const { browserFixture, get, origin } = require('./navegador.cjs');

assert.ok(!['52243', '52244'].includes(new URL(origin).port), 'Solo en laboratorio desechable');

async function jornada({ ctx, page }) {
  const projection = () => get(ctx, '/api/bootstrap');
  const button = name => page.getByRole('button', { name, exact: true });
  const start = id => page.locator('[data-action="class-start"][data-session-id="' + id + '"]');
  const clock = page.locator('button[data-action="teacher-day-clock"]');
  const expected = ['session-1', 'session-3'];
  const initial = await projection();
  assert.equal(initial.user.role, 'teacher');
  assert.deepEqual(initial.state.academic.sessions.filter(s => s.teacherId === initial.user.id).map(s => s.id), expected);
  await button('Semana').click();
  assert.equal(await button('Semana').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.view), 'week');
  await button('Día').click();
  assert.equal(await button('Día').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.view), 'day');
  await clock.click();
  await page.locator('button[data-clock=out]').waitFor();

  for (const [index, id] of expected.entries()) {
    await start(id).click();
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
    if (index === 0) {
      await during('togAn').click();
      await page.locator('#inc-cat').selectOption('class');
      await page.locator('#inc-tipo').selectOption('equipment');
      await during('onDesc').fill('Imprevisto sintético');
      await during('anadir').click();
      await page.locator('.i-inc').getByText('Imprevisto sintético', {exact:true}).waitFor();
      await page.reload();
      const session = (await projection()).state.academic.sessions.find(s => s.id === id);
      assert.deepEqual(session.disruptionDrafts, [{category:'equipment', description:'Imprevisto sintético'}]);
      await page.locator(`[data-profesor-action="completar"][data-session-id="${id}"]`).click();
    }
    const lesson = 'Contenido sintético ' + id;
    const homework = 'Deberes sintéticos ' + id;
    await during('entry').fill(lesson);
    await during('add').click();
    await during('c.setH').click();
    await during('terminar').click();
    await during('togNota').click();
    await during('homework').fill(homework);
    await during('cerrar').click();
    await page.locator('[data-closed-entry]').waitFor();
    const summary = page.locator('[data-closed-session="' + id + '"]');
    await page.reload();
    await summary.waitFor();
    const session = (await projection()).state.academic.sessions.find(s => s.id === id);
    assert.deepEqual([session.closed, session.lesson, session.homework], [true, lesson + '.', homework]);
    assert.deepEqual(session.rollCall.roster.map(row => row.status), ['P','R','S']);
    assert.equal(session.canReopen, true);
    assert.equal(session.disruptionCount, index === 0 ? 1 : 0);
    assert.deepEqual(session.progress, [{title:lesson, status:'H'}]);
    assert.ok(!(await get(ctx, '/api/teacher-clock/demo')).exit);
    if (index === 0) {
      await summary.getByRole('button', {name:'Ir a la siguiente clase'}).click();
      assert.equal(await page.evaluate(() => document.activeElement.dataset.sessionId), expected[1]);
    } else {
      assert.equal(await page.locator('[data-action="class-start"]').count(), 0);
    }
    console.log('PASS asistencia, cierre, contenido, deberes y recarga', id);
  }

  await clock.click();
  await page.getByText(/^Salida: /).waitFor();
  await page.reload();
  await page.getByText(/^Salida: /).waitFor();
  const marks = await get(ctx, '/api/teacher-clock/demo');
  assert.ok(marks.entry && marks.exit);
  console.log('PASS jornada, vistas día/semana, las dos sesiones asignadas, salida y recarga.');
}

(async () => {
  const { b, open, errors, outside } = await browserFixture();
  try {
    await jornada(await open('prof_normal', {width:1440, height:900}));
    assert.deepEqual(errors, []);
    assert.deepEqual(outside, []);
  } finally { await b.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
