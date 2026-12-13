'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {createHash} = require('node:crypto');
const {chromium} = require(require('node:os').homedir()+'/.local/share/educat-playwright/node_modules/playwright');
const origin=process.argv[2];assert.match(origin,/^http:\/\/127\.0\.0\.1:[0-9]+$/);const base=origin;
const fixtures='ui/fixtures/pd-synthetic/';const manifest=JSON.parse(readFileSync(fixtures+'manifiesto.json'));
(async()=>{
  const b=await chromium.launch({executablePath:require('node:os').homedir()+'/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',chromiumSandbox:true});
  const errors=[], external=[];
  async function load(actor) {
    const ctx=await b.newContext({serviceWorkers:'block',acceptDownloads:true});
    await ctx.route('**/*',r=>{if(new URL(r.request().url()).origin===origin)return r.continue();external.push(r.request().url());return r.abort()});
    const page=await ctx.newPage(); page.setDefaultTimeout(25000); page.on('pageerror',e=>errors.push(e.name));
    await page.goto(origin+'/#login'); await page.getByRole('button',{name:'Demo',exact:true}).press('Enter');
    await page.locator('dialog .educat-demo-row').filter({has:page.getByText(actor,{exact:true})}).press('Enter');
    await page.locator('header button[data-action="logout"]').waitFor(); const pdLink=page.locator('nav[aria-label="Navegación principal"] a[href="#pd-v1"]'); await pdLink.filter({hasText:'Programación didáctica'}).click();
    const response=page.waitForResponse(r=>r.request().method()==='GET'&&new URL(r.url()).pathname.includes('/api/pd/v1/assignments/'));
    await page.getByRole('button',{name:'Consultar asignación e historial'}).click(); return {page,res:await response};
  }
  try {
    const {page,res}=await load('prof_normal');assert.equal(res.status(),200);
    const panel=page.locator('section[aria-labelledby=pd-sample-title]');
    await panel.getByText(/Ejemplo simulado y precalculado/).waitFor();
    assert(await panel.getByText(/No procede de una auditoría ni de una ejecución del extractor/).isVisible());
    assert.equal(await panel.locator('input[type=file],form').count(),0);
    for (const [label,name] of [['Descargar muestra sintética','muestra-positiva.pdf'],['Descargar informe PDF','informe-ejemplo.pdf']]) {
      const [download]=await Promise.all([page.waitForEvent('download'),panel.getByRole('link',{name:label}).click()]);
      const payload=readFileSync(await download.path());
      assert(payload.subarray(0,8).equals(Buffer.from('%PDF-1.4')));
      assert(payload.toString('latin1').includes('Ejemplo simulado y precalculado'));
      assert.equal(payload.length,manifest[name].size);
      assert.equal(createHash('sha256').update(payload).digest('hex'),manifest[name].sha256);
    }
    const head=await load('prof_jefatura');assert.equal(head.res.status(),200);assert.equal(await head.page.locator('section[aria-labelledby=pd-sample-title]').count(),0);
    const tutor=await load('prof_tutor');assert.equal(tutor.res.status(),403);assert.equal(await tutor.page.locator('section[aria-labelledby=pd-sample-title]').count(),0);
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
    console.log('PASS PD desde ZIP: docente asignado ve simulación; dos descargas verificadas por SHA-256; Jefatura y Tutor no ven la muestra; sin tráfico externo.');
  } finally {await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
