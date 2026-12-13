(() => {
  'use strict';
  const app = window.Edu;
  const roles = { teacher:'Profesor', tutor:'Tutoría', head:'Jefatura de estudios', director:'Dirección' };
  const supports = actor => Object.hasOwn(roles,actor?.role);
  const hour = new Intl.DateTimeFormat('es-ES',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Madrid'});
  const date = new Intl.DateTimeFormat('es-ES',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
  const source = document.createElement('template');
  source.innerHTML = app.dayTemplate;
  let api, active, routes, timer, requested;
  function reset() {
    clearInterval(timer);
    active = null;
    requested = null;
  }
  function identity(person) {
    return { nombre:person.name, rol:roles[person.role],
      iniciales:person.name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase(),
      puedeMensajes:routes?.messages, puedeAvisos:app.canUseInbox(), puedePD:routes?.pd && !routes.espacio, puedeHorario:routes?.horario, puedeFichaje:routes?.fichaje, puedeEspacio:routes?.espacio, puedeIncidencias:routes?.misIncidencias };
  }
  function template(values) {
    const node = source.content.cloneNode(true);
    app.profesorA.expand(node,values);
    return node;
  }
  function bar(person,links) {
    routes = links;
    const header = template(identity(person)).querySelector('header');
    return '<div class="dia-b day-bar">'+header.outerHTML+'</div>';
  }
  const sessions = person => (app.state.academic?.sessions ?? [])
    .filter(row => row.date === app.today && row.teacherId === person.id)
    .sort((a,b)=>String(a.time).localeCompare(String(b.time)));
  function model(person,view) {
    const clases = sessions(person).map(row=>({id:row.id,hora:row.time?.split(/[–-]/)[0] || '',
      titulo:[row.subject,row.group].filter(Boolean).join(' · '),sub:row.room || '',
      etq:row.closed?'Cerrada':'Sin cerrar',cls:row.closed?'b-ok':'b-aviso',closed:row.closed===true}));
    const pendientes = clases.filter(c=>!c.closed);
    const total = clases.length, n = pendientes.length, nCerradas = total-n;
    const key = JSON.stringify(pendientes.map(c=>c.id));
    if (active.key !== key) { active.key=key; active.force=false; }
    const paso = active.step;
    const puede = !n || active.force;
    const entrada = hour.format(new Date(view.entry));
    const label = date.format(new Date(app.today+'T00:00:00Z'));
    const fecha = label.charAt(0).toUpperCase()+label.slice(1);
    const marca = date.format(new Date(view.day+'T00:00:00Z'));
    const jornada = view.day===app.today ? fecha : 'Clases de muestra del '+fecha+' · Fichaje del '+marca;
    const count = total+(total===1?' clase':' clases');
    return {...identity(person),clases,pendientes,nCerradas,total,entrada,abierto:true,
      meta:jornada+' · Entrada a las '+entrada+' · '+count, book:jornada+' · '+count,
      hayPend:n>0, aviso:n===1?'Te queda 1 clase sin cerrar':'Te quedan '+n+' clases sin cerrar',
      advertencia:'Si fichas la salida, las clases sin cerrar seguirán abiertas.',
      en1:paso===1,en2:paso===2,en3:paso===3,
      p1:paso===1?'act':'hecho',p2:paso===2?'act':paso===1?'sig':'hecho',p3:paso===3?'act':'sig',
      nRes:nCerradas,revision:'Qué se envía',observaciones:'—',incidencias:'—',tipo:'incidencias',
      ayuda:'El fichaje solo registra tu salida. No se envían resúmenes, observaciones ni incidencias.',
      consentimiento:'Terminar igualmente y dejar sin cerrar '+pendientes.map(c=>c.titulo+' ('+c.hora+')').join(', ')+'.',
      puede,noPuede:!puede,accion:'Fichar salida'};
  }
  function tick() {
    const field = document.querySelector('.dia-b .d-hora b');
    if (!field || !active) return;
    const mins = Math.max(0,Math.floor((Date.now()-Date.parse(active.entry))/60000));
    field.textContent = hour.format(Date.now());
    field.parentElement.nextElementSibling.textContent = 'Hoy llevas '+Math.floor(mins/60)+' h '+mins%60+' min de jornada.';
  }
  function render(root, person) {
    if (!active) return false;
    const view = api.clockPresentation().view;
    if (active.actor!==person.id || location.hash!=='#home') { reset(); return false; }
    if (active.busy) return true;
    if (!view?.entry || view.exit || view.entry!==active.entry) { reset(); return false; }
    const host = document.createElement('div');
    host.className = 'dia-b';
    host.append(template(model(person,view)));
    const check = host.querySelector('[data-day="togForzar"]');
    if (check) check.checked = active.force;
    host.insertAdjacentHTML('beforeend','<div role="status" data-feedback aria-live="polite"></div>');
    root.replaceChildren(host);
    app.mailScreen?.home(person);
    tick();
    return true;
  }
  function step(n, focus='h2') {
    active.step = n;
    app.refresh();
    const node = document.querySelector('.dia-b .d-una '+focus);
    if (node) { if (node.matches('h2')) node.tabIndex=-1; node.focus(); }
  }
  function back() {
    reset();
    app.refresh();
    document.querySelector('[data-day=open]:enabled')?.focus();
  }
  function finishClass(id) {
    const row = sessions(app.user()).find(r=>r.id===id && r.closed===false);
    if (!row) return step(1);
    back();
    if (app.openHomeClass?.('complete', id) || app.openHomeClass?.('start', id)) return;
    const form = [...document.querySelectorAll('form[data-class-close]')].find(el=>
      el.dataset.classClose===id && el.dataset.date===row.date && el.dataset.group===row.group);
    const start = [...document.querySelectorAll('button[data-action="class-start"]')].find(el=>
      el.dataset.sessionId===id && el.dataset.date===row.date && el.dataset.group===row.group);
    if (start && !start.disabled) start.click();
    else if (form) form.querySelector('input, textarea')?.focus();
    else app.toast('Esta clase no se puede cerrar desde la sesión actual.','error');
  }
  async function finish(button) {
    const state = active, actor=app.user(), view=api.clockPresentation().view;
    if (!state || state.busy || state.step!==3 || !view || view.entry!==state.entry || view.exit) return;
    const values=model(actor,view);
    if (!values.puede) return step(1);
    state.busy=true;
    const root=document.querySelector('[data-app]');
    root.inert=true;
    button.setAttribute('aria-busy','true');
    try {
      const animation = await app.animationPreference();
      if (state !== active || state.actor!==app.user()?.id || location.hash!=='#home') return;
      await api.markTeacherDay('out');
      const saved=api.clockPresentation().view;
      if (state!==active || !saved?.exit || saved.entry!==state.entry || !['saved','unchanged'].includes(saved.code)) {
        throw new Error('Fichaje sin confirmar');
      }
      if (animation && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        await new Promise(resolve=>{
          const fallback=setTimeout(resolve,12500);
          try { app.dayBook(button,()=>{clearTimeout(fallback);resolve();},actor.name.trim().split(/\s+/)[0],values.book); }
          catch { clearTimeout(fallback); resolve(); }
        });
        document.getElementById('ml-capa')?.remove();
      }
      if (state===active && app.user()?.id===state.actor) {
        await api.logout();
        if (!app.user()) location.hash='#portada';
      }
    } catch {
      if (state===active) { back(); app.toast('Comprueba tu fichaje de salida antes de volver a intentarlo.','error'); }
    } finally { root.inert=false; }
  }
  document.addEventListener('change',event=>{
    if (active && event.target.matches('[data-day="togForzar"]')) {
      active.force=event.target.checked;
      step(3,'input');
    }
  });
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-day]');
    const action=button?.dataset.day;
    if (event.target.closest('.dia-b .salir')) event.preventDefault();
    if (event.target.closest('.dia-b a[href="#home"]:not(.salir)')) {
      if (active) { event.preventDefault(); back(); }
      if (action==='horario' || action==='fichaje') {
        document.querySelector(action === 'horario' ? '#p0-agenda-title' : '.profesor-a [aria-label="Fichaje"], [data-action="teacher-day-clock"]')?.scrollIntoView();
      }
      return;
    }
    if (action==='open' && !active && location.hash==='#home' && supports(app.user())) {
      const view=api.clockPresentation().view;
      if (!view?.entry || view.exit) return;
      active={actor:app.user().id,entry:view.entry,step:1};
      timer=setInterval(tick,10000);
      return step(1);
    }
    if (!active || active.busy) return;
    if (action==='cerrarPend') finishClass(button.dataset.session);
    if (['ir1','ir2','ir3'].includes(action)) step(Number(action.at(-1)));
    if (action==='terminar') void finish(button);
  });
  async function requestOpen(person,transport) {
    const ticket = requested = {actor:person.id};
    await transport.refreshTeacherClock();
    if (ticket !== requested || app.user()?.id !== ticket.actor || location.hash !== '#home') return;
    requested=null;
    const view=transport.clockPresentation().view;
    if (!view?.entry || view.exit) return app.toast('Comprueba la entrada y la salida en Fichaje.','error');
    active={actor:ticket.actor,entry:view.entry,step:1};
    timer=setInterval(tick,10000);
    step(1);
  }
  app.endDay={ render, supports, bar, reset, requestOpen, connect(person, transport, links) {
    api=transport;
    routes=links;
  }};
})();
