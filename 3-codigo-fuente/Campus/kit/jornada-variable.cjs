'use strict';
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const { writeFileSync, unlinkSync } = require('node:fs');
const { join } = require('node:path');
const { randomUUID } = require('node:crypto');
const { browserFixture, get, origin } = require('./navegador.cjs');
for (const url of [origin, process.env.JORNADA_ORIGIN]) {
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.ok(!['52243','52244'].includes(new URL(url).port), 'Este guion requiere un laboratorio aislado.');
}

async function jornada(browser, account, total, pupils) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1440, height: 900 } });
  const origin = process.env.JORNADA_ORIGIN;
  assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
  const read = async path => {
    const response = await ctx.request.get(origin + path);
    assert.equal(response.status(), 200);
    return response.json();
  };
  assert.deepEqual(await read('/api/auth/demo'), {enabled:false});
  const page = await ctx.newPage();
  const errors = [];
  page.setDefaultTimeout(7500);
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => {
    if (r.status() >= 400 && !(r.status() === 401 && r.url() === origin + '/api/bootstrap' && !page.url().endsWith('#home'))) errors.push(r.status() + ' ' + new URL(r.url()).pathname);
  });
  const button = name => page.getByRole('button', { name, exact: true });
  const state = () => read('/api/bootstrap');
  const clock = page.locator('button[data-action="teacher-day-clock"]');
  const during = action => page.locator('[data-during="' + action + '"]').first();
  async function command(slot, action, start) {
    const [response] = await Promise.all([
      page.waitForResponse(r => r.url() === origin + '/api/commands/' + action && r.request().method() === 'POST'),
      start()
    ]);
    const fields = response.request().postDataJSON();
    assert.deepEqual([fields.sessionId, fields.group, fields.date, fields.centerId],
      [slot.id, slot.group, slot.date, slot.centerId], action);
    assert.equal(response.status(), 200, action);
    const data = await response.json();
    assert.equal(data.user.id, account.id);
    assert.equal(data.state.academic.dayClosed, false);
    return data.state.academic.sessions.find(row => row.id === slot.id);
  }
  try {
    await page.goto(origin + '/#login');
    await page.locator('#login-user').fill(account.id);
    await page.locator('#login-pass').fill(account.password);
    await page.locator('.educat-login-submit').click();
    await page.locator('header button[data-action="logout"]').waitFor();
    const data = await state();
    assert.equal(data.user.id, account.id);
    assert.equal(data.capabilities.teacherDay, total > 0);
    assert.equal(data.capabilities.teacherDayDemo, false);
    const slots = data.state.academic.sessions.filter(s => s.date === data.today);
    assert.equal(slots.length, total);
    assert.equal(data.students.length, pupils);
    assert.ok(slots.every(s => s.teacherId === account.id && s.centerId === '86000'));
    if (!total) {
      assert.deepEqual(errors, []);
      assert.equal(await clock.count(), 0);
      assert.equal(await page.locator('[data-action="class-start"]').count(), 0);
      console.log('PASS alta sin asignación, sin acceso a alumnado, clases ni fichaje');
      return;
    }
    assert.equal(slots.filter(s => s.substitution).length, 1);
    assert.ok(slots.every((s, i) => !i || slots[i - 1].time < s.time));
    await button('Semana').click();
    await button('Día').click();
    assert.equal(await page.locator('header nav').count(),1);
    assert.equal(await page.locator('h1').count(),1);
    assert.equal(await page.locator('.sidebar').count(),0);
    await page.locator('[data-profesor-action="fichar"]').click();
    await page.locator('[data-day="open"]:enabled').first().waitFor();
    const attendance = page.locator('select[data-roll-call-row]');
    for (const [i, slot] of slots.entries()) {
      const expected = slot.group === '4A' ? ['P','R'] : ['P','R','F','S'];
      const start = page.locator('[data-action="class-start"][data-session-id="' + slot.id + '"]');
      await command(slot, 'academic-class-start', () => start.click());
      if (account.role === 'teacher') {
        await page.locator('[data-lista-row="0"][data-lista-code="P"]').waitFor();
        assert.equal(await page.locator('[data-lista-code="P"]').count(), expected.length);
        assert.equal(await page.locator('[data-lista-row][aria-pressed=true]').count(), 0);
        for (const [j, value] of expected.entries()) {
          await page.locator('[data-lista-row="' + j + '"][data-lista-code="' + value + '"]').click();
        }
      } else {
        await attendance.first().waitFor();
        assert.equal(await attendance.count(), expected.length);
        for (const [j, value] of expected.entries()) await attendance.nth(j).selectOption(value);
      }
      const confirmed = await command(slot, 'academic-roll-call-confirm', () => page.locator('[data-roll-call="save"]').click());
      assert.deepEqual(confirmed.rollCall.roster.map(row => row.status), expected);
      await page.locator('[data-roll-call="continue"]').click();
      await page.locator('#during-open').waitFor();
      assert.equal(await page.locator('#during-open').getAttribute('aria-expanded'), 'false');
      if (!i) {
        const description = 'Revisar el proyector';
        await during('togAn').click();
        await page.locator('#inc-cat').selectOption('class');
        await page.locator('#inc-tipo').selectOption('equipment');
        await during('onDesc').fill(description);
        const draft = await command(slot, 'academic-class-disruption-draft', () => during('anadir').click());
        assert.equal(draft.disruptionDrafts[0].category, 'equipment');
        const record = page.locator('.durante-c').getByText(description, {exact:true});
        await record.waitFor();
        await page.reload();
        await start.click();
        await during('togAn').click();
        await record.waitFor();
      }
      const title = 'Contenido ' + i;
      const lesson = title + '.';
      const homework = 'Práctica ' + slot.group;
      await during('entry').fill(title);
      await command(slot, 'academic-progress', () => during('add').click());
      await command(slot, 'academic-progress', () => during('c.setH').click());
      await during('terminar').click();
      await page.locator('.terminar-b .t-frase').first().waitFor();
      assert.equal(await page.locator('.terminar-b .t-frase').first().innerText(), 'Trabajado: ' + lesson);
      await during('togNota').click();
      await during('homework').fill(homework);
      await command(slot, 'academic-progress', () => during('togNota').click());
      const closed = await command(slot, 'academic-close', () => during('cerrar').click());
      assert.equal(closed.closed, true);
      assert.equal(closed.canReopen, true);
      assert.equal(closed.disruptionCount, i === 0 ? 1 : 0);
      assert.deepEqual(closed.progress, [{title, status:'H'}]);
      await page.locator('[data-closed-entry]').waitFor();
      await during('back').click();
      const summary = page.locator('[data-closed-session="' + slot.id + '"]');
      await summary.waitFor();
      await page.reload();
      await summary.waitFor();
      const current = (await state()).state.academic.sessions;
      const saved = current.find(s => s.id === slot.id);
      assert.deepEqual([saved.closed, saved.lesson, saved.homework], [true, lesson, homework]);
      assert.deepEqual(saved.rollCall.roster.map(row => row.status), expected);
      assert.equal(current.filter(s => s.closed).length, i + 1);
      const next = summary.getByRole('button', {name:'Ir a la siguiente clase'});
      if (i + 1 < total) {
        await next.click();
        assert.equal(await page.evaluate(() => document.activeElement.dataset.sessionId), slots[i+1].id);
      } else {
        assert.equal(await next.count(), 0);
        assert.equal(await page.locator('[data-action="class-start"]').count(), 0);
      }
      console.log('PASS clase', i+1, slot.group, slot.time, expected.length, 'matrículas, asistencia, cierre y recarga');
    }
    const csrf = await read('/api/auth/csrf');
    const exit = await ctx.request.post(origin+'/api/teacher-clock', {
      headers: {[csrf.headerName]:csrf.token}, data:{ action:'out' }
    });
    assert.equal(exit.status(),200);
    await page.reload();
    await page.getByText('Jornada finalizada',{exact:true}).waitFor();
    const result = await read('/api/teacher-clock');
    assert.equal(result.day, data.today);
    assert.ok(result.entry && result.exit);
    console.log('PASS jornada JDBC sin demo', account.role, total, 'clases y fichaje persistido');
  } catch (error) {
    console.error('Estado de la página de ensayo', page.url(), errors, (await page.locator('body').innerText()).slice(0,800));
    throw error;
  } finally {
    await ctx.close();
  }
  assert.deepEqual(errors, []);
}

(async () => {
  assert.match(process.env.DB_URL, /^jdbc:postgresql:\/\/127\.0\.0\.1:\d+\/educat_demo_campus$/);
  const java = ['-cp',process.env.JORNADA_JDBC];
  const port = new URL(process.env.DB_URL.slice(5)).port;
  const file = join(process.env.EVIDENCIAS, 'lote-prueba.json');
  const load = [...java,'kit/CargarJornada.java',file];
  const { b, open, errors, outside } = await browserFixture();
  try {
    const { ctx } = await open('prof_director', { width: 1440, height: 900 });
    const csrf = await get(ctx, '/api/auth/csrf');
    async function create(role, name) {
      const password = 'Prueba-' + randomUUID();
      const response = await ctx.request.post(origin + '/api/direccion/personal', {
        headers:{ [csrf.headerName]:csrf.token }, data:{role, name, password}
      });
      assert.ok(response.ok());
      const account = (await response.json()).find(item => item.name === name);
      return {id:account.id,role,password};
    }
    const a = await create('teacher','Profesor de jornada');
    const b1 = await create('tutor','Tutor de jornada');
    const c = await create('teacher','Docente sin asignación');
    await ctx.close();
    const cargo = JSON.parse(execFileSync('java', [...java,'kit/BasesDemo.java',port,'educat_demo_campus',
      'jornada-variable',a.id,b1.id], {encoding:'utf8'}));
    try {
      const bad = structuredClone(cargo);
      bad.clases.push({...cargo.clases[0],id:randomUUID(),starts_at:'08:15',ends_at:'08:30',class_day:
        cargo.clases.find(s => s.room === 'Aula 0').class_day,teacher_id:86005,substitute_id:null});
      writeFileSync(file, JSON.stringify(bad), {mode:0o600});
      const rejected = spawnSync('java', [...load,'--aplicar'], {encoding:'utf8'});
      assert.notEqual(rejected.status, 0);
      assert.match(rejected.stderr, /SQLSTATE P0001/);
      writeFileSync(file, JSON.stringify(cargo));
      execFileSync('java', load, {stdio:'inherit'});
      await jornada(b,a,0,0);
      for (let i=0; i<2; ++i) execFileSync('java', [...load,'--aplicar'], {stdio:'inherit'});
      console.log('PASS rechazo de solapamiento, comprobación sin cambios y carga repetible');
    } finally {
      unlinkSync(file);
    }
    await jornada(b, c, 0, 0);
    await jornada(b, a, 6, 6);
    await jornada(b, b1, 1, 4);
    assert.deepEqual(errors, []);
    assert.deepEqual(outside, []);
  } finally {
    await b.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
