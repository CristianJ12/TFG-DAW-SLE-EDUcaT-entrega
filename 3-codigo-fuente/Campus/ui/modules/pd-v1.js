(() => {
  'use strict';
  const app = window.Edu;
  const assignment = 'QA-PD-ASSIGNMENT-A';
  const actionLabels = {SAVE_DRAFT:'Entrega', FINISH:'Cierre', CONFORM:'Conformidad'};
  let view, draft, pending, message, busy, revalidating, generation = 0;
  app.pdReset = () => { generation++; view = draft = pending = message = revalidating = undefined; busy = false; };
  const denied = error => [401,403,404].includes(error.status);
  app.pdActive = () => window.location.hash === '#pd-v1';
  const headRole = () => app.user()?.role === 'head';
  const path = () => assignment + (headRole() ? '/jefatura' : '/history');
  const head = () => view?.revisions.at(-1);
  const esc = app.esc;
  async function load() {
    if (!headRole()) await app.pdRequest(assignment);
    return app.pdRequest(path());
  }
  const scope = () => {
    const token = generation, actor = app.user()?.id;
    return () => generation === token && app.user()?.id === actor && app.pdActive();
  };
  app.pdRevalidate = () => {
    if (!view || !app.pdActive() || busy) return;
    if (revalidating) return revalidating;
    const current = scope();
    revalidating = (async () => {
      try {
        const result = await app.pdRequest(path());
        if (!current() || draft !== undefined || pending || document.activeElement?.id === 'pd-v1-text') return;
        view = result;
        app.refresh();
      } catch (error) {
        if (!current() || !denied(error)) return;
        view = draft = pending = undefined;
        message = error.message;
        app.refresh();
      }
    })().finally(() => { if (current()) revalidating = undefined; });
    return revalidating;
  };
  async function perform(action, form) {
    if (!app.pdActive() || busy || (!view && action !== 'read')) return;
    const current = scope();
    const expectedRevision = head()?.number || 0;
    const text = action === 'saveDraft' ? new FormData(form).get('text') : undefined;
    if (revalidating) await revalidating;
    if (!current() || busy || (!view && action !== 'read')) return;
    if (action === 'saveDraft') draft = text;
    busy = true;
    message = '';
    app.refresh();
    try {
      if (action === 'read') {
        const result = await load();
        if (!current()) return;
        view = result;
      } else {
        const command = {expectedRevision};
        if (action !== 'conform') command.action = action;
        if (action === 'saveDraft') command.text = draft;
        const fingerprint = JSON.stringify(command);
        if (pending?.fingerprint !== fingerprint) pending = {fingerprint, id:crypto.randomUUID()};
        await app.pdRequest(assignment + (action === 'conform' ? '/jefatura' : '/revisions'),
          {...command, operationId:pending.id});
        if (!current()) return;
        pending = undefined;
        if (action === 'saveDraft') draft = undefined;
        const result = await load();
        if (!current()) return;
        view = result;
        message = 'Acción confirmada por el servidor.';
      }
    } catch (error) {
      if (!current()) return;
      message = error.status === 409
        ? 'La revisión cambió. Consulta el historial antes de volver a guardar; no se ha reenviado tu texto.'
        : error.message;
      if (denied(error)) view = draft = pending = undefined;
      if (error.status === 409) pending = undefined;
    } finally {
      if (current()) { busy = false; if (app.pdActive()) app.refresh(); }
    }
  }
  document.addEventListener('input', event => {
    if (app.pdActive() && event.target.id === 'pd-v1-text') draft = event.target.value;
  });
  const button = (action, label) => `<button type="button" class="button secondary" data-action="pd-v1-${action}" ${busy ? 'disabled' : ''}>${label}</button>`;
  function render() {
    const resource = view?.resource, current = head();
    const actor = app.user();
    const sample = actor?.role === 'teacher' && resource?.assignmentId === assignment && resource.teacherId === actor.id
      ? app.pdSample?.() || '' : '';
    const details = resource ? `<p>${['centerId','stageId','year','level','group','subject'].map(key => esc(resource[key])).join(' · ')}</p>` : '';
    const history = view ? `<h2>Historial autorizado</h2><ol>${view.revisions.map(revision =>
      `<li><strong>v${esc(revision.number)} · ${esc(revision.state)}${revision.conformed ? ' · CONFORME' : ''}</strong><p>${esc(revision.draft.text)}</p></li>`).join('')}</ol>
      <ol>${view.events.map(event => `<li>v${esc(event.revision)} · ${esc(actionLabels[event.action])} · ${esc(event.actorId)} · ${esc(event.at)}</li>`).join('')}</ol>` : '';
    const controls = !view ? '' : headRole()
      ? (view.conformable && current?.state === 'CLOSED' && !current.conformed ? button('conform', 'Dar conformidad') : '')
      : `<form data-action="pd-v1-save"><label class="field" for="pd-v1-text">Texto de revisión
      <textarea id="pd-v1-text" name="text" maxlength="4000" ${busy ? 'disabled' : ''}>${esc(draft ?? current?.draft.text ?? '')}</textarea></label>
      <button class="button" type="submit" ${busy ? 'disabled' : ''}>Entregar revisión</button>
      ${current?.state === 'DRAFT' ? button('finish', 'He terminado') : ''}</form>`;
    return `<section class="card"><h1>Programación didáctica</h1><p>PD V1 · Solo datos sintéticos.</p>
      ${button('read', 'Consultar asignación e historial')} <a href="#home">Cerrar</a>
      <p role="status">${esc(busy ? 'Consultando el servidor…' : message || '')}</p>
      ${details}${sample}${controls}${history}</section>`;
  }
  app.register({id:'pd-v1', area:'academic', title:'Programación didáctica', roles:['teacher','tutor','head'], render, actions:{
    'pd-v1-read':() => perform('read'), 'pd-v1-save':form => perform('saveDraft', form),
    'pd-v1-finish':() => perform('finish'), 'pd-v1-conform':() => perform('conform')
  }});
})();
