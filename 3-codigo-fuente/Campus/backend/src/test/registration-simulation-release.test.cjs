'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const test = require('node:test');
const { build, route } = require('../../../ui/tests/registration-simulation-build.test.cjs');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const pageFile = path.join(__dirname, '../main/resources/static', route);
const startRequests = ['GET /api/auth/demo', 'GET /api/bootstrap'].sort();
let browser;

test.before(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE });
});
test.after(async () => { await browser?.close(); });

async function fixture(t, flag, viewport) {
  const { html, ...buildResult } = build(flag);
  assert.deepEqual(buildResult, { exit: 0, stdout: 'Built ui/dist/index.html\n', stderr: '' });
  const requests = [];
  const server = http.createServer((req, res) => {
    requests.push(req.method + ' ' + req.url);
    if (req.method === 'GET' && req.url === '/') {
      res.setHeader('content-type', 'text/html; charset=utf-8');
      return res.end(html);
    }
    if (req.method === 'GET' && req.url === route && flag === 'true' && fs.existsSync(pageFile)) {
      res.setHeader('content-type', 'text/html; charset=utf-8');
      return res.end(fs.readFileSync(pageFile));
    }
    if (req.method === 'GET' && ['/api/bootstrap', '/api/auth/demo'].includes(req.url)) {
      res.statusCode = req.url === '/api/bootstrap' ? 401 : 200;
      res.setHeader('content-type', 'application/json');
      return res.end(req.url === '/api/bootstrap' ? '{}' : JSON.stringify({enabled:true,options:{registration:true},users:[]}));
    }
    res.statusCode = 404;
    return res.end();
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
  t.after(async () => {
    await context.close();
    await new Promise(resolve => server.close(resolve));
  });
  const external = [];
  await context.route('**/*', route => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    external.push(route.request().url());
    return route.abort();
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  return { page, context, origin, requests, errors, external };
}

async function access(page, origin) {
  const before = page.waitForResponse(origin + '/api/bootstrap');
  const demo = page.waitForResponse(origin + '/api/auth/demo');
  await page.goto(origin + '/');
  assert.equal((await before).status(), 401);
  assert.equal((await demo).status(), 200);
  assert.equal(await page.getByRole('heading', { name: 'Accede a EDUcaT' }).isVisible(), true);
  assert.equal(await page.getByLabel('Usuario', { exact: true }).isVisible(), true);
  assert.equal(await page.getByLabel('Contraseña', { exact: true }).isVisible(), true);
}
const registration = page => page.getByRole('link', { name: 'Registrarse', exact: true });

test('normal assembled index keeps existing access without a registration link', async t => {
  const { page, origin, requests, errors, external } = await fixture(t);
  await access(page, origin);
  assert.equal(await registration(page).count(), 0);
  assert.equal(requests[0], 'GET /');
  assert.deepEqual(requests.slice(1).sort(), startRequests);
  assert.deepEqual({ errors, external }, { errors: [], external: [] });
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`anonymous keyboard registration and payment error at ${viewport.width}×${viewport.height}`, async t => {
    const { page, context, origin, requests, errors, external } = await fixture(t, 'true', viewport);
    await access(page, origin);
    assert.deepEqual(requests.slice(1).sort(), startRequests);
    assert.equal(await registration(page).isVisible(), true);
    await registration(page).press('Enter');
    await page.waitForURL(origin + route);
    const active = () => page.evaluate(() => document.activeElement.id);
    const advance = page.getByRole('button', {name:'Continuar al pago'});
    await advance.press('Enter');
    assert.equal(await active(),'n');
    assert.match(await page.getByRole('alert').first().textContent(),/Escribe el nombre/);
    await page.getByLabel('Nombre del centro').fill('Centro sintético');
    await page.getByLabel('Persona responsable').fill('Persona ficticia');
    await page.getByLabel('Correo de contacto').fill('demo@example.test');
    await page.getByLabel('Contraseña').fill('simulado123');
    await page.getByRole('checkbox').check();
    await advance.press('Enter');
    await page.waitForURL(origin+route+'#pago');
    await page.getByRole('heading', {name:'Activar la suscripción'}).waitFor();
    assert.equal(await page.locator('input:visible').count(),0);
    assert.equal(await page.locator('#p').inputValue(),'');
    await page.getByRole('button',{name:'Pagar (simulación)'}).press('Enter');
    assert.ok(await page.getByRole('button',{name:'Procesando…'}).isDisabled());
    await page.waitForURL(origin+route+'#error-500');
    await page.getByRole('heading',{name:'Algo se nos ha roto por dentro'}).waitFor();
    assert.deepEqual(await page.evaluate(async () => ({
      local: localStorage.length, session: sessionStorage.length,
      indexed: (await indexedDB.databases()).length, caches: (await caches.keys()).length,
    })), { local: 0, session: 0, indexed: 0, caches: 0 });
    assert.deepEqual(await context.cookies(), []);
    assert.equal(requests[3], 'GET ' + route);
    assert.ok(requests.length >= 7 && requests.slice(4).every(r => r === 'GET /api/auth/demo'));
    const beforeReturn = requests.length;
    const login = page.waitForResponse(origin + '/api/auth/demo');
    const bootstrap = page.waitForResponse(origin + '/api/bootstrap');
    await page.getByRole('link',{name:'Volver al login'}).press('Enter');
    await page.waitForURL(origin + '/#login');
    await Promise.all([login, bootstrap]);
    assert.deepEqual(requests.slice(beforeReturn).sort(), ['GET /', ...startRequests].sort());
    assert.deepEqual({ errors, external }, { errors: [], external: [] });
  });
}
