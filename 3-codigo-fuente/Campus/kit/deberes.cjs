'use strict';
// Ensayo con datos de muestra en una base local desechable del kit.
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {join} = require('node:path');
const {browserFixture, get, origin} = require('./navegador.cjs');

assert.match(origin, /^http:\/\/127\.0\.0\.1:[0-9]+$/);
assert(!['52243','52244'].includes(new URL(origin).port));
const boot = ctx => get(ctx, '/api/bootstrap');
const key = {centerId:'demo-campus', group:'3A', date:'2026-11-09', sessionId:'session-1'};
const scope = {centerId:key.centerId, group:key.group, familyId:'u-family', studentId:'s1', version:0};
const hidden = /RESTRINGIDO-FA03|c06Audit|c06Grants|incidentDrafts|disruptionDrafts/;
const lesson = {covered:'Fracciones <b>en clase</b>', homework:'Practicar medios y cuartos'};
const panel = 'section[aria-labelledby="p0-homework-title"]';

async function command(ctx, name, data, status = 200, id = randomUUID()) {
  const csrf = await get(ctx, '/api/auth/csrf');
  const response = await ctx.request.post(origin + '/api/commands/' + name, {
    data, headers:{[csrf.headerName || 'X-CSRF-TOKEN']:csrf.token, 'X-Command-Id':id}
  });
  assert.equal(response.status(), status, name + ' HTTP ' + response.status());
}

async function change(page, mode, version) {
  const name = 'family-homework-' + mode;
  const form = page.locator('form[data-action="' + name + '"]');
  await form.getByRole('checkbox').check();
  const response = page.waitForResponse(r => r.url() === origin + '/api/commands/' + name &&
    r.request().method() === 'POST');
  await form.getByRole('button').press('Enter');
  const result = await response;
  assert.equal(result.status(), 200, name + ' HTTP ' + result.status());
  assert.deepEqual(result.request().postDataJSON(), {...scope, version});
  const next = mode === 'grant' ? 'revoke' : 'grant';
  await page.locator('form[data-action="family-homework-' + next + '"]').waitFor();
  const grants = (await boot(page.context())).state.family.homeworkGrants;
  assert.equal(grants.length, 1);
  assert.equal(grants[0].category, 'C06');
  assert.equal(grants[0].version, version + 1);
  assert.equal(grants[0].active, mode === 'grant');
}

async function reload(page) {
  await page.reload();
  await page.locator('header button[data-action="logout"]').waitFor();
}

async function familyState(ctx, count) {
  const value = await boot(ctx);
  assert.equal(value.capabilities.familyHomeworkRead, count > 0);
  assert.equal(value.capabilities.familyAttendanceRead, false);
  assert.deepEqual(value.state.family.attendance, []);
  const rows = value.state.family.daySummary;
  assert.equal(rows.length, count);
  for (const row of rows) assert.deepEqual(Object.keys(row).sort(), ['covered','date','homework','subject']);
  assert.doesNotMatch(JSON.stringify(value), hidden);
  return rows;
}

async function secondFamily(browser, errors, outside) {
  const ctx = await browser.newContext({serviceWorkers:'block'});
  await ctx.route('**/*', route => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    outside.push(new URL(route.request().url()).origin);
    return route.abort();
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => errors.push(e.name));
  await page.goto(origin + '/#login');
  await page.getByRole('button', {name:'Demo', exact:true}).click();
  await page.locator('dialog details summary').click();
  await page.locator('dialog .educat-demo-row').filter({hasText:'fam_tutorias_2'}).click();
  await page.locator('header button[data-action="logout"]').waitFor();
  const value = await boot(ctx);
  assert.equal(value.capabilities.appointmentsOnly, true);
  assert.notEqual(value.capabilities.familyHomeworkRead, true);
  assert(!value.state.family.daySummary?.length);
  for (const target of [JSON.stringify(value), await page.locator('body').innerText()]) {
    assert(!target.includes(lesson.homework));
    assert(!target.includes('Lectura breve'));
    assert.doesNotMatch(target, hidden);
  }
  assert.equal(await page.locator(panel).count(), 0);
  await command(ctx, 'family-homework-grant', scope, 403);
  console.log('PASS segunda familia limitada a tutorías, sin publicaciones ni permiso de gestión');
}

async function capture(page, selector, name) {
  for (const width of [320,768,1440]) {
    await page.setViewportSize({width,height:900});
    const section = page.locator(selector);
    await section.waitFor();
    assert(await section.evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
      el.getBoundingClientRect().right <= innerWidth + 1), name + ' ' + width);
    if (process.env.EVIDENCIAS) await page.screenshot({fullPage:true,
      path:join(process.env.EVIDENCIAS, 'fa03-' + name + '-' + width + '.png')
    });
  }
}

(async () => {
  const {b, open, errors, outside} = await browserFixture();
  try {
    const {page:family, ctx:fctx} = await open('fam_normal', {width:768,height:900});
    const {page:director, ctx:dctx} = await open('prof_director', {width:1440,height:900});
    const {ctx:teacher} = await open('prof_normal', {width:1440,height:900});
    await familyState(fctx, 0);
    assert.equal(await family.locator(panel).count(), 0);
    await command(fctx, 'family-homework-grant', scope, 403);
    await command(teacher, 'family-homework-grant', scope, 403);
    await command(dctx, 'family-homework-grant', {...scope, studentId:'s2'}, 403);
    await command(dctx, 'family-homework-grant', {...scope, group:'3B'}, 403);
    await director.locator('a[href="#attendance-p0"]').first().click();
    await change(director, 'grant', 0);
    const managed = director.locator('section[aria-labelledby="p0-homework-grants-title"]');
    await managed.getByText('Elena Vega', {exact:true}).waitFor();
    assert.match(await managed.innerText(), /Lucía Vega/);
    await capture(director, 'section[aria-labelledby="p0-homework-grants-title"]', 'direccion');
    await command(dctx, 'family-homework-revoke', scope, 409);
    await reload(family);
    await family.locator(panel).getByText('Lectura breve',{exact:true}).waitFor();
    assert.deepEqual(await familyState(fctx, 1), [
      {date:key.date, subject:'Lengua', covered:'Comprensión lectora', homework:'Lectura breve'}
    ]);
    console.log('PASS C06 independiente de asistencia, confirmación de Dirección, permisos y versión');

    await command(teacher, 'academic-class-start', key);
    await command(teacher, 'academic-roll-call-confirm', {...key, marks:{s1:'P',s2:'S',s3:'R'}});
    await command(teacher, 'academic-student-incident-draft', {...key, category:'behavior',
      type:'interrupts', severity:'2', studentIds:['s1'], description:'RESTRINGIDO-FA03-INC'});
    await command(teacher, 'academic-class-disruption-draft', {...key,
      category:'equipment', description:'RESTRINGIDO-FA03-DOC'});
    await familyState(fctx, 1);
    const id = randomUUID();
    await command(teacher, 'academic-close', {...key, progress:[{title:lesson.covered,status:'H'}],
      homework:lesson.homework,note:'RESTRINGIDO-FA03-NOTA'}, 200, id);
    await command(teacher, 'academic-close', {...key, progress:[{title:lesson.covered,status:'H'}],
      homework:lesson.homework,note:'RESTRINGIDO-FA03-NOTA'}, 200, id);
    const rows = await familyState(fctx, 2);
    assert.equal(rows.filter(row => row.homework === lesson.homework && row.covered === lesson.covered+'.').length, 1);
    await reload(family);
    await family.locator(panel).getByText(lesson.homework, {exact:true}).waitFor();
    assert.equal(await family.locator(panel + ' li').count(), 2);
    assert.equal(await family.locator(panel + ' dd b').count(), 0);
    assert.doesNotMatch(await family.locator('body').innerText(), hidden);
    await capture(family, panel, 'familia');
    console.log('PASS publicación al cerrar sin duplicados, recarga, privacidad HTTP y DOM, 320/768/1440');
    const updated = {...key,progress:[{title:'Fracciones',status:'H'}],homework:'Ejercicio dos',note:'RESTRINGIDO-FA03-NOTA'};
    if (process.env.EDUCAT_PRUEBA_TUTORIAS) await secondFamily(b, errors, outside);

    await command(teacher,'academic-reopen',key);
    await familyState(fctx,1);
    await command(teacher,'academic-progress',updated);
    await command(teacher,'academic-close',updated);
    assert.ok((await familyState(fctx,2)).some(row=>row.homework===updated.homework));
    console.log('PASS reapertura retira el resumen para C06 y el nuevo cierre publica la revisión');
    await change(director, 'revoke', 1);
    await familyState(fctx, 0);
    await family.locator(panel).waitFor({state:'detached',timeout:30000});
    console.log('PASS la vista de la familia abierta retira el contenido en el refresco automático');
    await reload(family);
    assert.equal(await family.locator(panel).count(), 0);
    assert(!(await family.locator('body').innerText()).includes(lesson.homework));
    assert.deepEqual(outside, []);
    assert.deepEqual(errors, []);
    console.log('PASS retirada de C06 en servidor y tras recargar, cero errores de página o peticiones externas');
  } finally {
    await b.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
