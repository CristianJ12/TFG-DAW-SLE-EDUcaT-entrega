'use strict';
const { browserFixture, get, origin } = require('./navegador.cjs');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

(async () => {
  const { b, open, errors, outside } = await browserFixture();
  const endpoint = '/api/direccion/personal';
  try {
    const { ctx, page } = await open('prof_director', { width: 1440, height: 900 });
    const csrf = await get(ctx, '/api/auth/csrf');
    const auth = { [csrf.headerName]: csrf.token };
    const seeded = await get(ctx, endpoint);
    assert.deepEqual(new Set(seeded.map(row => row.role)), new Set(['teacher', 'tutor', 'head']));
    assert(!seeded.some(row => row.id === 'u-director'));
    let response = await ctx.request.delete(origin + endpoint + '/u-director',
      { headers: { ...auth, 'X-Record-Version': 'unavailable' } });
    assert.equal(response.status(), 404);

    const other = await open('prof_normal', { width: 1280, height: 800 });
    assert.equal((await other.ctx.request.get(origin + endpoint)).status(), 403);

    await page.goto(origin + '/#personal');
    const create = page.getByRole('button', { name: 'Dar de alta', exact: true });
    const password = 'Prueba-' + randomUUID();
    await page.getByLabel('Nombre', { exact: true }).fill('Tutor de ensayo');
    await page.locator('select[name=role]').selectOption('tutor');
    await page.getByLabel('Contraseña inicial').fill(password);
    response = await Promise.all([page.waitForResponse(r => r.url().endsWith(endpoint) && r.request().method() === 'POST'), create.click()]).then(result => result[0]);
    assert.ok(response.ok());
    const created = (await response.json()).find(row => row.name === 'Tutor de ensayo');
    assert(created && created.id.startsWith('staff-'));
    assert.equal(JSON.stringify(await get(ctx, endpoint)).includes(password), false);

    const fresh = await b.newContext();
    const token = await get(fresh, '/api/auth/csrf');
    const signIn = () => fresh.request.post(origin + '/api/auth/login', {
      headers: { [token.headerName]: token.token }, form: { username: created.id, password }
    });
    response = await signIn();
    assert.ok(response.ok());
    const bootstrap = await get(fresh, '/api/bootstrap');
    assert.equal(bootstrap.user.role, 'tutor');
    assert.deepEqual(bootstrap.students, []);
    assert.deepEqual(bootstrap.state.academic.sessions, []);
    assert.equal((await fresh.request.get(origin + endpoint)).status(), 403);

    await page.getByRole('listitem').filter({ hasText: 'Tutor de ensayo' }).getByRole('button', { name: 'Editar', exact: true }).click();
    await page.getByLabel('Nombre', { exact: true }).fill('Tutor de ensayo editado');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await page.getByText('Ficha actualizada.').waitFor();
    assert.equal((await get(fresh, '/api/bootstrap')).user.name, 'Tutor de ensayo editado');
    response = await ctx.request.put(origin + endpoint + '/' + created.id, {
      headers: { ...auth, 'X-Record-Version': created.version }, data: { name: 'Edición antigua' }
    });
    assert.equal(response.status(), 409);

    await page.reload();
    await page.getByRole('button', { name: 'Consultar personal activo' }).click();
    const row = page.getByRole('listitem').filter({ hasText: 'Tutor de ensayo editado' });
    page.once('dialog', dialog => dialog.accept());
    await row.getByRole('button', { name: 'Dar de baja' }).click();
    await page.getByText('Baja aplicada.').waitFor();
    assert(!(await get(ctx, endpoint)).some(item => item.id === created.id));
    assert.equal((await fresh.request.get(origin + '/api/bootstrap')).status(), 401);
    const newToken = await get(fresh, '/api/auth/csrf');
    assert.equal((await fresh.request.post(origin + '/api/auth/login', {
      headers: { [newToken.headerName]: newToken.token }, form: { username: created.id, password }
    })).status(), 401);
    console.log('PASS Dirección. Alta, acceso, edición persistente, 409 de versión anterior y baja con revocación.');

    for (const id of ['u-teacher', 'u-tutor', 'u-head']) {
      const current = (await get(ctx, endpoint)).find(item => item.id === id);
      response = await ctx.request.delete(origin + endpoint + '/' + id, {
        headers: { ...auth, 'X-Record-Version': current.version }
      });
      assert.ok(response.ok());
    }
    assert.equal((await other.ctx.request.get(origin + '/api/bootstrap')).status(), 401);
    const demo = await get(ctx, '/api/auth/demo');
    assert(!demo.users.some(user => ['prof_normal','prof_tutor','prof_jefatura'].includes(user.username)));
    assert(demo.users.some(user => user.username === 'prof_director'));
    console.log('PASS Baja de los perfiles de demostración y conservación de Dirección.');

    const anonymous = await b.newContext();
    const html = await anonymous.request.get(origin + '/ruta-inexistente-educat', { headers: { Accept: 'text/html' } });
    assert.equal(html.status(), 404);
    assert((await html.text()).includes('Volver a la portada'));
    const api = await anonymous.request.get(origin + '/api/bootstrap', { headers: { Accept: 'text/html' } });
    assert.equal(api.status(), 401);
    assert.equal((await api.json()).code, 'unauthorized');
    console.log('PASS 404 de navegación y API JSON con su estado original.');
    assert.deepEqual(errors, []);
    assert.deepEqual(outside, []);
  } finally { await b.close(); }
})().catch(err => { console.error(err.message); process.exitCode = 1; });
