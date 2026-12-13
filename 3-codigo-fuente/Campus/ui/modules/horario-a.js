(() => {
  'use strict';
  const app = window.Edu;
  const { esc } = app;
  const roles = ['teacher', 'tutor'];
  const tabs = new Map([['mio', 'Mi horario'], ['centro', 'Horario del centro'], ['guardias', 'Mis guardias']]);
  const weekday = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', timeZone: 'UTC' });
  const calendarDate = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const times = /^((?:[01]\d|2[0-3]):[0-5]\d)\s*[–-]\s*((?:[01]\d|2[0-3]):[0-5]\d)$/;
  let active = 'mio';
  let activeAccount;

  function dateOf(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(value + 'T00:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
  }

  function weekOf(date) {
    const monday = new Date(date);
    monday.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(monday);
      day.setUTCDate(monday.getUTCDate() + index);
      return day;
    });
  }

  function visibleSessions(actor, days) {
    const dates = new Set(days.map(day => day.toISOString().slice(0, 10)));
    const sessions = app.state.academic?.sessions;
    if (!Array.isArray(sessions)) return [];
    return sessions.flatMap(row => {
      if (!row || row.teacherId !== actor.id || typeof row.id !== 'string' || !row.id ||
          !dates.has(row.date) || typeof row.subject !== 'string' || !row.subject.trim()) return [];
      const slot = typeof row.time === 'string' && times.exec(row.time);
      if (!slot || slot[1] >= slot[2]) return [];
      return [{ ...row, time: slot[1] + '–' + slot[2] }];
    });
  }

  function description(row) {
    return `<strong>${esc(row.subject)}</strong>` +
      [row.group, row.room, row.substitution === true ? 'Sustitución asignada' : '', row.unavailableReason]
        .filter(value => typeof value === 'string' && value.trim()).map(value => `<span>${esc(value)}</span>`).join('');
  }

  function timetable(days, rows) {
    const slots = [...new Set(rows.map(row => row.time))].sort();
    const dayRows = day => rows.filter(row => row.date === day.toISOString().slice(0, 10));
    const heading = day => esc(weekday.format(day));
    return `<table class="horario-a-grid">
      <caption>Semana por franjas</caption>
      <thead><tr><th scope="col">Franja</th>${days.map(day => `<th scope="col">${heading(day)}</th>`).join('')}</tr></thead>
      <tbody>${slots.map(slot => `<tr><th scope="row">${esc(slot)}</th>${days.map(day => {
        const entries = dayRows(day).filter(row => row.time === slot);
        return `<td>${entries.map(row => `<div class="horario-a-entry">${description(row)}</div>`).join('') || '<span aria-label="Sin sesión">—</span>'}</td>`;
      }).join('')}</tr>`).join('')}</tbody></table>
      <div class="horario-a-days">${days.map(day => {
        const entries = dayRows(day).sort((a, b) => a.time.localeCompare(b.time));
        return `<section><h3>${heading(day)}</h3>${entries.length ? `<ul>${entries.map(row => `<li class="horario-a-entry"><span>${esc(row.time)}</span>${description(row)}</li>`).join('')}</ul>` :
          '<p>Sin sesiones disponibles para este día.</p>'}</section>`;
      }).join('')}</div>`;
  }

  const subjects = {
    PRI_LENG: 'Lengua', PRI_MATE: 'Matemáticas', PRI_NATU: 'Ciencias Naturales',
    PRI_SOCI: 'Ciencias Sociales', PRI_ING: 'Inglés', PRI_EF: 'Educación Física',
    PRI_MUS: 'Música', PRI_ART: 'Plástica', PRI_REL: 'Religión'
  };

  function sample() {
    const week = app.state.demoWeek;
    return app.capabilities.demoOptions?.samples === true && week && Array.isArray(week.slots) &&
      dateOf(week.monday)?.getUTCDay() === 1 ? week : null;
  }

  function sampleRoles() {
    return sample() ? [...roles, 'student'] : roles;
  }

  function schoolWeek(week, student) {
    const days = weekOf(dateOf(week.monday)).slice(0, 5);
    const dates = days.map(day => day.toISOString().slice(0, 10));
    const rows = week.slots.filter(slot => dates.includes(slot.date) &&
      (['lesson', 'break'].includes(slot.kind) || (!student && ['duty', 'event'].includes(slot.kind))));
    const periods = [...new Set(rows.map(slot => slot.start + '–' + slot.end))].sort();
    const counts = kind => rows.filter(slot => slot.kind === kind).length;
    const visible = rows.filter(slot => active === 'mio' || slot.kind === (active === 'centro' ? 'event' : 'duty'));
    const heading = day => weekday.format(day).replace(/^./, c => c.toUpperCase());
    const time = slot => slot.start + '–' + slot.end;
    const entry = slot => {
      const title = subjects[slot.title] || slot.title;
      const group = slot.kind === 'lesson' && !student ? ' · ' + slot.group.replace(/^PRI-(\d)([A-Z])$/, '$1.º $2') : '';
      return `<span class="horario-a-entry" data-kind="${esc(slot.kind)}">${esc(title + group)}</span>`;
    };
    const grid = `<table class="horario-a-grid">
      <caption>Semana por franjas</caption>
      <thead><tr><th scope="col" aria-label="Franja"></th>${days.map(day => `<th scope="col">${heading(day)}</th>`).join('')}</tr></thead>
      <tbody>${periods.map(period => `<tr><th scope="row">${esc(period)}</th>${dates.map(date => {
        const slot = visible.find(item => item.date === date && time(item) === period);
        return `<td>${slot ? entry(slot) : ''}</td>`;
      }).join('')}</tr>`).join('')}</tbody></table>`;
    const empty = { centro: 'Sin eventos del centro este día', guardias: 'Sin guardia este día', mio: 'Día libre' };
    const list = days.map((day, i) => {
      const items = visible.filter(slot => slot.date === dates[i]);
      const content = items.map(slot => `<li><b>${esc(time(slot))}</b>${entry(slot)}</li>`).join('');
      return `<section><h2>${heading(day)}</h2>${items.length ? `<ul>${content}</ul>` : `<p>${empty[active]}</p>`}</section>`;
    }).join('');
    const summary = student ? `${counts('lesson')} clases · ${counts('break')} recreos` :
      `${counts('lesson')} clases y tutorías · ${counts('duty')} guardias · ${counts('event')} franjas de eventos del centro`;
    const views = student ? [['mio','Mi horario']] : [...tabs];
    const formatter = new Intl.DateTimeFormat('es-ES', {day:'numeric', month:'long', timeZone:'UTC'});
    const range = days[0].getUTCMonth() === days[4].getUTCMonth()
      ? days[0].getUTCDate() + ' al ' + formatter.format(days[4]) : formatter.formatRange(days[0], days[4]);
    const recess = rows.find(slot => slot.kind === 'break');
    return `<main id="contenido" tabindex="-1" class="horario-a horario-a-sample" data-view="${active}" aria-labelledby="horario-a-title">
      <a class="horario-a-back" href="#home">‹ Volver a ${student ? 'Inicio' : 'Mi día'}</a>
      <header><h1 id="horario-a-title">Horario</h1>
        <p>${summary} · Semana de ejemplo</p>
        <p>Solo lectura. Si ves un error en tu horario, avisa a Jefatura.</p>
      </header>
      <div class="horario-a-tools">
        <div class="horario-a-segment" role="tablist" aria-label="Qué ver">${views.map(([key,label]) =>
          `<button type="button" id="ha-${key}" role="tab" data-action="horario-a-view" data-view="${key}"
            aria-controls="ha-semana" aria-selected="${key === active}" tabindex="${key === active ? '0' : '-1'}">${label}</button>`).join('')}</div>
        <p>Semana del ${range}</p>
      </div>
      <section id="ha-semana" role="tabpanel" aria-labelledby="ha-${active}" class="horario-a-card" tabindex="0">
        ${grid}<div class="horario-a-days">${list}</div>
        ${recess ? `<p>Horario de ejemplo del centro · Entrada ${esc(periods[0].slice(0, 5))}, recreo ${esc(time(recess))}, última franja ${esc(periods.at(-1))}.</p>` : ''}
      </section>
    </main>`;
  }

  // La cabecera compartida se monta junto a la vista en la misma actualización.
  function syncHeader(actor) {
    const focused = document.activeElement?.closest?.('.horario-a-segment button')?.dataset.view;
    queueMicrotask(() => {
      if (window.location.hash !== '#horario' || app.user()?.id !== actor.id) return;
      const header = document.querySelector('.day-bar header');
      if (header) {
        for (const link of header.querySelectorAll('.nav a')) {
          const selected = link.getAttribute('href') === '#horario';
          link.classList.toggle('on', selected);
          if (selected) link.setAttribute('aria-current', 'page');
          else link.removeAttribute('aria-current');
        }
        if (actor.role === 'student') {
          const role = header.querySelector('.yo .eye');
          if (role) role.textContent = 'Alumnado';
          const home = header.querySelector('.nav a[href="#home"]');
          if (home) home.textContent = 'Inicio';
        }
      }
      if (focused && document.activeElement === document.body) {
        document.querySelector('.horario-a-segment button[data-view="' + active + '"]')?.focus({preventScroll:true});
      }
    });
  }

  document.addEventListener('keydown', event => {
    const button = event.target.closest?.('.horario-a-sample [role="tab"]');
    if (!button || event.ctrlKey || event.metaKey || event.altKey) return;
    const items = [...button.parentElement.querySelectorAll('[role="tab"]')];
    const current = items.indexOf(button);
    const index = { ArrowRight: (current + 1) % items.length, ArrowLeft: (current + items.length - 1) % items.length,
      Home: 0, End: items.length - 1 }[event.key];
    if (!Number.isInteger(index)) return;
    event.preventDefault();
    selectView(items[index]);
  });

  const allowed = actor => app.isConnected && sampleRoles().includes(actor?.role) && !!actor.id &&
    app.capabilities.appointmentsOnly !== true;

  let chosenWeek, weekRequest;
  const nominalWeek = actor => roles.includes(actor.role) && !app.capabilities.demoOptions &&
    typeof app.capabilities.teacherDay === 'boolean';

  async function pickWeek(form, event) {
    const actor = app.user();
    if (!actor || !allowed(actor) || !nominalWeek(actor) || location.hash !== '#horario') return;
    const picked = dateOf(new FormData(form).get('week-date'));
    const currentMonday = weekOf(dateOf(app.today))[0];
    const monday = picked ? weekOf(picked)[0] : currentMonday;
    const step = event.submitter?.value;
    if (step === 'today') monday.setTime(currentMonday.getTime());
    if (step === 'prev' || step === 'next') monday.setUTCDate(monday.getUTCDate() + (step === 'prev' ? -7 : 7));
    const key = monday.toISOString().slice(0, 10);
    if (!dateOf(key)) return;
    weekRequest?.abort();
    const request = new AbortController();
    weekRequest = request;
    const status = form.querySelector('[role="status"]');
    status.textContent = 'Cargando semana…';
    try {
      const response = await fetch('/api/teacher-schedule/week?monday=' + encodeURIComponent(key),
        {credentials:'same-origin', cache:'no-store', signal:request.signal});
      if (!response.ok) throw new Error('Semana no disponible');
      const data = await response.json();
      if (request.signal.aborted || app.user()?.id !== actor.id || location.hash !== '#horario' ||
          !nominalWeek(app.user())) return;
      if (data.monday !== key || !Array.isArray(data.slots)) throw new Error('Semana no disponible');
      chosenWeek = data;
      active = 'mio';
      app.refresh();
      document.querySelector('#ha-week-label')?.focus({preventScroll:true});
    } catch (error) {
      if (!request.signal.aborted) {
        const current = document.querySelector('.horario-a-week-picker [role="status"]');
        if (current && app.user()?.id === actor.id) current.textContent = 'No se pudo consultar la semana.';
      }
    }
  }

  function render() {
    const actor = app.user();
    if (!allowed(actor)) return '';
    if (activeAccount !== actor.id) {
      activeAccount = actor.id;
      chosenWeek = undefined;
      weekRequest?.abort();
      active = 'mio';
    }
    syncHeader(actor);
    const weekData = sample();
    if (weekData) return schoolWeek(weekData, actor.role === 'student');
    const today = dateOf(app.today);
    const nominal = nominalWeek(actor);
    const selected = nominal ? chosenWeek : undefined;
    const first = selected ? dateOf(selected.monday) : today;
    const week = first ? weekOf(first) : [];
    const rows = selected ? selected.slots.map(slot => ({
      ...slot, time: slot.start + '–' + slot.end
    })) : visibleSessions(actor, week);
    const substitutions = rows.filter(row => row.substitution === true);
    const visible = active === 'guardias' ? substitutions : rows;
    const days = week.filter((day, index) => index < 5 || rows.some(row => row.date === day.toISOString().slice(0, 10)));
    const range = first ? `Semana del ${calendarDate.format(week[0])} al ${calendarDate.format(week[6])}` : 'Semana no disponible';
    const empty = active === 'centro' ? 'El horario general del centro no está disponible en esta sesión.' :
      active === 'guardias' ? 'No hay sustituciones asignadas en las sesiones disponibles. El cuadrante general de guardias no está disponible.' :
      today ? 'No hay sesiones autorizadas disponibles para esta semana.' : 'No se dispone de una fecha de referencia para consultar el horario.';
    return `<section class="horario-a" data-view="${active}" aria-labelledby="horario-a-title">
      <a class="horario-a-back" href="#home">‹ Volver a Mi día</a>
      <header><h1 id="horario-a-title">Horario</h1>
        <p>${rows.length} sesiones disponibles · ${substitutions.length} sustituciones asignadas</p>
        <p>Solo lectura. Si ves un error en tu horario, avisa a Jefatura.</p>
      </header>
      ${nominal && first ? `<form class="horario-a-week-picker" data-action="horario-a-pick-week">
        <label for="ha-week-date">Fecha de la semana</label>
        <input id="ha-week-date" name="week-date" type="date" value="${week[0].toISOString().slice(0, 10)}">
        <button type="submit" value="choose">Ver semana</button>
        <button type="submit" value="prev">Semana anterior</button>
        <button type="submit" value="next">Semana siguiente</button>
        <button type="submit" value="today" formnovalidate>Semana actual</button>
        <span role="status"></span>
      </form>` : ''}
      <div class="horario-a-tools">
        <div class="horario-a-segment" role="group" aria-label="Qué ver">${Array.from(tabs, ([key, label]) =>
          `<button type="button" data-action="horario-a-view" data-view="${key}" aria-pressed="${key === active}">${label}</button>`).join('')}</div>
        <p id="ha-week-label" tabindex="-1">${esc(range)}</p>
      </div>
      <section class="horario-a-card" aria-labelledby="horario-a-week">
        <h2 id="horario-a-week">Semana por franjas</h2>
        ${active === 'centro' || !visible.length ? `<p class="horario-a-empty" role="status">${empty}</p>` : timetable(days, visible)}
        ${active === 'guardias' && visible.length ? '<p>Solo se muestran sustituciones asignadas. El cuadrante general de guardias no está disponible.</p>' : ''}
      </section>
    </section>`;
  }

  function selectView(button) {
    const view = button.dataset.view;
    if (!allowed(app.user()) || app.user()?.role === 'student' || window.location.hash !== '#horario' || !tabs.has(view) || active === view) return;
    active = view;
    app.refresh();
    document.querySelector(`.horario-a [data-view="${view}"]`)?.focus();
  }

  window.addEventListener('hashchange', () => {
    if (window.location.hash !== '#horario') {
      active = 'mio';
      chosenWeek = undefined;
      weekRequest?.abort();
    }
  });
  app.register({ id: 'horario', title: 'Horario', area: 'academic', get roles() { return sampleRoles(); }, render, actions: { 'horario-a-view': selectView, 'horario-a-pick-week': pickWeek } });
})();
