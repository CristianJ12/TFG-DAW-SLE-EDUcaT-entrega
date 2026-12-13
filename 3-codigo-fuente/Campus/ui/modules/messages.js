(() => {
  'use strict';
  const app = window.Edu;
  const { esc } = app;
  const labels = { family: 'Familia · 3A', tutor: 'Tutoría', teacher: 'Profesorado', director: 'Dirección',
    head: 'Jefatura de estudios', announcement: 'Comunicado' };
  const date = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', dateStyle: 'medium', timeStyle: 'short' });
  let view;
  function reset() {
    if (!view) return;
    clearTimeout(view.timer);
    view.controller.abort();
    view = null;
  }
  app.resetMessages = () => { reset(); app.mailScreen?.clear(); };
  window.addEventListener('hashchange', () => { if (location.hash !== '#messages') reset(); });
  window.addEventListener('pagehide', reset);
  window.addEventListener('pageshow', event => {
    if (event.persisted && location.hash === '#messages') app.refresh();
  });
  const active = s => s && s === view && app.user()?.id === s.actor && location.hash === '#messages';
  const composer = () => document.querySelector('#mail-text');
  const edited = () => document.activeElement?.id === 'mail-subject' ? document.activeElement : composer();
  document.addEventListener('input', event => {
    if (!active(view)) return;
    const draft = view.drafts.get(view.peer);
    if (event.target.id === 'mail-subject' && draft) {
      draft.subject = event.target.value;
      draft.key = null;
      const n = document.getElementById('mail-subject-length');
      if (n) n.textContent = draft.subject.length + ' de 80';
      return;
    }
    if (event.target !== composer()) return;
    if (draft) { draft.text = event.target.value; draft.key = null; }
    document.getElementById('mail-length').textContent = event.target.value.length + (app.mailScreen ? ' de 2000' : ' / 2000');
    if (app.mailScreen) app.mailScreen.check(event.target, view.sending);
  });

  async function request(s, path, body) {
    const options = { credentials: 'same-origin', cache: 'no-store', signal: s.controller.signal };
    if (body) {
      const csrf = await fetch('/api/auth/csrf', options);
      if (!csrf.ok) throw csrf;
      const { token, headerName } = await csrf.json();
      if (!active(s)) throw new Error('Sesión cambiada');
      options.method = 'POST';
      options.headers = { 'Content-Type': 'application/json', 'X-Campus-Account': s.actor,
        [headerName || 'X-CSRF-TOKEN']: token };
      options.body = JSON.stringify(body);
    }
    const result = await fetch('/api/messages' + path, options);
    if (!result.ok) throw result;
    return result.json();
  }

  function paint(s, focus, scroll = false) {
    if (!active(s)) return;
    const field = edited();
    const editing = field && field === document.activeElement;
    const position = document.getElementById('mail-stream')?.scrollTop;
    const cursor = editing && [field.selectionStart, field.selectionEnd, field.selectionDirection];
    const listTop = document.querySelector('.m-convs')?.scrollTop;
    s.painting = true;
    try { app.refresh(); } finally { s.painting = false; }
    const stream = document.getElementById('mail-stream');
    if (stream) stream.scrollTop = scroll ? (app.mailScreen ? 0 : stream.scrollHeight) : (position || 0);
    const list = document.querySelector('.m-convs');
    if (list && listTop) list.scrollTop = listTop;
    if (focus && !(cursor && focus === 'mail-text')) document.getElementById(focus)?.focus({ preventScroll: focus !== 'mail-title' });
    else if (cursor && document.getElementById(field.id)) {
      const current = document.getElementById(field.id);
      current.focus({ preventScroll: true });
      current.setSelectionRange(...cursor);
    }
  }

  function failed(s, err) {
    if (!active(s)) return;
    if ([401,403].includes(err.status)) {
      s.contacts = [];
      s.page = null;
      s.peer = null;
      s.drafts.clear();
      s.preview?.clear();
      s.error = 'Acceso no disponible. Actualiza los contactos o vuelve a iniciar sesión.';
    } else {
      s.error = 'No se pudo completar la operación. Revisa la conexión y vuelve a intentarlo.';
    }
    paint(s);
  }

  function schedule(s) {
    if (!active(s)) return;
    clearTimeout(s.timer);
    s.timer = setTimeout(() => {
      if (!active(s)) return;
      if (s.sending || s.loading || document.hidden || s.error) schedule(s);
      else load(s, { background: true });
    }, 10000);
  }

  async function load(s, { background = false, focus, bottom = false } = {}) {
    if (!active(s) || s.sending) return;
    clearTimeout(s.timer);
    const sequence = ++s.sequence;
    const current = () => active(s) && sequence === s.sequence;
    s.loading = true;
    if (!background) { s.error = ''; paint(s); }
    try {
      const query = new URLSearchParams();
      if (s.peer) query.set('peer', s.peer);
      if (s.before) query.set('before', s.before);
      const data = await request(s, '?' + query);
      if (!current()) return;
      if (data.actorId !== s.actor || data.peerId !== s.peer) throw { status: 403 };
      const previous = s.page;
      s.contacts = data.contacts;
      s.page = data;
      if (app.mailScreen) {
        app.mailScreen.sync(s, data, request, current);
      }
      if (!app.mailScreen && !s.peer && data.contacts.length === 1) {
        select(s, data.contacts[0].id, false);
        return;
      }
      const changed = !background || JSON.stringify(previous) !== JSON.stringify(data);
      s.loading = false;
      const log = document.getElementById('mail-stream');
      const atEnd = log && (app.mailScreen ? Math.abs(log.scrollTop) :
        log.scrollHeight - log.clientHeight - log.scrollTop) < 30;
      if (changed) paint(s, focus, bottom || (!s.before && atEnd));
      if (s.peer && !s.composing && !document.hidden) {
        const ids = data.messages.filter(m => !m.readAt && m.recipientId === s.actor).map(m => m.id);
        if (ids.length) {
          await request(s, '/read', { peerId: s.peer, ids });
          if (!current()) return;
          const peer = s.contacts.find(p => p.id === s.peer);
          peer.unread = Math.max(0, peer.unread - ids.length);
          for (const m of data.messages) if (ids.includes(m.id)) m.readAt = true;
          paint(s);
        }
      }
    } catch (err) {
      if (current()) { s.loading = false; failed(s, err); }
    } finally { if (current()) schedule(s); }
  }

  function select(s, peer, focus = true, compose = false) {
    if (!active(s) || s.sending || !s.contacts.some(p => p.id === peer)) return;
    if (!s.drafts.has(peer)) s.drafts.set(peer, { text: '', key: null });
    s.composing = (compose || s.newThread) && s.contacts.some(c =>
      c.id === peer && c.role === 'announcement' && c.canReply === true);
    if (s.newThread) s.filter = false;
    s.newThread = false;
    s.peer = peer;
    s.notice = '';
    s.page = null;
    s.before = null;
    load(s, { focus: focus ? 'mail-title' : undefined, bottom: true });
  }

  async function send(form) {
    const s = view;
    if (!active(s) || !s.peer || s.sending || form.dataset.peer !== s.peer || s.before ||
        !s.contacts.some(p => p.id === s.peer && p.canReply !== false)) return;
    const draft = s.drafts.get(s.peer);
    const text = form.elements.text.value;
    const channel = s.contacts.find(c => c.id === s.peer)?.role === 'announcement';
    const subject = channel ? form.elements.subject?.value.trim() || '' : '';
    if (subject.length > 80) { s.error = 'El asunto admite hasta 80 caracteres.'; paint(s,'mail-subject'); return; }
    if (subject !== draft.subject) { draft.subject = subject; draft.key = null; }
    if (!text.trim()) { s.error = 'Escribe un mensaje antes de enviar.'; paint(s, 'mail-text'); return; }
    if (draft.text !== text) { draft.text = text; draft.key = null; }
    draft.key ||= crypto.randomUUID();
    ++s.sequence;
    s.sending = true;
    s.loading = false;
    s.error = s.notice = '';
    paint(s);
    try {
      const result = await request(s, '', { recipientId: s.peer, text, commandId: draft.key, ...(subject ? { subject } : {}) });
      if (!active(s)) return;
      if (result.senderId !== s.actor || result.recipientId !== s.peer) throw { status: 403 };
      s.composing = false;
      draft.subject = '';
      draft.text = '';
      draft.key = null;
      s.notice = channel ? 'Comunicado publicado.' : 'Mensaje enviado.';
      s.sending = false;
      await load(s, { focus: channel ? 'mail-title' : 'mail-text', bottom: true });
    } catch (err) {
      if (active(s)) { s.sending = false; failed(s, err); schedule(s); }
    }
  }

  function contact(p, s) {
    const initials = p.name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
    return `<button type="button" class="mail-peer" aria-pressed="${p.id === s.peer}" data-action="messages-open"
      data-peer="${esc(p.id)}" ${s.sending ? 'disabled' : ''}>
      <span class="mail-avatar" aria-hidden="true">${esc(initials)}</span>
      <span class="mail-info"><strong>${esc(p.name)}</strong><small>${esc(labels[p.role])}</small></span>
      ${p.unread ? `<span class="mail-count" aria-label="${p.unread} sin leer">${p.unread}</span>` : ''}</button>`;
  }

  function bubble(m, s, p) {
    const own = m.senderId === s.actor;
    return `<article class="mail-bubble${own ? ' mine' : ''}"><strong>${own ? 'Tú' : esc(p.name)}</strong>
      <p dir="auto">${esc(m.text)}</p><div class="mail-meta"><time datetime="${esc(m.sentAt)}">${esc(date.format(new Date(m.sentAt)))}</time>${own ? (m.readAt ? ' · Leído' : ' · Enviado') : ''}</div></article>`;
  }

  function thread(s, p) {
    const draft = s.drafts.get(p.id);
    const disabled = s.sending ? 'disabled' : '';
    return `<section class="mail-main" aria-labelledby="mail-title">
      <div class="mail-heading"><h2 id="mail-title" tabindex="-1">${esc(p.name)}</h2>
        <p class="muted">${esc(labels[p.role])}${s.actor === 'u-family' ? ' · 3A' : ''}</p></div>
      <div id="mail-stream" class="mail-stream" role="log" aria-label="Historial de mensajes" tabindex="0">
        ${s.page.hasOlder ? '<button class="button secondary" type="button" data-action="messages-older">Ver anteriores</button>' : ''}
        ${s.page.messages.length ? s.page.messages.map(m => bubble(m, s, p)).join('')
          : '<div class="mail-empty"><h2>Empieza la conversación</h2><p class="muted">Solo tú y la otra persona podéis ver estos mensajes.</p></div>'}
      </div>
      ${s.before ? '<div class="mail-heading"><button class="button secondary" data-action="messages-latest" type="button">Volver a los últimos mensajes</button></div>'
        : p.canReply === false ? '<p class="muted">Es un comunicado del centro. No admite respuesta.</p>'
        : `<form class="mail-compose" data-action="messages-send" data-peer="${esc(p.id)}">
          <label class="field" for="mail-text">Tu mensaje<textarea id="mail-text" name="text" rows="3" maxlength="2000"
            required aria-describedby="mail-length" placeholder="Escribe a ${esc(p.name)}…" ${disabled}>${esc(draft.text)}</textarea></label>
          <div class="mail-row"><span id="mail-length" class="mail-meta">${draft.text.length} / 2000</span>
            <button type="submit" class="button mail-send" ${disabled}>${s.sending ? 'Enviando…' : 'Enviar mensaje'}</button>
          </div><p class="mail-status" role="status">${esc(s.notice)}</p></form>`}
    </section>`;
  }

  // The shared Campus refresh also replaces the page while someone is writing.
  function keepPosition(s) {
    const stream = document.getElementById('mail-stream');
    if (s.painting || (!stream && !s.composing)) return;
    const top = stream?.scrollTop || 0;
    const peer = s.peer;
    const field = edited();
    const cursor = field && field === document.activeElement
      ? [field.selectionStart, field.selectionEnd, field.selectionDirection] : null;
    app.restoreMailPosition = () => {
      delete app.restoreMailPosition;
      if (!active(s) || s.peer !== peer) return;
      const log = document.getElementById('mail-stream');
      if (log) log.scrollTop = top;
      const current = field && document.getElementById(field.id);
      if (cursor && current && !current.disabled) {
        current.focus({ preventScroll: true });
        current.setSelectionRange(...cursor);
      }
    };
    if (!app.mailScreen) queueMicrotask(app.restoreMailPosition);
  }

  function render(routes) {
    const actor = app.user()?.id;
    if (!actor || !app.isConnected || location.hash !== '#messages') return '';
    if (view?.actor !== actor) {
      reset();
      const session = { actor, peer: null, contacts: [], drafts: new Map(), controller: new AbortController(),
        loading: true, sending: false, error: '', notice: '', sequence: 0 };
      view = session;
      queueMicrotask(() => load(session));
    }
    const s = view;
    keepPosition(s);
    const p = s.contacts.find(item => item.id === s.peer);
    if (app.mailScreen) return app.mailScreen.render(s, routes, paint, load, schedule, select);
    const empty = s.loading ? 'Cargando conversaciones…' : s.contacts.length ? 'Selecciona una conversación' : 'Sin contactos disponibles';
    return `<section class="campus-messages" aria-labelledby="mail-heading">
      <div class="page-header mail-row"><div><p class="eyebrow">Comunicación</p><h1 id="mail-heading">Mensajes</h1></div>
      <button type="button" class="button secondary" data-action="messages-refresh" ${s.sending ? 'disabled' : ''}>Actualizar</button></div>
      ${s.error ? `<p role="alert">${esc(s.error)}</p>` : ''}
      <div class="mail-layout"><section class="mail-directory" aria-label="Conversaciones">
        <h2>Conversaciones</h2><div class="mail-contacts">${s.contacts.map(row => contact(row, s)).join('')}</div>
      </section>${p && s.page ? thread(s, p) : `<p class="mail-empty muted" role="status">${empty}</p>`}</div>
    </section>`;
  }

  app.register({ id: 'messages', title: 'Mensajes', area: 'family', roles: ['family','tutor','teacher','director','head'], render, actions: {
    'messages-publish': button => select(view, button.dataset.peer, true, true),
    'messages-open': button => select(view, button.dataset.peer),
    'messages-send': send,
    'messages-refresh': () => load(view),
    'messages-older': () => { view.before = view.page.messages[0].id; load(view, { focus: 'mail-title' }); },
    'messages-latest': () => { view.before = null; load(view, { focus: 'mail-title', bottom: true }); }
  } });
})();
