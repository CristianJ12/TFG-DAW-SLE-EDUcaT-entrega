(() => {
  'use strict';
  const app = window.Edu;
  const heading = 'class-continuity-title';
  const count = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const scopeOf = row => app.p0.attendanceScope(row);
  const rows = () => app.state.academic?.sessions ?? [];
  const find = (scope, sessions) => sessions.find(row => row.id === scope.sessionId &&
    row.date === scope.date && row.group === scope.group && (row.centerId ?? 'demo-campus') === scope.centerId &&
    row.teacherId === app.user()?.id);
  let generation = 0, last = null, timeout;

  function create(row) {
    return {
      actor:app.user().id, generation, scope:scopeOf(row), entry:'', editing:false, noteOpen:false,
      progress:(row.progress || []).map(({title,status}) => ({title,status})),
      note:row.note || '', homework:row.homework || '', saving:false, error:''
    };
  }
  const current = s => s.generation === generation && s.actor === app.user()?.id && location.hash === '#home';
  const complete = progress => progress.length > 0 && progress.every(p => ['H','M','N'].includes(p.status));

  // Esta partición también sirve para previsualizar la clase antes de guardarla.
  function summarize(progress) {
    const worked = [], left = [];
    for (const {title,status} of progress) {
      if (status === 'H') worked.push(title);
      if (status === 'M') left.push(title + ' (a medias)');
      if (status === 'N') left.push(title + ' (no dado)');
    }
    function phrase(items) {
      const text=items.length===1 ? items[0] : items.slice(0,-1).join(', ')+' y '+items.at(-1);
      return text.charAt(0).toUpperCase()+text.slice(1)+'.';
    }
    return {
      fHecho:worked.length ? phrase(worked) : 'Nada marcado como hecho.',
      fPend:left.length ? phrase(left) : 'Nada pendiente.'
    };
  }
  function values(s,row) {
    const pupils = row.rollCall?.roster || [];
    const amount = (code,single,plural) => count(pupils.filter(r => r.status === code).length,single,plural);
    const present = amount('P','presente','presentes'), absent = amount('F','falta','faltas');
    const late = amount('R','retraso','retrasos');
    const exit = pupils.some(p => p.status === 'S') ? amount('S','salida anticipada','salidas anticipadas') : '';
    const nInc = row.incidentCount ?? row.incidentDrafts?.length ?? 0;
    const nDis = row.disruptionCount ?? row.disruptionDrafts?.length ?? 0;
    const {progress} = s;
    return {
      heading:[row.subject,row.group].filter(Boolean).join(' · '),
      meta:[row.date,row.time,row.room,pupils.length && count(pupils.length,'alumno','alumnos')].filter(Boolean).join(' · '),
      present,absent,late,exit,attendanceSummary:new Intl.ListFormat('es').format([present,absent,late,exit].filter(Boolean)) + '.',
      annotations:count(nInc,'incidencia','incidencias')+' y '+count(nDis,'imprevisto','imprevistos')+'.',
      manual:progress.length < 20,removable:true,entry:s.entry, total:progress.length,
      nHechos:progress.filter(p => p.status === 'H').length,
      conts:progress.map(({title,status},index) => ({
        n:index+1,titulo:title,aria:'Estado de: '+title,
        hCls:status==='H'?'on':'',mCls:status==='M'?'on':'',nCls:status==='N'?'on':'',
        hOn:status==='H',mOn:status==='M',nOn:status==='N'
      }))
    };
  }

  function view(s,row) {
    const closed = row.closed === true;
    const canClose = complete(s.progress) && !s.retry && !s.saving && !app.state.academic.dayClosed;
    const missing = s.progress.filter(p => !p.status).length;
    const edit = s.editing || !!missing;
    const next = app.classClose?.nextClass(row,rows());
    const date = row.closedAt && new Date(row.closedAt);
    const stamp = date && Number.isFinite(date.getTime()) ? date.toLocaleTimeString('es-ES',
      {hour:'2-digit',minute:'2-digit',timeZone:'Europe/Madrid'}) : '';
    const data = {
      ...values(s,row),...summarize(s.progress),abierta:!closed,cerrada:closed,
      p3Cls:closed?'hecho':'act',edit,noEdit:!edit,editTxt:edit?'Listo':'Cambiar',
      faltaMarcar:!!missing,nSin:missing,puede:canClose,noPuede:!canClose,
      notaOpen:s.noteOpen,pend:s.note,pendN:s.note.length,homework:s.homework,
      notaTxt:s.noteOpen?'Plegar':(s.note.trim() || s.homework.trim() ? 'Nota escrita':'Opcional'),
      hayPend:!!s.note.trim(),pendV:s.note.trim(),okBanner:!!s.banner,
      closedTitle:'Clase cerrada'+(stamp?' a las '+stamp:''),
      nextTime:next?.time?.split(/[–-]/)[0],nextLabel:next?' · '+[next.subject,next.group,next.room].filter(Boolean).join(' · '):''
    };
    if (closed) {
      data.fHecho = row.lesson || data.fHecho;
      data.fPend = row.pendingLesson || data.fPend;
    }
    const t = app.during.template(data,app.finishTemplate);
    const root = t.content;
    if (!next) root.querySelector('[data-next]')?.remove();
    if (!row.canReopen) root.querySelector('[data-during="reabrir"]')?.remove();
    if (!closed && (missing || !s.progress.length)) {
      root.querySelector('[data-during="togEdit"]').disabled = true;
      if (missing===1) root.querySelector('.t-una [role="status"]').textContent='Marca el contenido que falta para poder cerrar la clase.';
    }
    if (!s.progress.length && !closed) {
      root.querySelector('.t-una .ayuda').textContent='Vuelve a la clase y añade el contenido antes de cerrar.';
    }
    prepare(t,s);
    return '<div class="durante-c terminar-b" id="class-local-drafts"'+(closed?' data-closed-entry':'')+'>'+t.innerHTML+'</div>';
  }

  function prepare(t,s) {
    const positions = new Map();
    for (const button of t.content.querySelectorAll('[data-during]')) {
      const action = button.dataset.during;
      const n = positions.get(action) || 0;
      positions.set(action,n+1);
      if (button.dataset.during==='onPend') button.setAttribute('aria-label','Nota privada de la próxima clase');
      if (!button.id) button.id = 'during-'+action.replace('.','-')+'-'+n;
      if (s.saving) {
        if (button.tagName === 'A') button.setAttribute('aria-disabled','true');
        else button.disabled=true;
      }
    }
    if (s.error) {
      const alert = document.createElement('p');
      alert.setAttribute('role','alert');
      alert.id='lesson-error';
      alert.tabIndex=-1;
      alert.textContent=s.error;
      if (s.retry) {
        const retry=document.createElement('button');
        retry.type='button';
        retry.textContent='Reintentar';
        retry.className='enl';
        retry.dataset.during='retry';
        alert.append(' ',retry);
      }
      t.content.querySelector('.cab').after(alert);
    }
  }
  function refresh(id) {
    app.refresh();
    document.getElementById(id)?.focus({preventScroll:id !== heading && id !== 'lesson-error'});
  }
  function reset() {
    generation++;
    last=null;
    clearTimeout(timeout);
  }
  function openClosed(row,banner=false) {
    if (!row?.closed || row.teacherId !== app.user()?.id || !find(scopeOf(row),rows())?.closed) return;
    app.classNavigation();
    const s = last = create(row);
    s.banner=banner;
    if (banner) timeout = setTimeout(() => {
      if (last !== s || !current(s)) return;
      dismiss(s);
    },5000);
    refresh(heading);
  }
  function dismiss(s) {
    s.banner=false;
    const block=document.querySelector('[data-closed-entry] .ok-temp');
    if (block?.contains(document.activeElement)) document.getElementById(heading)?.focus({preventScroll:true});
    block?.remove();
    clearTimeout(timeout);
  }
  function closed() {
    if (!last || !current(last)) return '';
    const row = find(last.scope,rows());
    if (!row?.closed) { if (!last.saving) reset(); return ''; }
    return view(last,row);
  }
  const payload = s => ({progress:s.progress.map(({title,status})=>({title,status})),note:s.note.trim(),homework:s.homework.trim()});
  async function send(s,action,focus,after) {
    if (s.saving || !current(s)) return;
    const fields = action==='academic-reopen' ? {} : payload(s);
    const key = JSON.stringify([action,fields]);
    if (s.attempt?.key !== key) s.attempt = {key,id:crypto.randomUUID()};
    s.saving=true;
    s.retry=null;
    s.error='';
    app.refresh();
    try {
      const result = await app.lessonCommand(action,fields,s.scope,s.attempt.id);
      if (!current(s)) return;
      const row = find(s.scope,result?.state?.academic?.sessions || []);
      if (result?.user?.id !== s.actor || !row || row.closed !== (action==='academic-close')) throw new Error();
      s.saving=false;
      s.attempt=null;
      s.edited=false;
      if (action==='academic-close') return openClosed(row,true);
      if (action==='academic-reopen') {
        reset();
        return app.openClass({...s.scope,mode:'drafts'});
      }
      after?.();
      refresh(focus);
    } catch (error) {
      s.saving=false;
      if (!current(s)) return;
      if (action==='academic-progress') {
        s.edited=true;
        s.retry=()=>send(s,action,focus,after);
      }
      s.error = error?.message || 'No se pudo confirmar el cambio. Vuelve a intentarlo.';
      refresh('lesson-error');
    }
  }
  function handle(event,el,s,index) {
    const action = el.dataset.during;
    if (el.tagName==='A') event.preventDefault();
    if (!current(s) || s.saving || el.disabled) return;
    if (event.type==='input') {
      if (action==='entry') s.entry=el.value;
      if (action==='onPend') {
        s.note=el.value;
        el.closest('label').querySelector('.t-cnt').textContent=s.note.length+' de 300';
        s.edited=true;
      }
      if (action==='homework') { s.homework=el.value; s.edited=true; }
      return;
    }
    if (event.type!=='click') return;
    switch(action) {
      case 'retry': return s.retry?.();
      case 'add': {
        const title = s.entry.trim();
        if (!title || s.progress.length>=20 || s.progress.some(p=>p.title.toLocaleLowerCase('es')===title.toLocaleLowerCase('es'))) {
          s.retry=null;
          s.error='Escribe un contenido distinto antes de añadirlo.';
          return refresh('lesson-error');
        }
        s.entry='';
        s.progress.push({title,status:''});
        return send(s,'academic-progress',s.progress.length===20?heading:'lesson-title');
      }
      case 'remove':
        s.progress.splice(index,1);
        return send(s,'academic-progress','lesson-title');
      case 'c.setH': case 'c.setM': case 'c.setN': {
        const item=s.progress[index];
        const code=action.slice(-1);
        item.status=item.status===code?'':code;
        s.editing=s.closing;
        return send(s,'academic-progress',el.id);
      }
      case 'terminar':
        if (s.retry) return refresh('lesson-error');
        if (s.entry.trim()) {
          s.error='Añade el contenido escrito o vacía el campo antes de terminar.';
          return refresh('lesson-error');
        }
        s.error='';
        s.closing=true;
        s.editing=false;
        return refresh(heading);
      case 'resume':
        s.error='';
        s.closing=false;
        return s.edited?send(s,'academic-progress',heading):refresh(heading);
      case 'togNota':
        s.noteOpen=!s.noteOpen;
        return s.edited && !s.noteOpen ? send(s,'academic-progress',el.id):refresh(el.id);
      case 'togEdit':
        s.editing=!s.editing;
        return refresh(el.id);
      case 'cerrar':
        if (complete(s.progress) && !s.retry && !app.state.academic.dayClosed) return send(s,'academic-close',heading);
        break;
      case 'cerrarOk': return dismiss(s);
      case 'reabrir':
        if (s===last && find(s.scope,rows())?.canReopen) return send(s,'academic-reopen',heading);
        break;
      case 'back': {
        const leave=()=>app.classNavigation();
        if (s.edited) return send(s,'academic-progress',heading,leave);
        leave();
        app.refresh();
        break;
      }
    }
  }
  if (typeof document !== 'undefined') document.addEventListener('click', event => {
    const el=event.target.closest('[data-closed-entry] [data-during]');
    if (el && last) handle(event,el,last,0);
  });
  app.finish={create,values,view,prepare,handle,closed,openClosed,reset,summarize,complete};
})();
