'use strict';
const assert=require('node:assert/strict');
const {browserFixture,get,origin}=require('./navegador.cjs');
assert.ok(!['52243','52244'].includes(new URL(origin).port));
(async()=>{
 const {b,open,errors,outside}=await browserFixture();
 try{
  for(const [role,width] of [['prof_normal',320],['prof_tutor',768],['prof_jefatura',1440],['prof_director',320]]){
   const {page,ctx}=await open(role,{width,height:1000});
   page.on('pageerror',err=>console.log('Error',err.stack));
   page.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())});
   const q=s=>page.locator(s);
   const screen=async tag=>{
    const report=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,...[...document.querySelectorAll('.dia-b button,.dia-b a,.dia-b input')].filter(e=>{
     let r=e.getBoundingClientRect();return r.width && (r.left<-.5 ||r.right>innerWidth+.5);
    }).map(e=>e.className)]);
    console.log(tag,role,report);
    assert.deepEqual(report,[width,width]);
   };
   const pref='/api/teacher-clock/animation';
   const before=await get(ctx,'/api/bootstrap');
   const original=await get(ctx,pref);
   assert.equal(original.actor,before.user.id);
   assert.equal(original.enabled,true);
   const token=await get(ctx,'/api/auth/csrf');
   const resp=await ctx.request.post(origin+pref,{headers:{[token.headerName]:token.token},data:{enabled:false,actor:'u-teacher'}});
   assert.equal(resp.status(),400);
   if(role!=='prof_normal'){
    await page.goto(origin+'/#profile');
    const toggle=q('[data-profile-animation][aria-disabled="false"]');
    await toggle.waitFor();
    assert.equal(await toggle.getAttribute('aria-checked'),'true');
    await toggle.press('Space');
    await q('[data-profile-animation][aria-checked=false][aria-disabled=false]').waitFor();
    await page.reload();
    await toggle.waitFor();
    assert.equal((await get(ctx,pref)).enabled,false);
    assert.equal(await q('[href="#fichaje"]').count(),0);
    await ctx.close();
    console.log('PASS',role,'preferencia propia sin conceder fichaje.');
    continue;
   }
   await q('[data-clock="in"]').click();
   await q('[data-clock="out"]').waitFor();
   await q('[data-day="open"]:enabled').first().click();
   await q('#b1-t').waitFor();
   const n=await q('.d-cl li').count();
   if(role==='prof_normal')assert.equal(n,2);
   await screen('Clases');
   if(role==='prof_normal'){
    await q('[data-mail=toggleMsg]').click();
    await q('[data-mail-panel]').waitFor();
    await screen('Sobre');
    await page.keyboard.press('Escape');
   }
   await q('[data-day=ir2]').click();
   await screen('Revisión');
   await q('[data-day=ir3]').click();
   await screen('Fichar');
   if(await q('.d-chk').count()){
    assert.equal(await q('[data-day=terminar]').count(),0);
    await q('.d-chk input').press('Space');
   }
   const posts=[];
   page.on('request',req=>{if(req.method()==='POST')posts.push(new URL(req.url()).pathname)});
   await page.evaluate(()=>{window.book=false;new MutationObserver(()=>{if(document.querySelector('#ml-capa'))window.book=true}).observe(document.body,{childList:true})});
   await q('[data-day=terminar]').click();
   if(role==='prof_normal'){
    await q('#ml-capa').waitFor({state:'attached'});
    assert.equal(await q('[data-book-name]').textContent(),before.user.name.split(' ')[0]);
    assert.match(await q('[data-book-day]').textContent(),/2 clases/);
    await page.waitForTimeout(4300);
    assert.ok(await q('#ml-capa').count());
   }
   await page.waitForURL('**/#portada',{timeout:20000});
   assert.equal(await page.evaluate(()=>window.book),role==='prof_normal');
   assert.deepEqual(posts,['/api/teacher-clock/demo','/api/auth/logout']);
   assert.equal((await ctx.request.get(origin+'/api/bootstrap')).status(),401);
   await ctx.close();
   const again=await open(role,{width,height:850});
   const after=await get(again.ctx,'/api/bootstrap');
   assert.deepEqual(after.state.academic?.sessions,before.state.academic?.sessions);
   assert.ok((await get(again.ctx,posts[0])).exit);
   assert.equal((await get(again.ctx,pref)).enabled,role!=='prof_tutor');
   await again.ctx.close();
   console.log('PASS',role,'salida única y persistente, sin envío ni cierre académico.');
  }
  const family=await open('fam_normal',{width:390,height:844});
  for(const part of ['animation'])assert.equal((await family.ctx.request.get(origin+'/api/teacher-clock/'+part)).status(),403);
  await family.ctx.close();
  assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
  console.log('PASS privacidad, sin errores ni tráfico exterior');
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
