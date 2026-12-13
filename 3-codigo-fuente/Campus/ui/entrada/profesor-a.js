(() => {
  'use strict';
  const app = window.Edu;
  const template = document.createElement('template');
  template.innerHTML = app.profesorATemplate;
  const roles = ['teacher', 'tutor'];
  const dateLabel = new Intl.DateTimeFormat('es-ES', { dateStyle: 'full', timeZone: 'UTC' });
  const hourLabel = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
  const madridHour = new Intl.DateTimeFormat('es-ES', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Madrid' });
  const welcomePhrases = [
    'Cada pequeño avance de hoy cuenta para todo el curso.',
    'Hoy alguien va a entender algo gracias a ti.',
    'Que la fotocopiadora te sea leve.',
    'Una pregunta bien hecha vale más que diez respuestas de memoria.'
  ];
  const unavailable = () => app.toast('Esta pantalla aún no está diseñada.');

  function sessions(actor) {
    return (app.state.academic?.sessions ?? []).filter(row => row.date === app.today && row.teacherId === actor.id)
      .sort((a, b) => String(a.time ?? '').localeCompare(String(b.time ?? '')));
  }
  const eligible = (row, mode) => row.closed === false && !row.unavailableReason &&
    (mode === 'start' ? row.startClassAvailable === true : app.rollCall?.isPending(row.rollCall) || app.rollCall?.isConfirmed(row.rollCall));
  function lookup(values, key) {
    return key.split('.').reduce((value, part) => value?.[part], values);
  }
  function expand(root, values) {
    const fill = value => value.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, key) => String(lookup(values, key) ?? ''));
    for (const node of [...root.childNodes]) {
      if (node.nodeType === 3) { node.nodeValue = fill(node.nodeValue); continue; }
      if (node.nodeType !== 1) continue;
      if (node.tagName === 'TEMPLATE') {
        const { if: condition, list, item } = node.dataset;
        const entries = list ? (values[list] ?? []).map(row => ({ ...values, [item]: row })) : lookup(values, condition || '') ? [values] : [];
        for (const entry of entries) {
          const content = node.content.cloneNode(true);
          expand(content, entry);
          node.before(content);
        }
        node.remove();
      } else {
        for (const attr of node.attributes) node.setAttribute(attr.name, fill(attr.value));
        expand(node, values);
      }
    }
  }

  let offerView;
  function offersFor(actor) {
    if (app.capabilities.demoOptions?.coverage === false || app.capabilities.coverageRecipient !== true || !app.coverageTransport) {
      offerView = undefined;
      return [];
    }
    if (offerView?.actorId !== actor.id) {
      const view = offerView = { actorId: actor.id, rows: [], busy: false, revision: 0 };
      void refreshOffers(view);
    }
    return offerView.rows;
  }
  function liveOfferView(view) {
    return view === offerView && app.user()?.id === view.actorId &&
      app.capabilities.coverageRecipient === true && window.location.hash === '#home';
  }
  async function refreshOffers(view) {
    if (!liveOfferView(view) || view.busy) return;
    const revision = ++view.revision;
    const result = await app.coverageTransport.read('recipient').catch(() => null);
    if (!liveOfferView(view) || revision !== view.revision) return;
    const rows = result?.status === 200 && Array.isArray(result.body?.offers) ? result.body.offers.filter(row =>
      row?.status === 'PENDING' && [row.id, row.sessionId, row.date, row.time, row.subject, row.group]
        .every(value => typeof value === 'string' && value.trim())) : [];
    if (JSON.stringify(view.rows) === JSON.stringify(rows)) return;
    view.rows = rows;
    app.refresh();
  }
  async function answerOffer(id, decision, button) {
    const view = offerView;
    if (!view || !liveOfferView(view) || view.busy || !view.rows.some(row => row.id === id)) return;
    const retainFocus = document.activeElement === button;
    ++view.revision;
    view.busy = true;
    app.refresh();
    const status = await app.coverageTransport.write('recipient', { offerId: id, decision }).catch(() => null);
    view.busy = false;
    if (!liveOfferView(view)) return;
    if (status === 200) view.rows = view.rows.filter(row => row.id !== id);
    app.refresh();
    if (status !== 200) app.toast('No se pudo responder a la oferta. Comprueba su estado antes de reintentar.', 'error');
    await refreshOffers(view);
    if (!retainFocus || !liveOfferView(view) || document.activeElement !== document.body) return;
    const controls = [...document.querySelectorAll('.profesor-a [data-offer-id]')];
    const target = controls.find(node => node.dataset.offerId === id && node.dataset.profesorAction === button.dataset.profesorAction)
      || controls[0] || document.querySelector('.profesor-a h1');
    if (target) {
      if (target.tagName === 'H1') target.tabIndex = -1;
      target.focus();
    }
  }

  function render(actor, { clock, routes }) {
    if (!roles.includes(actor.role)) return '';
    const rows = sessions(actor);
    const ofertasPendientes = offersFor(actor).map(row => ({
      ...row, start: row.time.split(/[–-]/)[0], detalle: [row.room, row.date, row.time].filter(Boolean).join(' · ')
    }));
    const start = rows.find(row => eligible(row, 'start'));
    const next = start ?? rows.find(row => row.closed === false);
    const pending = rows.filter(row => eligible(row, 'complete'));
    const display = name => typeof name === 'string' && name.trim() ? name : 'Profesorado';
    const day = new Date(app.today + 'T00:00:00Z');
    const now = new Date();
    const hour = Number(madridHour.format(now));
    const greeting = hour < 12 ? 'Buenos días' : hour < 20 ? 'Buenas tardes' : 'Buenas noches';
    const sampleProgress = routes.pd && app.capabilities.demoOptions?.samples === true;
    const data = {
      ofertasPendientes, hayOfertas: ofertasPendientes.length > 0,
      fecha: Number.isFinite(day.getTime()) ? dateLabel.format(day) : '',
      nombre: display(actor.name), iniciales: display(actor.name).split(/\s+/).slice(0, 2).map(n => n[0]).join('').toUpperCase(),
      saludo: actor.role === 'tutor' ? 'Hola, ' + display(actor.name) : greeting + ', ' + display(actor.name).split(/\s+/)[0],
      hora: hourLabel.format(now),
      frase: actor.role === 'teacher' ? welcomePhrases[(Number.isFinite(day.getTime()) ? day.getUTCDate() - 1 : 0) % welcomePhrases.length] : '',
      horarioVacio: actor.role === 'teacher' && rows.length === 0,
      muestraProgreso: sampleProgress,
      insigniaProgreso: sampleProgress && app.capabilities.demoOptions?.badges === true,
      nCerradas: rows.filter(row => row.closed === true).length,
      nPorDar: rows.filter(row => row.closed === false && !row.rollCall).length,
      nSinCerrar: pending.length, sinPend: pending.length === 0, hayClase: !!next, noHayClase: !next,
      claseSobre: 'Siguiente clase', claseTitulo: next?.subject,
      claseDetalle: [next?.group, next?.room, next?.time].filter(Boolean).join(' · '),
      claseNota: next?.unavailableReason || 'Consulta la jornada para retomar la sesión.',
      inicioId: start?.id, puedeEmpezar: !!start, noPuedeEmpezar: !!next && !start,
      fichajeNoDisponible: !clock?.view, fichado: !!clock?.view?.entry && !clock.view.exit,
      jornadaFinalizada: !!clock?.view?.exit, puedeTerminar: !!clock?.view?.entry && !clock.view.exit,
      horaSalida: clock?.view?.exit ? hourLabel.format(new Date(clock.view.exit)) : '',
      noFichado: !!clock?.view && !clock.view.entry, horaEntrada: clock?.view?.entry ? hourLabel.format(new Date(clock.view.entry)) : '',
      puedeMensajes: routes.messages, puedeAvisos: routes.notifications,
      puedePD: routes.pd && !routes.espacio, puedeHorario: routes.horario, puedeFichaje: routes.fichaje,
      puedeEspacio: routes.espacio, puedeIncidencias: routes.misIncidencias,
      pendientes: pending.map(row => ({ titulo: row.subject, hora: row.time, grupo: row.group, id: row.id })),
      slots: rows.map(row => ({
        id: row.id, group: row.group, date: row.date,
        cls: row.closed ? 'hecha' : row === next ? 'sig' : eligible(row, 'complete') ? 'pend' : 'pordar', hora: String(row.time || '').split(/[–-]/)[0].trim(),
        titulo: row.subject, lugar: [row.group, row.room, row.time].filter(Boolean).join(' · '),
        sustitucion: row.substitution === true,
        etqCls: row.closed ? 'b-ok' : eligible(row, 'complete') ? 'b-aviso' : 'b-info',
        etq: row.closed ? 'Cerrada' : eligible(row, 'complete') ? 'Sin cerrar' : row === next ? 'Siguiente' : 'Por dar'
      }))
    };
    const host = document.createElement('section');
    host.className = 'profesor-a';
    host.append(template.content.cloneNode(true));
    expand(host, data);
    const finish = host.querySelector('[data-day="open"]');
    if (finish) finish.disabled = !clock?.view?.entry || !!clock.view.exit;
    if (offerView?.busy) {
      for (const button of host.querySelectorAll('[data-offer-id]')) button.disabled = true;
    }
    return host.outerHTML;
  }

  document.addEventListener('click', event => {
    if (event.target.closest('.profesor-a a[data-action="logout"]')) event.preventDefault();
    const button = event.target.closest('.profesor-a [data-profesor-action]');
    if (!button || window.location.hash !== '#home' || !roles.includes(app.user()?.role)) return;
    const action = button.dataset.profesorAction;
    if (action === 'aceptar' || action === 'rechazar') {
      void answerOffer(button.dataset.offerId, action === 'aceptar' ? 'ACCEPTED' : 'REJECTED', button);
    } else if (action === 'empezar' || action === 'completar') {
      if (app.openHomeClass) app.openHomeClass(action === 'empezar' ? 'start' : 'complete', button.dataset.sessionId);
      else unavailable();
    } else if (action === 'fichar') {
      if (app.markHomeClock) app.markHomeClock('in');
      else unavailable();
    }
  });
  window.addEventListener('hashchange', () => {
    if (window.location.hash !== '#home') offerView = undefined;
  });
  // Solo la simulación se limita a una aparición por rol y sesión de pestaña.
  // Las ofertas reales de Jefatura siguen hasta que se responden o caducan.
  let pendingDemo, activeDemo;
  function demoNotice(host,actor) {
    const options = app.capabilities.demoOptions;
    const id = actor.id;
    const key = 'educat.demo.coverage.'+actor.role;
    if (!options?.active || !options.coverage || actor.id!=='u-teacher' || app.capabilities.coverageRecipient) {
      activeDemo=null;
      return;
    }
    const show = () => {
      const current = document.querySelector('.profesor-a');
      if (!current || location.hash !== '#home' || app.user()?.id!==id ||
          !app.capabilities.demoOptions?.coverage || current.querySelector('.urg-lista')) return;
      if (activeDemo!==id) {
        try {
          if (sessionStorage.getItem(key)) return;
          sessionStorage.setItem(key,'1');
        } catch { return; }
      }
      activeDemo=id;
      const card=template.content.querySelector('template[data-if="hayOfertas"]').content.cloneNode(true);
      expand(card,{ofertasPendientes:[{subject:'Inglés', group:'3.º A', start:'11:45',
        detalle:'Ejemplo de guardia · Aula 3A · 11:45–12:30'}]});
      const box=card.querySelector('.urg');
      box.dataset.demoNotice='true';
      box.querySelector('.eye:last-child').textContent='Simulación. Tu respuesta no modifica el horario.';
      if (app.capabilities.demoOptions.badges) {
        const badge=document.createElement('span');
        badge.className='demo-tag';
        badge.textContent='Demo';
        box.querySelector('.eye').prepend(badge);
      }
      for (const button of box.querySelectorAll('button')) {
        const accepted=button.dataset.profesorAction==='aceptar';
        button.removeAttribute('data-offer-id');
        button.removeAttribute('data-profesor-action');
        button.addEventListener('click',()=>{
          activeDemo=null;
          box.closest('.urg-lista').remove();
          current.querySelector('h1')?.focus();
          app.toast(accepted?'Aceptación simulada. Tu horario no cambia.':'Rechazo simulado. Tu horario no cambia.');
        });
      }
      current.querySelector('header').after(card);
    };
    clearTimeout(pendingDemo);
    if (activeDemo===id) show();
    else pendingDemo=setTimeout(show,2600);
  }
  function resetNotice() { clearTimeout(pendingDemo); activeDemo=null; }
  window.addEventListener('hashchange',resetNotice);
  app.profesorA = { expand, render, demoNotice, resetNotice, refreshOffers: () => offerView && refreshOffers(offerView) };
})();
