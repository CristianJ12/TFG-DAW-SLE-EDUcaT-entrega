'use strict';
// Sin argumento usa documentos locales y respuestas controladas, sin crear un servidor.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const home = require('node:os').homedir();
const {chromium} = require(path.join(home,'.local/share/educat-playwright/node_modules/playwright'));
const executablePath = path.join(home,'.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const bundle = fs.readFileSync(path.join(__dirname, '../ui/dist/index.html'));
const url = new URL(process.argv[2] || 'http://127.0.0.1:4141/');
assert.match(url.href, /^http:\/\/127\.0\.0\.1:\d+\/(?:assets\/[a-z0-9-]+\.html)?$/);
const online = Boolean(process.argv[2]);
const registration = '/alta-simulacion/index.html';
const registrationEnabled = process.env.EDUCAT_REGISTRATION_SIMULATION === 'true';

const errors = [];
const shot = async (p, file, fullPage=false) => {
  if (process.env.EVIDENCIAS) await p.screenshot({path:path.join(process.env.EVIDENCIAS,file+'.png'),fullPage, animations:'disabled'});
};
const by = (p, role, name) => p.getByRole(role,{name,exact:true});

async function check(browser, width, height, motion) {
  const ctx = await browser.newContext({viewport:{width,height}, reducedMotion:motion, serviceWorkers:'block',hasTouch:width<600});
  try {
    let logins = 0;
    await ctx.route('**/*', r => {
      const req=r.request(), target=new URL(req.url());
      if (target.origin !== url.origin) {errors.push('externa');return r.abort();}
      if (req.method()==='POST' && target.pathname==='/api/auth/login') logins++;
      if (online) return r.continue();
      if (target.pathname==='/') return r.fulfill({contentType:'text/html; charset=utf-8',body:bundle});
      if (target.pathname==='/api/auth/demo') return r.fulfill({json:{enabled:false}});
      if (target.pathname==='/api/bootstrap') return r.fulfill({status:401,json:{}});
      errors.push(target.pathname); return r.abort();
    });
    const page=await ctx.newPage();
    page.setDefaultTimeout(7500);
    page.on('pageerror', e=>errors.push(e.message));
    const res=await page.goto(url.href);
    assert.ok(res.ok() && (await res.body()).equals(bundle),'El HTML debe coincidir con la integración');
    const root=page.locator('[data-portada]');
    await root.locator('h1').waitFor();
    await page.evaluate(()=>document.fonts.ready);
    const lookup=await root.evaluate(e=>{
      const view=e.shadowRoot;
      return {
        outside:[...view.querySelectorAll('a[href]')].filter(a=>a.hash!=='#login' && a.getAttribute('href')!=='/alta-simulacion/index.html' && !view.getElementById(a.hash.slice(1))).length,
        pending:view.querySelectorAll('a[aria-disabled=true]:not([href])').length,
        images:[...view.querySelectorAll('img')].map(img=>img.naturalWidth),
        localFont:[...document.fonts].some(f=>f.status==='loaded'),
        width:document.documentElement.scrollWidth,
        clipped:[...view.querySelectorAll('h1,h2,h3,p,a,button')].filter(n=>{
          if (!n.getClientRects().length || n.closest('.caja') || n.closest('.salto'))return false;
          const box=n.getBoundingClientRect();
          return box.x < -1 || box.right>window.innerWidth+1;
        }).map(n=>n.textContent.slice(0,40))
      };
    });
    console.log('Índex',width,JSON.stringify(lookup));
    await shot(page,'indice-'+width);
    if(width===390 || width===1440)await shot(page,'portada-'+width,true);
    assert.ok(lookup.width<=width && lookup.localFont && lookup.pending>20 && !lookup.outside);
    assert.ok(lookup.images.length===4 && lookup.images.every(n=>n>0));
    assert.deepEqual(lookup.clipped,[]);
    await page.keyboard.press('Tab');
    assert.ok(await root.locator('.salto').evaluate(e=>e.matches(':focus-visible')));
    await page.keyboard.press('Enter');
    assert.ok(await root.locator('main').evaluate(e=>e.matches(':focus')));
    await by(page,'link','Ver cómo funciona').click();
    assert.ok(await root.locator('#perfiles').evaluate(e=>e.matches(':focus')));
    await page.evaluate(()=>window.scrollTo(0,0));
    const menuVisible=true;
    const toggle=by(page,'button','Menú');
    assert.equal(await toggle.count(),0);
    assert.ok(await root.locator('.cab .btn').isVisible());
    assert.equal(await root.locator('.menu button:visible').count(),menuVisible?3:0);
    const plans=by(page,'link','Planes');
    assert.equal(await plans.isVisible(),menuVisible);
    assert.equal(await root.locator('.menu a[href="#planes"]').count(),1);
    assert.equal(await root.locator('a[data-registro]').count(), 6);
    await checkRegistrationLinks(root.locator('a[data-registro]'), online && registrationEnabled);

    assert.equal(await root.locator('.banda .btn').first().evaluate(e=>e.offsetHeight),54);
    assert.equal(await root.locator('[aria-disabled]').evaluateAll(nodes=>nodes.some(e=>
      e.innerText.includes('Pendiente') || getComputedStyle(e,'::after').content.includes('Pendiente'))),false);
    if (menuVisible) {
      for (const [index,name] of ['Profesorado','Centros','Recursos'].entries()) {
        const trigger=by(page,'button',name);
        await trigger.press('Enter');
        assert.equal(await trigger.getAttribute('aria-expanded'),'true');
        await root.locator('.desp.abierto .caja').waitFor();
        if(index===0)await shot(page,'menu-'+width);
        await page.keyboard.press('Escape');
        assert.equal(await trigger.getAttribute('aria-expanded'),'false');
        assert.ok(await trigger.evaluate(e=>e.matches(':focus')));
      }
      const group=by(page,'button','Centros');
      await group.press('Space');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Shift+Tab');
      assert.ok(await group.evaluate(e=>e.matches(':focus-visible')));
      await root.locator('.desp.abierto a[href="#direccion"]').first().click();
      assert.ok(await root.locator('#direccion').evaluate(el=>el.matches(':focus') && el.getBoundingClientRect().top>=67));
      await plans.click();
      assert.ok(await root.locator('#planes').evaluate(el=>el.matches(':focus')));
    }
    const access=root.locator('.acc a[href="#login"]');
    assert.equal(await access.isVisible(),true);
    await access.click();
    await page.locator('#login-user').waitFor();
    await page.evaluate(()=>document.fonts.ready);
    if (online) await by(page,'button','Demo').waitFor();
    else {
      await page.waitForLoadState('networkidle');
      assert.equal(await page.locator('.educat-demo-open,.educat-demo-badge,#educat-demo').count(),0);
    }
    const login = page.locator('.educat-login');
    assert.ok(!(await login.innerText()).includes('Pendiente'));
    assert.equal(await login.locator('.educat-login-footer .educat-login-dot:visible').count(),width<=545?2:3);
    await shot(page,'acceso-'+width,true);
    await page.locator('#login-user').focus();
    await page.keyboard.press('Tab');
    assert.ok(await page.locator('#login-pass').evaluate(e=>e.matches(':focus')));
    const rings = () => login.locator('.educat-login-password, .educat-login-password *').evaluateAll(nodes=>
      nodes.map(e=>getComputedStyle(e)).filter(s=>s.outlineStyle!=='none').map(s=>[s.outlineWidth,s.outlineColor]));
    assert.deepEqual(await rings(),[['3px','rgb(36, 86, 166)']]);
    await page.keyboard.press('Tab');
    assert.ok(await page.locator('.educat-login-toggle').evaluate(e=>e.matches(':focus-visible')));
    assert.deepEqual(await rings(),[['3px','rgb(36, 86, 166)']]);
    const form=page.locator('.educat-login-submit');
    assert.equal((await form.boundingBox()).height,54);
    assert.equal((await page.locator('#login-user').boundingBox()).height,52);
    assert.equal((await page.locator('.educat-login-password').boundingBox()).height,52);
    assert.equal((await page.locator('.educat-login-toggle').boundingBox()).height,44);
    if(width>900){
      await form.hover();
      assert.equal(await form.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(58, 78, 112)');
      await page.mouse.down();
      assert.equal(await form.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(11, 17, 28)');
      await page.mouse.move(1,1); await page.mouse.up();
    }
    await by(page,'link','Volver a la portada').click();
    await root.locator('h1').waitFor();
    assert.equal(await page.locator('#login-user').count(),0);
    await access.press('Enter');
    await page.locator('#login-user').waitFor();
    assert.equal(logins,0);
    if(online){
      await by(page,'button','Demo').click();
      await page.locator('dialog .educat-modal-header .educat-demo-badge').waitFor();
      await shot(page,'perfiles-'+width);
      await page.keyboard.press('Escape');
    }
    console.log('PASS',online?'conectado':'aislado',width,height,motion,'menús, imágenes, salto, teclado, acceso y vuelta, medidas y estados');
  } finally {await ctx.close();}
}
async function checkRegistrationLinks(links, enabled) {
  for (const link of await links.all()) {
    assert.equal(await link.getAttribute('href'), enabled ? registration : null);
    assert.equal(await link.getAttribute('aria-disabled'), enabled ? null : 'true');
  }
}

async function checkRegistrationOrigins(browser) {
  for (const address of [url.origin, 'http://localhost:4141', 'https://127.0.0.1:4141']) {
    const context = await browser.newContext({reducedMotion:'reduce', serviceWorkers:'block'});
    try {
      const expected = registrationEnabled && address === url.origin;
      let visits = 0;
      await context.route('**/*', route => {
        const target = new URL(route.request().url());
        if (target.origin === address && route.request().method() === 'GET') {
          if (target.pathname === '/') return route.fulfill({contentType:'text/html', body:bundle});
          if (target.pathname === '/api/bootstrap') return route.fulfill({status:401, json:{}});
          if (target.pathname === '/api/auth/demo') return route.fulfill({json:{enabled:true,options:{registration:true},users:[]}});
          if (target.pathname === registration) {
            visits++;
            return route.fulfill({contentType:'text/html', body:'<h1>Destino de prueba</h1>'});
          }
        }
        errors.push('Petición inesperada: ' + route.request().method() + ' ' + target.pathname);
        return route.abort();
      });
      const page = await context.newPage();
      await page.goto(address + '/');
      const links = page.locator('[data-portada] a[data-registro]');
      await links.first().waitFor();
      assert.equal(await links.count(), 6);
      if (expected) await page.locator('a[data-registro][href]').first().waitFor();
      await checkRegistrationLinks(links, expected);
      if (expected) {
        for (let index = 0; index < 6; index++) {
          await links.nth(index).click();
          await page.waitForURL(address + registration);
          await page.goBack();
          await links.first().waitFor();
        }
      }
      assert.equal(visits, expected ? 6 : 0);
      await page.goto(address + "/#login");
      const loginLink = page.getByRole("link", {name:"Registrar un centro", exact:true});
      await loginLink.waitFor();
      await checkRegistrationLinks(loginLink, expected);

      console.log('PASS registro del Índex', address, expected ? 'seis destinos' : 'inactivo');
    } finally { await context.close(); }
  }
}

(async()=>{
  const browser=await chromium.launch({executablePath,chromiumSandbox:true});
  try{
    if (!online) await checkRegistrationOrigins(browser);
    for(const [width,height,motion] of [[1440,900,'reduce'],[768,1024,'reduce'],[320,700,'reduce'],[560,844,'reduce'],[561,844,'reduce'],[900,768,'reduce'],[901,768,'no-preference']]){
      await check(browser,width,height,motion);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS sin tráfico externo ni errores de página');
  }finally{await browser.close();}
})().catch(err=>{console.error(err.stack?.slice(0,1250));process.exitCode=1;});
