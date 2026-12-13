'use strict';
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {chromium} = require(require('node:os').homedir()+'/.local/share/educat-playwright/node_modules/playwright');
const first = process.argv[2];
assert.match(first, /^http:\/\/127\.0\.0\.1:\d+$/);
const second = first.replace('127.0.0.1','localhost');
const shared = new URL(first).port === '52243';
async function open(ctx, url, user) {
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  await page.goto(url+'#login');
  await page.getByRole('button',{name:'Demo',exact:true}).click();
  await page.locator('dialog .educat-demo-row').filter({has:page.getByText(user,{exact:true})}).click();
  await page.locator('header.topbar [data-action="logout"]').waitFor();
  const inbox = user === 'prof_normal'
    ? page.locator('.profesor-a').getByRole('link', {name:'Mensajes',exact:true})
    : page.locator('nav a[href="#messages"]');
  await inbox.waitFor();
  if (!shared) {
    await inbox.click();
    if (user === 'prof_normal') await page.getByText('Ver todos los mensajes').click();
    await page.locator('[data-mail="nuevaConv"]:enabled').click();
  }
  return page;
}
async function send(page, other, sender) {
  const text = 'Prueba en copia '+randomUUID();
  await page.locator('#mail-text').fill(text);
  await page.getByRole('button',{name:'Enviar mensaje',exact:true}).click();
  await other.bringToFront();
  console.log('Enviado por',sender,'en espera de recepción automática');
  await other.locator('.m-b').getByText(text,{exact:true}).waitFor();
  console.log('Recibido de',sender,'antes de recargar');
  await other.reload();
  await other.locator('.m-c[data-peer="'+sender+'"]').click();
  await other.locator('.m-b').getByText(text,{exact:true}).waitFor();
  assert.equal(await other.locator('.m-b').getByText(text,{exact:true}).count(),1);
}
(async()=>{
  const b=await chromium.launch({chromiumSandbox:true});
  try {
    const ctx=await b.newContext({serviceWorkers:'block'});
    const blocked=[];
    await ctx.route('**/*',r=>{
      const req=r.request(), url=new URL(req.url());
      if (![first,second].includes(url.origin) || (shared && req.method()!=='GET' && !['/api/auth/login','/api/auth/logout'].includes(url.pathname))) {
        blocked.push(url.pathname); return r.abort();
      }
      return r.continue();
    });
    const a=await open(ctx,first+'/','prof_normal');
    const d=await open(ctx,second+'/index.html','prof_director');
    const user=async host=>(await (await ctx.request.get(host+'/api/bootstrap')).json()).user.id;
    assert.equal(await user(first),'u-teacher');
    assert.equal(await user(second),'u-director');
    for (const [host,contact] of [[first,'u-director'],[second,'u-teacher']]) {
      const inbox=await (await ctx.request.get(host+'/api/messages')).json();
      assert(inbox.contacts.some(c=>c.id===contact));
    }
    console.log('PASS dos sesiones en el mismo navegador, Profesor y Dirección');
    if (!shared) {
      await a.locator('.m-d[data-peer="u-director"]').click();
      await d.locator('.m-d[data-peer="u-teacher"]').click();
      await send(a,d,'u-teacher');
      await send(d,a,'u-director');
      console.log('PASS mensajes en ambos sentidos con actualización automática, recarga y persistencia');
    }
    await d.locator('header [data-action="logout"]').first().click();
    await d.getByRole('button',{name:'Demo',exact:true}).waitFor();
    assert.equal((await ctx.request.get(second+'/api/bootstrap')).status(),401);
    assert.equal(await user(first),'u-teacher');
    await a.locator('header [data-action="logout"]').first().click();
    await a.getByRole('button',{name:'Demo',exact:true}).waitFor();
    assert.deepEqual(blocked,[]);
    console.log('PASS cierre independiente y orígenes locales');
  } finally { await b.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
