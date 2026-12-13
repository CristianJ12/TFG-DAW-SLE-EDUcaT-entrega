'use strict';
// Dos servicios Java y dos PostgreSQL nuevos por ensayo. Personal prepara las cuentas únicamente en la copia.
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {browserFixture, get, origin} = require('./navegador.cjs');
const campus = process.env.JORNADA_ORIGIN;
assert.match(campus, /^http:\/\/127\.0\.0\.1:\d+$/);
assert.match(process.env.DB_URL, /^jdbc:postgresql:\/\/127\.0\.0\.1:\d+\/educat_demo_campus$/);
for (const url of [origin,campus]) assert(!['52243','52244'].includes(new URL(url).port));
assert(process.env.EVIDENCIAS && process.env.JORNADA_JDBC);

(async () => {
  const {b,open,errors,outside} = await browserFixture();
  const commands=[];
  async function login(account, width) {
    const ctx = await b.newContext({serviceWorkers:'block',viewport:{width,height:1280}});
    await ctx.route('**/*',route=>{
      const url = new URL(route.request().url());
      if (url.origin !== campus) { outside.push(url.origin); return route.abort(); }
      return route.continue();
    });
    const page=await ctx.newPage();
    page.setDefaultTimeout(28000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',req=>{
      if (req.method()==='POST' && req.url().includes('/commands/academic-coverage-'))
        commands.push(Object.keys(req.postDataJSON()).sort());
    });
    page.on('response',resp=>{
      if (resp.status()>=400 && !(resp.status()===401 && resp.url().endsWith('/api/bootstrap')))
        errors.push(resp.status()+' '+new URL(resp.url()).pathname);
    });
    await page.goto(campus+'/#login');
    await page.locator('#login-user').fill(account.id);
    await page.locator('#login-pass').fill(account.password);
    await page.locator('.educat-login-submit').click();
    await page.locator('.topbar [data-action="logout"]').waitFor();
    const read=async path=>{
      const response=await ctx.request.get(campus+path);
      assert.equal(response.status(),200,path);
      return response.json();
    };
    const home=await read('/api/bootstrap');
    assert.equal(home.user.id,account.id);
    assert.equal(home.capabilities.teacherDayDemo,false);
    return {page,ctx,read,home};
  }
  try {
    const {ctx}=await open('prof_director',{width:1440,height:1000});
    const csrf=await get(ctx,'/api/auth/csrf');
    async function create(role,name) {
      const password='Prueba-'+randomUUID();
      const response=await ctx.request.post(origin+'/api/direccion/personal',{
        headers:{[csrf.headerName]:csrf.token},data:{role,name,password}
      });
      assert.equal(response.status(),200);
      return {id:(await response.json()).find(item=>item.name===name).id,password};
    }
    const a=await create('teacher','Titular de prueba');
    const t=await create('tutor','Tutor de guardia');
    const p=await create('teacher','Profesora de guardia');
    const h=await create('head','Jefatura de prueba');
    await ctx.close();
    const port=new URL(process.env.DB_URL.slice(5)).port;
    execFileSync('java',['-cp',process.env.JORNADA_JDBC,'kit/BasesDemo.java',port,
      'educat_demo_campus','sustituciones',a.id,t.id,p.id,h.id],{stdio:'inherit'});
    const head=await login(h,1440);
    const tutor=await login(t,768);
    const teacher=await login(p,320);
    assert.equal(head.home.capabilities.coverageIssuer,true);
    assert.equal(tutor.home.capabilities.coverageRecipient,true);
    assert.equal(teacher.home.capabilities.coverageRecipient,true);
    const sent='/api/academic/coverage-offers/issued';
    const inbox='/api/academic/coverage-offers';
    assert.equal((await teacher.ctx.request.get(campus+sent)).status(),403);
    assert.equal((await head.ctx.request.get(campus+inbox)).status(),403);
    const board=head.page.locator('section[aria-labelledby="coverage-live-title"]');
    await require('./av01-horarios.cjs').nominal(head,teacher,campus,a.id);
    const select=board.locator('select[name="proposalId"]');
    const send=board.getByRole('button',{name:'Enviar propuesta',exact:true});
    await select.waitFor();
    const options=await select.locator('option').allTextContents();
    assert.equal(options.length,2);
    const detail=board.locator('[data-coverage-candidate]');
    assert.match(options[0],/Tutor de guardia/);
    assert.match(await detail.textContent(),/Tutor de guardia.*Guardia verde.*min ese día.*min esa semana/);
    assert.match(options[1],/Profesora de guardia/);
    await select.selectOption({index:1});
    assert.match(await detail.textContent(),/Profesora de guardia.*Guardia negra/);
    await select.selectOption({index:0});
    assert.match(await detail.textContent(),/Tutor de guardia.*Guardia verde/);
    console.log('PASS perfiles JDBC separados, prioridad y propuesta visible únicamente para Jefatura');
    await send.click();
    const decline=tutor.page.locator('[data-decision="REJECTED"]');
    await decline.waitFor();
    assert.equal((await teacher.read(inbox)).offers.length,0);
    await decline.click();
    await board.getByText('Estado: Rechazada',{exact:true}).waitFor();
    assert.equal((await teacher.read(inbox)).offers.length,0);
    const next=await select.locator('option').first().textContent();
    assert.match(next,/Profesora de guardia/);
    console.log('PASS rechazo expreso, nuevo cálculo y ningún envío automático tras rechazar');
    await send.click();
    const accept=teacher.page.locator('.profesor-a [data-profesor-action="aceptar"]');
    await accept.waitFor();
    const offer=(await teacher.read(inbox)).offers[0];
    assert.equal(offer.status,'PENDING');
    assert.equal(offer.room,'Aula siguiente');
    assert.equal(offer.time,'08:00–08:50');
    assert(!(await teacher.read('/api/bootstrap')).state.academic.sessions.some(s=>s.id===offer.sessionId));
    await accept.click();
    await accept.waitFor({state:'detached'});
    await board.getByText('Estado: Aceptada',{exact:true}).waitFor();
    await head.page.reload();
    await board.getByText('Estado: Aceptada',{exact:true}).waitFor();
    const data=await head.read(sent);
    assert.equal(data.sessions[0].status,'ASSIGNED');
    assert.equal(data.sessions[0].date,offer.date);
    const accepted=data.offers.find(row=>row.status==='ACCEPTED');
    assert.equal(accepted.acceptance.teacherName,'Profesora de guardia');
    assert.equal(accepted.schedule.assignedToRecipient,true);
    assert.deepEqual(commands,[['proposalId','sessionId'],['decision','offerId'],
      ['proposalId','sessionId'],['decision','offerId']]);
    assert.deepEqual(errors,[]);
    assert.deepEqual(outside,[]);
    console.log('PASS siguiente oferta a la profesora, aceptación a 320 px, misma fecha y asignación única tras recarga');
  } finally { await b.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
