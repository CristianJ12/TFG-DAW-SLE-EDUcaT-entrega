(() => {
  'use strict';
  const app = window.Edu;
  let csrf = null;
  let csrfHeader = 'X-CSRF-TOKEN';
  let busy = false;
  let ending = false;
  let stream = null;
  let refreshTimer = null;
  const connectedNote = 'Conectado · actualización automática cada 10 segundos';
  const interruptedNote = 'Conexión de avisos interrumpida · reintentando';
  let connection = 'Conectando al servidor…';
  const commandNames = new Set(['profile-update','academic-attendance','academic-close','academic-assign','academic-day-close','lms-submit','lms-create-activity','lms-feedback','lms-plan-submit','family-appointment','family-message','family-contact','family-accept-time','family-response-period','family-tutor-confirm','family-tutor-propose','erp-supplier','erp-order','erp-receive']);
  const p0Commands = new Set(['profile-update','academic-attendance','family-attendance-grant','family-attendance-revoke',
    'family-homework-grant','family-homework-revoke']);
  const appointmentCommands = new Set(['family-appointment', 'family-tutor-confirm', 'family-tutor-propose', 'family-accept-time']);
  if (app.p0) for (const name of p0Commands) commandNames.add(name);
  let generation = 0;
  let dataEpoch = 0;
  let inboxRevision = 0;
  let coverageRevision = 0;
  let coverageGrant = null;
  let coverageWrite = null;
  function resetCoverage() {
    coverageRevision++;
    coverageGrant = null;
    if (coverageWrite) {
      coverageWrite = null;
      busy = false;
      app.setBusy(ending);
    }
    app.coverageDemo?.resetConnected();
  }
  const current = epoch => epoch === generation;
  const stale = () => new Error('Respuesta de una sesión anterior descartada.');
  function invalidate() { app.demoSettings?.reset(); generation++; dataEpoch++; csrf = null; app.calendar?.clear(); app.pdReset?.(); app.resetMessages?.(); app.resetFichaje?.(); app.profesorA?.resetNotice?.(); app.espacioA?.reset(); app.endDay?.reset(); app.during?.reset(); app.resetStaffDirectory?.(); resetCoverage(); resetTeacherClock(); classProjection = classEditor = classOperation = null; app.resetDemoSubjects?.(); app.resetPracticeUsers?.(); app.classClose?.reset(); }
  async function request(url, options = {}, epoch = generation, { allowAnonymous = false, inScope = () => true } = {}) {
    const valid = () => current(epoch) && inScope();
    if (!valid()) throw stale();
    const headers = new Headers(options.headers || {});
    if (options.method && options.method !== 'GET') {
      if (!csrf) await renewCsrf(epoch, inScope);
      if (!valid()) throw stale();
      headers.set(csrfHeader, csrf);
    }
    let response = await fetch(url, { credentials: 'same-origin', ...options, headers });
    if (!valid()) throw stale();
    if (response.status === 403 && options.method && options.method !== 'GET' && !options._csrfRetried) {
      await renewCsrf(epoch, inScope); if (!valid()) throw stale(); headers.set(csrfHeader, csrf);
      response = await fetch(url, { credentials: 'same-origin', ...options, headers, _csrfRetried: true });
    }
    if (!valid()) throw stale();
    if (response.status === 401 && !allowAnonymous && !url.includes('/auth/login')) { invalidate(); stopEvents(); app.connectedLogout(); if (app.demoSettings) { app.setDemoLogin(null); void configureLogin(); } app.toast('La sesión ha caducado. Vuelve a iniciar sesión.', 'error'); return null; }
    return response;
  }
  async function renewCsrf(epoch = generation, inScope = () => true) {
    const response = await fetch('/api/auth/csrf', { credentials: 'same-origin' });
    if (!response.ok) throw new Error('No se pudo obtener el token de seguridad.');
    const result = await response.json(); if (!current(epoch) || !inScope()) throw stale(); csrf = result.token; csrfHeader = result.headerName || 'X-CSRF-TOKEN';
  }
  async function json(response) {
    if (!response) throw new Error('La sesión ya no está activa.');
    const body = response.status === 204 ? null : await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.message || `Error del servidor (${response.status}).`);
    return body;
  }
  const appointmentsOnly = () => app.user()?.id === 'u-family-appointments-2';
  const sameInboxScope = (actor, next) => !!actor && !!next &&
    ['id', 'role', 'group', 'studentId'].every(key => actor[key] === next[key]);
  const practiceAdmin = actor => actor?.id === 'u-admin' && actor.role === 'admin';
  function applyCapabilities(next) {
    if (app.capabilities.demoOptions?.practice && next.demoOptions?.practice !== true) {
      app.resetPracticeUsers?.();
      app.resetDemoSubjects?.();
    }
    app.setCapabilities(next);
  }
  function replaceBootstrap(result) {
    const actor = app.user();
    const hadInbox = app.canUseInbox(actor);
    if (actor?.id !== result.user?.id || actor?.role !== result.user?.role || actor?.group !== result.user?.group
      || clockEndpoint(actor, app.capabilities) !== clockEndpoint(result.user, result.capabilities)) resetTeacherClock();
    if (app.user()?.id !== result.user?.id || app.user()?.role !== result.user?.role) resetCoverage();
    if (actor?.id !== result.user?.id || actor?.role !== result.user?.role) {
      app.pdReset?.();
      app.resetMessages?.(); app.resetFichaje?.(); app.profesorA?.resetNotice?.(); app.espacioA?.reset(); app.endDay?.reset(); app.during?.reset();
      app.resetStaffDirectory?.();
    }
    if (app.p0 && (app.user()?.id !== result.user?.id || app.user()?.role !== result.user?.role)) app.p0.reset();
    if (app.p0 && result.user?.role === 'family' && result.state?.family) {
      delete result.state.family.attendance;
      if (result.capabilities?.familyAttendanceRead !== true) app.p0.reset();
    }
    app.setIdentity(result.user, result.people || [], result.students || [], result.today);
    for (const key of Object.keys(app.state)) if (!['version','currentUserId','alerts','counters'].includes(key)) delete app.state[key];
    // Bootstrap projects Campus data, not the notifications service's inbox.
    const { alerts: _alerts, ...projection } = result.state || {};
    Object.assign(app.state, projection);
    app.state.currentUserId = result.user?.id || null;
    applyCapabilities(result.capabilities || {});
    replaceClassProjection(result);
    app.calendar?.replace(result);
    const hasInbox = app.canUseInbox();
    const inboxScopeChanged = !sameInboxScope(actor, result.user);
    if (!hasInbox || inboxScopeChanged) {
      inboxRevision++;
      app.setInbox([]);
    }
    connection = connectedNote;
    if (refreshTimer && (hadInbox !== hasInbox || (hasInbox && inboxScopeChanged))) startEvents(!hadInbox && hasInbox);
  }
  function attendanceEditorActive() {
    return app.user()?.role !== 'family' && document.activeElement?.closest?.('.p0-attendance form, [data-class-close], [data-action="practice-save"], [data-action="staff-save"]');
  }
  function homeNavigationLink(href) {
    if (!href?.startsWith('#') || window.location.hash !== '#home') return null;
    const links = [...document.querySelectorAll('#contenido a[href^="#"]')].filter(link => link.getAttribute('href') === href);
    return links.length === 1 ? links[0] : null;
  }
  async function bootstrap(force = false, { initial = false } = {}) {
    const generationAtStart = generation;
    // PD authorization must be rechecked even when Campus skips repainting an editor.
    if (!force && !busy) await app.pdRevalidate?.();
    if (!current(generationAtStart)) return;
    if (!force && (busy || classOperation || (app.pdActive?.() && document.activeElement?.id === 'pd-v1-text') || app.hasPendingEdits?.() || attendanceEditorActive())) { app.calendar?.clear(); return; }
    const epoch = generation, revision = ++dataEpoch;
    let result;
    try {
      const response = await request('/api/bootstrap', {}, epoch, { allowAnonymous: initial && !app.user() });
      if (initial && response?.status === 401 && !app.user()) return false;
      result = await json(response);
      if (!result?.user?.id) throw new Error('Respuesta de sesión no disponible.');
    } catch (error) {
      if (initial && (!current(epoch) || revision !== dataEpoch)) return false;
      if (current(epoch) && revision === dataEpoch) app.calendar?.clear();
      throw error;
    }
    if (!current(epoch) || revision !== dataEpoch) return;
    if (app.p0 && app.user()?.role === 'family') app.p0.reset();
    // Editing may have started while the request was in flight.
    if (!force && (app.hasPendingEdits?.() || attendanceEditorActive())) { app.calendar?.clear(); return; }
    const active = document.activeElement;
    const actor = app.user();
    const href = !force && actor?.id === result.user.id && actor.role === result.user.role
      ? active?.getAttribute?.('href') : null;
    // Match the link in Home content, not a sidebar link to the same destination.
    const restoreHomeFocus = href && homeNavigationLink(href) === active;
    const restoreLogout = active?.matches?.('header button[data-action="logout"]')
      && sameInboxScope(actor, result.user);
    const draft = activeClassDraft();
    const draftFocus = draft && active?.closest?.('#class-local-drafts') && active.id;
    const selection = draftFocus && typeof active.selectionStart === 'number'
      ? [active.selectionStart, active.selectionEnd, active.selectionDirection] : null;
    const keepAppointments = !force && sameInboxScope(actor, result.user) && app.familyAppointmentsAvailable?.();
    replaceBootstrap(result);
    if (keepAppointments && window.location.hash === '#family') app.refreshAppointments();
    else if (app.coverageDemo?.preserveFocus) app.coverageDemo.preserveFocus(app.refresh);
    else app.refresh();
    if (restoreHomeFocus) homeNavigationLink(href)?.focus({ preventScroll: true });
    if (restoreLogout) document.querySelector('header button[data-action="logout"]')?.focus({ preventScroll: true });
    if (draftFocus && draft === activeClassDraft()) {
      const field = document.getElementById(draftFocus);
      field?.focus({ preventScroll: true });
      if (selection) field?.setSelectionRange(...selection);
    }
    refreshTeacherClock();
    return true;
  }
  const classHome = () => app.isConnected && !ending && window.location.hash === '#home';
  const sameClassContext = (a, b) => !!a?.user?.id && a.user.id === b?.user?.id && a.user.role === b.user.role &&
    a.user.group === b.user.group && a.today === b.today;
  let classProjection = null, classEditor = null, classOperation = null;
  function replaceClassProjection(result) {
    if (!app.rollCall || !app.classContinuity || !app.p0) return;
    if (!sameClassContext(classProjection, result)) {
      classEditor = classOperation = null;
      app.classClose?.reset();
    }
    classProjection = result;
    if (classEditor && !classEditor.rollCall.matchesSnapshot(app.p0.classOccurrence(result, classEditor.scope)?.rollCall)) {
      classEditor = classOperation = null;
    }
  }
  function projectedClass(scope) {
    if (!classHome() || !sameClassContext(classProjection, { user: app.user(), today: app.today })) return null;
    return app.p0.classOccurrence(classProjection, scope);
  }
  const classMode = row => row?.startClassAvailable === true ? 'start' : app.rollCall.isPending(row?.rollCall) ? 'resume' : '';
  // The attendance selector intentionally excludes closed classes.
  function reopenable(scope) {
    if (!classHome() || !sameClassContext(classProjection, {user:app.user(),today:app.today})) return null;
    const matches = (classProjection.state.academic?.sessions ?? []).filter(row =>
      row.closed && row.canReopen === true && row.teacherId===app.user().id &&
      row.id===scope.sessionId && row.group===scope.group && row.date===scope.date &&
      (row.centerId ?? 'demo-campus')===scope.centerId);
    return matches.length===1 ? matches[0] : null;
  }
  function classStartControl(session) {
    const scope = app.p0.attendanceScope(session);
    const row = session.closed ? reopenable(scope) : projectedClass(scope), mode = classMode(row);
    if (session.closed) {
      const summary=app.classClose?.summary(session) || '';
      return summary + (app.during && row?.canReopen ?
        '<button type="button" class="button secondary" data-lesson-summary="'+app.esc(row.id)+'">Ver resumen y reabrir</button>' : '');
    }
    if (classEditor && row === projectedClass(classEditor.scope)) return '';
    if (!mode) {
      const close = app.classClose?.render(scope, row, busy || classOperation) || '';
      if (!app.classIncidents || !app.rollCall.isConfirmed(row?.rollCall) || app.state.academic.dayClosed) return close;
      return `<button type="button" class="button secondary" data-action="class-start" data-mode="drafts" data-group="${app.esc(scope.group)}" data-session-id="${app.esc(scope.sessionId)}" data-date="${app.esc(scope.date)}"${classOperation || busy ? ' disabled' : ''}>Retomar incidencias e imprevistos</button>${app.during ? '' : close}`;
    }
    return `<button type="button" class="button" data-action="class-start" data-mode="${mode}" data-group="${app.esc(scope.group)}" data-session-id="${app.esc(scope.sessionId)}" data-date="${app.esc(scope.date)}"${classOperation || busy ? ' disabled' : ''}>${mode === 'start' ? 'Empezar clase' : 'Retomar asistencia'}</button>`;
  }
  function activeClassDraft() {
    const editor = classEditor;
    if (!editor?.draft || !editor.continued || !editor.rollCall.readyToContinue() ||
        !editor.rollCall.matchesSnapshot(projectedClass(editor.scope)?.rollCall)) return null;
    return editor.draft;
  }
  function openHomeClass(mode, id) {
    const actor = app.user();
    if (!classHome() || !actor || busy || classOperation || !['start', 'complete'].includes(mode)) return false;
    const rows = (app.state.academic?.sessions ?? []).filter(row =>
      row.teacherId === actor.id && row.date === app.today && row.closed === false && !row.unavailableReason
      && (id == null || row.id === id));
    const eligible = rows.map(row => {
      const scope = app.p0.attendanceScope({ id: row.id, group: row.group, date: row.date });
      const session = projectedClass(scope);
      const action = classMode(session) ||
        (session && app.classIncidents && app.rollCall.isConfirmed(session.rollCall) &&
          !app.state.academic.dayClosed ? 'drafts' : '');
      return { scope, action, time: row.time };
    }).filter(row => mode === 'start' ? row.action === 'start' : ['resume', 'drafts'].includes(row.action));
    eligible.sort((a, b) => String(a.time ?? '').localeCompare(String(b.time ?? '')));
    if (!eligible.length || (id != null && eligible.length !== 1)) return false;
    const { scope, action } = eligible[0];
    void openClass({ ...scope, mode: action });
    return true;
  }

  function renderClassStep() {
    const closed = app.during?.closed();
    if (closed) return closed;
    if (!classEditor) return '';
    const { scope, rollCall, continued } = classEditor;
    const row = projectedClass(scope);
    if (!row || !rollCall.matchesSnapshot(row.rollCall)) return '';
    const listA = !continued && app.user()?.role === 'teacher' && app.rollCallA?.render(rollCall.presentation());
    const continuity = continued && app.classContinuity.render({ sessionId: scope.sessionId,
      attendance: { sessionId: scope.sessionId, confirmed: rollCall.readyToContinue() } });
    if (activeClassDraft() && app.during) return app.during.render(activeClassDraft(),classProjection.students,row);
    const drafts = activeClassDraft()?.render(classProjection.students, row.disruptionDrafts, row.incidentDrafts) || '';
    return `<section class="stack" aria-labelledby="class-step-title"><h2 id="class-step-title" tabindex="-1">Asistencia de clase</h2><p>${app.esc(row.subject || 'Asignatura sin indicar')} · ${app.esc(scope.group)} · ${app.esc(scope.date)}</p>${continuity || listA || rollCall.render()}${drafts}${continued && app.classClose ? app.classClose.render(scope, row, busy || classOperation) : ''}${!continued && !listA && rollCall.readyToContinue() ?
      '<button class="button" type="button" data-roll-call="continue">Continuar</button>' : ''}</section>`;
  }
  function createClassOperation(permitted) {
    const operation = { epoch: generation, context: classProjection };
    classOperation = operation;
    ++dataEpoch;
    operation.active = () => classOperation === operation && current(operation.epoch) && classHome() &&
      sameClassContext(operation.context, classProjection) && permitted();
    return operation;
  }
  async function postClassCommand(name, payload, operation, commandId = crypto.randomUUID()) {
    const response = await request(`/api/commands/${name}`, { method: 'POST', headers: {
      'Content-Type': 'application/json', 'X-Command-Id': commandId
    }, body: JSON.stringify(payload) }, operation.epoch, { inScope: operation.active });
    const result = await json(response);
    if (!operation.active() || !sameClassContext(operation.context, result)) throw stale();
    return result;
  }
  function selectClass(scope, snapshot, result = classProjection) {
    if (!app.rollCall.isPending(snapshot)) throw new Error('Lista no disponible.');
    const editor = { scope, continued: false };
    editor.rollCall = app.rollCall.create({ snapshot, students: result.students, confirmBulk: warning => window.confirm(warning),
      submitMarks: async marks => {
        const operation = classOperation;
        if (!operation?.active()) throw stale();
        const confirmed = await postClassCommand('academic-roll-call-confirm', { ...scope, marks }, operation);
        operation.result = confirmed;
        return app.p0.classOccurrence(confirmed, scope)?.rollCall;
      } });
    classEditor = editor;
  }
  async function openClass({ group, sessionId, date, mode }) {
    if (busy || classOperation) return;
    const scope = app.p0.attendanceScope({ group, id: sessionId, date });
    const row = projectedClass(scope);
    if (!row || (classEditor && row === projectedClass(classEditor.scope))) return;
    if (mode === 'drafts' && app.classIncidents && app.rollCall.isConfirmed(row.rollCall) && !app.state.academic.dayClosed) {
      classEditor = { scope, continued: true, draft: app.classIncidents.create(row.rollCall.roster),
        rollCall: app.rollCall.create({ snapshot: row.rollCall, students: classProjection.students }) };
      app.refresh();
      document.getElementById?.('class-continuity-title')?.focus();
      return;
    }
    if (!mode || classMode(row) !== mode) return;
    if (mode === 'resume') {
      selectClass(scope, row.rollCall); app.refresh(); document.getElementById?.('class-step-title')?.focus(); return;
    }
    const operation = createClassOperation(() => projectedClass(scope)?.startClassAvailable === true);
    app.refresh();
    try {
      const result = await postClassCommand('academic-class-start', scope, operation);
      if (!operation.active()) return;
      const started = app.p0.classOccurrence(result, scope);
      if (started?.startClassAvailable === true) throw new Error('La clase no ha empezado.');
      selectClass(scope, started?.rollCall, result);
      ++dataEpoch;
      replaceBootstrap(result);
      classOperation = null;
      app.refresh(); document.getElementById?.('class-step-title')?.focus();
    } catch (_) {
      if (operation.active()) app.toast('No se pudo empezar la clase. Actualiza el horario e inténtalo de nuevo.', 'error');
    } finally {
      if (classOperation === operation) { classOperation = null; if (classHome()) app.refresh(); }
    }
  }
  async function actOnClass(action) {
    const editor = classEditor;
    if (busy || classOperation || !editor || editor.continued ||
        !editor.rollCall.matchesSnapshot(projectedClass(editor.scope)?.rollCall)) return;
    const { rollCall } = editor;
    if (action === 'fill' && app.rollCallA) {
      rollCall.fillUnmarked();
      app.refresh();
      document.querySelector('[data-roll-call="save"]')?.focus();
    } else if (action === 'toggle') {
      rollCall.togglePresent(); app.refresh();
      document.querySelector('[data-roll-call="toggle"]')?.focus();
    } else if (action === 'continue' && rollCall.readyToContinue()) {
      editor.continued = true;
      if (app.classIncidents) editor.draft = app.classIncidents.create(projectedClass(editor.scope).rollCall.roster);
      app.refresh(); document.getElementById?.('class-continuity-title')?.focus();
    } else if (action === 'save' && rollCall.canSave()) {
      const operation = createClassOperation(() => classEditor === editor && !!projectedClass(editor.scope));
      const saving = rollCall.save(operation.active);
      app.refresh();
      try {
        if (await saving && operation.active()) {
          ++dataEpoch;
          replaceBootstrap(operation.result);
        }
      } finally {
        if (classOperation === operation) classOperation = null;
        if (classHome() && classEditor === editor) {
          app.refresh();
          document.querySelector(`[data-roll-call="${rollCall.readyToContinue() ? 'continue' : 'save'}"]`)?.focus();
        }
      }
    }
  }
  if (app.p0 && app.rollCall && app.classContinuity) {
    app.classClose?.bind(async (scope, fields, id) => {
      const ready = () => projectedClass(scope)?.rollCall?.readyToContinue === true && !app.state.academic.dayClosed;
      if (busy || classOperation || !ready()) return;
      const operation = createClassOperation(ready);
      app.refresh();
      try {
        const result = await postClassCommand('academic-close', { ...scope, ...fields }, operation, id);
        app.classClose.verify(result, scope, fields);
        if (classEditor?.scope.sessionId === scope.sessionId) classEditor = null;
        ++dataEpoch;
        classOperation = null;
        replaceBootstrap(result);
        app.refresh();
        document.querySelectorAll('[data-closed-session]').forEach(card => {
          if (card.dataset.closedSession === scope.sessionId) card.focus();
        });
      } catch (error) {
        if (operation.active()) app.toast(error.message, 'error');
      } finally {
        if (classOperation === operation) {
          classOperation = null;
          if (classHome()) app.refresh();
        }
      }
    });
    app.lessonCommand = async (action,fields,scope,id) => {
      const lookup = action==='academic-reopen' ? reopenable : projectedClass;
      const row = lookup(scope);
      if (busy || classOperation || !row || row.teacherId !== app.user()?.id ||
          !['academic-progress','academic-close','academic-reopen'].includes(action)) throw stale();
      const operation = createClassOperation(() => !!lookup(scope));
      try {
        const result = await postClassCommand(action,{...fields,...scope},operation,id);
        if (!operation.active()) throw stale();
        ++dataEpoch;
        replaceBootstrap(result);
        return result;
      } finally {
        if (classOperation === operation) classOperation = null;
      }
    };
    Object.assign(app, { openClass, openHomeClass, classStartControl, renderClassStep,
      markHomeClock: markTeacherDay, classNavigation: () => {
      app.during?.reset();
      classOperation = null;
      app.classClose?.reset();
      if (classEditor?.draft) classEditor = null;
    } });
    document.addEventListener('click', event => {
      const button = event.target.closest('[data-roll-call]');
      if (button && !button.disabled) actOnClass(button.dataset.rollCall);
      const mark = event.target.closest('[data-lista-row][data-lista-code]');
      const editor = classEditor;
      if (!app.rollCallA || !mark || mark.disabled || busy || classOperation || !editor || editor.continued ||
          !editor.rollCall.matchesSnapshot(projectedClass(editor.scope)?.rollCall)) return;
      const { listaRow, listaCode } = mark.dataset;
      if (!/^\d+$/.test(listaRow) || !/^[PFRS]$/.test(listaCode)) return;
      editor.rollCall.setStatus(Number(listaRow), mark.getAttribute('aria-pressed') === 'true' ? '' : listaCode);
      app.refresh();
      document.querySelectorAll('[data-lista-row][data-lista-code]').forEach(control => {
        if (control.dataset.listaRow === listaRow && control.dataset.listaCode === listaCode) control.focus();
      });
    });
    document.addEventListener('change', event => {
      const { rollCallRow } = event.target.dataset || {};
      const editor = classEditor;
      if (busy || classOperation || !editor || editor.continued || !projectedClass(editor.scope) || !/^\d+$/.test(rollCallRow ?? '')) return;
      editor.rollCall.setStatus(Number(rollCallRow), event.target.value);
      app.refresh();
      document.querySelector(`[data-roll-call-row="${rollCallRow}"]`)?.focus();
    });
  }
  if (app.classIncidents) {
    const repaintDraft = id => {
      if (!id) return;
      app.refresh();
      document.getElementById(id)?.focus();
    };
    for (const kind of ['input','change','click']) document.addEventListener(kind,event => {
      if (!app.during || busy || classOperation || !classHome()) return;
      const button = kind==='click' && event.target.closest('[data-lesson-summary]');
      if (button) return app.during.openClosed(app.state.academic.sessions.find(row =>
        row.id===button.dataset.lessonSummary && row.canReopen && row.teacherId===app.user()?.id));
      const draft = activeClassDraft();
      if (draft && event.target.closest('.durante-c')) app.during.handle(event,draft,saveDraft);
    });
    async function saveDraft(individual) {
      const draft = activeClassDraft();
      if (busy || classOperation || !draft) return;
      const editor = classEditor;
      const attempt = individual ? draft.beginIncident() : draft.beginDisruption(projectedClass(editor.scope).disruptionDrafts);
      if (!attempt) return repaintDraft(individual ? 'draft-incident-error' : 'draft-disruption-error');
      const operation = createClassOperation(() => activeClassDraft() === draft);
      const revision = dataEpoch;
      app.refresh();
      let saved = false;
      try {
        const result = await postClassCommand(individual ? app.classIncidents.incidentCommand : app.classIncidents.disruptionCommand,
          { ...editor.scope, ...attempt.fields }, operation, attempt.id);
        const row = app.p0.classOccurrence(result, editor.scope);
        if (operation.active() && revision === dataEpoch && editor.rollCall.matchesSnapshot(row?.rollCall) &&
            (individual ? draft.confirmsIncident(row.incidentDrafts) : draft.confirmsDisruption(row.disruptionDrafts))) {
          ++dataEpoch;
          replaceBootstrap(result);
          saved = true;
        }
      } catch (_) {
        // An unconfirmed write is not a success; only the same active draft can show the error.
      } finally {
        if (classOperation === operation) classOperation = null;
        if (activeClassDraft() === draft) repaintDraft(individual ? draft.finishIncident(saved) : draft.finishDisruption(saved));
      }
    }
    document.addEventListener('click', event => {
      const action = event.target.closest('#class-incidents [data-incident-add]')?.dataset.incidentAdd;
      if (action === 'incident') saveDraft(true);
      if (event.target.closest('#class-disruptions [data-disruption-save]')) saveDraft(false);
    });
    for (const kind of ['change', 'input']) document.addEventListener(kind, event => {
      const field = event.target.dataset?.incidentField;
      if (typeof field !== 'string' || field.endsWith('-description') !== (kind === 'input')) return;
      const block = field === 'disruption' || field === 'disruption-description' ? '#class-disruptions' : '#class-incidents';
      if (event.target.closest(block)) repaintDraft(activeClassDraft()?.update(field, event.target.value, event.target.checked));
    });
  }
  let clockView = null, clockRetry = false, clockRequest = null;
  function resetTeacherClock() { clockView = null; clockRetry = false; clockRequest = null; }
  function clockEndpoint(actor, capabilities) {
    if (!app.p0 || !app.teacherDay || ending) return null;
    if (capabilities?.teacherDay === true && ['teacher', 'tutor'].includes(actor?.role)) return '/api/teacher-clock';
    if (capabilities?.teacherDayDemo === true && actor?.id === 'u-teacher' && actor.role === 'teacher' && actor.group === '3A') {
      return '/api/teacher-clock/demo';
    }
    return null;
  }
  const clockHome = () => window.location.hash === '#home';
  const clockPresentation = () => ({ view: clockView, retry: clockRetry, busy: !!clockRequest?.action });
  function refreshTeacherClock() {
    if (clockRequest) return;
    return exchangeTeacherClock();
  }
  function markTeacherDay(action) {
    if (clockRequest?.action || !clockView || clockView.exit || action !== (clockView.entry ? 'out' : 'in')) return;
    return exchangeTeacherClock(action);
  }
  async function exchangeTeacherClock(action) {
    const endpoint = clockEndpoint(app.user(), app.capabilities);
    if (!endpoint || !clockHome()) return;
    const epoch = generation, operation = { action };
    const previous = JSON.stringify(clockPresentation());
    clockRequest = operation;
    const inScope = () => clockRequest === operation && clockEndpoint(app.user(), app.capabilities) === endpoint;
    if (action) app.refresh();
    let message;
    try {
      const options = action ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) } : { cache: 'no-store' };
      const response = await request(endpoint, options, epoch, { inScope });
      if (!inScope()) return;
      const status = response.status;
      const codes = status === 200 ? (action ? ['saved', 'unchanged'] : ['ok'])
        : (action && status === 409 ? ['entry-required', 'clock-regressed'] : []);
      const body = codes.length ? await response.json() : null;
      if (!inScope()) return;
      clockView = app.teacherDay.parseClockView(body, codes, endpoint === '/api/teacher-clock');
      clockRetry = status === 503;
      if (action && status === 200 && clockView) message = [clockView.code === 'saved' ? 'Fichaje guardado.' : 'El fichaje ya estaba guardado.'];
      else if (action) message = [clockView?.code === 'entry-required' ? 'Registra la entrada antes de la salida.'
        : clockView?.code === 'clock-regressed' ? 'La hora del servidor es anterior a la entrada. Vuelve a intentarlo.' : 'No se pudo guardar el fichaje.', 'error'];
    } catch (_) {
      if (!inScope()) return;
      clockView = null; clockRetry = true;
      if (action) message = ['No se pudo guardar el fichaje.', 'error'];
    } finally {
      if (inScope()) {
        clockRequest = null;
        if (clockHome()) {
          if (action || previous !== JSON.stringify(clockPresentation())) app.refresh();
          if (message) app.toast(...message);
        }
      }
    }
  }
  let discovery = 0;
  let publicRevision;
  let practiceCheck = 0;
  async function syncPractice(response, epoch, revision, check) {
    const result = await json(response);
    if (!current(epoch) || revision !== dataEpoch || check !== practiceCheck ||
        !sameInboxScope(app.user(), result?.user)) return;
    const options = app.capabilities.demoOptions;
    const next = result.capabilities?.demoOptions;
    if (!options || !next || !Object.keys(options).some(key=>options[key]!==next[key])) return;
    if (classOperation) return;
    const practice = next.practice;
    // La retirada prevalece sobre el foco en el editor. El perfil conserva sus cambios sin guardar.
    dataEpoch++;
    applyCapabilities(result.capabilities);
    const editor = ['#practice-users', '#demo-subjects'].includes(window.location.hash);
    if (!editor && app.hasPendingEdits?.()) return;
    app.refresh();
    if (editor && !practice) document.getElementById('contenido')?.focus({ preventScroll: true });
  }
  if (app.portada) {
    // Solo se vuelve a crear el selector si ha cambiado la configuración pública.
    const sync = async () => {
      if (document.hidden || busy || ending || !app.demoSettings) return;
      if (!app.user()) return configureLogin(true);
      if (!app.capabilities.demoOptions) return;
      const epoch = generation;
      const revision = dataEpoch;
      const check = ++practiceCheck;
      try {
        const response = await request('/api/bootstrap', {cache:'no-store'}, epoch);
        if (response?.ok) await syncPractice(response, epoch, revision, check);
        if (!response && current(epoch+1) && !app.user()) await configureLogin();
      } catch { /* La desconexión de red se gestiona en el canal de avisos. */ }
    };
    window.setInterval(sync,5000);
    document.addEventListener('visibilitychange',sync);
    window.addEventListener('pageshow',event=>{ if (event.persisted) void sync(); });
  }
  async function configureLogin(poll=false) {
    const id = ++discovery;
    let data = null;
    try {
      const response = await fetch('/api/auth/demo', { credentials: 'same-origin', cache: 'no-store' });
      if (response.ok) data = await response.json();
    } catch (_) { /* Sin confirmación se conserva solo el formulario manual. */ }
    if (id !== discovery || (poll && app.user())) return;
    const signature=JSON.stringify([data?.enabled,data?.revision,data?.users]);
    if (poll && publicRevision===signature) return;
    publicRevision=signature;
    app.setDemoLogin(data);
  }
  if (app.portada) {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !app.user() && !busy && !ending && document.querySelector('[data-demo-login]')) {
        void configureLogin();
      }
    });
  }
  async function login(form) {
    if (busy || ending) return;
    invalidate(); stopEvents(); const epoch = generation;
    busy = true;
    let authenticated = false;
    try {
      const fields = form instanceof FormData ? form : new FormData(form);
      const response = await request('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ username: fields.get('username'), password: fields.get('password') }) });
      if (response.status === 401) throw new Error('Usuario o contraseña incorrectos. Revísalos e inténtalo de nuevo.');
      await json(response); if (!current(epoch)) return; await renewCsrf(epoch); await bootstrap(true); if (!current(epoch) || !app.user()) return; startEvents(); authenticated = true; app.toast('Sesión iniciada.');
    } catch (error) { if (current(epoch)) app.toast(error.message, 'error'); }
    finally {
      busy = false;
      if (authenticated) { app.refresh(); if (app.p0) document.getElementById?.('contenido')?.focus(); }
    }
  }
  async function command(name, element) {
    const appointment = appointmentCommands.has(name);
    if (busy || (app.p0 && !appointment && !p0Commands.has(name))) return;
    if (appointment && app.familyAppointmentsAvailable?.() !== true) return;
    const epoch = generation; ++dataEpoch;
    const focus = name === 'profile-update' ? '' : document.activeElement?.id;
    busy = true; app.setBusy(true);
    const actorAtStart = app.user()?.id;
    try {
      let fields = name === 'profile-update' ? app.prepareProfileUpdate?.(element) : element.tagName === 'FORM' ? Object.fromEntries(new FormData(element).entries()) : { ...(element.dataset || {}) };
      if (!fields) return;
      if (name === 'profile-update') app.setProfileSaving?.(true);
      if (element.dataset?.id && !fields.id && !fields.sessionId) fields.id = element.dataset.id;
      delete fields.action;
      if (app.p0 && !appointment && name !== 'profile-update') fields = app.p0.payload(name, fields);
      if (!fields) return app.toast('Acción no disponible para esta sesión.', 'error');
      const response = await request(`/api/commands/${encodeURIComponent(name)}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Command-Id': crypto.randomUUID() }, body: JSON.stringify(fields) });
      const result = await json(response); if (!current(epoch) || app.user()?.id !== actorAtStart) return; if (name === 'profile-update' && app.user()?.id !== actorAtStart) return; if (name === 'profile-update') app.profileSaved?.(); if (!result?.user || result.user.id !== actorAtStart) throw new Error('El servidor no confirmó el resultado de esta sesión.');
      replaceBootstrap(result); app.toast(name === 'profile-update' ? 'Perfil guardado.' : 'Cambios guardados.');
      busy = false; app.setBusy(false); app.refresh(); if (focus) document.getElementById?.(focus)?.focus();
    } catch (error) { if (!current(epoch)) return; app.toast(error.message, 'error'); if (name === 'profile-update' && app.user()?.id === actorAtStart) app.profileSaveFailed?.(error.message); }
    finally { busy = false; app.setBusy(false); if (name === 'profile-update') app.setProfileSaving?.(false); }
  }
  async function readFamilyAttendance() {
    if (!app.p0.canReadFamilyAttendance() || busy) return;
    const epoch = generation, revision = ++dataEpoch, actorId = app.user().id;
    const stillCurrent = () => current(epoch) && revision === dataEpoch && app.user()?.id === actorId && app.user()?.role === 'family';
    busy = true;
    app.p0.showFamily('Consultando asistencia…', []); app.refresh();
    try {
      // Bootstrap projects only currently authorized rows; the family actor has no pupil or group identifiers.
      const response = await request('/api/bootstrap', {cache:'no-store'}, epoch);
      if (response?.status === 403) {
        if (stillCurrent()) app.setCapabilities({...app.capabilities, familyAttendanceRead:false});
        return;
      }
      const result = await json(response);
      if (!stillCurrent()) return;
      if (result?.user?.id !== actorId || result.user.role !== 'family') throw new Error('Respuesta ajena a la sesión.');
      const granted = result.capabilities?.familyAttendanceRead === true;
      const rows = granted ? result.state?.family?.attendance : null;
      // replaceBootstrap strips attendance from the shared state: only this current view can display it.
      replaceBootstrap(result);
      if (!granted) return;
      if (!Array.isArray(rows) || !rows.every(row => row && ['sessionId','date','subject','status'].every(key => typeof row[key] === 'string'))) throw new Error('Respuesta de asistencia no disponible.');
      app.p0.showFamily(rows.length ? 'Consulta actualizada.' : 'No hay registros para mostrar.', rows);
    } catch (_) { if (stillCurrent()) app.p0.showFamily('No se pudo consultar la asistencia. Inténtalo de nuevo.', []); }
    finally { busy = false; if (stillCurrent()) { app.refresh(); (document.getElementById?.('p0-consult') || document.getElementById?.('contenido'))?.focus(); } }
  }
  async function refreshInbox() {
    const actor = app.user();
    if (!app.canUseInbox(actor)) return;
    const epoch = generation, revision = ++inboxRevision;
    const stillCurrent = () => current(epoch) && revision === inboxRevision && app.canUseInbox() && sameInboxScope(actor, app.user());
    let response;
    try {
      response = await request('/api/notifications', {}, epoch, { inScope: stillCurrent });
      const result = await json(response);
      if (!Array.isArray(result)) throw new Error('Respuesta de avisos no disponible.');
      if (!stillCurrent()) return;
      app.setInbox(result);
    } catch (error) {
      if (!stillCurrent()) return;
      if (response?.status === 403) app.setInbox([]);
      app.setInboxUnavailable(error.message);
    }
    app.refreshInboxView();
  }
  async function markRead(id) {
    const actor = app.user();
    if (!app.canUseInbox(actor)) return;
    const epoch = generation;
    const inScope = () => current(epoch) && app.canUseInbox() && sameInboxScope(actor, app.user());
    try { await json(await request(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' }, epoch, { inScope })); if (inScope()) await refreshInbox(); if (inScope()) app.refresh(); }
    catch (error) { if (inScope()) app.toast(error.message, 'error'); }
  }
  // A transport warning must not replace the focused control or an unsaved form.
  function updateConnectionNote(message) {
    connection = message;
    const note = document.querySelector('#contenido > .demo-note');
    const home = note?.hasAttribute?.('data-home-connection');
    if (home) note.hidden = message === connectedNote;
    const text = home ? message : 'Sistema conectado · ' + message;
    if (note && note.textContent !== text) {
      note.setAttribute('aria-live', 'polite');
      note.textContent = text;
    }
  }
  function startEvents(loadInbox = true) {
    stopEvents();
    const epoch = generation;
    let streamReady = false;
    const refreshOffers = () => {
      app.coverageDemo?.refreshConnected();
      app.profesorA?.refreshOffers();
    };
    if (app.canUseInbox()) {
      const actor = app.user();
      if (loadInbox) refreshInbox();
      const events = stream = new EventSource('/api/notifications/stream');
      const active = () => current(epoch) && !ending && stream === events && app.canUseInbox() && sameInboxScope(actor, app.user());
      let interrupted = false;
      events.addEventListener('open', () => {
        if (!active()) return;
        streamReady = true;
        if (interrupted && connection === interruptedNote) updateConnectionNote(connectedNote);
        if (interrupted) refreshOffers();
        interrupted = false;
      });
      events.addEventListener('notification', () => {
        if (!active()) return;
        refreshInbox();
        bootstrap().then(() => { if (active()) refreshOffers(); }).catch(() => {});
      });
      events.onerror = () => {
        if (!active()) return;
        streamReady = false;
        interrupted = true;
        updateConnectionNote(interruptedNote);
      };
    }
    refreshTimer = setInterval(() => {
      if (!current(epoch) || ending || document.visibilityState !== 'visible') return;
      bootstrap().then(() => {
        if (current(epoch) && !ending && !streamReady) refreshOffers();
      }).catch(() => {
        if (!current(epoch)) return;
        updateConnectionNote('Sin conexión · mostrando la última información recibida');
      });
      refreshInbox();
    }, 10000);
  }
  function stopEvents() { if (stream) stream.close(); stream = null; if (refreshTimer) clearInterval(refreshTimer); refreshTimer = null; }
  async function logout() {
    if (ending) return;
    ending = true; app.setBusy(true);
    const priorToken = csrf;
    const restricted = appointmentsOnly();
    invalidate(); csrf = priorToken;
    const epoch = generation;
    stopEvents(); app.connectedLogout();
    if (app.portada) { publicRevision=undefined; app.setDemoLogin(null); }
    try {
      await json(await request('/api/auth/logout', { method: 'POST' }, epoch));
      // A restored appointments-only session cannot discover demo accounts until it signs out.
      if ((restricted || app.portada) && current(epoch)) await configureLogin();
    }
    catch (_) { if (current(epoch)) app.toast('No se pudo confirmar el cierre en el servidor.', 'error'); }
    finally { ending = false; if (current(epoch)) csrf = null; app.setBusy(false); app.refresh(); }

  }
  if (app.p0) {
    app.p0ReadAttendance = readFamilyAttendance;
    app.p0Busy = () => busy;
    document.addEventListener('visibilitychange', () => {
      if (app.user()?.role !== 'family') return;
      app.p0.reset();
      if (window.location.hash === '#family' && app.familyAppointmentsAvailable?.()) app.refreshAppointments();
      else app.refresh();
      if (document.visibilityState === 'visible') bootstrap().catch(() => {});
    });
  }
  function adminTransport(page) {
    const inScope = () => app.isConnected && !ending && practiceAdmin(app.user())
      && (!app.demoSettings || app.capabilities.demoOptions?.practice === true)
      && window.location.hash === '#' + page;
    return async (url, options) => json(await request(url, options, generation, { inScope }));
  }
  app.connectSubjects?.(adminTransport('demo-subjects'));
  app.connectUsers?.(adminTransport('practice-users'));
  app.connectStaff?.(async (url, options) => {
    const actor = app.user();
    const inScope = () => app.isConnected && !ending && actor?.role === 'director'
      && app.user()?.id === actor.id && app.user()?.role === actor.role
      && window.location.hash === '#personal';
    const endpoint = '/api/direccion/personal';
    const record = /^\/api\/direccion\/personal\/(?:u-(?:teacher|tutor|head)|staff-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/;
    const method = options?.method || 'GET';
    const matches = url === endpoint ? ['GET', 'POST'].includes(method)
      : record.test(url) && ['PUT', 'DELETE'].includes(method);
    if (!matches || !inScope()) throw stale();
    return json(await request(url, options, generation, { inScope }));
  });
  app.pdRequest = async (path, body) => {
    const response = await request(`/api/pd/v1/assignments/${path}`, body === undefined ? {cache:'no-store'} : {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body)
    });
    if (!response?.ok) {
      const error = await response?.json().catch(() => null);
      throw Object.assign(new Error(error?.message || 'Programación didáctica no disponible.'), {status:response?.status});
    }
    return response.json();
  };
  if (app.p0 && app.coverageDemo) {
    const inScope = role => {
      if (!app.isConnected || ending || window.location.hash !== '#home') return false;
      const actor = app.user();
      return role === 'head' ? actor?.role === 'head' && app.capabilities.coverageIssuer === true
        : role === 'recipient' && ['teacher', 'tutor'].includes(actor?.role) && app.capabilities.coverageRecipient === true;
    };
    app.coverageTransport = {
      async read(role) {
        if (!inScope(role)) return { status: 403 };
        const epoch = generation, revision = ++coverageRevision;
        const active = () => current(epoch) && revision === coverageRevision && inScope(role);
        coverageGrant = null;
        const response = await request(role === 'head' ? '/api/academic/coverage-offers/issued' : '/api/academic/coverage-offers', { cache: 'no-store' }, epoch);
        if (!response) return { status: 401 };
        if (response.status !== 200 || !active()) return { status: active() ? response.status : 403 };
        const body = await json(response);
        if (!active()) return { status: 403 };
        if (Array.isArray(body?.offers)) {
          const proposals = new Map();
          if (role === 'head' && Array.isArray(body.sessions)) {
            for (const row of body.sessions) {
              if (typeof row?.id === 'string' && ['AVAILABLE', 'CONSULT'].includes(row.status) && Array.isArray(row.candidates)) {
                proposals.set(row.id, new Set(row.candidates.map(item => item?.proposalId).filter(id => typeof id === 'string' && id)));
              }
            }
          }
          coverageGrant = { role, epoch, proposals, pending: new Set(body.offers.filter(row => row?.status === 'PENDING').map(row => row.id)) };
        }
        return { status: 200, body };
      },
      async plan(action, payload) {
        if (!inScope('head') || !['preview', 'apply'].includes(action)) return { status: 403 };
        if (busy) return { status: 409 };
        const actorId = app.user().id, epoch = generation;
        const inScopePlan = () => current(epoch) && app.user()?.id === actorId && inScope('head');
        if (action === 'apply') dataEpoch++;
        const response = await request('/api/academic/coverage-planning/' + action, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
        }, epoch, { inScope: inScopePlan });
        if (!response || !inScopePlan()) return { status: 403 };
        if (response.status !== 200 || action === 'apply') return { status: response.status };
        const body = await json(response);
        return inScopePlan() ? { status: 200, body } : { status: 403 };
      },
      async write(role, payload) {
        const grant = coverageGrant;
        if (!grant || grant.role !== role || !inScope(role) || !current(grant.epoch)) return 403;
        if (busy) return 409;
        const isHead = role === 'head';
        const fields = isHead ? { sessionId: payload?.sessionId, proposalId: payload?.proposalId }
          : { offerId: payload?.offerId, decision: payload?.decision };
        if (isHead ? !grant.proposals.get(fields.sessionId)?.has(fields.proposalId)
          : !grant.pending.has(fields.offerId) || !['ACCEPTED', 'REJECTED'].includes(fields.decision)) return 403;
        const epoch = grant.epoch, actorId = app.user().id;
        const active = () => current(epoch) && app.user()?.id === actorId && inScope(role);
        const command = isHead ? 'academic-coverage-offer' : 'academic-coverage-respond';
        const operation = coverageWrite = {};
        busy = true;
        app.setBusy(true);
        dataEpoch++;
        try {
          const response = await request(`/api/commands/${command}`, {
            method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Command-Id': crypto.randomUUID() }, body: JSON.stringify(fields)
          }, epoch);
          if (!response) return 401;
          if (!active()) return 403;
          if (response.status !== 200) {
            if (response.status === 403) coverageGrant = null;
            return response.status;
          }
          coverageGrant = null;
          const result = await json(response);
          if (!active()) return 403;
          if (result?.user?.id !== actorId || result.user.role !== app.user()?.role || !result.state) throw stale();
          dataEpoch++;
          replaceBootstrap(result);
          return 200;
        } catch (error) {
          if (coverageWrite === operation) coverageGrant = null;
          throw error;
        } finally {
          if (coverageWrite === operation) {
            coverageWrite = null;
            busy = false;
            app.setBusy(ending);
          }
        }
      }
    };
  }
  async function saveDemo(settings) {
    if (app.user()?.role !== 'admin') throw stale();
    const epoch=generation;
    const response=await request('/api/admin/demo',{method:'POST',
      headers:{'Content-Type':'application/json'},body:JSON.stringify(settings)},epoch);
    if (response?.status===409) throw new Error('Otra sesión guardó cambios. Recarga antes de editar.');
    const saved=await json(response);
    if (!current(epoch) || saved?.version!==settings.version+1) throw stale();
    app.setCapabilities({...app.capabilities,demoSettings:saved});
    return saved;
  }
  app.animationPreference = async enabled => {
    const actor = app.user()?.id;
    const inScope = () => actor && actor === app.user()?.id && !ending;
    const options = enabled === undefined ? {cache:'no-store'} : {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({enabled})
    };
    const data = await json(await request('/api/teacher-clock/animation', options, generation, {inScope}));
    if (!inScope() || data.actor !== actor || typeof data.enabled !== 'boolean') throw stale();
    return data.enabled;
  };
  app.enableConnected({ saveDemo, configureLogin, login, command, markRead, markTeacherDay, refreshTeacherClock,
    clockPresentation, bootstrap, logout, isLoggingOut: () => ending, connection: () => connection,
    connectionHealthy: () => connection === connectedNote,
    busy: () => busy, stopEvents, startEvents, commandNames });
})();
