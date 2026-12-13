(function () {
  'use strict';
  const app = window.Edu;
  const esc = app.esc;
  const recipient = 'u-tutor';
  const slots = ['09:00', '10:00'].map((time, index) => ({
    id: `demo-slot-${index + 1}`, date: '2026-12-09', time
  }));
  const labels = { PENDING: 'Pendiente', ACCEPTED: 'Aceptada', REJECTED: 'Rechazada', EXPIRED: 'Caducada' };
  const offers = [];
  const assignments = new Set();
  const scheduleLabels = { OPEN: 'Abierta', CLOSED: 'Cerrada', UNAVAILABLE: 'No disponible' };
  const feedback = {};
  const notice = message => message ? `<p id="coverage-demo-feedback" role="${message.ok ? 'status' : 'alert'}">${esc(message.text)}</p>` : '';

  function demoRole() {
    if (app.isConnected || window.location.hash !== '#academic') return null;
    const actor = app.user();
    // The local head profile has no group field; its grant covers only the two demo slots.
    if (actor?.id === 'u-head' && actor.role === 'head') return 'head';
    if (actor?.id === recipient && actor.role === 'tutor' && actor.group === '3A') return 'recipient';
    return null;
  }

  // In-memory stand-in for the command and read transport. Never calls fetch or writes SPA state.
  function request(method, path, body) {
    const role = demoRole();
    if (method === 'POST' && path === '/api/commands/academic-coverage-offer' && role === 'head') {
      const slot = slots.find(row => row.id === body.sessionId);
      if (!slot || body.teacherId !== recipient || offers.some(row => row.sessionId === slot.id)) return false;
      offers.push({ id: `demo-offer-${offers.length + 1}`, sessionId: slot.id, date: slot.date, time: slot.time, status: 'PENDING' });
      return true;
    }
    if (method === 'GET' && path === '/api/academic/coverage-offers' && role === 'recipient') {
      return { offers: offers.map(row => ({ ...row })) };
    }
    if (method === 'GET' && path === '/api/academic/coverage-offers/issued' && role === 'head') {
      return { offers: offers.map(row => ({ ...row, schedule: sessionSchedule(slots.find(slot => slot.id === row.sessionId)) })) };
    }
    if (method === 'POST' && path === '/api/commands/academic-coverage-respond' && role === 'recipient') {
      const offer = offers.find(row => row.id === body.offerId);
      if (offer?.status !== 'PENDING' || !['ACCEPTED', 'REJECTED'].includes(body.decision)) return false;
      offer.status = body.decision;
      if (body.decision === 'ACCEPTED') assignments.add(offer.sessionId);
      return true;
    }
    return false;
  }

  function sessionSchedule(slot) {
    return { status: 'OPEN', date: slot.date, time: slot.time, assignedToRecipient: assignments.has(slot.id) };
  }

  function issuedOffers() {
    const { offers: issued } = request('GET', '/api/academic/coverage-offers/issued');
    return `<h3>Ofertas emitidas</h3>${issued.map(({ date, time, status, schedule }) => `<article class="notice">
      <h4>Sesión ofrecida · ${esc(date)} · ${esc(time)}</h4><p>Estado: ${esc(labels[status])}</p>
      <p>Sesión actual: ${esc(scheduleLabels[schedule.status])}${schedule.date && schedule.time ? ` · ${esc(schedule.date)} · ${esc(schedule.time)}` : ''} · ${schedule.assignedToRecipient ? 'Asignada al docente demo' : 'Sin asignar al destinatario'}</p>
    </article>`).join('') || '<p>No has emitido ofertas simuladas.</p>'}`;
  }

  function render() {
    const role = demoRole();
    if (!role) return '';
    const details = role === 'head'
      ? `<p>Jefatura puede ofrecer una sesión ficticia únicamente al docente de la demo. El seguimiento refleja solo esta simulación local.</p>
         <form class="form-grid" data-action="coverage-demo-offer">
           <label class="field">Sesión sintética<select name="sessionId" required>${slots.map(slot => `<option value="${esc(slot.id)}">${esc(slot.date)} · ${esc(slot.time)}</option>`).join('')}</select></label>
           <input type="hidden" name="teacherId" value="${recipient}">
           <button class="button" type="submit">Ofrecer al docente demo</button>
         </form>${issuedOffers()}`
      : `<p>Solo el perfil docente destinatario puede leer y responder estas ofertas.</p>
         ${request('GET', '/api/academic/coverage-offers').offers.map(offer => `<article class="notice">
           <h3>Sesión sintética · ${esc(offer.date)} · ${esc(offer.time)}</h3><p>Estado: ${esc(labels[offer.status])}</p>
           ${offer.status === 'PENDING' ? `<div class="form-grid">${[['ACCEPTED', 'Aceptar'], ['REJECTED', 'Rechazar']].map(([decision, label]) =>
             `<button class="button secondary" type="button" data-action="coverage-demo-respond" data-offer-id="${esc(offer.id)}" data-decision="${decision}" aria-label="${label} la cobertura de las ${esc(offer.time)}">${label}</button>`).join('')}</div>` : ''}</article>`).join('') || '<p>No hay ofertas simuladas.</p>'}
         <h3>Horario simulado</h3><ul>${slots.map(sessionSchedule).map(row => `<li>${esc(row.time)} · ${row.assignedToRecipient ? 'Asignada al docente demo' : 'Sin cambio de asignación'}</li>`).join('')}</ul>`;
    return `<section class="card" aria-labelledby="coverage-demo-heading">
      <h2 id="coverage-demo-heading" tabindex="-1"${feedback[role] ? ' aria-describedby="coverage-demo-feedback"' : ''}>Cobertura docente · demo</h2>
      <p class="demo-note"><strong>Autorización de demo local.</strong> Solo perfiles ficticios de 3A. Sin servidor ni persistencia de ofertas.</p>${notice(feedback[role])}${details}</section>`;
  }

  function report(role, ok, text) {
    if (demoRole() !== role) return app.toast(text, 'error');
    feedback[role] = { ok, text };
    // Rendering re-reads the recipient projection and simulated timetable after the command.
    app.refresh();
    window.document.getElementById('coverage-demo-heading')?.focus();
  }

  let live = null;

  function liveRole() {
    const actor = app.user();
    if (!app.isConnected || !app.coverageTransport) return null;
    if (actor?.role === 'head' && app.capabilities?.coverageIssuer === true) return 'head';
    if (app.capabilities?.coverageRecipient === true && (actor?.role === 'tutor' ||
        (actor?.role === 'teacher' && !app.profesorA))) return 'recipient';
    return null;
  }

  const statuses = { AVAILABLE: 'Disponible', CONSULT: 'Requiere elección', PENDING: 'Pendiente',
    UNCOVERED: 'Sin cubrir', ASSIGNED: 'Asignada' };
  const proposalReady = row => ['AVAILABLE', 'CONSULT'].includes(row.status);
  const nonempty = value => typeof value === 'string' && value.trim();
  function currentLive(view) { return live === view && app.user()?.id === view.actor && liveRole() === view.role; }
  function validProjection(rows) {
    return Array.isArray(rows) && rows.every(row => row &&
      ['id', 'sessionId', 'date', 'time'].every(key => nonempty(row[key])) && Object.hasOwn(labels, row.status));
  }
  function validSessions(rows) {
    return Array.isArray(rows) && rows.every(row => row &&
      ['id', 'subject', 'group', 'date', 'time'].every(key => nonempty(row[key])) &&
      Object.hasOwn(statuses, row.status) && Array.isArray(row.candidates) && row.candidates.every(candidate =>
        candidate && ['proposalId', 'name', 'priority'].every(key => nonempty(candidate[key])) &&
        [candidate.dayMinutes, candidate.weekMinutes].every(value => Number.isSafeInteger(value) && value >= 0)));
  }

  function planningConfig(value) {
    if (typeof value?.demo !== 'boolean' || !Array.isArray(value.days) || !value.days.length) return null;
    return value.days.every(day => /^\d{4}-\d{2}-\d{2}$/.test(day?.date) &&
      Array.isArray(day.teachers) && day.teachers.every(teacher => nonempty(teacher?.id) && nonempty(teacher?.name))) ? value : null;
  }

  const newAbsence = () => ({ teacherId: '', period: 'full', from: '', to: '' });

  function readPlanning(view, config) {
    if (!config) { view.plan = null; return; }
    if (view.plan && JSON.stringify(view.plan.config) === JSON.stringify(config)) return;
    if (view.plan) {
      const plan = view.plan;
      plan.config = config;
      const day = config.days.find(row => row.date === plan.date) || config.days[0];
      plan.date = day.date;
      for (const absence of plan.absences) {
        if (!day.teachers.some(teacher => teacher.id === absence.teacherId)) absence.teacherId = '';
      }
      plan.preview = null;
      plan.answers.clear();
    } else {
      view.plan = { config, date: config.days[0].date, absences: [newAbsence()], answers: new Map(), preview: null };
    }
  }

  function option(value, text, selected) {
    return `<option value="${esc(value)}"${selected === value ? ' selected' : ''}>${esc(text)}</option>`;
  }

  function renderPlanning(plan, controls) {
    const day = plan.config.days.find(row => row.date === plan.date);
    const preview = plan.preview;
    const validConfirmation = preview?.canApply === true && !plan.config.demo && !plan.changed;
    return `<section class="stack" aria-labelledby="coverage-planning-title">
      <h3 id="coverage-planning-title" tabindex="-1">Planificar sustituciones</h3>
      ${plan.config.demo ? '<p>Simulación con horario ficticio. No guarda la planificación ni envía ofertas.</p>' : ''}
      <form class="stack" data-action="coverage-plan-preview">
        <fieldset style="min-width:0" ${controls ? '' : 'disabled'}>
          <legend>Ausencias</legend>
          <label class="field">Día<select name="date" data-plan>${plan.config.days.map(row => option(row.date, row.date, plan.date)).join('')}</select></label>
          ${plan.absences.map((row, i) => `<div class="stack">
            <label class="field">Docente ${i + 1}<select name="teacherId" data-plan data-row="${i}" required>${option('', 'Elige un docente', row.teacherId)}${day.teachers.map(teacher => option(teacher.id, teacher.name, row.teacherId)).join('')}</select></label>
            <label class="field">Duración ${i + 1}<select name="period" data-plan data-row="${i}">${option('full', 'Día completo', row.period)}${option('partial', 'Parcial', row.period)}</select></label>
            ${row.period === 'partial' ? `<label class="field">Desde ${i + 1}<input type="time" name="from" data-plan data-row="${i}" value="${esc(row.from)}" required></label>
            <label class="field">Hasta ${i + 1}<input type="time" name="to" data-plan data-row="${i}" value="${esc(row.to)}" required></label>` : ''}
            <button type="button" class="button secondary" data-action="coverage-plan-remove" data-row="${i}" ${plan.absences.length < 2 ? 'disabled' : ''}>Quitar ausencia ${i + 1}</button>
          </div>`).join('')}
          <button type="button" class="button secondary" data-action="coverage-plan-add">Añadir ausencia</button>
        </fieldset>
        ${plan.questions?.length ? `<fieldset style="min-width:0" ${controls ? '' : 'disabled'}><legend>Preguntas de confirmación</legend>
          ${plan.questions.map(question => `<label class="field">${esc(question.text)}<select name="answer" data-plan data-question="${esc(question.id)}">
          ${option('', 'Sin confirmar', plan.answers.get(question.id) ?? '')}${option('true', 'Sí', plan.answers.get(question.id))}${option('false', 'No', plan.answers.get(question.id))}</select></label>`).join('')}</fieldset>` : ''}
        <button class="button" type="submit" ${controls ? '' : 'disabled'}>Calcular propuesta</button>
        ${validConfirmation ? `<button class="button secondary" type="button" data-action="coverage-plan-apply" ${controls ? '' : 'disabled'}>Confirmar planificación</button>` : ''}
      </form>
      ${plan.message ? `<p role="status">${esc(plan.message)}</p>` : ''}
      ${preview?.rows.length ? `<ul class="stack" data-plan-results>${preview.rows.map(row => `<li style="overflow-wrap:anywhere">${[row.time, row.subject, row.group, row.teacher, row.reason, row.status].filter(Boolean).map(esc).join(' · ')}</li>`).join('')}</ul>` : ''}
    </section>`;
  }

  function editPlan(change, repaint) {
    const view = live, plan = view?.plan;
    if (!plan || !currentLive(view) || view.busy) return;
    change(plan);
    plan.changed = true;
    plan.preview = null;
    plan.message = '';
    if (repaint) preserveFocus(app.refresh);
    else {
      window.document.querySelector?.('[data-action="coverage-plan-apply"]')?.remove();
      window.document.querySelector?.('[data-plan-results]')?.remove();
    }
  }

  function planInput({ target }) {
    if (!target.matches?.('[data-plan]')) return;
    const { name, value, dataset } = target;
    editPlan(plan => {
      if (name === 'answer') {
        plan.answers.set(dataset.question, value);
        return;
      }
      plan.questions = [];
      plan.answers.clear();
      if (name === 'date') {
        if (plan.date !== value) {
          plan.date = value;
          plan.absences = [newAbsence()];
        }
      } else {
        const row = plan.absences[Number(dataset.row)];
        if (row && ['teacherId', 'period', 'from', 'to'].includes(name)) row[name] = value;
      }
    }, name === 'period' || name === 'date');
  }

  async function submitPlan(action) {
    const view = live, plan = view?.plan;
    if (!plan || !currentLive(view) || view.busy || view.reading) return;
    const day = plan.config.days.find(row => row.date === plan.date);
    const absences = plan.absences.map(({ teacherId, period, from, to }) => ({
      teacherId, from: period === 'full' ? '' : from, to: period === 'full' ? '' : to
    }));
    const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
    if (!day || !absences.every(row => day.teachers.some(teacher => teacher.id === row.teacherId) &&
      ((!row.from && !row.to) || (time.test(row.from) && time.test(row.to) && row.from < row.to))) ||
      plan.absences.some(row => row.period === 'partial' && (!row.from || !row.to))) {
      plan.message = 'Revisa los docentes y las horas de las ausencias.';
      preserveFocus(app.refresh);
      return;
    }
    const preview = plan.preview;
    if (action === 'apply' && (plan.config.demo || !preview?.canApply || plan.changed)) return;
    const answers = [...plan.answers].filter(([, value]) => value === 'true' || value === 'false')
      .map(([id, value]) => ({ id, value: value === 'true' }));
    const payload = { date: plan.date, absences, answers };
    if (action === 'apply') payload.version = preview.version;
    view.busy = true;
    plan.message = '';
    app.refresh();
    const result = await app.coverageTransport.plan(action, payload).catch(() => null);
    if (!currentLive(view) || view.plan !== plan) return;
    if (result?.status === 409 || (result?.status === 200 && action === 'apply')) {
      plan.preview = null;
      plan.answers.clear();
      plan.questions = [];
      await readLive(view);
      if (!currentLive(view)) return;
      plan.message = result.status === 409
        ? 'La planificación cambió. Revisa las ausencias y vuelve a calcular.'
        : 'Planificación confirmada. Revisa las sesiones para enviar cada oferta.';
    } else if (result?.status === 200 && validPreview(result.body)) {
      plan.preview = result.body;
      plan.questions = result.body.questions;
      plan.changed = false;
    } else {
      plan.preview = null;
      plan.message = 'No se pudo completar la planificación.';
      if ([401, 403].includes(result?.status)) view.plan = null;
    }
    view.busy = false;
    app.refresh();
    window.document.getElementById('coverage-planning-title')?.focus();
    if (view.refreshPending) void refreshLive();
  }

  function validPreview(body) {
    return nonempty(body?.version) && typeof body.canApply === 'boolean' &&
      Array.isArray(body.rows) && body.rows.every(row => row &&
        ['time', 'subject', 'group', 'teacher', 'reason', 'status'].every(key => typeof row[key] === 'string')) &&
      Array.isArray(body.questions) && body.questions.every(question => nonempty(question?.id) && nonempty(question.text));
  }

  window.document?.addEventListener?.('change', event => {
    if (event.target.matches?.('select[data-coverage-proposal]')) showSelectedCandidate(event.target);
    if (event.target.name !== 'from' && event.target.name !== 'to') planInput(event);
  });
  window.document?.addEventListener?.('input', event => {
    if (event.target.name === 'from' || event.target.name === 'to') planInput(event);
  });

  async function readLive(view) {
    const result = await app.coverageTransport.read(view.role).catch(() => null);
    if (!currentLive(view)) return false;
    if (result?.status === 401 || result?.status === 403) view.authorized = false;
    const rows = result?.body?.offers;
    const sessions = result?.body?.sessions;
    view.ready = result?.status === 200 && validProjection(rows) && (view.role !== 'head' || validSessions(sessions));
    view.sessions = view.ready && view.role === 'head' ? sessions : [];
    view.rows = view.ready ? rows : [];
    if (view.role === 'head') readPlanning(view, view.ready ? planningConfig(result.body.planning) : null);
    if (view.ready) view.authorized = true;
    return view.ready;
  }

  function preserveFocus(render) {
    const doc = window.document;
    const before = doc.getElementById('coverage-live-title')?.parentElement;
    const focused = doc.activeElement;
    const control = before && focused && before.contains(focused)
      ? [...before.querySelectorAll('select, button, input')].find(item => item === focused) : null;
    const key = item => [item.tagName, item.name, item.dataset.action, item.dataset.session, item.dataset.offerId, item.dataset.decision, item.dataset.row, item.dataset.question].join('|');
    const selections = new Map([...(before?.querySelectorAll('select[name="proposalId"]') || [])]
      .map(select => [select.dataset.session, select.value]));
    render();
    const title = doc.getElementById('coverage-live-title');
    const after = title?.parentElement;
    for (const select of after?.querySelectorAll('select[name="proposalId"]') || []) {
      const selected = selections.get(select.dataset.session);
      if ([...select.options].some(option => option.value === selected)) select.value = selected;
      showSelectedCandidate(select);
    }
    if (control && after) {
      const replacement = [...after.querySelectorAll('select, button, input')].find(item => key(item) === key(control));
      (replacement || title).focus({ preventScroll: true });
    }
  }

  async function refreshLive() {
    const view = live;
    if (!view || !currentLive(view)) return;
    if (view.busy || view.reading) { view.refreshPending = true; return; }
    view.reading = true;
    view.refreshPending = false;
    const before = JSON.stringify([view.authorized, view.ready, view.rows, view.sessions, view.plan?.config]);
    try {
      await readLive(view);
      if (currentLive(view) && before !== JSON.stringify([view.authorized, view.ready, view.rows, view.sessions, view.plan?.config])) preserveFocus(app.refresh);
    } finally {
      view.reading = false;
      if (currentLive(view) && view.refreshPending) void refreshLive();
    }
  }

  function renderConnected(page) {
    const role = page === 'home' ? liveRole() : null;
    if (!role) { live = null; return ''; }
    if (!live || live.role !== role || live.actor !== app.user()?.id) {
      const view = live = { role, actor: app.user().id, authorized: false, ready: false, rows: [], sessions: [], busy: false };
      queueMicrotask(() => { if (currentLive(view)) void refreshLive(); });
    }
    const view = live;
    if (!view.authorized) return '';
    const sessionRows = Array.isArray(app.state.academic?.sessions) ? app.state.academic.sessions : [];
    const controls = !view.busy && view.ready;
    return `<section class="card coverage-live" aria-labelledby="coverage-live-title" aria-busy="${view.busy}">
      <style>
        .coverage-live { min-width: 0; overflow-wrap: anywhere; }
        .coverage-live .form-grid, .coverage-live .field { grid-template-columns: minmax(0, 1fr); min-width: 0; }
        .coverage-live select { min-width: 0; max-width: 100%; }
      </style>
      <h2 id="coverage-live-title" tabindex="-1"${view.message ? ' aria-describedby="coverage-live-feedback"' : ''}>Cobertura docente</h2>
      <p class="demo-note">Ofertas autorizadas por el servidor.</p>
      ${view.message ? `<p id="coverage-live-feedback" role="${view.message.ok ? 'status' : 'alert'}">${esc(view.message.text)}</p>` : ''}
      ${role === 'head' && view.ready && view.plan ? renderPlanning(view.plan, controls) : ''}
      ${role === 'head' && view.ready ? renderProposals(view.sessions, controls) : ''}
      ${view.ready ? `<h3>${role === 'head' ? 'Ofertas emitidas' : 'Ofertas recibidas'}</h3>${view.rows.map(row => `<article class="notice">
        <h4>Sesión ofrecida · ${esc(row.date)} · ${esc(row.time)}</h4><p>Estado: ${esc(labels[row.status])}</p>
        ${role === 'head' ? row.schedule && Object.hasOwn(scheduleLabels, row.schedule.status) ? scheduleText(row.schedule) : '' : controls && row.status === 'PENDING' ? `<div class="form-grid">${[['ACCEPTED', 'Aceptar'], ['REJECTED', 'Rechazar']].map(([decision, label]) =>
          `<button class="button secondary" type="button" data-action="coverage-live-respond" data-offer-id="${esc(row.id)}" data-decision="${decision}" aria-label="${label} la cobertura de ${esc(row.date)} a las ${esc(row.time)}">${label}</button>`).join('')}</div>` : ''}
      </article>${role === 'head' && controls && row.schedule ? acceptanceNotice(row) : ''}`).join('') || '<p>No hay ofertas.</p>'}
      ${role === 'recipient' ? `<h3>Horario actual</h3>${recipientSchedule(view.rows, sessionRows)}` : ''}` : ''}
      ${controls ? '<button class="button secondary" type="button" data-action="coverage-live-refresh">Actualizar ofertas</button>' : ''}
    </section>`;
  }

  function acceptanceNotice({ id, status, date, time, schedule, acceptance }) {
    if (status !== 'ACCEPTED' || !id.trim() ||
        !schedule.assignedToRecipient || schedule.status === 'UNAVAILABLE' ||
        !date || !time || schedule.date !== date || schedule.time !== time) return '';
    const { teacherName, subject } = acceptance || {};
    if (![teacherName, subject].every(value => typeof value === 'string' && value.trim())) return '';
    return `<article class="notice"><h4>Cobertura aceptada</h4><p>${esc(teacherName)} · ${esc(subject)} · ${esc(date)} · ${esc(time)}</p></article>`;
  }

  function candidateDetail(candidate, index) {
    return `${index === 0 ? 'Recomendado · ' : ''}${candidate.name} · ${candidate.priority} · ${candidate.dayMinutes} min ese día · ${candidate.weekMinutes} min esa semana`;
  }

  function showSelectedCandidate(select) {
    const detail = select.closest('form')?.querySelector('[data-coverage-candidate]');
    if (detail) detail.textContent = select.selectedOptions[0]?.dataset.detail || '';
  }

  function renderProposals(sessions, controls) {
    return `<h3>Sesiones para cubrir</h3>${sessions.map(row => {
      const heading = [row.subject, row.group, row.date, row.time, row.room].filter(Boolean).map(esc).join(' · ');
      const candidates = row.candidates;
      return `<article class="notice"><h4>${heading}</h4><p>Estado: ${statuses[row.status]}</p>${nonempty(row.reason) ? `<p>${esc(row.reason)}</p>` : ''}
      ${proposalReady(row) && candidates.length ? `<form data-action="coverage-live-offer" class="form-grid">
        <input type="hidden" name="sessionId" value="${esc(row.id)}">
        <label class="field">Candidato para ${heading}<select name="proposalId" data-coverage-proposal data-session="${esc(row.id)}" required ${controls ? '' : 'disabled'}>
          ${row.status === 'CONSULT' ? '<option value="">Elige una persona</option>' : ''}
          ${candidates.map((candidate, index) => `<option value="${esc(candidate.proposalId)}" data-detail="${esc(candidateDetail(candidate, index))}">${esc(candidate.name)}${index === 0 ? ' (recomendado)' : ''}</option>`).join('')}
        </select></label>
        <p data-coverage-candidate aria-live="polite">${row.status === 'CONSULT' ? '' : esc(candidateDetail(candidates[0], 0))}</p>
        <button class="button" type="submit" data-session="${esc(row.id)}" ${controls ? '' : 'disabled'}>Enviar propuesta</button>
      </form>` : proposalReady(row) ? '<p>Sin candidatos disponibles.</p>' : ''}
      </article>`;
    }).join('') || '<p>No hay sesiones para cubrir.</p>'}`;
  }

  function scheduleText(schedule) {
    return `<p>Sesión actual: ${esc(scheduleLabels[schedule.status])}${schedule.status === 'UNAVAILABLE' ? '' : ` · ${esc(schedule.date)} · ${esc(schedule.time)}`} · ${schedule.assignedToRecipient ? 'Asignada al destinatario' : 'Sin asignar al destinatario'}</p>`;
  }

  function recipientSchedule(rows, sessions) {
    const ids = new Set(rows.map(row => row.sessionId));
    return `<ul>${sessions.filter(row => row && ids.has(row.id) && row.teacherId === app.user()?.id)
      .map(row => `<li>${esc(row.date)} · ${esc(row.time)} · ${row.closed ? 'Cerrada' : 'Abierta'}</li>`).join('') || '<li>No hay sesiones de estas ofertas en tu horario actual.</li>'}</ul>`;
  }

  async function updateLive(role, payload) {
    const view = live;
    if (!view || !currentLive(view) || view.role !== role || !view.ready || view.busy || view.reading) return;
    const previousIds = new Set(view.rows.map(row => row.id));
    view.busy = true;
    view.message = null;
    app.refresh();
    const status = payload ? await app.coverageTransport.write(role, payload).catch(() => null) : 200;
    if (!currentLive(view)) return;
    if (status === 401 || status === 403) {
      view.ready = view.authorized = false;
      view.rows = [];
      view.sessions = [];
    } else if (status === 409) {
      await readLive(view);
      view.message = { ok: false, text: 'La propuesta cambió. Revisa las opciones actualizadas antes de volver a enviarla.' };
    } else if (status !== 200) {
      view.message = { ok: false, text: 'No se pudo confirmar la operación. Actualiza las ofertas antes de intentarlo de nuevo.' };
    } else {
      const ready = await readLive(view);
      if (!currentLive(view)) return;
      const confirmed = ready && (!payload || view.rows.some(row => role === 'head'
        ? row.sessionId === payload.sessionId && !previousIds.has(row.id)
        : row.id === payload.offerId && row.status === payload.decision));
      view.message = confirmed ? { ok: true, text: !payload ? 'Ofertas actualizadas.' : role === 'head' ? 'Oferta confirmada.' : 'Respuesta confirmada.' }
        : { ok: false, text: 'No se pudo verificar el resultado. Vuelve a Inicio para consultar las ofertas.' };
    }
    view.busy = false;
    app.refresh();
    window.document.getElementById('coverage-live-title')?.focus();
    if (view.refreshPending) void refreshLive();
  }

  app.coverageDemo = { render, renderConnected, refreshConnected: refreshLive, preserveFocus, resetConnected() { live = null; }, actions: {
    'coverage-plan-add': () => editPlan(plan => { plan.absences.push(newAbsence()); plan.questions = []; plan.answers.clear(); }, true),
    'coverage-plan-remove': button => editPlan(plan => {
      const index = Number(button.dataset.row);
      if (plan.absences.length > 1 && Number.isInteger(index) && index >= 0 && index < plan.absences.length) {
        plan.absences.splice(index, 1);
        plan.questions = [];
        plan.answers.clear();
      }
    }, true),
    'coverage-plan-preview': () => submitPlan('preview'),
    'coverage-plan-apply': () => submitPlan('apply'),
    'coverage-live-offer': form => {
      const data = new FormData(form);
      const sessionId = data.get('sessionId'), proposalId = data.get('proposalId');
      const row = live?.sessions.find(item => item.id === sessionId);
      if (row && proposalReady(row) && row.candidates.some(item => item.proposalId === proposalId))
        return updateLive('head', { sessionId, proposalId });
    },
    'coverage-live-respond': button => {
      const { offerId, decision } = button.dataset;
      if (['ACCEPTED', 'REJECTED'].includes(decision) && live?.rows.some(row => row.id === offerId && row.status === 'PENDING'))
        return updateLive('recipient', { offerId, decision });
    },
    'coverage-live-refresh': () => live && updateLive(live.role),
    'coverage-demo-offer': form => {
      const data = new FormData(form);
      const ok = request('POST', '/api/commands/academic-coverage-offer', {
        sessionId: data.get('sessionId'), teacherId: data.get('teacherId')
      });
      report('head', ok, ok ? 'Oferta simulada registrada. No se envió al servidor.'
        : 'No se pudo registrar la oferta simulada. Revisa la sesión y el perfil.');
    },
    'coverage-demo-respond': button => {
      const { offerId, decision } = button.dataset;
      const ok = request('POST', '/api/commands/academic-coverage-respond', { offerId, decision });
      report('recipient', ok, ok ? 'Respuesta simulada registrada.'
        : 'No se pudo registrar la respuesta simulada. Revisa el estado de la oferta.');
    }
  } };
})();
