(() => {
  'use strict';
  const app = window.Edu;
  const drafts = new Map();
  const key = scope => JSON.stringify([app.user()?.id, scope.centerId, scope.group, scope.date, scope.sessionId]);
  const { esc } = app;

  function interval(row) {
    if (typeof row.time !== 'string') return null;
    const time = row.time.match(/^((?:[01]\d|2[0-3]):[0-5]\d)[–-]((?:[01]\d|2[0-3]):[0-5]\d)$/);
    return time && time[1] < time[2] ? { start: time[1], end: time[2] } : null;
  }

  function nextClass(row, sessions) {
    const span = interval(row);
    if (!span) return null;
    const later = sessions.filter(other => other.date === row.date && other.teacherId === row.teacherId
      && (row.centerId && row.centerId !== 'demo-campus' ? other.centerId === row.centerId : other.group === row.group) && other.closed === false && other.id !== row.id);
    if (later.some(other => !interval(other))) return null;
    const ordered = later.filter(other => interval(other).start >= span.end)
      .sort((a, b) => interval(a).start.localeCompare(interval(b).start));
    if (ordered[1] && interval(ordered[0]).start === interval(ordered[1]).start) return null;
    return ordered[0] || null;
  }

  function summary(row) {
    if (!row.closed || row.teacherId !== app.user()?.id || !row.rollCall) return '';
    const next = nextClass(row, app.state.academic.sessions);
    const action = next?.startClassAvailable
      ? `<button type="button" class="button secondary" data-next-class="${esc(next.id)}" data-next-group="${esc(next.group)}" data-next-date="${esc(next.date)}">Ir a la siguiente clase</button>` : '';
    return `<div data-closed-session="${esc(row.id)}" tabindex="-1"><p>Clase cerrada. ${next
      ? `Siguiente sesión disponible · ${esc(next.subject)} · ${esc(next.time)}`
      : 'Consulta el horario para ver las demás actividades.'}</p>${action}</div>`;
  }

  function render(scope, row, locked) {
    if (!row?.rollCall?.readyToContinue || row.closed !== false || app.state.academic.dayClosed) return '';
    const saved = drafts.get(key(scope));
    return `<form class="card stack" data-class-close="${esc(row.id)}" data-date="${esc(scope.date)}" data-group="${esc(scope.group)}">
      <h3>Cierre de clase · ${esc(row.subject)}</h3>
      <label class="field">Contenido impartido<textarea name="covered" maxlength="240" required>${esc(saved?.covered ?? row.lesson ?? '')}</textarea></label>
      <label class="field">Deberes (o «No asignados»)<textarea name="homework" maxlength="240" required>${esc(saved?.homework ?? (row.homework || 'No asignados'))}</textarea></label>
      <p>Al cerrar, la ficha queda en solo lectura. Guarda antes las incidencias y los imprevistos privados. Solo podrás consultarlos mientras la clase esté abierta.</p>
      <button class="button" type="submit"${locked ? ' disabled' : ''}>Cerrar clase</button></form>`;
  }

  const scopeOf = form => app.p0.attendanceScope({ id: form.dataset.classClose, ...form.dataset });
  function bind(submit) {
    document.addEventListener('input', ({ target }) => {
      const form = target.form;
      if (!form?.dataset.classClose) return;
      drafts.set(key(scopeOf(form)), { covered: form.elements.covered.value, homework: form.elements.homework.value });
    });
    document.addEventListener('submit', event => {
      const form = event.target;
      if (!form.dataset.classClose) return;
      event.preventDefault();
      const scope = scopeOf(form);
      const covered = form.elements.covered.value.trim();
      const homework = form.elements.homework.value.trim();
      if (!covered || !homework) return app.toast('Completa ambos campos antes del cierre.', 'error');
      if (!window.confirm('¿Cerrar esta clase? Se perderán los cambios sin guardar.')) return;
      const attempt = drafts.get(key(scope));
      const id = attempt?.covered === covered && attempt?.homework === homework && attempt.id || crypto.randomUUID();
      drafts.set(key(scope), { covered, homework, id });
      submit(scope, { covered, homework }, id);
    });
    document.addEventListener('click', event => {
      const target = event.target.closest('[data-next-class]')?.dataset;
      if (!target?.nextClass) return;
      const buttons = [...document.querySelectorAll('[data-action="class-start"]')].filter(b => !b.disabled && b.dataset.sessionId === target.nextClass
        && b.dataset.group === target.nextGroup && b.dataset.date === target.nextDate);
      if (buttons.length === 1) buttons[0].focus();
    });
  }

  function verify(result, scope, fields) {
    const matches = result.state.academic.sessions.filter(s => s.id === scope.sessionId && s.group === scope.group
      && s.date === scope.date && (s.centerId ?? 'demo-campus') === (scope.centerId ?? 'demo-campus') && s.teacherId === result.user.id);
    const row = matches[0];
    if (matches.length !== 1 || row.closed !== true || row.lesson !== fields.covered || row.homework !== fields.homework) {
      throw new Error('No se pudo confirmar el cierre. Consulta la ficha antes de repetir.');
    }
    drafts.delete(key(scope));
  }

  app.classClose = { render, summary, bind, verify, nextClass, reset: () => drafts.clear() };
})();
