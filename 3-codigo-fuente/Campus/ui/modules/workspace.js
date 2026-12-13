(function () {
  'use strict';
  const app = window.Edu;
  const esc = app.esc;
  const rows = value => Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : [];
  const roles = ['teacher', 'tutor', 'head', 'director', 'admin'];
  let section = 'students', day = '1';
  // Presentation state only: never serialize disclosure state into academic data.
  const openedByActor = new Map();
  function rememberDisclosure(element) {
    const actor = app.user()?.id;
    const key = element?.dataset?.workspaceDetail;
    if (!actor || !key || element.dataset.workspaceActor !== actor || element.isConnected === false) return;
    if (!openedByActor.has(actor)) openedByActor.set(actor, new Set());
    const opened = openedByActor.get(actor);
    if (element.open) opened.add(key); else opened.delete(key);
  }
  document.addEventListener('toggle', event => rememberDisclosure(event.target), true);
  function disclosure(key) {
    const actor = app.user()?.id || '';
    return `data-workspace-detail="${esc(key)}" data-workspace-actor="${esc(actor)}"${openedByActor.get(actor)?.has(key) ? ' open' : ''}`;
  }
  app.workspaceReset = () => { openedByActor.clear(); section = 'students'; day = '1'; };
  const books = [
  {
    "id": "book-demo-math",
    "courseId": "course-1",
    "title": "Números en el barrio",
    "edition": "Matemáticas para explorar · edición ficticia 2026",
    "author": "Equipo de demostración EDUcaT",
    "description": "Libro ficticio con capítulos originales para probar la consulta docente.",
    "chapters": [
      {
        "id": "math-1",
        "title": "Agrupar para multiplicar",
        "body": "En el mercado de nuestro barrio hay cuatro cajas con seis manzanas cada una. Podemos contar de seis en seis: 6, 12, 18, 24. La multiplicación 4 × 6 expresa esos cuatro grupos iguales. Dibuja tres estantes con cinco libros cada uno y explica cómo has contado el total."
      },
      {
        "id": "math-2",
        "title": "Repartos y comprobaciones",
        "body": "Una clase prepara 24 tarjetas y las reparte entre cuatro mesas. Cada mesa recibe seis. Comprobamos el reparto con 4 × 6 = 24. Inventa otro reparto exacto con 30 piezas, dibuja los grupos y escribe la división. Describe qué significa cada número."
      },
      {
        "id": "math-3",
        "title": "Elegir una estrategia",
        "body": "Para calcular 23 × 4 podemos separar 20 × 4 y 3 × 4. Después sumamos 80 y 12. Compara esta estrategia con sumar 23 cuatro veces. Ambas representan la misma cantidad. Elige un cálculo, resuélvelo de dos maneras y cuenta cuál te ayuda más."
      }
    ]
  },
  {
    "id": "book-demo-science",
    "courseId": "course-2",
    "title": "El patio es un ecosistema",
    "edition": "Cuaderno de ciencias · edición ficticia 2026",
    "author": "Equipo de demostración EDUcaT",
    "description": "Libro ficticio con capítulos originales para probar la consulta docente.",
    "chapters": [
      {
        "id": "science-1",
        "title": "Observar sin alterar",
        "body": "Observa una zona del patio desde una distancia tranquila. Anota luz, suelo, plantas y animales que puedas ver sin tocarlos. Una observación cuenta lo que vemos; una explicación propone por qué ocurre. Separa ambas en dos columnas y comparte una pregunta que te gustaría investigar."
      },
      {
        "id": "science-2",
        "title": "Relaciones entre seres vivos",
        "body": "Una planta aprovecha la luz para crecer. Un pequeño insecto puede alimentarse de sus hojas, y un ave del insecto. Estas relaciones forman parte de una red. Dibuja una red imaginaria con tres seres vivos y flechas que expliquen cómo se relacionan. No todos necesitan estar conectados directamente."
      },
      {
        "id": "science-3",
        "title": "Cuidar un espacio común",
        "body": "Imagina que una zona del patio se queda sin sombra. Compara cómo podría cambiar el suelo y dónde buscarían refugio algunos animales. Propón una mejora pequeña, describe qué observarías antes y después y explica cómo evitar molestar a los seres vivos."
      }
    ]
  }
];
  function offline() {
    const actor = app.user();
    const own = row => row.teacherId === actor?.id;
    const sessions = rows(app.state.academic?.sessions);
    const ownSessions = sessions.filter(own);
    const timetable = rows(app.state.academic?.timetable).map(row => {
      const assigned = sessions.find(item => item.time === row.time && item.subject === row.subject && item.group === row.group);
      return { ...row, teacherId: assigned?.teacherId || row.teacherId };
    }).filter(own).map((row, index) => ({ ...row, id: `workspace-class-${index}`, day: 1, kind: 'class' }));
    const courses = rows(app.state.lms?.courses).filter(own);
    const groups = new Set([...ownSessions.map(row => row.group), ...courses.map(course => course.group)]);
    const studentIds = new Set([...ownSessions.flatMap(item => rows(item.attendance).map(record => record.studentId)), ...courses.flatMap(course => course.students || [])]);
    if (groups.size) timetable.push({ id: 'break-3a', day: 1, kind: 'break', time: '10:50–11:20', subject: 'Recreo', room: 'Patio', group: '3A' });
    const subjects = [...new Set([...timetable.filter(row => row.kind === 'class').map(row => row.subject), ...courses.map(course => course.title)])];
    const students = app.students.filter(student => studentIds.has(student.id)).map(student => ({ ...student, stage: 'Primaria', level: 3, academicYear: '2026/2027', tutorName: 'Clara Romero', subjects: courses.filter(course => course.students?.includes(student.id)).map(course => course.title), grades: rows(app.state.academic?.grades).filter(grade => grade.studentId === student.id && subjects.includes(grade.subject)) }));
    const teachers = app.people.filter(person => ['teacher', 'tutor'].includes(person.role) && groups.has(person.group)).map(person => ({ ...person, subjects: rows(app.state.academic?.timetable).filter(row => row.teacherId === person.id).map(row => row.subject) }));
    return { teacherId: actor.id, academicYear: '2026/2027', students, teachers, timetable, courses, materials: rows(app.state.lms?.materials).filter(item => courses.some(course => course.id === item.courseId)), books: books.filter(book => courses.some(course => course.id === book.courseId)) };
  }
  function data() { return app.isConnected ? app.state.workspace : offline(); }
  function roster(workspace) {
    const students = rows(workspace.students);
    return `<div class="workspace-section-head"><h2>Alumnado de tu ámbito</h2><span class="badge">${students.length} estudiantes</span></div><p class="muted">Fichas ficticias del curso ${esc(workspace.academicYear)}. Solo muestran información académica disponible para tu cuenta.</p><div class="workspace-roster">${students.map(student => `<details class="student-sheet" ${disclosure(`student:${student.id}`)}><summary><span class="student-initials" aria-hidden="true">${esc(student.name?.split(' ').map(part => part[0]).slice(0, 2).join(''))}</span><span><strong>${esc(student.name)}</strong><small>${esc(student.stage || 'Primaria')} · ${esc(student.level || '3')} · Grupo ${esc(student.group)}</small></span><span class="student-open">Ver ficha</span></summary><div class="student-sheet-body"><dl class="workspace-facts"><div><dt>Identificador ficticio</dt><dd>${esc(student.id)}</dd></div><div><dt>Curso académico</dt><dd>${esc(student.academicYear || workspace.academicYear)}</dd></div><div><dt>Tutoría</dt><dd>${esc(student.tutorName || 'Sin asignación disponible')}</dd></div></dl><h3>Materias de tu ámbito</h3><ul class="workspace-subjects">${(Array.isArray(student.subjects) ? student.subjects : []).map(subject => `<li>${esc(subject)}</li>`).join('') || '<li>No hay materias cargadas en este ámbito.</li>'}</ul><h3>Calificaciones disponibles</h3>${rows(student.grades).length ? `<div class="table-wrap"><table><caption class="sr-only">Calificaciones de ${esc(student.name)}</caption><thead><tr><th>Materia</th><th>Periodo</th><th>Nota</th></tr></thead><tbody>${rows(student.grades).map(grade => `<tr><td>${esc(grade.subject)}</td><td>${esc(grade.period)}</td><td>${esc(grade.grade)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Todavía no hay calificaciones disponibles en tus materias.</p>'}<a class="button secondary" href="#academic">Consultar Académico</a></div></details>`).join('') || '<p class="empty">No hay alumnado asignado a tu ámbito.</p>'}</div><section class="workspace-staff"><h2>Equipo docente del grupo</h2><p class="muted">Referencia de asignaciones; esta vista no envía mensajes ni cambia responsabilidades.</p><div class="grid grid-2">${rows(workspace.teachers).map(teacher => `<article><h3>${esc(teacher.name)}</h3><p>${esc(teacher.label || 'Docente')} · ${esc(teacher.group || 'Grupo de tu ámbito')}</p><p class="muted">${esc((teacher.subjects || []).join(', '))}</p></article>`).join('') || '<p class="empty">No hay asignaciones docentes disponibles.</p>'}</div></section>`;
  }
  function schedule(workspace) {
    const timetable = rows(workspace.timetable).filter(row => String(row.day ?? 1) === day).sort((a, b) => String(a.time).localeCompare(String(b.time)));
    return `<div class="workspace-section-head"><h2>Horario y recreo</h2><a href="#academic">Abrir asistencia y sesiones</a></div><form data-action="workspace-day" class="toolbar"><label class="field">Día de la semana<select name="day">${['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'].map((label, index) => `<option value="${index + 1}" ${day === String(index + 1) ? 'selected' : ''}>${label}</option>`).join('')}</select></label><button class="button secondary" type="submit">Ver día</button></form><p class="muted">Las clases corresponden a tu ámbito. El recreo es un periodo ficticio del grupo; no representa una guardia ni una obligación de vigilancia.</p><ol class="workspace-schedule">${timetable.map(item => `<li class="${item.kind === 'break' ? 'workspace-break' : ''}"><time>${esc(item.time)}</time><div><h3>${esc(item.subject)}</h3><p>${esc(item.group)} · ${esc(item.room)}</p></div><span class="badge">${item.kind === 'break' ? 'Recreo de demostración' : 'Clase'}</span></li>`).join('') || '<li class="empty">No hay periodos cargados para este día. La demostración incluye la jornada del lunes 9 de noviembre.</li>'}</ol><p class="muted">El acceso a Académico abre el módulo; allí puedes seleccionar la sesión para pasar lista, cerrar o consultar su historial.</p>`;
  }
  function library(workspace) {
    const courses = rows(workspace.courses);
    const courseName = id => courses.find(course => course.id === id)?.title || 'Curso de tu ámbito';
    return `<div class="workspace-section-head"><h2>Libros y materiales</h2><a href="#lms">Abrir actividades y programación</a></div><p class="muted">Libros ficticios con textos originales de EDUcaT. No son obras editoriales digitalizadas ni una distribución de libros con licencia.</p><div class="workspace-books">${rows(workspace.books).map(book => `<article class="workspace-book"><header><p>${esc(courseName(book.courseId))}</p><h3>${esc(book.title)}</h3><p>${esc(book.author)} · ${esc(book.edition)}</p></header><p>${esc(book.description)}</p><div class="book-chapters">${rows(book.chapters).map(chapter => `<details ${disclosure(`book:${book.id}:${chapter.id}`)}><summary>${esc(chapter.title)}</summary><div class="book-reading">${String(chapter.body || '').split(/\n+/).filter(Boolean).map(paragraph => `<p>${esc(paragraph)}</p>`).join('')}</div></details>`).join('')}</div></article>`).join('') || '<p class="empty">No hay libros asignados a tus cursos.</p>'}</div><h2>Materiales reutilizables</h2><p class="muted">Recursos estándar y adaptados disponibles por curso. Las adaptaciones describen el material, sin identificar a ningún estudiante.</p><div class="grid grid-2">${rows(workspace.materials).map(material => `<article class="card"><span class="badge">${esc(material.type || (material.adapted ? 'Recurso adaptado' : 'Recurso estándar'))}</span><h3>${esc(material.title)}</h3><p>${esc(material.body)}</p><p class="muted">${esc(courseName(material.courseId))}</p><a class="button secondary" href="data:text/plain;charset=utf-8,${encodeURIComponent(String(material.body || ''))}" download="${esc(material.id)}.txt">Descargar texto</a></article>`).join('') || '<p class="empty">No hay materiales disponibles para tus cursos.</p>'}</div>`;
  }
  function render() {
    // The DOM can change before its queued toggle event fires; snapshot it first.
    for (const element of document.querySelectorAll?.('details[data-workspace-detail]') || []) rememberDisclosure(element);
    if (!roles.includes(app.user()?.role)) return '<p class="notice">Mi aula no está disponible para esta cuenta.</p>';
    const workspace = data();
    if (!workspace || !Array.isArray(workspace.students) || !Array.isArray(workspace.timetable) || !Array.isArray(workspace.books)) return '<section class="page-header"><h1>Mi aula</h1></section><p class="notice" role="alert">No se ha podido cargar tu aula. No se han sustituido los datos del servidor por una demostración local.</p><button class="button" data-action="workspace-reload">Volver a cargar</button>';
    return `<div class="workspace"><header class="page-header"><p>Académico / Curso ${esc(workspace.academicYear)}</p><h1>Mi aula</h1><p>Tu alumnado, tu horario y los materiales que acompañan tus clases.</p></header><nav class="workspace-navigation" aria-label="Secciones de Mi aula">${[['students', 'Alumnado'], ['schedule', 'Horario'], ['books', 'Libros y materiales']].map(([id, label]) => `<button class="button ${section === id ? '' : 'secondary'}" data-action="workspace-section" data-section="${id}" aria-pressed="${section === id}">${label}</button>`).join('')}</nav><section class="workspace-content">${section === 'students' ? roster(workspace) : section === 'schedule' ? schedule(workspace) : library(workspace)}</section></div>`;
  }
  app.register({ id: 'workspace', title: 'Mi aula', area: 'academic', roles, render, actions: {
    'workspace-section': button => { if (!roles.includes(app.user()?.role) || !['students', 'schedule', 'books'].includes(button.dataset.section)) return; section = button.dataset.section; app.refresh(); document.querySelector(`[data-action="workspace-section"][data-section="${section}"]`)?.focus(); },
    'workspace-day': form => { const selected = new FormData(form).get('day'); if (!['1', '2', '3', '4', '5'].includes(selected)) return; day = selected; app.refresh(); document.querySelector('[data-action="workspace-day"] select')?.focus(); },
    'workspace-reload': () => app.reloadConnected?.()
  } });
})();
