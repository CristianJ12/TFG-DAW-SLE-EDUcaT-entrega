'use strict';
const assert = require('node:assert/strict');
const {get,origin} = require('./navegador.cjs');
const api='/api/academic/coverage-planning/';
const issued='/api/academic/coverage-offers/issued';
assert(process.env.EVIDENCIAS && !['52243','52244'].includes(new URL(origin).port));
async function calculate(page) {
  const receive=page.waitForResponse(resp=>resp.url().endsWith(api+'preview'));
  await page.getByRole('button',{name:'Calcular propuesta'}).click();
  const response=await receive;
  assert.equal(response.status(),200);
  await page.locator('[data-plan-results]').waitFor();
  return response.json();
}
async function nominal(head,teacher,campus,account) {
  const {page,read}=head;
  const before=await read(issued);
  assert.equal(before.planning.demo,false);
  assert.equal(before.sessions.length,0);
  const token=await teacher.read('/api/auth/csrf');
  for (const route of ['preview','apply']) assert.equal((await teacher.ctx.request.post(campus+api+route,
    {headers:{[token.headerName]:token.token},data:{}})).status(),403);
  await page.locator('[name=teacherId][data-plan]').selectOption(account);
  await page.locator('[name=period][data-plan]').selectOption('partial');
  await page.locator('[name=from][data-plan]').fill('08:15');
  await page.locator('[name=to][data-plan]').fill('08:25');
  const pending=await calculate(page);
  assert.equal(pending.rows[0].time,'08:00–08:50');
  assert.equal(pending.canApply,false);
  assert.equal(pending.questions.length,1);
  assert.equal((await read(issued)).sessions.length,0);
  await page.locator('select[name=answer]').selectOption('true');
  const ready=await calculate(page);
  assert.equal(ready.canApply,true);
  assert.equal(ready.rows[0].teacher,'Tutor de guardia');
  assert.equal((await read(issued)).sessions.length,0);
  await page.getByRole('button',{name:'Confirmar planificación'}).click();
  await page.getByText('Planificación confirmada.',{exact:false}).waitFor();
  const after=await read(issued);
  assert.equal(after.offers.length,0);
  assert.equal(after.sessions.length,1);
  console.log('PASS horario, ausencia parcial, consulta sin respuesta, confirmación sin envío, aislamiento de la vista previa y del rol');
}
async function example(head) {
  const {page,ctx}=head;
  const before=await get(ctx,issued);
  assert.equal(before.planning.demo,true);
  await page.setViewportSize({width:320,height:900});
  await page.locator('[name=teacherId][data-plan]').selectOption('ejemplo-1');
  await page.getByRole('button',{name:'Añadir ausencia'}).click();
  await page.locator('[name=teacherId][data-plan]').nth(1).selectOption('ejemplo-2');
  const result=await calculate(page);
  assert.equal(result.canApply,false);
  assert.notEqual(result.rows[0].teacher,result.rows[1].teacher);
  assert.equal(result.questions.length,1);
  assert.equal(await page.locator('[data-action=coverage-plan-apply]').count(),0);
  for (const width of [320,768,1440]) {
    await page.setViewportSize({width,height:960});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Ancho de página '+width);
    assert(await page.locator('[data-coverage-candidate]').first().isVisible());
    await page.screenshot({path:process.env.EVIDENCIAS+'/plan-'+width+'.png',fullPage:true});
  }
  const csrf=await get(ctx,'/api/auth/csrf');
  assert.equal((await ctx.request.post(origin+api+'apply',{headers:{[csrf.headerName]:csrf.token},data:{}})).status(),403);
  assert.deepEqual(await get(ctx,issued),before);
  await page.setViewportSize({width:1440,height:1000});
  console.log('PASS dos ausencias en demo a 320 px, sin solapes, escrituras, avisos ni permisos nuevos');
}
module.exports={example,nominal};
