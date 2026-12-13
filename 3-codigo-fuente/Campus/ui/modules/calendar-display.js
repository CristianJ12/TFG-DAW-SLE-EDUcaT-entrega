(() => {
  'use strict';
  const app = window.Edu;
  const { esc } = app;
  const teaching = actor => ['teacher', 'tutor'].includes(actor?.role);
  const zonedDate = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(?:\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/;
  const previewTeacher = actor => actor?.id === 'u-teacher' && actor.role === 'teacher' && actor.group === '3A';
  const weekdays = new Map([['MON', 'Lunes'], ['TUE', 'Martes'], ['WED', 'Miércoles'], ['THU', 'Jueves'], ['FRI', 'Viernes']]);
  const wallTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  let actorId = null;
  let events = [];
  let preview = [];

  app.calendar = {
    clear() {
      actorId = null;
      events = [];
      preview = [];
      // Do not rerender forms just to remove a stale calendar.
      document.getElementById?.('calendar-minimum')?.remove?.();
    },
    replace(result) {
      this.clear();
      if (!teaching(result.user) || !result.user.id) return;
      actorId = result.user.id;
      if (result.capabilities?.calendarRead === true && Array.isArray(result.calendar)) {
        events = result.calendar.filter(event => event && ['title', 'startsAt', 'zone', 'centerId', 'group'].every(key => typeof event[key] === 'string' && event[key])
          && zonedDate.test(event.startsAt) && Number.isFinite(Date.parse(event.startsAt)));
      }
      const sample = result.syntheticTimetablePreview;
      if (previewTeacher(result.user) && sample?.group === '3A' && Array.isArray(sample.lessons)) {
        preview = sample.lessons.filter(row => row && weekdays.has(row.day) && wallTime.test(row.start) && wallTime.test(row.end)
          && row.start < row.end && typeof row.subject === 'string' && row.subject);
      }
    },
    render(actor) {
      if (!teaching(actor) || actor.id !== actorId) return '';
      const lessons = previewTeacher(actor) ? preview : [];
      if (!events.length && !lessons.length) return '';
      const entries = events.map(event => {
        // Display the source wall time and numeric offset, not the browser's local zone.
        const [, date, time, offset] = zonedDate.exec(event.startsAt);
        const gmt = offset === 'Z' ? 'GMT' : `GMT${offset[0]}${Number(offset.slice(1, 3))}${offset.endsWith(':00') ? '' : offset.slice(3)}`;
        return `<li><strong>${esc(event.title)}</strong> · ${esc(event.centerId)} · Grupo ${esc(event.group)} · <time datetime="${esc(event.startsAt)}">${esc(date)} ${esc(time)} ${esc(gmt)} (${esc(event.zone)})</time></li>`;
      }).join('');
      const eventsMarkup = events.length ? `<h2 id="calendar-title">Calendario mínimo</h2><p>Solo eventos sintéticos. El horario completo queda pendiente de F02/F03.</p><ul>${entries}</ul>` : '';
      const title = 'Vista previa del horario sintético · Grupo 3A';
      const heading = events.length ? `<h3>${title}</h3>` : `<h2 id="calendar-title">${title}</h2>`;
      const previewMarkup = lessons.length ? `${heading}
        <p>Muestra semanal del grupo. No es el horario operativo ni una lista de clases asignadas al docente.</p>
        <ul>${lessons.map(row => `<li>${weekdays.get(row.day)} · <time datetime="${esc(row.start)}">${esc(row.start)}</time>–<time datetime="${esc(row.end)}">${esc(row.end)}</time> · ${esc(row.subject)}</li>`).join('')}</ul>` : '';
      return `<section id="calendar-minimum" class="card" aria-labelledby="calendar-title">${eventsMarkup}${previewMarkup}</section>`;
    }
  };
})();
