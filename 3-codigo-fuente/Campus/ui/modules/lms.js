(function () {
  'use strict';
  const app = window.Edu;
  app.seed('lms', () => ({
    courses: [
      { id: 'course-1', title: 'Matemáticas', group: '3A', teacherId: 'u-teacher', unit: 'Multiplicaciones y divisiones', students: ['s1', 's2', 's3'] },
      { id: 'course-2', title: 'Ciencias Naturales', group: '3A', teacherId: 'u-teacher', unit: 'Ecosistemas', students: ['s1', 's2', 's3'] }
    ],
    materials: [
      { id: 'material-1', courseId: 'course-1', title: 'Multiplicaciones: práctica guiada', type: 'Ficha de texto', body: 'Resuelve 24 × 6, 135 × 4 y explica una estrategia para comprobar el resultado.', adapted: false },
      { id: 'material-2', courseId: 'course-1', title: 'Divisiones paso a paso', type: 'Ejercicio adaptado', body: 'Reparte 24 fichas en 4 grupos iguales. Dibuja los grupos y completa: 24 ÷ 4 = __.', adapted: true },
      { id: 'material-3', courseId: 'course-2', title: 'Un ecosistema cercano', type: 'Lectura de texto', body: 'Describe un ecosistema e identifica un productor, un consumidor y una relación entre ellos.', adapted: false }
    ],
    activities: [{ id: 'activity-1', courseId: 'course-1', title: 'Problemas de multiplicación', instructions: 'Resuelve dos problemas y explica cómo comprobaste tus resultados.', due: '2026-11-13', teacherId: 'u-teacher' }],
    submissions: [
      { id: 'submission-1', activityId: 'activity-1', studentId: 's1', text: 'He resuelto 24 × 6 separando 20 × 6 y 4 × 6.', feedback: '', mark: '', submittedAt: '2026-11-09' },
      { id: 'submission-2', activityId: 'activity-1', studentId: 's2', text: 'Primero multipliqué las decenas.', feedback: '', mark: '', submittedAt: '2026-11-09' }
    ],
    plans: [{ id: 'plan-1', title: 'Programación anual de Matemáticas · 3.º', teacherId: 'u-teacher', status: 'Pendiente de revisión', review: '', submittedAt: '' }]
  }));
  const data = () => app.state.lms;
  const user = () => app.user();
  const esc = value => app.esc(value);
  const teaching = () => app.isTeaching() && user()?.group === '3A';
  const student = () => user()?.role === 'student' && user()?.studentId === 's1';
  const family = () => user()?.role === 'family' && user()?.studentId === 's1';
  const courseFor = id => data().courses.find(course => course.id === id && course.group === user()?.group);
  function message(text, kind = 'error') { app.toast(text, kind); }
  function commit() {
    if (!app.save()) { message('No se pudieron guardar los cambios. Inténtalo de nuevo.'); return false; }
    app.toast('Cambios guardados en este navegador.'); app.refresh(); return true;
  }
  function value(form, key) { return String(new FormData(form).get(key) || '').trim(); }
  function plainPage(title, text) { return `<main class="page"><header class="page-header"><p class="eyebrow">LMS · Aula virtual</p><h1>${esc(title)}</h1></header><p class="notice">${esc(text)}</p></main>`; }
  function courseCards(courses) {
    if (!courses.length) return '<p class="empty">No hay cursos disponibles para este perfil.</p>';
    return `<div class="grid grid-2">${courses.map(course => `<article class="course-card card"><p class="eyebrow">Curso 2026–2027 · Grupo ${esc(course.group)}</p><h2>${esc(course.title)}</h2><p>${esc(course.unit)}</p><p class="muted">${course.students.length} estudiantes · Contenido ficticio</p></article>`).join('')}</div>`;
  }
  function materialHtml(material) {
    return `<article class="card stack"><h3>${esc(material.title)}</h3><p><span class="badge ${material.adapted ? 'warning' : 'success'}">${esc(material.type)}</span></p><p>${esc(material.body)}</p><a class="button secondary" href="data:text/plain;charset=utf-8,${encodeURIComponent(material.body)}" download="${esc(material.id)}.txt">Descargar texto</a></article>`;
  }
  function renderStudent() {
    const courses = data().courses.filter(course => course.students.includes(user().studentId));
    const own = data().submissions.filter(submission => submission.studentId === user().studentId);
    return `<main class="page"><header class="page-header"><p class="eyebrow">LMS · Alumna · 9 de noviembre de 2026</p><h1>Mis cursos</h1><p class="demo-note">Datos ficticios para Lucía Vega. Solo se muestra tu propia entrega. No es un servicio escolar conectado.</p></header>
      <section class="card"><h2>Cursos</h2>${courseCards(courses)}</section><section class="card"><h2>Materiales disponibles</h2><p class="muted">Vista y descarga de texto generada en este navegador. Libros digitales, licencias y archivos externos no están conectados.</p>${data().materials.filter(material => courses.some(course => course.id === material.courseId)).map(materialHtml).join('')}</section>
      <section class="card"><h2>Actividades y entregas</h2>${data().activities.filter(activity => courses.some(course => course.id === activity.courseId)).map(activity => { const submission = own.find(item => item.activityId === activity.id); return `<article class="notice"><h3>${esc(activity.title)}</h3><p>${esc(activity.instructions)}</p><p class="muted">Fecha límite: ${esc(activity.due)} · Estado: ${submission ? 'Entregada' : 'Pendiente'}</p>${submission ? `<p><strong>Tu respuesta:</strong> ${esc(submission.text)}</p><p><strong>Comentario:</strong> ${esc(submission.feedback || 'Aún no hay comentarios.')}</p><p><strong>Calificación:</strong> ${esc(submission.mark || 'Pendiente')}</p>` : ''}<form data-action="lms-submit" class="form-grid"><input type="hidden" name="activityId" value="${esc(activity.id)}"><label class="field">Tu respuesta<textarea name="text" required maxlength="2000">${esc(submission?.text || '')}</textarea></label><button class="button" type="submit">${submission ? 'Actualizar entrega' : 'Enviar respuesta'}</button></form></article>`; }).join('') || '<p class="empty">No hay actividades abiertas.</p>'}</section></main>`;
  }
  function renderFamily() {
    return plainPage('Aula virtual', 'La vista familiar de LMS no está disponible en esta demo. No se muestran cursos, identidades ni entregas de otros estudiantes.');
  }
  function renderTeacher() {
    if (!teaching()) return plainPage('Aula virtual', 'Esta vista no está disponible para este perfil o ámbito.');
    const courses = data().courses.filter(course => course.group === user().group && (course.teacherId === user().id || ['head', 'director'].includes(user().role)));
    const submissions = data().submissions.filter(item => courses.some(course => course.id === data().activities.find(activity => activity.id === item.activityId)?.courseId));
    return `<main class="page"><header class="page-header"><p class="eyebrow">LMS · Profesorado · Lunes, 9 de noviembre de 2026</p><h1>Mis cursos</h1><p class="demo-note">Entorno de revisión local con datos ficticios. No hay conexión con libros, licencias, archivos, servicios externos ni API.</p></header><section class="card"><h2>Cursos asignados · 3A</h2>${courseCards(courses)}</section>
      <section class="card"><h2>Biblioteca reutilizable</h2><p>Material textual de ejemplo; revisa su adecuación antes de reutilizarlo. No contiene datos de alumnado.</p><div class="grid grid-2">${data().materials.filter(material => courses.some(course => course.id === material.courseId)).map(materialHtml).join('')}</div></section>
      <section class="card"><h2>Crear actividad</h2><form data-action="lms-create-activity" class="form-grid"><label class="field">Curso<select name="courseId" required>${courses.map(course => `<option value="${esc(course.id)}">${esc(course.title)} · ${esc(course.group)}</option>`).join('')}</select></label><label class="field">Título<input name="title" required maxlength="100"></label><label class="field">Instrucciones<textarea name="instructions" required maxlength="1000"></textarea></label><label class="field">Fecha límite<input name="due" type="date" min="2026-11-09" value="2026-11-13" required></label><button class="button" type="submit">Crear actividad local</button></form><p class="muted">Las entregas de archivos no están conectadas; el alumnado puede enviar texto.</p></section>
      <section class="card"><h2>Entregas y revisión</h2>${submissions.map(submission => { const learner = app.students.find(item => item.id === submission.studentId); const activity = data().activities.find(item => item.id === submission.activityId); return `<article class="notice"><h3>${esc(learner?.name || 'Estudiante')} · ${esc(activity?.title || 'Actividad')}</h3><p>${esc(submission.text)}</p><form data-action="lms-feedback" data-id="${esc(submission.id)}" class="form-grid"><label class="field">Comentario para el estudiante<textarea name="feedback" maxlength="1000">${esc(submission.feedback)}</textarea></label><label class="field">Calificación<input name="mark" value="${esc(submission.mark)}" maxlength="20"></label><button class="button secondary" type="submit">Guardar revisión local</button></form></article>`; }).join('') || '<p class="empty">Aún no hay entregas.</p>'}</section>
      <section class="card"><h2>Programación anual</h2>${data().plans.filter(plan => plan.teacherId === user().id).map(plan => `<article class="notice"><h3>${esc(plan.title)}</h3><p>Estado: ${esc(plan.status)}${plan.review ? ` · Observaciones: ${esc(plan.review)}` : ''}</p><form data-action="lms-plan-submit" data-id="${esc(plan.id)}"><button class="button secondary" type="submit">Enviar a revisión local</button></form></article>`).join('')}<p class="muted">Plazos y criterios son ficticios; no hay fuente oficial, carga documental ni integración externa conectada.</p></section></main>`;
  }
  function render() {
    const current = user();
    if (student()) return renderStudent();
    if (family()) return renderFamily();
    if (current && ['teacher', 'tutor', 'head', 'director'].includes(current.role)) return renderTeacher();
    return plainPage('LMS', 'Esta sección está disponible para perfiles de enseñanza, alumnado o familia vinculados al grupo de demostración.');
  }
  function submit(form) {
    if (!student()) return message('Solo el alumnado vinculado puede enviar su propia entrega.');
    const activityId = value(form, 'activityId'), text = value(form, 'text');
    if (!data().activities.some(activity => activity.id === activityId && data().courses.some(course => course.id === activity.courseId && course.students.includes(user().studentId))) || !text || text.length > 2000) return message('La actividad o respuesta no es válida.');
    let record = data().submissions.find(item => item.activityId === activityId && item.studentId === user().studentId);
    if (record) { record.text = text; record.submittedAt = app.today; record.feedback = ''; record.mark = ''; }
    else data().submissions.push({ id: app.nextId('submission'), activityId, studentId: user().studentId, text, feedback: '', mark: '', submittedAt: app.today });
    commit();
  }
  function createActivity(form) {
    if (!teaching()) return message('Solo el equipo docente autorizado puede crear actividades.');
    const courseId = value(form, 'courseId'), title = value(form, 'title'), instructions = value(form, 'instructions'), due = value(form, 'due');
    const course = courseFor(courseId);
    if (!course || (course.teacherId !== user().id && !['head', 'director'].includes(user().role)) || !title || title.length > 100 || !instructions || instructions.length > 1000 || !/^2026-\d\d-\d\d$/.test(due) || due < app.today) return message('Revisa curso, título, instrucciones y fecha.');
    data().activities.push({ id: app.nextId('activity'), courseId, title, instructions, due, teacherId: user().id }); commit();
  }
  function feedback(form) {
    if (!teaching()) return message('Solo el equipo docente autorizado puede revisar entregas.');
    const id = form.dataset.id, record = data().submissions.find(item => item.id === id);
    const course = record && data().courses.find(item => item.id === data().activities.find(activity => activity.id === record.activityId)?.courseId);
    if (!record || !course || course.group !== user().group || (course.teacherId !== user().id && !['head', 'director'].includes(user().role))) return message('No puedes revisar esta entrega.');
    const feedbackText = value(form, 'feedback'), mark = value(form, 'mark');
    if (feedbackText.length > 1000 || mark.length > 20) return message('Revisa el comentario y la calificación.');
    record.feedback = feedbackText; record.mark = mark; commit();
  }
  function planSubmit(button, event) {
    event?.preventDefault?.();
    if (!teaching()) return message('Solo el equipo docente puede enviar una programación.');
    const plan = data().plans.find(item => item.id === button.dataset.id && item.teacherId === user().id);
    if (!plan) return message('No puedes enviar esta programación.');
    plan.status = 'Enviada · pendiente de revisión'; plan.submittedAt = app.today; commit();
  }
  app.register({ id: 'lms', title: 'Mis cursos', area: 'lms', roles: ['teacher', 'tutor', 'head', 'director', 'family', 'student'], render, actions: {
    'lms-submit': submit,
    'lms-create-activity': createActivity,
    'lms-feedback': feedback,
    'lms-plan-submit': planSubmit
  }});
})();
