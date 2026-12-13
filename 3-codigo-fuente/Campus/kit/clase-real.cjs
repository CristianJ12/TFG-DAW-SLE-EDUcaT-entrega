'use strict';
// Laboratorio desechable y sin clases iniciadas. Ejecutar desde la raíz de Campus.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const localKit = path.resolve('kit/navegador.cjs');
const { browserFixture, get, origin } = require(fs.existsSync(localKit) ? localKit : path.join(__dirname, 'navegador.cjs'));
assert.ok(!['52243', '52244'].includes(new URL(origin).port), 'Este guion requiere un laboratorio aislado.');
const output = path.resolve(process.argv[3] || process.env.EDUCAT_LAB_DIR || process.cwd(), 'clase-real');
fs.mkdirSync(output, { recursive:true, mode:0o700 });
const widths = [320, 768, 1440];
const height = width => width === 320 ? 720 : width === 768 ? 1024 : 1100;
const viewport = width => ({width, height:height(width)});

async function run({ page, ctx }) {
  const q = selector => page.locator(selector);
  const control = (key,n=0) => q('[data-during="' + key + '"]').nth(n);
  const click = (key,n) => control(key,n).click();
  const bootstrap = () => get(ctx, '/api/bootstrap');
  const clock = () => get(ctx, '/api/teacher-clock/demo');
  const first = await bootstrap();
  const sessions = body => body.state.academic.sessions;
  const session = body => sessions(body).find(row => row.id === 'session-1');
  const untouched = body => sessions(body).filter(row => row.id !== 'session-1');
  const scope = session(first);
  assert.equal(first.user.id, 'u-teacher');
  assert.equal(first.user.role, 'teacher');
  assert.equal(scope?.startClassAvailable, true, 'Se necesita session-1 sin iniciar.');
  assert.equal(first.state.academic.dayClosed, false);
  assert.ok(!(await clock()).entry, 'Se necesita una jornada nueva.');
  const received = [];
  const failures = [];
  const layouts = [];
  let phase = 'entrada';
  page.on('pageerror', err => console.error(err.message));
  page.on('response', r => {
    if (r.status() >= 400) console.error(r.status(), new URL(r.url()).pathname);
  });
  page.on('request', r => {
    const route = new URL(r.url()).pathname;
    if (r.method() === 'POST' && route.startsWith('/api/commands/')) received.push(route.split('/').pop());
  });

  async function command(action, start) {
    phase = action;
    const url = origin + '/api/commands/' + action;
    const [response] = await Promise.all([
      page.waitForResponse(r => r.url() === url && r.request().method() === 'POST'),
      start()
    ]);
    const fields = response.request().postDataJSON();
    assert.equal(fields.sessionId, scope.id);
    assert.equal(fields.group, scope.group);
    assert.equal(fields.date, scope.date);
    assert.equal(fields.centerId, scope.centerId || 'demo-campus');
    assert.equal(response.status(), 200, action);
    const body = await response.json();
    assert.equal(body.user.id, first.user.id);
    assert.equal(body.state.academic.dayClosed, false);
    assert.deepEqual(untouched(body), untouched(first));
    await page.waitForFunction(() => !document.querySelector('.durante-c [data-during="terminar"]:disabled, .terminar-b [data-during="togNota"]:disabled'));
    assert.equal(await q('#lesson-error').count(), 0, action);
    console.log('OK', action, fields.sessionId);
    return session(body);
  }
  async function capture(label, root) {
    phase = label;
    await q(root).first().waitFor();
    for (const width of widths) {
      await page.setViewportSize(viewport(width));
      const report = await page.evaluate(async root => {
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const zone = document.querySelector(root);
        const overflow = [];
        for (const el of zone.querySelectorAll('button,a,input,textarea,select,.card,.cab,.bt,.ct,.est,.t-prop,.i-dos,.i-blo')) {
          const rect = el.getBoundingClientRect();
          if (!rect.width || !rect.height) continue;
          if (rect.left < -0.5 || rect.right > innerWidth + 0.5 ||
               (!['INPUT','TEXTAREA'].includes(el.tagName) && el.clientWidth && el.scrollWidth > el.clientWidth + 1)) {
            overflow.push([el.id || el.className, Math.round(rect.left), Math.round(rect.right), el.scrollWidth, el.clientWidth]);
          }
        }
        return { width:innerWidth, scroll:document.documentElement.scrollWidth, overflow };
      }, root);
      layouts.push({label, ...report});
      console.log(label, JSON.stringify(report));
      if (width !== report.scroll || report.overflow.length) failures.push({label, ...report});
      await page.screenshot({path:path.join(output, label+'-'+width+'.png'), fullPage:true, animations:'disabled'});
    }
    fs.writeFileSync(path.join(output, 'medidas.json'), JSON.stringify(layouts, null, 2));
  }
  try {
    await q('[data-profesor-action="fichar"]').click();
    await q('[data-day="open"]:enabled').first().waitFor();
    const entered = await clock();
    assert.ok(entered.entry && !entered.exit);
    await command('academic-class-start', () => q('[data-profesor-action="empezar"]').click());
    await q('[data-lista-row="0"][data-lista-code="P"]').waitFor();
    assert.equal(await q('[data-lista-row][aria-pressed=true]').count(), 0);
    const marks = ['P','R','S'];
    for (const [i, mark] of marks.entries()) {
      await q('[data-lista-row="'+i+'"][data-lista-code="'+mark+'"]').click();
    }
    const roll = await command('academic-roll-call-confirm', () => q('[data-roll-call="save"]').click());
    assert.deepEqual(roll.rollCall.roster.map(row => row.status), marks);
    await q('[data-roll-call="continue"]').click();
    await q('#during-open').waitFor();
    assert.equal(await q('#during-open').getAttribute('aria-expanded'), 'false');
    await capture('01-durante-inicial', '.durante-c');
    const titles = ['Sumas', 'Restas', 'Problemas de reparto'];
    for (const title of titles) {
      await control('entry').fill(title);
      await command('academic-progress', () => click('add'));
    }
    await command('academic-progress', () => click('c.setH'));
    await command('academic-progress', () => click('c.setM',1));
    await click('togAn');
    await q('#inc-cat').selectOption('class');
    await q('#inc-tipo').selectOption('external');
    assert.equal(await q('.durante-c .i-grav, .durante-c .i-als, .durante-c .i-urg').count(), 0);
    await control('onDesc').fill('Interrupción por obras.');
    await capture('02-durante-imprevisto', '.durante-c');
    const general = await command('academic-class-disruption-draft', () => click('anadir'));
    assert.equal(general.disruptionDrafts[0].category, 'external');
    await q('#inc-cat').selectOption('behavior');
    await q('#inc-tipo').selectOption('disrespect');
    assert.equal(await control('g.set',1).getAttribute('aria-pressed'), 'true');
    await click('g.set',2);
    await click('a.tog');
    await control('onDesc').fill('Prueba privada de aula.');
    await capture('03-durante-incidencia', '.durante-c');
    const individual = await command('academic-student-incident-draft', () => click('anadir'));
    assert.equal(individual.incidentDrafts[0].severity, '3');
    assert.equal(individual.incidentDrafts[0].studentIds.length, 1);
    await click('terminar');
    await q('.terminar-b .t-prop').waitFor();
    assert.equal(await control('cerrar').count(), 0);
    await capture('04-terminar-sin-marcar', '.terminar-b');
    await command('academic-progress', () => click('c.setN',2));
    await click('togEdit');
    assert.match(await q('.terminar-b .t-frase').last().textContent(), /Restas \(a medias\) y Problemas de reparto \(no dado\)/);
    await click('togNota');
    const homework = 'Ejercicios 9 a 12';
    const note = 'Retomar los problemas de reparto.';
    await control('onPend').fill('X'.repeat(301));
    assert.equal((await control('onPend').inputValue()).length, 300);
    await control('onPend').fill(note);
    await control('homework').fill(homework);
    await capture('05-terminar-nota', '.terminar-b');
    await command('academic-progress', () => click('togNota'));
    await page.reload();
    await q('[data-day="open"]:enabled').first().click();
    await q('[data-day="cerrarPend"][data-session="session-1"]').click();
    await q('[data-during]').first().waitFor();
    console.log('PASS Terminar día recupera la sesión pendiente exacta');
    await page.reload();
    await q('[data-profesor-action="completar"][data-session-id="session-1"]').click();
    await q('#lesson-title').waitFor();
    const afterReload = session(await bootstrap());
    assert.deepEqual(afterReload.progress, titles.map((title,i) => ({title,status:['H','M','N'][i]})));
    assert.equal(afterReload.note, note);
    assert.equal(afterReload.homework, homework);
    assert.equal(afterReload.disruptionDrafts.length, 1);
    assert.equal(afterReload.incidentDrafts.length, 1);
    await click('terminar');
    await capture('06-terminar-resumen', '.terminar-b');
    const closed = await command('academic-close', () => click('cerrar'));
    assert.equal(closed.closed, true);
    assert.equal(closed.canReopen, true);
    assert.equal(closed.lesson, 'Sumas.');
    assert.equal(closed.pendingLesson, 'Restas (a medias) y Problemas de reparto (no dado).');
    assert.equal(closed.note, note);
    assert.equal(closed.homework, homework);
    assert.equal(closed.incidentCount, 1);
    assert.equal(closed.disruptionCount, 1);
    assert.ok(Number.isFinite(Date.parse(closed.closedAt)));
    await q('[data-closed-entry] .ok-temp').waitFor();
    await q('[data-closed-entry] .ok-temp').waitFor({state:'detached', timeout:7000});
    await capture('07-terminar-cerrada', '[data-closed-entry]');
    await page.reload();
    await q('[data-lesson-summary="session-1"]').click();
    await q('[data-closed-entry]').waitFor();
    const reopened = await command('academic-reopen', () => click('reabrir'));
    assert.equal(reopened.closed, false);
    assert.equal(reopened.rollCall.readyToContinue, true);
    assert.equal(reopened.incidentDrafts.length, 1);
    assert.equal(reopened.disruptionDrafts.length, 1);
    await q('#lesson-title').waitFor();
    await page.setViewportSize(viewport(320));
    assert.equal(await q('.durante-c .ct').count(), titles.length);
    await command('academic-progress', () => click('c.setH',1));
    await click('terminar');
    await command('academic-close', () => click('cerrar'));
    await q('[data-closed-entry]').waitFor();
    await page.reload();
    await q('.profesor-a').waitFor();
    const final = await bootstrap();
    const saved = session(final);
    assert.equal(saved.closed, true);
    assert.equal(saved.lesson, 'Sumas y Restas.');
    assert.equal(saved.pendingLesson, 'Problemas de reparto (no dado).');
    assert.deepEqual(saved.rollCall.roster.map(row => row.status), marks);
    assert.deepEqual(untouched(final), untouched(first));
    assert.equal(final.state.academic.dayClosed, false);
    const after = await clock();
    assert.equal(after.entry, entered.entry);
    assert.ok(!after.exit);
    assert.deepEqual(received, [
      'academic-class-start','academic-roll-call-confirm', ...Array(5).fill('academic-progress'),
      'academic-class-disruption-draft','academic-student-incident-draft',
      'academic-progress','academic-progress','academic-close','academic-reopen','academic-progress','academic-close'
    ]);
    console.log('PASS asistencia, borradores, incidencias, nota privada, cierre, reapertura, recierre, recarga y fichaje independiente');
    assert.deepEqual(failures, [], 'Desbordamientos registrados en medidas.json');
  } catch (error) {
    console.error('Fase', phase, 'comandos', received);
    await page.screenshot({path:path.join(output,'fallo.png'), fullPage:true}).catch(()=>{});
    console.error('Avisos', await q('[role="alert"]').allTextContents());
    throw error;
  }
}

(async () => {
  const { b, open, errors, outside } = await browserFixture();
  try {
    const session = await open('prof_normal', viewport(320));
    await run(session);
    await session.ctx.close();
    assert.deepEqual(errors, []);
    assert.deepEqual(outside, []);
    console.log('PASS sin errores de página ni tráfico externo. Capturas en', output);
  } finally { await b.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
