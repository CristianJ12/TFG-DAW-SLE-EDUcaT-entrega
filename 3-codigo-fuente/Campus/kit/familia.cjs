const assert=require('node:assert/strict');
const {chromium}=require(require('node:os').homedir()+'/.local/share/educat-playwright/node_modules/playwright');
const origin=process.argv[2];assert.match(origin,/^http:\/\/127\.0\.0\.1:[0-9]+$/);const base=origin;
(async()=>{
 const browser=await chromium.launch({executablePath:require('node:os').homedir()+'/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',chromiumSandbox:true});
 const issues=[];
 try {
  const pageFor=async(actor,width)=>{
    const ctx=await browser.newContext({viewport:{width,height:width===390?844:900},serviceWorkers:'block'});
    await ctx.route('**/*',r=>{if(new URL(r.request().url()).origin===base)return r.continue();issues.push('external');return r.abort()});
    const p=await ctx.newPage();p.setDefaultTimeout(25000);
    p.on('pageerror',err=>issues.push(err.name));
    await p.goto(base+'/#login');
    await p.getByRole('button',{name:'Demo',exact:true}).press('Enter');
    await p.locator('dialog .educat-demo-row').filter({has:p.getByText(actor,{exact:true})}).press('Enter');
    await p.locator('header button[data-action="logout"]').waitFor();return p;
  }
  async function tab(p,hash){
   await p.locator('a[href="#'+hash+'"]').first().press('Enter');
   await p.waitForURL('**/#'+hash);
  }
  async function post(p,name,b){
    const req=p.waitForResponse(r=>new URL(r.url()).pathname==='/api/commands/'+name && r.request().method()==='POST');
    await b.press('Enter');const res=await req;
    await res.finished();assert.ok(res.ok(),name+' HTTP '+res.status());
  }
  const director=await pageFor('prof_director',1440),family=await pageFor('fam_normal',390);
  await tab(director,'attendance-p0');await tab(family,'attendance-p0');
  await director.locator('form[data-action^="family-attendance-"]').first().waitFor();
  const isOff=()=>director.locator('form[data-action="family-attendance-grant"]').count();
  const off=(await isOff())===1;
  console.log('Vínculo inicial',off?'sin concesión':'activo');
  const change=async(mode)=>{
    const action='family-attendance-'+mode;
    const form=director.locator('form[data-action="'+action+'"]');
    await form.getByRole('checkbox').check();
    await post(director,action,form.locator('button[type="submit"]'));
    await director.locator('form[data-action="family-attendance-'+(mode==='grant'?'revoke':'grant')+'"]').waitFor();
  }
  const deny=async()=>{
    await family.getByText('No tienes acceso a la asistencia desde esta sesión.',{exact:true}).waitFor();
    assert.equal(await family.locator('#p0-consult,table').count(),0);
    console.log('PASS denegación visible, sin registros familiares');
  };
  if(off){await deny();await change('grant')}
  await family.reload();await family.locator('#p0-consult').press('Enter');
  await family.getByText(/Consulta actualizada|No hay registros para mostrar/).waitFor();
  const rows=await family.locator('main tbody tr').count();
  assert.ok(rows>0);
  const scope='/api/family/attendance?centerId=demo-campus&group=3A&studentId=';
  assert.equal((await family.request.get(base+scope+'s1')).status(),200);
  assert.equal((await family.request.get(base+scope+'s2')).status(),403);
  const snapshot=await (await family.request.get(base+'/api/bootstrap')).json();
  assert.ok(!JSON.stringify(snapshot).includes('Imprevisto ficticio local'));
  console.log('PASS consulta del menor vinculado, rechazo del segundo y borrador privado ausente');
  console.log('PASS permiso vigente tras recarga, filas autorizadas',rows);
  await change('revoke');
  if(await family.locator('#p0-consult').isVisible())await family.locator('#p0-consult').press('Enter');
  await deny();await family.reload();await deny();
  assert.equal((await family.request.get(base+scope+'s1')).status(),403);
  if(!off)await change('grant');
  assert.equal((await isOff())===1,off);
  await tab(family,'profile');
  const form=family.locator('[data-action="profile-update"]');
  const bio=form.locator('textarea[name="bio"]');
  async function showBio(){
    const extras=form.locator('details').filter({has:family.locator('textarea[name="bio"]')});
    if(!await extras.evaluate(e=>e.open))await extras.locator('summary').press('Enter');
    await bio.waitFor();
  }
  await showBio();
  const before=await bio.inputValue();
  const after='Cotejo sintético de perfil '+Date.now();
  for(const value of [after,before]){
    await bio.fill(value);await post(family,'profile-update',form.locator('button[type="submit"]'));
    await form.locator('button[type="submit"]:enabled').waitFor();
    await family.reload();await showBio();assert.equal(await bio.inputValue(),value);
  }
  assert.deepEqual(issues,[]);
  console.log('PASS formulario perfil, escritura, recarga y vuelta al valor inicial. Sin errores JS ni peticiones externas.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err.message.slice(0,400),err.stack.split('\n').filter(l=>l.trim().startsWith('at ')).slice(0,2));process.exitCode=1;});
