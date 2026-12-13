(() => {
  'use strict';
  const app = window.Edu;
  const { esc } = app;
  const centerId = 'demo-campus'; // Scope of the agreed P0 fixture, not a group-derived permission.
  const attendanceStatus = [['P','Presente'], ['F','Ausente'], ['R','Tardanza'], ['J','Justificada'], ['S','Se ha ido']];
  const statusLabel = status => status === 'Tardanza' ? 'Retraso' : status;
  const hasDate = row => typeof row.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.date);
  const profiles = [['prof_normal','Profesor normal'], ['prof_tutor','Profesor tutor'], ['prof_jefatura','Profesor jefe de estudios'], ['prof_director','Profesor director'], ['admin','Administrador'], ['fam_normal','Familia'], ['alu_normal','Alumno'], ['fam_tutorias_2','Familia de tutorías 2 (demo)']];
  const list = value => Array.isArray(value) ? value.filter(row => row && typeof row === 'object') : [];
  const fields = values => Object.entries(values).map(([key,value]) => `<input type="hidden" name="${key}" value="${esc(value)}">`).join('');
  const allRoles = ['teacher','tutor','head','director','admin','family','student'];
  const isTeacher = actor => ['teacher','tutor'].includes(actor?.role);
  const nominal = row => typeof row.centerId === 'string' && /^[1-9]\d*$/.test(row.centerId);
  const owns = (row,actor) => row.teacherId === actor?.id && (nominal(row) || row.group === actor.group);
  const sessions = () => list(app.state.academic?.sessions).filter(row => owns(row,app.user()));
  const canReadFamilyAttendance = () => app.user()?.role === 'family' && app.capabilities.appointmentsOnly !== true && app.capabilities.familyAttendanceRead === true;
  const eligible = () => app.user()?.role === 'director' && (app.capabilities.attendanceGrants === true || app.capabilities.familyAttendanceManage === true)
    ? list(app.state.family?.attendanceGrants).filter(row => row.centerId === centerId && row.groupId && row.studentId && row.familyId && typeof (row.granted ?? row.active) === 'boolean' && Number.isSafeInteger(row.version) && row.version >= 0) : [];
  const granted = row => (row.granted ?? row.active) === true;
  let result = {message:'', rows:[]};
  const reset = () => { result = {message:'', rows:[]}; };
  const busy = () => app.p0Busy?.() ? ' disabled' : '';
  const table = (caption,headers,rows) => `<div class="table-wrap" role="region" aria-label="${esc(caption)}" tabindex="0"><table><caption>${esc(caption)}</caption><thead><tr>${headers.map(text=>`<th scope="col">${text}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
  const notice = message => `<p class="notice" role="status">${esc(message)}</p>`;
  const agendaViews = [['day', 'Día'], ['week', 'Semana']];
  let agendaActor, agendaRole, agendaView = 'day';
  const canShowAgenda = actor => app.isConnected && isTeacher(actor) && app.capabilities.appointmentsOnly !== true;
  const nonempty = value => typeof value === 'string' && value.trim() !== '';

  function civilDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
  }

  function classOccurrence(projection, scope) {
    const actor = projection?.user;
    if (!isTeacher(actor) || !nonempty(actor.id) || projection.capabilities?.appointmentsOnly === true ||
        !nonempty(scope.sessionId) || !nonempty(scope.group) || !civilDate(scope.date)) return null;
    const matches = list(projection.state?.academic?.sessions).filter(row => row.id === scope.sessionId && row.group === scope.group && row.date === scope.date &&
      (row.centerId ?? centerId) === scope.centerId);
    return matches.length === 1 && owns(matches[0], actor) && matches[0].closed === false ? matches[0] : null;
  }

  function basicSession(session) {
    const heading = `<h3>${esc(session.subject || 'Asignatura sin indicar')}</h3><p>${esc(session.time || 'Hora sin indicar')} · ${esc(session.group || 'Grupo sin indicar')} · ${esc(session.room || 'Aula sin indicar')}</p>`;
    return heading + closedFacts(session);
  }

  function closedFacts(session) {
    const actor = app.user();
    if (session.closed !== true || !isTeacher(actor) || !owns(session, actor)) return '';
    const text = value => nonempty(value) ? esc(value) : 'Sin registrar';
    return `<p>Cerrada · solo lectura</p><dl class="workspace">
      <dt>Contenido</dt><dd>${text(session.lesson)}</dd>
      <dt>Deberes</dt><dd>${text(session.homework)}</dd>
    </dl>`;
  }

  function agendaFor(actor) {
    if (agendaActor !== actor.id || agendaRole !== actor.role) {
      agendaActor = actor.id;
      agendaRole = actor.role;
      agendaView = 'day';
    }
    const week = agendaView === 'week';
    const today = civilDate(app.today);
    let assigned = [];
    if (today && nonempty(actor.id)) {
      const start = new Date(today);
      if (week) start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);
      const end = new Date(start);
      end.setUTCDate(end.getUTCDate() + (week ? 7 : 1));
      // The server projection is authoritative; never join sessions to timetable slots.
      assigned = list(app.state.academic?.sessions).filter(session => {
        if (session.teacherId !== actor.id || !nonempty(session.id)) return false;
        const date = civilDate(session.date);
        return date && date >= start && date < end;
      }).sort((a, b) => a.date.localeCompare(b.date) || String(a.time ?? '').localeCompare(String(b.time ?? '')));
    }
    return { assigned, today, week };
  }

  function agendaControls() {
    return `<div class="toolbar" role="group" aria-label="Periodo del horario">${agendaViews.map(([view, label]) =>
      `<button class="button${view === agendaView ? '' : ' secondary'}" type="button" data-action="p0-agenda-view" data-view="${view}" aria-pressed="${view === agendaView}">${label}</button>`
    ).join('')}</div>`;
  }

  function agendaRows({ assigned, today, week }, renderSession) {
    return assigned.length ? `<ol class="home-agenda">${assigned.map(session => `<li><time datetime="${esc(session.date)}">${esc(session.date)}</time><div>${renderSession(session)}${session.unavailableReason ? notice(session.unavailableReason) : ''}${app.classStartControl?.(session) || ''}</div></li>`).join('')}</ol>` :
      notice(today ? `No hay sesiones fechadas disponibles para ${week ? 'esta semana' : 'este día'}.` : 'No se dispone de una fecha de referencia para consultar el horario.');
  }

  function renderAgenda(actor, renderSession = basicSession) {
    if (!canShowAgenda(actor)) return '';
    const agenda = agendaFor(actor);
    return `<section class="card" aria-labelledby="p0-agenda-title"><h2 id="p0-agenda-title">Horario efectivo</h2>${agendaControls()}<p class="muted">${app.capabilities.teacherDay === true ? 'Sesiones asignadas según el horario del centro.' : 'Solo se muestran tus sesiones fechadas disponibles; no es el horario completo.'}</p>${agendaRows(agenda, renderSession)}</section>`;
  }

  function mountHomeAgenda(host, actor) {
    if (!canShowAgenda(actor)) return;
    const section = host.querySelector('[aria-labelledby="jor-t"]');
    const heading = section?.querySelector('#jor-t');
    const controls = section?.querySelector('[data-profesor-schedule-controls]');
    if (!heading || !controls) return;
    section.id = 'p0-agenda-title';
    const agenda = agendaFor(actor);
    controls.innerHTML = agendaControls();
    if (agenda.week) {
      heading.textContent = 'Tu jornada de la semana';
      for (const child of [...section.children]) {
        if (!child.contains(heading)) child.remove();
      }
      section.insertAdjacentHTML('beforeend', agendaRows(agenda, basicSession));
      return;
    }
    const rows = new Map(agenda.assigned.map(session =>
      [JSON.stringify([session.id, session.group, session.date]), session]));
    for (const item of section.querySelectorAll('[data-home-session]')) {
      const session = rows.get(JSON.stringify([item.dataset.homeSession, item.dataset.group, item.dataset.date]));
      if (!session) continue;
      const body = item.querySelector('.fc > div');
      if (!body) continue;
      const facts = closedFacts(session);
      if (facts) body.insertAdjacentHTML('beforeend', `<details><summary>Ver ficha de sesión</summary>${facts}</details>`);
      body.insertAdjacentHTML('beforeend', app.classStartControl?.(session) || '');
    }
  }

  function selectAgendaView(button) {
    const view = button.dataset.view;
    if (window.location.hash !== '#home' || !canShowAgenda(app.user()) || !agendaViews.some(([key]) => key === view)) return;
    agendaView = view;
    app.refresh();
    document.querySelector(`[data-action="p0-agenda-view"][data-view="${view}"]`)?.focus();
  }

  function teacher() {
    const assigned = sessions();
    return assigned.length ? assigned.map((item,sessionIndex) => `<section class="card p0-teacher-session"><h2>${esc(item.subject || 'Sesión')} · ${esc(item.time || '')}</h2>${hasDate(item) ? `<p>Fecha: <time datetime="${esc(item.date)}">${esc(item.date)}</time></p>` : ''}<p>${item.closed ? 'Cerrada · solo lectura' : 'Pendiente de cierre'}</p>${table(`Asistencia · ${item.subject || 'Sesión'}${item.time ? ` · ${item.time}` : ''}`, ['Estudiante','Estado registrado','Cambio'], list(item.attendance).map((entry,index) => {
      const name = app.students.find(student => student.id === entry.studentId)?.name || 'Estudiante';
      const id = `p0-save-${sessionIndex}-${index}`;
      return `<tr><th scope="row">${esc(name)}</th><td>${esc(statusLabel(entry.status))}</td><td>${item.closed || nominal(item) ? 'Solo lectura' : !hasDate(item) ? 'Fecha de sesión no disponible' : `<form data-action="academic-attendance" class="form-grid">${fields({centerId,group:item.group,sessionId:item.id,studentId:entry.studentId,date:item.date})}<label class="field">Estado de ${esc(name)}<select name="status" required>${attendanceStatus.filter(([key,status])=>key!=='S' || status===entry.status).map(([key,status])=>`<option value="${status}"${status === entry.status ? ' selected' : ''}>${key} · ${statusLabel(status)}</option>`).join('')}</select></label><button id="${id}" class="button" type="submit" aria-label="Guardar asistencia de ${esc(name)}"${busy()}>Guardar asistencia</button></form>`}</td></tr>`;
    }).join('') || '<tr><td colspan="3">No hay alumnado en la sesión.</td></tr>')}</section>`).join('') : notice('No hay sesiones asignadas disponibles.');
  }
  function family() {
    if (!canReadFamilyAttendance()) return notice('No tienes acceso a la asistencia desde esta sesión.');
    return `<section class="card"><p>Consulta de asistencia autorizada para esta sesión. El servidor comprueba el acceso en cada consulta.</p><form data-action="p0-family-read"><button id="p0-consult" class="button" type="submit"${busy()}>Consultar asistencia</button></form>${result.message ? notice(result.message) : ''}${result.rows.length ? table('Asistencia autorizada',['Fecha','Asignatura','Estado'],result.rows.map(row=>`<tr><td>${esc(row.date)}</td><th scope="row">${esc(row.subject)}</th><td>${esc(statusLabel(row.status))}</td></tr>`).join('')) : ''}</section>`;
  }
  function familyHomework(actor) {
    if (!app.isConnected || actor.role !== 'family' || app.capabilities.familyHomeworkRead !== true) return '';
    // daySummary contains only closed, published sessions authorized by the server.
    const rows = list(app.state.family?.daySummary).filter(row => civilDate(row.date) && nonempty(row.subject));
    const text = (value, empty) => nonempty(value) ? esc(value) : empty;
    return `<section class="card area-family workspace" aria-labelledby="p0-homework-title">
      <h2 id="p0-homework-title">Contenido y deberes</h2>
      ${rows.length ? `<ol class="home-agenda">${rows.map(row => `<li>
        <time datetime="${esc(row.date)}">${esc(row.date)}</time>
        <div><h3>${esc(row.subject)}</h3><dl>
          <dt>Contenido</dt><dd>${text(row.covered, 'Sin contenido publicado.')}</dd>
          <dt>Deberes</dt><dd>${text(row.homework, 'Sin deberes publicados.')}</dd>
        </dl></div></li>`).join('')}</ol>` : notice('Todavía no hay contenido ni deberes publicados.')}</section>`;
  }

  const canManageHomework = () => app.isConnected && app.user()?.role === 'director' &&
    app.capabilities.appointmentsOnly !== true && app.capabilities.familyHomeworkManage === true;
  const homeworkGrants = () => canManageHomework()
    ? list(app.state.family?.homeworkGrants).filter(row => row.category === 'C06' &&
      [row.centerId, row.groupId, row.studentId, row.familyId].every(nonempty) &&
      typeof (row.granted ?? row.active) === 'boolean' && Number.isSafeInteger(row.version) && row.version >= 0)
    : [];

  function directionHomework() {
    if (!canManageHomework()) return '';
    const rows = homeworkGrants();
    return `<section class="card workspace" aria-labelledby="p0-homework-grants-title">
      <h2 id="p0-homework-grants-title">Autorizaciones de deberes</h2>
      ${rows.length ? `<ul class="home-agenda">${rows.map((row, index) => {
        const active = granted(row);
        const label = active ? 'Retirar acceso a deberes' : 'Conceder acceso a deberes';
        const scope = fields({centerId:row.centerId,group:row.groupId,familyId:row.familyId,studentId:row.studentId,version:row.version});
        return `<li><div>${esc(row.groupId)}</div><div>
          <h3>${esc(row.familyLabel || row.familyId)}</h3>
          <p>Estudiante: ${esc(row.studentLabel || row.studentId)} · ${active ? 'Concedido' : 'No concedido'}</p>
          <form data-action="family-homework-${active ? 'revoke' : 'grant'}">
            ${scope}
            <p><label><input type="checkbox" name="confirmed" value="yes" required> Confirmo: ${label.toLowerCase()}</label></p>
            <p><button class="button" id="p0-homework-grant-${index}" type="submit"${busy()}>${label}</button></p>
          </form></div></li>`;
      }).join('')}</ul>` : notice('No hay vínculos gestionables para deberes en esta sesión.')}</section>`;
  }

  function direction() {
    const rows = eligible();
    if (!rows.length) return notice('No hay vínculos gestionables disponibles en esta sesión.');
    return table('Autorizaciones familiares',['Familia','Estudiante','Grupo','Estado','Acción'],rows.map((row,index)=>{
      const active=granted(row), label=active ? 'Revocar acceso' : 'Conceder acceso';
      return `<tr><th scope="row">${esc(row.familyLabel || row.familyId)}</th><td>${esc(row.studentLabel || row.studentId)}</td><td>${esc(row.groupId)}</td><td>${active ? 'Concedido' : 'No concedido'}</td><td><form data-action="family-attendance-${active ? 'revoke' : 'grant'}" class="form-grid">${fields({centerId:row.centerId,group:row.groupId,familyId:row.familyId,studentId:row.studentId,version:row.version})}<label><input type="checkbox" name="confirmed" value="yes" required> Confirmo: ${label.toLowerCase()}</label><button class="button" id="p0-grant-${index}" type="submit"${busy()}>${label}</button></form></td></tr>`;
    }).join(''));
  }
  function render() {
    const actor=app.user();
    const title=actor?.role==='director' ? (canManageHomework() ? 'Autorizaciones familiares' : 'Autorizar asistencia familiar') : 'Asistencia';
    return `<section class="page p0-attendance" aria-labelledby="p0-title"><h1 id="p0-title">${title}</h1>${isTeacher(actor) ? teacher() : actor?.role === 'family' ? family() : direction() + directionHomework()}</section>`;
  }
  app.register({id:'attendance-p0',title:'Asistencia',area:'academic',roles:['teacher','tutor','family','director'],render,actions:{'p0-family-read':()=>app.p0ReadAttendance?.(), 'p0-agenda-view':selectAgendaView, 'class-start':button=>app.openClass?.(button.dataset)}});
  app.p0 = {
    reset, canReadFamilyAttendance, allRoles, renderAgenda, mountHomeAgenda, classOccurrence,
    attendanceScope: ({ group, id, date }) => {
      const row = list(app.state.academic?.sessions).find(item => item.id === id && item.group === group && item.date === date);
      return { centerId: row?.centerId ?? centerId, group, sessionId: id, date };
    },
    demoOptions(users) { return profiles.filter(([username]) => users.some(user=>user.username===username)); },
    home(actor, welcome = '') {
      if (app.capabilities.appointmentsOnly === true) return `<section class="card"><h1>Hola, ${esc(actor.name)}</h1><p>Esta cuenta sintética solo tiene acceso a tutorías.</p>${app.familyAppointmentsAvailable?.() ? '<a href="#family">Abrir tutorías</a>' : ''}</section>`;
      const open = isTeacher(actor) && Array.isArray(app.state.academic?.sessions) ? `${sessions().filter(row=>!row.closed).length} sesiones pendientes` : 'Sin estado de jornada disponible para este perfil';
      const attendance = canManageHomework() ? 'Gestionar asistencia y deberes' : 'Abrir asistencia';
      const link = ['teacher','tutor','family','director'].includes(actor.role)
        ? `<a href="#attendance-p0">${attendance}</a>` : '';
      const staffCard = actor.role === 'director' && app.canNavigate?.('personal')
        ? `<section class="card stack" aria-labelledby="director-personal-title">
            <h2 id="director-personal-title">Personal del centro</h2>
            <p>Alta, consulta, modificación y baja de profesorado, tutoría y jefatura con revocación inmediata de acceso.</p>
            <div><a class="button" href="#personal" data-director-personal>Gestionar personal</a></div>
          </section>` : '';
      return `<section class="card"><h1>${welcome ? 'Buenos días' : 'Hola'}, ${esc(actor.name)}</h1>${welcome}
        ${actor.role === 'family' ? '' : `<p>Estado de jornada: ${open}.</p>`}${link}
        ${actor.role === 'student' ? '<p>El chat de menores permanece desactivado.</p>' : ''}
        </section>${staffCard}${familyHomework(actor)}${renderAgenda(actor)}${app.calendar?.render(actor) || ''}`;
    },
    showFamily(message,rows) { result={message,rows:list(rows)}; },
    payload(name, values) {
      if (name==='academic-attendance') {
        if (!isTeacher(app.user()) || values.centerId!==centerId || !attendanceStatus.some(([,status])=>status===values.status) || !sessions().some(row=>!nominal(row) && !row.closed && row.id===values.sessionId && row.group===values.group && hasDate(row) && row.date===values.date && list(row.attendance).some(entry=>entry.studentId===values.studentId))) return null;
        const {group,sessionId,studentId,status,date}=values;
        return {centerId,group,sessionId,studentId,status,date};
      }
      const homework = name === 'family-homework-grant' || name === 'family-homework-revoke';
      if (!homework && name !== 'family-attendance-grant' && name !== 'family-attendance-revoke') return values;
      const revoke = name === 'family-homework-revoke' || name === 'family-attendance-revoke';
      const row = (homework ? homeworkGrants() : eligible()).find(item=>item.familyId===values.familyId && item.studentId===values.studentId && item.centerId===values.centerId && item.groupId===values.group && String(item.version)===values.version && granted(item)===revoke);
      return row && values.confirmed==='yes' ? {centerId:row.centerId,group:row.groupId,familyId:row.familyId,studentId:row.studentId,version:row.version} : null;
    }
  };
})();
