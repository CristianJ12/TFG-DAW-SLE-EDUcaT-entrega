(() => {
  'use strict';
  const app = window.Edu;
  const { esc } = app;
  const records = value => Array.isArray(value) ? value.filter(row => row && typeof row === 'object') : [];
  const text = (value, fallback = '—') => esc(typeof value === 'string' && value.trim() ? value : fallback);
  const sameSlot = (left, right) => typeof left.time === 'string' && typeof left.subject === 'string' &&
    left.time === right.time && left.subject === right.subject && left.room === right.room;

  const authorized = (actor, synthetic) => synthetic === true && actor?.id === 'u-teacher' &&
    actor.role === 'teacher' && actor.group === '3A';
  const clockKey = day => `educat:teacher-day:demo-clock:v1:${day}`;
  const unavailable = '<aside class="notice"><strong>Fichaje de entrada y salida no disponible.</strong></aside>';

  function readClock(storage, day) {
    const value = storage.getItem(clockKey(day));
    if (value === null) return null;
    const record = JSON.parse(value);
    function validTime(time) {
      return typeof time === 'string' && time.startsWith(`${day}T`) && new Date(time).toISOString() === time;
    }
    if (!record || !validTime(record.entry) || (record.exit !== null && (!validTime(record.exit) || record.exit < record.entry))) {
      throw new Error('Invalid demo clock record');
    }
    return record;
  }

  async function markClock(action, { synthetic = false, stillGranted = () => true } = {}) {
    if (!stillGranted() || !authorized(app.user(), synthetic)) return { code: 'forbidden' };
    if (!['in', 'out'].includes(action)) return { code: 'invalid' };
    try {
      // All tabs on this origin share the lock. Never overwrite when it is unavailable.
      return await window.navigator.locks.request('educat:teacher-day:demo-clock:v1', () => {
        if (!stillGranted() || !authorized(app.user(), synthetic)) return { code: 'forbidden' };
        const timestamp = new Date().toISOString();
        const day = timestamp.slice(0, 10);
        const storage = window.localStorage;
        const record = readClock(storage, day);
        if (action === 'out' && !record) return { code: 'entry-required' };
        if (action === 'in' ? record : record.exit) return { code: 'unchanged' };
        if (action === 'out' && timestamp < record.entry) return { code: 'unavailable' };
        storage.setItem(clockKey(day), JSON.stringify(action === 'in' ? { entry: timestamp, exit: null } : { entry: record.entry, exit: timestamp }));
        return { code: 'saved' };
      });
    } catch (_) {
      return { code: 'unavailable' };
    }
  }

  function renderClock(enabled) {
    if (enabled !== true) return unavailable;
    try {
      const day = new Date().toISOString().slice(0, 10);
      const record = readClock(window.localStorage, day);
      const canWrite = typeof window.navigator?.locks?.request === 'function';
      const label = record ? 'Registrar salida' : 'Registrar entrada';
      const button = canWrite && !record?.exit ? `<button class="button" type="button" data-action="teacher-day-clock" data-clock="${record ? 'out' : 'in'}">${label}</button>` : '';
      const status = record ? `<p>Entrada: ${esc(record.entry)}</p>${record.exit ? `<p>Salida: ${esc(record.exit)}</p>` : ''}` : '<p>No hay fichajes guardados para hoy.</p>';
      return `<aside class="notice"><strong>Fichaje de demostración · solo en este navegador</strong><p>Fecha UTC: ${esc(day)}. No se envía al servidor.</p>${status}${button}${canWrite ? '' : '<p>Este navegador no permite guardar el fichaje en este contexto.</p>'}</aside>`;
    } catch (_) {
      return unavailable;
    }
  }

  function parseClockView(body, codes, nominal = false) {
    if (!body || !codes.includes(body.code) || typeof body.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.day)) return null;
    const day = new Date(`${body.day}T00:00:00Z`);
    if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== body.day) return null;
    function order(instant) {
      if (typeof instant !== 'string') return null;
      if (nominal) {
        const parsed = new Date(instant);
        if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(instant) || !Number.isFinite(parsed.getTime()) ||
            new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' }).format(parsed) !== body.day) return null;
        return instant.slice(0, 19) + (instant.slice(19, -1).replace(/^\./, '')).padEnd(9, '0');
      }
      if (!instant.startsWith(`${body.day}T`)) return null;
      const match = /^((?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d)(?:\.(\d{1,9}))?Z$/.exec(instant.slice(11));
      return match ? match[1] + (match[2] || '').padEnd(9, '0') : null;
    }
    const entry = order(body.entry), exit = order(body.exit);
    if ((body.entry !== null && !entry) || (body.exit !== null && (!exit || !entry || exit < entry))) return null;
    return { day: body.day, entry: body.entry, exit: body.exit, code: body.code };
  }

  function renderConnectedClock({ view, retry, busy } = {}, nominal) {
    if (retry) return `<aside class="notice"><strong>Fichaje de entrada y salida no disponible.</strong><p><button class="button secondary" type="button" data-action="teacher-day-clock-retry"${busy ? ' disabled' : ''}>Reintentar fichaje</button></p></aside>`;
    if (!view) return unavailable;
    const status = view.entry ? `<p>Entrada: ${esc(view.entry)}</p>${view.exit ? `<p>Salida: ${esc(view.exit)}</p>` : ''}` : '<p>No hay fichajes guardados para hoy.</p>';
    const button = view.exit ? '' : `<button class="button" type="button" data-action="teacher-day-clock" data-clock="${view.entry ? 'out' : 'in'}"${busy ? ' disabled' : ''}>${view.entry ? 'Registrar salida' : 'Registrar entrada'}</button>`;
    return `<aside class="notice"><strong>${nominal ? 'Fichaje' : 'Fichaje de demostración'} · guardado en el servidor</strong><p>${nominal ? 'Fecha de Madrid' : 'Fecha UTC'}: ${esc(view.day)}.</p>${status}${button}</aside>`;
  }

  function closure(session, dayClosed) {
    if (session.closed === true) {
      return `<p>Cerrada · solo lectura</p><dl><dt>Contenido</dt><dd>${text(session.lesson)}</dd><dt>Deberes</dt><dd>${text(session.homework)}</dd><dt>Incidencia interna</dt><dd>${text(session.incident)}</dd></dl>`;
    }
    if (session.closed !== false) return '<p>Estado de cierre no disponible.</p>';
    if (dayClosed) return '<p>El día está cerrado; la sesión es de solo lectura.</p>';
    if (app.isConnected && app.classClose) return '<p>Confirma la asistencia para completar el cierre de clase.</p>';
    if (app.isConnected) return '<p>Pendiente de cierre. Esta revisión conectada no permite guardar el cierre ni incidencias desde aquí.</p>';
    if (typeof session.id !== 'string' || !session.id) return '<p>Pendiente de cierre. El identificador de sesión no está disponible.</p>';
    // Use the existing academic action; this module never writes state.
    return `<p>Pendiente de cierre.</p><form class="form-grid" data-action="academic-close" data-id="${esc(session.id)}">
      <label class="field">Contenido impartido<input name="covered" maxlength="240" required value="${text(session.lesson, '')}"></label>
      <label class="field">Deberes (contenido o «No asignados»)<input name="homework" maxlength="240" required value="${text(session.homework, 'No asignados')}"></label>
      <label class="field">Incidencia interna (opcional)<textarea name="incident" maxlength="500">${text(session.incident, '')}</textarea></label>
      <button class="button" type="submit">Cerrar sesión</button>
    </form>`;
  }

  function offlineSchedule(data, actor) {
    const ownToday = row => row.teacherId === actor.id && row.group === actor.group &&
      (row.date == null || row.date === app.today);
    const sessions = records(data?.sessions).filter(ownToday);
    const schedule = records(data?.timetable).filter(row => ownToday(row) && (row.kind == null || row.kind === 'class'));
    const matched = new Set();
    const rows = schedule.map(slot => {
      const candidates = sessions.filter(row => !matched.has(row) && sameSlot(slot, row));
      const session = candidates.length === 1 ? candidates[0] : null;
      if (session) matched.add(session);
      return { slot, session };
    });
    for (const session of sessions) if (!matched.has(session)) rows.push({ slot: session, session });
    rows.sort((a, b) => String(a.slot.time ?? '').localeCompare(String(b.slot.time ?? '')));
    return `<section class="card"><h2>Horario</h2>${rows.length ? `<ol class="home-agenda">${rows.map(({ slot, session }) => {
        const heading = `${text(slot.time, 'Hora sin indicar')} · ${text(slot.subject, 'Asignatura sin indicar')}`;
        const location = `${text(slot.group)} · ${text(slot.room, 'Aula sin indicar')}`;
        return `<li><div>${session ? `<details><summary>${heading} · Ver ficha de sesión</summary><p>${location}</p>${closure(session, data?.dayClosed === true)}</details>` : `<strong>${heading}</strong><p>${location} · Sin sesión registrada</p>`}</div></li>`;
      }).join('')}</ol>` : `<p class="empty">${Array.isArray(data?.timetable) ? 'No hay clases asignadas para esta jornada.' : 'Horario no disponible.'}</p>`}</section>`;
  }

  // Host contract: opt in only after identifying the synthetic session; an empty result requests the normal home fallback.
  function render({ synthetic = false, nominal = false, clock = false, connectedClock, welcome = '' } = {}) {
    const actor = app.user();
    if (nominal ? !app.isConnected || !['teacher', 'tutor'].includes(actor?.role) : !authorized(actor, synthetic)) return '';

    const data = app.state.academic;
    const agenda = app.isConnected
      ? app.p0?.renderAgenda(actor, session => {
        const heading = `${text(session.time, 'Hora sin indicar')} · ${text(session.subject, 'Asignatura sin indicar')}`;
        const location = `${text(session.group)} · ${text(session.room, 'Aula sin indicar')}`;
        return `<details><summary>${heading} · Ver ficha de sesión</summary><p>${location}</p>${closure(session, data?.dayClosed === true)}</details>`;
      }) || ''
      : offlineSchedule(data, actor);
    const attendance = app.isConnected ? '#attendance-p0' : '#academic';
    return `<section class="page teacher-day" aria-labelledby="teacher-day-title">
      <header class="page-header"><p class="eyebrow">${nominal ? 'Profesorado' : 'Profesorado · Demo'}</p><h1 id="teacher-day-title">${welcome ? 'Buenos días' : 'Hola'}, ${text(actor.name, 'docente')}</h1>${welcome}<p>Mi jornada · ${text(app.today, 'Fecha no disponible')}</p>
      <a class="button" href="${attendance}">Abrir Asistencia</a></header>
      ${app.isConnected ? renderConnectedClock(connectedClock, nominal) : renderClock(clock)}
      ${agenda}
    </section>`;
  }

  function completeHomeClock(host, presentation) {
    const card = host.querySelector('[aria-label="Fichaje"]');
    if (!card || !presentation?.retry) return;
    card.innerHTML = '<h2>Fichaje</h2><p>No se pudo consultar el fichaje.</p>' +
      '<button class="sec" type="button" data-action="teacher-day-clock-retry">Reintentar fichaje</button>';
  }

  app.teacherDay = { render, markClock, parseClockView, completeHomeClock };
})();
