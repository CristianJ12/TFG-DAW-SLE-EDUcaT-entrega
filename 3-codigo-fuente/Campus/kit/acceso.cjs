'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const { chromium }=require(path.join(require('node:os').homedir(),'.local/share/educat-playwright/node_modules/playwright'));
const executablePath=path.join(require('node:os').homedir(),'.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const origin=process.argv[2]||'http://127.0.0.1:4141';
const online=!!process.argv[2];
const preview=process.argv[3] || '/';
assert.match(preview,/^\/(?:assets\/[a-z0-9-]+\.html)?$/);
assert.match(origin,/^http:\/\/127\.0\.0\.1:[0-9]+$/);
const profiles={prof_normal:'teacher',prof_tutor:'tutor',prof_jefatura:'head',prof_director:'director',fam_normal:'family',alu_normal:'student',admin:'admin'};
const names=Object.keys(profiles);
const bundle=fs.readFileSync(path.join(__dirname,'../ui/dist/index.html'));
const errors=[];
const registration = '/alta-simulacion/index.html';
const registrationEnabled = process.env.EDUCAT_REGISTRATION_SIMULATION === 'true';
async function checkRegistrationLink(page, enabled) {
  const link = page.getByRole('link', {name:'Registrar un centro', exact:true});
  assert.equal(await link.getAttribute('href'), enabled ? registration : null);
  assert.equal(await link.getAttribute('aria-disabled'), enabled ? null : 'true');
  return link;
}

const viewport=w=>({width:w,height:w===1440?900:w===390?844:640});
const snap=(p,file)=>p.screenshot({path:path.join(process.env.EVIDENCIAS||__dirname,file+'.png'),fullPage:true,animations:'disabled'});
const clickByKeyboard=async b=>{await b.focus();await b.press('Enter')};
const button=(p,name)=>p.getByRole('button',{name,exact:true});
async function checkRegistrationJourney(page, register) {
  await clickByKeyboard(register);
  await page.waitForURL(origin+registration);
  const continueButton = button(page,'Continuar al pago');
  await continueButton.click();
  await page.getByText('Escribe el nombre del centro.',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'n');
  await page.locator('#n').fill('Centro sintético');
  await page.locator('#r').fill('Responsable ficticio');
  await page.locator('#e').fill('no-es-correo');
  await page.locator('#p').fill('corta');
  await continueButton.click();
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'e');
  await page.locator('#e').fill('demo@example.test');
  await page.locator('#p').fill('simulado123');
  await page.locator('#t').check();
  await continueButton.click();
  await page.waitForURL(origin+registration+'#pago');
  assert.equal(await page.locator('#p').inputValue(),'');
  await button(page,'Pagar (simulación)').click();
  assert.ok(await button(page,'Procesando…').isDisabled());
  await page.waitForURL(origin+registration+'#error-500');
  await page.getByRole('heading',{name:'Algo se nos ha roto por dentro'}).waitFor();
  await page.getByRole('link',{name:'Intentarlo de nuevo'}).click();
  await button(page,'Pagar (simulación)').click();
  await page.getByRole('link',{name:'Volver al login'}).click();
  await page.waitForURL(origin+'/#login');
}
async function openDemo(page){
  const buttonDemo=button(page,'Demo');
  await clickByKeyboard(buttonDemo);
  const dialog=page.getByRole('dialog',{name:'Elegir perfil de demostración'});
  await dialog.waitFor();
  const expected=online && process.env.EDUCAT_PRUEBA_TUTORIAS==='1' ? [...names,'fam_tutorias_2'] : names;
  assert.equal(await dialog.locator('.educat-demo-row').count(),expected.length);
  assert.equal(await dialog.locator('.educat-demo-row:visible').count(),7);
  assert.equal(await dialog.locator('.educat-demo-badge:visible').count(),8);
  assert.deepEqual(await dialog.locator('.educat-demo-row span span').allTextContents(),expected);
  assert.ok(await dialog.evaluate(el=>el.contains(document.activeElement)));
  return dialog;
}
async function checkLayout(p,width){
  await p.getByRole('heading',{name:'Te damos la bienvenida'}).waitFor();
  await p.evaluate(()=>document.fonts.ready);
  const layout=await p.evaluate(()=>({
    documentWidth:document.documentElement.scrollWidth,
    rendered:[...document.querySelectorAll('.educat-login :is(input:not([type=checkbox]),button,a:not(.skip))')].filter(e=>e.getClientRects().length).map(e=>[e.getBoundingClientRect().left,e.getBoundingClientRect().right,e.getBoundingClientRect().height]),
    localFont:document.fonts.check('16px "EDUcaT DM Sans"') && [...document.fonts].some(font=>font.status==='loaded'),
    color:getComputedStyle(document.querySelector('.educat-login-submit')).backgroundColor
  }));
  assert.ok(layout.documentWidth<=width && layout.rendered.every(([x,r,h])=>x>=0 && r<=width+0.1 && h>=44),JSON.stringify(layout));
  assert.equal(layout.color,'rgb(36, 50, 72)');
  assert.ok(layout.localFont);
}
async function localCases(browser){
  for(const w of [390,1440,320]){
    const context=await browser.newContext({viewport:viewport(w),reducedMotion:'reduce',serviceWorkers:'block'});
    try{
      const p=await context.newPage();p.setDefaultTimeout(7500);
      p.on('pageerror',e=>errors.push(e.name));
      let release;
      const wait=new Promise(resolve=>{release=resolve});
      let mode='off', submitted=0;
      await p.route('**/*',async r=>{
        const url=new URL(r.request().url());
        if(url.origin!==origin){errors.push('exterior');return r.abort();}
        if(url.pathname==='/')return r.fulfill({contentType:'text/html; charset=utf-8',body:bundle});
        if(url.pathname===registration && r.request().method()==='GET') return r.fulfill({
          contentType:'text/html; charset=utf-8',
          body:fs.readFileSync(path.join(__dirname,'../backend/src/main/resources/static/alta-simulacion/index.html'))
        });
        if(url.pathname==='/api/auth/demo'){
          if(mode==='error')return r.fulfill({status:503,json:{}});
          if(mode==='off')return r.fulfill({json:{enabled:false}});
          await wait;
          return r.fulfill({json:{enabled:true,options:{registration:true},users:[...names,'extra'].map(username=>({username})),password:'sintetica'}});
        }
        if(url.pathname==='/api/auth/csrf')return r.fulfill({json:{token:'prueba'}});
        if(url.pathname==='/api/auth/login'){submitted++;return r.fulfill({status:401,json:{message:'Acceso incorrecto'}});}
        if(url.pathname==='/api/bootstrap')return r.fulfill({status:401,json:{}});
        errors.push('ruta inesperada');return r.abort();
      });
      await p.goto(origin+'/#login');await p.waitForLoadState('networkidle');await checkLayout(p,w);
      assert.equal(await p.locator('.educat-demo-open').count(),0);
      assert.equal(await p.locator('dialog#educat-demo').count(),0);
      assert.equal(await p.locator('.educat-login-watermark').evaluate(e=>getComputedStyle(e).animationName),'none');
      await p.keyboard.press('Tab');assert.ok(await p.locator('.skip').evaluate(e=>e.matches(':focus-visible')));
      await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>document.activeElement?.id),'contenido');
      await checkRegistrationLink(p, false);
      mode='on';await p.reload();
      const user=p.locator('#login-user');await user.fill('ejemplo.sintetico');
      release();
      await button(p,'Demo').waitFor();
      assert.equal(await user.inputValue(),'ejemplo.sintetico');
      assert.ok(await user.evaluate(e=>document.activeElement===e));
      await checkLayout(p,w);
      const register = await checkRegistrationLink(p, registrationEnabled);
      if (registrationEnabled) {
        await checkRegistrationJourney(p, register);
        console.log('PASS registro validado, pago simulado, reintento y vuelta al acceso',w);
      }
      await button(p,'Mostrar').click();assert.equal(await p.locator('#login-pass').getAttribute('type'),'text');
      await button(p,'Ocultar').click();assert.equal(await p.locator('#login-pass').getAttribute('type'),'password');
      const dialog=await openDemo(p);
      assert.ok(await dialog.evaluate(e=>e.clientWidth>=e.scrollWidth));
      await p.keyboard.press('Shift+Tab');await p.keyboard.press('Tab');
      assert.ok(await dialog.evaluate(e=>e.contains(document.activeElement)));
      await p.keyboard.press('Escape');
      await dialog.waitFor({state:'hidden'});
      assert.ok(await button(p,'Demo').evaluate(e=>document.activeElement===e));
      for(const name of ['Accesibilidad','Privacidad']){
        await button(p,name).click();await p.getByRole('dialog').waitFor();await p.keyboard.press('Escape');
      }
      mode='off';
      await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
      await button(p,'Demo').waitFor({state:'detached'});
      assert.equal(await p.locator('.educat-demo-badge,#educat-demo').count(),0);
      mode='on';
      await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
      await button(p,'Demo').click();
      mode='error';
      await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
      await button(p,'Demo').waitFor({state:'detached'});
      assert.equal(await p.locator('.educat-demo-badge,#educat-demo').count(),0);
      assert.equal(await user.inputValue(),'ejemplo.sintetico');
      console.log('PASS cambio de pestaña',w,'desactivación y fallo del servidor con el diálogo abierto');
      await p.locator('#login-pass').fill('prueba-ficticia');
      await p.locator('#login-pass').press('Enter');
      await p.getByRole('alert').waitFor();
      assert.equal(await user.inputValue(),'ejemplo.sintetico');
      assert.equal(submitted,1);
      assert.equal(await p.evaluate(()=>localStorage.length),0);
      console.log('PASS aislado',w,'sin Demo, descubrimiento tardío, foco, teclado, Escape, validación, error, sin persistir identidad');
    }finally{await context.close()}
  }
}
async function connected(browser){
  const seen=new Set();
  for(const [i,name] of names.entries()){
    const width=i%2===0?390:1440;
    const context=await browser.newContext({viewport:viewport(width),serviceWorkers:'block',reducedMotion:'reduce'});
    try{
      const p=await context.newPage();p.setDefaultTimeout(16000);
      p.on('pageerror',e=>errors.push(e.name));
      let logins=0;
      await context.route('**/*',r=>{
        if(new URL(r.request().url()).origin!==origin){errors.push('externa');return r.abort()}
        if(r.request().url().endsWith('/api/auth/login') && r.request().method()==='POST')logins++;
        return r.continue();
      });
      const html=await p.goto(origin+preview);assert.ok((await html.body()).equals(bundle));
      await p.getByRole('link',{name:'Acceder',exact:true}).click();
      await button(p,'Demo').waitFor(); await checkLayout(p,width);
      if(i<2)await snap(p,'login-'+width);
      assert.equal((await context.request.get(origin+'/api/bootstrap')).status(),401);
      const dialog=await openDemo(p);
      if(i<2)await snap(p,'demo-'+width);
      const dx=dialog.locator('.educat-demo-row').filter({has:p.getByText(name,{exact:true})});
      await clickByKeyboard(dx);
      const leave=p.locator('header button[data-action="logout"]');
      await leave.waitFor();
      const session=await context.request.get(origin+'/api/bootstrap');
      assert.equal(session.status(),200);
      const {user}=await session.json();
      assert.equal(user.role,profiles[name]);assert.ok(user.id && !seen.has(user.id));seen.add(user.id);
      if(name==='admin')await p.locator('a[href="#demo-subjects"]').first().waitFor();
      await p.reload();await leave.waitFor();
      const fresh=await (await context.request.get(origin+'/api/bootstrap')).json();
      assert.equal(fresh.user.id,user.id);assert.equal(logins,1);
      const ended=p.waitForResponse(r=>r.request().method()==='POST' && r.url().endsWith('/api/auth/logout'));
      await clickByKeyboard(leave.first());assert.ok((await ended).ok());
      assert.equal((await context.request.get(origin+'/api/bootstrap')).status(),401);
      console.log('PASS conectado',name,profiles[name],width,'una petición, perfil real, recarga y cierre');
      if(i===0){
        await p.goto(origin+preview+'#login');await button(p,'Demo').waitFor();
        const register = await checkRegistrationLink(p, registrationEnabled);
        if (registrationEnabled) {
          await checkRegistrationJourney(p, register);
          if (preview!=='/') await p.goto(origin+preview+'#login');
          await button(p,'Demo').waitFor();
        }
        const fixture=await (await context.request.get(origin+'/api/auth/demo')).json();
        assert.equal(fixture.enabled,true);
        await p.locator('#login-user').fill(name);await p.locator('#login-pass').fill(fixture.password);
        await p.locator('#login-pass').press('Enter');await leave.waitFor();
        assert.equal((await (await context.request.get(origin+'/api/bootstrap')).json()).user.id,user.id);
        const endedAgain=p.waitForResponse(r=>r.url().endsWith('/api/auth/logout'));
        await clickByKeyboard(leave.first());assert.ok((await endedAgain).ok());
        console.log('PASS entrada manual por teclado con identidad de prueba');
      }
    }finally{await context.close()}
  }
}
(async()=>{
  const browser=await chromium.launch({executablePath,chromiumSandbox:true});
  try {
    await (online?connected:localCases)(browser);
    assert.deepEqual(errors,[]);
    console.log('PASS Chromium, peticiones externas y excepciones de página 0');
  } finally {await browser.close()}
})().catch(err=>{ console.error(err.stack?.split('\n').slice(0,8).join('\n'));process.exitCode=1; });
