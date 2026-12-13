const assert = require('node:assert/strict');
const { chromium } = require(require('node:os').homedir()+'/.local/share/educat-playwright/node_modules/playwright');
const origin = process.argv[2];
assert.match(origin, /^http:\/\/127\.0\.0\.1:[0-9]+$/);
const route = '/api/academic/demo-subjects/970025';
const pagePath = '/#demo-subjects';
const keyPath = '/api/academic/records/subject?centerId=101&key=%5B970025%5D';
(async () => {
  const b = await chromium.launch({executablePath:require('node:os').homedir()+'/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',chromiumSandbox:true});
  const unexpected = [];
  async function login(name, width) {
    const ctx = await b.newContext({viewport:{width,height:900},serviceWorkers:'block'});
    await ctx.route('**/*', req => {
      if (new URL(req.request().url()).origin === origin) return req.continue();
      unexpected.push('petición exterior');
      return req.abort();
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(23000);
    page.on('pageerror', err => unexpected.push(err.name));
    await page.goto(origin+'/#login');
    await page.getByRole('button',{name:'Demo',exact:true}).press('Enter');
    await page.locator('dialog .educat-demo-row').filter({has:page.getByText(name,{exact:true})}).press('Enter');
    await page.locator('header button[data-action="logout"]').waitFor();
    return {ctx,page};
  }
  async function headers(ctx, id) {
    const csrf = await (await ctx.request.get(origin+'/api/auth/csrf')).json();
    return {[csrf.headerName]:csrf.token,'Idempotency-Key':id};
  }
  async function send(ctx, path, id) {
    return ctx.request.delete(origin+path,{headers:await headers(ctx,id)});
  }
  async function apiRoundTrip() {
    const {ctx} = await login('admin',1440);
    const id = 970026;
    const record = '/api/academic/records/subject?centerId=101&key=%5B970026%5D';
    const command = origin+'/api/academic/commands/subject';
    const write = async (label,code,key) => ctx.request.post(command,{
      headers:await headers(ctx,label),data:{centerId:101,values:[id,101,code], ...(key ? {key:[id]} : {})}
    });
    try {
      assert.equal((await write('api-create','DEMO-API',false)).status(),200);
      const first = await ctx.request.get(origin+record);
      assert.equal(first.status(),200);
      assert.deepEqual((await first.json()).values,[id,101,'DEMO-API']);
      assert.equal((await write('api-update','DEMO-API-UPDATE',true)).status(),200);
      assert.deepEqual((await (await ctx.request.get(origin+record)).json()).values,[id,101,'DEMO-API-UPDATE']);
      assert.equal((await send(ctx,'/api/academic/demo-subjects/'+id,'api-delete')).status(),200);
      assert.equal((await ctx.request.get(origin+record)).status(),404);
      console.log('PASS API CRUD y PostgreSQL (caso de diagnóstico, sin atribuirlo a la interfaz).');
    } finally { await ctx.close(); }
  }
  try {
    const {ctx,page} = await login('admin',390);
    const editor = page.locator('nav a[href="#demo-subjects"]');
    async function openEditor() {
      await editor.click();
      await page.getByRole('heading',{name:'Asignaturas de práctica',exact:true}).waitFor();
    }
    await openEditor();
    console.log('ADMIN · abrió editor',new URL(page.url()).hash);
    const writes = [];
    page.on('request', req => {
      if (['DELETE','POST'].includes(req.method())) writes.push(req.method()+' '+new URL(req.url()).pathname);
    });
    async function form(action, code, check) {
      await page.getByLabel('Operación').selectOption(action);
      await page.getByLabel('Identificador').fill('970025');
      await page.getByLabel('Código (alta o modificación)').fill(code ?? '');
      if (check) await page.getByLabel('Confirmo la eliminación').check();
      const before = await page.locator('form[data-action="demo-subject-action"]').evaluate(form => ({
        valid: form.checkValidity(), operation: form.elements.operation.value, id: form.elements.id.value, code: form.elements.code.value,
      }));
      assert.deepEqual(before,{valid:true,operation:action,id:'970025',code:code ?? ''});
      await page.getByRole('button',{name:'Ejecutar',exact:true}).press('Enter');
    }
    const created = page.waitForResponse(r=>r.request().method()==='POST' && new URL(r.url()).pathname==='/api/academic/commands/subject');
    await form('alta','DEMO-PRUEBA');
    const createdResponse = await created;
    assert.equal(createdResponse.status(),200, await createdResponse.text());
    await page.getByText('Asignatura de práctica guardada.',{exact:true}).waitFor();
    console.log('ADMIN · guardado previo a recarga');
    await page.reload();
    await page.locator('header button[data-action="logout"]').waitFor();
    await openEditor();
    const persisted = await ctx.request.get(origin+keyPath);
    console.log('ADMIN · lectura API tras recarga', persisted.status());
    assert.equal(persisted.status(),200);
    assert.deepEqual((await persisted.json()).values,[970025,101,'DEMO-PRUEBA']);
    const read = page.waitForResponse(r=>r.request().method()==='GET' && new URL(r.url()).pathname==='/api/academic/records/subject');
    await form('consultar');
    const readBack = await read;
    console.log('ADMIN · lectura del formulario',readBack.status(),(await page.locator('[data-subject-result]').innerText()).slice(0,120));
    assert.equal(readBack.status(),200);
    await page.getByText('Asignatura 970025 · DEMO-PRUEBA',{exact:true}).waitFor();
    await form('editar','DEMO-EDITADA');
    await page.getByText('Asignatura de práctica guardada.',{exact:true}).waitFor();
    await form('consultar');
    await page.getByText('Asignatura 970025 · DEMO-EDITADA',{exact:true}).waitFor();
    for (const profile of ['prof_normal','prof_jefatura','prof_director','prof_tutor','fam_normal','alu_normal']) {
      const guest = await login(profile,1440);
      assert.equal(await guest.page.locator('nav a[href="#demo-subjects"]').count(),0);
      assert.equal((await guest.ctx.request.get(origin+keyPath)).status(),403);
      assert.equal((await send(guest.ctx,route,'negative-'+profile)).status(),403);
      await guest.ctx.close();
    }
    assert.equal((await ctx.request.delete(origin+route)).status(),403);
    assert.equal((await send(ctx,'/api/academic/demo-subjects/401','protege-fixture')).status(),400);
    await page.getByLabel('Operación').selectOption('baja');
    const confirm = page.getByLabel('Confirmo la eliminación');
    await confirm.check();
    await page.getByLabel('Identificador').fill('970026');
    assert.equal(await confirm.isChecked(),false);
    await confirm.check();
    await page.getByLabel('Operación').selectOption('consultar');
    assert.equal(await confirm.isChecked(),false);
    console.log('PASS cambio de identificador u operación anula la confirmación');
    await form('baja');
    await page.getByText('Completa el código de práctica o confirma la eliminación.',{exact:true}).waitFor();
    assert.equal(writes.length,2);
    const deleteRequest = page.waitForRequest(r=>r.method()==='DELETE' && new URL(r.url()).pathname===route);
    await form('baja','',true);
    const deletion = await deleteRequest;
    await page.getByText('Asignatura de práctica eliminada.',{exact:true}).waitFor();
    assert.deepEqual(writes,['POST /api/academic/commands/subject','POST /api/academic/commands/subject','DELETE '+route]);
    assert.equal((await ctx.request.get(origin+keyPath)).status(),404);
    const again = await send(ctx,route,deletion.headers()['idempotency-key']);
    assert.equal(again.status(),200);
    assert.deepEqual(await again.json(),{replayed:true});
    assert.equal((await send(ctx,route,'missing')).status(),404);
    assert.equal((await ctx.request.get(origin+'/api/academic/records/subject?centerId=101&key=%5B401%5D')).status(),200);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
    assert.deepEqual(unexpected,[]);
    console.log('PASS CRUD conectado. Recarga, seis perfiles sin acceso a la consulta ni a la baja, CSRF, datos iniciales intactos y reintento idempotente.');
    await page.screenshot({path:process.env.C0_EVIDENCIA,animations:'disabled'});
  } catch (error) {
    for (const context of b.contexts()) for (const page of context.pages()) {
      if (new URL(page.url()).hash === '#demo-subjects') {
        console.error('editor', (await page.locator('[data-subject-result]').textContent({timeout:2000})).slice(0,200));
      }
    }
    try { await apiRoundTrip(); } catch (secondary) { console.error('Diagnóstico API', secondary.message); }
    throw error;
  } finally { await b.close(); }
})().catch(err=>{console.error(err.message,err.stack.split('\n').slice(1,3).join('\n'));process.exitCode=1;});
