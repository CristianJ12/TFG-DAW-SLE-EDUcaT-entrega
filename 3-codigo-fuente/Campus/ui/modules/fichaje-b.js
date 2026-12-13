(() => {
  'use strict';
  const app = window.Edu;
  const { esc } = app;
  const roles = ['teacher', 'tutor'];
  const nominal = '/api/teacher-clock';
  const demo = nominal + '/demo';
  const dateFormat = options => new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', ...options });
  const full = dateFormat({ dateStyle: 'full' });
  const detail = dateFormat({ weekday: 'long', month: 'long', day: 'numeric' });
  const monthLabel = dateFormat({ year: 'numeric', month: 'long' });
  const time = dateFormat({ hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
  const capitalize = text => text[0].toUpperCase() + text.slice(1);
  const two = n => String(n).padStart(2, '0');
  const hour = instant => time.format(new Date(instant));
  const duration = millis => {
    const minutes = Math.floor(millis / 60000);
    return Math.floor(minutes / 60) + ' h ' + two(minutes % 60);
  };
  const elapsed = row => Date.parse(row.exit) - Date.parse(row.entry);
  let view;

  function endpoint() {
    const actor = app.user();
    if (!app.isConnected || !actor || !roles.includes(actor.role)) return null;
    if (app.capabilities?.teacherDay === true) return nominal;
    if (app.capabilities?.teacherDayDemo === true && actor.id === 'u-teacher' &&
        actor.role === 'teacher' && actor.group === '3A') return demo;
    return null;
  }

  app.fichajeDisponible = () => !!endpoint();
  function reset() {
    if (!view) return;
    const previous = view;
    view = null;
    clearTimeout(previous.timer);
    previous.controller.abort();
  }
  app.resetFichaje = reset;
  window.addEventListener('hashchange', () => { if (location.hash !== '#fichaje') reset(); });
  window.addEventListener('pagehide', reset);
  window.addEventListener('pageshow', event => {
    if (event.persisted && location.hash === '#fichaje') app.refresh();
  });
  const active = s => s && view === s && location.hash === '#fichaje' &&
    app.user()?.id === s.actor && endpoint() === s.path;

  // Usar el mismo validador de fecha, ámbito horario y orden que Mi día.
  function parseMonth(data, path) {
    const parse = row => app.teacherDay.parseClockView({ ...row, code: 'ok' }, ['ok'], path === nominal);
    const today = parse({ day: data?.day, entry: null, exit: null })?.day;
    if (!today || !Array.isArray(data.days) || data.days.length > 31) throw new Error('Mes no disponible');
    const days = new Map();
    for (const raw of data.days) {
      const row = parse(raw);
      if (!row?.entry || row.day.slice(0, 7) !== today.slice(0, 7) || row.day > today || days.has(row.day)) {
        throw new Error('Fichaje no válido');
      }
      days.set(row.day, row);
    }
    return { today, days };
  }

  async function request(s, path, init) {
    const response = await fetch(path, {
      credentials: 'same-origin', cache: 'no-store', signal: s.controller.signal, ...init
    });
    if (!active(s) || !response.ok) throw new Error('Fichaje no disponible');
    return response.json();
  }

  async function enter(s) {
    const { token, headerName } = await request(s, '/api/auth/csrf');
    if (!active(s) || !token) throw new Error('Sesión cambiada');
    const receipt = await request(s, s.path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [headerName || 'X-CSRF-TOKEN']: token },
      body: JSON.stringify({ action: 'in' })
    });
    if (!app.teacherDay.parseClockView(receipt, ['saved', 'unchanged'], s.path === nominal)?.entry) {
      throw new Error('Entrada sin confirmar');
    }
    return receipt.day;
  }

  function update(s, focus) {
    if (!active(s)) return;
    app.refresh();
    if (focus) document.querySelector('.fichaje-b ' + focus)?.focus({ preventScroll: true });
  }

  async function load(s, action = 'read') {
    if (!active(s) || s.busy) return;
    clearTimeout(s.timer);
    s.busy = true;
    const before = s.data;
    const writing = action === 'in';
    if (writing || action === 'retry') {
      s.error = '';
      update(s);
    }
    try {
      const marked = writing ? await enter(s) : null;
      if (!active(s)) return;
      const data = await request(s, s.path + '?calendar=month');
      if (!active(s)) return;
      const current = parseMonth(data, s.path);
      if (marked && current.today === marked && !current.days.has(marked)) throw new Error('Entrada sin confirmar');
      if (writing || current.today !== before?.today) s.selected = current.today;
      s.data = current;
      s.error = '';
    } catch {
      if (!active(s)) return;
      s.data = null;
      s.error = writing ? 'No se pudo confirmar la entrada. Consulta el registro antes de volver a fichar.'
        : 'No se ha podido consultar el fichaje. Vuelve a intentarlo.';
    } finally {
      if (active(s)) {
        s.busy = false;
        const changed = !before || !s.data || before.today !== s.data.today ||
          JSON.stringify([...before.days]) !== JSON.stringify([...s.data.days]);
        if (changed || writing) {
          const selected = document.activeElement?.dataset.day;
          const focus = writing || action === 'retry' ? (s.error ? '.retry' : '#hoyb-t') :
            selected === s.selected ? '.dia.sel' : null;
          update(s, focus);
        }
        // Recoger otro fichaje y el cambio de día sin reemplazar el foco en cada lectura.
        if (s.data) s.timer = setTimeout(() => load(s), 30000);
      }
    }
  }

  function header(actor, routes) {
    const initials = actor.name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
    const allowed = route => routes.includes(route);
    const entries = [['home', 'Mi día'], ['horario', 'Horario'], ['fichaje', 'Fichaje'],
      ['espacio', 'Espacio personal'], ['mis-incidencias', 'Mis incidencias']];
    const links = entries.filter(([id]) => allowed(id)).map(([id, label]) =>
      `<a href="#${id}"${id === 'fichaje' ? ' class="on" aria-current="page"' : ''}>${label}</a>`).join('');
    return `<header class="top">
      <a class="marca" href="#home" title="Ir a mi inicio"><svg role="img" aria-label="EDUcaT" width="36" height="36" viewBox="0 0 128 128"><defs><mask id="cm" maskUnits="userSpaceOnUse" x="0" y="0" width="128" height="128"><rect width="128" height="128" fill="#FFFFFF"></rect><rect x="24" y="42" width="80" height="22" rx="1.5" fill="#000000"></rect><rect x="53" y="42" width="22" height="88" fill="#000000"></rect></mask></defs><g mask="url(#cm)"><path fill="#2456A6" d="M 0,0 H 36 A 28,28 0 0 1 64,28 V 64 H 28 A 28,28 0 0 1 0,36 Z"></path><path fill="#6740A6" d="M 128,0 H 92 A 28,28 0 0 0 64,28 V 64 H 100 A 28,28 0 0 0 128,36 Z"></path><path fill="#276C50" d="M 0,128 V 92 A 28,28 0 0 1 28,64 H 64 V 100 A 28,28 0 0 1 36,128 Z"></path><path fill="#94501D" d="M 128,128 V 92 A 28,28 0 0 0 100,64 H 64 V 100 A 28,28 0 0 0 92,128 Z"></path></g></svg><span>EDUcaT</span></a>
      <nav class="nav" aria-label="Principal">${links}</nav>
      <div class="user">
        ${allowed('messages') ? '<a class="campana" href="#messages" aria-label="Mensajes"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"></rect><path d="M3.5 7.5l8.5 6 8.5-6"></path></svg></a>' : ''}
        ${allowed('notifications') ? '<a class="campana" href="#notifications" aria-label="Avisos"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6 17V11a6 6 0 1112 0v6l1.5 2h-15z"></path><path d="M10 21h4"></path></svg></a>' : ''}
        <a class="yo" href="#profile" aria-label="Mi perfil" title="Mi perfil"><span class="av" aria-hidden="true">${esc(initials)}</span><span class="nom"><b>${esc(actor.name)}</b><br><span class="eye">${actor.role === 'tutor' ? 'Tutoría' : 'Profesor'}</span></span></a>
        <button type="button" class="salir" data-action="logout" aria-label="Salir"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4H6a2 2 0 00-2 2v12a2 2 0 002 2h4M15 8l4 4-4 4M19 12H9"></path></svg><span class="txt">Salir</span></button>
      </div>
    </header>`;
  }

  function todayCard(s) {
    const { today, days } = s.data;
    const row = days.get(today);
    const status = !row ? 'Todavía no has fichado la entrada.' :
      `<span class="ok">Entrada fichada</span> a las <b>${hour(row.entry)}</b>. ` +
      (row.exit ? `Salida fichada a las <b>${hour(row.exit)}</b>.` : 'Sin salida todavía: se ficha al terminar el día.');
    const action = !row ? `<button type="button" class="pri" data-action="fichaje-in"${s.busy ? ' disabled' : ''}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>${s.busy ? 'Fichando…' : 'Fichar entrada'}</button>` :
      row.exit ? '' : '<a class="sec" href="#terminar-dia">Ir a Terminar el día ›</a>';
    return `<section class="card" aria-labelledby="hoyb-t"><div class="hoy"><div class="today-text">
      <p class="eye">Hoy · ${full.format(new Date(today))}</p>
      <h2 id="hoyb-t" tabindex="-1">Tu jornada de hoy</h2><p role="status">${status}</p>
    </div><div>${action}</div></div></section>`;
  }

  function buildMonth(s) {
    const { today, days } = s.data;
    const prefix = today.slice(0, 8);
    const first = new Date(prefix + '01');
    const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    let closed = 0, millis = 0, holidays = 0;
    const items = [];
    for (let n = 1; n <= count; n++) {
      const key = prefix + two(n);
      const date = new Date(key);
      const row = days.get(key);
      const now = today === key;
      const weekend = [0, 6].includes(date.getUTCDay());
      // El único festivo de muestra pertenece al ejemplo de diciembre de la Demo.
      const holiday = !row && s.path === demo && key === '2026-12-08';
      let kind = '', status = 'Sin datos', note = '';
      if (row?.exit) {
        kind = 'd-ok';
        status = 'Completo';
        millis += elapsed(row);
        closed++;
      } else if (now) {
        status = row ? 'En el centro' : 'Sin entrada';
        note = 'La salida se ficha en Terminar el día.';
      } else if (row) {
        status = 'Sin salida';
      } else if (holiday) {
        kind = 'd-fes';
        status = 'Festivo';
        note = 'Día no lectivo: no hay que fichar.';
        holidays++;
      } else if (weekend) {
        kind = 'd-fin';
      } else if (key > today) {
        kind = 'd-fut';
        note = 'Día futuro.';
      }
      items.push({ key, n, row, now, kind, status, note, title: capitalize(detail.format(date)) });
    }
    const missing = days.size - closed - (days.has(today) && !days.get(today).exit ? 1 : 0);
    const summary = [
      days.size === 1 ? '1 día fichado' : days.size + ' días fichados',
      ...(holidays ? [holidays + ' festivo'] : []),
      missing === 1 ? '1 día sin salida' : missing + ' días sin salida',
      duration(millis) + ' en total.'
    ].join(' · ');
    return { start: (first.getUTCDay() + 6) % 7, month: capitalize(monthLabel.format(first)), items, holidays, summary };
  }

  function calendar(s) {
    const { start, month, items, holidays, summary } = buildMonth(s);
    const labels = [...'LMXJVSD'].map(d => `<span class="dn" aria-hidden="true">${d}</span>`).join('');
    const buttons = items.map(({ key, n, title, kind, status, now }) => {
      const selected = key === s.selected;
      return `<button type="button" class="dia ${kind}${now ? ' d-hoy' : ''}${selected ? ' sel' : ''}" data-action="fichaje-day" data-day="${key}" aria-pressed="${selected}" aria-label="${title}${now ? ', hoy' : ''}, ${status}"${kind === 'd-fin' ? ' disabled' : ''}${now ? ' aria-current="date"' : ''}><span>${n}</span><span class="pt" aria-hidden="true"></span></button>`;
    }).join('');
    const { title, row, status, note, now } = items.find(d => d.key === s.selected);
    return `<div class="dos"><section class="card" aria-labelledby="cal-t">
      <div class="cal-head"><h2 id="cal-t">${month}</h2><div class="ley">
        <span><i class="complete"></i>Completo</span><span><i class="today"></i>Hoy</span>
        ${holidays ? '<span><i class="holiday"></i>Festivo</span>' : ''}
      </div></div>
      <div class="cal" role="group" aria-labelledby="cal-t">${labels}${'<span class="dia vac" aria-hidden="true"></span>'.repeat(start)}${buttons}</div>
      <p class="nota">Pulsa un día para ver su detalle.</p></section>
      <section class="card det" aria-labelledby="det-t" aria-live="polite">
        <p class="eye">Detalle del día</p><h2 id="det-t">${title}</h2>
        <dl><dt>Entrada</dt><dd>${row ? hour(row.entry) : now ? 'Sin fichar' : '—'}</dd>
        <dt>Salida</dt><dd>${row?.exit ? hour(row.exit) : now ? 'Al terminar el día' : '—'}</dd>
        <dt>Horas</dt><dd>${row?.exit ? duration(elapsed(row)) : '—'}</dd>
        <dt>Estado</dt><dd>${status}</dd></dl><p class="nota">${note}</p>
      </section></div>
      <section class="card" aria-labelledby="res-t"><div class="summary">
        <div><h2 id="res-t">Este mes</h2><p>${summary}</p></div>
        <div class="pending"><span class="nodisp" aria-disabled="true">Solicitar corrección</span><span class="est est-pend">Pendiente</span></div>
      </div></section>`;
  }

  function render(routes = []) {
    if (!active(view)) {
      reset();
      const path = endpoint();
      if (!path || location.hash !== '#fichaje') return '';
      view = { actor: app.user().id, path, controller: new AbortController() };
      load(view);
    }
    const s = view;
    const content = s.data ? todayCard(s) + calendar(s) :
      s.error ? `<div class="card"><p role="alert">${s.error}</p><button class="sec retry" type="button" data-action="fichaje-retry">Consultar fichaje</button></div>` :
        app.loaderB?.renderCard({text:'Consultando fichajes…'}) || '<p role="status">Consultando fichajes…</p>';
    return `<div class="fichaje-b"><div class="pag">${header(app.user(), routes)}
      <main class="main" id="contenido" tabindex="-1">
        <a class="volver" href="#home">‹ Volver a Mi día</a>
        <div class="cab"><h1>Fichaje${s.path === demo && app.capabilities.demoOptions?.badges ? '<span class="chipD" title="Datos de demostración: se pueden quitar desde administración" aria-label="Demo">D</span>' : ''}</h1>
          <p class="lead">Tus entradas y salidas del centro. La entrada se ficha aquí o en Mi día; la salida, al terminar el día.</p>
        </div>${content}
      </main></div></div>`;
  }

  const actions = {
    'fichaje-in'() {
      if (active(view) && view.data && !view.data.days.has(view.data.today)) return load(view, 'in');
    },
    'fichaje-retry'() {
      if (active(view) && view.error) return load(view, 'retry');
    },
    'fichaje-day'(button) {
      if (!active(view) || !view.data || button.disabled) return;
      const key = button.dataset.day;
      if (!buildMonth(view).items.some(item => item.key === key && item.kind !== 'd-fin')) return;
      view.selected = key;
      update(view, '.dia.sel');
    }
  };
  app.register({ id: 'fichaje', title: 'Fichaje', area: 'academic', roles, render, actions });
})();
