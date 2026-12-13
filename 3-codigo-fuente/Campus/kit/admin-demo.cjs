'use strict';
// Solo en la base desechable del kit. No acepta una sesión de un Campus en uso.
const {browserFixture,get,origin}=require('./navegador.cjs');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs');
const out=process.env.EVIDENCIAS;
assert.ok(out && !origin.endsWith(':52243'));
const key=fs.readFileSync(out+'/admin-campus.key','utf8').trim();
const mode='/api/admin/demo', boot='/api/bootstrap', discovery='/api/auth/demo', reg='/alta-simulacion/index.html';
async function post(ctx,path,values) {
  const token=await get(ctx,'/api/auth/csrf');
  return ctx.request.post(origin+path,{headers:{[token.headerName]:token.token},...values});
}
async function run(){
 const {b,open,errors,outside}=await browserFixture();
 const admin=await b.newContext();
 const page=await admin.newPage();
 page.setDefaultTimeout(12000);
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 page.on('response',r=>{if(r.status()>=400)console.log('Navegador',r.status(),r.url())});
 const q=s=>page.locator(s);
 const login=async()=>{
  await page.goto(origin+'/#login');
  await q('#login-user').fill('admin-campus');
  await q('#login-pass').fill(key);
  await q('#login-pass').press('Enter');
  await q('.ds-page').waitFor();
 };
 const save=async()=>{
  const ready=page.waitForResponse(r=>r.url()===origin+mode);
  await q('.ds-save').click();
  const response=await ready;
  assert.equal(response.status(),200);
  await q('.ds-actions p').filter({hasText:/guardados|desactivada/}).waitFor();
 };
 try{
  const initial=await get(admin,discovery);
  assert.equal(initial.enabled,true);
  assert.ok(!JSON.stringify(initial).includes(key));
  const demo=await open('admin',{width:768,height:900});
  await demo.page.locator('a[href="#modo-demo"]').click();
  await demo.page.locator('.ds-login').waitFor();
  assert.equal(await demo.page.locator('[role=switch]:enabled').count(),0);
  const old=await open('prof_normal',{width:390,height:844});
  await old.page.locator('[data-demo-notice]').waitFor({timeout:8000});
  await old.page.reload();
  await old.page.locator('.profesor-a').waitFor();
  await old.page.waitForTimeout(3300);
  assert.equal(await old.page.locator('[data-demo-notice]').count(),0);
  await old.page.goto(origin+'/#espacio');
  await old.page.locator('[data-esp-action="ir-paquetes"]').first().waitFor();
  await old.page.goto(origin+'/#home');
  await old.page.waitForTimeout(3300);
  assert.equal(await old.page.locator('[data-demo-notice]').count(),0);
  console.log('PASS aviso simulado una vez por rol en la pestaña, recarga y retorno');
  const dir=await open('prof_director',{width:900,height:900});
  const password='Prueba-'+randomUUID();
  const creation=await post(dir.ctx,'/api/direccion/personal',{data:{name:'Docente de ensayo',role:'teacher',password}});
  assert.equal(creation.status(),200);
  const username=(await creation.json()).find(x=>x.name==='Docente de ensayo').id;
  const teacher=await b.newContext();
  assert.equal((await post(teacher,'/api/auth/login',{form:{username,password}})).status(),200);
  await login();
  assert.equal((await admin.request.get(origin+'/api/direccion/personal')).status(),403);
  const settings=(await get(admin,boot)).capabilities.demoSettings;
  const data={version:settings.version,options:settings.options};
  for (const ctx of [old.ctx,demo.ctx,teacher,dir.ctx]) assert.equal((await post(ctx,mode,{data})).status(),403);
  assert.equal((await admin.request.post(origin+mode,{data})).status(),403);
  assert.equal((await post(admin,mode,{data:{...data,extra:true}})).status(),400);
  console.log('PASS permisos, CSRF y campos cerrados');
  for(const width of [1440,768,390,320]){
   await page.setViewportSize({width,height:width===390?844:900});
   assert.equal(await q('[role=switch]').count(),6);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:out+'/panel-'+width+'.png',fullPage:true});
   const sw=q('[name=badges]');
   await sw.press('Space');await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');
   assert.ok(await sw.evaluate(e=>document.activeElement===e));
   await q('[type=reset]').click();
   assert.ok(await sw.isChecked());
   console.log('PASS panel',width,'teclado y reflujo');
  }
  const sim=await page.context().newPage();
  await sim.goto(origin+reg);
  for(const [id,value] of Object.entries({n:'Centro',r:'Persona',e:'demo@example.test',p:'simulado123'}))
   await sim.locator('#'+id).fill(value);
  await sim.locator('#t').check();
  await sim.getByRole('button',{name:'Continuar al pago'}).click();
  await sim.waitForURL(origin+reg+'#pago');
  for(const name of ['badges','practice','samples','registration','coverage']) await q('[name='+name+']').uncheck();
  const practice=demo.page;
  await practice.locator('.ds-back').click();
  await practice.locator('nav a[href="#practice-users"]').click();
  const field=practice.locator('form[data-action="practice-save"] input[name="name"]');
  await field.fill('Ficha sin guardar');
  assert.equal(await practice.locator('nav a[href="#demo-subjects"]').count(),1);
  assert.equal((await demo.ctx.request.get(origin+'/api/practice-users')).status(),200);
  await field.focus();
  assert.ok(await field.evaluate(el=>document.activeElement===el));
  const documentStart=await practice.evaluate(()=>performance.timeOrigin);
  await save();
  await practice.bringToFront();
  await practice.waitForFunction(()=>document.querySelector('header button[data-action="logout"]') &&
    !document.querySelector('nav a[href="#practice-users"],nav a[href="#demo-subjects"],form[data-action="practice-save"]'),
    null,{timeout:12000});
  assert.equal(await practice.evaluate(()=>performance.timeOrigin),documentStart);
  const updated=await get(demo.ctx,boot);
  assert.equal(updated.user.id,'u-admin');
  assert.equal(updated.capabilities.demoOptions.practice,false);
  assert.equal((await demo.ctx.request.get(origin+'/api/practice-users')).status(),403);
  console.log('PASS retirada de ambos enlaces y del formulario enfocado sin recarga ni cierre de sesión');
  // La simulación se retira incluso si ya ha vuelto a Inicio de la cuenta autenticada.
  await sim.waitForURL(url => url.origin===origin && url.pathname==='/' &&
    ['#portada','#home'].includes(url.hash),{timeout:12000});
  assert.equal(await sim.locator('[data-view="pago"]').count(),0);
  await old.page.waitForFunction(()=>!document.querySelector('[href="#mis-incidencias"]'),null,{timeout:12000});
  await old.page.goto(origin+'/#espacio');
  await old.page.locator('[data-espacio-a]').waitFor();
  assert.equal(await old.page.locator('[data-esp-action="ir-paquetes"],.chipD').count(),0);
  await old.page.goto(origin+'/#home');
  await sim.close();
  console.log('PASS pago abierto retirado al desactivar la simulación');
  assert.equal((await post(admin,mode,{data})).status(),409);
  await page.reload();await q('.ds-page').waitFor();
  assert.equal(await q('[role=switch]:checked').count(),1);
  assert.equal((await old.ctx.request.get(origin+'/api/pd/v1/assignments/1')).status(),403);
  assert.equal((await dir.ctx.request.get(origin+reg)).ok(),false);
  const anon=await b.newContext();
  const loginPage=await anon.newPage();
  await loginPage.goto(origin+'/#login');
  await loginPage.getByRole('button',{name:'Demo',exact:true}).click();
  assert.equal(await loginPage.locator('.educat-demo-badge').count(),0);
  assert.equal(await loginPage.locator('dialog .educat-demo-row').count(),7);
  assert.equal(await loginPage.locator('a[href*="alta-simulacion"]').count(),0);
  await loginPage.keyboard.press('Escape');
  const head=await open('prof_jefatura',{width:768,height:900});
  assert.equal((await head.ctx.request.get(origin+'/api/academic/coverage-offers/issued')).status(),403);
  assert.ok(!(await get(head.ctx,boot)).capabilities.coverageIssuer);
  assert.ok(!(await get(old.ctx,boot)).syntheticTimetablePreview);
  console.log('PASS controles independientes, URL directa, conflicto y recarga');
  const sleeping=await b.newContext();
  assert.equal((await post(sleeping,'/api/auth/login',{form:{username:'prof_normal',password:initial.password}})).status(),200);
  await q('[name=active]').uncheck();await save();
  assert.deepEqual(await get(anon,discovery),{enabled:false});
  assert.equal((await post(anon,'/api/auth/login',{form:{username:'prof_normal',password:initial.password}})).status(),401);
  assert.equal((await post(anon,'/api/auth/login',{form:{username:'admin',password:initial.password}})).status(),401);
  await old.page.locator('#login-user').waitFor();
  await loginPage.locator('.educat-demo-open').waitFor({state:'detached',timeout:12000});
  assert.equal((await old.ctx.request.get(origin+boot)).status(),401);
  assert.equal((await get(teacher,boot)).user.id,username);
  await loginPage.goto(origin+'/#portada');
  await loginPage.locator('[data-portada]').waitFor();
  assert.equal(await loginPage.locator('[data-registro][href]').count(),0);
  console.log('PASS apagado, rechazo de alias y sesión abierta, cuenta nominal conservada');
  // Keep the response pending to exercise the gap between clearing identity and finishing logout.
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const logoutUrl = origin + '/api/auth/logout';
  await page.route(logoutUrl, async route => {
    const response = await route.fetch();
    await pending;
    await route.fulfill({response});
  }, {times:1});
  const request = page.waitForRequest(logoutUrl);
  try {
    await q('button[data-action=logout]').click();
    await request;
    await page.getByText('Cerrando sesión…',{exact:true}).waitFor();
    assert.equal(await q('#login-user, #login-pass, .ds-page').count(),0);
  } finally {
    release();
  }
  await q('#login-user').waitFor();
  const entered = page.waitForResponse(r=>r.url()===origin+'/api/auth/login');
  await login();
  assert.equal((await entered).status(),200);
  console.log('PASS segundo acceso después de completar la salida, sin formulario prematuro');
  assert.equal(await q('[name=active]').isChecked(),false);
  await q('[name=active]').check();
  for(const name of Object.keys(settings.options)) await q('[name='+name+']').check();
  await save();
  assert.equal((await sleeping.request.get(origin+boot)).status(),401);
  await loginPage.locator('[data-registro][href]').first().waitFor({timeout:12000});
  assert.equal((await anon.request.get(origin+reg)).status(),200);
  const again=await open('prof_normal',{width:320,height:900});
  assert.equal((await get(again.ctx,boot)).user.id,'u-teacher');
  assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
  console.log('PASS reactivación con acceso privado y sesión antigua revocada');
 } catch(err) {
  console.error('Vista',page.url(),(await page.locator('body').innerText()).slice(0,200));
  throw err;
 } finally {await b.close()}
}
run().catch(err=>{console.error(err);process.exitCode=1;});
