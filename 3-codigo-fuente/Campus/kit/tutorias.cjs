const assert=require('node:assert/strict');
const {chromium}=require(require('node:os').homedir()+'/.local/share/educat-playwright/node_modules/playwright');
const origin=process.argv[2];assert.match(origin,/^http:\/\/127\.0\.0\.1:[0-9]+$/);const base=origin;
(async()=>{
 const b=await chromium.launch({executablePath:require('node:os').homedir()+'/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',chromiumSandbox:true});
 const errors=[],external=[];
 async function open(actor){const c=await b.newContext({serviceWorkers:'block'});await c.route('**/*',r=>{if(new URL(r.request().url()).origin===origin)return r.continue();external.push(r.request().url());return r.abort()});const p=await c.newPage();p.setDefaultTimeout(25000);p.on('pageerror',e=>errors.push(e.name));await p.goto(origin+'/#login');await p.getByRole('button',{name:'Demo',exact:true}).press('Enter');
    if (actor==='fam_tutorias_2') await p.locator('dialog details summary').click();
    await p.locator('dialog .educat-demo-row').filter({has:p.getByText(actor,{exact:true})}).press('Enter');
    await p.locator('header button[data-action="logout"]').waitFor();await p.goto(origin+'/#family');await p.getByRole('heading',{name:'Tutorías conectadas · demo sintética',exact:true}).waitFor();return p;}
 const row=(p,title)=>p.locator('article.notice').filter({has:p.getByText(title,{exact:true})});
 async function refresh(p){await p.reload();await p.getByRole('heading',{name:'Tutorías conectadas · demo sintética',exact:true}).waitFor();}
 async function confirmAction(p,form,action){const received=p.waitForResponse(r=>r.request().method()==='POST'&&r.url()===`${origin}/api/commands/${action}`);await form.click();const res=await received;assert.equal(res.status(),200,action);}
 async function book(p,slot,title){const f=p.locator('form[data-action="family-appointment"]');await f.locator('select[name="slotId"]').selectOption(slot);await f.locator('input[name="title"]').fill(title);await f.locator('textarea[name="description"]').fill('Prueba ficticia de tutoría');await confirmAction(p,f.getByRole('button',{name:'Solicitar tutoría'}),'family-appointment');await row(p,title).getByText(/Pendiente de confirmación/).waitFor();}
 const titleA='Tutoría sintética A',titleB='Tutoría sintética B';
 try{
  const other=await open('fam_tutorias_2');
  const draft=other.locator('form[data-action="family-appointment"]');
  const slot=draft.locator('[name="slotId"]');
  const title=draft.locator('input[name="title"]');
  const topics=draft.locator('textarea[name="description"]');
  await slot.selectOption('slot-1');
  await title.fill(titleB);
  await topics.fill('Temas de ejemplo');
  await topics.evaluate(el=>el.setSelectionRange(2,5));
  // Esperar al refresco real mientras la familia escribe. No se debe cambiar de cita ni perder el foco.
  const before=await topics.elementHandle();
  await other.waitForFunction(el=>!el.isConnected,before);
  assert.equal(await title.inputValue(),titleB);
  assert.equal(await slot.inputValue(),'slot-1');
  assert.equal(await topics.inputValue(),'Temas de ejemplo');
  assert.deepEqual(await topics.evaluate(el=>[document.activeElement===el,el.selectionStart,el.selectionEnd]),[true,2,5]);
  const a=await open('fam_normal');await book(a,'slot-1',titleA);
  await other.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await other.waitForFunction(()=>!document.querySelector('select[name="slotId"] option[value="slot-1"]'));
  assert.equal(await slot.inputValue(),'');
  assert.equal(await slot.evaluate(el=>el.validity.valueMissing),true);
  assert.equal(await title.inputValue(),titleB);
  assert.equal(await topics.inputValue(),'Temas de ejemplo');
  console.log('PASS refresco con edición activa y franja ocupada sin reasignación automática');
  await book(other,'slot-2',titleB);
  const tutor=await open('prof_tutor');const x=row(tutor,titleA),y=row(tutor,titleB);await x.waitFor();await y.waitFor();
  const labels=await Promise.all([x,y].map(n=>n.getByText(/^Origen: Familia · /).textContent()));assert.notEqual(labels[0],labels[1]);
  await confirmAction(tutor,y.getByRole('button',{name:'Confirmar hora'}),'family-tutor-confirm');await y.getByText(/Confirmada/).waitFor();
  const proposal=x.locator('form[data-action="family-tutor-propose"]');await proposal.locator('select[name="slotId"]').selectOption('slot-3');await confirmAction(tutor,proposal.getByRole('button',{name:'Proponer otro horario'}),'family-tutor-propose');await x.getByText(/Propuesta de cambio/).waitFor();await x.getByText(/^Vence:/).waitFor();
  assert.deepEqual(await tutor.locator('form[data-action="family-appointment"] select[name="slotId"] option').evaluateAll(o=>o.map(e=>e.value)),['slot-1']);
  await refresh(a);const changed=row(a,titleA);await changed.getByText(/Propuesta de cambio/).waitFor();await confirmAction(a,changed.getByRole('button',{name:'Aceptar nueva hora'}),'family-accept-time');await changed.getByText(/Confirmada/).waitFor();
  await refresh(other);await refresh(a);await refresh(tutor);
  for(const [p,expect,hidden] of [[a,titleA,titleB],[other,titleB,titleA]]) {const own=row(p,expect);await own.getByText(/Confirmada/).waitFor();await own.getByRole('link',{name:'Descargar para Calendar (.ics)'}).waitFor();assert.equal(await row(p,hidden).count(),0);}
  await x.getByText(/Confirmada/).waitFor();await y.getByText(/Confirmada/).waitFor();assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS: dos familias sintéticas reservan; tutor ve dos etiquetas distintas, confirma y contraoferta; se libera la franja, la familia acepta, ambas citas persisten tras recarga, calendario .ics presente y solo cita propia. Sin sincronización externa.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
