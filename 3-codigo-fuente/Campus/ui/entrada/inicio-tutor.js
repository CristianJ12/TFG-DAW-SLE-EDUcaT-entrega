(() => {
  'use strict';
  const app = window.Edu;
  const template = document.createElement('template');
  template.innerHTML = app.inicioTutorTemplate;

  function groupSummary(actor, rows, routes) {
    const group = actor.group;
    const students = group ? app.students?.filter(s => s.group === group).length : 0;
    const groupRows = group ? rows.filter(row => row.group === group) : [];
    const marks = groupRows.flatMap(row => row.rollCall?.readyToContinue === true
      ? row.rollCall.roster || [] : (row.attendance || []).filter(entry => entry.recorded === true));
    const absences = new Set(marks.filter(mark => ['F', 'J', 'Ausente', 'Justificada'].includes(mark.status))
      .map(mark => mark.studentId).filter(Boolean));
    const closed = group && app.state.academic?.dayClosed === true;
    const citas = app.canNavigate('family');
    return {
      grupo: (group ? ' · ' + group : '') + (students ? ' · ' + students + (students === 1 ? ' alumno' : ' alumnos') : ''),
      citas, sinCitas: !citas, mensajes: routes.messages, verAsistencia: app.canNavigate('attendance-p0'),
      alerta: absences.size ? 'alerta' : '', faltas: marks.length ? absences.size : '—',
      asistencia: marks.length ? 'Alumnado ausente en tus clases registradas del grupo.' : 'Sin asistencia confirmada hoy.',
      grupoCls: closed ? 'ok' : '', grupoN: closed ? 'Cerrado' : '—',
      grupoTxt: closed ? 'Día del grupo cerrado.' : 'Sin cierre de grupo disponible.',
      accion: closed ? 'Reabrir' : 'Cerrar el día del grupo'
    };
  }

  function updateMail(id, contacts) {
    const actor = app.user();
    const card = document.querySelector('.inicio-tutor [data-family-unread]')?.closest('.rk');
    if (!card || actor?.role !== 'tutor' || actor.id !== id || card.closest('.inicio-tutor').dataset.actor !== id) return;
    const families = (contacts || []).filter(c => c.role === 'family' && Number.isSafeInteger(c.unread) && c.unread >= 0);
    const count = families.reduce((sum, c) => sum + c.unread, 0);
    card.querySelector('[data-family-unread]').textContent = families.length ? String(count) : '—';
    card.querySelector('[data-family-info]').textContent = !families.length ? 'Sin datos de conversaciones con familias.'
      : count === 1 ? 'Un mensaje sin leer.' : count ? 'Mensajes sin leer de familias vinculadas.' : 'No hay mensajes sin leer.';
  }

  function render(actor, { clock, routes }) {
    if (actor?.role !== 'tutor' || app.user()?.role !== 'tutor' || actor.id !== app.user()?.id) return '';
    const base = document.createElement('template');
    base.innerHTML = app.profesorA.render(actor, { clock, routes });
    const host = base.content.querySelector('.profesor-a');
    if (!host) return '';
    host.classList.add('inicio-tutor');
    host.dataset.actor = actor.id;
    host.querySelector('.yo .eye').textContent = actor.group ? 'Tutoría · ' + actor.group : 'Tutoría';
    const nav = host.querySelector('.nav');
    const incidents = nav.querySelector('[href="#mis-incidencias"]');
    if (incidents) incidents.textContent = 'Incidencias';
    const link = document.createElement('a');
    link.href = '#home';
    link.dataset.tutorJump = '';
    link.textContent = 'Mi tutoría';
    nav.insertBefore(link, nav.querySelector('[href="#espacio"],[href="#pd-v1"],[href="#mis-incidencias"]'));
    const rows = (app.state.academic?.sessions || []).filter(s => s.teacherId === actor.id && s.date === app.today);
    const fragment = template.content.cloneNode(true);
    app.profesorA.expand(fragment, groupSummary(actor, rows, routes));
    host.querySelector('.day-heading').after(fragment);
    if (!rows.length) host.querySelector('[aria-labelledby="jor-t"]').insertAdjacentHTML('beforeend', '<p>Sin clases asignadas hoy.</p>');
    if (!clock?.view) {
      host.querySelector('[aria-label="Fichaje"]').innerHTML = '<h2>Fichaje</h2><p>Sin fichaje disponible para esta cuenta.</p>';
      if (host.querySelector('.sigc [data-day="open"]')) host.querySelector('.sigc p')?.remove();
    }
    const last = host.querySelector('.sigc h2');
    if (last) last.id = 'sig-t';
    if (routes.pd && !host.querySelector('#pro-t')) {
      host.querySelector('.dos').insertAdjacentHTML('beforeend', '<section class="card" aria-labelledby="pro-t"><h2 id="pro-t">Progreso de la programación</h2><a class="enl" href="#pd-v1">Ver programación</a></section>');
    }
    queueMicrotask(carrusel);
    return host.outerHTML;
  }

  function goToTutorSummary(event) {
    const link = event.target.closest('.inicio-tutor [data-tutor-jump]');
    if (!link) return;
    event.preventDefault();
    link.closest('.inicio-tutor').querySelector('#rol-t')?.focus();
  }
  document.addEventListener('click', goToTutorSummary);
  document.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      goToTutorSummary(event);
    }
  });
  function carrusel(){
    const t=document.querySelector('.inicio-tutor .rk-grid'); if(!t||t.dataset.carOn) return; t.dataset.carOn='1';
    const quieto=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const paso=()=>{ const it=t.querySelector('.rk'); return it?it.getBoundingClientRect().width+16:t.clientWidth/3; };
    const mover=(d)=>{ const max=t.scrollWidth-t.clientWidth; let x=t.scrollLeft+d*paso(); if(x>max+4) x=0; else if(x<-4) x=max; t.scrollTo({left:x,behavior:quieto?'auto':'smooth'}); };
    let toque=0, dentro=false, ar=null;
    t.closest('.rol').querySelectorAll('[data-car]').forEach((b)=>b.addEventListener('click',()=>{ toque=Date.now(); mover(+b.dataset.car); }));
    t.addEventListener('pointerenter',()=>{dentro=true;}); t.addEventListener('pointerleave',()=>{dentro=false;});
    ['wheel','touchstart','focusin','keydown'].forEach((e)=>t.addEventListener(e,()=>{toque=Date.now();},{passive:true}));
    t.addEventListener('pointerdown',(e)=>{ toque=Date.now(); if(e.pointerType!=='mouse'||e.target.closest('button,a')) return; ar={x:e.clientX,s:t.scrollLeft}; t.setPointerCapture(e.pointerId); t.classList.add('arr'); });
    t.addEventListener('pointermove',(e)=>{ if(ar) t.scrollLeft=ar.s-(e.clientX-ar.x); });
    const suelta=()=>{ if(!ar) return; ar=null; t.classList.remove('arr'); const p=paso(); t.scrollTo({left:Math.round(t.scrollLeft/p)*p,behavior:quieto?'auto':'smooth'}); toque=Date.now(); };
    t.addEventListener('pointerup',suelta); t.addEventListener('pointercancel',suelta);
    if (quieto) return;
    const timer = setInterval(() => {
      if (!t.isConnected) { clearInterval(timer); return; }
      if (!dentro && !ar && !t.closest('.rol').contains(document.activeElement) && Date.now() - toque > 6000) mover(1);
    }, 4000);
  }
  app.inicioTutor = {render, updateMail};
})();
