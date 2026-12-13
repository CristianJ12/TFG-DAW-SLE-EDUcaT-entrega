'use strict';
// Ensayo de dos respuestas con datos sintéticos desechables. No altera el Campus compartido.
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {setTimeout: delay} = require('node:timers/promises');
const {browserFixture, get, origin} = require('./navegador.cjs');
const port = new URL(origin).port;
assert(port && !['52243','52244'].includes(port) && process.env.EVIDENCIAS);
const path = '/api/academic/coverage-offers';
const notices = '/api/notifications';
const endpoint = '/api/commands/academic-coverage-';
async function command(ctx, action, data, key = randomUUID(), expected = 200) {
  const token = await get(ctx,'/api/auth/csrf');
  const response = await ctx.request.post(origin + endpoint + action, {
    data, headers:{[token.headerName]:token.token, 'X-Command-Id':key}
  });
  assert.equal(response.status(),expected,action);
  return response.json();
}
async function watch({ctx,page}) {
  const network = await ctx.newCDPSession(page);
  const frames = [];
  network.on('Network.eventSourceMessageReceived', e => {
    if (e.eventName === 'notification') frames.push(JSON.parse(e.data).notifications);
  });
  await network.send('Network.enable');
  await page.reload();
  await page.locator('header [data-action="logout"]').waitFor();
  return async (predicate, description) => {
    const end = Date.now()+25000;
    while (Date.now() < end) {
      const match = frames.flat().find(predicate);
      if (match) return match;
      await delay(120);
    }
    throw new Error(description + ' · eventos recibidos ' + frames.length);
  };
}
async function check() {
  const {b,open,errors,outside} = await browserFixture();
  try {
    const head=await open('prof_jefatura');
    await require('./av01-horarios.cjs').example(head);
    const tutor=await open('prof_tutor');
    const other=await open('prof_normal');
    const [issued,received]=await Promise.all([watch(head),watch(tutor)]);
    const boot = ctx => get(ctx,'/api/bootstrap');
    const classes = async ctx => (await boot(ctx)).state.academic.sessions;
    assert.equal((await boot(tutor.ctx)).capabilities.coverageRecipient,true);
    assert.notEqual((await boot(other.ctx)).capabilities.coverageRecipient,true);
    assert.equal((await other.ctx.request.get(origin+path)).status(),403);
    console.log('PASS la concesión del destinatario no se hereda por el rol');
    for (const [sessionId,decision] of [['session-3','REJECTED'],['session-1','ACCEPTED']]) {
      const offer={sessionId,teacherId:'u-tutor'};
      const key=randomUUID();
      await command(head.ctx,'offer',offer,key);
      await command(head.ctx,'offer',offer,key);
      const rows=(await get(tutor.ctx,path)).offers.filter(r=>r.status==='PENDING'&&r.sessionId===sessionId);
      assert.equal(rows.length,1);
      const row=rows[0];
      assert.equal(row.group,'3A');
      assert(row.subject && row.room && row.date && row.time);
      assert(!('recipientId' in row || 'roster' in row || 'teacherId' in row));
      const note=await received(n=>n.offerId===row.id,'Aviso de entrada');
      assert.notEqual(note.id,row.id);
      assert(!('eventId' in note));
      assert.equal((await get(tutor.ctx,notices)).filter(n=>n.offerId===row.id).length,1);
      assert(!(await get(other.ctx,notices)).some(n=>n.offerId===row.id));
      const answer={offerId:row.id,decision};
      await command(other.ctx,'respond',answer,randomUUID(),403);
      const replyKey=randomUUID();
      const next=await command(tutor.ctx,'respond',answer,replyKey);
      await command(tutor.ctx,'respond',answer,replyKey);
      await command(tutor.ctx,'respond',answer,randomUUID(),409);
      const changed=decision==='ACCEPTED';
      assert.equal(next.state.academic.sessions.some(s=>s.id===sessionId),changed);
      const reply=await issued(n=>n.body.includes(row.id),'Respuesta a Jefatura');
      assert.equal(reply.title,changed?'Cobertura aceptada':'Cobertura rechazada');
      assert(!('offerId' in reply || 'eventId' in reply));
      const history=(await get(head.ctx,path+'/issued')).offers.find(r=>r.id===row.id);
      assert.equal(history.status,decision);
      assert.equal(history.schedule.assignedToRecipient,changed);
      const token=await get(head.ctx,'/api/auth/csrf');
      const read=await head.ctx.request.post(origin+notices+'/'+reply.id+'/read',{headers:{[token.headerName]:token.token}});
      assert.equal(read.status(),204);
      assert.equal((await get(head.ctx,notices)).filter(n=>n.body.includes(row.id)&&n.read).length,1);
      assert.equal((await classes(tutor.ctx)).some(s=>s.id===sessionId),changed);
      assert.equal((await classes(other.ctx)).some(s=>s.id===sessionId),!changed);
      console.log('PASS',decision,'oferta y respuesta SSE, permisos, reintento sin duplicado, lectura y horario efectivo');
    }
    await Promise.all([head.page.reload(),tutor.page.reload()]);
    const final=(await get(head.ctx,notices)).filter(n=>n.title.startsWith('Cobertura '));
    assert.equal(final.length,2);
    assert(final.every(n=>n.read));
    assert((await classes(tutor.ctx)).some(s=>s.id==='session-1'));
    assert.deepEqual(errors,[]);
    assert.deepEqual(outside,[]);
    console.log('PASS dos avisos únicos, lectura y horario tras recargar, sin tráfico externo');
  } finally {await b.close();}
}
check().catch(err=>{console.error(err);process.exitCode=1;});
