(() => {
  'use strict';
  const app = window.Edu;
  const esc = value => app.esc(value);
  const initial = () => ({
    timetable: [
      { time: '09:00–09:50', subject: 'Matemáticas', room: 'Aula 3A', group: '3A', teacherId: 'u-teacher' },
      { time: '10:00–10:50', subject: 'Lengua', room: 'Aula 3A', group: '3A', teacherId: 'u-tutor' },
      { time: '11:20–12:10', subject: 'Ciencias', room: 'Laboratorio', group: '3A', teacherId: 'u-teacher' }
    ],
    sessions: [
      { id: 'session-1', time: '09:00–09:50', subject: 'Matemáticas', room: 'Aula 3A', group: '3A', teacherId: 'u-teacher', closed: false, attendance: [{ studentId: 's1', status: 'Presente' }, { studentId: 's2', status: 'Presente' }, { studentId: 's3', status: 'Presente' }], lesson: '', homework: '', incident: '' },
      { id: 'session-2', time: '10:00–10:50', subject: 'Lengua', room: 'Aula 3A', group: '3A', teacherId: 'u-tutor', closed: true, attendance: [{ studentId: 's1', status: 'Presente' }, { studentId: 's2', status: 'Tardanza' }, { studentId: 's3', status: 'Presente' }], lesson: 'Comprensión lectora', homework: 'Lectura breve', incident: '' },
      { id: 'session-3', time: '11:20–12:10', subject: 'Ciencias', room: 'Laboratorio', group: '3A', teacherId: 'u-teacher', closed: false, attendance: [{ studentId: 's1', status: 'Presente' }, { studentId: 's2', status: 'Presente' }, { studentId: 's3', status: 'Presente' }], lesson: '', homework: '', incident: '' }
    ],
    grades: [{ studentId: 's1', subject: 'Matemáticas', period: 'Evaluación 1', grade: '8,5' }, { studentId: 's2', subject: 'Matemáticas', period: 'Evaluación 1', grade: '7,5' }, { studentId: 's3', subject: 'Matemáticas', period: 'Evaluación 1', grade: '9' }],
    dayClosed: false
  });
  app.seed('academic', initial);
  const data = () => app.state.academic;
  const user = () => app.user();
  const teach = () => app.isTeaching();
  const manager = () => app.isManagement();
  const roster = () => app.students.filter(student => student.group === (user()?.group || '3A'));
  const session = id => data().sessions.find(item => item.id === id);
  const assigned = item => !!item && item.group === (user()?.group || '3A') && item.teacherId === user()?.id;
  const personName = id => app.people.find(person => person.id === id)?.name || 'Sin asignar';

  function render() {
    const current = user();
    if (!current) return '<main class="page"><h1>Académico</h1><p class="notice">Selecciona un perfil de demostración.</p></main>';
    if (!teach() && !['student', 'family', 'admin'].includes(current.role)) return '<main class="page"><h1>Académico</h1><p class="notice">Esta vista no está disponible para este perfil.</p></main>';
    if (current.role === 'student' || current.role === 'family') return renderStudent(current);
    const s = data();
    const ownSchedule = s.timetable.filter(row => manager() || row.teacherId === current.id || row.group === (current.group || '3A'));
    const sessionRows = s.sessions.filter(item => manager() || item.group === (current.group || '3A'));
    const openOwned = s.sessions.filter(item => assigned(item) && !item.closed);
    return `<main class="page"><header class="page-header"><p class="eyebrow">Académico · lunes 9 de noviembre de 2026 · Grupo ${esc(current.group || '3A')}</p><h1>Jornada de ${esc(current.name)}</h1><p>Horario, sesiones de clase y notas del grupo. Cada sesión se cierra por separado.</p><p class="demo-note">Demo local con datos ficticios. El transporte de alertas es simulado; no hay WebSocket ni comunicación en tiempo real. Los cambios se guardan en este navegador.</p></header>
      <div class="grid grid-2"><section class="card"><h2>Horario</h2><div class="table-wrap"><table><thead><tr><th>Hora</th><th>Asignatura</th><th>Grupo y aula</th><th>Docente</th></tr></thead><tbody>${ownSchedule.map(row => `<tr><td>${esc(row.time)}</td><td>${esc(row.subject)}</td><td>${esc(row.group)} · ${esc(row.room)}</td><td>${esc(personName(row.teacherId))}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No hay clases en este horario.</td></tr>'}</tbody></table></div></section>
      <section class="card"><h2>Sesiones pendientes</h2><p>${openOwned.length} sesión(es) asignadas sin cerrar. Las sesiones abiertas permanecen pendientes; no se cierran automáticamente.</p>${openOwned.map(item => `<p><a href="#academic-session-${esc(item.id)}">${esc(item.time)} · ${esc(item.subject)}</a></p>`).join('') || '<p class="empty">No tienes cierres pendientes.</p>'}</section></div>
      <section class="card"><h2>Pasar lista y rutina de clase</h2><p>Registra asistencia, contenido, deberes e incidencias antes de cerrar. La incidencia es interna; no se publica a familias.</p><div class="stack">${sessionRows.map(item => renderSession(item, current)).join('')}</div></section>
      ${app.coverageDemo ? app.coverageDemo.render() : `<section class="card"><h2>Cobertura docente</h2><p>Panel visible a todo el equipo docente. La asignación solo está disponible para perfiles de gestión; las alertas son locales y solo para la persona destinataria.</p><div class="table-wrap"><table><thead><tr><th>Hora</th><th>Clase</th><th>Docente asignado</th><th>Estado</th><th>Gestión</th></tr></thead><tbody>${s.sessions.filter(item => item.group === (current.group || '3A')).map(item => `<tr><td>${esc(item.time)}</td><td>${esc(item.subject)} · ${esc(item.room)}</td><td>${esc(personName(item.teacherId))}</td><td>${item.teacherId ? 'Cubierta' : 'Sin asignar'}</td><td>${manager() && !item.closed ? `<form data-action="academic-assign" class="form-grid"><input type="hidden" name="sessionId" value="${esc(item.id)}"><label class="field">Asignar a<select name="teacherId" required>${app.people.filter(p => ['teacher','tutor'].includes(p.role)).map(p => `<option value="${esc(p.id)}" ${item.teacherId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label><button class="button secondary" type="submit">Guardar asignación y alertar</button></form>` : '—'}</td></tr>`).join('')}</tbody></table></div></section>`}
      ${current.role === 'tutor' ? renderTutor(s, sessionRows) : ''}
      <section class="card"><h2>Notas del alumnado</h2><p>Las notas individuales solo se muestran al propio estudiante y al personal docente autorizado de este grupo.</p><div class="table-wrap"><table><thead><tr><th>Estudiante</th><th>Asignatura</th><th>Evaluación</th><th>Nota</th></tr></thead><tbody>${s.grades.filter(g => roster().some(st => st.id === g.studentId)).map(g => `<tr><td>${esc(app.students.find(st => st.id === g.studentId)?.name || '')}</td><td>${esc(g.subject)}</td><td>${esc(g.period)}</td><td>${esc(g.grade)}</td></tr>`).join('')}</tbody></table></div></section></main>`;
  }
  function renderSession(item, current) {
    const canEdit = !item.closed && assigned(item) && (!app.isConnected || item.date);
    const scope = app.isConnected ? `<input type="hidden" name="centerId" value="${esc(item.centerId ?? 'demo-campus')}"><input type="hidden" name="group" value="${esc(item.group)}"><input type="hidden" name="date" value="${esc(item.date)}">` : '';
    return `<article class="notice" id="academic-session-${esc(item.id)}"><h3>${esc(item.time)} · ${esc(item.subject)} <span class="badge ${item.closed ? 'success' : 'warning'}">${item.closed ? 'Cerrada · solo lectura' : 'Pendiente de cierre'}</span></h3><p>${esc(item.group)} · ${esc(item.room)} · Docente: ${esc(personName(item.teacherId))}</p><h4>Asistencia</h4><p class="muted">Incidencias y observaciones internas, si las hubiera, se anotan antes del cierre.</p><div class="table-wrap"><table><thead><tr><th>Estudiante</th><th>Estado</th><th>Revisión</th></tr></thead><tbody>${item.attendance.map(entry => `<tr><td>${esc(app.students.find(st => st.id === entry.studentId)?.name || 'Estudiante')}</td><td>${esc(entry.status === 'Tardanza' ? 'Retraso' : entry.status)}</td><td>${canEdit ? `<form data-action="academic-attendance" class="form-grid">${scope}<input type="hidden" name="sessionId" value="${esc(item.id)}"><input type="hidden" name="studentId" value="${esc(entry.studentId)}"><label class="field">Estado<select name="status"><option ${entry.status === 'Presente' ? 'selected' : ''}>Presente</option><option ${entry.status === 'Ausente' ? 'selected' : ''}>Ausente</option><option value="Tardanza" ${entry.status === 'Tardanza' ? 'selected' : ''}>Retraso</option><option ${entry.status === 'Justificada' ? 'selected' : ''}>Justificada</option>${entry.status === 'Se ha ido' ? '<option selected>Se ha ido</option>' : ''}</select></label><button class="button secondary" type="submit">Actualizar asistencia</button></form>` : 'Solo lectura'}</td></tr>`).join('')}</tbody></table></div>${item.closed ? `<p><strong>Contenido:</strong> ${esc(item.lesson || '—')} · <strong>Deberes:</strong> ${esc(item.homework || 'No asignados')} · <strong>Incidencia interna:</strong> ${esc(item.incident || 'Ninguna')}</p>` : canEdit ? `<form data-action="academic-close" data-id="${esc(item.id)}" class="form-grid"><label class="field">Qué se ha dado hoy<input name="covered" maxlength="240" required value="${esc(item.lesson)}"></label><label class="field">Deberes (contenido o «No asignados»)<input name="homework" maxlength="240" required value="${esc(item.homework || 'No asignados')}"></label><label class="field">Incidencia u observación interna (opcional)<textarea name="incident" maxlength="500">${esc(item.incident)}</textarea></label><button class="button" type="submit">Revisar y cerrar sesión</button></form>` : '<p class="muted">Solo el docente asignado puede completar y cerrar esta sesión.</p>'}</article>`;
  }
  function renderTutor(s, groupSessions) {
    const allClosed = groupSessions.length > 0 && groupSessions.every(item => item.closed);
    return `<section class="card"><h2>Cierre diario de tutoría · 3A</h2><p>Revisa cierres e incidencias internas de las sesiones de hoy. No modifica los registros de otros docentes.</p><ul>${groupSessions.map(item => `<li>${esc(item.time)} · ${esc(item.subject)} — ${item.closed ? 'Cerrada' : 'Pendiente'}${item.closed && item.incident ? ` · Incidencia: ${esc(item.incident)}` : ''}</li>`).join('')}</ul>${s.dayClosed ? '<p class="badge success">Día cerrado</p>' : `<button class="button" data-action="academic-day-close" ${allClosed ? '' : 'disabled'}>Cerrar cómputo diario</button>${allClosed ? '' : '<p class="muted">Se habilitará cuando todas las sesiones del grupo estén cerradas.</p>'}`}</section>`;
  }
  function renderStudent(current) {
    const mine = data().grades.filter(g => g.studentId === current.studentId);
    return `<main class="page"><header class="page-header"><p class="eyebrow">Académico · lunes 9 de noviembre de 2026</p><h1>Mis notas · ${esc(current.name)}</h1><p class="demo-note">Vista personal de demostración. Solo se muestran tus calificaciones; el transporte es simulado.</p></header><section class="card"><h2>Evaluaciones</h2><div class="table-wrap"><table><thead><tr><th>Asignatura</th><th>Evaluación</th><th>Nota</th></tr></thead><tbody>${mine.map(g => `<tr><td>${esc(g.subject)}</td><td>${esc(g.period)}</td><td>${esc(g.grade)}</td></tr>`).join('') || '<tr><td colspan="3">No hay notas publicadas.</td></tr>'}</tbody></table></div></section><section class="card"><h2>Horario de hoy</h2><p>Consulta el horario del grupo 3A con tu perfil de demostración.</p>${data().timetable.filter(row => row.group === current.group).map(row => `<p>${esc(row.time)} · ${esc(row.subject)} · ${esc(row.room)}</p>`).join('')}</section></main>`;
  }
  function formValue(form, name) { return String(new FormData(form).get(name) ?? '').trim(); }
  function persist() {
    if (!app.save()) { app.toast('No se pudieron guardar los cambios en este navegador; los datos pueden no persistir.', 'error'); return false; }
    app.toast('Cambios guardados en este navegador.'); app.refresh(); return true;
  }
  function attendance(form) {
    const id = formValue(form, 'sessionId'), studentId = formValue(form, 'studentId'), status = formValue(form, 'status');
    if (!teach()) return deny();
    const item = session(id), entry = item?.attendance.find(row => row.studentId === studentId);
    if (!assigned(item) || item.closed || !entry || !['Presente','Ausente','Tardanza','Justificada','Se ha ido'].includes(status)) return deny();
    entry.status = status; persist();
  }
  function closeSession(form, element) {
    if (!teach()) return deny();
    const item = session(element.dataset.id);
    if (!assigned(item) || item.closed || data().dayClosed) return deny();
    const lesson = formValue(form, 'covered'), homework = formValue(form, 'homework'), incident = formValue(form, 'incident');
    if (!lesson || lesson.length > 240 || !homework || homework.length > 240 || incident.length > 500) { app.toast('Completa contenido y deberes (máximo 240 caracteres); incidencia hasta 500.', 'error'); return; }
    item.lesson = lesson; item.homework = homework; item.incident = incident; item.closed = true;
    persist();
  }
  function assign(form) {
    const current = user();
    if (!manager()) return deny();
    const item = session(formValue(form, 'sessionId')), target = formValue(form, 'teacherId');
    if (!item || item.closed || item.group !== (current.group || '3A') && current.role !== 'admin' || !app.people.some(person => person.id === target && ['teacher','tutor'].includes(person.role))) return deny();
    item.teacherId = target;
    app.notify(target, 'Nueva asignación de clase', `${item.subject} · ${item.time} · ${item.room} (demo local; transporte simulado)`);
    persist();
  }
  function closeDay() {
    if (user()?.role !== 'tutor' || user()?.group !== '3A' || data().dayClosed || !data().sessions.filter(item => item.group === '3A').every(item => item.closed)) return deny();
    data().dayClosed = true; persist();
  }
  function deny() { app.toast('No tienes permiso para este cambio o el registro ya no está disponible.', 'error'); }
  app.register({ id: 'academic', title: 'Académico', area: 'academic', roles: ['admin','director','head','teacher','tutor','student'], render, actions: {
    'academic-attendance': form => attendance(form),
    'academic-close': (form, event) => closeSession(form, form),
    'academic-assign': form => assign(form),
    'academic-day-close': closeDay,
    ...app.coverageDemo?.actions
  }});
})();
