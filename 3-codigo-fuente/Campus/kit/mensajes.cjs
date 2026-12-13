'use strict';
// Run only with the kit's fresh synthetic data. Never exercise changes against the shared instance.
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {homedir} = require('node:os');
const {join} = require('node:path');
const {chromium} = require(join(homedir(), '.local/share/educat-playwright/node_modules/playwright'));
const origin = process.argv[2];
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
assert.notEqual(new URL(origin).port, '52243');
const errors = [], external = [];
const peer = (page, id) => page.locator(`.m-c[data-peer="${id}"]`);
const bubble = (page, text) => page.locator('.m-b').getByText(text, {exact:true});
const refresh = page => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

async function login(browser, username, password) {
  const context = await browser.newContext({serviceWorkers:'block'});
  await context.route('**/*', route => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    external.push(new URL(route.request().url()).origin);
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => errors.push(e.name + ': ' + e.message));
  await page.goto(origin + '/#login');
  if (password) {
    await page.locator('#login-user').fill(username);
    await page.locator('#login-pass').fill(password);
    await page.locator('.educat-login-submit').click();
  } else {
    await page.getByRole('button',{name:'Demo',exact:true}).click();
    if (username === 'fam_tutorias_2') await page.locator('dialog details summary').click();
    await page.locator('dialog .educat-demo-row').filter({has:page.getByText(username,{exact:true})}).click();
  }
  await page.locator('header.topbar [data-action="logout"]').waitFor();
  return page;
}

async function open(page) {
  if (await page.locator('.profesor-a').count()) {
    await page.locator('.profesor-a [data-mail="toggleMsg"]').click();
    await page.getByRole('button',{name:'Ver todos los mensajes',exact:true}).click();
  } else if (await page.locator('.inicio-tutor').count()) {
    await page.getByRole('link',{name:'Abrir mensajes',exact:true}).click();
  } else {
    await page.locator('nav a[href="#messages"]').click();
  }
  await page.locator('[data-mail="nuevaConv"]:enabled').waitFor();
  if ((await contacts(page)).length === 1) {
    await page.locator('[data-mail="nuevaConv"]').click();
    await page.locator('.m-d').first().click();
    await page.locator('#mail-text').waitFor();
  }
}
async function choose(page, id) {
  await page.locator('[data-mail="nuevaConv"]').click();
  await page.locator('.m-d[data-peer="'+id+'"]').click();
  await page.locator(`form[data-action="messages-send"][data-peer="${id}"]`).waitFor();
}
async function send(page, text) {
  await page.locator('#mail-text').fill(text);
  await page.getByRole('button',{name:'Enviar mensaje',exact:true}).click();
  await bubble(page,text).waitFor();
  assert.equal(await page.locator('#mail-text').inputValue(), '');
}
async function api(page, path, {method = 'GET', actor, data, version, csrf = true} = {}) {
  const headers = {};
  if (method !== 'GET' && csrf) {
    const token = await (await page.request.get(origin + '/api/auth/csrf')).json();
    headers[token.headerName] = token.token;
  }
  if (version) headers['X-Record-Version'] = version;
  if (actor) headers['X-Campus-Account'] = actor;
  return page.request.fetch(origin + path,{method,headers,data});
}
async function contacts(page) {
  const r = await api(page, '/api/messages');
  assert.equal(r.status(), 200);
  return (await r.json()).contacts.map(p => p.id).sort();
}
async function destination(page, label) {
  const {contacts} = await (await api(page,'/api/messages')).json();
  const targets = contacts.filter(c => c.role === 'announcement' && c.canReply && c.name.startsWith(label));
  assert.equal(targets.length,1,label);
  return targets[0].id;
}
async function layout(page, label='mensajes') {
  for (const width of [320,768,1440]) {
    await page.setViewportSize({width,height:900});
    await page.evaluate(() => document.fonts.ready);
    const fits = await page.locator('.mensajes-a').evaluate(root =>
      root.scrollWidth <= root.clientWidth + 1 && root.getBoundingClientRect().right <= innerWidth + 1);
    assert.ok(fits,'Desbordamiento en Mensajes a ' + width);
    if (process.env.EVIDENCIAS) await page.screenshot({
      path:join(process.env.EVIDENCIAS, label + '-' + width + '.png'),fullPage:true});
  }
}

(async () => {
  const browser = await chromium.launch({executablePath:join(homedir(),
    '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell'),
    chromiumSandbox:true});
  try {
    const family = await login(browser,'fam_normal');
    const tutor = await login(browser,'prof_tutor');
    const teacher = await login(browser,'prof_normal');
    const director = await login(browser,'prof_director');
    const head = await login(browser,'prof_jefatura');
    assert.deepEqual(await contacts(family), ['u-tutor']);
    assert.deepEqual(await contacts(tutor), ['u-director','u-family','u-head','u-teacher']);
    assert.deepEqual(await contacts(teacher), ['u-director','u-tutor']);
    const center = await destination(director,'Comunidad del centro');
    const stage = await destination(head,'Comunidad de etapa');
    const channel = await destination(head,'Profesorado y tutorías');
    assert.deepEqual(await contacts(director), [center,'u-head','u-teacher','u-tutor'].sort());
    assert.deepEqual(await contacts(head), [channel,stage,'u-director','u-teacher','u-tutor'].sort());
    const ask = '¿Podemos repasar la lectura de mañana? <b>3A</b>';
    await open(family);
    await send(family,ask);
    assert.equal(await family.locator('.m-b p b').count(),0);
    await open(tutor);
    await peer(tutor,'u-family').locator('.m-n:not(.oculto)').waitFor();
    await choose(tutor,'u-family');
    await bubble(tutor,ask).waitFor();
    await peer(tutor,'u-family').locator('.m-n:not(.oculto)').waitFor({state:'detached'});
    await send(tutor,'Sí, llevad el cuento a clase.');
    await family.reload();
    await peer(family,'u-tutor').click();
    await bubble(family,'Sí, llevad el cuento a clase.').waitFor();
    await family.locator('.mio .m-bm').filter({hasText:'Leído'}).first().waitFor();
    console.log('PASS Familia y tutor. Envío, no leídos, respuesta, texto escapado y recarga.');
    await tutor.locator('#mail-text').fill('Borrador privado para la familia');
    await tutor.locator('#mail-text').evaluate(field => {
      field.focus();
      field.setSelectionRange(3,8);
      window.Edu.refresh();
    });
    assert.deepEqual(await tutor.locator('#mail-text').evaluate(field =>
      [document.activeElement === field,field.selectionStart,field.selectionEnd]),[true,3,8]);
    await choose(tutor,'u-director');
    assert.equal(await tutor.locator('#mail-text').inputValue(),'');
    await send(tutor,'¿Confirmamos la reunión de tutoría del viernes?');
    await open(teacher);
    await choose(teacher,'u-director');
    await send(teacher,'¿Está disponible el laboratorio para Ciencias?');
    await open(director);
    await choose(director,'u-tutor');
    await bubble(director,'¿Confirmamos la reunión de tutoría del viernes?').waitFor();
    assert.equal(await bubble(director, ask).count(),0);
    await send(director,'Confirmada para el viernes.');
    await choose(director,'u-teacher');
    await bubble(director,'¿Está disponible el laboratorio para Ciencias?').waitFor();
    assert.equal(await bubble(director,'Confirmada para el viernes.').count(),0);
    await send(director,'Sí, tienes el laboratorio reservado.');
    await refresh(tutor);
    await bubble(tutor,'Confirmada para el viernes.').waitFor();
    await choose(tutor,'u-family');
    assert.equal(await tutor.locator('#mail-text').inputValue(),'Borrador privado para la familia');
    await refresh(teacher);
    await bubble(teacher,'Sí, tienes el laboratorio reservado.').waitFor();
    // Mostrar el mensaje precede al acuse asíncrono. Salir antes abortaría la petición.
    await teacher.getByText('Todo leído',{exact:true}).waitFor();
    const previous = await (await api(teacher,'/api/messages?peer=u-director')).json();
    assert.ok(previous.messages.at(-1).readAt);
    assert.equal(previous.contacts.find(c => c.id === 'u-director').unread,0);
    await teacher.goto(origin+'/#home');
    const envelope = teacher.locator('.profesor-a [data-mail="toggleMsg"]');
    await envelope.waitFor();
    await send(director,'Información para la jornada de mañana.');
    await envelope.locator('.cont').waitFor({timeout:20000});
    assert.equal(await envelope.locator('.cont').textContent(),'1');
    await envelope.press('Enter');
    await teacher.locator('[data-mail-panel]').getByText('Información para la jornada de mañana.').waitFor();
    await teacher.keyboard.press('Escape');
    assert.ok(await envelope.evaluate(e => e === document.activeElement));
    await envelope.press('Enter');
    await teacher.getByText('Ver todos los mensajes').click();
    await teacher.locator('.mensajes-a .m-cab .badge').filter({hasText:/^1 sin leer$/}).waitFor();
    await teacher.getByRole('button',{name:'Sin leer',exact:true}).click();
    await peer(teacher,'u-director').waitFor();
    await teacher.locator('[data-mail="toggleMsg"]').click();
    await teacher.locator('[data-mail="leerMensajes"]').click();
    await teacher.getByText('Todo leído',{exact:true}).waitFor();
    await teacher.keyboard.press('Escape');
    await teacher.reload();
    await teacher.getByText('Todo leído',{exact:true}).waitFor();
    await peer(teacher,'u-director').click();
    await teacher.locator('#mail-text').fill('   ');
    assert.ok(await teacher.locator('.m-comp button').isDisabled());
    await teacher.locator('#mail-text').fill('a'.repeat(2001));
    assert.equal((await teacher.locator('#mail-text').inputValue()).length,2000);
    await teacher.locator('#mail-text').fill('');
    console.log('PASS sobre, contador, teclado, filtro, marcado y recarga, límite de 2000.');
    await layout(director);
    console.log('PASS Profesor y tutor con Dirección. Hilos separados, borradores por destinatario y 320/768/1440.');

    await open(head);
    for (const [from,to,sender,recipient] of [
      [teacher,tutor,'u-teacher','u-tutor'],[tutor,head,'u-tutor','u-head'],[head,director,'u-head','u-director']
    ]) {
      const request = 'Consulta ' + sender + ' para ' + recipient;
      const reply = 'Respuesta privada de ' + recipient;
      await choose(from,recipient);
      await send(from,request);
      await choose(to,sender);
      await bubble(to,request).waitFor();
      await send(to,reply);
      await refresh(from);
      await bubble(from,reply).waitFor();
      console.log('PASS ida y vuelta',sender,recipient);
    }

    await choose(head,channel);
    const announcement = 'Reunión de etapa el jueves a las 16:00.';
    await send(head,announcement);
    await head.reload();
    await peer(head,channel).click();
    await bubble(head,announcement).waitFor();
    for (const page of [teacher,tutor]) {
      await page.reload();
      await peer(page,channel).locator('.m-n:not(.oculto)').waitFor();
      await peer(page,channel).click();
      await bubble(page,announcement).waitFor();
      await page.getByText('Es un comunicado del centro. No admite respuesta.').waitFor();
      assert.equal(await page.locator('#mail-text').count(),0);
      await peer(page,channel).locator('.m-n:not(.oculto)').waitFor({state:'detached'});
      assert.equal(await bubble(page,'Consulta u-tutor para u-head').count(),0);
      await layout(page);
      await page.locator('[data-mail="nuevaConv"]').click();
      assert.equal(await page.locator('.m-d[data-peer="'+channel+'"]').count(),0);
    }
    await choose(tutor,'u-head');
    await bubble(tutor,'Respuesta privada de u-head').waitFor();
    assert.equal(await bubble(tutor,announcement).count(),0);
    await send(tutor,'Sigo en el hilo privado.');
    await choose(head,'u-tutor');
    await bubble(head,'Sigo en el hilo privado.').waitFor();
    assert.equal(await bubble(head,announcement).count(),0);
    assert.equal((await api(tutor,'/api/messages',{method:'POST',actor:'u-tutor',
      data:{recipientId:channel,text:'Respuesta al comunicado',commandId:randomUUID()}})).status(),403);
    console.log('PASS comunicado de Jefatura, lectores independientes, sin respuesta y separado de Tutoría.');

    for (const [page, id] of [[family,'u-director'],[teacher,'u-family'],[teacher,'u-head'],
        [director,'u-family'],[family,channel],[director,channel],[family,'u-head']]) {
      assert.equal((await api(page,'/api/messages?peer=' + id)).status(),403);
    }
    const forbiddenReply = (page,actor,recipientId) => api(page,'/api/messages',{method:'POST',actor,
      data:{recipientId,commandId:randomUUID(),text:'Respuesta sin autorización'}});
    assert.equal((await forbiddenReply(teacher,'u-teacher','u-head')).status(),403);
    await choose(head,'u-teacher');
    const privateText='Consulta privada de Jefatura.';
    await send(head,privateText);
    await teacher.reload();
    await peer(teacher,'u-head').click();
    await bubble(teacher,privateText).waitFor();
    await send(teacher,'Respuesta privada docente.');
    await refresh(head);
    await bubble(head,'Respuesta privada docente.').waitFor();
    console.log('PASS Jefatura inicia el privado, el profesor solo puede responder tras recibirlo.');

    for (const [publisher, id, label, readers] of [
      [head,stage,'Etapa',[family,tutor,teacher]],
      [director,center,'Centro',[family,tutor,teacher,head]]
    ]) {
      await choose(publisher,id);
      const notice = label+' · Información general.';
      await send(publisher,notice);
      for (const page of readers) {
        await page.reload();
        await peer(page,id).locator('.m-n:not(.oculto)').waitFor();
        await peer(page,id).click();
        await bubble(page,notice).waitFor();
        await page.getByText('Es un comunicado del centro. No admite respuesta.').waitFor();
        assert.equal(await page.locator('#mail-text').count(),0);
        assert.equal(await bubble(page,privateText).count(),0);
        assert.equal(await bubble(page,announcement).count(),0);
        await peer(page,id).locator('.m-n:not(.oculto)').waitFor({state:'detached'});
        if (page === family) await layout(page,'familia-'+label);
      }
      assert.equal((await forbiddenReply(family,'u-family',id)).status(),403);
      assert.equal((await forbiddenReply(teacher,'u-teacher',id)).status(),403);
      console.log('PASS',label,'lectores',readers.length,'sin respuesta ni cruce de hilos.');
    }
    await choose(family,'u-tutor');
    await bubble(family,ask).waitFor();
    assert.equal(await bubble(family,'Centro · Información general.').count(),0);
    assert.equal((await api(director,'/api/messages?peer='+stage)).status(),403);
    const post = {method:'POST',actor:'u-family',data:{recipientId:'u-tutor',commandId:randomUUID(),text:'Reintento de entrega'}};
    assert.equal((await api(family,'/api/messages',{...post,csrf:false})).status(),403);
    assert.equal((await api(family,'/api/messages',{...post,actor:'u-tutor'})).status(),403);
    assert.equal((await api(family,'/api/messages',{...post,data:{...post.data,recipientId:'u-director'}})).status(),403);
    assert.equal((await api(family,'/api/messages',{...post,data:{...post.data,text:'   '}})).status(),400);
    const one = await api(family,'/api/messages',post), two = await api(family,'/api/messages',post);
    assert.equal(one.status(),200);
    assert.equal((await one.json()).id,(await two.json()).id);
    assert.equal((await api(family,'/api/messages',{...post,data:{...post.data,text:'Distinto'}})).status(),409);
    const excluded = ['alu_normal','admin'];
    if (process.env.EDUCAT_PRUEBA_TUTORIAS) excluded.push('fam_tutorias_2');
    for (const role of excluded) {
      const other = await login(browser,role);
      assert.equal(await other.locator('header a[href="#messages"], #contenido a[href="#messages"]').count(),0);
      assert.equal((await api(other,'/api/messages')).status(),403);
      await other.context().close();
    }
    const [closed] = await Promise.all([
      tutor.waitForResponse(r => r.url() === origin + '/api/auth/logout' && r.request().method() === 'POST'),
      tutor.locator('header [data-action="logout"]').first().click()
    ]);
    assert.equal(closed.status(),204);
    await closed.finished();
    await tutor.locator('#login-user').waitFor();
    assert.equal(await tutor.locator('.mensajes-a').count(),0);
    assert.equal((await api(tutor,'/api/messages')).status(),401);
    console.log('PASS Roles excluidos, acceso cruzado, CSRF, identidad, validación, reintento sin duplicado, cierre 204 y lectura 401.');

    const path = '/api/direccion/personal';
    const password = randomUUID();
    const create = await api(director,path,{method:'POST',data:{name:'Tutor de prueba',role:'tutor',password}});
    assert.equal(create.status(),200);
    const account = (await create.json()).find(p => p.id.startsWith('staff-') && p.name === 'Tutor de prueba');
    assert.ok(account);
    const fresh = await login(browser,account.id,password);
    assert.deepEqual(await contacts(fresh),['u-director']);
    assert.deepEqual(await contacts(family), [center,stage,'u-tutor'].sort());
    assert.equal((await api(fresh,'/api/messages?peer='+center)).status(),403);
    await open(fresh);
    await send(fresh,'Consulta del nuevo tutor.');
    await refresh(director);
    await choose(director,account.id);
    await bubble(director,'Consulta del nuevo tutor.').waitFor();
    await send(director,'Bienvenido al centro.');
    await refresh(fresh);
    await bubble(fresh,'Bienvenido al centro.').waitFor();
    const remove = await api(director,path+'/'+account.id,{method:'DELETE',version:account.version});
    assert.equal(remove.status(),200);
    assert.equal((await api(fresh,'/api/messages')).status(),401);
    assert.equal((await api(director,'/api/messages?peer=' + account.id)).status(),403);
    assert.equal((await api(director,'/api/messages',{method:'POST',actor:'u-director',
      data:{recipientId:account.id,text:'Tras la baja',commandId:randomUUID()}})).status(),403);
    assert.ok(!(await contacts(director)).includes(account.id));
    await refresh(director);
    await director.locator('.mensajes-a [role="alert"]').waitFor();
    assert.equal(await director.locator('.m-b').count(),0);
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
    console.log('PASS Alta sin acceso a la familia, conversación con Dirección, baja, sesión revocada y contacto retirado.');
  } finally { await browser.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
