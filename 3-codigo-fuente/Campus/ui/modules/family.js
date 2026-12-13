(function () {
  const app = window.Edu;
  const slots = [
    { id: 'slot-1', date: '2026-11-10', time: '16:00' },
    { id: 'slot-2', date: '2026-11-11', time: '16:30' },
    { id: 'slot-3', date: '2026-11-12', time: '17:00' }
  ];
  app.seed('family', () => ({
    contacts: { 'u-family': { email: 'elena.vega@example.test', phone: '600 000 001' } },
    grades: [{ subject: 'Matemáticas', grade: '8,5', period: 'Evaluación 1' }, { subject: 'Lengua', grade: '9', period: 'Evaluación 1' }],
    timetable: [{ time: '09:00', subject: 'Matemáticas' }, { time: '10:00', subject: 'Lengua' }, { time: '11:30', subject: 'Ciencias' }],
    daySummary: [{ subject: 'Matemáticas', covered: 'Fracciones equivalentes', homework: 'Ejercicios 4–6', reference: 'Libro, páginas 42–43' }, { subject: 'Lengua', covered: 'Comprensión lectora', homework: 'No asignados', reference: '—' }],
    threads: [{ id: 'thread-s1-family-tutor', studentId: 's1', familyId: 'u-family', familyName: 'Elena Vega', tutorId: 'u-tutor', tutorName: 'Clara Romero' }],
    messages: [{ id: 'msg-demo', from: 'Clara Romero (tutora)', text: '<script>alert(1)</script>', at: '2026-11-09 09:15', threadId: 'thread-s1-family-tutor', studentId: 's1', senderId: 'u-tutor' }],
    appointments: [], slots,
    responseHours: 48
  }));
  const data = () => app.state.family;
  const familyUser = () => app.user()?.role === 'family';
  function expirationTime(appointment) {
    return appointment.proposedAt + (appointment.responseHours || data().responseHours) * 3600000;
  }
  function expireProposals() {
    let changed = false;
    const now = Date.now();
    data().appointments.forEach(appointment => {
      if (appointment.status === 'Propuesta de cambio' && now >= expirationTime(appointment)) {
        data().slots.push({ id: app.nextId('slot'), date: appointment.date, time: appointment.time });
        appointment.status = 'Propuesta caducada';
        changed = true;
      }
    });
    if (changed && !app.save()) app.toast('No se pudo guardar la caducidad de la propuesta.', 'error');
    return changed;
  }
  const expirationLabel = appointment => new Date(expirationTime(appointment)).toLocaleString('es-ES');
  const esc = value => app.esc(value);
  const rows = (items, cols) => items.length ? items.map(row => `<tr>${cols.map(key => `<td>${esc(row[key])}</td>`).join('')}</tr>`).join('') : '<tr><td colspan="4" class="muted">Todavía no hay registros.</td></tr>';
  function conversation(thread, actor) {
    if (!thread) return '<p class="empty">No hay conversaciones autorizadas disponibles.</p>';
    const messages = data().messages.filter(message => message.threadId === thread.id && message.studentId === thread.studentId);
    const connected = app.isConnected === true;
    return `<section class="card"><h2>${actor.role === 'family' ? 'Mensajes con la tutora' : 'Mensajes con la familia'}</h2><p class="demo-note">${connected ? 'Mensajes guardados en el servidor; disponibles para la otra persona autorizada después de actualizar.' : 'Simulación local en este navegador; los mensajes no se envían a otra persona.'}</p><p>Estudiante: <strong>${esc(app.students.find(student => student.id === thread.studentId)?.name || thread.studentId)}</strong> · Familia: ${esc(thread.familyName || 'Familia')} · Tutoría: ${esc(thread.tutorName || 'Tutoría')}</p>${messages.length ? `<ul>${messages.map(message => `<li><strong>${esc(message.senderId === actor.id ? 'Yo' : message.senderId === thread.tutorId ? thread.tutorName : thread.familyName)}</strong> · ${esc(message.at)}<p>${esc(message.text)}</p></li>`).join('')}</ul>` : '<p class="empty">Aún no hay mensajes en esta conversación.</p>'}<form data-action="family-message" class="form-grid"><input type="hidden" name="threadId" value="${esc(thread.id)}"><input type="hidden" name="studentId" value="${esc(thread.studentId)}"><label class="field">Mensaje<textarea required maxlength="1000" name="message"></textarea></label><button class="button" type="submit">${connected ? 'Enviar mensaje' : 'Guardar mensaje local'}</button></form></section>`;
  }
  function canUseConnectedAppointments(user = app.user()) {
    return app.isConnected === true && app.capabilities?.familyAppointments === true &&
      (user?.id === 'u-family' && user.role === 'family' || user?.id === 'u-tutor' && user.role === 'tutor' ||
       user?.id === 'u-family-appointments-2' && user.role === 'family' && app.capabilities.appointmentsOnly === true);
  }
  app.familyAppointmentsAvailable = canUseConnectedAppointments;
  // Solo durante este repintado de la misma sesión. El servidor decide los huecos y las familias vigentes.
  app.refreshAppointments = () => {
    if (!canUseConnectedAppointments()) return app.refresh();
    const forms = () => [...document.querySelectorAll('form[data-action="family-appointment"], form[data-action="family-tutor-propose"]')];
    const previous = forms();
    const focused = document.activeElement;
    app.refresh();
    for (const form of forms()) {
      const old = previous.find(item => item.dataset.action === form.dataset.action && item.dataset.id === form.dataset.id);
      if (!old) continue;
      const field = name => old.elements.namedItem(name);
      const editing = old.contains(focused) || field('title')?.value || field('description')?.value ||
        [...old.querySelectorAll('select')].some(item => item.selectedIndex !== 0);
      if (!editing) continue;
      const target = form.elements.namedItem('familyId');
      if (Boolean(target) !== Boolean(field('familyId'))) continue;
      if (target) {
        target.value = field('familyId').value;
        if (!target.value) continue;
      }
      for (const name of ['slotId', 'title', 'description']) {
        const control = form.elements.namedItem(name);
        if (!control) continue;
        control.value = field(name).value;
        // Si el hueco desaparece, el selector obligatorio debe exigir otra elección.
        if (name === 'slotId' && !control.value) {
          control.insertBefore(new Option('Selecciona otra franja', '', true, true), control.firstChild);
        }
      }
      if (!old.contains(focused)) continue;
      const next = focused.name ? form.elements.namedItem(focused.name) : form.querySelector('button[type="submit"]');
      next?.focus({ preventScroll: true });
      if (next && typeof focused.selectionStart === 'number') {
        next.setSelectionRange(focused.selectionStart, focused.selectionEnd, focused.selectionDirection);
      }
    }
  };
  function appointmentAction(name, local) {
    return (element, event) => {
      if (app.isConnected !== true) return local(element, event);
      event?.preventDefault?.();
      if (canUseConnectedAppointments()) return app.command(name, element);
      app.toast('Las tutorías no están habilitadas para esta sesión.', 'error');
    };
  }
  function calendarDownload(row) {
    if (!/^appointment-[a-f0-9-]{36}$/.test(row.id) || !/^\d{4}-\d{2}-\d{2}$/.test(row.date) || !/^\d{2}:\d{2}$/.test(row.time)) return '';
    const stamp = new Date(row.requestedAt);
    if (!Number.isFinite(stamp.getTime())) return '';
    const start = `${row.date.replaceAll('-', '')}T${row.time.replace(':', '')}00`;
    const created = stamp.toISOString().replace(/[-:]|\.\d{3}/g, '');
    const contents = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//EduCAT//Demo//ES', 'BEGIN:VEVENT',
      `UID:${row.id}@demo.educat.invalid`, `DTSTAMP:${created}`, `DTSTART:${start}`, 'SUMMARY:Tutoria de demostracion', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
    return `<p><a download="tutoria-demo.ics" href="data:text/calendar;charset=utf-8,${encodeURIComponent(contents)}">Descargar para Calendar (.ics)</a> · Importación opcional, sin sincronización ni envío automático.</p>`;
  }
  function connectedAppointments(user) {
    if (!canUseConnectedAppointments(user)) return '<p class="notice">Tutorías conectadas no habilitadas para esta sesión.</p>';
    const { slots, appointments } = data();
    const targets = user.id === 'u-tutor' && Array.isArray(app.capabilities.appointmentFamilyTargets)
      ? app.capabilities.appointmentFamilyTargets : [];
    const familyField = targets.length ? `<label class="field">Familia de demo<select name="familyId" required>${targets.map(target => `<option value="${esc(target.id)}">${esc(target.label)}</option>`).join('')}</select></label>` : '';
    const slotField = `<label class="field">Franja de demo<select name="slotId" required>${slots.map(slot => `<option value="${esc(slot.id)}">${esc(slot.date)} · ${esc(slot.time)}</option>`).join('')}</select></label>`;
    return `<section class="card"><h2>Tutorías conectadas · demo sintética</h2><p>Solo Tutor y Familia de demo (3A). Las franjas son ficticias; no introduzcas datos reales. La solicitud reserva la franja. Una contrapropuesta libera la franja anterior y caduca a las 48 horas.</p>
      ${slots.length ? `<form data-action="family-appointment" class="form-grid">${familyField}${slotField}<label class="field">Título<input name="title" required maxlength="80"></label><label class="field">Temas<textarea name="description" required maxlength="500"></textarea></label><button class="button" type="submit">Solicitar tutoría</button></form>` : '<p>No quedan franjas disponibles.</p>'}
      ${appointments.map(row => `<article class="notice"><strong>${esc(row.title)}</strong> · ${esc(row.date)} ${esc(row.time)} · ${esc(row.status)}<p>${esc(row.description)}</p><p>Origen: ${row.requestedBy === 'u-tutor' ? 'Tutor' : 'Familia'}${user.id === 'u-tutor' && row.familyName ? ` · ${esc(row.familyName)}` : ''}</p>
      ${row.status === 'Pendiente de confirmación' && row.requestedBy !== user.id ? `<button class="button secondary" data-action="family-tutor-confirm" data-id="${esc(row.id)}">Confirmar hora</button>${slots.length ? `<form data-action="family-tutor-propose" data-id="${esc(row.id)}">${slotField}<button class="button secondary" type="submit">Proponer otro horario</button></form>` : ''}` : ''}
      ${row.status === 'Propuesta de cambio' ? `<p>Vence: ${esc(new Date(row.deadline).toLocaleString('es-ES'))}</p>${row.requestedBy === user.id ? `<form data-action="family-accept-time" data-id="${esc(row.id)}"><button class="button secondary" type="submit">Aceptar nueva hora</button></form>` : ''}` : ''}
      ${row.status === 'Confirmada' ? calendarDownload(row) : ''}</article>`).join('') || '<p>No hay solicitudes de tutoría.</p>'}</section>`;
  }
  function render() {
    const user = app.user();
    if (app.isConnected !== true) expireProposals();
    if (canUseConnectedAppointments(user) || (app.isConnected && user?.id === 'u-family-appointments-2'))
      return `<main class="page"><header class="page-header"><p class="eyebrow">Tutorías · grupo 3A</p><h1>Tutorías</h1></header>${connectedAppointments(user)}</main>`;
    if (app.isManagement()) return `<main class="page"><header class="page-header"><p class="eyebrow">Familias · configuración</p><h1>Gestión de tutorías</h1><p class="demo-note">Demo local. El cambio se aplica a nuevas propuestas de horario; las propuestas pendientes conservan el plazo que se les comunicó.</p></header><section class="card"><h2>Periodo de respuesta</h2><p>Plazo para que la familia acepte una propuesta de cambio, en horas. Valor actual: ${esc(data().responseHours)} horas.</p><form data-action="family-response-period" class="form-grid"><label class="field">Periodo de respuesta (horas)<input type="number" required min="1" step="1" name="hours" value="${esc(data().responseHours)}"></label><button class="button" type="submit">Guardar periodo</button></form></section></main>`;
    if (user?.role !== 'family' && user?.role !== 'student' && !app.isTeaching()) return '<main class="page"><h1>Familias</h1><p class="notice">Esta vista no está disponible para este perfil.</p></main>';
    if (user?.role === 'student') return '<main class="page"><h1>Familia</h1><p class="notice">La información familiar es privada.</p></main>';
    const s = data();
    if (user?.role !== 'family') return `<main class="page"><header class="page-header"><p class="eyebrow">Familias · grupo 3A</p><h1>Vista de tutoría</h1><p class="demo-note">Vista de demostración limitada al grupo autorizado 3A. No incluye contactos familiares ni incidencias privadas.</p></header><section class="card"><h2>Agenda de tutorías</h2><div class="table-wrap"><table><thead><tr><th>Familia</th><th>Tema</th><th>Estado</th><th>Acciones / plazo</th></tr></thead><tbody>${s.appointments.filter(a => a.group === user.group).map(a => `<tr><td>${esc(a.familyName)}</td><td>${esc(a.title)}</td><td>${esc(a.status)}</td><td>${a.status === 'Propuesta de cambio' ? `Respuesta antes de ${esc(expirationLabel(a))}` : ''}${a.status === 'Pendiente de confirmación' ? `<button class="button secondary" data-action="family-tutor-confirm" data-id="${esc(a.id)}">Confirmar hora</button><form data-action="family-tutor-propose" data-id="${esc(a.id)}"><label class="field">Proponer hueco<select name="slotId" required>${s.slots.map(slot => `<option value="${esc(slot.id)}">${esc(slot.date)} · ${esc(slot.time)}</option>`).join('')}</select></label><button class="button secondary" type="submit">Proponer otro horario</button></form>` : ''}</td></tr>`).join('') || '<tr><td colspan="4">No hay solicitudes de tutoría.</td></tr>'}</tbody></table></div><p>Las propuestas de cambio pendientes tienen un plazo individual; el periodo predeterminado es 48 horas.</p></section>${s.threads.filter(thread => thread.tutorId === user.id).map(thread => conversation(thread, user)).join('') || '<p class="empty">No hay conversaciones autorizadas disponibles.</p>'}</main>`;
    return `<main class="page"><header class="page-header"><p class="eyebrow">Familias · lunes 9 de noviembre de 2026</p><h1>Lucía Vega</h1><p class="demo-note">Datos ficticios de demostración. Solo información educativa básica de tu hija; no se muestran incidencias privadas ni contactos de otras familias. ${app.isConnected === true ? 'Los mensajes se guardan en el servidor.' : 'Los cambios de esta simulación se guardan en este navegador.'}</p></header>
      <div class="grid grid-2"><section class="card"><h2>Resumen de hoy</h2><div class="table-wrap"><table><thead><tr><th>Asignatura</th><th>Contenido</th><th>Deberes</th><th>Referencia</th></tr></thead><tbody>${rows(s.daySummary, ['subject','covered','homework','reference'])}</tbody></table></div></section>
      <section class="card"><h2>Horario</h2><div class="table-wrap"><table><thead><tr><th>Hora</th><th>Asignatura</th></tr></thead><tbody>${rows(s.timetable, ['time','subject'])}</tbody></table></div></section></div>
      <section class="card"><h2>Notas publicadas</h2><div class="table-wrap"><table><thead><tr><th>Asignatura</th><th>Evaluación</th><th>Nota</th></tr></thead><tbody>${rows(s.grades, ['subject','period','grade'])}</tbody></table></div></section>
      ${app.isConnected === true ? connectedAppointments(user) : `<section class="card"><h2>Solicitar tutoría presencial</h2><p>Selecciona un hueco disponible. La solicitud lo reserva provisionalmente mientras espera respuesta de la tutora.</p><form data-action="family-appointment" class="form-grid"><label class="field">Hueco disponible<select required name="slotId">${s.slots.map(slot => `<option value="${esc(slot.id)}">${esc(slot.date)} · ${esc(slot.time)}</option>`).join('')}</select></label><label class="field">Título<input required maxlength="80" name="title"></label><label class="field">Temas que quieres tratar<textarea required maxlength="500" name="description"></textarea></label><button class="button" type="submit">Solicitar tutoría</button></form>
      ${s.appointments.filter(a => a.familyId === user.id).map(a => `<article class="notice"><strong>${esc(a.title)}</strong> · ${esc(a.date)} ${esc(a.time)} · ${esc(a.status)}${a.status === 'Propuesta de cambio' ? `<p>Acepta antes de ${esc(expirationLabel(a))}.</p>` : ''}${a.status === 'Confirmada' ? '<p>Ambas partes han confirmado. Añadir al calendario no está conectado; no se realiza ninguna acción externa.</p>' : ''}<form data-action="family-accept-time" data-id="${esc(a.id)}"><button class="button secondary" type="submit" ${a.status !== 'Propuesta de cambio' ? 'disabled' : ''}>Aceptar nueva hora</button></form></article>`).join('')}</section>`}
      ${conversation(s.threads.find(thread => thread.familyId === user.id && thread.studentId === user.studentId), user)}
      <details class="card"><summary>Mis datos de contacto</summary><form data-action="family-contact" class="form-grid"><label class="field">Correo electrónico<input type="email" required maxlength="120" name="email" value="${esc(s.contacts[user.id]?.email || '')}"></label><label class="field">Teléfono<input required pattern="[0-9 +()-]{7,20}" name="phone" value="${esc(s.contacts[user.id]?.phone || '')}"></label><button class="button" type="submit">Guardar mis datos</button></form></details></main>`;
  }
  function mutate(roleCheck, fn) {
    if (!roleCheck()) { app.toast('No tienes permiso para realizar este cambio.', 'error'); return; }
    if (!fn()) return;
    if (!app.save()) { app.toast('No se pudieron guardar los cambios. Inténtalo de nuevo.', 'error'); return; }
    app.toast('Cambios guardados en este navegador.'); app.refresh();
  }
  function formValue(form, key) { return String(new FormData(form).get(key) || '').trim(); }
  function appointment(form) {
    const slotId = formValue(form, 'slotId'), title = formValue(form, 'title'), description = formValue(form, 'description');
    if (title.length > 80 || !title || !description || description.length > 500) { app.toast('Revisa el título y la descripción.', 'error'); return false; }
    const slot = data().slots.find(item => item.id === slotId);
    if (!slot) { app.toast('Ese hueco ya no está disponible.', 'error'); return false; }
    data().slots = data().slots.filter(item => item.id !== slotId);
    data().appointments.push({ id: app.nextId('appointment'), familyId: app.user().id, familyName: app.user().name, studentId: 's1', group: '3A', title, description, date: slot.date, time: slot.time, status: 'Pendiente de confirmación', requestedAt: Date.now() });
    return true;
  }
  app.register({ id: 'family', title: 'Familias', area: 'family', roles: ['family','teacher','tutor','admin','director','head'], render, actions: {
    'family-appointment': appointmentAction('family-appointment', form => mutate(familyUser, () => appointment(form))),
    'family-message': form => { const current = app.user(), threadId = formValue(form, 'threadId'), studentId = formValue(form, 'studentId'), message = formValue(form, 'message'), thread = data().threads.find(item => item.id === threadId && item.studentId === studentId && (item.familyId === current.id || item.tutorId === current.id)); if (!thread || !message || message.length > 1000) { app.toast('La conversación o el mensaje no están disponibles.', 'error'); return; } if (app.isConnected === true) { app.command('family-message', form); return; } mutate(() => current.id === thread.familyId || current.id === thread.tutorId, () => { data().messages.push({ id: app.nextId('message'), from: current.name, text: message, at: app.today, threadId, studentId, senderId: current.id }); return true; }); },
    'family-contact': form => mutate(familyUser, () => { const email = formValue(form, 'email'), phone = formValue(form, 'phone'); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^[0-9 +()\-]{7,20}$/.test(phone)) { app.toast('Introduce un correo y teléfono válidos.', 'error'); return false; } data().contacts[app.user().id] = { email, phone }; return true; }),
    'family-accept-time': appointmentAction('family-accept-time', (button, event) => { event?.preventDefault?.(); expireProposals(); mutate(familyUser, () => { const appointment = data().appointments.find(item => item.id === button.dataset.id && item.familyId === app.user().id); if (!appointment || appointment.status !== 'Propuesta de cambio' || Date.now() >= expirationTime(appointment)) { app.toast('No hay una propuesta pendiente que puedas aceptar.', 'error'); return false; } appointment.status = 'Confirmada'; return true; }); }),
    'family-response-period': form => mutate(() => app.isManagement(), () => { const hours = Number(formValue(form, 'hours')); if (!Number.isSafeInteger(hours) || hours < 1) { app.toast('El periodo debe ser un número entero positivo de horas.', 'error'); return false; } data().responseHours = hours; return true; }),
    'family-tutor-confirm': appointmentAction('family-tutor-confirm', button => mutate(() => app.isTeaching() && app.user().group === '3A', () => { const appointment = data().appointments.find(item => item.id === button.dataset.id && item.group === app.user().group && item.status === 'Pendiente de confirmación'); if (!appointment) { app.toast('La solicitud no está disponible.', 'error'); return false; } appointment.status = 'Confirmada'; return true; })),
    'family-tutor-propose': appointmentAction('family-tutor-propose', form => mutate(() => app.isTeaching() && app.user().group === '3A', () => { const appointment = data().appointments.find(item => item.id === form.dataset.id && item.group === app.user().group && item.status === 'Pendiente de confirmación'), slotId = formValue(form, 'slotId'), slot = data().slots.find(item => item.id === slotId); if (!appointment || !slot) { app.toast('La solicitud o el hueco propuesto ya no está disponible.', 'error'); return false; } data().slots.push({ id: app.nextId('slot'), date: appointment.date, time: appointment.time }); appointment.date = slot.date; appointment.time = slot.time; appointment.status = 'Propuesta de cambio'; appointment.proposedAt = Date.now(); appointment.responseHours = data().responseHours; data().slots = data().slots.filter(item => item.id !== slotId); return true; }))
  }});
})();
