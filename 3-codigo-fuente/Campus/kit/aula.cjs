'use strict';
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { browserFixture, get, origin } = require('./navegador.cjs');
assert.ok(!['52243', '52244'].includes(new URL(origin).port), 'Solo en laboratorio desechable');
const start = 'academic-class-start', confirm = 'academic-roll-call-confirm';
const select = (bootstrap, id) => bootstrap.state.academic.sessions.find(row => row.id === id);

async function coverage(ctx, name, data) {
  const csrf = await get(ctx, '/api/auth/csrf');
  const response = await ctx.request.post(origin + '/api/commands/' + name, {
    data, headers: { [csrf.headerName || 'X-CSRF-TOKEN']: csrf.token, 'X-Command-Id': randomUUID() }
  });
  assert.equal(response.status(), 200, name);
}

async function startAndConfirm(page, open, key, sent, posts, role) {
  let r=await sent(start,open);
  assert.deepEqual(r.request().postDataJSON(),key);
  const step=page.locator('section[aria-labelledby=class-step-title]');
  await step.getByRole('heading',{name:'Asistencia de clase'}).waitFor();
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'class-step-title');
  const listA = role === 'teacher';
  const save = step.getByRole('button',{name:listA ? 'Guardar asistencia y continuar' : 'Guardar asistencia',exact:true});
  const continueButton = step.locator('[data-roll-call="continue"]');
  const inputs = step.locator('select[data-roll-call-row]');
  const values = () => listA
    ? step.locator('.asis .fila').evaluateAll(rows => rows.map(row =>
        row.querySelector('[aria-pressed=true]')?.dataset.listaCode || ''))
    : inputs.evaluateAll(rows => rows.map(row => row.value));
  assert.deepEqual(await values(), ['', '', '']);
  assert(await save.isDisabled());
  assert.equal(await continueButton.count(), 0);
  assert.equal(await page.locator('#class-continuity-title').count(), 0);
  if (listA) await step.locator('[data-lista-row="1"][data-lista-code=R]').press('Enter');
  else await inputs.nth(1).selectOption('R');
  assert.deepEqual(await values(), ['', 'R', '']);
  assert(await save.isDisabled());
  assert.equal(posts.length, 1);
  if (listA) {
    await step.locator('[data-roll-call=fill]').press('Enter');
    assert.deepEqual(await values(), ['P','R','P']);
    await step.locator('[data-lista-row="2"][data-lista-code=S]').press('Enter');
  } else {
    const toggle=step.getByRole('button',{name:'Marcar todos (presentes)',exact:true});
    const dismiss = page.waitForEvent('dialog').then(async dialog => {
      assert.match(dialog.message(), /excepciones/);
      await dialog.dismiss();
    });
    await toggle.focus();
    await Promise.all([dismiss,page.keyboard.press('Enter')]);
    assert.deepEqual(await values(),['','R','']);
    await inputs.nth(0).selectOption('P');
    await inputs.nth(2).selectOption('S');
  }
  assert.deepEqual(await values(), ['P','R','S']);
  r=await sent(confirm,save);
  assert.deepEqual(r.request().postDataJSON(),{...key,marks:{s1:'P',s2:'R',s3:'S'}});
  await continueButton.waitFor();
  assert.equal(await page.locator('#class-continuity-title').count(),0);
  assert.equal(await page.evaluate(()=>document.activeElement?.dataset.rollCall),'continue');
  await page.keyboard.press('Enter');
  const during = page.locator('.durante-c');
  await during.locator('#class-continuity-title').waitFor();
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'class-continuity-title');
  assert.equal(await during.getByRole('heading', {name:'Qué toca hoy'}).count(),1);
  assert.equal(await during.locator('.conts .ct').count(),0);
  assert.equal(await during.locator('#during-open').getAttribute('aria-expanded'),'false');
  return during;
}

async function checkDrafts(page, step, key, sent) {
  await step.locator('#during-open').press('Enter');
  const panel = step.locator('.i-panel');
  const control = key => panel.locator(`[data-during="${key}"]`);
  const records = panel.locator('.i-inc');
  const category = panel.getByLabel('Categoría', {exact:true});
  const type = panel.getByLabel('Tipo de incidencia', {exact:true});
  const severity = control('g.set');
  const pupils = panel.getByRole('checkbox');
  const add = control('anadir');
  const description = control('onDesc');
  await panel.getByText('Guardado privado · no se publica',{exact:true}).waitFor();
  await category.selectOption('behavior');
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'inc-cat');
  await type.selectOption('interrupts');
  assert.equal(await severity.first().getAttribute('aria-pressed'),'true');
  await severity.nth(1).press('Enter');
  assert.equal(await severity.nth(1).getAttribute('aria-pressed'),'true');
  assert(await add.isDisabled());
  assert.equal(await records.count(),0);
  assert.equal(await pupils.count(),3);
  await pupils.first().press('Space');
  assert(await pupils.first().isChecked());
  await description.fill('Caso ficticio privado');
  const first = await sent('academic-student-incident-draft',add);
  assert.deepEqual(first.request().postDataJSON(),{...key, category:'behavior',type:'interrupts',
    severity:'2',studentIds:['s1'],description:'Caso ficticio privado'});
  await records.first().getByText('Interrumpe la clase',{exact:true}).waitFor();
  assert.match(await records.first().textContent(),/Moderada.*Caso ficticio privado/);
  await category.selectOption('health');
  await type.selectOption('unwell');
  assert.equal(await severity.first().getAttribute('aria-pressed'),'true');
  await pupils.last().press('Space');
  const second = await sent('academic-student-incident-draft',add);
  assert.deepEqual(second.request().postDataJSON(),{...key,category:'health',type:'unwell',
    severity:'1',studentIds:['s3']});
  await records.nth(1).getByText('Malestar',{exact:true}).waitFor();
  assert.match(await records.nth(1).textContent(),/Leve/);
  await category.selectOption('class');
  await type.selectOption('equipment');
  await description.fill('Imprevisto ficticio local');
  assert.equal(await description.inputValue(),'Imprevisto ficticio local');
  assert.equal(await pupils.count(),0);
  assert.equal(await severity.count(),0);
  assert.equal(await records.count(),2);
  const saved = await sent('academic-class-disruption-draft',add);
  assert.deepEqual(saved.request().postDataJSON(),{...key,category:'equipment',description:'Imprevisto ficticio local'});
  await records.nth(2).getByText('Imprevisto ficticio local',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'inc-cat');
  assert.equal(await records.count(),3);
}

async function exercise({ ctx, page }, id, viewport) {
  const key={centerId:'demo-campus',group:'3A',sessionId:id,date:'2026-11-09'};
  const agenda=page.locator('section[aria-labelledby=p0-agenda-title]');
  const open=agenda.locator(`[data-action=class-start][data-session-id=${id}]`);
  await open.waitFor();
  assert.equal(await open.textContent(),'Empezar clase');
  const bootstrap = await get(ctx,'/api/bootstrap');
  const initial=select(bootstrap,id);
  assert.equal(initial.startClassAvailable,true);
  assert.equal(initial.rollCall,undefined);
  const posts=[];page.on('request',req=>{if(req.method()==='POST')posts.push(new URL(req.url()).pathname);});
  async function sent(name, button) {
    const wait=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname===`/api/commands/${name}`);
    await button.focus();
    await page.keyboard.press('Enter');
    const response=await wait;
    assert.equal(response.status(),200,name);
    return response;
  }
  const incidentPost = '/api/commands/academic-student-incident-draft';
  const step = await startAndConfirm(page, open, key, sent, posts, bootstrap.user.role);
  await checkDrafts(page, step, key, sent);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
  const expected = ['/api/commands/'+start,'/api/commands/'+confirm,incidentPost,incidentPost,'/api/commands/academic-class-disruption-draft'];
  assert.deepEqual(posts,expected);
  const draftRows = select(await get(ctx,'/api/bootstrap'),id).incidentDrafts;
  assert.equal(draftRows.length,2);
  assert.notEqual(draftRows[0].id,draftRows[1].id);
  await page.reload();
  await page.locator('header button[data-action="logout"]').waitFor();
  const again=select(await get(ctx,'/api/bootstrap'),id);
  assert.deepEqual(again.rollCall,{readyToContinue:true,roster:[{studentId:'s1',status:'P'},{studentId:'s2',status:'R'},{studentId:'s3',status:'S'}]});
  assert.equal(await page.locator('#class-continuity-title').count(),0);
  assert.equal(await page.locator('#class-local-drafts').count(),0);
  assert.deepEqual(again.disruptionDrafts,[{category:'equipment',description:'Imprevisto ficticio local'}]);
  assert.deepEqual(again.incidentDrafts,draftRows);
  await agenda.locator(`[data-mode=drafts][data-session-id=${id}]`).click();
  await page.locator('#during-open').press('Enter');
  const saved = page.locator('.i-panel .i-inc');
  await saved.filter({hasText:'Caso ficticio privado'}).waitFor();
  assert.equal(await saved.count(),3);
  assert.match(await saved.nth(0).textContent(), /Interrumpe la clase[\s\S]*Moderada/);
  assert.match(await saved.nth(1).textContent(), /Malestar[\s\S]*Leve/);
  assert.match(await saved.nth(2).textContent(), /Avería de equipos[\s\S]*Imprevisto ficticio local/);
  assert.deepEqual(posts,expected);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
  await page.locator('.durante-c [data-during="back"]').click();
  await agenda.waitFor();
  assert.deepEqual(posts,expected);
  console.log(`PASS ${viewport} ${id}: Inicio→Empezar clase→lista sin marcar→guardar→Continuar; DOC-04 privado guardado y leído tras recarga; INC-01 dos registros privados recuperados con Retomar, cinco POST exactos.`);
}

async function checkAcceptanceNotice(head) {
  const { page } = head;
  await page.locator('[data-inbox-count]').click();
  const entry = page.locator('[data-inbox-entries] article').filter({ hasText: 'Cobertura aceptada' });
  await entry.waitFor({ timeout: 30000 });
  assert.equal(await entry.count(), 1);
  await entry.getByRole('button', { name: 'Marcar como leída' }).click();
  await entry.getByText('Leída', { exact: true }).waitFor();
  await page.reload();
  await entry.getByText('Leída', { exact: true }).waitFor();
  assert.equal(await entry.count(), 1);
  console.log('PASS Jefatura · aviso único de aceptación y lectura persistente');
}

async function replacement(open) {
  const head=await open('prof_jefatura',{width:1440,height:900});
  const mobile=await open('prof_tutor',{width:390,height:844});
  await coverage(head.ctx,'academic-coverage-offer',{sessionId:'session-1',teacherId:'u-tutor'});
  const pending=(await get(mobile.ctx,'/api/academic/coverage-offers')).offers.find(x=>x.sessionId==='session-1'&&x.status==='PENDING');
  assert(pending);
  await coverage(mobile.ctx,'academic-coverage-respond',{offerId:pending.id,decision:'ACCEPTED'});
  await checkAcceptanceNotice(head);
  await mobile.page.reload();
  await mobile.page.locator('header button[data-action="logout"]').waitFor();
  return mobile;
}

async function checkIn(desktop) {
  const clock=desktop.page.locator('button[data-action="teacher-day-clock"]');
  await clock.waitFor();
  assert.equal(await clock.getAttribute('data-clock'),'in');
  await clock.click();
  await desktop.page.locator('button[data-clock=out]').waitFor();
  await desktop.page.reload();
  await desktop.page.locator('button[data-clock=out]').waitFor();
}

(async () => {
  const { b, open, errors, outside } = await browserFixture();
  try {
    const mobile = await replacement(open);
    const desktop=await open('prof_normal',{width:1440,height:900});
    assert.equal(await desktop.page.locator('[data-action=class-start][data-session-id=session-1]').count(),0);
    await checkIn(desktop);
    console.log('PASS fichaje de entrada tras recarga');
    await exercise(mobile,'session-1','390x844 tutor sustituto');
    await exercise(desktop,'session-3','1440x900 docente');
    await desktop.page.locator('button[data-clock=out]').click();
    await desktop.page.getByText(/^Salida: /).waitFor();
    const marks=await get(desktop.ctx,'/api/teacher-clock/demo');
    assert.ok(marks.entry && marks.exit);
    console.log('PASS salida comprobada en servidor');
    assert.deepEqual(errors,[]);
    assert.deepEqual(outside,[]);
  } finally {
    await b.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
