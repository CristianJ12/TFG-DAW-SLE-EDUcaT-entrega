(() => {
  'use strict';
  const KEY = 'educat-review-v1';
  const people = [
    { id: 'u-admin', name: 'Vera Torres', role: 'admin', label: 'Administración', studentId: null, group: null },
    { id: 'u-director', name: 'Inés Navarro', role: 'director', label: 'Dirección', studentId: null, group: null },
    { id: 'u-head', name: 'Hugo Martín', role: 'head', label: 'Jefatura de estudios', studentId: null, group: null },
    { id: 'u-teacher', name: 'Mateo Soler', role: 'teacher', label: 'Profesorado', studentId: null, group: '3A' },
    { id: 'u-tutor', name: 'Clara Romero', role: 'tutor', label: 'Tutoría', studentId: null, group: '3A' },
    { id: 'u-family', name: 'Elena Vega', role: 'family', label: 'Familia', studentId: 's1', group: '3A' },
    { id: 'u-student', name: 'Lucía Vega', role: 'student', label: 'Alumnado', studentId: 's1', group: '3A' }
  ];
  const students = [{ id: 's1', name: 'Lucía Vega', group: '3A' }, { id: 's2', name: 'Daniel Ríos', group: '3A' }, { id: 's3', name: 'Nora Vidal', group: '3A' }];
  const areas = { academic: 'Académico', lms: 'LMS', family: 'Familias', erp: 'ERP' };
  const state = { version: 1, currentUserId: null, alerts: [], counters: {} };
  let current = null;
  let feedback = { message: '', kind: 'status' };
  let connectedMode = false, connectedApi = null, busy = false, capabilities = {}, inboxUnavailable = '';
  let demoLogin = null;
  let demoResolved = false;
  const modules = new Map();
  const actions = new Map();
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function hideLoginFeedback(node) {
    if (node?.hasAttribute?.('data-home-feedback')) {
      node.classList.toggle('sr-only', feedback.kind === 'status' && feedback.message === 'Sesión iniciada.');
    }
  }
  function toast(message, kind = 'success') {
    feedback = { message: String(message), kind: kind === 'error' ? 'error' : 'status' };
    const node = document.querySelector('[data-feedback]');
    if (!node) return;
    hideLoginFeedback(node);
    node.textContent = feedback.message;
    node.dataset.kind = feedback.kind;
    node.setAttribute('role', feedback.kind === 'error' ? 'alert' : 'status');
  }
  function defaults() { state.version = 1; state.currentUserId = null; state.alerts = []; state.counters = {}; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (_) { toast('No se han podido guardar los cambios; esta sesión solo estará disponible mientras permanezca abierta.', 'error'); return false; } }
  function load() {
    defaults();
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const candidate = JSON.parse(raw);
      if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate) || candidate.version !== 1) { toast('Los datos locales están dañados o tienen una versión incompatible; se inicia una demo nueva.', 'error'); return; }
      if (people.some(person => person.id === candidate.currentUserId)) state.currentUserId = candidate.currentUserId;
      if (Array.isArray(candidate.alerts)) state.alerts = candidate.alerts.filter(alert => alert && typeof alert === 'object' && typeof alert.id === 'string' && typeof alert.userId === 'string' && typeof alert.title === 'string' && typeof alert.body === 'string').map(alert => ({ id: alert.id, userId: alert.userId, title: alert.title, body: alert.body, read: alert.read === true }));
      if (candidate.counters && typeof candidate.counters === 'object' && !Array.isArray(candidate.counters)) state.counters = Object.fromEntries(Object.entries(candidate.counters).filter(([key, value]) => /^[\w-]+$/.test(key) && Number.isSafeInteger(value) && value >= 0));
      for (const [key, value] of Object.entries(candidate)) if (!['version', 'currentUserId', 'alerts', 'counters'].includes(key) && /^[a-z][a-z0-9_-]*$/.test(key) && value && typeof value === 'object') state[key] = value;
    } catch (_) { toast('No se han podido leer los datos locales; esta sesión continuará sin persistencia.', 'error'); }
  }
  function user() { const person = people.find(person => person.id === state.currentUserId); if (!person) return null; const profile = connectedMode ? state.profile : state.profiles?.[person.id]; return profile?.userId === person.id && typeof profile.displayName === 'string' ? { ...person, name: profile.displayName } : person; }
  function appointmentsOnly() { return connectedMode && user()?.id === "u-family-appointments-2"; }
  function canUseInbox(actor = user()) {
    return !!actor && (!connectedMode || (actor.id !== 'u-family-appointments-2' && !capabilities.demoManager && !actor.id.startsWith('staff-')));
  }
  function allowed(page) {
    if (!user() || !page.roles.includes(user().role)) return false;
    if (capabilities.demoManager) return ['home','modo-demo'].includes(page.id);
    if (page.id==='modo-demo') return connectedMode && !!capabilities.demoSettings;
    if (appointmentsOnly()) return page.id === 'home' || (page.id === 'family' && app.familyAppointmentsAvailable?.() === true);
    if (page.id === 'fichaje') return connectedMode && !!app.p0 && !!app.fichajeDisponible?.();
    if (page.id === 'horario') return connectedMode && !!app.p0;
    if (page.id === 'espacio') return connectedMode && !!app.p0 && !!app.espacioA;
    if (page.id === 'mis-incidencias') return connectedMode && !!app.p0 && !!app.misIncidencias && capabilities.demoOptions?.samples === true;
    if (page.id === 'notifications') return canUseInbox();
    if (page.id === 'messages' || page.id === 'personal') return connectedMode && !!app.p0;
    if (page.id === 'practice-users') return connectedMode && (app.demoSettings ? capabilities.demoOptions?.practice===true : !!demoLogin) && !!app.sendPractice;
    if (page.id === 'demo-subjects') return connectedMode && (app.demoSettings ? capabilities.demoOptions?.practice===true : !!demoLogin) && !!app.demoSubjectRequest;
    if (page.id === 'pd-v1') return connectedMode && (app.demoSettings ? capabilities.demoOptions?.samples===true : !!demoLogin);
    if (page.id === 'family' && connectedMode && app.p0) return app.familyAppointmentsAvailable?.() === true;
    return connectedMode && app.p0 ? ['home', 'profile', 'notifications', 'attendance-p0'].includes(page.id) : page.id !== 'attendance-p0';
  }
  function register(page) { if (!page || !/^[a-z0-9-]+$/.test(page.id) || !Array.isArray(page.roles) || typeof page.render !== 'function') throw new TypeError('Módulo no válido'); modules.set(page.id, page); Object.entries(page.actions || {}).forEach(([name, handler]) => actions.set(name, handler)); }
  function seed(namespace, factory) { if (!Object.hasOwn(state, namespace)) state[namespace] = factory(); return state[namespace]; }
  function start(connected = false) { connectedMode = connected; if (!connectedMode) load(); window.addEventListener('hashchange', () => { if (connectedMode) { app.classNavigation?.(); app.resetDemoSubjects?.(); app.resetPracticeUsers?.(); } if (connectedMode && !app.pdActive?.()) app.pdReset?.(); if (connectedMode && app.p0) app.p0.reset(); render(); if (connectedMode) connectedApi.refreshTeacherClock?.(); if (connectedMode && app.p0) document.getElementById?.('contenido')?.focus(); }); document.addEventListener('click', dispatchClick); document.addEventListener('submit', dispatchSubmit); render(); if (connectedMode) connectedApi.configureLogin?.(); if (connectedMode) connectedApi.bootstrap(false, { initial: true }).then(applied => { if (applied && user()) connectedApi.startEvents(); }).catch(error => { toast(`No se pudo conectar con el servidor: ${error.message}`, 'error'); }); }
  function areaPage(id, title, roles, renderFn, pageActions = {}) { return { id, title, area: 'academic', roles, render: renderFn, actions: pageActions }; }
  const available = id => modules.has(id) && allowed(modules.get(id));
  function teacherRoutes() {
    return { messages:available('messages'), notifications:available('notifications'), pd:available('pd-v1'),
      horario:available('horario'), fichaje:available('fichaje'), espacio:available('espacio'), misIncidencias:available('mis-incidencias') };
  }
  function dashboard() { const person = user(); if (connectedMode && app.p0 && person) {
    const granted = capabilities.teacherDayDemo === true;
    const welcome = person.role === 'teacher' ? renderTeacherWelcome(person) : '';
    const nominal = capabilities.teacherDay === true;
    const editor = app.endDay?.supports(person) ? '' : (app.renderClassStep?.() || '');
    const clock = connectedApi.clockPresentation?.();
    const routes = teacherRoutes();
    const professor = !editor && (person.role === 'tutor' ? app.inicioTutor : app.profesorA)?.render(person, { clock, routes });
    if (professor) return professor;
    const day = granted || nominal ? app.teacherDay?.render({ synthetic: granted, nominal, connectedClock: clock, welcome }) : '';
    const legacy = day ? day + (app.calendar?.render(person) || '') : app.p0.home(person, welcome);
    const finish = clock?.view?.entry && !clock.view.exit && !editor && app.endDay && !professor?.includes?.('data-day="open"')
      ? '<button class="button" type="button" data-day="open">Terminar el día</button>' : '';
    return legacy + finish + editor;
  } if (person?.role === 'teacher') return teacherDashboard(); return `<section class="page-header"><p class="eyebrow">INICIO · ${esc(app.today)}</p><h1>Hola, ${esc(person?.name || '')}</h1><p>${connectedMode ? 'Acceso a espacios autorizados por el servidor. Datos ficticios de revisión.' : 'Acceso a los espacios habilitados para tu perfil. Demo local con datos ficticios.'}</p></section><section class="grid">${[...modules.values()].filter(page => !['home', 'profile', 'notifications', 'accounts'].includes(page.id) && allowed(page)).map(page => `<a class="card course-card area-${esc(page.area)}" href="#${esc(page.id)}"><span class="area-label">${esc(areas[page.area] || page.area)}</span><h2>${esc(page.title)}</h2><span>Ir al espacio →</span></a>`).join('') || '<p class="empty">No hay módulos disponibles para este perfil.</p>'}</section>`; }
  function profilePage() { const person = user(); if (connectedMode) return `<section class="page-header"><p class="eyebrow">CUENTA</p><h1>Mi perfil</h1></section><section class="card"><p><strong>${esc(person?.name)}</strong> · ${esc(person?.label)}${person?.group ? ` · Grupo ${esc(person.group)}` : ''}</p><p>Identidad y permisos administrados por el servidor.</p></section>`; return `<section class="page-header"><p class="eyebrow">CUENTA</p><h1>Cambiar cuenta de demostración</h1><p>Perfiles ficticios compartidos en esta demo; no son credenciales de acceso.</p></section><section class="card"><h2>Perfil actual</h2><p><strong>${esc(person?.name)}</strong> · ${esc(person?.label)}${person?.group ? ` · Grupo ${esc(person.group)}` : ''}</p><form data-action="profile" class="form-grid"><label class="field">Cambiar al perfil<select name="userId" required>${people.map(p => `<option value="${esc(p.id)}" ${p.id === person?.id ? 'selected' : ''}>${esc(p.name)} · ${esc(p.label)}</option>`).join('')}</select></label><button class="button" type="submit">Cambiar perfil</button></form></section>${person?.role === 'admin' ? `<section class="card"><h2>Perfiles de demostración</h2><div class="table-wrap"><table><thead><tr><th>Nombre ficticio</th><th>Perfil</th><th>Grupo o estudiante</th></tr></thead><tbody>${people.map(p => `<tr><td>${esc(p.name)}</td><td>${esc(p.label)} (${esc(p.role)})</td><td>${esc(p.group || p.studentId || '—')}</td></tr>`).join('')}</tbody></table></div><p class="muted">La demo no administra credenciales reales.</p></section>` : ''}<section class="card"><h2>Reiniciar demo en este navegador</h2><p>Elimina solo la clave local de esta demo (<code>${KEY}</code>); no afecta a otros datos del navegador.</p><button class="button danger" data-action="reset">Reiniciar datos de demostración</button></section>`; }
  const inboxEntries = () => {
    const own = state.alerts.filter(alert => alert.userId === user()?.id);
    return own.length ? `<div class="stack">${own.map(alert => `<article class="card"><h2>${esc(alert.title)} ${alert.read ? '<span class="badge">Leída</span>' : '<span class="badge warning">Nueva</span>'}</h2><p>${esc(alert.body)}</p>${alert.read ? '' : `<button class="button secondary" data-action="notification-read" data-id="${esc(alert.id)}">Marcar como leída</button>`}</article>`).join('')}</div>` : '<p class="empty">No tienes notificaciones.</p>';
  };
  const inboxCount = person => {
    const activeOffers = document.querySelectorAll?.('.profesor-a [data-offer-id]') || [];
    const shown = new Set([...activeOffers].map(control => control.dataset.offerId));
    return `Notificaciones (${state.alerts.filter(a => a.userId === person.id && !a.read && !shown.has(a.offerId)).length})`;
  };
  const inboxStatus = () => inboxUnavailable ? `<p class="notice" role="status">Bandeja no disponible: ${esc(inboxUnavailable)}</p>` : '';
  function notificationsPage() {
    return `<section class="page-header"><p class="eyebrow">AVISOS · SOLO PARA TI</p><h1>Bandeja de notificaciones</h1><p>Alertas locales de demostración. No se envían por ningún servicio.</p></section><section data-inbox-entries>${inboxEntries()}</section>`;
  }
  function refreshInboxView() {
    const person = user();
    if (!person || appointmentsOnly()) return;
    const count = document.querySelector('[data-inbox-count]');
    if (count && count.textContent !== inboxCount(person)) count.textContent = inboxCount(person);
    const status = document.querySelector('[data-inbox-status]');
    if (status && status.innerHTML !== inboxStatus()) status.innerHTML = inboxStatus();
    const entries = current?.id === 'notifications' && document.querySelector('[data-inbox-entries]');
    if (entries) {
      const markup = inboxEntries();
      if (entries.innerHTML !== markup) entries.innerHTML = markup;
    }
  }
  // Read-only projections: domain records and persistence stay owned by their modules.
  const records = value => Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : [];
  function teachingDay() {
    const own = value => records(value).filter(item => item.teacherId === user()?.id);
    const academic = state.academic;
    const sessions = own(academic?.sessions);
    const sameSlot = (a, b) => a.time === b.time && a.subject === b.subject && a.group === b.group && a.room === b.room;
    const rows = own(academic?.timetable).map(row => ({ ...row, session: sessions.find(item => sameSlot(row, item)) }));
    for (const session of sessions) if (!rows.some(row => sameSlot(row, session))) rows.push({ ...session, session });
    rows.sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
    const invalid = academic && ['timetable', 'sessions'].some(key => academic[key] != null && !Array.isArray(academic[key]));
    return { rows, sessions, invalid };
  }
  function dayResults(query = '') {
    const { rows, invalid } = teachingDay();
    if (invalid) return '<p class="notice" role="alert">No se puede mostrar la jornada: el formato de los datos no es válido. Consulta Académico para revisar su disponibilidad.</p>';
    const term = String(query).trim().toLocaleLowerCase('es');
    const filtered = rows.filter(row => String(row.subject || '').toLocaleLowerCase('es').includes(term));
    return `<p class="home-result-count" role="status">${filtered.length} de ${rows.length} clases de la jornada completa${term ? ` · Filtro: «${esc(String(query).trim())}»` : ' · Sin filtro'}</p>${filtered.length ? `<ol class="home-agenda">${filtered.map(row => `<li><span class="home-time">${esc(row.time || 'Hora sin indicar')}</span><div><h3>${esc(row.subject || 'Asignatura sin indicar')}</h3><p>${esc(row.group || 'Grupo sin indicar')} · ${esc(row.room || 'Aula sin indicar')}</p></div><span class="badge ${row.session?.closed === true ? 'success' : 'warning'}">${row.session ? row.session.closed === true ? 'Cerrada · solo consulta' : row.session.closed === false ? 'Abierta' : 'Estado sin indicar' : 'Sin sesión registrada'}</span></li>`).join('')}</ol>` : `<p class="empty">${term ? 'No hay asignaturas que coincidan. Cambia el texto o usa Limpiar.' : 'No hay clases asignadas a tu perfil en esta jornada.'}</p>`}`;
  }
  const teacherPhrases = [
    'Una buena pregunta puede abrir toda una clase.',
    'Hoy el rotulador de la pizarra promete durar hasta el recreo.',
    'Un pequeño avance de hoy puede dar confianza para mañana.',
    'Nivel experto de guardia: que suene el timbre antes de que se enfríe el café.'
  ];
  const teacherWelcomeId = 'teacher-welcome-phrase';
  const teacherWelcome = new Map();
  function localWelcomeDay() {
    const now = new Date();
    return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000;
  }
  function welcomeIndex(person) {
    const previous = teacherWelcome.get(person.id);
    const day = localWelcomeDay();
    if (previous?.day === day) return previous.index;
    const length = teacherPhrases.length;
    const offset = Array.from(person.id).reduce((sum, char) => (sum * 31 + char.codePointAt(0)) % length, 0);
    let index = ((day + offset) % length + length) % length;
    if (index === previous?.index) index = (index + 1) % length;
    teacherWelcome.set(person.id, { day, index });
    return index;
  }
  function renderTeacherWelcome(person) {
    return `<p id="${teacherWelcomeId}" aria-live="polite">${esc(teacherPhrases[welcomeIndex(person)])}</p><button class="button secondary" type="button" data-action="teacher-welcome-next" aria-controls="${teacherWelcomeId}">Probar otra frase</button>`;
  }
  function nextTeacherPhrase() {
    const person = user();
    if (current?.id !== 'home' || person?.role !== 'teacher') return;
    const target = document.getElementById(teacherWelcomeId);
    if (!target) return;
    const currentIndex = teacherWelcome.get(person.id)?.index ?? welcomeIndex(person);
    const index = (currentIndex + 1) % teacherPhrases.length;
    teacherWelcome.set(person.id, { day: localWelcomeDay(), index });
    target.textContent = teacherPhrases[index];
  }
  function teacherDashboard() {
    const person = user();
    const { sessions, invalid } = teachingDay();
    const pending = sessions.filter(item => item.closed === false);
    const courses = records(state.lms?.courses).filter(item => item.teacherId === person.id);
    const activities = records(state.lms?.activities).filter(item => item.teacherId === person.id && courses.some(course => course.id === item.courseId));
    const invalidLms = state.lms && ['courses', 'activities'].some(key => state.lms[key] != null && !Array.isArray(state.lms[key]));
    const welcome = connectedMode ? '' : renderTeacherWelcome(person);
    return `<div class="teacher-home"><header class="home-heading"><div><p>Inicio / Profesorado</p><h1>Mi jornada</h1><p>${connectedMode ? 'Hola' : 'Buenos días'}, ${esc(person.name)} · <time datetime="${esc(app.today)}">${esc(app.today === '2026-11-09' ? 'Lunes, 9 de noviembre de 2026' : app.today)}</time></p>${welcome}</div><a class="button secondary" href="#profile">Mi perfil</a></header>
      <div class="home-layout"><section class="home-day" aria-labelledby="home-day-title"><div class="home-section-heading"><h2 id="home-day-title">Tus clases de hoy</h2><span>Académico</span></div><form data-action="home-filter" class="home-filter" role="search" aria-label="Filtrar jornada"><label class="field" for="home-subject">Buscar por asignatura<input id="home-subject" name="subject" type="search" aria-controls="home-results" placeholder="Por ejemplo, Ciencias"></label><button class="button" type="submit">Filtrar</button><button class="button secondary" type="button" data-action="home-clear">Limpiar</button></form><div id="home-results" data-home-results>${dayResults()}</div><p class="muted">Solo tus clases. Ver o filtrar no modifica la asistencia ni cierra sesiones.</p></section>
      <aside class="home-pending" aria-labelledby="home-pending-title"><h2 id="home-pending-title">Por completar</h2><p class="home-pending-total">${invalid ? 'Pendientes no disponibles' : `${pending.length} sesiones pendientes`}</p><p>En tu jornada completa, sin aplicar el filtro.</p>${invalid ? '<p>Revisa la disponibilidad de los datos en Académico.</p>' : pending.length ? `<ul>${pending.map(item => `<li><strong>${esc(item.subject || 'Asignatura sin indicar')}</strong><br>${esc(item.time || 'Hora sin indicar')} · ${esc(item.group || 'Grupo sin indicar')} · ${esc(item.room || 'Aula sin indicar')}</li>`).join('')}</ul>` : '<p>No tienes sesiones pendientes de cierre.</p>'}<a class="button" href="#academic">Ir a asistencia y cierre</a><p class="muted">Abre Académico; allí elige la sesión para pasar lista, registrar contenido y deberes, o consultar un cierre.</p></aside>
      <section class="home-learning" aria-labelledby="home-learning-title"><div class="home-section-heading"><h2 id="home-learning-title">Continúa en tus cursos</h2><a href="#lms">Abrir LMS</a></div>${invalidLms ? '<p class="notice" role="alert">No se pueden mostrar los cursos: el formato de los datos no es válido. Revisa su disponibilidad en LMS.</p>' : courses.length ? `<ul class="home-courses">${courses.map(course => `<li><h3>${esc(course.title || 'Curso sin título')}</h3><p>Grupo ${esc(course.group || 'sin indicar')}</p><p>${esc(course.unit || 'Sin unidad indicada')}</p></li>`).join('')}</ul><h3>Actividades de tus cursos</h3>${activities.length ? `<ul class="home-activities">${activities.map(item => `<li><strong>${esc(item.title || 'Actividad sin título')}</strong><span>Entrega: ${esc(item.due || 'Sin fecha indicada')}</span></li>`).join('')}</ul>` : '<p class="empty">No hay actividades en tus cursos.</p>'}` : '<p class="empty">No hay cursos asignados a tu perfil.</p>'}<p class="muted">En LMS puedes consultar cursos, actividades y programación. El enlace abre el espacio, no un curso concreto.</p></section></div></div>`;
  }
  function updateDay(query) {
    if (current?.id !== 'home' || user()?.role !== 'teacher') return;
    const target = document.querySelector('[data-home-results]');
    if (target) target.innerHTML = dayResults(query);
  }
  register(areaPage('home', 'Inicio', people.map(p => p.role), dashboard, {
    'teacher-welcome-next': nextTeacherPhrase,
    'home-filter': form => updateDay(new FormData(form).get('subject') || ''),
    'home-clear': () => { const input = document.querySelector('#home-subject'); if (input) { input.value = ''; updateDay(''); input.focus(); } }
  }));
  register(areaPage('profile', 'Perfil', people.map(p => p.role), profilePage, { profile: form => { if (connectedMode) return toast('Para cambiar de cuenta, cierra sesión e inicia otra.', 'error'); const id = new FormData(form).get('userId'); if (!people.some(p => p.id === id)) return toast('Selecciona un perfil de demostración válido.', 'error'); app.profileSaved?.(); state.currentUserId = id; if (save()) { toast('Perfil cambiado; los datos son ficticios.'); window.location.hash = '#home'; render(); } else render(); } }));
  register(areaPage('notifications', 'Notificaciones', people.map(p => p.role), notificationsPage, { 'notification-read': button => { const alert = state.alerts.find(item => item.id === button.dataset.id && item.userId === user()?.id); if (!alert) return toast('Esa notificación no está disponible para este perfil.', 'error'); alert.read = true; if (save()) toast('Notificación marcada como leída.'); render(); } }));
  register(areaPage('espacio','Espacio personal',['teacher','tutor','head','director'],()=>app.espacioA.render(user())));
  register(areaPage('mis-incidencias','Mis incidencias',['teacher','tutor'],()=>app.misIncidencias.render(user())));
  register(areaPage('accounts', 'Perfiles demo', people.map(p => p.role), profilePage));
  function render() {
    renderPage();
    if (!connectedMode || !current) return;
    const root = document.querySelector('[data-app]');
    for (const link of root?.querySelectorAll?.('header nav a[href^="#"], header a[href="#profile"], header a[href="#notifications"]') || []) {
      const currentRoute = link.getAttribute('href') === '#' + current.id
        && !link.hasAttribute('data-tutor-jump') && !link.dataset.jump;
      if (currentRoute) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
      if (link.closest('header .nav')) link.classList.toggle('on', currentRoute);
    }
  }

  function renderPage() {
    const root = document.querySelector('[data-app]'); if (!root) return;
    let requested = ''; try { requested = decodeURIComponent((window.location.hash || '').slice(1)); } catch (_) { requested = ''; }
    if (requested === 'terminar-dia' && available('fichaje') && app.endDay) {
      history.replaceState(null,'','#home');
      requested='home';
      app.endDay.requestOpen(user(),connectedApi);
    }
    let page = modules.get(requested);
    if (!page || !allowed(page)) {
      // Keep the requested editor URL while the parallel demo check is in flight.
      // Only render Home until both the account and editor are authorized.
      const awaitingDemo = connectedMode && !demoResolved && ['demo-subjects', 'practice-users', 'pd-v1'].includes(requested);
      page = user() ? modules.get('home') : null;
      if (page && !awaitingDemo && window.location.hash !== '#home') window.location.hash = '#home';
    }
    current = page;
    const person = user();
    // Logout discards the previous identity before its HTTP response and the public options arrive.
    if (connectedMode && !person && app.brandLogin && connectedApi?.isLoggingOut?.()) {
      document.title = 'EDUcaT · Acceso';
      root.innerHTML = app.loaderB?.renderScreen({text:'Cerrando sesión…'}) || '<main id="contenido" tabindex="-1"><p role="status">Cerrando sesión…</p></main>';
      return;
    }
    if (connectedMode && app.portada) {
      if (!person && (!requested || requested === 'portada')) {
        feedback = {message:'', kind:'status'};
        document.title = 'EDUcaT · Inicio';
        app.portada.mount(root);
        return;
      }
      app.portada.unmount();
      document.title = person ? 'EDUcaT · Campus' : 'EDUcaT · Acceso';
    }
    if (connectedMode && !person && app.brandLogin) {
      // Volver desde la portada no debe reutilizar una autorización Demo antigua.
      const arriving = !!root.querySelector('[data-portada]');
      app.brandLogin.mount(root, feedback, arriving ? null : demoLogin, connectedApi.login);
      if (arriving) connectedApi.configureLogin?.();
      return;
    }
    if (connectedMode && person && app.demoSettings && capabilities.demoSettings &&
        (capabilities.demoManager || page?.id==='modo-demo')) {
      app.demoSettings.mount(root, person, connectedApi);
      return;
    }
    if (connectedMode && person && app.endDay) {
      const routes = teacherRoutes();
      app.endDay.connect(person,connectedApi,routes);
      if (app.endDay.render(root,person)) return;
      if (page?.id === 'home' && app.endDay.supports(person)) {
        const editor = app.renderClassStep?.();
        if (editor) {
          root.innerHTML = app.endDay.bar(person,routes) +
            '<div id="contenido" tabindex="-1">' + editor + '</div><div role="status" data-feedback aria-live="polite"></div>';
          app.mailScreen?.home(person);
          return;
        }
      }
      const ids = [...modules.values()].filter(allowed).map(item=>item.id);
      if (page?.id === 'profile' && app.profileBHeader) {
        root.innerHTML = app.profileBHeader(person,ids) + '<main class="perfil-b-body" id="contenido" tabindex="-1">' + page.render() +
          '<div data-feedback role="status" aria-live="polite"></div></main>';
        return;
      }
      if (['horario','fichaje','espacio','mis-incidencias'].includes(page?.id)) {
        const header = page.id==='horario' ? app.endDay.bar(person,routes) : '';
        root.innerHTML = header + page.render(ids) + '<div data-feedback role="status" aria-live="polite"></div>';
        app.mailScreen?.home(person);
        return;
      }
    }
    if (connectedMode && person && page?.id === 'messages' && app.mailScreen) {
      root.innerHTML = '<a class="skip" href="#contenido" data-action="skip-content">Saltar al contenido</a>' +
        page.render([...modules.values()].filter(allowed).map(item => item.id));
      app.restoreMailPosition?.();
      return;
    }
    const mailFocus = page?.id==='home' && document.activeElement?.closest?.('.profesor-a .top')
      ? document.activeElement.dataset.mail : null;
    const tutorSummaryFocus = page?.id === 'home' && document.activeElement?.id === 'rol-t';
    const tutorJumpFocus = page?.id === 'home'
      && document.activeElement?.matches?.('.inicio-tutor [data-tutor-jump]');
    const focusedAgenda = page?.id==='home' && document.activeElement?.dataset?.action==='p0-agenda-view'
      ? document.activeElement.dataset.view : null;
    const restricted = appointmentsOnly();
    const inboxVisible = canUseInbox(person);
    const nav = [...modules.values()].filter(item => allowed(item) && !['home', 'profile', 'notifications', 'accounts'].includes(item.id)).map(item => `<a class="area-${esc(item.area)}" href="#${esc(item.id)}" ${current === item ? 'aria-current="page"' : ''}><span class="area-label">${esc(areas[item.area] || item.area)}</span>${esc(item.title)}</a>`).join('');
    root.innerHTML = `<a class="skip" href="#contenido" data-action="skip-content">Saltar al contenido</a><header class="topbar"><a class="brand" href="#home">EDUcaT <span>Aula virtual</span></a><div class="identity">${person ? `<span>${esc(person.name)} · ${esc(person.label)}</span>${inboxVisible ? `<a class="button secondary" href="#notifications" data-inbox-count>${inboxCount(person)}</a>` : ''}${restricted ? '' : '<a class="button secondary" href="#profile">Perfil</a>'}<button class="button secondary" data-action="logout">Cerrar sesión</button>` : 'Vista de demostración'}</div></header><div class="shell"><aside class="sidebar"><p class="nav-title">ESPACIO EDUCATIVO</p><nav aria-label="Navegación principal">${person ? `<a href="#home" ${current?.id === 'home' ? 'aria-current="page"' : ''}>Inicio</a>${nav}${person.role === 'admin' && !connectedMode ? '<a href="#accounts">Perfiles demo</a>' : ''}${restricted ? '' : '<a href="#profile">Mi perfil</a>'}${inboxVisible ? '<a href="#notifications">Notificaciones</a>' : ''}` : ''}</nav><p class="sidebar-note">${connectedMode && app.p0 ? (person ? esc(app.today) : 'Acceso · sesión del servidor') : 'Lunes, 9 de noviembre de 2026<br>Curso 2026–2027'}</p></aside><main id="contenido" tabindex="-1">${person ? `<p class="demo-note">${connectedMode ? `Sistema conectado · ${esc(connectedApi.connection())}` : 'Maqueta offline · Datos ficticios · Sin servicios conectados'}</p>${inboxVisible && connectedMode ? `<div data-inbox-status>${inboxStatus()}</div>` : ''}${!restricted && current?.id !== 'profile' && app.hasPendingEdits?.() ? '<p class="notice">Tienes cambios de perfil sin guardar. <a href="#profile">Volver al perfil</a> para guardarlos o descartarlos.</p>' : ''}${(current || modules.get('home')).render()}${connectedMode && app.p0 ? app.coverageDemo?.renderConnected(current?.id) || '' : ''}` : login()}<div data-feedback role="${esc(feedback.kind)}" data-kind="${esc(feedback.kind)}" aria-live="polite">${esc(feedback.message)}</div><footer>${connectedMode ? 'Cliente conectado same-origin · sesión y permisos gestionados por el servidor. Integraciones externas no disponibles indicadas en cada módulo.' : 'Maqueta offline de revisión · sin servicios externos ni autenticación segura.'}</footer></main></div>`;
    if (connectedMode && app.profesorA && person) {
      const approved = root.querySelector('.profesor-a');
      if (approved && page?.id === 'home') {
        root.querySelector(':scope > header.topbar')?.after(approved);
        root.querySelector(':scope > header.topbar')?.remove();
        const shell = root.querySelector(':scope > .shell');
        const main = shell?.querySelector(':scope > main');
        const body = approved.querySelector('.main');
        if (main && body) {
          main.querySelector(':scope > footer')?.remove();
          main.classList.add('main');
          const connection = main.querySelector(':scope > .demo-note');
          if (connection) {
            connection.setAttribute('data-home-connection', '');
            connection.setAttribute('aria-live', 'polite');
            connection.hidden = connectedApi.connectionHealthy?.() === true;
            connection.textContent = connectedApi.connection();
          }
          const status = main.querySelector('[data-feedback]');
          status?.setAttribute('data-home-feedback', '');
          hideLoginFeedback(status);
          main.prepend(...body.childNodes);
          body.replaceWith(main);
          shell.remove();
        }
        app.p0.mountHomeAgenda?.(approved, person);
        app.teacherDay?.completeHomeClock?.(approved, connectedApi.clockPresentation?.());
        if (tutorSummaryFocus) approved.querySelector('#rol-t')?.focus({preventScroll:true});
        else if (tutorJumpFocus) approved.querySelector('[data-tutor-jump]')?.focus({preventScroll:true});
        app.profesorA.demoNotice?.(approved,person);
      }
      if (focusedAgenda==='week' || focusedAgenda==='day') {
        root.querySelector('[data-action="p0-agenda-view"][data-view="'+focusedAgenda+'"]')?.focus({preventScroll:true});
      }
      refreshInboxView();
      app.mailScreen?.home(person);
      if (approved && mailFocus) {
        Array.from(approved.querySelectorAll('.top [data-mail]')).find(el => el.dataset.mail===mailFocus)?.focus({preventScroll:true});
      }
    }
  }
  function demoLoginMarkup() {
    if (app.p0) {
      const options = demoLogin ? app.p0.demoOptions(demoLogin.users) : [];
      return options.length && typeof demoLogin.password === 'string' ? `<details name="p0-login-mode"><summary>Modo demo · solo desarrollo</summary><form data-action="login"><label class="field">Perfil demo<select name="username" required><option value="" disabled selected>Selecciona un perfil</option>${options.map(([id,label])=>`<option value="${esc(id)}">${esc(label)}</option>`).join('')}</select></label><input name="password" type="hidden" value="${esc(demoLogin.password)}"><button class="button p0-demo-only" type="submit" ${busy ? 'disabled' : ''}>Entrar</button></form></details>` : '';
    }
    if (!demoLogin) return '';
    return `<p class="notice">Solo desarrollo local · cuentas ficticias · contraseña pública de demostración.</p><form data-action="login"><label class="field">Usuario de demostración<select name="username" required>${demoLogin.users.map(account => `<option value="${esc(account.username)}">${esc(account.username)} · ${esc(account.label)}</option>`).join('')}</select></label><input name="password" type="hidden" value="${esc(demoLogin.password)}"><p class="muted">Selecciona una cuenta y pulsa Entrar. El acceso de desarrollo utiliza automáticamente la contraseña pública de la demo.</p><button class="button" type="submit" ${busy ? 'disabled' : ''}>Entrar</button></form>`;
  }
  function updateDemoLogin(value) {
    demoResolved = true;
    demoLogin = value?.enabled === true && Array.isArray(value.users) ? value : null;
    if (app.demoSettings) {
      app.registrationLab = demoLogin && demoLogin.options?.registration !== false ? app.registrationCandidate : null;
      app.portada?.registration?.();
      app.brandLogin?.registration?.();
    }
    if (user()) {
      // AD04 takes signed-in capabilities from bootstrap. A late discovery must not replace a focused control.
      if (!app.demoSettings || window.location.hash !== '#' + current?.id) render();
      return;
    }
    if (app.portada && document.querySelector('[data-portada]')) return;
    const slot = document.querySelector('[data-demo-login]');
    if (slot && app.brandLogin) {
      app.brandLogin.updateDemo(slot, demoLogin, connectedApi.login);
      return;
    }
    const summary = document.querySelector('[data-manual-login-summary]');
    if (!slot || !summary) { render(); return; }
    // Never replace or move the manual form: the browser owns its focus and credentials.
    const demo = demoLoginMarkup();
    slot.innerHTML = demo || (app.p0 ? '' : '<p>Usa la cuenta proporcionada por el sistema.</p>');
    summary.hidden = !demo;
  }
  function connectedLogin() {
    const demo = demoLoginMarkup();
    const manual = `<form data-action="login"><label class="field">Usuario<input name="username" autocomplete="username" required></label><label class="field">Contraseña<input name="password" type="password" autocomplete="current-password" required></label><button class="button" type="submit" ${busy ? 'disabled' : ''}>${app.p0 ? 'Iniciar sesión' : 'Entrar'}</button></form>`;
    if (app.p0) return `<section class="login card p0-login"><h1>Accede a EDUcaT</h1><details name="p0-login-mode" open><summary data-manual-login-summary ${demo ? '' : 'hidden'}>Modo real</summary>${manual}</details><div data-demo-login>${demo}</div></section>`;
    return `<section class="login card"><p class="eyebrow">ACCESO AL SISTEMA CONECTADO</p><h1>Iniciar sesión</h1><div data-demo-login>${demo || '<p>Usa la cuenta proporcionada por el sistema.</p>'}</div><details ${demo ? '' : 'open'}><summary data-manual-login-summary ${demo ? '' : 'hidden'}>Acceder con otra cuenta</summary>${manual}</details></section>`;
  }
  function login() { if (connectedMode) return connectedLogin(); return `<section class="login card"><p class="eyebrow">ACCESO DE DEMOSTRACIÓN</p><h1>Elige un perfil</h1><p>Los datos son ficticios; no hay contraseña ni credenciales reales.</p><form data-action="login"><label class="field">Perfil<select name="userId" required>${people.map(p => `<option value="${esc(p.id)}">${esc(p.name)} · ${esc(p.label)}</option>`).join('')}</select></label><button class="button" type="submit">Entrar en la demo</button></form></section>`; }
  function dispatchClick(event) {
    // Artboards allow scripts but not native form submission. Handle their clicks directly.
    const submit = connectedMode ? null : event.target.closest('button[type="submit"]');
    const offlineForm = submit?.closest('form[data-action]');
    if (offlineForm) {
      event.preventDefault();
      if (offlineForm.reportValidity()) invoke(offlineForm.dataset.action, offlineForm, event);
      return;
    }
    const button = event.target.closest('[data-action]'); if (!button) return;
    if (button.dataset.action === 'skip-content') { event.preventDefault(); const home = document.querySelector('.profesor-a .main');
      if (home) { home.tabIndex = -1; home.focus(); }
      else document.getElementById('contenido')?.focus();
      return; }
    const form = button.closest('form'); if (form && (button.type || '').toLowerCase() !== 'button') return;
    invoke(button.dataset.action, button, event);
  }
  function dispatchSubmit(event) { const form = event.target.closest('form[data-action]'); if (!form) return; event.preventDefault(); if (!form.reportValidity()) return; invoke(form.dataset.action, form, event); }
  function invoke(name, element, event) { try { if (name === 'login' && connectedMode) return connectedApi.login(element); if (connectedMode && name === 'logout') return connectedApi.logout(); if (connectedMode && name === 'teacher-day-clock-retry' && current?.id === 'home') return connectedApi.refreshTeacherClock?.(); if (connectedMode && name === 'teacher-day-clock' && current?.id === 'home') return connectedApi.markTeacherDay?.(element.dataset.clock); if (connectedMode && app.p0 && name === 'p0-family-read' && current?.id === 'attendance-p0') return app.p0ReadAttendance(); if (connectedMode && name === 'notification-read') return connectedApi.markRead(element.dataset.id); if (connectedMode && connectedApi.commandNames.has(name)) return connectedApi.command(name, element); if (name === 'login') { const id = new FormData(element).get('userId'); if (!people.some(p => p.id === id)) return toast('Perfil de demostración no válido.', 'error'); state.currentUserId = id; if (!save()) toast('Sesión iniciada; los datos permanecerán solo en memoria.', 'error'); window.location.hash = '#home'; render(); return; }
    if (!user()) return toast('Elige primero un perfil de demostración.', 'error');
    if (name === 'logout') { app.profileSaved?.(); app.workspaceReset?.(); state.currentUserId = null; save(); window.location.hash = ''; render(); return; }
    if (name === 'reset') { if (!window.confirm('¿Reiniciar solo los datos de EDUcaT en este navegador?')) return; try { localStorage.removeItem(KEY); defaults(); for (const key of Object.keys(state)) if (!['version', 'currentUserId', 'alerts', 'counters'].includes(key)) delete state[key]; feedback = { message: 'Demo reiniciada en este navegador.', kind: 'status' }; window.location.hash = ''; render(); } catch (_) { toast('No se pudo reiniciar el almacenamiento local.', 'error'); } return; }
    const handler = actions.get(name); if (!handler) return toast('Acción no disponible.', 'error'); handler(element, event);
    } catch (_) { toast('No se pudo completar la acción. Revisa los datos e inténtalo de nuevo.', 'error'); } }
  function isTeaching() { return ['teacher', 'tutor', 'head', 'director'].includes(user()?.role); }
  function isManagement() { return ['admin', 'director', 'head'].includes(user()?.role); }
  const app = { canNavigate: available, markAlertRead: id => connectedApi.markRead(id), today: '2026-11-09', people, students, state, user, canUseInbox, esc, register, seed, save, refresh: render, refreshInboxView, start, toast, nextId(prefix) { const n = (Number.isSafeInteger(state.counters[prefix]) ? state.counters[prefix] : 0) + 1; state.counters[prefix] = n; return `${prefix}-${n}`; }, isTeaching, isManagement, notify(userId, title, body) { if (!people.some(p => p.id === userId)) return; state.alerts.push({ id: this.nextId('alert'), userId, title: String(title), body: String(body), read: false }); }, enableConnected(api) { connectedApi = api; }, setDemoLogin: updateDemoLogin, setIdentity(actor, staff, roster, today) { people.splice(0, people.length, ...(staff || []), ...(actor ? [actor] : [])); students.splice(0, students.length, ...(roster || [])); state.currentUserId = actor?.id || null; this.today = today || this.today; }, setCapabilities(value) { capabilities = value; }, setBusy(value) { busy = value; }, setInbox(value) { state.alerts = Array.isArray(value) ? value.map(item => ({ ...item, userId: item.userId || user()?.id })) : []; inboxUnavailable = ''; }, setInboxUnavailable(value) { inboxUnavailable = value; }, connectedLogout() { connectedApi?.stopEvents(); app.profileSaved?.(); app.workspaceReset?.(); state.currentUserId = null; app.setInbox([]); if (app.p0) { people.splice(0); students.splice(0); capabilities = {}; feedback = {message:'',kind:'status'}; app.p0.reset(); } for (const key of Object.keys(state)) if (!['version','currentUserId','alerts','counters'].includes(key)) delete state[key]; render(); }, get capabilities() { return capabilities; }, get isConnected() { return connectedMode; }, reloadConnected() { return connectedApi?.bootstrap(true).catch(error => toast(error.message, 'error')); }, command(name, form) { if (!connectedMode || !connectedApi) return; return connectedApi.command(name, form); } };
  window.Edu = app;
})();
